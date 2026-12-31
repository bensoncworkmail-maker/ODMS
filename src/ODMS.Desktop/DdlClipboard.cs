using System.Runtime.InteropServices;
using System.Text.Json;
using System.Windows;

namespace ODMS.Desktop;

// Dispatcher only. The renderer can reference recent complete metadata, never supply clipboard text.
internal sealed class DdlClipboard {
    const int Limit=8*1024*1024;
    readonly Queue<(string Ticket,string Text,Action Verify)> entries=new();
    int length;
    long generation;
    bool writing;

    // The isolated desktop harness may veto a write, including each busy retry.
    // This cannot grant permission, replace the writer or bypass the focus/ticket checks.
    internal Func<bool>? VetoWrite { get; set; }

    internal void Clear(){entries.Clear();length=0;generation++;}

    internal string? Remember(JsonElement result,Action verify){
        if(!result.TryGetProperty("ddlStatus",out var status)||status.GetString()!="collected"||
           result.GetProperty("hasMore").GetBoolean()||result.GetProperty("limitReached").GetBoolean())return null;
        var rows=result.GetProperty("rows");
        if(rows.GetArrayLength()!=1||rows[0].GetArrayLength()!=1)return null;
        var text=rows[0][0].GetString();
        if(string.IsNullOrWhiteSpace(text)||text.Length>256*1024||text.Contains('\0'))return null;
        while(entries.Count>=100||length+text.Length>Limit)length-=entries.Dequeue().Text.Length;
        var ticket=Guid.NewGuid().ToString("D");
        entries.Enqueue((ticket,text,verify));length+=text.Length;
        return ticket;
    }

    internal async Task<string> Write(JsonElement payload,Func<string?> blocked,Action<string>? writer=null){
        if(writing)return "BUSY";
        if(payload.ValueKind!=JsonValueKind.Object||payload.EnumerateObject().Count()!=1||
           !payload.TryGetProperty("tickets",out var ids)||ids.ValueKind!=JsonValueKind.Array||
           ids.GetArrayLength() is <1 or >100)return "INVALID_REQUEST";
        var used=new HashSet<string>();
        var parts=new List<string>();
        var guards=new HashSet<Action>();
        foreach(var id in ids.EnumerateArray()){
            if(id.ValueKind!=JsonValueKind.String||id.GetString() is not string key||!used.Add(key))return "INVALID_REQUEST";
            var part=entries.FirstOrDefault(x=>x.Ticket==key);
            if(part.Text is null||part.Verify is null)return "DDL_EXPIRED";
            guards.Add(part.Verify);
            parts.Add(part.Text);
        }
        var text=string.Join("\n\n",parts);
        var epoch=generation;
        writing=true;
        try{
            for(int i=0;i<4;i++){
                // A busy metadata operation can settle. Focus loss, cancellation and expiry
                // must end this attempt even if the window becomes active again.
                for(int wait=0;;wait++){
                    if(generation!=epoch)return "DDL_EXPIRED";
                    var reason=blocked();
                    if(reason is null)break;
                    if(reason!="METADATA_BUSY"||wait==6)return reason;
                    await Task.Delay(75);
                }
                try{
                    // Revalidate each distinct host policy on every retry, before the final clipboard guard.
                    try{foreach(var verify in guards)verify();}
                    catch{Clear();return "DDL_EXPIRED";}
                    if(generation!=epoch)return "DDL_EXPIRED";
                    if(VetoWrite?.Invoke()==true)return "CLIPBOARD_CHANGED";
                    if(writer is null)Clipboard.SetText(text,TextDataFormat.UnicodeText);
                    else writer(text);
                    return "COPIED";
                }catch(ExternalException){
                    if(i<3)await Task.Delay(60*(i+1));
                }
            }
            return "CLIPBOARD_BUSY";
        }catch(Exception){return "WRITE_FAILED";}
        finally{writing=false;}
    }
}
