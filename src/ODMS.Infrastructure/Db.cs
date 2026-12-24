using Oracle.ManagedDataAccess.Client;
using System.Data.Common;
public static class Db {
    public static async Task<OracleConnection> Open(Profile p,CancellationToken ct,bool readOnly=true,Action<string>? stage=null,string? passwordOverride=null){
        var password=passwordOverride??Environment.GetEnvironmentVariable(p.PasswordEnv);
        if(string.IsNullOrEmpty(password))throw new PolicyException("PASSWORD_NOT_CONFIGURED");
        stage?.Invoke("DRIVER");
        var tcp=p.Transport=="TCP_NNE";
        var security=tcp?"":$"(SECURITY=(SSL_SERVER_DN_MATCH=YES)(SSL_SERVER_CERT_DN=\"{p.ServerCertificateDn}\"))";
        var descriptor=$"(DESCRIPTION=(CONNECT_TIMEOUT=10)(TRANSPORT_CONNECT_TIMEOUT=5)(RETRY_COUNT=0)(ADDRESS=(PROTOCOL={(tcp?"TCP":"TCPS")})(HOST={p.Host})(PORT={p.Port}))(CONNECT_DATA=({p.ConnectNameType}={p.Service})){security})";
        var cs=new OracleConnectionStringBuilder{UserID=p.User,Password=password,DataSource=descriptor,Pooling=false,ConnectionTimeout=10};
        var db=new OracleConnection(cs.ConnectionString){AutoCommit=false};
        try {
            if(tcp){
                // Per-connection settings, BEFORE Open. No process-wide downgrade or retry.
                // Fail closed if the installed driver lacks any required property.
                SetSecurity(db,"SqlNetEncryptionClient","REQUIRED");
                SetSecurity(db,"SqlNetEncryptionTypesClient","(AES256,AES192,AES128)");
                SetSecurity(db,"SqlNetCryptoChecksumClient","REQUIRED");
                SetSecurity(db,"SqlNetCryptoChecksumTypesClient","(SHA512,SHA384,SHA256)");
            }
            stage?.Invoke("AUTHENTICATION");
            await db.OpenAsync(ct);
            if(readOnly){stage?.Invoke("READ_ONLY");using var cmd=Command(db,"SET TRANSACTION READ ONLY");await cmd.ExecuteNonQueryAsync(ct);}return db;
        }catch{await db.DisposeAsync();throw;}
    }
    static void SetSecurity(OracleConnection db,string name,string value){
        var prop=typeof(OracleConnection).GetProperty(name);
        if(prop==null||!prop.CanWrite||prop.PropertyType!=typeof(string))throw new PolicyException("DRIVER_SECURITY_PROPERTY_UNAVAILABLE");
        try {prop.SetValue(db,value);if(!string.Equals(prop.GetValue(db) as string,value,StringComparison.OrdinalIgnoreCase))throw new PolicyException("DRIVER_SECURITY_CONFIGURATION_FAILED");}
        catch{throw new PolicyException("DRIVER_SECURITY_CONFIGURATION_FAILED");}
    }
    static OracleCommand Command(OracleConnection db,string sql)=>new(sql,db){BindByName=true,CommandTimeout=10};
    static void Str(OracleCommand c,string n,string v)=>c.Parameters.Add(n,OracleDbType.Varchar2,v,System.Data.ParameterDirection.Input);
    static void Num(OracleCommand c,string n,int v)=>c.Parameters.Add(n,OracleDbType.Int32,v,System.Data.ParameterDirection.Input);
    static string? Text(DbDataReader r,int i)=>r.IsDBNull(i)?null:r.GetString(i);
    public static async Task<DbIdentity> Verify(OracleConnection db,Profile p,CancellationToken ct,Action<string>? stage=null){
        stage?.Invoke("IDENTITY");
        DbIdentity i;
        using(var cmd=Command(db,"SELECT SYS_CONTEXT('USERENV','DB_UNIQUE_NAME'), SYS_CONTEXT('USERENV','CON_NAME'), SYS_CONTEXT('USERENV','SERVICE_NAME'), SYS_CONTEXT('USERENV','SESSION_USER'), SYS_CONTEXT('USERENV','NETWORK_PROTOCOL') FROM SYS.DUAL")){
            await using var r=await cmd.ExecuteReaderAsync(ct);
            if(!await r.ReadAsync(ct))throw new PolicyException("DB_IDENTITY_MISMATCH");
            i=new DbIdentity(Text(r,0)??"",Text(r,1)??"",Text(r,2)??"",Text(r,3)??"",Text(r,4)??"",null,null);
        }
        if(i.DbUniqueName!=p.ExpectedDbUniqueName||i.Container!=p.ExpectedContainer||i.Service!=p.ExpectedService||i.SessionUser!=p.User)throw new PolicyException("DB_IDENTITY_MISMATCH");
        stage?.Invoke("ENCRYPTION");
        if(!string.Equals(i.Protocol,p.Transport=="TCP_NNE"?"tcp":"tcps",StringComparison.OrdinalIgnoreCase))throw new PolicyException("NETWORK_PROTOCOL_MISMATCH");
        if(p.Transport=="TCP_NNE"){
            // This is positive verification for THIS session, not just configured intent.
            using var cmd=Command(db,"SELECT NETWORK_SERVICE_BANNER FROM SYS.V_$SESSION_CONNECT_INFO WHERE SID=TO_NUMBER(SYS_CONTEXT('USERENV','SID')) FETCH FIRST 51 ROWS ONLY");
            string? enc=null,integrity=null;int count=0;
            try{
                await using var r=await cmd.ExecuteReaderAsync(ct);
                while(await r.ReadAsync(ct)){
                    if(++count>50)throw new PolicyException("NNE_VERIFICATION_FAILED");
                    var banner=Text(r,0)??"";
                    var e=System.Text.RegularExpressions.Regex.Match(banner,@"\b(AES256|AES192|AES128)\s+Encryption service adapter\b",System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    var h=System.Text.RegularExpressions.Regex.Match(banner,@"\b(SHA512|SHA384|SHA256)\s+Crypto-checksumming service adapter\b",System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    if(e.Success)enc=e.Groups[1].Value.ToUpperInvariant();if(h.Success)integrity=h.Groups[1].Value.ToUpperInvariant();
                }
            }catch(OracleException ex) when(ex.Number is 942 or 1031){throw new PolicyException("NNE_VERIFICATION_PERMISSION_REQUIRED");}
            if(enc==null||integrity==null)throw new PolicyException("NNE_VERIFICATION_FAILED");
            i=i with { Encryption=enc,Integrity=integrity };
        }
        return i;
    }
    // No caller-provided SQL or identifiers; startup validation is the source of these names.
    public static async Task DiagnosticGrants(OracleConnection db,Profile p,CancellationToken ct){
        using(var cmd=Command(db,$"SELECT OWNER,OBJECT_NAME,PROCEDURE_NAME,OBJECT_ID,SUBPROGRAM_ID FROM {p.ProceduresView} WHERE 1=0"))
            await using(var r=await cmd.ExecuteReaderAsync(ct)) { }
        using(var cmd=Command(db,$"SELECT OWNER,OBJECT_ID,SUBPROGRAM_ID,ARGUMENT_NAME,DATA_TYPE FROM {p.ArgumentsView} WHERE 1=0"))
            await using(var r=await cmd.ExecuteReaderAsync(ct)) { }
        foreach(var v in p.Views){
            using var cmd=Command(db,$"SELECT {string.Join(",",new[]{v.Key}.Concat(v.Columns))} FROM {v.Object} WHERE 1=0");
            await using var r=await cmd.ExecuteReaderAsync(ct);
            for(int i=0;i<r.FieldCount;i++)if(r.GetDataTypeName(i).ToUpperInvariant() is not ("VARCHAR2" or "NVARCHAR2"))throw new PolicyException("VIEW_MUST_RETURN_TEXT");
        }
    }
    public static async Task DiagnosticQuery(OracleConnection db,CancellationToken ct){
        using var cmd=Command(db,"SELECT 1 FROM SYS.DUAL");
        if(Convert.ToInt32(await cmd.ExecuteScalarAsync(ct))!=1)throw new PolicyException("DIAGNOSTIC_QUERY_FAILED");
    }
    const string ApplicationOwners="SELECT USERNAME FROM SYS.ALL_USERS WHERE ORACLE_MAINTAINED='N' AND USERNAME NOT IN ('SYS','SYSTEM','RDSADMIN','RDSMASTER','OUTLN','DBSNMP','AUDSYS','GSMADMIN_INTERNAL')";
    public static async Task<List<string>> Owners(OracleConnection db,Profile p,CancellationToken ct){
        if(p.MetadataScope=="ExplicitAllowlist")return p.Owners.ToList();
        using var cmd=Command(db,$"SELECT DISTINCT o.OWNER FROM SYS.ALL_OBJECTS o WHERE o.ORACLE_MAINTAINED='N' AND o.OWNER IN ({ApplicationOwners}) ORDER BY o.OWNER FETCH FIRST 501 ROWS ONLY");
        await using var r=await cmd.ExecuteReaderAsync(ct);var result=new List<string>();while(await r.ReadAsync(ct)){var owner=r.GetString(0);if(Policy.ApplicationOwner(owner))result.Add(owner);}return result;
    }
    public static async Task VerifyOwner(OracleConnection db,Profile p,string? owner,CancellationToken ct){
        Policy.Owner(p,owner);
        if(p.MetadataScope=="ExplicitAllowlist")return;
        using var cmd=Command(db,$"SELECT 1 FROM SYS.ALL_OBJECTS o WHERE o.OWNER=:owner AND o.ORACLE_MAINTAINED='N' AND o.OWNER IN ({ApplicationOwners}) FETCH FIRST 1 ROW ONLY");
        Str(cmd,"owner",owner!);if(await cmd.ExecuteScalarAsync(ct)==null)throw new PolicyException("OWNER_NOT_ALLOWED");
    }
    public static async Task<List<string?[]>> Objects(OracleConnection db,string owner,string type,string q,CancellationToken ct){
        using var cmd=Command(db,"SELECT OBJECT_NAME,OBJECT_TYPE,STATUS FROM SYS.ALL_OBJECTS WHERE OWNER=:owner AND ORACLE_MAINTAINED='N' AND SUBOBJECT_NAME IS NULL AND OBJECT_TYPE IN ('TABLE','VIEW','MATERIALIZED VIEW','PACKAGE','PROCEDURE','FUNCTION','SEQUENCE','TRIGGER','TYPE','SYNONYM','INDEX') AND (:kind IS NULL OR OBJECT_TYPE=:kind) AND (:q IS NULL OR INSTR(OBJECT_NAME,:q)>0) ORDER BY OBJECT_NAME,OBJECT_TYPE FETCH FIRST 201 ROWS ONLY");
        Str(cmd,"owner",owner);Str(cmd,"kind",type);Str(cmd,"q",q);
        await using var r=await cmd.ExecuteReaderAsync(ct);var rows=new List<string?[]>();while(await r.ReadAsync(ct))rows.Add([Text(r,0),Text(r,1),Text(r,2)]);return rows;
    }
    public static async Task<List<string?[]>> Columns(OracleConnection db,string owner,string name,string type,CancellationToken ct){
        using var cmd=Command(db,"SELECT c.COLUMN_NAME,c.DATA_TYPE,TO_CHAR(c.DATA_LENGTH),TO_CHAR(c.DATA_PRECISION),TO_CHAR(c.DATA_SCALE),c.NULLABLE,TO_CHAR(c.COLUMN_ID), (SELECT TO_CHAR(MIN(cc.POSITION)) FROM SYS.ALL_CONSTRAINTS a JOIN SYS.ALL_CONS_COLUMNS cc ON cc.OWNER=a.OWNER AND cc.CONSTRAINT_NAME=a.CONSTRAINT_NAME AND cc.TABLE_NAME=a.TABLE_NAME WHERE a.OWNER=c.OWNER AND a.TABLE_NAME=c.TABLE_NAME AND a.CONSTRAINT_TYPE='P' AND a.STATUS='ENABLED' AND cc.COLUMN_NAME=c.COLUMN_NAME) FROM SYS.ALL_TAB_COLUMNS c WHERE c.OWNER=:owner AND c.TABLE_NAME=:name AND EXISTS (SELECT 1 FROM SYS.ALL_OBJECTS o WHERE o.OWNER=c.OWNER AND o.OBJECT_NAME=c.TABLE_NAME AND o.OBJECT_TYPE=:kind AND o.ORACLE_MAINTAINED='N' AND o.SUBOBJECT_NAME IS NULL) ORDER BY c.COLUMN_ID,c.COLUMN_NAME FETCH FIRST 201 ROWS ONLY");
        Str(cmd,"owner",owner);Str(cmd,"name",name);Str(cmd,"kind",type);
        await using var r=await cmd.ExecuteReaderAsync(ct);var rows=new List<string?[]>();while(await r.ReadAsync(ct))rows.Add(Enumerable.Range(0,8).Select(j=>Text(r,j)).ToArray());return rows;
    }
    static string RoutineScope(Profile p)=>p.MetadataScope=="AllAccessible"?" AND EXISTS (SELECT 1 FROM SYS.ALL_OBJECTS o WHERE o.OBJECT_ID=r.OBJECT_ID AND o.OWNER=r.OWNER AND o.ORACLE_MAINTAINED='N')":"";
    const string RoutineCols="OWNER, OBJECT_NAME, PROCEDURE_NAME, OBJECT_TYPE, OBJECT_ID, SUBPROGRAM_ID, OVERLOAD";
    const string RoutineFilter=" AND ((OBJECT_TYPE IN ('PROCEDURE','FUNCTION') AND PROCEDURE_NAME IS NULL) OR (OBJECT_TYPE='PACKAGE' AND PROCEDURE_NAME IS NOT NULL))";
    static Routine Item(DbDataReader r)=>new(r.GetString(0),r.GetString(1),Text(r,2),r.GetString(3),r.GetInt32(4),r.GetInt32(5),Text(r,6));
    public static async Task<List<Routine>> Search(OracleConnection db,Profile p,string owner,string q,int offset,CancellationToken ct){
        using var cmd=Command(db,$"SELECT {RoutineCols}, CASE WHEN r.OBJECT_TYPE<>'PACKAGE' THEN r.OBJECT_TYPE WHEN EXISTS (SELECT 1 FROM {p.ArgumentsView} a WHERE a.OWNER=r.OWNER AND a.OBJECT_ID=r.OBJECT_ID AND a.SUBPROGRAM_ID=r.SUBPROGRAM_ID AND a.POSITION=0 AND a.DATA_LEVEL=0) THEN 'FUNCTION' ELSE 'PROCEDURE' END FROM {p.ProceduresView} r WHERE OWNER=:owner {RoutineFilter} {RoutineScope(p)} AND (:q IS NULL OR INSTR(OBJECT_NAME,:q)>0 OR INSTR(PROCEDURE_NAME,:q)>0 OR INSTR(r.OWNER||'.'||r.OBJECT_NAME||'.'||r.PROCEDURE_NAME,:q)>0) ORDER BY OBJECT_NAME, PROCEDURE_NAME, SUBPROGRAM_ID, OBJECT_ID OFFSET :skip ROWS FETCH NEXT 201 ROWS ONLY");
        Str(cmd,"owner",owner);Str(cmd,"q",q);Num(cmd,"skip",offset);
        await using var r=await cmd.ExecuteReaderAsync(ct);var rows=new List<Routine>();while(await r.ReadAsync(ct))rows.Add(Item(r) with { Kind=r.GetString(7) });return rows;
    }
    public static async Task<Routine> GetObject(OracleConnection db,Profile p,string owner,int objectId,int subId,CancellationToken ct){
        using var cmd=Command(db,$"SELECT {RoutineCols} FROM {p.ProceduresView} r WHERE OWNER=:owner AND OBJECT_ID=:oid AND SUBPROGRAM_ID=:sid {RoutineFilter} {RoutineScope(p)} FETCH FIRST 2 ROWS ONLY");
        Str(cmd,"owner",owner);Num(cmd,"oid",objectId);Num(cmd,"sid",subId);
        await using var r=await cmd.ExecuteReaderAsync(ct);if(!await r.ReadAsync(ct))throw new PolicyException("OBJECT_NOT_FOUND");var x=Item(r);
        if(await r.ReadAsync(ct)||!Policy.Ident(x.Owner)||!Policy.Ident(x.ObjectName)||(x.ProcedureName!=null&&!Policy.Ident(x.ProcedureName)))throw new PolicyException("UNSUPPORTED_OBJECT");return x;
    }
    public static async Task<List<string?[]>> Arguments(OracleConnection db,Profile p,Routine item,CancellationToken ct){
        using var cmd=Command(db,$"SELECT ARGUMENT_NAME, IN_OUT, DATA_TYPE, TO_CHAR(POSITION,'FM9999990'), OVERLOAD, DEFAULTED, OWNER, PACKAGE_NAME, OBJECT_NAME, TO_CHAR(SUBPROGRAM_ID,'FM9999999990'), TYPE_OWNER, TYPE_NAME, TYPE_SUBNAME, TO_CHAR(DATA_LENGTH,'FM9999999990'), TO_CHAR(DATA_PRECISION,'FM9999999990'), TO_CHAR(DATA_SCALE,'FM9999999990') FROM {p.ArgumentsView} WHERE OWNER=:owner AND OBJECT_ID=:oid AND SUBPROGRAM_ID=:sid AND DATA_LEVEL=0 ORDER BY POSITION FETCH FIRST 101 ROWS ONLY");
        Str(cmd,"owner",item.Owner);Num(cmd,"oid",item.ObjectId);Num(cmd,"sid",item.SubprogramId);
        await using var r=await cmd.ExecuteReaderAsync(ct);var rows=new List<string?[]>();while(await r.ReadAsync(ct)){
            var a=Enumerable.Range(0,16).Select(i=>Text(r,i)).ToArray();
            if((a[0]!=null&&!Policy.Ident(a[0]))||a[6]!=item.Owner||a[7]!=(item.ProcedureName==null?null:item.ObjectName)||a[8]!=(item.ProcedureName??item.ObjectName)||a[4]!=item.Overload)throw new PolicyException("METADATA_MISMATCH");rows.Add(a);
        }
        if(rows.Count>100||(rows.Count==0&&item.ObjectType=="FUNCTION"))throw new PolicyException("UNSUPPORTED_METADATA");return rows;
    }
    public static async Task<List<string?[]>> Read(OracleConnection db,ReadView v,string[] keys,CancellationToken ct){
        // All interpolated identifiers come from startup-validated server configuration only.
        var fields=new[]{v.Key}.Concat(v.Columns).ToArray();var binds=keys.Select((_,i)=>":k"+i).ToArray();
        using var cmd=Command(db,$"SELECT {string.Join(",",fields)} FROM {v.Object} WHERE {v.Key} IN ({string.Join(",",binds)}) ORDER BY {v.Key} FETCH FIRST 501 ROWS ONLY");
        for(int i=0;i<keys.Length;i++)Str(cmd,"k"+i,keys[i]);
        await using var r=await cmd.ExecuteReaderAsync(ct);
        for(int i=0;i<fields.Length;i++)if(r.GetDataTypeName(i).ToUpperInvariant() is not ("VARCHAR2" or "NVARCHAR2"))throw new PolicyException("VIEW_MUST_RETURN_TEXT");
        var result=new List<string?[]>();int chars=0;while(await r.ReadAsync(ct)){
            var row=Enumerable.Range(0,fields.Length).Select(i=>Text(r,i)).ToArray();
            if(row.Any(s=>s?.Length>2000)||row[0]==null||!keys.Contains(row[0],StringComparer.Ordinal))throw new PolicyException("VIEW_RESULT_INVALID");
            chars+=row.Sum(x=>x?.Length??0);if(chars>500000)throw new PolicyException("RESULT_TOO_LARGE");result.Add(row);
        }return result;
    }
}
