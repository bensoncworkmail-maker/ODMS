using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using Oracle.ManagedDataAccess.Client;

public sealed record DiagnosticStep(string Stage,string Status,string Code,long DurationMs);
public sealed record DiagnosticReport(string ProfileId,string Environment,string Account,string Target,string Transport,string? DriverVersion,string Outcome,DiagnosticStep[] Steps);

// Explicit, bounded, read-only diagnostic. No credentials, exception text, resolved
// addresses, SQL data or request bodies in the response/log. No Oracle retry.
public static class ConnectionDiagnostics {
    static readonly string[] Stages=["CONFIGURATION","DNS","PORT","DRIVER","AUTHENTICATION","READ_ONLY","IDENTITY","ENCRYPTION","AUTHORIZATION","QUERY"];
    public static async Task<DiagnosticReport> Run(Profile p,CancellationToken ct,string? passwordOverride=null){
        var steps=new List<DiagnosticStep>();
        var timer=Stopwatch.StartNew();
        string current="CONFIGURATION";
        void Finish(string status,string code)=>steps.Add(new(current,status,code,timer.ElapsedMilliseconds));
        void Advance(string next){Finish("PASS","OK");current=next;timer.Restart();}
        string outcome="PASS";
        try {
            if(string.IsNullOrEmpty(passwordOverride??System.Environment.GetEnvironmentVariable(p.PasswordEnv)))throw new PolicyException("PASSWORD_NOT_CONFIGURED");
            Advance("DNS");
            IPAddress[] addresses;
            using(var dns=CancellationTokenSource.CreateLinkedTokenSource(ct)){
                dns.CancelAfter(TimeSpan.FromSeconds(4));
                addresses=await Dns.GetHostAddressesAsync(p.Host,dns.Token);
                if(addresses.Length==0)throw new PolicyException("DNS_NO_ADDRESS");
            }
            Advance("PORT");
            // TCP reachability only, separate from the Oracle driver handshake. No payload.
            using(var probe=CancellationTokenSource.CreateLinkedTokenSource(ct))
            using(var client=new TcpClient()){
                probe.CancelAfter(TimeSpan.FromSeconds(4));
                await client.ConnectAsync(addresses,p.Port,probe.Token);
            }
            // Open/Verify advance the stages only after the preceding operation succeeds.
            await using(var db=await Db.Open(p,ct,stage:Advance,passwordOverride:passwordOverride)){
                await Db.Verify(db,p,ct,Advance);
                Advance("AUTHORIZATION");
                await Db.DiagnosticGrants(db,p,ct);
                Advance("QUERY");
                await Db.DiagnosticQuery(db,ct);
            }
            Finish("PASS","OK");
        }catch(Exception ex){
            outcome="FAIL";
            var code=ex switch {
                PolicyException pe=>pe.Code,
                OracleException oe=>$"ORA-{oe.Number:D5}",
                OperationCanceledException=>"TIMEOUT_OR_CANCELLED",
                SocketException=>current=="DNS"?"DNS_FAILED":"PORT_UNREACHABLE",
                _=>"DIAGNOSTIC_FAILED"
            };
            Finish("FAIL",code);
        }
        foreach(var stage in Stages.Skip(steps.Count))steps.Add(new(stage,"NOT RUN","PREREQUISITE_FAILED",0));
        return new(p.Id,p.Environment,p.User,$"{p.Host}:{p.Port}/{p.Service}",p.Transport,typeof(OracleConnection).Assembly.GetName().Version?.ToString(),outcome,steps.ToArray());
    }
}
