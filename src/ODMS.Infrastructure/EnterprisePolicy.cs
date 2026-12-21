using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

public sealed class EnterpriseConfig {
    public bool Enabled {get;init;}
    public string Authority {get;init;}="";
    public string Issuer {get;init;}="";
    public string Audience {get;init;}="";
    public string RequiredScope {get;init;}="odms.access";
    public string AuditEndpoint {get;init;}="";
    public EnterpriseMember[] Members {get;init;}=[];
    public EnterpriseReviewer[] Reviewers {get;init;}=[];
}
public sealed class EnterpriseMember {
    public string Id {get;init;}="";
    public string Subject {get;init;}="";
    public string Role {get;init;}="";
    public string[] ProfileIds {get;init;}=[];
}
public sealed class EnterpriseReviewer {
    public string KeyId {get;init;}="";
    public string Subject {get;init;}="";
}
public sealed record EnterpriseActor(string Id,string Subject,string Role,string[] ProfileIds,DateTimeOffset ExpiresUtc) {
    public bool CanAccess(string profileId)=>ProfileIds.Contains(profileId,StringComparer.Ordinal);
    public bool CanExecute=>Role=="OPERATOR";
    public void CheckFresh(){if(ExpiresUtc<=DateTimeOffset.UtcNow)throw new PolicyException("ENTERPRISE_TOKEN_EXPIRED");}
}
public static class EnterprisePolicy {
    public const string Scheme="ODMS_Enterprise";
    public const string AuditSecretName="ODMS_AUDIT_BEARER";
    static bool Text(string? s,int max)=>!string.IsNullOrWhiteSpace(s)&&s.Length<=max&&!s.Any(char.IsControl)&&s==s.Trim();
    static bool Https(string? s)=>Text(s,500)&&Uri.TryCreate(s,UriKind.Absolute,out var u)&&u.Scheme==Uri.UriSchemeHttps&&u.UserInfo.Length==0&&u.Query.Length==0&&u.Fragment.Length==0&&!u.IsLoopback;
    public static EnterpriseConfig Load(string path,JsonSerializerOptions json,IReadOnlyDictionary<string,Profile> profiles,GovernanceConfig governance){
        var c=PolicyFile.LoadOptional<EnterpriseConfig>(path,json,"ENTERPRISE_CONFIG_INVALID");
        Validate(c,profiles,governance);return c;
    }
    public static void Validate(EnterpriseConfig c,IReadOnlyDictionary<string,Profile> profiles,GovernanceConfig governance){
        if(c.Members is null||c.Reviewers is null||c.Members.Length>100||c.Reviewers.Length>10)throw new PolicyException("ENTERPRISE_CONFIG_INVALID");
        if(!c.Enabled)return;
        if(!Https(c.Authority)||!Https(c.Issuer)||!Text(c.Audience,300)||!Text(c.RequiredScope,100)||c.RequiredScope.Any(char.IsWhiteSpace)||!Https(c.AuditEndpoint))throw new PolicyException("ENTERPRISE_ENDPOINT_INVALID");
        if(c.Members.Length==0||c.Members.Any(m=>m is null)||c.Reviewers.Any(r=>r is null))throw new PolicyException("ENTERPRISE_MEMBER_INVALID");
        var ids=new HashSet<string>(StringComparer.Ordinal);var subjects=new HashSet<string>(StringComparer.Ordinal);
        foreach(var m in c.Members){
            if(!Policy.Ident(m.Id)||!Text(m.Subject,255)||!ids.Add(m.Id)||!subjects.Add(m.Subject)||m.Role is not ("READER" or "OPERATOR")||m.ProfileIds is null||m.ProfileIds.Length is <1 or >20||m.ProfileIds.Distinct(StringComparer.Ordinal).Count()!=m.ProfileIds.Length||m.ProfileIds.Any(id=>id is null||!profiles.TryGetValue(id,out var p)||(m.Role=="OPERATOR"&&p.Environment!="DEV")))throw new PolicyException("ENTERPRISE_MEMBER_INVALID");
        }
        // A registered reviewer key maps to a different corporate subject; no operator may also be a reviewer.
        var keys=new HashSet<string>(StringComparer.Ordinal);
        foreach(var r in c.Reviewers){
            if(!Policy.Ident(r.KeyId)||!Text(r.Subject,255)||!subjects.Add(r.Subject)||!keys.Add(r.KeyId)||!governance.Enabled||!governance.Reviewers.Any(x=>x.Id==r.KeyId))throw new PolicyException("ENTERPRISE_REVIEWER_INVALID_OR_NOT_INDEPENDENT");
        }
        if(governance.Enabled&&governance.Reviewers.Any(r=>!keys.Contains(r.Id)))throw new PolicyException("ENTERPRISE_REVIEWER_MAPPING_REQUIRED");
    }
    public static void Configure(JwtBearerOptions o,EnterpriseConfig c){
        o.Authority=c.Authority;o.Audience=c.Audience;o.RequireHttpsMetadata=true;o.MapInboundClaims=false;o.SaveToken=false;o.IncludeErrorDetails=false;
        o.BackchannelTimeout=TimeSpan.FromSeconds(10);
        o.TokenValidationParameters=new TokenValidationParameters{
            ValidateIssuer=true,ValidIssuer=c.Issuer,ValidateAudience=true,ValidAudience=c.Audience,IgnoreTrailingSlashWhenValidatingAudience=false,
            RequireSignedTokens=true,ValidateIssuerSigningKey=true,ValidateLifetime=true,RequireExpirationTime=true,ClockSkew=TimeSpan.Zero,
            ValidAlgorithms=[SecurityAlgorithms.RsaSha256],ValidTypes=["at+jwt","JWT"]
        };
    }
    // Only called with a successfully validated JwtBearer principal, never an unverified decoded token.
    public static EnterpriseActor Resolve(EnterpriseConfig c,ClaimsPrincipal principal,DateTimeOffset? expires){
        var subjects=principal.FindAll("sub").Select(x=>x.Value).ToArray();
        var issuers=principal.FindAll("iss").Select(x=>x.Value).ToArray();
        if(!c.Enabled||principal.Identity?.IsAuthenticated!=true||subjects.Length!=1||issuers.Length!=1||issuers[0]!=c.Issuer||expires is null||expires.Value<=DateTimeOffset.UtcNow)throw new PolicyException("ENTERPRISE_IDENTITY_INVALID");
        // Dedicated delegated access scope; never accept ID tokens or app-only tokens as operator credentials.
        var scopes=principal.FindAll("scope").Concat(principal.FindAll("scp")).SelectMany(x=>x.Value.Split(' ',StringSplitOptions.RemoveEmptyEntries));
        if(!scopes.Contains(c.RequiredScope,StringComparer.Ordinal))throw new PolicyException("ENTERPRISE_SCOPE_REQUIRED");
        var member=c.Members.SingleOrDefault(m=>m.Subject==subjects[0])??throw new PolicyException("ENTERPRISE_MEMBER_NOT_ALLOWED");
        return new(member.Id,member.Subject,member.Role,member.ProfileIds,expires.Value);
    }
    public static bool IsIndependent(EnterpriseConfig c,EnterpriseActor actor,string? reviewerId)=>c.Enabled&&actor.CanExecute&&c.Reviewers.Any(r=>r.KeyId==reviewerId&&r.Subject!=actor.Subject);
}
