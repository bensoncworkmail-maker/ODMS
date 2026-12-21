using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

public sealed class GovernanceConfig {
    public bool Enabled {get;init;}
    public GovernanceReviewer[] Reviewers {get;init;}=[];
}
public sealed class GovernanceReviewer {
    public string Id {get;init;}="";
    public string PublicKeyPem {get;init;}="";
    public string[] ProfileIds {get;init;}=[];
}
public static class GovernancePolicy {
    public static GovernanceConfig Load(string path,JsonSerializerOptions json,IReadOnlyDictionary<string,Profile> active){
        var c=PolicyFile.LoadOptional<GovernanceConfig>(path,json,"GOVERNANCE_CONFIG_INVALID");
        if(c.Reviewers is null||c.Reviewers.Length>10)throw new PolicyException("GOVERNANCE_CONFIG_INVALID");
        if(!c.Enabled)return c;
        if(c.Reviewers.Length==0||c.Reviewers.Any(r=>r is null)||c.Reviewers.Select(r=>r.Id).Distinct(StringComparer.Ordinal).Count()!=c.Reviewers.Length)throw new PolicyException("GOVERNANCE_REVIEWER_INVALID");
        var fingerprints=new HashSet<string>(StringComparer.Ordinal);
        foreach(var r in c.Reviewers){
            if(!Policy.Ident(r.Id)||r.ProfileIds is null||r.ProfileIds.Length is <1 or >20||r.ProfileIds.Distinct().Count()!=r.ProfileIds.Length||r.ProfileIds.Any(id=>id is null||!active.TryGetValue(id,out var p)||p.Environment!="DEV"||!p.User.StartsWith("ODMS_EXEC_",StringComparison.Ordinal)))throw new PolicyException("GOVERNANCE_REVIEWER_INVALID");
            using var rsa=PublicKey(r.PublicKeyPem);
            if(!fingerprints.Add(Convert.ToHexString(SHA256.HashData(rsa.ExportSubjectPublicKeyInfo()))))throw new PolicyException("GOVERNANCE_DUPLICATE_KEY");
        }
        return c;
    }
    static RSA PublicKey(string? pem){
        var rsa=RSA.Create();
        try{
            if(pem is null||pem.Length>4096||!pem.Trim().StartsWith("-----BEGIN PUBLIC KEY-----",StringComparison.Ordinal)||!pem.Trim().EndsWith("-----END PUBLIC KEY-----",StringComparison.Ordinal)||pem.Contains("PRIVATE KEY",StringComparison.Ordinal))throw new PolicyException("GOVERNANCE_PUBLIC_KEY_INVALID");
            rsa.ImportFromPem(pem);
            if(rsa.KeySize is <3072 or >4096)throw new PolicyException("GOVERNANCE_PUBLIC_KEY_INVALID");
            return rsa;
        }catch(Exception ex) when(ex is ArgumentException or CryptographicException or PolicyException){rsa.Dispose();throw new PolicyException("GOVERNANCE_PUBLIC_KEY_INVALID");}
    }
    public static bool HasReviewer(GovernanceConfig c,string profile)=>c.Enabled&&c.Reviewers.Any(r=>r.ProfileIds.Contains(profile,StringComparer.Ordinal));
    public static string Verify(GovernanceConfig c,string profile,string payload,string? reviewerId,string? signature){
        if(!HasReviewer(c,profile)||!Policy.Ident(reviewerId)||string.IsNullOrEmpty(signature)||signature.Length>1024)throw new PolicyException("GOVERNANCE_APPROVAL_REQUIRED");
        var r=c.Reviewers.SingleOrDefault(x=>x.Id==reviewerId&&x.ProfileIds.Contains(profile,StringComparer.Ordinal))??throw new PolicyException("GOVERNANCE_REVIEWER_NOT_ALLOWED");
        try{
            using var rsa=PublicKey(r.PublicKeyPem);
            var bytes=Convert.FromBase64String(signature);
            if(bytes.Length!=rsa.KeySize/8||!rsa.VerifyData(Encoding.UTF8.GetBytes(payload),bytes,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1))throw new PolicyException("GOVERNANCE_SIGNATURE_INVALID");
            return Convert.ToHexString(SHA256.HashData(rsa.ExportSubjectPublicKeyInfo()));
        }catch(Exception ex) when(ex is FormatException or CryptographicException){throw new PolicyException("GOVERNANCE_SIGNATURE_INVALID");}
    }
}
