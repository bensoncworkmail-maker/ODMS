using System.ComponentModel;
using System.IO;
using System.Text;
using System.Text.Json;
using System.Windows;
using System.Security;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using Oracle.ManagedDataAccess.Client;

using System.Windows.Controls;
using Microsoft.Web.WebView2.Wpf;

namespace ODMS.Desktop;
// One trusted renderer, credential lease, cancellation scope and DDL cache per tab.
// The renderer never chooses a credential on behalf of a different pane.
internal sealed class ConnectionPane {
    readonly MainWindow owner;
    readonly WebView2 Browser;
    internal WebView2 View=>Browser;
    internal int Number {get;}
    internal bool Ready {get;private set;}
    internal bool Failed {get;private set;}
    internal bool Busy=>initializing||operation!=null||copyId!=null;
    internal Profile? Verified {get;private set;}
    internal string? Connecting {get;private set;}
    internal string? Lease {get;private set;}
    internal SharedMetadata? Snapshot {get;private set;}
    internal string? ShareId {get;private set;}
    readonly MetadataShelf shelf=new();
    internal ConnectionPane(MainWindow owner,string directory,WebView2 view,int n){
        this.owner=owner;Browser=view;Number=n;dataDirectory=directory;
        sessionTimer.Tick+=(_,_)=>CheckExpiry();
        sessionTimer.Start();
    }
    internal void CheckExpiry(){
        if(session.Expired){operation?.Cancel();ClearSession(true);}
    }
    internal void Post(object data){
        if(!Ready||closing||!Trusted(Browser.Source?.AbsoluteUri))return;
        try{Browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(data));}
        catch(InvalidOperationException){/* Renderer unavailable. */}
    }
    internal void Identity(bool about)=>Post(new{ddlOutput=true,buildRevision=BuildIdentity.Revision,hostVersion=BuildIdentity.Version,showAbout=about});
    internal async Task<bool> Dirty(){
        if(!Ready||!Trusted(Browser.Source?.AbsoluteUri))return Failed;
        try{return await Browser.CoreWebView2.ExecuteScriptAsync("window.odmsHasDrafts?.()").WaitAsync(TimeSpan.FromSeconds(2))!="false";}
        catch{return true;}
    }
    internal void Stop(){closing=true;sessionTimer.Stop();operation?.Cancel();copyId=null;ClearSession();}
    internal void Shutdown(){Stop();Browser.Dispose();}
    internal void Withdraw(){Snapshot=null;ShareId=null;owner.RefreshTabs();}
    internal void Publish(string key){
        VerifyLease();
        var snapshot=shelf.Get(key);
        if(MessageBox.Show(owner,$"允許其他已驗證工作區比較此份唯讀中繼資料？\n{Verified!.Id} · {snapshot.Title}\n請確認已獲跨環境比較授權。中斷連線後撤回。",
            "ODMS",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
        VerifyLease();
        if(Snapshot!=null)Withdraw();
        Snapshot=shelf.Get(key);
        ShareId=Guid.NewGuid().ToString("N");
        owner.RefreshTabs();
    }
    void VerifyLease(){
        if(!Ready||closing||Busy||!Trusted(Browser.Source?.AbsoluteUri)||Verified is null||Lease is null||!session.HasSession)
            throw new PolicyException("SESSION_EXPIRED_OR_DISCONNECTED");
        RecheckPolicy();
    }
    // Also called immediately before a DDL write, while the pane itself is busy copying.
    void RecheckPolicy(){
        try{
            if(Verified is not Profile profile||Lease is null||service is null)
                throw new PolicyException("SESSION_EXPIRED_OR_DISCONNECTED");
            session.Verify(service.Find(profile.Id));
        }catch{ClearSession(true);throw;}
    }
    internal void Compare(ConnectionPane source,string key){
        VerifyLease();source.VerifyLease();
        var local=shelf.Get(key);
        var remote=source.Snapshot;
        var share=source.ShareId;
        if(share is null||remote is null||!local.Compatible(remote))throw new PolicyException("METADATA_MISMATCH");
        if(MessageBox.Show(owner,$"僅比對這兩份已核准的中繼資料，請確認環境與物件。\nA · {Verified!.Id} · {local.Title}\nB · {source.Verified!.Id} · {remote.Title}",
            "ODMS",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
        VerifyLease();source.VerifyLease();
        if(share!=source.ShareId||remote!=source.Snapshot||local!=shelf.Get(key))throw new PolicyException("METADATA_CHANGED");
        Post(new{comparison28=new{local=key,share,lease=Lease,peer=source.Lease,slot=source.Number,source=source.Verified!.Id,
            title=remote.Title,rows=remote.Rows,section=remote.Section}});
    }
    const string Entry="https://odms.local/index.html";
    const int RequestLimit=64*1024, ResponseLimit=8*1024*1024;
    readonly string dataDirectory;
    DesktopReadService? service;
    internal readonly DdlClipboard Ddl=new();
    readonly ReadOnlySession session=new();
    readonly DispatcherTimer sessionTimer=new(){Interval=TimeSpan.FromSeconds(5)};
    CancellationTokenSource? operation;
    string? operationId,copyId;
    long focusEpoch;
    internal void LostForeground(){
        focusEpoch++;
        if(closing||initializing||!Trusted(Browser.Source?.AbsoluteUri))return;
        try{Browser.CoreWebView2.PostWebMessageAsJson("{\"ddlFocusLost\":true}");}
        catch(InvalidOperationException){/* renderer unavailable */}
    }
    bool closing,initializing=true;
    sealed record BridgeRequest(string? Id,string? Command,JsonElement Payload);
    void ClearSession(bool notify=false){
        Ddl.Clear();session.Clear();shelf.Clear();Snapshot=null;ShareId=null;Verified=null;Lease=null;
        if(!closing)owner.RefreshTabs();
        if(notify&&!closing&&Trusted(Browser.Source?.AbsoluteUri))try{Browser.CoreWebView2.PostWebMessageAsJson("{\"sessionState\":\"disconnected\"}");}catch{/* renderer unavailable */}
    }
    static bool Trusted(string? uri)=>Uri.TryCreate(uri,UriKind.Absolute,out var u)&&u.GetLeftPart(UriPartial.Path)==Entry&&u.Query.Length==0&&u.UserInfo.Length==0;
    internal async void Initialize(string? target=null){
        try{
            var assets=Path.Combine(AppContext.BaseDirectory,"WebUI");
            if(!File.Exists(Path.Combine(assets,"index.html")))throw new InvalidOperationException();
            Directory.CreateDirectory(dataDirectory);
            service=new DesktopReadService(dataDirectory);
            _=CoreWebView2Environment.GetAvailableBrowserVersionString();
            var env=await CoreWebView2Environment.CreateAsync(userDataFolder:Path.Combine(dataDirectory,"WebView2"));
            if(closing)return;
            await Browser.EnsureCoreWebView2Async(env);
            if(closing)return;
            var core=Browser.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            core.Settings.IsWebMessageEnabled=true;
            core.SetVirtualHostNameToFolderMapping("odms.local",assets,CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting+=(_,a)=>{if(!Trusted(a.Uri))a.Cancel=true;else{Ready=false;operation?.Cancel();ClearSession();}};
            core.FrameNavigationStarting+=(_,a)=>a.Cancel=true;
            core.NewWindowRequested+=(_,a)=>a.Handled=true;
            core.PermissionRequested+=(_,a)=>{a.State=CoreWebView2PermissionState.Deny;};
            core.LaunchingExternalUriScheme+=(_,a)=>a.Cancel=true;
            core.DownloadStarting+=SaveDownload;
            core.WebMessageReceived+=Receive;
            core.ProcessFailed+=(_,_)=>{Failed=true;Ready=false;operation?.Cancel();ClearSession();owner.HostStatus.Text="WebView2 發生錯誤；請關閉後重新啟動。";};
            core.NavigationCompleted+=(_,a)=>{
                if(closing)return;
                if(!a.IsSuccess || !Trusted(core.Source)){owner.StartupMessage.Text="無法載入本機工作區。";return;}
                Ready=true;if(owner.Current==this)owner.StartupMessage.Visibility=Visibility.Collapsed;
                owner.HostStatus.Text=$"v{BuildIdentity.Version} · Build {BuildIdentity.Revision} · 唯讀 / Direct Execution 禁用";
                try {
                    Identity(false);owner.RefreshTabs();
                    if(target!=null){Post(new{openPage="connection",chooseProfile=target});target=null;}
                }
                catch(InvalidOperationException) { owner.HostStatus.Text="WebView2 已停止，請重新啟動。"; }
            };
            core.Navigate(Entry);
        }catch{Failed=true;owner.StartupMessage.Text="無法啟動 Desktop。請確認 WebView2 Evergreen Runtime、WebUI 資源及本機目錄權限。可先使用 ODMS_Offline.html。";owner.HostStatus.Text="DESKTOP_STARTUP_FAILED";}
        finally{initializing=false;}
    }
    void SaveDownload(object? sender,CoreWebView2DownloadStartingEventArgs e){
        var deferral=e.GetDeferral();
        var download=e.DownloadOperation;
        var uri=download.Uri;
        bool accepted=false,finished=false;
        void Report(string state){
            if(!accepted||finished)return;
            finished=true;
            if(closing||!Trusted(Browser.Source?.AbsoluteUri))return;
            try{Browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new{downloadUri=uri,downloadState=state}));}
            catch{/* closed renderer */}
        }
        void Changed(object? source,object args){
            if(download.State==CoreWebView2DownloadState.InProgress)return;
            download.StateChanged-=Changed;
            Report(download.State==CoreWebView2DownloadState.Completed?"saved":"failed");
        }
        try{
            e.Cancel=true;e.Handled=true;
            if(!owner.CanInteract(this)||closing||!Trusted(Browser.Source?.AbsoluteUri)||!uri.StartsWith("blob:https://odms.local/",StringComparison.Ordinal))return;
            accepted=true;
            var name=Path.GetFileName(e.ResultFilePath);
            if(!DesktopDownloadPolicy.Allows(name)){Report("blocked");return;}
            var extension=Path.GetExtension(name);
            var dialog=new SaveFileDialog{FileName=name,OverwritePrompt=true,AddExtension=true,DefaultExt=extension};
            if(dialog.ShowDialog(owner)!=true){Report("cancelled");return;}
            if(!string.Equals(Path.GetExtension(dialog.FileName),extension,StringComparison.OrdinalIgnoreCase)){
                Report("extension");return;
            }
            e.ResultFilePath=dialog.FileName;
            download.StateChanged+=Changed;
            e.Cancel=false;
        }catch{e.Cancel=true;Report("failed");}finally{deferral.Complete();}
    }
    async void Receive(object? sender,CoreWebView2WebMessageReceivedEventArgs e){
        var currentService=service;
        if(closing||!Trusted(e.Source)||!Trusted(Browser.Source?.AbsoluteUri)||currentService is null)return;
        BridgeRequest? request;
        try{
            var raw=e.WebMessageAsJson;
            if(Encoding.UTF8.GetByteCount(raw)>RequestLimit)return;
            request=JsonSerializer.Deserialize<BridgeRequest>(raw,ReadOnlyOperations.StrictJson);
            if(request is null||!Guid.TryParseExact(request.Id,"D",out _)||request.Payload.ValueKind!=JsonValueKind.Object)return;
        }catch{return;}
        var id=request.Id!;
        if(request.Command=="cancel"){
            if(id==copyId&&!request.Payload.EnumerateObject().Any())copyId=null;
            if(id==operationId&&!request.Payload.EnumerateObject().Any())operation?.Cancel();
            return;
        }
        if(request.Command=="disconnect"){
            if(request.Payload.EnumerateObject().Any()){Reply(id,400,new{error="INVALID_REQUEST"});return;}
            operation?.Cancel();ClearSession();Reply(id,200,new{disconnected=true});return;
        }
        if(!owner.CanInteract(this)){Reply(id,409,new{error="INACTIVE_WORKSPACE"});return;}
        if(request.Command=="workspace"){
            try{
                await Dispatcher.Yield(DispatcherPriority.Background);
                if(!Ready||closing||!Trusted(Browser.Source?.AbsoluteUri)||currentService!=service)return;
                owner.WorkspaceAction(this,request.Payload);
                Reply(id,200,new{ok=true});
            }
            catch(Exception ex){Reply(id,409,new{error=ex is PolicyException x?x.Code:"INVALID_REQUEST"});}
            return;
        }
        if(request.Command=="copyDdl"){
            if(copyId is not null){Reply(id,409,new{state="BUSY"});return;}
            var startFocus=focusEpoch;
            copyId=id;
            string? Blocked(){
                if(closing||copyId!=id)return "CANCELLED";
                if(!Trusted(Browser.Source?.AbsoluteUri))return "UNTRUSTED";
                if(session.Expired)return "SESSION_EXPIRED";
                if(!owner.IsActive||!owner.CanInteract(this)||focusEpoch!=startFocus)return "FOCUS_LOST";
                return operation is null?null:"METADATA_BUSY";
            }
            try{
                var state=await Ddl.Write(request.Payload,Blocked);
                if(copyId==id)Reply(id,state=="COPIED"?200:409,new{state});
            }finally{if(copyId==id)copyId=null;}
            return;
        }
        if(!DesktopReadService.Allows(request.Command)){Reply(id,403,new{error="COMMAND_NOT_ALLOWED"});return;}
        if(operation is not null){Reply(id,429,new{error="BUSY"});return;}
        using var cts=new CancellationTokenSource();operation=cts;operationId=id;
        string? password=null;
        SecureString? entered=null;
        try{
            object result;
            bool definition=false;
            if(request.Command=="profiles"){
                result=await Task.Run(()=>currentService.List(request.Payload),cts.Token);
                if(Verified!=null)RecheckPolicy();
            }
            else{
                var typed=currentService.Parse(request.Command!,request.Payload);
                definition=typed is StructureRequest {Section:"ddl"};
                var profile=await Task.Run(()=>currentService.Find(typed.ProfileId),cts.Token);
                cts.Token.ThrowIfCancellationRequested();
                if(request.Command is "test" or "diagnostics"){
                    if(!owner.CanInteract(this)||!owner.IsActive)throw new PolicyException("INACTIVE_WORKSPACE");
                    if(request.Command=="test"&&owner.Taken(profile.Id,this))throw new PolicyException("PROFILE_ALREADY_OPEN");
                    Connecting=profile.Id;
                    if(request.Command=="test"||Verified==null)ClearSession();
                    var dialog=new PasswordDialog(profile,owner);
                    if(dialog.ShowDialog()!=true)throw new PolicyException("PASSWORD_CANCELLED");
                    entered=dialog.TakeSecret();
                    password=ReadOnlySession.Reveal(entered);
                }else password=session.Acquire(profile);
                cts.Token.ThrowIfCancellationRequested();
                cts.CancelAfter(TimeSpan.FromSeconds(25));
                var secret=password!;
                result=await Task.Run(()=>currentService.Run(request.Command!,typed,profile,secret,cts.Token),cts.Token);
                cts.Token.ThrowIfCancellationRequested();
                if(request.Command=="test"){
                    // Re-read policy before issuing a lease. Configuration may change during the prompt.
                    session.Start(profile,entered!);
                    session.Verify(currentService.Find(profile.Id));
                    if(owner.Taken(profile.Id,this))throw new PolicyException("PROFILE_ALREADY_OPEN");
                    Verified=profile;Lease=Guid.NewGuid().ToString("N");owner.RefreshTabs();
                }
                else if(request.Command!="diagnostics"){
                    session.Verify(currentService.Find(profile.Id));
                    session.Touch();
                }
            }
            cts.Token.ThrowIfCancellationRequested();Reply(id,200,result,definition,request.Command);
        }catch(Exception ex){
            // A profile read may fail before Find. Do not retain authority after an unreadable policy.
            if(request.Command=="profiles"){
                if(Verified!=null&&!cts.IsCancellationRequested)ClearSession(true);
            }else if(request.Command!="diagnostics"&&(!cts.IsCancellationRequested||request.Command=="test"))ClearSession(true);
            var code=ex switch{PolicyException p=>p.Code,OracleException o=>$"ORA-{o.Number:D5}",OperationCanceledException=>"TIMEOUT_OR_CANCELLED",JsonException=>"INVALID_CONFIGURATION",IOException or UnauthorizedAccessException=>"CONFIGURATION_UNREADABLE",_=>"REQUEST_FAILED"};
            Reply(id,400,new{error=code});
        }finally{entered?.Dispose();password=null;operation=null;operationId=null;Connecting=null;}
    }
    void Reply(string id,int status,object data,bool definition=false,string? command=null){
        if(closing||!Trusted(Browser.Source?.AbsoluteUri))return;
        try{
            var ticket=definition&&Verified!=null?Ddl.Remember(JsonSerializer.SerializeToElement(data,ReadOnlyOperations.StrictJson),RecheckPolicy):null;
            var metadataTicket=status==200&&Verified!=null?shelf.Remember(command,data):null;
            var json=JsonSerializer.Serialize(new{id,status,data,ticket,metadataTicket},ReadOnlyOperations.StrictJson);
            if(Encoding.UTF8.GetByteCount(json)>ResponseLimit)json=JsonSerializer.Serialize(new{id,status=413,data=new{error="RESPONSE_TOO_LARGE"}},ReadOnlyOperations.StrictJson);
            Browser.CoreWebView2.PostWebMessageAsJson(json);
        }catch{/* renderer closed; never log request data */}
    }
}
