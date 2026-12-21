using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using System.Text.Json;
using System.Text.Json.Serialization;
var profile=new Profile{Id="DEV_EXEC",Environment="DEV"};
var active=new Dictionary<string,Profile>{{profile.Id,profile}};
var governance=new GovernanceConfig{Enabled=true,Reviewers=[new GovernanceReviewer{Id="REVIEWER_A"}]};
EnterpriseConfig Make(string reviewerSubject="subject-b",string endpoint="https://audit.example.invalid/events")=>new(){Enabled=true,Authority="https://idp.example.invalid/tenant",Issuer="https://idp.example.invalid/tenant",Audience="api://odms",AuditEndpoint=endpoint,Members=[new EnterpriseMember{Id="OPERATOR_A",Subject="subject-a",Role="OPERATOR",ProfileIds=[profile.Id]},new EnterpriseMember{Id="READER_A",Subject="subject-c",Role="READER",ProfileIds=[profile.Id]}],Reviewers=[new EnterpriseReviewer{KeyId="REVIEWER_A",Subject=reviewerSubject}]};
var config=Make();
void Check(string label,Action action,string? error=null){try{action();if(error!=null)throw new Exception("Expected "+error);}catch(PolicyException e) when(e.Code==error){}Console.WriteLine("PASS "+label);}
void Assert(bool b){if(!b)throw new Exception("Assertion failed");}
ClaimsPrincipal Principal(string subject="subject-a",string scope="odms.access",string issuer="https://idp.example.invalid/tenant")=>new(new ClaimsIdentity([new Claim("sub",subject),new Claim("scope",scope),new Claim("iss",issuer)],"test"));
var validUntil=DateTimeOffset.UtcNow.AddMinutes(1);
Check("enterprise config",()=>EnterprisePolicy.Validate(config,active,governance));
Check("self-approval denied",()=>EnterprisePolicy.Validate(Make("subject-a"),active,governance),"ENTERPRISE_REVIEWER_INVALID_OR_NOT_INDEPENDENT");
Check("insecure audit endpoint denied",()=>EnterprisePolicy.Validate(Make(endpoint:"http://audit.example.invalid/events"),active,governance),"ENTERPRISE_ENDPOINT_INVALID");
Check("operator scope",()=>{var a=EnterprisePolicy.Resolve(config,Principal(),validUntil);Assert(a.CanExecute&&a.CanAccess("DEV_EXEC")&&!a.CanAccess("OTHER")&&EnterprisePolicy.IsIndependent(config,a,"REVIEWER_A")&&!EnterprisePolicy.IsIndependent(config,a,"OTHER"));});
Check("reader denied execution",()=>Assert(!EnterprisePolicy.Resolve(config,Principal("subject-c"),validUntil).CanExecute));
Check("unknown subject",()=>EnterprisePolicy.Resolve(config,Principal("other"),validUntil),"ENTERPRISE_MEMBER_NOT_ALLOWED");
Check("wrong issuer",()=>EnterprisePolicy.Resolve(config,Principal(issuer:"https://other.example.invalid"),validUntil),"ENTERPRISE_IDENTITY_INVALID");
Check("missing scope",()=>EnterprisePolicy.Resolve(config,Principal(scope:"other"),validUntil),"ENTERPRISE_SCOPE_REQUIRED");
Check("expired token",()=>EnterprisePolicy.Resolve(config,Principal(),DateTimeOffset.UtcNow.AddMinutes(-1)),"ENTERPRISE_IDENTITY_INVALID");
Check("unauthenticated principal",()=>EnterprisePolicy.Resolve(config,new ClaimsPrincipal(new ClaimsIdentity()),validUntil),"ENTERPRISE_IDENTITY_INVALID");
Check("enterprise disabled blocks execution even with other policy enabled",()=>{var off=new EnterpriseConfig();var pilot=new ExecutionPilot(new PilotConfig{Enabled=true},new CommitConfig(),governance,off,new EnterpriseAudit(off),"unused");Assert(!pilot.Enabled&&!pilot.CommitEnabled);});
// Offline synthetic JWT verification using the same validation parameters and a fixture RSA key.
using var signingKey=RSA.Create(3072);using var wrongKey=RSA.Create(3072);
var options=new JwtBearerOptions();EnterprisePolicy.Configure(options,config);
var parameters=options.TokenValidationParameters;parameters.IssuerSigningKey=new RsaSecurityKey(signingKey);
string Jwt(RSA key,string? audience=null,string? issuer=null,long? expires=null){
    var head=Base64UrlEncoder.Encode(Encoding.UTF8.GetBytes("{\"alg\":\"RS256\",\"typ\":\"at+jwt\"}"));
    var now=DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    var body=Base64UrlEncoder.Encode(JsonSerializer.SerializeToUtf8Bytes(new {iss=issuer??config.Issuer,aud=audience??config.Audience,sub="subject-a",scope=config.RequiredScope,nbf=now-300,exp=expires??now+120}));
    var content=head+"."+body;return content+"."+Base64UrlEncoder.Encode(key.SignData(Encoding.ASCII.GetBytes(content),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1));
}
var handler=new JsonWebTokenHandler();
async Task TokenCheck(string label,string token,bool expected){Assert((await handler.ValidateTokenAsync(token,parameters)).IsValid==expected);Console.WriteLine("PASS "+label);}
await TokenCheck("valid signed access JWT",Jwt(signingKey),true);
await TokenCheck("wrong JWT signature",Jwt(wrongKey),false);
await TokenCheck("wrong JWT audience",Jwt(signingKey,audience:"other"),false);
await TokenCheck("wrong JWT issuer",Jwt(signingKey,issuer:"https://other.example.invalid"),false);
await TokenCheck("expired signed JWT",Jwt(signingKey,expires:DateTimeOffset.UtcNow.ToUnixTimeSeconds()-60),false);
Console.WriteLine("Claims/policy and synthetic JWT checks only: Real IdP discovery/issued tokens, HTTP enforcement, HTTPS collector and Oracle integration still require separate testing.");
