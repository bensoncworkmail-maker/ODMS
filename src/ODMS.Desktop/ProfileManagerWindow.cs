using System.IO;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Windows;
using System.Windows.Controls;
using Microsoft.Win32;

namespace ODMS.Desktop;
// Drafts are a separate local document. Never modify profiles.json or any policy file.
internal sealed class ProfileManagerWindow : Window {
    readonly string directory;
    readonly List<Profile> drafts=[];
    readonly ListBox list=new(){MinWidth=205};
    readonly Dictionary<string,TextBox> fields=new(StringComparer.Ordinal);
    readonly TextBlock status=new(){TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,6,0,4)};
    readonly Button save=new(){Content="儲存草稿",Padding=new Thickness(12,6,12,6),Margin=new Thickness(0,0,6,0)};
    bool changing,dirty,creating;
    int current=-1;
    static readonly (string Key,string Label)[] FieldDefinitions=[
        ("id","Profile ID"),("label","顯示名稱"),("environment","環境（DEV / UAT）"),("host","Host / IP"),("port","Port"),
        ("connectNameType","連線名稱類型（SERVICE_NAME / SID）"),("service","Service / SID"),("user","Oracle 帳戶"),
        ("transport","傳輸（TCPS / TCP_NNE）"),("serverCertificateDn","TCPS Server Certificate DN"),
        ("expectedDbUniqueName","Expected DB_UNIQUE_NAME"),("expectedContainer","Expected CON_NAME"),("expectedService","Expected SERVICE_NAME"),
        ("metadataScope","Metadata Scope（ExplicitAllowlist / AllAccessible）"),("owners","Owners（JSON 字串陣列）"),
        ("passwordEnv","PasswordEnv（舊 Connector 相容，不是密碼）"),("proceduresView","Procedures View"),("argumentsView","Arguments View"),("views","已批准 Read Views（JSON 陣列）")];
    static readonly JsonSerializerOptions OutputJson=new(ReadOnlyOperations.StrictJson){WriteIndented=true};
    public ProfileManagerWindow(string directory,Window owner,bool create=false){
        this.directory=directory;Owner=owner;Title="ODMS · Connection Profile Manager";Width=Math.Min(920,SystemParameters.WorkArea.Width);Height=Math.Min(758,SystemParameters.WorkArea.Height);MinWidth=690;MinHeight=460;WindowStartupLocation=WindowStartupLocation.CenterOwner;
        var root=new DockPanel{Margin=new Thickness(16)};Content=root;
        var top=new StackPanel{Margin=new Thickness(0,0,0,10)};DockPanel.SetDock(top,Dock.Top);root.Children.Add(top);
        top.Children.Add(new TextBlock{Text="Connection Profile Manager",FontSize=23,FontWeight=FontWeights.SemiBold});
        top.Children.Add(new TextBlock{Text="管理本機停用草稿。正式 Profile 與 DBA 政策不會被覆蓋；驗證不等於授權或 Oracle 認證。",TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,4,0,6)});
        var commands=new WrapPanel();top.Children.Add(commands);
        AddButton(commands,"新增",NewDraft);AddButton(commands,"複製",Duplicate);AddButton(commands,"移除草稿",Remove);AddButton(commands,"匯入 JSON",Import);AddButton(commands,"複製正式 Profile",CopyApproved);AddButton(commands,"匯出草稿 JSON",Export);
        var footer=new StackPanel();DockPanel.SetDock(footer,Dock.Bottom);root.Children.Add(footer);footer.Children.Add(status);
        var actions=new WrapPanel{HorizontalAlignment=HorizontalAlignment.Right};footer.Children.Add(actions);save.Click+=(_,_)=>SaveDraft();actions.Children.Add(save);AddButton(actions,"驗證此草稿",ValidateDraft);AddButton(actions,"申請核准 · 匯出此草稿",RequestApproval);AddButton(actions,"關閉",Close);
        var grid=new Grid();grid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(215)});grid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(12)});grid.ColumnDefinitions.Add(new ColumnDefinition());root.Children.Add(grid);
        grid.Children.Add(list);System.Windows.Automation.AutomationProperties.SetName(list,"連線草稿清單");
        var form=new StackPanel{Margin=new Thickness(0,0,8,0)};var scroll=new ScrollViewer{Content=form,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};Grid.SetColumn(scroll,2);grid.Children.Add(scroll);
        var advanced=new StackPanel{Margin=new Thickness(6,8,8,0)};
        var expand=new Expander{Header="進階設定 · 請核對資料庫身分、傳輸、許可範圍與 View",Content=advanced};
        string[] basic=["label","environment","host","port","connectNameType","service","user","owners"];
        form.Children.Add(new TextBlock{Text="連線資料",FontSize=17,FontWeight=FontWeights.SemiBold});
        foreach(var (key,label) in FieldDefinitions.OrderBy(pair=>!basic.Contains(pair.Key))){
            var field=new TextBox{MinHeight=28,Padding=new Thickness(5),Margin=new Thickness(0,0,0,7),MaxLength=key=="views"?65536:4096};
            var container=basic.Contains(key)?form:advanced;
            var title=key=="owners"?"Schema（多個以逗號分隔）":label;
            if(key=="views"){field.AcceptsReturn=true;field.TextWrapping=TextWrapping.Wrap;field.MinHeight=76;}
            string[] choices=key switch{
                "environment"=>["DEV","UAT"],"connectNameType"=>["SERVICE_NAME","SID"],
                "transport"=>["TCPS","TCP_NNE"],"metadataScope"=>["ExplicitAllowlist","AllAccessible"],_=>[]
            };
            Control editor=field;
            if(choices.Length>0){
                var pick=new ComboBox{ItemsSource=choices,MinHeight=30,Margin=new Thickness(0,0,0,7)};
                field.TextChanged+=(_,_)=>pick.SelectedItem=field.Text;
                pick.SelectionChanged+=(_,_)=>{
                    if(!changing&&pick.SelectedItem is string chosen){
                        field.Text=chosen;
                        if(key=="environment"&&chosen=="UAT"){
                            fields["transport"].Text="TCPS";fields["metadataScope"].Text="ExplicitAllowlist";
                            expand.IsExpanded=true;
                        }
                    }
                };
                pick.SetBinding(IsEnabledProperty,new System.Windows.Data.Binding("IsEnabled"){Source=field});
                editor=pick;
            }
            System.Windows.Automation.AutomationProperties.SetName(editor,title);
            container.Children.Add(new Label{Content=title,Target=editor,Padding=new Thickness(0,1,0,3)});
            container.Children.Add(editor);fields.Add(key,field);
            field.TextChanged+=(_,_)=>{if(!changing){dirty=true;status.Text="尚未儲存表單變更。";}};
        }
        form.Children.Add(expand);
        form.Children.Add(new TextBlock{Text="儲存後仍為停用草稿。申請時請將檔案交管理員核准，再從連線管理匯入核准檔案。",TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,10,0,8)});
        fields["service"].LostKeyboardFocus+=(_,_)=>{
            if(string.IsNullOrWhiteSpace(fields["expectedService"].Text)&&fields["connectNameType"].Text=="SERVICE_NAME")
                fields["expectedService"].Text=fields["service"].Text.Trim();
        };
        list.SelectionChanged+=(_,_)=>{if(changing)return;var target=list.SelectedIndex;if(!CanDiscard()){changing=true;list.SelectedIndex=current;changing=false;return;}Select(target);};
        Closing+=(_,e)=>{if(!CanDiscard())e.Cancel=true;};
        try{var path=Path.Combine(directory,"profile-drafts.json");if(File.Exists(path)){var items=DesktopReadService.ReadProfileFile(path);if(items.Any(p=>p.Enabled))throw new PolicyException("DRAFT_MUST_BE_DISABLED");drafts.AddRange(items);}}
        catch(Exception ex){status.Text="草稿無法載入；為防止覆蓋，請先修復或備份原檔。";save.IsEnabled=false;commands.IsEnabled=false;form.IsEnabled=false;_ = ex;}
        Reload(drafts.Count>0?0:-1);
        if(create&&save.IsEnabled)NewDraft();
    }
    static void AddButton(Panel panel,string label,Action action){var b=new Button{Content=label,Padding=new Thickness(10,5,10,5),Margin=new Thickness(0,0,6,4)};b.Click+=(_,_)=>action();panel.Children.Add(b);}
    bool CanDiscard()=>!dirty||MessageBox.Show(this,"放棄尚未儲存的表單變更？","ODMS",MessageBoxButton.YesNo,MessageBoxImage.Question)==MessageBoxResult.Yes;
    static JsonObject Node(Profile p)=>JsonSerializer.SerializeToNode(p,ReadOnlyOperations.StrictJson)!.AsObject();
    static Profile FromNode(JsonObject n,bool enabled){n["enabled"]=enabled;return n.Deserialize<Profile>(ReadOnlyOperations.StrictJson)??throw new PolicyException("INVALID_PROFILE");}
    static Profile Disabled(Profile p)=>FromNode(Node(p),false);
    void Select(int index,Profile? fresh=null){
        changing=true;
        current=index;
        creating=fresh!=null;
        var item=index>=0?drafts[index]:fresh;
        var n=item!=null?Node(item):new JsonObject();
        foreach(var (k,field) in fields){
            var v=n[k];
            field.IsEnabled=item!=null;
            field.Text=k=="owners"&&item!=null?string.Join(", ",item.Owners??[]):
                v is JsonValue j&&j.TryGetValue<string>(out var value)?value??"":v?.ToJsonString(OutputJson)??"";
        }
        changing=false;
        dirty=false;
    }
    void Reload(int index){changing=true;list.Items.Clear();foreach(var p in drafts)list.Items.Add(p.Id+" · "+p.Label);list.SelectedIndex=index;changing=false;Select(index);}
    string FreshId(string stem){stem=stem.Length>22?stem[..22]:stem;for(int i=1;i<=99;i++){var s=stem+"_"+i;if(drafts.All(p=>p.Id!=s))return s;}throw new PolicyException("DRAFT_ID_EXHAUSTED");}
    void NewDraft(){
        if(!CanDiscard())return;
        Try(()=>{
            if(drafts.Count>=20)throw new PolicyException("PROFILE_LIST_INVALID");
            var id=FreshId("DEV_DRAFT");
            var p=new Profile{Id=id,Label="New connection",Environment="DEV",Transport="TCP_NNE",
                Port=1521,PasswordEnv="ODMS_"+id+"_PASSWORD",Owners=[]};
            changing=true;
            list.SelectedIndex=-1;
            Select(-1,p);
            status.Text="新增連線 · 尚未儲存。填妥基本資料後請展開進階設定核對資料庫身分。";
        });
    }
    void Duplicate(){if(current<0||!CanDiscard())return;Try(()=>{var n=Node(drafts[current]);var id=FreshId(drafts[current].Id);n["id"]=id;n["passwordEnv"]="ODMS_"+id[..Math.Min(id.Length,25)]+"_PASSWORD";Add(FromNode(n,false));});}
    void Add(Profile p){var all=drafts.Append(Disabled(p)).ToArray();Persist(all);drafts.Add(all[^1]);Reload(drafts.Count-1);status.Text="已新增停用草稿。";}
    void Remove(){if(current<0||!CanDiscard()||MessageBox.Show(this,"移除所選草稿？不影響正式連線。","ODMS",MessageBoxButton.YesNo)!=MessageBoxResult.Yes)return;Try(()=>{var all=drafts.Where((_,i)=>i!=current).ToArray();Persist(all);drafts.Clear();drafts.AddRange(all);Reload(Math.Min(current,drafts.Count-1));status.Text="已移除草稿。";});}
    Profile ReadForm(bool enabled){if(current<0&&!creating)throw new PolicyException("SELECT_DRAFT_FIRST");var n=new JsonObject();foreach(var (key,f) in fields){if(key=="port"){if(!int.TryParse(f.Text,out int port))throw new PolicyException("INVALID_PORT");n[key]=port;}else if(key=="owners"&&!f.Text.TrimStart().StartsWith('['))
            n[key]=JsonSerializer.SerializeToNode(f.Text.Split(',',StringSplitOptions.TrimEntries|StringSplitOptions.RemoveEmptyEntries));
        else if(key is "owners" or "views")n[key]=JsonNode.Parse(f.Text);else n[key]=f.Text.Trim();}return FromNode(n,enabled);}
    void StoreCurrent(Profile draft){
        var all=creating?drafts.Append(draft).ToArray():drafts.ToArray();
        int target=creating?all.Length-1:current;
        all[target]=draft;
        Persist(all);
        drafts.Clear();drafts.AddRange(all);
        Reload(target);
    }
    void SaveDraft(){
        if(current<0&&!creating)return;
        Try(()=>{
            StoreCurrent(ReadForm(false));
            status.Text="已儲存停用草稿；請執行驗證並交管理員核准。";
        });
    }
    void ValidateDraft()=>Try(()=>{var candidate=ReadForm(true);Policy.Validate([candidate]);status.Text="基本欄位規則通過。尚未驗證政策組合、DBA 核准、Oracle 認證、加密或實際權限。";});
    void RequestApproval(){
        if(!save.IsEnabled||current<0&&!creating)return;
        Try(()=>{
            var candidate=ReadForm(true);
            Policy.Validate([candidate]);
            var draft=Disabled(candidate);
            var dialog=new SaveFileDialog{FileName=draft.Id+".draft.json",Filter="停用草稿 (*.draft.json)|*.draft.json",DefaultExt=".draft.json",OverwritePrompt=true};
            if(dialog.ShowDialog(this)!=true)return;
            if(!dialog.FileName.EndsWith(".draft.json",StringComparison.OrdinalIgnoreCase))throw new PolicyException("DRAFT_EXTENSION_REQUIRED");
            StoreCurrent(draft);
            Write(dialog.FileName,[draft]);
            status.Text="已儲存並匯出停用草稿。請手動交管理員審核，核准前無法連線。";
        });
    }
    void Import(){if(!CanDiscard())return;var d=new OpenFileDialog{Filter="JSON (*.json)|*.json",Multiselect=false,CheckFileExists=true};if(d.ShowDialog(this)==true)Try(()=>Merge(DesktopReadService.ReadProfileFile(d.FileName)));}
    void CopyApproved(){if(!CanDiscard())return;Try(()=>Merge(DesktopReadService.ReadProfileFile(Path.Combine(directory,"profiles.json"))));}
    void Merge(Profile[] source){var all=drafts.ToList();foreach(var p in source){if(all.Any(x=>x.Id==p.Id))continue;all.Add(Disabled(p));}Persist(all.ToArray());drafts.Clear();drafts.AddRange(all);Reload(drafts.Count>0?0:-1);status.Text="已複製為停用草稿；相同 ID 已略過，未改動正式設定。";}
    void Export(){if(!CanDiscard())return;var d=new SaveFileDialog{FileName="ODMS_Profile_Drafts.draft.json",Filter="Profile draft (*.draft.json)|*.draft.json",OverwritePrompt=true,AddExtension=true,DefaultExt=".draft.json"};if(d.ShowDialog(this)!=true)return;Try(()=>{if(!d.FileName.EndsWith(".draft.json",StringComparison.OrdinalIgnoreCase))throw new PolicyException("DRAFT_EXTENSION_REQUIRED");Write(d.FileName,drafts.ToArray());status.Text="已匯出停用草稿（含連線設定，請妥善保管）。";});}
    void Persist(Profile[] all){if(all.Any(p=>p.Enabled))throw new PolicyException("DRAFT_MUST_BE_DISABLED");Policy.Validate(all);Write(Path.Combine(directory,"profile-drafts.json"),all);}
    static void Write(string path,Profile[] all){var json=JsonSerializer.Serialize(all,OutputJson);if(Encoding.UTF8.GetByteCount(json)>1024*1024)throw new PolicyException("PROFILE_FILE_TOO_LARGE");var tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";try{File.WriteAllText(tmp,json,new UTF8Encoding(false));File.Move(tmp,path,true);}finally{if(File.Exists(tmp))File.Delete(tmp);}}
    void Try(Action action){try{if(save.IsEnabled)action();}catch(Exception ex){status.Text="操作未完成："+(ex is PolicyException p?p.Code:ex is JsonException?"INVALID_JSON":ex is IOException or UnauthorizedAccessException?"FILE_UNAVAILABLE":"DRAFT_OPERATION_FAILED");}}
}
