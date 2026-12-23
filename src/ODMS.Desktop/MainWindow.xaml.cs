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

[assembly:System.Runtime.CompilerServices.InternalsVisibleTo("NativeAcceptance")]
namespace ODMS.Desktop;
public partial class MainWindow : Window {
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
    void LostForeground(object? sender,EventArgs e){
        focusEpoch++;
        if(closing||initializing||!Trusted(Browser.Source?.AbsoluteUri))return;
        try{Browser.CoreWebView2.PostWebMessageAsJson("{\"ddlFocusLost\":true}");}
        catch(InvalidOperationException){/* renderer unavailable */}
    }
    bool closing,allowClose,initializing=true;
    sealed record BridgeRequest(string? Id,string? Command,JsonElement Payload);
    public MainWindow():this(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ODMS")){}
    internal MainWindow(string directory){
        dataDirectory=directory;
        Deactivated+=LostForeground;
        InitializeComponent();WindowPreferences.Restore(this,dataDirectory);Loaded+=Initialize;Closing+=OnClosing;sessionTimer.Tick+=(_,_)=>{if(operation is null&&session.Expired)ClearSession(true);};sessionTimer.Start();}
    void ClearSession(bool notify=false){
        Ddl.Clear();session.Clear();
        if(notify&&!closing&&Trusted(Browser.Source?.AbsoluteUri))try{Browser.CoreWebView2.PostWebMessageAsJson("{\"sessionState\":\"disconnected\"}");}catch{/* renderer unavailable */}
    }
    void OpenConfigurationFolder(object sender,RoutedEventArgs e){
        try{Directory.CreateDirectory(dataDirectory);System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo{FileName=dataDirectory,UseShellExecute=true});}
        catch{MessageBox.Show(this,"無法開啟設定資料夾。","ODMS");}
    }
    bool ConfigurationAvailable(){
        if(closing||initializing||operation is not null){MessageBox.Show(this,"請先完成或取消目前作業。","ODMS");return false;}
        return true;
    }
    static string ConfigurationError(Exception ex)=>ex switch {
        PolicyException p=>p.Code,JsonException=>"INVALID_CONFIGURATION",IOException or UnauthorizedAccessException=>"CONFIGURATION_UNREADABLE",_=>"CONFIGURATION_CHECK_FAILED"
    };
    void OpenProfileManager(object sender,RoutedEventArgs e){
        if(!ConfigurationAvailable())return;
        try{new ProfileManagerWindow(dataDirectory,this).ShowDialog();}
        catch{MessageBox.Show(this,"無法開啟 Profile Manager。","ODMS");}
    }
    void ImportApprovedProfiles(object sender,RoutedEventArgs e){
        if(!ConfigurationAvailable())return;
        var dialog=new OpenFileDialog{Filter="JSON (*.json)|*.json",CheckFileExists=true,Multiselect=false};
        if(dialog.ShowDialog(this)!=true)return;
        try{
            if(dialog.FileName.EndsWith(".draft.json",StringComparison.OrdinalIgnoreCase)||Path.GetFileName(dialog.FileName).Equals("profile-drafts.json",StringComparison.OrdinalIgnoreCase))throw new PolicyException("APPROVED_READ_PROFILE_REQUIRED");
            var incoming=DesktopReadService.ReadProfileFile(dialog.FileName);
            if(incoming.Length==0||incoming.Any(p=>!p.Enabled))throw new PolicyException("APPROVED_READ_PROFILE_REQUIRED");
            var names=string.Join("\n",incoming.Select(p=>$"{p.Id} · {p.Environment} · {p.User} @ {p.Host}:{p.Port}/{p.Service}"));
            if(MessageBox.Show(this,"只新增已核准的唯讀 Profile，不變更既有 Profile 或政策。請確認管理員已批准此檔案；本機無法驗證批准者身分。\n\n"+names+"\n\n確認匯入？","ODMS",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
            if(!ConfigurationAvailable())return;
            ClearSession(true);
            new ApprovedProfileImport(dataDirectory).Add(incoming);
            MessageBox.Show(this,"已新增核准 Profile；原有設定已保留（如有舊檔，已建立備份）。請重新取得 Profile 並測試連線。","ODMS");
        }catch(Exception ex){MessageBox.Show(this,"匯入未完成："+ConfigurationError(ex),"ODMS",MessageBoxButton.OK,MessageBoxImage.Warning);}
    }
    void ValidateConfiguration(object sender,RoutedEventArgs e){
        if(!ConfigurationAvailable())return;
        try{
            var profiles=new DesktopReadService(dataDirectory).LoadProfiles();
            MessageBox.Show(this,$"目前設定及政策檢查通過。\n可用唯讀 Profile：{profiles.Count}（0 表示僅離線或無可用唯讀設定）\n未進行 Oracle 認證、加密或權限測試。","ODMS");
        }catch(Exception ex){MessageBox.Show(this,"設定未通過檢查："+ConfigurationError(ex),"ODMS",MessageBoxButton.OK,MessageBoxImage.Warning);}
    }
    void ValidateProfileDraft(object sender,RoutedEventArgs e){
        if(!ConfigurationAvailable())return;
        var dialog=new OpenFileDialog{Filter="JSON (*.json)|*.json",CheckFileExists=true,Multiselect=false};
        if(dialog.ShowDialog(this)!=true)return;
        try{
            var profiles=DesktopReadService.ReadProfileFile(dialog.FileName);
            MessageBox.Show(this,$"Profile 草稿格式及基本規則檢查通過。\n共 {profiles.Length} 個 Profile，啟用 {profiles.Count(p=>p.Enabled)} 個。\n未修改正式設定，未進行政策組合、Oracle 或 DBA 授權驗證。","ODMS");
        }catch(Exception ex){MessageBox.Show(this,"草稿未通過檢查："+ConfigurationError(ex),"ODMS",MessageBoxButton.OK,MessageBoxImage.Warning);}
    }
    void OpenBundledTool(string name){
        try{
            var path=Path.Combine(AppContext.BaseDirectory,"OfflineTools",name);
            if(!File.Exists(path))throw new FileNotFoundException();
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo{FileName=path,UseShellExecute=true});
        }catch{MessageBox.Show(this,"無法開啟內附離線工具。請重新建置或檢查發布套件。","ODMS");}
    }
    void OpenOfflineStudio(object sender,RoutedEventArgs e)=>OpenBundledTool("ODMS_Offline.html");
    void OpenProfileGenerator(object sender,RoutedEventArgs e)=>OpenBundledTool("Oracle_Connection_Profile_Generator_v2.0.1.html");
    void OpenJournalViewer(object sender,RoutedEventArgs e)=>OpenBundledTool("Oracle_Execution_Journal_Viewer_v2.2.1.html");
    void ShowAbout(object sender,RoutedEventArgs e){
        if (!closing && Browser.CoreWebView2 is { } core && Trusted(Browser.Source?.AbsoluteUri)
            && StartupMessage.Visibility == Visibility.Collapsed) {
            try { SendIdentity(core, true); return; }
            catch (InvalidOperationException) { /* Renderer unavailable: native fallback. */ }
        }
        MessageBox.Show(this,$"Oracle Data Maintenance Studio\nv{BuildIdentity.Version} · Build {BuildIdentity.Revision} · Desktop RC\n唯讀 / Offline；Direct Execution 與 Commit 禁用。\n尚未取得正式發布簽章及 Oracle 整合驗收。","ODMS");
    }
    static void SendIdentity(CoreWebView2 core, bool showAbout) =>
        core.PostWebMessageAsJson(JsonSerializer.Serialize(new {
            ddlOutput=true, buildRevision=BuildIdentity.Revision, hostVersion=BuildIdentity.Version, showAbout
        }));
    static bool Trusted(string? uri)=>Uri.TryCreate(uri,UriKind.Absolute,out var u)&&u.GetLeftPart(UriPartial.Path)==Entry&&u.Query.Length==0&&u.UserInfo.Length==0;
    async void Initialize(object sender,RoutedEventArgs e){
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
            core.NavigationStarting+=(_,a)=>{if(!Trusted(a.Uri))a.Cancel=true;else{operation?.Cancel();ClearSession();}};
            core.FrameNavigationStarting+=(_,a)=>a.Cancel=true;
            core.NewWindowRequested+=(_,a)=>a.Handled=true;
            core.PermissionRequested+=(_,a)=>{a.State=CoreWebView2PermissionState.Deny;};
            core.LaunchingExternalUriScheme+=(_,a)=>a.Cancel=true;
            core.DownloadStarting+=SaveDownload;
            core.WebMessageReceived+=Receive;
            core.ProcessFailed+=(_,_)=>{operation?.Cancel();ClearSession();HostStatus.Text="WebView2 發生錯誤；請關閉後重新啟動。";};
            core.NavigationCompleted+=(_,a)=>{
                if(closing)return;
                if(!a.IsSuccess || !Trusted(core.Source)){StartupMessage.Text="無法載入本機工作區。";return;}
                StartupMessage.Visibility=Visibility.Collapsed;
                HostStatus.Text=$"v{BuildIdentity.Version} · Build {BuildIdentity.Revision} · 唯讀 / Direct Execution 禁用";
                try { SendIdentity(core,false); }
                catch(InvalidOperationException) { HostStatus.Text="WebView2 已停止，請重新啟動。"; }
            };
            core.Navigate(Entry);
        }catch{StartupMessage.Text="無法啟動 Desktop。請確認 WebView2 Evergreen Runtime、WebUI 資源及本機目錄權限。可先使用 ODMS_Offline.html。";HostStatus.Text="DESKTOP_STARTUP_FAILED";}
        finally{initializing=false;if(closing&&operation is null)FinishClose();}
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
            if(closing||!Trusted(Browser.Source?.AbsoluteUri)||!uri.StartsWith("blob:https://odms.local/",StringComparison.Ordinal))return;
            accepted=true;
            var name=Path.GetFileName(e.ResultFilePath);
            if(!DesktopDownloadPolicy.Allows(name)){Report("blocked");return;}
            var extension=Path.GetExtension(name);
            var dialog=new SaveFileDialog{FileName=name,OverwritePrompt=true,AddExtension=true,DefaultExt=extension};
            if(dialog.ShowDialog(this)!=true){Report("cancelled");return;}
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
        if(request.Command=="copyDdl"){
            if(copyId is not null){Reply(id,409,new{state="BUSY"});return;}
            var startFocus=focusEpoch;
            copyId=id;
            string? Blocked(){
                if(closing||copyId!=id)return "CANCELLED";
                if(!Trusted(Browser.Source?.AbsoluteUri))return "UNTRUSTED";
                if(session.Expired)return "SESSION_EXPIRED";
                if(!IsActive||focusEpoch!=startFocus)return "FOCUS_LOST";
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
            if(request.Command=="profiles")result=await Task.Run(()=>currentService.List(request.Payload),cts.Token);
            else{
                var typed=currentService.Parse(request.Command!,request.Payload);
                definition=typed is StructureRequest {Section:"ddl"};
                var profile=await Task.Run(()=>currentService.Find(typed.ProfileId),cts.Token);
                cts.Token.ThrowIfCancellationRequested();
                if(request.Command is "test" or "diagnostics"){
                    ClearSession();
                    var dialog=new PasswordDialog(profile,this);
                    if(dialog.ShowDialog()!=true)throw new PolicyException("PASSWORD_CANCELLED");
                    entered=dialog.TakeSecret();
                    password=ReadOnlySession.Reveal(entered);
                }else password=session.Acquire(profile);
                cts.Token.ThrowIfCancellationRequested();
                cts.CancelAfter(TimeSpan.FromSeconds(25));
                var secret=password!;
                result=await Task.Run(()=>currentService.Run(request.Command!,typed,profile,secret,cts.Token),cts.Token);
                cts.Token.ThrowIfCancellationRequested();
                if(request.Command=="test")session.Start(profile,entered!);
                else if(request.Command!="diagnostics")session.Touch();
            }
            cts.Token.ThrowIfCancellationRequested();Reply(id,200,result,definition);
        }catch(Exception ex){
            if(!cts.IsCancellationRequested||request.Command is "test" or "diagnostics")ClearSession();
            var code=ex switch{PolicyException p=>p.Code,OracleException o=>$"ORA-{o.Number:D5}",OperationCanceledException=>"TIMEOUT_OR_CANCELLED",JsonException=>"INVALID_CONFIGURATION",IOException or UnauthorizedAccessException=>"CONFIGURATION_UNREADABLE",_=>"REQUEST_FAILED"};
            Reply(id,400,new{error=code});
        }finally{entered?.Dispose();password=null;operation=null;operationId=null;if(closing&&!initializing)FinishClose();}
    }
    void Reply(string id,int status,object data,bool definition=false){
        if(closing||!Trusted(Browser.Source?.AbsoluteUri))return;
        try{
            var ticket=definition?Ddl.Remember(JsonSerializer.SerializeToElement(data,ReadOnlyOperations.StrictJson)):null;
            var json=JsonSerializer.Serialize(new{id,status,data,ticket},ReadOnlyOperations.StrictJson);
            if(Encoding.UTF8.GetByteCount(json)>ResponseLimit)json=JsonSerializer.Serialize(new{id,status=413,data=new{error="RESPONSE_TOO_LARGE"}},ReadOnlyOperations.StrictJson);
            Browser.CoreWebView2.PostWebMessageAsJson(json);
        }catch{/* renderer closed; never log request data */}
    }
    bool checkingDrafts,confirmedClose;
    async void OnClosing(object? sender,CancelEventArgs e){
        if(checkingDrafts){e.Cancel=true;return;}
        if(!confirmedClose&&!allowClose&&!closing&&!initializing&&Trusted(Browser.Source?.AbsoluteUri)){
            // Cancel this request before awaiting. Read one Boolean, never document contents.
            e.Cancel=true;
            checkingDrafts=true;
            bool warn=true;
            try{
                var result=await Browser.CoreWebView2.ExecuteScriptAsync("window.odmsHasDrafts?.()").WaitAsync(TimeSpan.FromSeconds(2));
                warn=result!="false";
            }catch{ /* Renderer unavailable: let the user decide. */ }
            checkingDrafts=false;
            if(warn&&MessageBox.Show(this,"工作區可能有尚未儲存的資料、範本或 SQL。關閉後將會遺失。繼續關閉？","ODMS",MessageBoxButton.YesNo,MessageBoxImage.Warning,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
            confirmedClose=true;
            await Dispatcher.InvokeAsync(Close);
            return;
        }
        sessionTimer.Stop();ClearSession();
        if(allowClose){WindowPreferences.Save(this,dataDirectory);Browser.Dispose();return;}
        if(initializing||operation is not null){e.Cancel=true;closing=true;operation?.Cancel();HostStatus.Text="正在取消唯讀請求並安全關閉…";return;}
        closing=true;WindowPreferences.Save(this,dataDirectory);Browser.Dispose();
    }
    void FinishClose(){allowClose=true;Dispatcher.BeginInvoke(new Action(Close));}
}
