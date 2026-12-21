using System.Text.Json;

// Local administrator-approved import. Add-only; never edit policy files or activate drafts.
public sealed class ApprovedProfileImport(string directory) {
    string Target=>Path.Combine(directory,"profiles.json");
    static readonly JsonSerializerOptions Output=new(ReadOnlyOperations.StrictJson){WriteIndented=true};
    public void Add(Profile[] incoming) {
        Policy.Validate(incoming);
        if(incoming.Length==0||incoming.Any(p=>!p.Enabled||p.User.StartsWith("ODMS_EXEC_",StringComparison.Ordinal)))
            throw new PolicyException("APPROVED_READ_PROFILE_REQUIRED");
        byte[]? original=null;Profile[] existing=[];
        if(File.Exists(Target)){
            using(var input=new FileStream(Target,FileMode.Open,FileAccess.Read,FileShare.Read)){
                if(input.Length>1024*1024)throw new PolicyException("PROFILE_FILE_TOO_LARGE");
                using var memory=new MemoryStream();input.CopyTo(memory);original=memory.ToArray();
            }
            using var reader=new StreamReader(new MemoryStream(original));
            existing=JsonSerializer.Deserialize<Profile[]>(reader.ReadToEnd(),ReadOnlyOperations.StrictJson)??throw new PolicyException("PROFILE_CONFIG_INVALID");
            Policy.Validate(existing);
        }
        if(incoming.Any(p=>existing.Any(x=>x.Id==p.Id)))throw new PolicyException("PROFILE_ID_ALREADY_EXISTS");
        var combined=existing.Concat(incoming).ToArray();
        var service=new DesktopReadService(directory);
        var allowed=service.ValidateProfiles(combined);
        if(incoming.Any(p=>!allowed.ContainsKey(p.Id)))throw new PolicyException("APPROVED_READ_PROFILE_REQUIRED");
        var bytes=JsonSerializer.SerializeToUtf8Bytes(combined,Output);
        if(bytes.Length>1024*1024)throw new PolicyException("PROFILE_FILE_TOO_LARGE");
        var temp=Path.Combine(directory,"profiles."+Guid.NewGuid().ToString("N")+".tmp");
        try{
            using(var output=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){output.Write(bytes);output.Flush(true);}
            // Best-effort detection of external edits; do not run parallel configuration editors.
            if(original is null){if(File.Exists(Target))throw new PolicyException("PROFILE_CHANGED_RETRY_REQUIRED");File.Move(temp,Target,false);}
            else{
                if(!File.Exists(Target)||new FileInfo(Target).Length!=original.Length||!File.ReadAllBytes(Target).SequenceEqual(original))throw new PolicyException("PROFILE_CHANGED_RETRY_REQUIRED");
                File.Replace(temp,Target,Path.Combine(directory,"profiles."+Guid.NewGuid().ToString("N")+".backup.json"));
            }
        }finally{if(File.Exists(temp))File.Delete(temp);}
    }
}
