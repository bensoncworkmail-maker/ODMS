using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using var rsa=RSA.Create(3072);
using var other=RSA.Create(3072);
var reviewer=new GovernanceReviewer{Id="REVIEWER_A",PublicKeyPem=rsa.ExportSubjectPublicKeyInfoPem(),ProfileIds=["DEV_EXEC"]};
var config=new GovernanceConfig{Enabled=true,Reviewers=[reviewer]};
var active=new Dictionary<string,Profile>{{"DEV_EXEC",new Profile{Id="DEV_EXEC",Environment="DEV",User="ODMS_EXEC_TEST"}}};
var json=new JsonSerializerOptions(JsonSerializerDefaults.Web){UnmappedMemberHandling=JsonUnmappedMemberHandling.Disallow};
var path=Path.Combine(Path.GetTempPath(),Guid.NewGuid()+".json");
void Check(string name,Action action,string? expected=null){try{action();if(expected!=null)throw new Exception("Expected "+expected);}catch(PolicyException e) when(e.Code==expected){} Console.WriteLine("PASS "+name);}
string Sign(string payload,RSA key)=>Convert.ToBase64String(key.SignData(Encoding.UTF8.GetBytes(payload),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1));
const string payload="{\"planId\":\"A\",\"rows\":[\"000101\"]}";
try{
 Check("missing policy disables governance",()=>{if(GovernancePolicy.Load(path,json,active).Enabled)throw new Exception();});
 File.WriteAllText(path,JsonSerializer.Serialize(config,json));
 Check("public key and scope config",()=>{if(!GovernancePolicy.Load(path,json,active).Enabled)throw new Exception();});
 Check("valid signature",()=>{if(GovernancePolicy.Verify(config,"DEV_EXEC",payload,"REVIEWER_A",Sign(payload,rsa)).Length!=64)throw new Exception();});
 Check("missing approval",()=>GovernancePolicy.Verify(config,"DEV_EXEC",payload,null,null),"GOVERNANCE_APPROVAL_REQUIRED");
 Check("wrong reviewer",()=>GovernancePolicy.Verify(config,"DEV_EXEC",payload,"REVIEWER_B",Sign(payload,rsa)),"GOVERNANCE_REVIEWER_NOT_ALLOWED");
 Check("wrong profile",()=>GovernancePolicy.Verify(config,"OTHER",payload,"REVIEWER_A",Sign(payload,rsa)),"GOVERNANCE_APPROVAL_REQUIRED");
 Check("changed values or plan",()=>GovernancePolicy.Verify(config,"DEV_EXEC",payload+" ","REVIEWER_A",Sign(payload,rsa)),"GOVERNANCE_SIGNATURE_INVALID");
 Check("wrong signing key",()=>GovernancePolicy.Verify(config,"DEV_EXEC",payload,"REVIEWER_A",Sign(payload,other)),"GOVERNANCE_SIGNATURE_INVALID");
 Check("invalid base64",()=>GovernancePolicy.Verify(config,"DEV_EXEC",payload,"REVIEWER_A","!"),"GOVERNANCE_SIGNATURE_INVALID");
 File.WriteAllText(path,JsonSerializer.Serialize(new GovernanceConfig{Enabled=true,Reviewers=[new GovernanceReviewer{Id="REVIEWER_A",PublicKeyPem=rsa.ExportPkcs8PrivateKeyPem(),ProfileIds=["DEV_EXEC"]}]},json));
 Check("reject private key config",()=>GovernancePolicy.Load(path,json,active),"GOVERNANCE_PUBLIC_KEY_INVALID");
 File.WriteAllText(path,JsonSerializer.Serialize(new GovernanceConfig{Enabled=true,Reviewers=[reviewer,new GovernanceReviewer{Id="REVIEWER_B",PublicKeyPem=reviewer.PublicKeyPem,ProfileIds=["DEV_EXEC"]}]},json));
 Check("reject duplicate public key",()=>GovernancePolicy.Load(path,json,active),"GOVERNANCE_DUPLICATE_KEY");
}finally{File.Delete(path);}
