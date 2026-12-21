using System.Text.Json;

// Optional configuration may be absent, but an unreadable or invalid file must not
// silently downgrade an enabled policy (File.Exists returns false on some errors).
public static class PolicyFile {
    public static T LoadOptional<T>(string path,JsonSerializerOptions json,string code) where T:class,new(){
        try { return JsonSerializer.Deserialize<T>(File.ReadAllText(path),json) ?? throw new PolicyException(code); }
        catch(FileNotFoundException){ return new T(); }
    }
}
