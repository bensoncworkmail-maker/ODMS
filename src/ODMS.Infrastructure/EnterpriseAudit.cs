using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

// The receiver must be independently administered and durably store the event before acknowledging it.
// A receipt is a transport acknowledgement, not proof that a third-party store is immutable.
public sealed class EnterpriseAudit(EnterpriseConfig config) {
    static readonly HttpClient Client=new(new SocketsHttpHandler{AllowAutoRedirect=false,UseProxy=false,UseCookies=false,ConnectTimeout=TimeSpan.FromSeconds(5)}){Timeout=TimeSpan.FromSeconds(8)};
    public bool Configured=>config.Enabled&&!string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable(EnterprisePolicy.AuditSecretName));
    public async Task Send(string batchId,string phase,EnterpriseActor actor,string profile,DbIdentity identity,string routine,string caseId,string mode,int rowCount,string? reviewerId,string? reviewerKeyFingerprint,string? reviewTicket,string? status,CancellationToken ct){
        var secret=Environment.GetEnvironmentVariable(EnterprisePolicy.AuditSecretName);
        if(!config.Enabled||string.IsNullOrWhiteSpace(secret)||secret.Length>4096||secret.Any(char.IsControl)||secret.Any(char.IsWhiteSpace))throw new PolicyException("ENTERPRISE_AUDIT_NOT_CONFIGURED");
        string eventId=batchId+":"+phase;
        using var req=new HttpRequestMessage(HttpMethod.Post,config.AuditEndpoint);
        req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",secret);
        req.Content=JsonContent.Create(new {schemaVersion=1,eventId,batchId,phase,actorId=actor.Id,actorSubject=actor.Subject,issuer=config.Issuer,profile,identity,routine,caseId,mode,rowCount,reviewerId,reviewerKeyFingerprint,reviewTicket,status,utc=DateTimeOffset.UtcNow});
        try{
            using var response=await Client.SendAsync(req,HttpCompletionOption.ResponseHeadersRead,ct);
            if(!response.IsSuccessStatusCode||!response.Headers.TryGetValues("X-ODMS-Audit-Receipt",out var receipts)||!receipts.SequenceEqual(new[]{eventId},StringComparer.Ordinal))throw new PolicyException("ENTERPRISE_AUDIT_NOT_ACKNOWLEDGED");
        }catch(Exception ex) when(ex is HttpRequestException or OperationCanceledException or InvalidOperationException){throw new PolicyException("ENTERPRISE_AUDIT_NOT_ACKNOWLEDGED");}
    }
}
