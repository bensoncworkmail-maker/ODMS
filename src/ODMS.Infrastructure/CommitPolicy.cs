using System.Text.Json;
using System.Text.RegularExpressions;

public sealed class CommitConfig {
    public bool Enabled {get;init;}
    public CommitApproval[] Approvals {get;init;}=[];
}
public sealed class CommitApproval {
    public string ProfileId {get;init;}="";
    public string RoutineId {get;init;}="";
    public string ReviewTicket {get;init;}="";
    public string IntegrationEvidence {get;init;}="";
    public bool Phase4AIntegrationVerified {get;init;}
    public bool ReviewedCommitAndBusinessChecks {get;init;}
}
public static class CommitPolicy {
    static bool Ticket(string? value)=>value!=null&&!value.StartsWith("REPLACE_",StringComparison.OrdinalIgnoreCase)&&Regex.IsMatch(value,@"\A[A-Za-z0-9][A-Za-z0-9_.:/-]{0,79}\z",RegexOptions.CultureInvariant);
    public static CommitConfig Load(string path,JsonSerializerOptions json,PilotConfig pilot){
        var c=PolicyFile.LoadOptional<CommitConfig>(path,json,"COMMIT_CONFIG_INVALID");
        if(c.Approvals is null||c.Approvals.Length>10)throw new PolicyException("COMMIT_CONFIG_INVALID");
        if(!c.Enabled)return c;
        if(!pilot.Enabled||c.Approvals.Length==0||c.Approvals.Any(a=>a is null)||c.Approvals.Select(a=>(a.ProfileId,a.RoutineId)).Distinct().Count()!=c.Approvals.Length)throw new PolicyException("COMMIT_POLICY_NOT_APPROVED");
        foreach(var a in c.Approvals){
            if(!Policy.Ident(a.ProfileId)||!Policy.Ident(a.RoutineId)||!Ticket(a.ReviewTicket)||!Ticket(a.IntegrationEvidence)||!a.Phase4AIntegrationVerified||!a.ReviewedCommitAndBusinessChecks||!pilot.Routines.Any(r=>r.Id==a.RoutineId&&r.ProfileId==a.ProfileId&&r.ReviewTicket!=a.ReviewTicket))throw new PolicyException("COMMIT_POLICY_NOT_APPROVED");
        }
        return c;
    }
}
