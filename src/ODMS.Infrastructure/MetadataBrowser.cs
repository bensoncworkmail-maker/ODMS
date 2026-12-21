using Oracle.ManagedDataAccess.Client;
using System.Data;

// Desktop metadata only. All SQL is fixed; catalog object IDs are resolved again
// in the verified session, never interpolated as identifiers or executable SQL.
public static class MetadataBrowser {
    public const int PageSize=100, MaxOffset=1_000_000;
    static readonly string[] Sections=["columns","constraints","indexes","triggers","source","dependencies","dependents","properties","attributes","partitions","subpartitions","ddl","relationships","errors"];
    public static void Validate(CatalogRequest r) {
        if(!Policy.Ident(r.Owner)||r.Offset<0||r.Offset>MaxOffset||r.Offset%PageSize!=0)throw new PolicyException("INVALID_CATALOG_REQUEST");
        var query=Policy.SearchText(r.Query);
        if(r.SearchMode!=null && (r.SearchMode is not ("source" or "column" or "status") || query.Length==0 || r.ObjectType!=null))
            throw new PolicyException("INVALID_SEARCH_MODE");
        if(r.ObjectType is {Length:>23}||r.ObjectType?.Any(c=>!(c is >= 'A' and <= 'Z' or ' ' or '_' or >= '0' and <= '9'))==true)throw new PolicyException("INVALID_OBJECT_TYPE");
    }
    public static void Validate(StructureRequest r) {
        if(!Policy.Ident(r.Owner)||r.ObjectId<=0||r.Section is null||!Sections.Contains(r.Section,StringComparer.Ordinal)||r.Offset<0||r.Offset>MaxOffset||r.Offset%PageSize!=0||(r.Section=="ddl"&&r.Offset!=0))throw new PolicyException("INVALID_STRUCTURE_REQUEST");
    }
    static OracleCommand Command(OracleConnection db,string sql)=>new(sql,db){BindByName=true,CommandTimeout=10};
    static void Bind(OracleCommand c,string n,string? v)=>c.Parameters.Add(n,OracleDbType.Varchar2,(object?)v??DBNull.Value,ParameterDirection.Input);
    static void Bind(OracleCommand c,string n,int v)=>c.Parameters.Add(n,OracleDbType.Int32,v,ParameterDirection.Input);
    static async Task<List<string?[]>> Rows(OracleCommand cmd,CancellationToken ct) {
        await using var r=await cmd.ExecuteReaderAsync(ct);var rows=new List<string?[]>();
        while(await r.ReadAsync(ct)) { var row=new string?[r.FieldCount];for(int i=0;i<row.Length;i++)row[i]=r.IsDBNull(i)?null:r.GetString(i);rows.Add(row); }
        return rows;
    }
    const string CatalogColumns="OBJECT_NAME,OBJECT_TYPE,STATUS,TO_CHAR(OBJECT_ID),SUBOBJECT_NAME,TO_CHAR(CREATED,'YYYY-MM-DD HH24:MI:SS'),TO_CHAR(LAST_DDL_TIME,'YYYY-MM-DD HH24:MI:SS')";
    const string Visible="OWNER=:owner AND ORACLE_MAINTAINED='N' AND OBJECT_ID IS NOT NULL";
    const string Page=" OFFSET :offset ROWS FETCH NEXT 101 ROWS ONLY";
    public static async Task<object> Catalog(CatalogRequest r,Profile p,OracleConnection db,DbIdentity identity,CancellationToken ct) {
        Validate(r);await Db.VerifyOwner(db,p,r.Owner,ct);
        if(r.SearchMode!=null)return await SearchCatalog(r,p,db,identity,ct);
        using var cmd=Command(db,"SELECT "+CatalogColumns+" FROM SYS.ALL_OBJECTS WHERE "+Visible+" AND (:kind IS NULL OR OBJECT_TYPE=:kind) AND (:q IS NULL OR INSTR(UPPER(OBJECT_NAME),:q)>0 OR INSTR(UPPER(SUBOBJECT_NAME),:q)>0) ORDER BY OBJECT_NAME,OBJECT_TYPE,SUBOBJECT_NAME,OBJECT_ID"+Page);
        Bind(cmd,"owner",r.Owner);Bind(cmd,"kind",r.ObjectType);Bind(cmd,"q",Policy.SearchText(r.Query));Bind(cmd,"offset",r.Offset);
        var rows=await Rows(cmd,ct);return new {identity,owner=r.Owner,offset=r.Offset,rows=rows.Take(PageSize),hasMore=rows.Count>PageSize && r.Offset<MaxOffset,limitReached=rows.Count>PageSize && r.Offset==MaxOffset};
    }
    public static bool FullSource(Profile p)=>p.ProceduresView=="SYS.ALL_PROCEDURES"&&p.ArgumentsView=="SYS.ALL_ARGUMENTS";
    const string SourceKinds="'PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION','TRIGGER','TYPE','TYPE BODY','JAVA SOURCE'";
    static async Task<object> SearchCatalog(CatalogRequest r,Profile p,OracleConnection db,DbIdentity identity,CancellationToken ct) {
        if(r.SearchMode=="source"&&!FullSource(p))
            return new {identity,owner=r.Owner,offset=r.Offset,rows=Array.Empty<string[]>(),hasMore=false,limitReached=false,restricted=true};
        const string objects="WITH objs AS (SELECT "+CatalogColumnsForSearch+" FROM SYS.ALL_OBJECTS WHERE "+Visible+" AND SUBOBJECT_NAME IS NULL) ";
        const string fields="SELECT o.OBJECT_NAME,o.OBJECT_TYPE,o.STATUS,TO_CHAR(o.OBJECT_ID),o.SUBOBJECT_NAME,TO_CHAR(o.CREATED,'YYYY-MM-DD HH24:MI:SS'),TO_CHAR(o.LAST_DDL_TIME,'YYYY-MM-DD HH24:MI:SS')";
        const string sort=" ORDER BY o.OBJECT_NAME,o.OBJECT_TYPE,o.OBJECT_ID";
        var sql=r.SearchMode switch {
            "source"=>fields+",TO_CHAR(s.LINE),SUBSTR(s.TEXT,1,240) FROM objs o JOIN SYS.ALL_SOURCE s ON s.OWNER=o.OWNER AND s.NAME=o.OBJECT_NAME AND s.TYPE=o.OBJECT_TYPE WHERE o.OBJECT_TYPE IN ("+SourceKinds+") AND INSTR(UPPER(s.TEXT),:q)>0"+sort+",s.LINE",
            "column"=>fields+",TO_CHAR(c.pos),c.COLUMN_NAME FROM objs o JOIN (SELECT OWNER,TABLE_NAME,COLUMN_NAME,ROW_NUMBER() OVER(PARTITION BY OWNER,TABLE_NAME ORDER BY INTERNAL_COLUMN_ID,COLUMN_NAME) pos FROM SYS.ALL_TAB_COLS WHERE OWNER=:owner) c ON c.OWNER=o.OWNER AND c.TABLE_NAME=o.OBJECT_NAME WHERE o.OBJECT_TYPE IN ('TABLE','VIEW','MATERIALIZED VIEW') AND INSTR(UPPER(c.COLUMN_NAME),:q)>0"+sort+",c.pos",
            "status"=>fields+" FROM objs o WHERE o.STATUS=:q"+sort,
            _=>throw new PolicyException("INVALID_SEARCH_MODE")
        };
        using var cmd=Command(db,objects+sql+Page);
        Bind(cmd,"owner",r.Owner);Bind(cmd,"q",Policy.SearchText(r.Query));Bind(cmd,"offset",r.Offset);
        var rows=await Rows(cmd,ct);
        return new {identity,owner=r.Owner,offset=r.Offset,rows=rows.Take(PageSize),hasMore=rows.Count>PageSize&&r.Offset<MaxOffset,limitReached=rows.Count>PageSize&&r.Offset==MaxOffset};
    }
    const string CatalogColumnsForSearch="OWNER,OBJECT_NAME,OBJECT_TYPE,STATUS,OBJECT_ID,SUBOBJECT_NAME,CREATED,LAST_DDL_TIME";
    // Fixed type mapping: deliberately excludes users, grants, database links and credentials.
    public static string? DdlType(string type)=>type switch {
        "TABLE"=>"TABLE", "VIEW"=>"VIEW", "MATERIALIZED VIEW"=>"MATERIALIZED_VIEW",
        "INDEX"=>"INDEX", "SEQUENCE"=>"SEQUENCE", "PACKAGE"=>"PACKAGE_SPEC",
        "PACKAGE BODY"=>"PACKAGE_BODY", "PROCEDURE"=>"PROCEDURE", "FUNCTION"=>"FUNCTION",
        "TRIGGER"=>"TRIGGER", "TYPE"=>"TYPE_SPEC", "TYPE BODY"=>"TYPE_BODY", _=>null
    };
    public static bool DdlAllowed(Profile p,string type,string? subobject)=>subobject is null&&DdlType(type)!=null&&FullSource(p);
    static string[] Available(Profile p,string type,string? subobject) {
        if(subobject!=null)return [];
        var sections=new List<string>{"dependencies","dependents"};
        if(type is "TABLE" or "VIEW" or "MATERIALIZED VIEW")sections.InsertRange(0,["columns","constraints","indexes","triggers","properties"]);
        // A filtered routine metadata profile must not be bypassed through raw dictionary source.
        if(FullSource(p) && (type is "PACKAGE" or "PACKAGE BODY" or "PROCEDURE" or "FUNCTION" or "TRIGGER" or "TYPE" or "TYPE BODY" or "JAVA SOURCE"))sections.Insert(0,"source");
        if(sections.Contains("source"))sections.Add("errors");
        if(type is "SEQUENCE" or "SYNONYM" or "INDEX" or "TRIGGER")sections.Insert(0,"properties");
        if(type=="TYPE")sections.Insert(0,"attributes");
        if(type=="INDEX")sections.Insert(1,"indexes");
        if(type is "TABLE" or "INDEX"){sections.Add("partitions");sections.Add("subpartitions");}
        if(type=="TABLE")sections.Add("relationships");
        if(DdlAllowed(p,type,subobject))sections.Add("ddl");
        return sections.ToArray();
    }
    public static async Task<object> Structure(StructureRequest r,Profile p,OracleConnection db,DbIdentity identity,CancellationToken ct) {
        Validate(r);await Db.VerifyOwner(db,p,r.Owner,ct);
        using var lookup=Command(db,"SELECT "+CatalogColumns+" FROM SYS.ALL_OBJECTS WHERE "+Visible+" AND OBJECT_ID=:id FETCH FIRST 2 ROWS ONLY");
        Bind(lookup,"owner",r.Owner);Bind(lookup,"id",r.ObjectId);var found=await Rows(lookup,ct);
        if(found.Count!=1)throw new PolicyException("OBJECT_NOT_FOUND_OR_CHANGED");
        var item=found[0];var name=item[0]!;var kind=item[1]!;var available=Available(p,kind,item[4]);
        if(!available.Contains(r.Section,StringComparer.Ordinal))return new {identity,owner=r.Owner,item,sections=available,section=r.Section,offset=r.Offset,headers=Array.Empty<string>(),rows=Array.Empty<string?[]>(),hasMore=false,limitReached=false};
        if(r.Section=="ddl") {
            if(r.Offset!=0)throw new PolicyException("INVALID_DDL_OFFSET");
            var ddlRows=new List<string?[]>();string ddlStatus="unavailable";
            try {
                using var ddl=Command(db,"SELECT SYS.DBMS_METADATA.GET_DDL(:kind,:name,:owner) FROM SYS.DUAL");
                Bind(ddl,"kind",DdlType(kind));Bind(ddl,"name",name);Bind(ddl,"owner",r.Owner);
                await using var reader=await ddl.ExecuteReaderAsync(ct);
                if(await reader.ReadAsync(ct)&&!reader.IsDBNull(0)) {
                    using var clob=reader.GetOracleClob(0);
                    // Reject oversized DDL, never silently return a partial CREATE statement.
                    if(clob.Length>512*1024)ddlStatus="size_limit";
                    else {ct.ThrowIfCancellationRequested();var value=clob.Value;if(value.Length>256*1024)ddlStatus="size_limit";else if(!string.IsNullOrWhiteSpace(value)){ddlRows.Add([value]);ddlStatus="collected";}}
                }
            } catch(OracleException ex) when(ex.Number is 31603 or 31600 or 31604 or 1031) { ddlStatus="unavailable"; }
            return new {identity,owner=r.Owner,item,sections=available,section=r.Section,offset=r.Offset,headers=new[]{"DDL"},rows=ddlRows,hasMore=false,limitReached=ddlStatus=="size_limit",ddlStatus};
        }
        var (sql,headers)=Definition(r.Section!,kind);
        using var cmd=Command(db,sql+Page);Bind(cmd,"owner",r.Owner);Bind(cmd,"name",name);Bind(cmd,"offset",r.Offset);
        if(r.Section is "source" or "errors" or "dependencies" or "dependents")Bind(cmd,"kind",kind);
        var rows=await Rows(cmd,ct);
        return new {identity,owner=r.Owner,item,sections=available,section=r.Section,offset=r.Offset,headers,rows=rows.Take(PageSize),hasMore=rows.Count>PageSize&&r.Offset<MaxOffset,limitReached=rows.Count>PageSize&&r.Offset==MaxOffset};
    }
    // Related-object identifiers outside the selected schema are intentionally not returned.
    static (string,string[]) Definition(string section,string kind)=>section switch {
        "columns"=>("SELECT c.COLUMN_NAME,c.DATA_TYPE,TO_CHAR(c.DATA_LENGTH),TO_CHAR(c.CHAR_LENGTH),c.CHAR_USED,TO_CHAR(c.DATA_PRECISION),TO_CHAR(c.DATA_SCALE),c.NULLABLE,TO_CHAR(c.COLUMN_ID),c.HIDDEN_COLUMN,c.VIRTUAL_COLUMN,c.IDENTITY_COLUMN,TO_CHAR(c.DEFAULT_LENGTH),(SELECT TO_CHAR(MIN(cc.POSITION)) FROM SYS.ALL_CONSTRAINTS a JOIN SYS.ALL_CONS_COLUMNS cc ON cc.OWNER=a.OWNER AND cc.CONSTRAINT_NAME=a.CONSTRAINT_NAME AND cc.TABLE_NAME=a.TABLE_NAME WHERE a.OWNER=c.OWNER AND a.TABLE_NAME=c.TABLE_NAME AND a.CONSTRAINT_TYPE='P' AND a.STATUS='ENABLED' AND cc.COLUMN_NAME=c.COLUMN_NAME),m.COMMENTS FROM SYS.ALL_TAB_COLS c LEFT JOIN SYS.ALL_COL_COMMENTS m ON m.OWNER=c.OWNER AND m.TABLE_NAME=c.TABLE_NAME AND m.COLUMN_NAME=c.COLUMN_NAME WHERE c.OWNER=:owner AND c.TABLE_NAME=:name ORDER BY c.INTERNAL_COLUMN_ID,c.COLUMN_NAME",["Column","Type","Bytes","Chars","Semantics","Precision","Scale","Nullable","Position","Hidden","Virtual","Identity","Default length","PK","Comment"]),
        "relationships"=>("SELECT f.TABLE_NAME,fc.COLUMN_NAME,p.TABLE_NAME,pc.COLUMN_NAME,f.CONSTRAINT_NAME,TO_CHAR(fc.POSITION),f.STATUS FROM SYS.ALL_CONSTRAINTS f JOIN SYS.ALL_CONSTRAINTS p ON p.OWNER=f.R_OWNER AND p.CONSTRAINT_NAME=f.R_CONSTRAINT_NAME JOIN SYS.ALL_CONS_COLUMNS fc ON fc.OWNER=f.OWNER AND fc.CONSTRAINT_NAME=f.CONSTRAINT_NAME AND fc.TABLE_NAME=f.TABLE_NAME JOIN SYS.ALL_CONS_COLUMNS pc ON pc.OWNER=p.OWNER AND pc.CONSTRAINT_NAME=p.CONSTRAINT_NAME AND pc.TABLE_NAME=p.TABLE_NAME AND pc.POSITION=fc.POSITION WHERE f.OWNER=:owner AND p.OWNER=:owner AND f.CONSTRAINT_TYPE='R' AND (f.TABLE_NAME=:name OR p.TABLE_NAME=:name) ORDER BY f.TABLE_NAME,f.CONSTRAINT_NAME,fc.POSITION",["Child table","Child column","Parent table","Parent column","Foreign key","Position","Status"]),
        "constraints"=>("SELECT a.CONSTRAINT_NAME,a.CONSTRAINT_TYPE,a.STATUS,c.COLUMN_NAME,TO_CHAR(c.POSITION),CASE WHEN a.R_OWNER=a.OWNER THEN a.R_CONSTRAINT_NAME WHEN a.R_OWNER IS NOT NULL THEN '[outside schema]' END,a.DELETE_RULE,a.DEFERRABLE,a.DEFERRED,a.VALIDATED,a.SEARCH_CONDITION_VC FROM SYS.ALL_CONSTRAINTS a LEFT JOIN SYS.ALL_CONS_COLUMNS c ON c.OWNER=a.OWNER AND c.CONSTRAINT_NAME=a.CONSTRAINT_NAME AND c.TABLE_NAME=a.TABLE_NAME WHERE a.OWNER=:owner AND a.TABLE_NAME=:name ORDER BY a.CONSTRAINT_NAME,c.POSITION,c.COLUMN_NAME",["Constraint","Type","Status","Column","Position","Referenced constraint","Delete rule","Deferrable","Deferred","Validated","Condition (preview)"]),
        "indexes"=>("SELECT i.INDEX_NAME,i.INDEX_TYPE,i.UNIQUENESS,i.STATUS,c.COLUMN_NAME,TO_CHAR(c.COLUMN_POSITION),c.DESCEND FROM SYS.ALL_INDEXES i LEFT JOIN SYS.ALL_IND_COLUMNS c ON c.INDEX_OWNER=i.OWNER AND c.INDEX_NAME=i.INDEX_NAME WHERE i.OWNER=:owner AND "+(kind=="INDEX"?"i.INDEX_NAME=:name AND i.TABLE_OWNER=:owner":"i.TABLE_OWNER=:owner AND i.TABLE_NAME=:name")+" ORDER BY i.INDEX_NAME,c.COLUMN_POSITION",["Index","Type","Uniqueness","Status","Column","Position","Direction"]),
        "triggers"=>("SELECT TRIGGER_NAME,TRIGGER_TYPE,TRIGGERING_EVENT,STATUS FROM SYS.ALL_TRIGGERS WHERE OWNER=:owner AND TABLE_OWNER=:owner AND TABLE_NAME=:name ORDER BY TRIGGER_NAME",["Trigger","Type","Event","Status"]),
        "errors"=>("SELECT TO_CHAR(LINE),TO_CHAR(POSITION),ATTRIBUTE,TEXT FROM SYS.ALL_ERRORS WHERE OWNER=:owner AND NAME=:name AND TYPE=:kind ORDER BY SEQUENCE",["Line","Position","Severity","Message"]),
        "source"=>("SELECT TO_CHAR(LINE),TEXT FROM SYS.ALL_SOURCE WHERE OWNER=:owner AND NAME=:name AND TYPE=:kind ORDER BY LINE",["Line","Source"]),
        "dependencies"=>("SELECT REFERENCED_NAME,REFERENCED_TYPE,DEPENDENCY_TYPE FROM SYS.ALL_DEPENDENCIES WHERE OWNER=:owner AND NAME=:name AND TYPE=:kind AND REFERENCED_OWNER=:owner AND REFERENCED_LINK_NAME IS NULL ORDER BY REFERENCED_NAME,REFERENCED_TYPE,DEPENDENCY_TYPE",["Referenced object","Type","Dependency"]),
        "dependents"=>("SELECT NAME,TYPE,DEPENDENCY_TYPE FROM SYS.ALL_DEPENDENCIES WHERE OWNER=:owner AND REFERENCED_OWNER=:owner AND REFERENCED_NAME=:name AND REFERENCED_TYPE=:kind AND REFERENCED_LINK_NAME IS NULL ORDER BY NAME,TYPE,DEPENDENCY_TYPE",["Dependent object","Type","Dependency"]),
        "attributes"=>("SELECT ATTR_NAME,ATTR_TYPE_NAME,TO_CHAR(LENGTH),TO_CHAR(PRECISION),TO_CHAR(SCALE),TO_CHAR(ATTR_NO) FROM SYS.ALL_TYPE_ATTRS WHERE OWNER=:owner AND TYPE_NAME=:name ORDER BY ATTR_NO",["Attribute","Type","Length","Precision","Scale","Position"]),
        "partitions"=>kind=="INDEX"?("SELECT PARTITION_NAME,TO_CHAR(PARTITION_POSITION),TABLESPACE_NAME,STATUS FROM SYS.ALL_IND_PARTITIONS WHERE INDEX_OWNER=:owner AND INDEX_NAME=:name ORDER BY PARTITION_POSITION,PARTITION_NAME",["Partition","Position","Tablespace","Status"]):("SELECT PARTITION_NAME,TO_CHAR(PARTITION_POSITION),TABLESPACE_NAME,COMPOSITE FROM SYS.ALL_TAB_PARTITIONS WHERE TABLE_OWNER=:owner AND TABLE_NAME=:name ORDER BY PARTITION_POSITION,PARTITION_NAME",["Partition","Position","Tablespace","Composite"]),
        "subpartitions"=>kind=="INDEX"?("SELECT PARTITION_NAME,SUBPARTITION_NAME,TO_CHAR(SUBPARTITION_POSITION),TABLESPACE_NAME,STATUS FROM SYS.ALL_IND_SUBPARTITIONS WHERE INDEX_OWNER=:owner AND INDEX_NAME=:name ORDER BY PARTITION_NAME,SUBPARTITION_POSITION,SUBPARTITION_NAME",["Partition","Subpartition","Position","Tablespace","Status"]):("SELECT PARTITION_NAME,SUBPARTITION_NAME,TO_CHAR(SUBPARTITION_POSITION),TABLESPACE_NAME FROM SYS.ALL_TAB_SUBPARTITIONS WHERE TABLE_OWNER=:owner AND TABLE_NAME=:name ORDER BY PARTITION_NAME,SUBPARTITION_POSITION,SUBPARTITION_NAME",["Partition","Subpartition","Position","Tablespace"]),
        "properties"=>kind switch {
            "TABLE"=>("SELECT t.TEMPORARY,t.PARTITIONED,t.IOT_TYPE,t.TABLESPACE_NAME,t.STATUS,c.COMMENTS FROM SYS.ALL_TABLES t LEFT JOIN SYS.ALL_TAB_COMMENTS c ON c.OWNER=t.OWNER AND c.TABLE_NAME=t.TABLE_NAME WHERE t.OWNER=:owner AND t.TABLE_NAME=:name ORDER BY t.TABLE_NAME",["Temporary","Partitioned","IOT type","Tablespace","Status","Comment"]),
            "VIEW"=>("SELECT TO_CHAR(TEXT_LENGTH),TEXT_VC,READ_ONLY FROM SYS.ALL_VIEWS WHERE OWNER=:owner AND VIEW_NAME=:name ORDER BY VIEW_NAME",["Text length","Definition (preview)","Read only"]),
            "MATERIALIZED VIEW"=>("SELECT REFRESH_MODE,REFRESH_METHOD,BUILD_MODE,STALENESS,COMPILE_STATE FROM SYS.ALL_MVIEWS WHERE OWNER=:owner AND MVIEW_NAME=:name ORDER BY MVIEW_NAME",["Refresh mode","Method","Build mode","Staleness","Compile state"]),
            "SEQUENCE"=>("SELECT TO_CHAR(MIN_VALUE),TO_CHAR(MAX_VALUE),TO_CHAR(INCREMENT_BY),CYCLE_FLAG,ORDER_FLAG,TO_CHAR(CACHE_SIZE) FROM SYS.ALL_SEQUENCES WHERE SEQUENCE_OWNER=:owner AND SEQUENCE_NAME=:name ORDER BY SEQUENCE_NAME",["Min","Max","Increment","Cycle","Order","Cache"]),
            "SYNONYM"=>("SELECT CASE WHEN TABLE_OWNER=OWNER AND DB_LINK IS NULL THEN TABLE_NAME ELSE '[outside schema or remote]' END FROM SYS.ALL_SYNONYMS WHERE OWNER=:owner AND SYNONYM_NAME=:name ORDER BY SYNONYM_NAME",["Target"]),
            "INDEX"=>("SELECT INDEX_TYPE,UNIQUENESS,STATUS,PARTITIONED,CASE WHEN TABLE_OWNER=OWNER THEN TABLE_NAME END FROM SYS.ALL_INDEXES WHERE OWNER=:owner AND INDEX_NAME=:name ORDER BY INDEX_NAME",["Type","Uniqueness","Status","Partitioned","Table"]),
            "TRIGGER"=>("SELECT TRIGGER_TYPE,TRIGGERING_EVENT,STATUS,CASE WHEN TABLE_OWNER=OWNER THEN TABLE_NAME END FROM SYS.ALL_TRIGGERS WHERE OWNER=:owner AND TRIGGER_NAME=:name ORDER BY TRIGGER_NAME",["Type","Event","Status","Table"]),
            _=>throw new PolicyException("SECTION_NOT_SUPPORTED")
        },
        _=>throw new PolicyException("SECTION_NOT_SUPPORTED")
    };
}
