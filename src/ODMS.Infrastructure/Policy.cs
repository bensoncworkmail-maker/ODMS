using System.Text.RegularExpressions;
public sealed class Profile {
    public bool Enabled {get;init;}
    public string Id {get;init;}="";
    public string Label {get;init;}="";
    public string Environment {get;init;}="";
    public string Host {get;init;}="";
    public string Transport {get;init;}="TCPS";
    public string ConnectNameType {get;init;}="SERVICE_NAME";
    public string MetadataScope {get;init;}="ExplicitAllowlist";
    public int Port {get;init;}=2484;
    public string Service {get;init;}="";
    public string ServerCertificateDn {get;init;}="";
    public string User {get;init;}="";
    public string PasswordEnv {get;init;}="";
    public string ExpectedDbUniqueName {get;init;}="";
    public string ExpectedContainer {get;init;}="";
    public string ExpectedService {get;init;}="";
    public string[] Owners {get;init;}=[];
    public string ProceduresView {get;init;}="SYS.ALL_PROCEDURES";
    public string ArgumentsView {get;init;}="SYS.ALL_ARGUMENTS";
    public ReadView[] Views {get;init;}=[];
}
public sealed class ReadView {
    public string Id {get;init;}="";
    public string Label {get;init;}="";
    public string Object {get;init;}="";
    public string Key {get;init;}="";
    public string[] Columns {get;init;}=[];
}
public sealed class PolicyException(string code) : Exception(code) { public string Code {get;}=code; }
public static class Policy {
    public static bool Ident(string? s)=>s!=null&&Regex.IsMatch(s,@"\A[A-Z][A-Z0-9_$#]{0,127}\z",RegexOptions.CultureInvariant);
    static bool Id(string? s)=>s!=null&&Regex.IsMatch(s,@"\A[A-Z][A-Z0-9_]{0,39}\z");
    static bool Qualified(string? s)=>s!=null&&s.Split('.') is {Length:2} a&&a.All(Ident);
    static bool NetName(string? s)=>s!=null&&Regex.IsMatch(s,@"\A[A-Za-z0-9][A-Za-z0-9_.-]{0,252}\z");
    static bool Display(string? s)=>!string.IsNullOrWhiteSpace(s)&&s.Length<=100&&!s.Any(char.IsControl);
    static void Require(bool b,string code){if(!b)throw new PolicyException(code);}
    public static void Validate(Profile[] profiles){
        Require(profiles.Length<=20&&profiles.All(p=>p!=null)&&profiles.Select(p=>p.Id).Distinct(StringComparer.Ordinal).Count()==profiles.Length,"PROFILE_LIST_INVALID");
        foreach(var p in profiles){
            Require(Id(p.Id)&&Display(p.Label),"PROFILE_ID_OR_LABEL_INVALID");
            Require(p.Environment is "DEV" or "UAT","PROFILE_ENVIRONMENT_NOT_ALLOWED");
            Require(p.Transport is "TCPS" or "TCP_NNE","PROFILE_TRANSPORT_INVALID");
            Require(p.ConnectNameType is "SERVICE_NAME" or "SID","PROFILE_CONNECT_NAME_TYPE_INVALID");
            Require(p.MetadataScope is "ExplicitAllowlist" or "AllAccessible","PROFILE_METADATA_SCOPE_INVALID");
            Require(p.Environment=="DEV" || (p.Transport=="TCPS" && p.MetadataScope=="ExplicitAllowlist"),"PROFILE_UAT_POLICY_RESTRICTED");
            if(!p.Enabled)continue;
            Require(NetName(p.Host)&&p.Port is >0 and <=65535&&NetName(p.Service),"PROFILE_ENDPOINT_INVALID");
            Require(Ident(p.User)&&p.User is not ("SYS" or "SYSTEM" or "RDSADMIN" or "RDSMASTER"),"PROFILE_USER_NOT_ALLOWED");
            Require(Id(p.PasswordEnv)&&p.PasswordEnv.StartsWith("ODMS_",StringComparison.Ordinal)&&p.PasswordEnv.EndsWith("_PASSWORD",StringComparison.Ordinal),"PROFILE_PASSWORD_ENV_INVALID");
            if(p.Transport=="TCPS")Require(p.ServerCertificateDn is {Length: >0 and <=512}&&!p.ServerCertificateDn.Any(c=>char.IsControl(c)||c is '(' or ')' or '"' or '\\'),"PROFILE_CERTIFICATE_DN_REQUIRED");
            Require(NetName(p.ExpectedDbUniqueName)&&NetName(p.ExpectedContainer)&&NetName(p.ExpectedService),"PROFILE_IDENTITY_REQUIRED");
            var owners=p.Owners;
            if(owners is null || owners.Length>20 || !owners.All(ApplicationOwner) || owners.Distinct().Count()!=owners.Length)
                throw new PolicyException("PROFILE_OWNERS_INVALID");
            Require(Qualified(p.ProceduresView)&&Qualified(p.ArgumentsView),"PROFILE_METADATA_VIEW_INVALID");
            if(p.MetadataScope=="AllAccessible")Require(owners.Length==0&&p.ProceduresView=="SYS.ALL_PROCEDURES"&&p.ArgumentsView=="SYS.ALL_ARGUMENTS","PROFILE_ALL_ACCESSIBLE_REQUIRES_ALL_VIEWS");
            else Require(owners.Length>0,"PROFILE_OWNER_REQUIRED");
            var views=p.Views;
            if(views is null || views.Length>20 || views.Any(v=>v is null) || views.Select(v=>v.Id).Distinct().Count()!=views.Length)
                throw new PolicyException("PROFILE_READ_VIEWS_INVALID");
            foreach(var v in views)Require(Id(v.Id)&&Display(v.Label)&&Qualified(v.Object)&&Ident(v.Key)&&v.Columns!=null&&v.Columns.Length<=19&&v.Columns.All(Ident)&&v.Columns.Append(v.Key).Distinct().Count()==v.Columns.Length+1,"PROFILE_READ_VIEW_INVALID");
        }
        Require(profiles.Where(p=>p.Enabled).Select(p=>p.PasswordEnv).Distinct(StringComparer.OrdinalIgnoreCase).Count()==profiles.Count(p=>p.Enabled),"PROFILE_PASSWORD_ENV_DUPLICATE");
    }
    public static bool ApplicationOwner(string? owner)=>Ident(owner)&&owner is not ("SYS" or "SYSTEM" or "RDSADMIN" or "RDSMASTER" or "OUTLN" or "DBSNMP" or "AUDSYS" or "GSMADMIN_INTERNAL");
    public static void Owner(Profile p,string? owner){if(!Ident(owner)||(p.MetadataScope=="ExplicitAllowlist"?!p.Owners.Contains(owner,StringComparer.Ordinal):!ApplicationOwner(owner)))throw new PolicyException("OWNER_NOT_ALLOWED");}
    public static readonly string[] ObjectTypes=["TABLE","VIEW","MATERIALIZED VIEW","PACKAGE","PROCEDURE","FUNCTION","SEQUENCE","TRIGGER","TYPE","SYNONYM","INDEX"];
    public static string SearchText(string? value){var q=value?.Trim().ToUpperInvariant()??"";if(q.Length>128||q.Any(char.IsControl))throw new PolicyException("INVALID_SEARCH");return q;}
    public static void Keys(string[]? keys){if(keys==null||keys.Length is <1 or >100||keys.Any(k=>string.IsNullOrWhiteSpace(k)||k.Length>128||k.Any(char.IsControl))||keys.Distinct(StringComparer.Ordinal).Count()!=keys.Length)throw new PolicyException("INVALID_KEYS");}
}
