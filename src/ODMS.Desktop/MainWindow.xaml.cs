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

[assembly:System.Runtime.CompilerServices.InternalsVisibleTo("NativeAcceptance")]
namespace ODMS.Desktop;
public partial class MainWindow : Window {
    readonly string dataDirectory;
    internal DdlClipboard Ddl=>panes[0].Ddl;
    readonly List<ConnectionPane> panes=[];
    internal ConnectionPane Current {get;private set;}=null!;
    internal int PaneCount=>panes.Count;
    bool closing,checkingDrafts,allowClose,importing;
    public MainWindow():this(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ODMS")){}
    internal MainWindow(string directory){
        dataDirectory=directory;
        InitializeComponent();
        WindowPreferences.Restore(this,dataDirectory);
        Current=new ConnectionPane(this,directory,Browser,1);
        panes.Add(Current);
        Loaded+=(_,_)=>Current.Initialize();
        Closing+=OnClosing;
        Deactivated+=(_,_)=>Current.LostForeground();
    }
    internal void RefreshTabs(){
        if(closing)return;
        Tabs.Children.Clear();
        Strip.Visibility=panes.Count>1?Visibility.Visible:Visibility.Collapsed;
        foreach(var p in panes){
            var title=p.Verified is Profile v?$"{v.Environment} · {v.Id}":"未連線";
            var b=new Button{Content=new TextBlock{Text=$"{p.Number}   {title}",TextTrimming=TextTrimming.CharacterEllipsis},
                ToolTip=title,MaxWidth=200,Padding=new Thickness(12,5,12,5),Margin=new Thickness(0,0,6,0)};
            if(p==Current){ b.Background=System.Windows.Media.Brushes.Teal;b.Foreground=System.Windows.Media.Brushes.White; }
            b.Click+=(_,_)=>Select(p);
            Tabs.Children.Add(b);
        }
        if(panes.Count<3){
            var plus=new Button{Content="＋ 新工作區",Padding=new Thickness(8,5,8,5)};
            plus.Click+=NewPane;
            Tabs.Children.Add(plus);
        }
        foreach(var pane in panes){
            var state=panes.Select(p=>new {slot=p.Number,profile=p.Verified?.Id,environment=p.Verified?.Environment,
                lease=pane.Verified==null?null:p.Lease,share=pane.Verified==null?null:p.ShareId,
                shared=pane.Verified==null?null:p.Snapshot?.Title}).ToArray();
            pane.Post(new{workspaceState=state,slot=pane.Number,selected=pane==Current});
        }
    }
    internal bool CanInteract(ConnectionPane pane)=>!closing&&!checkingDrafts&&!importing&&Current==pane;
    internal bool Taken(string id,ConnectionPane owner)=>panes.Any(p=>p!=owner&&(p.Verified?.Id==id||p.Connecting==id));
    void Select(ConnectionPane pane){
        if(closing||checkingDrafts||importing||!panes.Contains(pane))return;
        if(Current!=pane){
            Current.LostForeground();
            Current.View.Visibility=Visibility.Collapsed;
            Current=pane;
            pane.View.Visibility=Visibility.Visible;
        }
        StartupMessage.Visibility=pane.Ready?Visibility.Collapsed:Visibility.Visible;
        StartupMessage.Text=pane.Failed?"工作區載入失敗，請重新開啟。":"正在載入本機工作區…";
        pane.CheckExpiry();
        RefreshTabs();
        pane.View.Focus();
    }
    void NewPane(object sender,RoutedEventArgs e){
        if(!CreatePane(null))MessageBox.Show(this,"最多三個工作區。請先關閉其他工作區或完成目前操作。","ODMS");
    }
    internal bool CreatePane(string? profile){
        if(panes.Count>=3||!CanInteract(Current))return false;
        var n=Enumerable.Range(1,3).First(i=>panes.All(p=>p.Number!=i));
        var view=new WebView2();
        var pane=new ConnectionPane(this,dataDirectory,view,n);
        Surface.Children.Insert(0,view);
        panes.Add(pane);
        Select(pane);
        pane.Initialize(profile??"");
        return true;
    }
    async void ClosePane(object sender,RoutedEventArgs e){
        var pane=Current;
        if(!CanInteract(pane)||panes.Count==1)return;
        if(pane.Busy){MessageBox.Show(this,"請先完成或取消目前作業。");return;}
        checkingDrafts=true;
        try{
            bool dirty=await pane.Dirty();
            if(MessageBox.Show(this,(dirty?"工作區可能有未儲存的草稿或快照。":"")+
                $"關閉工作區 {pane.Number} 及其所有分頁，並清除驗證？","ODMS",MessageBoxButton.YesNo,MessageBoxImage.Warning,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
        }finally{checkingDrafts=false;}
        if(pane.Busy||pane!=Current)return;
        panes.Remove(pane);
        Select(panes[0]);
        pane.Shutdown();
        Surface.Children.Remove(pane.View);
    }
    void OpenPage(object sender,RoutedEventArgs e){
        if(sender is MenuItem {Tag:string page} && CanInteract(Current)) Current.Post(new{openPage=page});
    }
    internal void WorkspaceAction(ConnectionPane origin,JsonElement payload){
        if(!CanInteract(origin)||!IsActive||origin.Busy)throw new PolicyException("BUSY");
        var a=ReadOnlyOperations.Parse<WorkspaceActionRequest>(payload);
        switch(a.Action){
            case "draft" when a.Slot==0 && a.Key is null:
                OpenProfileManager(this,new RoutedEventArgs()); break;
            case "newDraft" when a.Slot==0 && a.Key is null:
                if(ConfigurationAvailable())new ProfileManagerWindow(dataDirectory,this,true).ShowDialog();
                break;
            case "import" when a.Slot==0 && a.Key is null:
                ImportApprovedProfiles(this,new RoutedEventArgs()); break;
            case "new" when a.Slot==0:
                if(a.Key is not null){
                    var profile=new DesktopReadService(dataDirectory).Find(a.Key);
                    var running=panes.Find(p=>p.Verified?.Id==profile.Id);
                    if(running!=null){Select(running);break;}
                    if(Taken(profile.Id,origin))throw new PolicyException("PROFILE_ALREADY_OPEN");
                }
                if(!CreatePane(a.Key))throw new PolicyException("WORKSPACE_LIMIT");
                break;
            case "select" when a.Key is null:
                Select(panes.Single(p=>p.Number==a.Slot));break;
            case "publish" when a.Slot==0 && a.Key!=null:
                origin.Publish(a.Key);break;
            case "withdraw" when a.Slot==0 && a.Key is null:
                origin.Withdraw();break;
            case "compare" when a.Key!=null && a.Slot!=origin.Number:
                origin.Compare(panes.Single(p=>p.Number==a.Slot),a.Key);break;
            default:throw new PolicyException("COMMAND_NOT_ALLOWED");
        }
    }
    sealed record WorkspaceActionRequest(string Action,int Slot=0,string? Key=null);
    void OpenConfigurationFolder(object sender,RoutedEventArgs e){
        try{Directory.CreateDirectory(dataDirectory);System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo{FileName=dataDirectory,UseShellExecute=true});}
        catch{MessageBox.Show(this,"無法開啟設定資料夾。","ODMS");}
    }
    bool ConfigurationAvailable(){
        if(closing||importing||checkingDrafts||panes.Any(p=>p.Busy)){MessageBox.Show(this,"請先完成或取消目前作業。","ODMS");return false;}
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
            importing=true;
            // Add() validates the combined policy and atomically adds new IDs only.
            // Never end a valid session just to refresh the profile picker.
            new ApprovedProfileImport(dataDirectory).Add(incoming);
            foreach(var pane in panes) pane.Post(new{profilesChanged=true});
            MessageBox.Show(this,"已新增核准 Profile；原有設定已保留（如有舊檔，已建立備份）。已通知工作區更新清單。","ODMS");
        }catch(Exception ex){MessageBox.Show(this,"匯入未完成："+ConfigurationError(ex),"ODMS",MessageBoxButton.OK,MessageBoxImage.Warning);}
        finally{importing=false;}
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
        if(!closing&&Current.Ready){Current.Identity(true);return;}
        MessageBox.Show(this,$"ODMS v{BuildIdentity.Version} · {BuildIdentity.Revision} · 唯讀 / Direct Execution 禁用","ODMS");
    }
    async void OnClosing(object? sender,CancelEventArgs e){
        if(allowClose)return;
        e.Cancel=true;
        if(checkingDrafts||closing||importing)return;
        checkingDrafts=true;
        try{
            var dirty=await Task.WhenAll(panes.Select(p=>p.Dirty()));
            if(dirty.Any(v=>v)&&MessageBox.Show(this,"工作區可能有尚未儲存的資料、範本或 SQL。關閉所有工作區後將會遺失。繼續？","ODMS",MessageBoxButton.YesNo,MessageBoxImage.Warning,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
            closing=true;
            foreach(var pane in panes)pane.Stop();
            HostStatus.Text="正在取消唯讀請求並安全關閉…";
            while(panes.Any(p=>p.Busy))await Task.Delay(50);
            WindowPreferences.Save(this,dataDirectory);
            foreach(var pane in panes)pane.Shutdown();
            allowClose=true;
            _=Dispatcher.BeginInvoke(new Action(Close));
        }finally{checkingDrafts=false;}
    }
}
