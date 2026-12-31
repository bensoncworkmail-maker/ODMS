using System.Text.Json;
using System.IO;
using System.Windows;
using System.Windows.Media;
using Microsoft.Web.WebView2.Core;
using ODMS.Desktop;

internal static class Program
{
    private static string stage = "runtime";
    private static CoreWebView2? trustedView;
    private static readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();

    static void Mark(string name)
    {
        stage = name;
        Console.WriteLine($"STEP {name} {clock.ElapsedMilliseconds}");
    }

    // Only the isolated, policy-checked WebView. Never capture the desktop or another window.
    static async Task FailureFrame()
    {
        try
        {
            var view = trustedView;
            const string origin = "https://odms.local/index.html";
            if (view is null || view.Source != origin || view.Settings.AreHostObjectsAllowed ||
                view.Settings.AreDevToolsEnabled || view.Settings.IsPasswordAutosaveEnabled) return;
            using var image = new MemoryStream();
            await view.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,image)
                .WaitAsync(TimeSpan.FromSeconds(2));
            if (view.Source == origin && image.Length is >= 1000 and <= 8000000)
                Console.WriteLine($"FAULT_FRAME {Convert.ToBase64String(image.ToArray())}");
        }
        catch (Exception) { Console.WriteLine("FAULT_FRAME_UNAVAILABLE"); }
    }

    [STAThread]
    static int Main()
    {
        try { _ = CoreWebView2Environment.GetAvailableBrowserVersionString(); }
        catch (WebView2RuntimeNotFoundException) { Console.WriteLine("RUNTIME_MISSING"); return 77; }
        var folder = Directory.CreateTempSubdirectory("odms-native-");
        var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        app.Startup += async (_, _) =>
        {
            try
            {
                await Exercise(folder.FullName).WaitAsync(TimeSpan.FromSeconds(85));
                Mark("complete");
                app.Shutdown(0);
            }
            catch (Exception e)
            {
                // Do not print exception messages, paths, JavaScript or user data.
                var frame = new System.Diagnostics.StackTrace(e,true).GetFrame(0);
                Console.WriteLine($"FAULT {stage} {e.GetType().Name} {e.HResult:X8} {frame?.GetFileLineNumber() ?? 0}");
                if (e is not TimeoutException) await FailureFrame();
                Environment.Exit(1);
            }
        };
        try { return app.Run(); }
        finally
        {
            for (int i=0; i<20; i++)
            {
                try { folder.Delete(true); break; }
                catch (IOException) { Thread.Sleep(150); }
                catch (UnauthorizedAccessException) { break; }
            }
        }
    }

    [System.Runtime.InteropServices.DllImport("user32.dll", SetLastError=true)]
    private static extern int CountClipboardFormats();

    static bool ClipboardHasFormats()
    {
        var count=CountClipboardFormats();
        if (count==0 && System.Runtime.InteropServices.Marshal.GetLastPInvokeError()!=0)
            throw new InvalidOperationException("Clipboard metadata unavailable");
        return count!=0;
    }

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    private static extern uint GetClipboardSequenceNumber();

    // Only the isolated test assembly can stage synthetic rows. Production binds ConnectionPane.RecheckPolicy.
    static string Stage(DdlClipboard cache,string text,Action? verify=null) =>
        cache.Remember(JsonSerializer.SerializeToElement(new{ddlStatus="collected",rows=new[]{new[]{text}},hasMore=false,limitReached=false}),verify??(()=>{}))
        ?? throw new InvalidOperationException("Definition rejected");

    static async Task ClipboardPolicy()
    {
        var cache=new DdlClipboard();
        var key=Stage(cache,"CREATE TABLE T (ID NUMBER)");
        var request=JsonSerializer.SerializeToElement(new{tickets=new[]{key}});
        int calls=0;
        void Busy(string text){calls++;if(calls<3)throw new System.Runtime.InteropServices.ExternalException();}
        if(await cache.Write(request,()=>null,Busy)!="COPIED"||calls!=3)throw new InvalidOperationException("Retry");
        foreach(var invalid in new[]{
            JsonSerializer.SerializeToElement(new{text="arbitrary"}),
            JsonSerializer.SerializeToElement(new{tickets=new[]{key,key}}),
            JsonSerializer.SerializeToElement(new{tickets=new[]{key,"unknown"}}),
            JsonSerializer.SerializeToElement(new{tickets=new[]{key},extra=true})
        })if(await cache.Write(invalid,()=>null,Busy)=="COPIED")throw new InvalidOperationException("Invalid input");
        if(await cache.Write(request,()=>"FOCUS_LOST",Busy)!="FOCUS_LOST")throw new InvalidOperationException("Inactive");
        int waits=0,writes=0;
        if(await cache.Write(request,()=>++waits<3?"METADATA_BUSY":null,_=>writes++)!="COPIED"||writes!=1)
            throw new InvalidOperationException("Metadata wait");
        if(await cache.Write(request,()=>"METADATA_BUSY",_=>writes++)!="METADATA_BUSY")
            throw new InvalidOperationException("Metadata timeout");
        foreach(var blocked in new[]{"FOCUS_LOST","CANCELLED","SESSION_EXPIRED","UNTRUSTED"}){
            var checks=0;
            if(await cache.Write(request,()=>++checks==1?"METADATA_BUSY":blocked,_=>writes++)!=blocked||writes!=1)
                throw new InvalidOperationException("Retry after invalidation");
        }
        var retryChecks=0;
        if(await cache.Write(request,()=>++retryChecks==1?null:"FOCUS_LOST",_=>{
            writes++;throw new System.Runtime.InteropServices.ExternalException();
        })!="FOCUS_LOST"||writes!=2)throw new InvalidOperationException("Focus lost during retry");
        for(int batch=0;batch<3;batch++)
            if(await cache.Write(request,()=>null,_=>writes++)!="COPIED")throw new InvalidOperationException("Repeated copy");
        if(writes!=5)throw new InvalidOperationException("Duplicate writes");
        Console.WriteLine("WPF DDL focus and metadata checks PASS");
        int attempts=0;
        if(await cache.Write(request,()=>null,_=>{attempts++;throw new System.Runtime.InteropServices.ExternalException();})!="CLIPBOARD_BUSY"||attempts!=4)
            throw new InvalidOperationException("Unbounded clipboard retries");
        if(cache.Remember(JsonSerializer.SerializeToElement(new{ddlStatus="unavailable"}),()=>{})!=null)
            throw new InvalidOperationException("Unavailable metadata");
        cache.Clear();
        if(await cache.Write(request,()=>null,Busy)!="DDL_EXPIRED"||calls!=3)throw new InvalidOperationException("Stale ticket");
        var guarded=new DdlClipboard();
        var guardedTicket=Stage(guarded,"CREATE TABLE TEST_1 (ID NUMBER)");
        var guardedRequest=JsonSerializer.SerializeToElement(new{tickets=new[]{guardedTicket}});
        int guardAttempts=0;
        guarded.VetoWrite=()=>guardAttempts>0;
        var changed=await guarded.Write(guardedRequest,()=>null,_=>{
            guardAttempts++;
            throw new System.Runtime.InteropServices.ExternalException();
        });
        if(changed!="CLIPBOARD_CHANGED" || guardAttempts!=1)throw new InvalidOperationException("Veto retry");
        var revoked=new DdlClipboard();
        int authorized=0,executed=0;
        var bound=Stage(revoked,"synthetic",()=>{
            if(++authorized>1)throw new PolicyException("PROFILE_NOT_ALLOWED");
        });
        var payload=JsonSerializer.SerializeToElement(new{tickets=new[]{bound}});
        var stopped=await revoked.Write(payload,()=>null,_=>{
            executed++;throw new System.Runtime.InteropServices.ExternalException();
        });
        if(stopped!="DDL_EXPIRED"||executed!=1||authorized!=2||
            await revoked.Write(payload,()=>null,_=>executed++)!="DDL_EXPIRED"||executed!=1)
            throw new InvalidOperationException("Revoked policy replay");
        Console.WriteLine("WPF Clipboard policy PASS");
    }

    // Synthetic data only. Never snapshot an existing clipboard or expose its contents in logs.
    static async Task ClipboardProbe(MainWindow window, CoreWebView2 core)
    {
        Mark("clipboard-policy");
        await ClipboardPolicy();
        Mark("foreground");
        window.Activate();
        window.Browser.Focus();
        for (int i=0; i<40 && !window.IsActive; i++) await Task.Delay(50);
        if (!window.IsActive) throw new InvalidOperationException("Window inactive");
        Mark("handoff");
        // Use a separate native window to exercise WPF Deactivated without touching the clipboard.
        var before=await core.ExecuteScriptAsync("ddlFocusEpoch");
        var other=new Window {Owner=window,Title="ODMS acceptance",Width=240,Height=100,ShowInTaskbar=false};
        try{
            other.Show();other.Activate();
            for(int i=0;i<30&&await core.ExecuteScriptAsync("ddlFocusEpoch")==before;i++)await Task.Delay(50);
            if(window.IsActive||await core.ExecuteScriptAsync("ddlFocusEpoch")==before)
                throw new InvalidOperationException("Foreground handoff not detected");
        }finally{other.Close();window.Activate();window.Browser.Focus();}
        Mark("restore-focus");
        for (int i=0; i<40; i++)
        {
            if (window.IsActive && await core.ExecuteScriptAsync("document.hasFocus()")=="true") break;
            await Task.Delay(50);
        }
        if (!window.IsActive || await core.ExecuteScriptAsync("document.hasFocus()")!="true")
            throw new InvalidOperationException("Focus not restored");
        Console.WriteLine("WPF DDL window switch PASS");
        Mark("clipboard-guard");
        var sequence=GetClipboardSequenceNumber();
        if (ClipboardHasFormats() || Clipboard.GetDataObject()?.GetFormats(false).Length>0)
        {
            Console.WriteLine("WPF Clipboard NOT RUN (occupied)");
            return;
        }
        var stamp=Guid.NewGuid().ToString("N");
        string expected=string.Join("\n\n",Enumerable.Range(1,5).Select(i=>$"-- {stamp} {i}\nCREATE TABLE TEST_{i} (ID NUMBER)"));
        var literal=JsonSerializer.Serialize(expected.Split("\n\n").Select(part=>Stage(window.Ddl,part)).ToArray());
        bool Changed()=>ClipboardHasFormats() || GetClipboardSequenceNumber()!=sequence;
        if (Changed())
        {
            Console.WriteLine("WPF Clipboard NOT RUN (changed)");
            return;
        }
        Mark("clipboard-roundtrip");
        window.Ddl.VetoWrite=Changed;
        try
        {
            await core.ExecuteScriptAsync($$"""
                (()=>{
                    window.probeDDL='pending';
                    copyNativeDefinitions({{literal}}).then(r=>r.json()).then(data=>window.probeDDL=data.state)
                        .catch(()=>window.probeDDL='error');
                })()
                """);
            for (int i=0;i<50;i++)
            {
                await Task.Delay(100);
                var result=await core.ExecuteScriptAsync("window.probeDDL");
                if (result=="\"pending\"") continue;
                if (result=="\"CLIPBOARD_CHANGED\"")
                {
                    Console.WriteLine("WPF Clipboard NOT RUN (changed)");
                    return;
                }
                if (result!="\"COPIED\"") throw new InvalidOperationException("DDL native write refused");
                if (Clipboard.GetText().ReplaceLineEndings("\n")==expected)
                {
                    Console.WriteLine("WPF Clipboard PASS (5 synthetic definitions)");
                    return;
                }
                break;
            }
        }
        finally { window.Ddl.VetoWrite=null; }
        throw new InvalidOperationException("Windows clipboard round trip failed");
    }

    static async Task Exercise(string folder)
    {
        Mark("legacy");
        var preferences = Path.Combine(folder,"desktop-window.json");
        // Previous layout schema with the old monitor disconnected.
        var legacy = new Window { MinWidth=900, MinHeight=620 };
        File.WriteAllText(preferences, """{"Left":90000,"Top":90000,"Width":960,"Height":640,"Maximized":false}""");
        WindowPreferences.Restore(legacy,folder);
        if (legacy.WindowStartupLocation!=WindowStartupLocation.Manual ||
            legacy.Left>=SystemParameters.WorkArea.Right || legacy.Top>=SystemParameters.WorkArea.Bottom ||
            legacy.Width!=Math.Clamp(SystemParameters.WorkArea.Width,900,960))
            throw new InvalidOperationException("Previous layout migration");
        legacy.Close();
        Console.WriteLine("WPF legacy layout PASS");
        File.WriteAllText(preferences, "{invalid");
        string? runtime=null;
        for (int attempt=0; attempt<2; attempt++)
        {
            Mark(attempt==0 ? "first-window" : "restore-settings");
            var window = new MainWindow(folder);
            if (attempt==1 && window.WindowStartupLocation!=WindowStartupLocation.Manual)
                throw new InvalidOperationException("Preferences not restored");
            if (attempt==1 && Math.Abs(window.Width-Math.Clamp(SystemParameters.WorkArea.Width,900,960))>2)
                throw new InvalidOperationException("Saved width");
            window.Width=1200;
            window.Height=720;
            Mark("startup");
            window.Show();
            while (window.StartupMessage.IsVisible || window.Browser.CoreWebView2 is null)
            {
                if (window.HostStatus.Text=="DESKTOP_STARTUP_FAILED") throw new InvalidOperationException("Startup");
                await Task.Delay(100);
            }
            Mark("host-policy");
            var core = window.Browser.CoreWebView2;
            if (core.Source!="https://odms.local/index.html" || core.Settings.AreHostObjectsAllowed ||
                core.Settings.AreDevToolsEnabled || core.Settings.IsPasswordAutosaveEnabled ||
                !window.HostStatus.Text.Contains("Direct Execution 禁用"))
                throw new InvalidOperationException("Host policy");
            // Use the renderer that actually opened the page, including on reopen.
            var actual=core.Environment.BrowserVersionString;
            if (Environment.GetEnvironmentVariable("ODMS_EXPECT_RUNTIME") is string required && actual!=required)
                throw new InvalidOperationException("Unexpected fixed Runtime");
            if (attempt==0)
            {
                runtime=actual;
                Console.WriteLine("Runtime " + actual);
            }
            else if (actual!=runtime) throw new InvalidOperationException("Runtime changed");
            // Request the approved client width. Capture always measures the actual result.
            var normalWidth=actual=="158.0.4370.61" ? 1028 : 1184;
            trustedView = core;
            async Task Check(string script)
            {
                if (await core.ExecuteScriptAsync(script)!="true") throw new InvalidOperationException("DOM assertion");
            }
            async Task Fit(int width)
            {
                Mark("resize");
                // Size the client area, accounting for window chrome and the status strip.
                for (int i=0; i<3; i++)
                {
                    await Task.Delay(180);
                    var css=JsonSerializer.Deserialize<int[]>(await core.ExecuteScriptAsync("[innerWidth,innerHeight]"))!;
                    if (css[0]==width && css[1]==636) return;
                    window.Width=Math.Max(window.MinWidth,window.ActualWidth+width-css[0]);
                    window.Height=Math.Max(window.MinHeight,window.ActualHeight+636-css[1]);
                }
                // A constrained desktop may clamp dimensions. Record the actual viewport.
            }
            async Task Capture(string scene)
            {
                Mark("view-"+scene);
                await Task.Delay(500);
                var dpi = VisualTreeHelper.GetDpi(window);
                if (dpi.DpiScaleX<=0 || dpi.DpiScaleY<=0 ||
                    Math.Abs(window.Browser.ActualWidth - window.ActualWidth)>50)
                    throw new InvalidOperationException("Unexpected WPF bounds");
                await Check("document.documentElement.scrollWidth<=innerWidth+2 && devicePixelRatio>0 && innerHeight>300");
                if (core.Source!="https://odms.local/index.html") throw new InvalidOperationException("Unexpected origin");
                var view = await core.ExecuteScriptAsync("[innerWidth,innerHeight,document.querySelector('#side').offsetWidth,document.querySelector('#density').selectedIndex,devicePixelRatio]");
                Console.WriteLine(FormattableString.Invariant($"VIEW {scene} {dpi.PixelsPerInchX} {window.Browser.ZoomFactor} {view}"));
                Mark("capture-"+scene);
                using var image = new MemoryStream();
                await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,image);
                if (image.Length<1000 || image.Length>8000000) throw new InvalidOperationException("Capture size");
                Console.WriteLine($"CAPTURE {scene} {Convert.ToBase64String(image.ToArray())}");
            }
            Mark("draft-guard");
            await Check("!window.odmsHasDrafts() && document.querySelector('#versionWarning').hidden");
            await Fit(normalWidth);
            if (attempt==0) await Capture("home");
            Mark("batch");
            await Check("document.querySelector('#side [data-go=batch]').click(),!!document.querySelector('#data').offsetWidth");
            await Check("document.querySelector('#stage [data-go=s1]').click(),!!document.querySelector('#procedure').offsetWidth");
            if (attempt==0)
            {
                await Capture("mapping");
                foreach (double zoom in new[] {1.25,1.5,1.0})
                {
                    Mark("zoom-"+(int)(zoom*100));
                    window.Browser.ZoomFactor=zoom;
                    await Task.Delay(400);
                    if (Math.Abs(window.Browser.ZoomFactor-zoom)>0.02)
                        throw new InvalidOperationException("Zoom not applied");
                    await Check("innerWidth>400 && document.querySelector('#procedure').offsetWidth>0 && document.querySelector('#stage').getBoundingClientRect().width<=innerWidth+2");
                }
                Console.WriteLine("WPF WebView2 zoom 125%, 150%, 100%");
            }
            window.Width=960;
            await Fit(944);
            await Check("document.documentElement.scrollWidth<=innerWidth+2 && !window.odmsHasDrafts()");
            if (attempt==0) await Capture("narrow");
            else await Capture("reopen");
            Console.WriteLine($"WPF {attempt+1} DPI {VisualTreeHelper.GetDpi(window).PixelsPerInchX} · {window.HostStatus.Text}");
            if (attempt==1)
            {
                // The retest binds a fresh process to one run. Never echo arbitrary environment values.
                var challenge=Environment.GetEnvironmentVariable("ODMS_CLIPBOARD_PROBE");
                if(challenge is not null)
                {
                    if(challenge.Length!=32 || !challenge.All(char.IsAsciiHexDigit) ||
                       actual!=Environment.GetEnvironmentVariable("ODMS_EXPECT_RUNTIME"))
                        throw new InvalidOperationException("Invalid clipboard probe");
                    var dpi=VisualTreeHelper.GetDpi(window);
                    if(dpi.PixelsPerInchX!=96 || dpi.PixelsPerInchY!=96 || window.Browser.ZoomFactor!=1)
                        throw new InvalidOperationException("Unexpected probe environment");
                    await Check("innerWidth===944 && innerHeight===636 && document.querySelector('#side').offsetWidth===66 && document.querySelector('#density').selectedIndex===0 && devicePixelRatio===1");
                    Console.WriteLine("PROBE_START "+challenge);
                }
                await ClipboardProbe(window,core);
                if(challenge is not null)Console.WriteLine("PROBE_END "+challenge);
                await Fit(normalWidth);
                Mark("open-templates");
                await Check("document.querySelector('#side [data-go=templates]').click(),!!document.querySelector('.v9Pair')");
                await Capture("templates");
                Mark("open-explorer");
                await Check("document.querySelector('#side [data-go=explore]').click(),true");
                Mark("explorer-dialog");
                for(int i=0;i<40;i++)
                {
                    if(await core.ExecuteScriptAsync("document.getElementById('dbDialog').open")=="true") break;
                    await Task.Delay(50);
                }
                await Check("document.getElementById('dbDialog').open");
                await Capture("explorer");
                Mark("open-generator");
                await Check("document.getElementById('dbClose').click(),!document.getElementById('dbDialog').open");
                await Check("""
                    document.dispatchEvent(new CustomEvent('odms-generate',{detail:{
                      name:'DEMO.T_SAMPLE',rows:['PERSON_ID','NAME'].map(n=>[n,'VARCHAR2',80,80,'B',null,null,'N'])}})),
                      !!document.querySelector('.devDoc')
                    """);
                await Capture("generator");
                Mark("open-paste");
                await Check("""
                    [...document.querySelectorAll('.devDoc button')].find(b=>b.textContent.trim()==='貼上資料').click(),
                    !!document.querySelector('.devModal[open] textarea')
                    """);
                await Check("""
                    document.querySelector('.devModal textarea').value='S001	DEMO	3	4	5	6	7	8	9',
                    [...document.querySelectorAll('.devModal button')].find(b=>b.textContent.trim()==='匯入').click(),
                    document.querySelector('.devModal').textContent.includes('未映射 7 欄')
                    """);
                await Capture("paste");
                Mark("close-paste");
                await Check("document.querySelector('.devModal').close(),!window.odmsHasDrafts()");
            }
            if(attempt==1){
                Mark("workspace-isolation");
                var draft=new ProfileManagerWindow(folder,window,true);
                draft.Show();
                await Task.Yield();
                draft.Close();
                if(File.Exists(Path.Combine(folder,"profile-drafts.json"))||File.Exists(Path.Combine(folder,"profiles.json")))
                    throw new InvalidOperationException("Opening the draft form must not write profiles");
                var first=window.Current;
                var renderers=new HashSet<object>{first.View};
                var workspaces=new List<ConnectionPane>{first};
                await Check("window.__isolatedProbe=1, true");
                for(int n=2;n<=3;n++){
                    if(!window.CreatePane(null)||window.PaneCount!=n||!renderers.Add(window.Current.View))throw new InvalidOperationException("Workspace allocation");
                    for(int i=0;i<150&&!window.Current.Ready&&!window.Current.Failed;i++)await Task.Delay(100);
                    if(!window.Current.Ready||first.View.Visibility!=Visibility.Collapsed||
                       await window.Current.View.CoreWebView2.ExecuteScriptAsync("!!window.odms28 && !window.odmsHasDrafts()")!="true")
                        throw new InvalidOperationException("Workspace state");
                    var current=window.Current;
                    var renderer=current.View.CoreWebView2;
                    if(renderer.Settings.AreHostObjectsAllowed||renderer.Settings.AreDevToolsEnabled||renderer.Settings.IsPasswordAutosaveEnabled||
                       current.Verified!=null||current.Lease!=null||current.ShareId!=null||current.Snapshot!=null||
                       await renderer.ExecuteScriptAsync("typeof window.__isolatedProbe==='undefined'")!="true")
                        throw new InvalidOperationException("Workspace policy or isolation");
                    await renderer.ExecuteScriptAsync($"window.__isolatedProbe={n}");
                    workspaces.Add(current);
                }
                foreach(var pane in workspaces){
                    if(await pane.View.CoreWebView2.ExecuteScriptAsync("window.__isolatedProbe")!=pane.Number.ToString()||
                       window.CanInteract(pane)!=(pane==window.Current)||await pane.Dirty())
                        throw new InvalidOperationException("Workspace routing or draft isolation");
                }
                if(window.CreatePane(null)||window.PaneCount!=3)throw new InvalidOperationException("Workspace limit");
            }
            Mark("close-window");
            trustedView=null;
            var closed=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            window.Closed+=(_,_)=>closed.SetResult(true);
            window.Close();
            await closed.Task;
            Mark("verify-settings");
            if (!File.Exists(preferences)) throw new InvalidOperationException("No window settings");
        }
    }
}
