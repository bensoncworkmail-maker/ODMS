using System.Text.Json;

// Desktop deliberately has no execution, generic SQL, or enterprise-auth bypass route.
// Reload the trusted local configuration on every operation, including policies.
public sealed class DesktopReadService(string directory) {
    public static bool Allows(string? command)=>command is "profiles" or "test" or "diagnostics" or "search" or "arguments" or "read" or "objects" or "columns" or "catalog" or "structure";
    // Validate a selected draft without importing it into the active policy directory.
    public static Profile[] ReadProfileFile(string path) {
        using var stream=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read);
        if(stream.Length>1024*1024)throw new PolicyException("PROFILE_FILE_TOO_LARGE");
        using var reader=new StreamReader(stream); // Preserve BOM-aware configuration compatibility.
        var profiles=JsonSerializer.Deserialize<Profile[]>(reader.ReadToEnd(),ReadOnlyOperations.StrictJson) ?? throw new PolicyException("PROFILE_CONFIG_INVALID");
        Policy.Validate(profiles);
        return profiles;
    }
    public IReadOnlyDictionary<string,Profile> LoadProfiles() {
        Profile[] profiles;
        try { profiles = ReadProfileFile(Path.Combine(directory,"profiles.json")); }
        catch(FileNotFoundException) { profiles = []; }
        catch(DirectoryNotFoundException) { throw new PolicyException("PROFILE_DIRECTORY_UNAVAILABLE"); }
        return ValidateProfiles(profiles);
    }
    public IReadOnlyDictionary<string,Profile> ValidateProfiles(Profile[] profiles) {
        Policy.Validate(profiles);
        var json=ReadOnlyOperations.StrictJson;
        var active=profiles.Where(p=>p.Enabled).ToDictionary(p=>p.Id,StringComparer.Ordinal);
        var pilot=ExecutionPilot.Load(Path.Combine(directory,"execution-policy.json"),json,active);
        _=CommitPolicy.Load(Path.Combine(directory,"commit-policy.json"),json,pilot);
        var governance=GovernancePolicy.Load(Path.Combine(directory,"governance-policy.json"),json,active);
        var enterprise=EnterprisePolicy.Load(Path.Combine(directory,"enterprise-policy.json"),json,active,governance);
        if(enterprise.Enabled) throw new PolicyException("DESKTOP_ENTERPRISE_AUTH_NOT_AVAILABLE");
        return active.Values.Where(p=>!p.User.StartsWith("ODMS_EXEC_",StringComparison.Ordinal)&&!pilot.Routines.Any(r=>r.ProfileId==p.Id)).ToDictionary(p=>p.Id,StringComparer.Ordinal);
    }
    public object List(JsonElement payload) {
        if(payload.ValueKind!=JsonValueKind.Object||payload.EnumerateObject().Any())throw new PolicyException("INVALID_REQUEST");
        return LoadProfiles().Values.Select(p=>new {p.Id,p.Label,p.Environment,p.Owners,p.Transport,p.MetadataScope,bookmarkScope=Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(p,ReadOnlyOperations.StrictJson))),pilotRoutines=Array.Empty<object>(),views=p.Views.Select(v=>new {v.Id,v.Label,v.Key,v.Columns})}).ToArray();
    }
    // Parse the complete command-specific request before prompting for a credential.
    public RequestBase Parse(string command,JsonElement payload)=>command switch {
        "test" or "diagnostics"=>ReadOnlyOperations.Parse<TestRequest>(payload),
        "search"=>ReadOnlyOperations.Parse<SearchRequest>(payload),
        "arguments"=>ReadOnlyOperations.Parse<ArgumentsRequest>(payload),
        "read"=>ReadOnlyOperations.Parse<ReadRequest>(payload),
        "objects"=>ReadOnlyOperations.Parse<ObjectsRequest>(payload),
        "columns"=>ReadOnlyOperations.Parse<ColumnsRequest>(payload),
        "catalog"=>ParseCatalog(payload),
        "structure"=>ParseStructure(payload),
        _=>throw new PolicyException("COMMAND_NOT_ALLOWED")
    };
    static CatalogRequest ParseCatalog(JsonElement payload){var r=ReadOnlyOperations.Parse<CatalogRequest>(payload);MetadataBrowser.Validate(r);return r;}
    static StructureRequest ParseStructure(JsonElement payload){var r=ReadOnlyOperations.Parse<StructureRequest>(payload);MetadataBrowser.Validate(r);return r;}
    public Profile Find(string? id)=>id is not null&&LoadProfiles().TryGetValue(id,out var p)?p:throw new PolicyException("PROFILE_NOT_ALLOWED");
    public Task<object> Run(string command,RequestBase request,Profile profile,string password,CancellationToken ct) {
        // Revalidate after the modal prompt; do not use credentials against changed configuration.
        var current=Find(profile.Id);
        if(JsonSerializer.Serialize(current,ReadOnlyOperations.StrictJson)!=JsonSerializer.Serialize(profile,ReadOnlyOperations.StrictJson))throw new PolicyException("PROFILE_CHANGED_RETRY_REQUIRED");
        if(request.ProfileId!=profile.Id||string.IsNullOrEmpty(password))throw new PolicyException("PROFILE_OR_PASSWORD_INVALID");
        return command switch {
            "diagnostics" when request is TestRequest=>Diagnose(profile,password,ct),
            "test" when request is TestRequest r=>ReadOnlyOperations.Run(r,profile,password,ReadOnlyOperations.Test,ct),
            "search" when request is SearchRequest r=>ReadOnlyOperations.Run(r,profile,password,ReadOnlyOperations.Search,ct),
            "arguments" when request is ArgumentsRequest r=>ReadOnlyOperations.Run(r,profile,password,ReadOnlyOperations.Arguments,ct),
            "read" when request is ReadRequest r=>ReadOnlyOperations.Run(r,profile,password,ReadOnlyOperations.Read,ct),
            "objects" when request is ObjectsRequest r=>ReadOnlyOperations.Run(r,profile,password,ReadOnlyOperations.Objects,ct),
            "columns" when request is ColumnsRequest r=>ReadOnlyOperations.Run(r,profile,password,ReadOnlyOperations.Columns,ct),
            "catalog" when request is CatalogRequest r=>ReadOnlyOperations.Run(r,profile,password,MetadataBrowser.Catalog,ct),
            "structure" when request is StructureRequest r=>ReadOnlyOperations.Run(r,profile,password,MetadataBrowser.Structure,ct),
            _=>throw new PolicyException("COMMAND_NOT_ALLOWED")
        };
    }
    static async Task<object> Diagnose(Profile profile,string password,CancellationToken ct)=>await ConnectionDiagnostics.Run(profile,ct,password);
}
