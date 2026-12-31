using System.Text.Json;
var dir=Path.Combine(Path.GetTempPath(),"odms-desktop-policy-"+Guid.NewGuid().ToString("N"));
Directory.CreateDirectory(dir);
try {
    var service=new DesktopReadService(dir);
    void Check(bool value,string label){if(!value)throw new Exception(label);Console.WriteLine("PASS "+label);}
    void Reject(Action action,string label){try{action();}catch(PolicyException){Console.WriteLine("PASS "+label);return;}catch(JsonException){Console.WriteLine("PASS "+label);return;}throw new Exception("Expected rejection: "+label);}
    void RejectCode(Action action,string code,string label){try{action();}catch(PolicyException ex) when(ex.Code==code){Console.WriteLine("PASS "+label);return;}throw new Exception("Expected "+code+": "+label);}
    JsonElement Payload(string value){using var d=JsonDocument.Parse(value);return d.RootElement.Clone();}
    Check(new[]{"ODMS_DDL.zip","ODMS_AI_Context.zip","ODMS_AI_Context.md","table.sql","list.csv","report.json","impact.txt"}.All(DesktopDownloadPolicy.Allows),"reviewed download formats");
    Check(!new[]{"other.zip","ODMS_DDL.zip.exe","odms_ddl.zip","../ODMS_DDL.zip","ODMS_DDL.md","report.html","file:report.sql"}.Any(DesktopDownloadPolicy.Allows),"reject unrelated archives, paths and unapproved downloads");
    Check(new[]{"ODMS_DDL (1).zip","ODMS_DDL_20261223_115402.zip","ODMS_DDL_20261223_115402 (2).zip"}.All(DesktopDownloadPolicy.Allows),"DDL timestamps and duplicate names");
    Check(!new[]{"ODMS_DDL_20260231_010203.zip","ODMS_DDL_20261223_246000.zip","ODMS_DDL (0).zip","ODMS_AI_Context (1).zip","ODMS_DDL_new.zip","ODMS_DDL_20261223_115402.zip.exe","..\\ODMS_DDL.zip"}.Any(DesktopDownloadPolicy.Allows),"reject invalid DDL names and unrelated variants");
    Check(service.LoadProfiles().Count==0,"missing profiles => offline only");
    Check(!DesktopReadService.Allows("pilot/run")&&!DesktopReadService.Allows("execute")&&!DesktopReadService.Allows("sql")&&!DesktopReadService.Allows("profiles/save")&&!DesktopReadService.Allows("profiles/delete"),"execution / arbitrary SQL absent from allowlist");
    Check(!MetadataBrowser.FullSource(new Profile{ProceduresView="HR.FILTERED"})&&!MetadataBrowser.FullSource(new Profile{ArgumentsView="HR.FILTERED"}),"filtered routine metadata blocks source search");
    Check(MetadataBrowser.DdlType("PACKAGE BODY")=="PACKAGE_BODY"&&MetadataBrowser.DdlType("DATABASE LINK")==null&&MetadataBrowser.DdlType("USER")==null,"DDL fixed safe types");
    Check(!MetadataBrowser.DdlAllowed(new Profile{ProceduresView="HR.FILTERED"},"PACKAGE",null)&&!MetadataBrowser.DdlAllowed(new Profile(),"TABLE","P1"),"DDL policy excludes custom metadata and subobjects");
    Check(service.Parse("structure",Payload("{\"owner\":\"HR_SCHEMA\",\"objectId\":123,\"section\":\"ddl\"}")) is StructureRequest { Offset:0 },"DDL typed request");
    Reject(()=>service.Parse("structure",Payload("{\"owner\":\"HR_SCHEMA\",\"objectId\":123,\"section\":\"ddl\",\"offset\":100}")),"DDL nonzero page rejected");
    Check(service.Parse("structure",Payload("{\"owner\":\"HR_SCHEMA\",\"objectId\":123,\"section\":\"relationships\"}")) is StructureRequest,"relationships typed request");
    Check(service.Parse("structure",Payload("{\"owner\":\"HR_SCHEMA\",\"objectId\":123,\"section\":\"errors\"}")) is StructureRequest,"errors typed request");
    Check(service.Parse("catalog",Payload("{\"profileId\":\"DEV_READ\",\"owner\":\"HR_SCHEMA\",\"searchMode\":\"source\",\"query\":\"ABC\"}")) is CatalogRequest { SearchMode:"source" },"source search typed");
    Reject(()=>MetadataBrowser.Validate(new CatalogRequest(null,"HR_SCHEMA",null,"A",0,"sql")),"unknown search mode");
    Reject(()=>MetadataBrowser.Validate(new CatalogRequest(null,"HR_SCHEMA",null," ",0,"source")),"empty source scan");
    Reject(()=>MetadataBrowser.Validate(new CatalogRequest(null,"HR_SCHEMA","TABLE","X",0,"column")),"ambiguous scope");
    Check(DesktopReadService.Allows("catalog")&&DesktopReadService.Allows("structure"),"metadata catalog and structure allowlisted");
    Check(service.Parse("catalog",Payload("{\"profileId\":\"DEV_READ\",\"owner\":\"HR_SCHEMA\",\"objectType\":\"PACKAGE BODY\",\"query\":\"PKG\",\"offset\":100}")) is CatalogRequest { Offset:100 },"catalog typed pagination");
    Check(service.Parse("structure",Payload("{\"profileId\":\"DEV_READ\",\"owner\":\"HR_SCHEMA\",\"objectId\":123,\"section\":\"source\"}")) is StructureRequest { Offset:0 },"structure typed source");
    Reject(()=>service.Parse("catalog",Payload("{\"owner\":\"HR_SCHEMA\",\"offset\":-1}")),"negative offset rejected");
    Reject(()=>service.Parse("catalog",Payload("{\"owner\":\"HR_SCHEMA\",\"offset\":101}")),"unaligned offset rejected");
    Reject(()=>service.Parse("catalog",Payload("{\"owner\":\"HR_SCHEMA\",\"offset\":1000100}")),"oversized offset rejected");
    Reject(()=>service.Parse("catalog",Payload("{\"owner\":\"HR_SCHEMA\",\"objectType\":\"TABLE;DROP\"}")),"invalid type rejected");
    Reject(()=>service.Parse("structure",Payload("{\"owner\":\"HR_SCHEMA\",\"objectId\":123,\"section\":\"sql\"}")),"unknown section rejected");
    Reject(()=>service.Parse("structure",Payload("{\"owner\":\"HR_SCHEMA\",\"objectId\":0,\"section\":\"columns\"}")),"invalid object ID rejected");
    Reject(()=>service.Parse("structure",Payload("{\"owner\":\"HR_SCHEMA\",\"objectId\":123,\"section\":\"source\",\"sql\":\"select 1 from dual\"}")),"arbitrary SQL field rejected");
    Reject(()=>service.Parse("test",Payload("{\"profileId\":\"DEV_READ\",\"password\":\"not-allowed\"}")),"bridge password rejected");
    Reject(()=>service.Parse("test",Payload("{\"profileId\":\"DEV_READ\",\"profileId\":\"OTHER\"}")),"duplicate property rejected");
    Reject(()=>service.List(Payload("{\"host\":\"db.example.invalid\"}")),"profile list rejects unexpected input");
    Reject(()=>service.Find("NOT_ALLOWED"),"unknown profile rejected");
    Profile Make(string id,string user,string environment="DEV",string? passwordEnv=null)=>new(){Enabled=true,Id=id,Label=id,Environment=environment,Transport="TCPS",Host="db.example.invalid",Port=2484,Service="dev.example.invalid",ServerCertificateDn="CN=db.example.invalid",User=user,PasswordEnv=passwordEnv??$"ODMS_{id}_PASSWORD",ExpectedDbUniqueName="DEV",ExpectedContainer="PDB",ExpectedService="dev.example.invalid",Owners=["ODMS_TEST"]};
    var importDir=Path.Combine(dir,"import-tests");Directory.CreateDirectory(importDir);
    var importer=new ApprovedProfileImport(importDir);var importedService=new DesktopReadService(importDir);
    var importPath=Path.Combine(importDir,"profiles.json");
    importer.Add([Make("IMPORT_ONE","ODMS_READ")]);
    Check(importedService.LoadProfiles().ContainsKey("IMPORT_ONE"),"approved add creates local configuration");
    var importOriginal=File.ReadAllBytes(importPath);
    RejectCode(()=>importer.Add([Make("IMPORT_ONE","OTHER_USER")]),"PROFILE_ID_ALREADY_EXISTS","approved import does not overwrite existing ID");
    RejectCode(()=>importer.Add([Make("IMPORT_EXEC","ODMS_EXEC_TEST")]),"APPROVED_READ_PROFILE_REQUIRED","execution profile rejected by local import");
    Reject(()=>importer.Add([Make("IMPORT_DUP","ODMS_READ",passwordEnv:"ODMS_IMPORT_ONE_PASSWORD")]),"duplicate credential environment rejected on merged list");
    Check(File.ReadAllBytes(importPath).SequenceEqual(importOriginal),"failed imports leave active file unchanged");
    importer.Add([Make("IMPORT_TWO","ODMS_READ")]);
    var backup=Directory.GetFiles(importDir,"profiles.*.backup.json").Single();
    Check(importedService.LoadProfiles().Count==2&&File.ReadAllBytes(backup).SequenceEqual(importOriginal),"successful import preserves existing and creates original backup");
    // Synthetic secret only. No Oracle or Windows UI needed for session state tests.
    var shelf=new MetadataShelf();
    var row=new {owner="HR",item=new[]{"T","TABLE"},section="columns",offset=0,hasMore=false,limitReached=false,rows=new[]{new[]{"ID","NUMBER"}}};
    var key28=shelf.Remember("structure",row)!;
    Check(shelf.Get(key28).Compatible(shelf.Get(key28)),"authorized metadata round trip");
    Check(!shelf.Get(key28).Compatible(shelf.Get(key28) with {ObjectName="OTHER"}),"different object mismatch");
    Check(!shelf.Get(key28).Compatible(shelf.Get(key28) with {Section="indexes"}),"different section mismatch");
    Check(shelf.Remember("read",row)==null&&shelf.Remember("structure",row with {section="grants"})==null,"no query rows or unsupported metadata");
    Check(shelf.Remember("structure",row with {offset=200})==null&&shelf.Remember("structure",row with {hasMore=true})==null&&shelf.Remember("structure",row with {limitReached=true})==null,"no partial metadata");
    for(int i=0;i<8;i++)shelf.Remember("structure",row);
    RejectCode(()=>shelf.Get(key28),"METADATA_EXPIRED","bounded native shelf");
    var latest=shelf.Remember("structure",row)!;
    shelf.Clear();
    RejectCode(()=>shelf.Get(latest),"METADATA_EXPIRED","scope reset discards metadata");
    var clock=new SessionTestClock();
    using(var lease=new ReadOnlySession(clock))using(var secret=new System.Security.SecureString()){
        foreach(var c in "test-only")secret.AppendChar(c);
        var p=Make("DEV_READ","ODMS_READ");
        RejectCode(()=>lease.Acquire(p),"SESSION_EXPIRED_OR_DISCONNECTED","session requires successful explicit connect");
        lease.Start(p,secret);
        Check(lease.Acquire(p)=="test-only"&&lease.Acquire(p)=="test-only","session reuses native credential for same unchanged profile");
        RejectCode(()=>lease.Acquire(Make("DEV_OTHER","ODMS_READ")),"PROFILE_CHANGED_RETRY_REQUIRED","different profile clears credential");
        Check(!lease.HasSession,"profile mismatch disposes lease");
        lease.Start(p,secret);
        RejectCode(()=>lease.Acquire(Make("DEV_READ","OTHER_USER")),"PROFILE_CHANGED_RETRY_REQUIRED","same ID changed configuration clears credential");
        lease.Start(p,secret);clock.Advance(TimeSpan.FromMinutes(15));
        Check(lease.Expired,"idle lease expires at 15 minutes");
        RejectCode(()=>lease.Acquire(p),"SESSION_EXPIRED_OR_DISCONNECTED","expired credential cannot be reused");
        lease.Start(p,secret);
        for(int i=0;i<8;i++){clock.Advance(TimeSpan.FromMinutes(14));Check(!lease.Expired,"active lease before absolute deadline "+i);lease.Touch();}
        clock.Advance(TimeSpan.FromMinutes(8));
        Check(lease.Expired,"activity cannot extend absolute 2-hour deadline");
        RejectCode(()=>lease.Acquire(p),"SESSION_EXPIRED_OR_DISCONNECTED","absolute deadline blocks acquire");
        using var other=new ReadOnlySession(clock);
        other.Start(Make("DEV_OTHER","ODMS_READ"),secret);
        lease.Start(p,secret);lease.Clear();
        other.Verify(Make("DEV_OTHER","ODMS_READ"));
        Check(other.HasSession,"disconnect affects one workspace");
        Check(!lease.HasSession,"explicit disconnect clears lease");
    }
    var json=ReadOnlyOperations.StrictJson;var profiles=Path.Combine(dir,"profiles.json");
    File.WriteAllText(profiles,JsonSerializer.Serialize(new[]{Make("DEV_READ","ODMS_READ"),Make("DEV_EXEC","ODMS_EXEC_TEST")},json));
    var draft=Path.Combine(dir,"candidate.json");
    File.WriteAllText(draft,JsonSerializer.Serialize(new[]{Make("DRAFT_READ","ODMS_READ")},json));
    var original=File.ReadAllBytes(profiles);
    Check(DesktopReadService.ReadProfileFile(draft).Single().Id=="DRAFT_READ"&&File.ReadAllBytes(profiles).SequenceEqual(original),"draft validated without changing approved profiles");
    File.WriteAllText(draft,JsonSerializer.Serialize(new[]{Make("DRAFT_READ","ODMS_READ")},json),new System.Text.UTF8Encoding(true));
    Check(DesktopReadService.ReadProfileFile(draft).Single().Id=="DRAFT_READ","UTF-8 BOM draft compatible");
    File.WriteAllText(draft,"[{\"id\":\"A\",\"id\":\"B\"}]");
    Reject(()=>DesktopReadService.ReadProfileFile(draft),"duplicate draft field rejected");
    File.WriteAllBytes(draft,new byte[1024*1024+1]);
    RejectCode(()=>DesktopReadService.ReadProfileFile(draft),"PROFILE_FILE_TOO_LARGE","oversized draft rejected");
    RejectCode(()=>Policy.Validate([Make("DEV_READ","ODMS_READ",passwordEnv:"ODMS_TEST_PASSWORD"),Make("DEV_EXEC","ODMS_EXEC_TEST",passwordEnv:"ODMS_TEST_PASSWORD")]),"PROFILE_PASSWORD_ENV_DUPLICATE","duplicate password environment rejected");
    Check(service.LoadProfiles().Keys.SequenceEqual(new[]{"DEV_READ"}),"execution account excluded from Desktop");
    RejectCode(()=>service.Find("DEV_EXEC"),"PROFILE_NOT_ALLOWED","execution profile blocked");
    File.WriteAllText(Path.Combine(dir,"enterprise-policy.json"),JsonSerializer.Serialize(new EnterpriseConfig{Enabled=true,Authority="https://idp.example.invalid",Issuer="https://idp.example.invalid",Audience="odms",AuditEndpoint="https://audit.example.invalid",Members=[new(){Id="READER",Subject="reader-sub",Role="READER",ProfileIds=["DEV_READ"]}]},json));
    RejectCode(()=>service.LoadProfiles(),"DESKTOP_ENTERPRISE_AUTH_NOT_AVAILABLE","enterprise policy cannot be bypassed by Desktop");
    File.Delete(Path.Combine(dir,"enterprise-policy.json"));
    File.WriteAllText(profiles,JsonSerializer.Serialize(new[]{Make("PROD_READ","ODMS_READ","PROD")},json));
    RejectCode(()=>service.LoadProfiles(),"PROFILE_ENVIRONMENT_NOT_ALLOWED","PROD profile rejected");
}finally{Directory.Delete(dir,true);}

sealed class SessionTestClock : TimeProvider {
    long ticks;
    public override long TimestampFrequency=>TimeSpan.TicksPerSecond;
    public override long GetTimestamp()=>ticks;
    public void Advance(TimeSpan delta)=>ticks+=delta.Ticks;
}
