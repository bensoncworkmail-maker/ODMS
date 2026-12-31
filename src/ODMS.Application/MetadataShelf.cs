using System.Text.Json;

// Memory only. The renderer can name a prior response but cannot submit SQL or rows.
public sealed record SharedMetadata(string Title,string ObjectName,string ObjectType,string Section,JsonElement Rows) {
    public bool Compatible(SharedMetadata other)=>ObjectName==other.ObjectName&&ObjectType==other.ObjectType&&Section==other.Section;
}
public sealed class MetadataShelf {
    readonly Dictionary<string,SharedMetadata> cache=[];
    readonly Queue<string> order=[];
    public void Clear(){order.Clear();cache.Clear();}
    public SharedMetadata Get(string key)=>cache.TryGetValue(key,out var m)?m:throw new PolicyException("METADATA_EXPIRED");
    public string? Remember(string? command,object data){
        if(command is not ("structure" or "arguments"))return null;
        var d=JsonSerializer.SerializeToElement(data,ReadOnlyOperations.StrictJson);
        if(!d.TryGetProperty("rows",out var rows)||rows.ValueKind!=JsonValueKind.Array||rows.GetArrayLength()==0||
           !d.TryGetProperty("item",out var item)||rows.GetRawText().Length>512*1024)return null;
        string section,name,owner,type;
        if(command=="arguments"){
            if(item.ValueKind!=JsonValueKind.Object)return null;
            var routine=ReadOnlyOperations.Parse<Routine>(item);
            section="arguments";owner=routine.Owner;type=routine.ObjectType;
            name=routine.ObjectName+(routine.ProcedureName==null?"":"."+routine.ProcedureName)+(routine.Overload==null?"":" #"+routine.Overload);
        }else{
            if(item.ValueKind!=JsonValueKind.Array||item.GetArrayLength()<2||d.GetProperty("offset").GetInt32()!=0||
                d.GetProperty("hasMore").GetBoolean()||d.GetProperty("limitReached").GetBoolean())return null;
            section=d.GetProperty("section").GetString()??"";
            if(section is not ("source" or "columns" or "indexes" or "constraints" or "ddl"))return null;
            // CHECK conditions are previews (SEARCH_CONDITION_VC), even on the final page.
            if(section=="constraints"&&rows.EnumerateArray().Any(r=>r.ValueKind!=JsonValueKind.Array||
                r.GetArrayLength()!=11||r[1].ValueKind!=JsonValueKind.String||r[1].GetString()=="C"||
                r[10].ValueKind!=JsonValueKind.Null))return null;
            if(section=="ddl"&&d.GetProperty("ddlStatus").GetString()!="collected")return null;
            owner=d.GetProperty("owner").GetString()??"";
            name=item[0].GetString()??"";type=item[1].GetString()??"";
        }
        if(string.IsNullOrEmpty(owner)||string.IsNullOrEmpty(name)||string.IsNullOrEmpty(type))return null;
        var key=Guid.NewGuid().ToString("N");
        if(order.Count>=8)cache.Remove(order.Dequeue());
        order.Enqueue(key);
        cache.Add(key,new SharedMetadata($"{owner}.{name} · {type} / {section}",name,type,section,rows.Clone()));
        return key;
    }
}
