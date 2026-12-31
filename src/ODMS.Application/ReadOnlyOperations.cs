using Oracle.ManagedDataAccess.Client;
using System.Text.Json;
using System.Text.Json.Serialization;

public static class ReadOnlyOperations {
    public static JsonSerializerOptions StrictJson { get; } = new(JsonSerializerDefaults.Web) { UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow, AllowDuplicateProperties = false, MaxDepth = 32 };
    public static async Task<object> Test(TestRequest r, Profile p, OracleConnection db, DbIdentity i, CancellationToken ct) { var owners=await Db.Owners(db,p,ct); return new { identity = i, environment = p.Environment, mode = "READ_ONLY", owners=owners.Take(500), ownersTruncated=owners.Count>500 }; }
    public static async Task<object> Search(SearchRequest r, Profile p, OracleConnection db, DbIdentity i, CancellationToken ct) {
    await Db.VerifyOwner(db,p,r.Owner,ct);
    var q = r.Query?.Trim().ToUpperInvariant() ?? "";
    if (q.Length > 128 || q.Any(c => char.IsControl(c))) throw new PolicyException("INVALID_SEARCH");
    if (r.Offset < 0 || r.Offset > 10000 || r.Offset % 200 != 0) throw new PolicyException("INVALID_SEARCH");
    var rows = await Db.Search(db,p,r.Owner!,q,r.Offset,ct);
    return new { identity=i, rows=rows.Take(200), truncated=rows.Count>200 };
}
    public static async Task<object> Arguments(ArgumentsRequest r, Profile p, OracleConnection db, DbIdentity i, CancellationToken ct) {
    await Db.VerifyOwner(db,p,r.Owner,ct);
    if(r.ObjectId<=0 || r.SubprogramId<=0) throw new PolicyException("INVALID_OBJECT");
    var item=await Db.GetObject(db,p,r.Owner!,r.ObjectId,r.SubprogramId,ct);
    var rows=await Db.Arguments(db,p,item,ct);
    return new { identity=i, item, rows };
}
    public static async Task<object> Read(ReadRequest r, Profile p, OracleConnection db, DbIdentity i, CancellationToken ct) {
    var v=p.Views.SingleOrDefault(v=>v.Id==r.ViewId) ?? throw new PolicyException("VIEW_NOT_ALLOWED");
    Policy.Keys(r.Keys);
    var rows=await Db.Read(db,v,r.Keys!,ct);
    return new { identity=i, columns=new[]{v.Key}.Concat(v.Columns), rows=rows.Take(500), truncated=rows.Count>500 };
}
    public static async Task<object> Objects(ObjectsRequest r, Profile p, OracleConnection db, DbIdentity i, CancellationToken ct) {
    await Db.VerifyOwner(db,p,r.Owner,ct);
    var kind=r.ObjectType??"";if(kind!=""&&!Policy.ObjectTypes.Contains(kind,StringComparer.Ordinal))throw new PolicyException("INVALID_OBJECT_TYPE");
    var rows=await Db.Objects(db,r.Owner!,kind,Policy.SearchText(r.Query),ct);
    return new { identity=i, rows=rows.Take(200), truncated=rows.Count>200 };
}
    public static async Task<object> Columns(ColumnsRequest r, Profile p, OracleConnection db, DbIdentity i, CancellationToken ct) {
    await Db.VerifyOwner(db,p,r.Owner,ct);
    if(!Policy.Ident(r.ObjectName)||r.ObjectType is not ("TABLE" or "VIEW" or "MATERIALIZED VIEW"))throw new PolicyException("INVALID_OBJECT");
    var rows=await Db.Columns(db,r.Owner!,r.ObjectName!,r.ObjectType!,ct);
    if(rows.Count==0)throw new PolicyException("OBJECT_NOT_FOUND_OR_NO_COLUMNS");
    return new { identity=i, rows=rows.Take(200), truncated=rows.Count>200 };
}
    public static T Parse<T>(JsonElement payload) where T:class {
        try { return payload.Deserialize<T>(StrictJson) ?? throw new JsonException(); }
        catch(JsonException) { throw new PolicyException("INVALID_REQUEST"); }
    }
    public static async Task<object> Run<T>(T request, Profile profile, string password, Func<T,Profile,OracleConnection,DbIdentity,CancellationToken,Task<object>> action, CancellationToken ct) where T:RequestBase {
        if (request.ProfileId != profile.Id || string.IsNullOrEmpty(password)) throw new PolicyException("PROFILE_OR_PASSWORD_INVALID");
        await using var db = await Db.Open(profile,ct,passwordOverride:password);
        var identity = await Db.Verify(db,profile,ct);
        return await action(request,profile,db,identity,ct);
    }
}
