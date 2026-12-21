using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Oracle.ManagedDataAccess.Client;
using Oracle.ManagedDataAccess.Types;

// Phase 4B: DEV only, single-use rollback/commit plans. Commit requires an exact successful rehearsal and separate policy.
public sealed class PilotConfig {
    public bool Enabled {get;init;}
    public PilotRoutine[] Routines {get;init;}=[];
}
public sealed class PilotRoutine {
    public string Id {get;init;}="";
    public string ProfileId {get;init;}="";
    public string Owner {get;init;}="";
    public string Name {get;init;}="";
    public int ObjectId {get;init;}
    public int SubprogramId {get;init;}
    public string LastDdlTime {get;init;}="";
    public string ReviewTicket {get;init;}="";
    public bool ReviewedNoInternalCommitOrSideEffects {get;init;}
    public string ResultParameter {get;init;}="";
    public int SuccessCode {get;init;}
    public PilotArgument[] Arguments {get;init;}=[];
    public string FullName => Owner+"."+Name;
}
public sealed class PilotArgument {
    public string Name {get;init;}="";
    public string Mode {get;init;}="";
    public string Type {get;init;}="";
    public bool Nullable {get;init;}
    public bool ExposeOutput {get;init;}
}
public sealed record PilotInput(int SourceRow, Dictionary<string,string?>? Values);
public sealed record PilotPrepare(string? ProfileId,string? RoutineId,string? CaseId,PilotInput[]? Rows,string? Mode=null);
public sealed record PilotRun(string? ProfileId,string? PlanId,string? Confirmation,string? ReviewerId=null,string? ApprovalSignature=null);
public sealed record PilotCursor(string[] Columns,List<string?[]> Rows,bool Truncated);
public sealed record PilotRowResult(int SourceRow,string Status,string? Error,Dictionary<string,object?> Outputs);
public sealed class ExecutionPilot {
    const int MaxRows=10;
    const int MaxArguments=12;
    static readonly CultureInfo Inv=CultureInfo.InvariantCulture;
    static readonly Regex Ticket=new(@"\A[A-Za-z0-9][A-Za-z0-9_.:/-]{0,79}\z",RegexOptions.CultureInvariant);
    readonly PilotConfig config;
    readonly string journal;
    readonly CommitConfig commitConfig;
    readonly GovernanceConfig governance;
    readonly EnterpriseConfig enterprise;
    readonly EnterpriseAudit audit;
    Plan? pending;
    Rehearsal? rehearsal;
    bool journalFault;
    const string RollbackMode="ROLLBACK_ONLY", CommitMode="COMMIT_ON_SUCCESS";
    sealed record Rehearsal(string BatchId,string Fingerprint,DateTimeOffset Expires);
    sealed record PreparedRow(int SourceRow,Dictionary<string,object> Values,Dictionary<string,string?> Preview);
    sealed record Plan(string Id,Profile Profile,PilotRoutine Routine,string CaseId,DateTimeOffset Expires,PreparedRow[] Rows,DbIdentity Identity,string Mode,string? RehearsalId,string? CommitReviewTicket,string OperatorId,string OperatorSubject);
    public ExecutionPilot(PilotConfig config,CommitConfig commitConfig,GovernanceConfig governance,EnterpriseConfig enterprise,EnterpriseAudit audit,string journal){this.config=config;this.commitConfig=commitConfig;this.governance=governance;this.enterprise=enterprise;this.audit=audit;this.journal=journal;}
    public static PilotConfig Load(string path,JsonSerializerOptions json,IReadOnlyDictionary<string,Profile> active){
        var c=PolicyFile.LoadOptional<PilotConfig>(path,json,"PILOT_CONFIG_INVALID");
        if(c.Routines is null||c.Routines.Length>10)throw new PolicyException("PILOT_CONFIG_INVALID");
        if(!c.Enabled)return c;
        if(c.Routines.Length==0||c.Routines.Any(r=>r is null)||c.Routines.Select(r=>r.Id).Distinct().Count()!=c.Routines.Length)throw new PolicyException("PILOT_CONFIG_INVALID");
        foreach(var r in c.Routines){
            if(!Policy.Ident(r.Id)||!active.TryGetValue(r.ProfileId??"",out var p)||p.Environment!="DEV"||p.MetadataScope!="ExplicitAllowlist"||p.Views.Length!=0||!p.User.StartsWith("ODMS_EXEC_",StringComparison.Ordinal)||p.Owners.Contains(p.User)||!p.Owners.Contains(r.Owner)||!Policy.ApplicationOwner(r.Owner)||!Policy.Ident(r.Name)||r.ObjectId<=0||r.SubprogramId<=0||!DateTime.TryParseExact(r.LastDdlTime,"yyyy-MM-dd HH:mm:ss",Inv,DateTimeStyles.None,out _)||!r.ReviewedNoInternalCommitOrSideEffects||r.ReviewTicket is null||!Ticket.IsMatch(r.ReviewTicket)||p.ProceduresView!="SYS.ALL_PROCEDURES"||p.ArgumentsView!="SYS.ALL_ARGUMENTS")throw new PolicyException("PILOT_ROUTINE_NOT_APPROVED");
            var a=r.Arguments;
            if(a is null||a.Length is <1 or >MaxArguments||a.Any(x=>x is null)||a.Select(x=>x.Name).Distinct().Count()!=a.Length||a.All(x=>x.Mode=="OUT"))throw new PolicyException("PILOT_SIGNATURE_INVALID");
            foreach(var x in a)if(!Policy.Ident(x.Name)||x.Mode is not ("IN" or "OUT" or "IN OUT")||x.Type is not ("VARCHAR2" or "NUMBER" or "DATE" or "SYS_REFCURSOR")||(x.Type=="SYS_REFCURSOR"&&x.Mode!="OUT")||(x.Mode=="IN"&&x.ExposeOutput))throw new PolicyException("PILOT_SIGNATURE_INVALID");
            if(a.Count(x=>x.Type=="SYS_REFCURSOR")>1||!a.Any(x=>x.Name==r.ResultParameter&&x.Mode=="OUT"&&x.Type=="NUMBER"))throw new PolicyException("PILOT_RESULT_RULE_REQUIRED");
        }
        return c;
    }
    public bool Enabled=>enterprise.Enabled&&audit.Configured&&config.Enabled&&Environment.GetEnvironmentVariable("ODMS_ENABLE_EXECUTION_PILOT")=="YES";
    public bool CommitEnabled=>Enabled&&commitConfig.Enabled&&governance.Enabled&&Environment.GetEnvironmentVariable("ODMS_ENABLE_COMMIT_PILOT")=="YES";
    CommitApproval? Approval(PilotRoutine r)=>CommitEnabled&&GovernancePolicy.HasReviewer(governance,r.ProfileId)?commitConfig.Approvals.SingleOrDefault(a=>a.RoutineId==r.Id&&a.ProfileId==r.ProfileId):null;
    public object[] List(Profile p)=>Enabled?config.Routines.Where(r=>r.ProfileId==p.Id).Select(r=>(object)new {r.Id,r.FullName,r.ResultParameter,r.SuccessCode,r.ReviewTicket,r.Arguments,canCommit=Approval(r)!=null}).ToArray():[];
    PilotRoutine Find(Profile p,string? id){if(!Enabled)throw new PolicyException("PILOT_DISABLED");return config.Routines.SingleOrDefault(r=>r.ProfileId==p.Id&&r.Id==id)??throw new PolicyException("PILOT_ROUTINE_NOT_ALLOWED");}
    void CheckJournal(PilotRoutine? routine=null,string? caseId=null){
        if(journalFault)throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
        Directory.CreateDirectory(journal);
        foreach(var suffix in new[]{".end.json",".commit-intent.json"})
            foreach(var entry in Directory.EnumerateFiles(journal,"*"+suffix))
                if(!File.Exists(entry[..^suffix.Length]+".start.json"))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
        foreach(var start in Directory.EnumerateFiles(journal,"*.start.json")){
            var prefix=start[..^".start.json".Length];var end=prefix+".end.json";
            if(!File.Exists(end))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
            try{
                using var sd=JsonDocument.Parse(File.ReadAllText(start));using var ed=JsonDocument.Parse(File.ReadAllText(end));
                var sr=sd.RootElement;var er=ed.RootElement;
                var id=sr.GetProperty("batchId").GetString();var status=er.GetProperty("status").GetString();
                var mode=sr.TryGetProperty("mode",out var m)?m.GetString():RollbackMode;
                if(id!=Path.GetFileName(prefix)||er.GetProperty("batchId").GetString()!=id||mode is not (RollbackMode or CommitMode)||status is not ("ROLLBACK_ACKNOWLEDGED" or "FAILED_ROLLBACK_ACKNOWLEDGED" or "NOT_STARTED" or "COMMIT_ACKNOWLEDGED"))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                var journalVersion=sr.TryGetProperty("journalVersion",out var jv)?jv.GetInt32():1;
                if(journalVersion is not (1 or 2 or 3)||(journalVersion>=2&&(!er.TryGetProperty("journalVersion",out var ev)||ev.GetInt32()!=journalVersion)))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                if(journalVersion>=2&&mode==CommitMode&&(!sr.TryGetProperty("reviewerId",out var ri)||!Policy.Ident(ri.GetString())||!sr.TryGetProperty("reviewerKeyFingerprint",out var rk)||!Regex.IsMatch(rk.GetString()??"",@"\A[0-9A-F]{64}\z")))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                if(journalVersion==3&&(!Policy.Ident(sr.GetProperty("operatorId").GetString())||sr.GetProperty("operatorId").GetString()!=er.GetProperty("operatorId").GetString()||!er.GetProperty("auditEndAcknowledged").GetBoolean()||(status!="NOT_STARTED"&&!er.GetProperty("auditStartAcknowledged").GetBoolean())))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                if(er.TryGetProperty("mode",out var em)&&em.GetString()!=mode)throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                if(status=="COMMIT_ACKNOWLEDGED"){
                    if(mode!=CommitMode||er.GetProperty("failed").GetBoolean()||er.GetProperty("attempted").GetInt32()!=sr.GetProperty("rowCount").GetInt32()||!File.Exists(prefix+".commit-intent.json"))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                    using var intent=JsonDocument.Parse(File.ReadAllText(prefix+".commit-intent.json"));
                    if(intent.RootElement.GetProperty("batchId").GetString()!=id||intent.RootElement.GetProperty("rehearsalId").GetString()!=sr.GetProperty("rehearsalId").GetString())throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                    if(journalVersion>=2&&(intent.RootElement.GetProperty("journalVersion").GetInt32()!=journalVersion||intent.RootElement.GetProperty("reviewerId").GetString()!=sr.GetProperty("reviewerId").GetString()||intent.RootElement.GetProperty("reviewerKeyFingerprint").GetString()!=sr.GetProperty("reviewerKeyFingerprint").GetString()))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                    if(journalVersion==3&&(intent.RootElement.GetProperty("operatorId").GetString()!=sr.GetProperty("operatorId").GetString()||!er.GetProperty("auditIntentAcknowledged").GetBoolean()))throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");
                    // Conservative local duplicate barrier, including aliases to the same routine.
                    if(routine!=null&&sr.GetProperty("routine").GetString()==routine.FullName&&string.Equals(sr.GetProperty("caseId").GetString(),caseId,StringComparison.OrdinalIgnoreCase))throw new PolicyException("COMMIT_CASE_ALREADY_COMPLETED");
                }
            }catch(Exception ex) when(ex is JsonException or KeyNotFoundException or InvalidOperationException or FormatException or IOException or UnauthorizedAccessException){throw new PolicyException("PILOT_RECONCILIATION_REQUIRED");}
        }
    }
    static string Fingerprint(Profile p,PilotRoutine r,string caseId,PreparedRow[] rows,DbIdentity identity,string operatorSubject)=>Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(new {profile=p.Id,routine=r.Id,caseId,identity,operatorSubject,rows=rows.Select(x=>new {x.SourceRow,values=x.Preview})})));
    static async Task<string?> TransactionId(OracleConnection db,bool create,CancellationToken ct){
        using var cmd=new OracleCommand(create?"BEGIN :x := SYS.DBMS_TRANSACTION.LOCAL_TRANSACTION_ID(TRUE); END;":"BEGIN :x := SYS.DBMS_TRANSACTION.LOCAL_TRANSACTION_ID(FALSE); END;",db){BindByName=true,CommandTimeout=5};
        var x=cmd.Parameters.Add("x",OracleDbType.Varchar2,128);x.Direction=ParameterDirection.Output;
        await cmd.ExecuteNonQueryAsync(ct);
        return x.Value switch{OracleString v when !v.IsNull=>v.Value,string v=>v,_=>null};
    }
    static void WriteNew(string path,object value){using var f=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None,4096,FileOptions.WriteThrough);JsonSerializer.Serialize(f,value);f.Flush(true);}
    static object ConvertInput(PilotArgument a,string? v){
        if(string.IsNullOrEmpty(v)){if(!a.Nullable)throw new PolicyException("PILOT_NULL_NOT_ALLOWED");return DBNull.Value;}
        if(v.Length>1000||Encoding.UTF8.GetByteCount(v)>2000||v.Any(char.IsControl))throw new PolicyException("PILOT_VALUE_INVALID");
        if(a.Type=="VARCHAR2")return v;
        if(a.Type=="NUMBER"&&Regex.IsMatch(v,@"\A[+-]?[0-9]{1,18}(?:\.[0-9]{1,6})?\z")&&decimal.TryParse(v,NumberStyles.AllowLeadingSign|NumberStyles.AllowDecimalPoint,Inv,out var n))return n;
        if(a.Type=="DATE"&&DateTime.TryParseExact(v,["yyyy-MM-dd","yyyy-MM-dd HH:mm:ss","yyyy-MM-ddTHH:mm:ss"],Inv,DateTimeStyles.None,out var d))return d;
        throw new PolicyException("PILOT_VALUE_TYPE_INVALID");
    }
    static string? Display(object v)=>v switch{DBNull=>null,decimal n=>n.ToString("G29",Inv),DateTime d=>d.ToString("yyyy-MM-dd HH:mm:ss",Inv),string s=>s,_=>throw new PolicyException("PILOT_VALUE_TYPE_INVALID")};
    static PreparedRow[] ValidateRows(PilotRoutine r,PilotInput[]? rows){
        if(rows is null||rows.Length is <1 or >MaxRows||rows.Any(x=>x is null||x.SourceRow<=0)||rows.Select(x=>x.SourceRow).Distinct().Count()!=rows.Length)throw new PolicyException("PILOT_ROWS_INVALID");
        var inputs=r.Arguments.Where(a=>a.Mode!="OUT").ToArray();var seen=new HashSet<string>();var result=new List<PreparedRow>();
        foreach(var row in rows){
            if(row.Values is null||row.Values.Count!=inputs.Length||inputs.Any(a=>!row.Values.ContainsKey(a.Name)))throw new PolicyException("PILOT_MAPPING_MISMATCH");
            var vals=inputs.ToDictionary(a=>a.Name,a=>ConvertInput(a,row.Values[a.Name]),StringComparer.Ordinal);
            var preview=vals.ToDictionary(x=>x.Key,x=>Display(x.Value),StringComparer.Ordinal);
            if(!seen.Add(JsonSerializer.Serialize(preview)))throw new PolicyException("PILOT_DUPLICATE_INPUT");
            result.Add(new(row.SourceRow,vals,preview));
        }return result.ToArray();
    }
    static async Task VerifyRoutine(OracleConnection db,Profile p,PilotRoutine r,CancellationToken ct){
        // Only standalone, non-overloaded PROCEDURE wrappers reviewed by DBA. No arbitrary SQL.
        await Db.VerifyOwner(db,p,r.Owner,ct);
        var item=await Db.GetObject(db,p,r.Owner,r.ObjectId,r.SubprogramId,ct);
        if(item.ObjectType!="PROCEDURE"||item.ProcedureName!=null||item.Overload!=null||item.ObjectName!=r.Name)throw new PolicyException("PILOT_METADATA_CHANGED");
        using(var cmd=new OracleCommand("SELECT TO_CHAR(LAST_DDL_TIME,'YYYY-MM-DD HH24:MI:SS') FROM SYS.ALL_OBJECTS WHERE OWNER=:o AND OBJECT_NAME=:n AND OBJECT_ID=:i AND OBJECT_TYPE='PROCEDURE' AND STATUS='VALID' AND ORACLE_MAINTAINED='N'",db){BindByName=true,CommandTimeout=10}){
            cmd.Parameters.Add("o",OracleDbType.Varchar2,r.Owner,ParameterDirection.Input);cmd.Parameters.Add("n",OracleDbType.Varchar2,r.Name,ParameterDirection.Input);cmd.Parameters.Add("i",OracleDbType.Int32,r.ObjectId,ParameterDirection.Input);
            if((await cmd.ExecuteScalarAsync(ct))?.ToString()!=r.LastDdlTime)throw new PolicyException("PILOT_REVIEW_EXPIRED");
        }
        var args=await Db.Arguments(db,p,item,ct);
        if(args.Count!=r.Arguments.Length)throw new PolicyException("PILOT_METADATA_CHANGED");
        for(int i=0;i<args.Count;i++){
            var m=args[i];var a=r.Arguments[i];var type=m[2]=="REF CURSOR"?"SYS_REFCURSOR":m[2];
            if(m[0]!=a.Name||(m[1]?.Replace("/"," "))!=a.Mode||type!=a.Type||m[3]!=(i+1).ToString(Inv)||m[10]!=null||m[11]!=null||m[12]!=null)throw new PolicyException("PILOT_METADATA_CHANGED");
        }
    }
    // Exact UTF-8 bytes reviewed by the independent key holder; never persisted in the journal.
    static string ApprovalPayload(Plan p)=>JsonSerializer.Serialize(new {
        purpose="ODMS_DEV_COMMIT_V2", operatorId=p.OperatorId, operatorSubject=p.OperatorSubject, planId=p.Id, expiresUtc=p.Expires, profileId=p.Profile.Id,
        environment=p.Profile.Environment, identity=p.Identity, routine=p.Routine.FullName,
        objectId=p.Routine.ObjectId, subprogramId=p.Routine.SubprogramId, lastDdlTime=p.Routine.LastDdlTime,
        caseId=p.CaseId, rehearsalId=p.RehearsalId, reviewTicket=p.CommitReviewTicket,
        resultParameter=p.Routine.ResultParameter, successCode=p.Routine.SuccessCode,
        rows=p.Rows.Select(x=>new {sourceRow=x.SourceRow,values=x.Preview})
    });
    public async Task<object> Prepare(Profile p,PilotPrepare req,EnterpriseActor actor,CancellationToken ct){
        pending=null;actor.CheckFresh();if(!actor.CanExecute||!actor.CanAccess(p.Id))throw new PolicyException("ENTERPRISE_OPERATOR_REQUIRED");var r=Find(p,req.RoutineId);
        var mode=req.Mode??RollbackMode;
        if(mode is not (RollbackMode or CommitMode))throw new PolicyException("PILOT_MODE_INVALID");
        var approval=mode==CommitMode?Approval(r):null;
        if(mode==CommitMode&&approval==null)throw new PolicyException("COMMIT_DISABLED_OR_NOT_APPROVED");
        if(req.CaseId is null||!Ticket.IsMatch(req.CaseId))throw new PolicyException("PILOT_CASE_REQUIRED");
        CheckJournal(mode==CommitMode?r:null,req.CaseId);
        var rows=ValidateRows(r,req.Rows);
        if(mode==RollbackMode)rehearsal=null;
        await using var db=await Db.Open(p,ct);var identity=await Db.Verify(db,p,ct);await VerifyRoutine(db,p,r,ct);
        string? rehearsalId=null;
        if(mode==CommitMode){
            var receipt=rehearsal;
            if(receipt==null||receipt.Expires<=DateTimeOffset.UtcNow||receipt.Fingerprint!=Fingerprint(p,r,req.CaseId,rows,identity,actor.Subject))throw new PolicyException("COMMIT_MATCHING_REHEARSAL_REQUIRED");
            rehearsalId=receipt.BatchId;
        }
        var plan=new Plan(Convert.ToHexString(RandomNumberGenerator.GetBytes(16)),p,r,req.CaseId,(mode==CommitMode?rehearsal!.Expires:DateTimeOffset.UtcNow.AddMinutes(2)),rows,identity,mode,rehearsalId,approval?.ReviewTicket,actor.Id,actor.Subject);pending=plan;
        return new {identity,operatorId=plan.OperatorId,planId=plan.Id,expiresUtc=plan.Expires,routine=r.FullName,caseId=plan.CaseId,mode=plan.Mode,rehearsalId,commitReviewTicket=plan.CommitReviewTicket,approvalRequest=mode==CommitMode?ApprovalPayload(plan):null,reviewers=mode==CommitMode?governance.Reviewers.Where(x=>x.ProfileIds.Contains(p.Id)).Select(x=>x.Id).ToArray():Array.Empty<string>(),resultParameter=r.ResultParameter,successCode=r.SuccessCode,rows=rows.Select(x=>new {x.SourceRow,values=x.Preview})};
    }
    public async Task<object> Run(Profile p,PilotRun req,EnterpriseActor actor,CancellationToken ct){
        if(!Enabled)throw new PolicyException("PILOT_DISABLED");
        actor.CheckFresh();if(!actor.CanExecute||!actor.CanAccess(p.Id))throw new PolicyException("ENTERPRISE_OPERATOR_REQUIRED");
        var plan=pending;
        if(plan is not null&&plan.OperatorSubject!=actor.Subject)throw new PolicyException("ENTERPRISE_PLAN_OWNER_MISMATCH");
        pending=null;
        if(plan is null||plan.Profile.Id!=p.Id||plan.Id!=req.PlanId||plan.Expires<=DateTimeOffset.UtcNow||req.Confirmation!=(plan.Mode==CommitMode?"COMMIT DEV "+plan.Id:"RUN DEV ROLLBACK"))throw new PolicyException("PILOT_CONFIRMATION_INVALID_OR_EXPIRED");
        var commit=plan.Mode==CommitMode;
        string? reviewerKey=null;
        Find(p,plan.Routine.Id);CheckJournal(commit?plan.Routine:null,plan.CaseId);
        if(commit){
            if(!EnterprisePolicy.IsIndependent(enterprise,actor,req.ReviewerId))throw new PolicyException("ENTERPRISE_REVIEWER_NOT_INDEPENDENT");
            reviewerKey=GovernancePolicy.Verify(governance,p.Id,ApprovalPayload(plan),req.ReviewerId,req.ApprovalSignature);
            var receipt=rehearsal;rehearsal=null; // Never replay a commit, even after a connection failure.
            if(Approval(plan.Routine)?.ReviewTicket!=plan.CommitReviewTicket||receipt==null||receipt.Expires<=DateTimeOffset.UtcNow||receipt.BatchId!=plan.RehearsalId||receipt.Fingerprint!=Fingerprint(p,plan.Routine,plan.CaseId,plan.Rows,plan.Identity,actor.Subject))throw new PolicyException("COMMIT_MATCHING_REHEARSAL_REQUIRED");
        }else rehearsal=null;
        await using var db=await Db.Open(p,ct,readOnly:false);
        using var tx=db.BeginTransaction(IsolationLevel.ReadCommitted);
        var identity=await Db.Verify(db,p,ct);
        if(identity!=plan.Identity)throw new PolicyException("DB_IDENTITY_MISMATCH");
        await VerifyRoutine(db,p,plan.Routine,ct);
        var xid=await TransactionId(db,true,ct);
        if(string.IsNullOrEmpty(xid))throw new PolicyException("PILOT_TRANSACTION_ID_UNAVAILABLE");
        var file=Path.Combine(journal,plan.Id);var marker="ODMS_"+Convert.ToHexString(RandomNumberGenerator.GetBytes(10));
        tx.Save(marker);
        ct.ThrowIfCancellationRequested();
        try{WriteNew(file+".start.json",new {journalVersion=3,batchId=plan.Id,profile=p.Id,routine=plan.Routine.FullName,caseId=plan.CaseId,reviewTicket=plan.Routine.ReviewTicket,mode=plan.Mode,rehearsalId=plan.RehearsalId,commitReviewTicket=plan.CommitReviewTicket,reviewerId=commit?req.ReviewerId:null,reviewerKeyFingerprint=reviewerKey,startedUtc=DateTimeOffset.UtcNow,rowCount=plan.Rows.Length,operatorId=actor.Id});}
        catch{journalFault=true;throw new PolicyException("PILOT_JOURNAL_WRITE_FAILED");}
        var rows=new List<PilotRowResult>();string? failure=null;
        object? transactionGuardEvidence=null;
        bool auditStartAcknowledged=false,auditIntentAcknowledged=false,auditEndAcknowledged=false;
        Task Audit(string phase,string? status,CancellationToken token)=>audit.Send(plan.Id,phase,actor,p.Id,identity,plan.Routine.FullName,plan.CaseId,plan.Mode,plan.Rows.Length,commit?req.ReviewerId:null,reviewerKey,commit?plan.CommitReviewTicket:plan.Routine.ReviewTicket,status,token);int? failedRow=null;bool started=false;bool boundaryUncertain=false;
        try{
            actor.CheckFresh();
            await Audit("START",null,ct);auditStartAcknowledged=true; // No routine call until the independent collector acknowledges.
            foreach(var row in plan.Rows){
                actor.CheckFresh();
                ct.ThrowIfCancellationRequested();failedRow=row.SourceRow;started=true;
                var rr=await Call(db,plan.Routine,row,ct);rows.Add(rr);
                if(await TransactionId(db,false,ct)!=xid){boundaryUncertain=true;throw new PolicyException("PILOT_TRANSACTION_BOUNDARY_CHANGED");}
                if(rr.Status!="CALL_OK"){failure=rr.Error;break;}
                failedRow=null;
            }
        }catch(Exception ex){failure=ex is OracleException oe?$"ORA-{oe.Number:D5}":ex is PolicyException pe?pe.Code:ex is OperationCanceledException?"TIMEOUT_OR_CANCELLED":"PILOT_CALL_FAILED";}
        if(failure!=null&&failedRow is int f&&!rows.Any(x=>x.SourceRow==f))rows.Add(new(f,"CALL_FAILED",failure,new()));
        // No COMMIT if even one row failed or request was cancelled before the final gate.
        if(ct.IsCancellationRequested)failure??="TIMEOUT_OR_CANCELLED";
        string status;
        if(commit&&failure==null&&rows.Count==plan.Rows.Length&&!boundaryUncertain){
            bool intentWritten=false;bool commitInvoked=false;
            try{
                actor.CheckFresh();
                if(plan.Expires<=DateTimeOffset.UtcNow||Approval(plan.Routine)?.ReviewTicket!=plan.CommitReviewTicket)throw new PolicyException("COMMIT_DISABLED_OR_NOT_APPROVED");
                await VerifyRoutine(db,p,plan.Routine,ct);
                if(await TransactionId(db,false,ct)!=xid){boundaryUncertain=true;throw new PolicyException("PILOT_TRANSACTION_BOUNDARY_CHANGED");}
                ct.ThrowIfCancellationRequested();
                WriteNew(file+".commit-intent.json",new {journalVersion=3,batchId=plan.Id,rehearsalId=plan.RehearsalId,reviewerId=req.ReviewerId,reviewerKeyFingerprint=reviewerKey,operatorId=actor.Id,utc=DateTimeOffset.UtcNow});intentWritten=true;
                await Audit("COMMIT_INTENT",null,ct);auditIntentAcknowledged=true;
                actor.CheckFresh();ct.ThrowIfCancellationRequested();
                if(plan.Expires<=DateTimeOffset.UtcNow||Approval(plan.Routine)?.ReviewTicket!=plan.CommitReviewTicket)throw new PolicyException("COMMIT_DISABLED_OR_NOT_APPROVED");
                commitInvoked=true;tx.Commit();status="COMMIT_ACKNOWLEDGED";
            }catch(Exception ex){
                failure=ex is PolicyException pe?pe.Code:ex is OperationCanceledException?"TIMEOUT_OR_CANCELLED":ex is OracleException oe?$"ORA-{oe.Number:D5}":"COMMIT_OR_JOURNAL_FAILED";
                if(commitInvoked){status="UNKNOWN";if(ex is OracleException oracleError)transactionGuardEvidence=TransactionGuardEvidence(oracleError);try{tx.Rollback();}catch{}} // Never infer commit outcome from cleanup.
                else {if(!intentWritten&&(ex is IOException or UnauthorizedAccessException))journalFault=true;status=await Rollback();}
            }
        }else status=await Rollback();
        async Task<string> Rollback(){
            try{
                using var cleanup=new CancellationTokenSource(TimeSpan.FromSeconds(10));
                if(await TransactionId(db,false,cleanup.Token)!=xid)boundaryUncertain=true;
                tx.Rollback(marker);tx.Rollback();
                return boundaryUncertain?"UNKNOWN":started?(failure==null?"ROLLBACK_ACKNOWLEDGED":"FAILED_ROLLBACK_ACKNOWLEDGED"):"NOT_STARTED";
            }catch{try{tx.Rollback();}catch{}return "UNKNOWN";}
        }
        var observedStatus=status;
        try{using var auditDeadline=new CancellationTokenSource(TimeSpan.FromSeconds(10));await Audit("END",observedStatus,auditDeadline.Token);auditEndAcknowledged=true;}
        catch{journalFault=true;status="UNKNOWN";failure??="ENTERPRISE_AUDIT_OUTCOME_NOT_ACKNOWLEDGED";}
        try{WriteNew(file+".end.json",new {journalVersion=3,batchId=plan.Id,mode=plan.Mode,status,observedStatus,finishedUtc=DateTimeOffset.UtcNow,attempted=rows.Count,failed=failure!=null,error=failure,operatorId=actor.Id,auditStartAcknowledged,auditIntentAcknowledged,auditEndAcknowledged,transactionGuardEvidence});}
        catch{journalFault=true;status="UNKNOWN";}
        if(!commit&&status=="ROLLBACK_ACKNOWLEDGED"&&failure==null&&rows.Count==plan.Rows.Length&&!journalFault)
            rehearsal=new(plan.Id,Fingerprint(p,plan.Routine,plan.CaseId,plan.Rows,identity,actor.Subject),DateTimeOffset.UtcNow.AddMinutes(10));
        return new {identity,batchId=plan.Id,status,error=failure,rows,notAttempted=plan.Rows.Length-rows.Count,mode=plan.Mode,rehearsalId=plan.RehearsalId};
    }
    // Capture driver-reported evidence only; never infer outcome from a rollback cleanup or retry.
    static object? TransactionGuardEvidence(OracleException ex){
        try{
            var logical=ex.OracleLogicalTransaction;
            if(logical is null)return null;
            byte[]? ltxid=logical.LogicalTransactionId;
            return new {committed=logical.Committed,userCallCompleted=logical.UserCallCompleted,logicalTransactionId=ltxid is {Length: >0 and <=128}?Convert.ToHexString(ltxid):null};
        }catch{return null;}
    }
    static OracleDbType DbTypeOf(string s)=>s switch{"VARCHAR2"=>OracleDbType.Varchar2,"NUMBER"=>OracleDbType.Decimal,"DATE"=>OracleDbType.Date,"SYS_REFCURSOR"=>OracleDbType.RefCursor,_=>throw new PolicyException("PILOT_SIGNATURE_INVALID")};
    static string? Scalar(object? value)=>value switch{null=>null,DBNull=>null,OracleString s=>s.IsNull?null:Limit(s.Value),OracleDecimal n=>n.IsNull?null:n.ToString(),OracleDate d=>d.IsNull?null:d.Value.ToString("yyyy-MM-dd HH:mm:ss",Inv),string s=>Limit(s),decimal n=>n.ToString("G29",Inv),DateTime d=>d.ToString("yyyy-MM-dd HH:mm:ss",Inv),_=>throw new PolicyException("PILOT_OUTPUT_TYPE_INVALID")};
    static string Limit(string s)=>s.Length<=500?s:s[..500]+" [truncated]";
    static async Task<PilotRowResult> Call(OracleConnection db,PilotRoutine r,PreparedRow row,CancellationToken ct){
        using var cmd=new OracleCommand("BEGIN "+r.FullName+"("+string.Join(",",r.Arguments.Select((a,i)=>a.Name+"=>:p"+i))+"); END;",db){BindByName=true,CommandTimeout=5};
        for(int i=0;i<r.Arguments.Length;i++){
            var a=r.Arguments[i];var q=cmd.Parameters.Add("p"+i,DbTypeOf(a.Type));q.Direction=a.Mode switch{"IN"=>ParameterDirection.Input,"OUT"=>ParameterDirection.Output,_=>ParameterDirection.InputOutput};
            if(a.Type=="VARCHAR2")q.Size=4000;
            if(a.Mode!="OUT")q.Value=row.Values[a.Name];
        }
        try{
            await cmd.ExecuteNonQueryAsync(ct);
            var outputs=new Dictionary<string,object?>();bool success=false;
            for(int i=0;i<r.Arguments.Length;i++){
                var a=r.Arguments[i];if(a.Mode=="IN")continue;var v=cmd.Parameters[i].Value;
                if(a.Name==r.ResultParameter){success=v is OracleDecimal n&&!n.IsNull&&n.Value==r.SuccessCode||v is decimal d&&d==r.SuccessCode;outputs[a.Name]=Scalar(v);}
                else if(a.ExposeOutput){outputs[a.Name]=a.Type=="SYS_REFCURSOR"?(v is OracleRefCursor cursor&&!cursor.IsNull?await PreviewCursor(cursor,ct):null):Scalar(v);}
            }
            return new(row.SourceRow,success?"CALL_OK":"BUSINESS_FAILED",success?null:"PILOT_BUSINESS_RESULT_MISMATCH",outputs);
        }finally{foreach(OracleParameter q in cmd.Parameters)if(q.Value is OracleRefCursor c)c.Dispose();}
    }
    static async Task<PilotCursor> PreviewCursor(OracleRefCursor c,CancellationToken ct){
        using var reader=c.GetDataReader();if(reader.FieldCount is <1 or >10)throw new PolicyException("PILOT_CURSOR_COLUMNS_UNSUPPORTED");
        var kinds=Enumerable.Range(0,reader.FieldCount).Select(i=>reader.GetDataTypeName(i).ToUpperInvariant()).ToArray();
        if(kinds.Any(k=>k is not ("VARCHAR2" or "NVARCHAR2" or "CHAR" or "NCHAR" or "NUMBER" or "DATE")))throw new PolicyException("PILOT_CURSOR_TYPE_UNSUPPORTED");
        var columns=Enumerable.Range(0,reader.FieldCount).Select(i=>Limit(reader.GetName(i))).ToArray();var rows=new List<string?[]>();bool truncated=false;
        while(await reader.ReadAsync(ct)){if(rows.Count==5){truncated=true;break;}rows.Add(Enumerable.Range(0,reader.FieldCount).Select(i=>reader.IsDBNull(i)?null:kinds[i]=="NUMBER"?reader.GetOracleDecimal(i).ToString():kinds[i]=="DATE"?reader.GetDateTime(i).ToString("yyyy-MM-dd HH:mm:ss",Inv):Limit(reader.GetString(i))).ToArray());}
        return new(columns,rows,truncated);
    }
}
