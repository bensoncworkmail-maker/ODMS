const phase2j=[
  ["連線管理", "連線工作區", "點擊側欄連線管理，確認清單及工作區列同時顯示。"],
  ["連線管理", "無設定", "全新測試目錄應可建立草稿或選擇核准檔案。"],
  ["連線管理", "名稱搜尋", "以顯示名稱片段搜尋，忽略大小寫。"],
  ["連線管理", "ID 搜尋", "輸入 Profile ID 確認精確對應。"],
  ["連線管理", "Schema 搜尋", "輸入允許的 Schema，交叉檢查結果。"],
  ["連線管理", "環境篩選", "切換 DEV、UAT 及所有環境，核對筆數。"],
  ["連線管理", "搜尋無結果", "輸入不存在的名稱，清空後應恢復清單。"],
  ["連線管理", "狀態識別", "已驗證、未連線與其他工作區顯示不同操作。"],
  ["連線管理", "安全重新整理", "重新載入相同設定，原本已驗證連線仍有效。"],
  ["連線管理", "快速入口", "從未連線按鈕開啟選擇器，再進入連線管理。"],
  ["快速新增", "新增連線", "點擊新增連線直接進入新的停用草稿。"],
  ["快速新增", "精簡表單", "展開前只顯示名稱、環境、主機、連接埠、連線類型、服務、帳號及 Schema。"],
  ["快速新增", "DEV 預設", "核對新草稿的預設環境與傳輸，未自動啟用。"],
  ["快速新增", "類型選單", "在 SERVICE_NAME 與 SID 間切換並確認回填。"],
  ["快速新增", "主機與連接埠", "不合法的主機或非數字連接埠無法通過驗證。"],
  ["快速新增", "多 Schema", "填兩個以逗號分隔的名稱，儲存重開確認。"],
  ["快速新增", "進階項目", "展開核對傳輸、資料庫識別、讀取權限及 View。"],
  ["快速新增", "UAT 限制", "選擇 UAT 後採 TCPS 與明確允許清單，驗證拒絕不合法組合。"],
  ["快速新增", "保留既有值", "開啟已有草稿，不編輯直接檢查欄位及原有 JSON。"],
  ["快速新增", "表單離開", "修改未存內容後取消離開，應保留表單。"],
  ["設定與核准", "草稿儲存", "儲存後檢查檔案保持停用，核准清單無新增項。"],
  ["設定與核准", "草稿複製", "從核准設定複製，原已核准檔案保持不變。"],
  ["設定與核准", "申請核准", "驗證後匯出單一停用草稿，核對副檔名。"],
  ["設定與核准", "驗證界線", "欄位驗證成功不會自動通過身分或 Oracle 認證。"],
  ["設定與核准", "首次匯入", "匯入符合本機政策的核准檔，清單出現新增項目。"],
  ["設定與核准", "增量合併", "保留原資料，加入第二份不同 ID 的核准檔。"],
  ["設定與核准", "重複拒絕", "使用相同 ID 匯入，原始檔與已驗證連線不變。"],
  ["設定與核准", "無效檔案", "取消或選擇錯誤格式後確認沒有部分寫入。"],
  ["設定與核准", "備份復原", "在隔離目錄核對匯入前備份與原始內容一致。"],
  ["設定與核准", "跨區刷新", "成功匯入後切換其他工作區可見新設定，不會自動驗證。"],
  ["多工作區", "建立第二區", "保留原畫面開新工作區，切換列列出兩個工作區。"],
  ["多工作區", "第三工作區", "再新增一區，檢查標籤及選取狀態。"],
  ["多工作區", "上限管制", "達三區時無法再開第四個工作區。"],
  ["多工作區", "同設定切換", "已連線的設定由其他區按切換，回到現有工作區。"],
  ["多工作區", "預選設定", "從列表在新工作區開啟指定 ID，不會自動送驗。"],
  ["多工作區", "獨立驗證", "兩個已核准環境需各自在原生密碼框驗證。"],
  ["多工作區", "單區中斷", "中斷 A，B 的有效驗證及畫面不受影響。"],
  ["多工作區", "關閉保護", "關閉工作區時取消確認，分頁內容保留。"],
  ["多工作區", "釋放槽位", "確認關閉後再新增，不能恢復舊工作區的授權。"],
  ["多工作區", "計時隔離", "使用其中一區不會延長其他區的閒置期限。"],
  ["分頁與狀態", "編輯器文件", "在兩區建立不同 SQL 草稿，交替切換查驗內容。"],
  ["分頁與狀態", "產生器資料", "在兩區貼入不同資料，輸出及映射彼此獨立。"],
  ["分頁與狀態", "批次步驟", "改變 A 的步驟及選列，B 維持原狀。"],
  ["分頁與狀態", "物件分頁", "兩個工作區各開物件，返回時保留各自分頁。"],
  ["分頁與狀態", "查詢結果", "核准 View 的結果只能在原工作區使用。"],
  ["分頁與狀態", "範本工作階段", "檢查未匯出的臨時編輯不會被另一區當成資料庫內容。"],
  ["分頁與狀態", "切換不改目標", "從 A 切到 B 回到 A，資料庫請求仍對應 A。"],
  ["分頁與狀態", "取代警告", "原區有連線時取代會警告，選取消無變更。"],
  ["分頁與狀態", "儲存選擇", "啟用記住選擇後重開僅預選，不自動連線。"],
  ["分頁與狀態", "應用程式關閉", "背景區域有草稿時，關閉應用程式仍需確認。"],
  ["跨區比較", "來源分享", "選取授權的完整資料，確認來源及物件後分享。"],
  ["跨區比較", "欄位差異", "兩區同表欄位以欄名比對，核對增刪改。"],
  ["跨區比較", "索引差異", "同表完整索引清單確認欄位及順序。"],
  ["跨區比較", "限制條件", "比較同表限制條件清單，核對狀態。"],
  ["跨區比較", "DDL 比較", "只分享成功取得且未截斷的同類 DDL。"],
  ["跨區比較", "Package 原始碼", "比較相同完整 Package 區段，檢查差異行。"],
  ["跨區比較", "程序參數", "從程序參數加入比較，核對名稱、方向和資料型別。"],
  ["跨區比較", "不相容拒絕", "不同物件名稱、類型或區段無法跨區比較。"],
  ["跨區比較", "範圍不足", "匯入檔案、截斷頁面及過大的回應均無原生分享權限。"],
  ["跨區比較", "撤回清除", "撤回或中斷來源後，另一區的暫時比較應消失。"],
  ["精簡導覽", "主要入口", "核對側欄只有十一個主要功能及工具選單。"],
  ["精簡導覽", "工作首頁", "回首頁可繼續批次或瀏覽常用操作。"],
  ["精簡導覽", "資料庫功能", "連線管理、Explorer、比較與快照皆可達。"],
  ["精簡導覽", "SQL 工具", "編輯器、產生器與 AI Context 皆可開啟。"],
  ["精簡導覽", "資料維護", "批次、結果、核對與日誌維持可用。"],
  ["精簡導覽", "核准 View", "從核對與日誌或工具進入相同核准 View。"],
  ["精簡導覽", "資源管理", "從範本庫預覽並送往編輯器。"],
  ["精簡導覽", "診斷整合", "驗收中心、視覺基準與測試實驗室可相互切換。"],
  ["精簡導覽", "開發指南", "從工具開啟說明，使用物件樹捷徑。"],
  ["精簡導覽", "版本歷史", "從工具開啟版本，核對 RC28 與既有紀錄。"],
  ["偏好與工具", "啟動頁", "選擇啟動頁套用後重開，確認生效且未自動連線。"],
  ["偏好與工具", "顯示密度", "標準、緊湊、大字套用到目前工作區。"],
  ["偏好與工具", "批次布局", "切換自動、單欄、並排後核對批次畫面。"],
  ["偏好與工具", "導覽排序", "將項目上移與下移，確認順序在重開後保留。"],
  ["偏好與工具", "取消設定", "調整後直接關閉，不套用未確認的變更。"],
  ["偏好與工具", "還原預設", "還原只重設這組介面偏好，不碰資料庫設定。"],
  ["偏好與工具", "備份偏好", "匯出後僅有版本、順序、啟動、布局和密度。"],
  ["偏好與工具", "匯入偏好", "匯入後先預覽，按套用才變更設定。"],
  ["偏好與工具", "無效偏好", "錯誤版本、重複入口或非法值均不可套用。"],
  ["偏好與工具", "原生工具", "從 Windows 選單確認設定、說明及獨立工具。"],
  ["安全與隔離", "批准環境", "不允許 PROD 或未批准的設定。"],
  ["安全與隔離", "唯讀控制", "未提供任意執行、交易提交或寫入命令。"],
  ["安全與隔離", "密碼隔離", "密碼不傳給網頁、不出現在記錄或匯出檔。"],
  ["安全與隔離", "權限變動", "核准設定已變更時必須重新驗證。"],
  ["安全與隔離", "失效處理", "逾時或中斷清除身分、資料快照及 DDL 權限。"],
  ["安全與隔離", "失焦複製", "切換工作區時取消失焦中的 DDL 複製。"],
  ["安全與隔離", "分享確認", "取消分享確認或目標比對確認皆不傳資料。"],
  ["安全與隔離", "資料限制", "跨區比較不寫入本機比較紀錄，不開放直接匯出。"],
  ["安全與隔離", "演練隔離", "回到舊版示範情境，無法呼叫原生工作區管理。"],
  ["安全與隔離", "來源驗證", "非本機信任來源及非法命令無法取得工作區權限。"],
  ["回歸與驗收", "完整性", "比對追蹤檔案、建置產物及校驗檔。"],
  ["回歸與驗收", "原生編譯", "Windows 建置 Desktop 與 NativeAcceptance。"],
  ["回歸與驗收", "瀏覽器回歸", "使用合成資料跑所有現有工作區及 2G、2H、2I、2J。"],
  ["回歸與驗收", "既有版本", "檢查 Offline、Legacy Connector 與桌面版功能邊界。"],
  ["回歸與驗收", "窄畫面", "小視窗核對側欄、連線列及偏好設定可操作。"],
  ["回歸與驗收", "桌面縮放", "檢查 Windows 原生 WebView2、縮放與實體 DPI。"],
  ["回歸與驗收", "原生基準", "檢閱螢幕截圖及差異，未核准基準保留待審。"],
  ["回歸與驗收", "驗收啟動器", "驗證分支、版本及來源，拒絕過時或混合檔案。"],
  ["回歸與驗收", "CI 一致性", "核對 push 與 pull_request 報告對應版本與 commit。"],
  ["回歸與驗收", "合併檢查", "核對待人工檢查與正式發行限制，PR 維持 Draft。"]
]
;
'use strict';
// Trusted desktop only. Synthetic walk-throughs never receive this module.
window.installCenter28=function(api){
 const center=el('section',undefined,'connectionCenter'), list=el('div',undefined,'cmList');
 const btn=(label,fn,style='')=>{const b=el('button',label,style);b.type='button';b.onclick=fn;return b};
 const box=(cls,...children)=>{const d=el('div',undefined,cls);d.append(...children);return d};
 const route=k=>document.dispatchEvent(new CustomEvent('odms-route',{detail:k}));
 const row=(...children)=>box('cmRow',...children), fill=()=>box('spacer');
 const msg=el('p','','cmFeedback'),count=el('small'),sessions=row(),search=el('input'),filter=el('select');
 let slot=1,slots=[{slot:1}],working=false,stale=false,selected=true;
 const labels={BUSY:'請先完成或取消目前請求。',PROFILE_ALREADY_OPEN:'此連線已在另一個工作區開啟。',WORKSPACE_LIMIT:'已有三個工作區。請先關閉其中一個。',
    METADATA_EXPIRED:'快照已過期，請從 Explorer 重新加入。',METADATA_MISMATCH:'請選擇相同物件名稱、類型與區段的完整快照。',SESSION_EXPIRED_OR_DISCONNECTED:'請先重新連線。'};
 const live=()=>slots.find(x=>x.slot===slot);
 function explain(code){return labels[code]||'未完成操作，請確認工作區及授權狀態。'}
 async function run(action,key=null,target=0){
    if(working||api.busy()||nativePending.size){alert(explain('BUSY'));return false}
    working=true;
    try{
        const r=await sendNativeMessage('workspace',{action,slot:target,key});
        if(!r.ok)throw Error((await r.json()).error);
        return true
    }catch(e){alert(explain(e.message));return false}
    finally{working=false;draw();if(stale)queueMicrotask(refresh)}
 }
 function refresh(){
    if(!selected||working||api.busy()||nativePending.size){stale=true;return}
    stale=false;
    api.reload()
 }
 function startNew(key){
    if(slots.length>=3)return alert(labels.WORKSPACE_LIMIT);
    return run('new',key)
 }
 function use(p){
    const peer=slots.find(x=>x.profile===p.id);
    if(peer&&peer.slot!==slot)return run('select',null,peer.slot);
    if(api.current()&&api.current()!==p.id)return startNew(p.id);
    api.choose(p.id)
 }
 const create=btn('＋ 新增連線',()=>run('newDraft'),'go');
 const renew=btn('重新整理',refresh);
 const more=btn('新工作區',()=>startNew(null));
 search.type='search';search.placeholder='搜尋名稱、ID 或 Schema';search.setAttribute('aria-label','搜尋連線');
 filter.setAttribute('aria-label','連線環境');
 for(const [name,k] of [['所有環境',''],['DEV','DEV'],['UAT','UAT']])filter.add(new Option(name,k));
 search.oninput=filter.onchange=draw;
 msg.setAttribute('role','status');
 center.append(row(el('h2','連線管理'),fill(),btn('管理草稿',()=>run('draft')),btn('匯入已核准 Profile',()=>run('import')),create),
    el('p','每個工作區獨立驗證。開啟其他環境時，原有分頁、草稿和查詢結果會留在原工作區。','cmHint'),
    sessions,box('cmBox',row(search,filter,fill(),count,renew),msg,list),
    box('cmHelp',el('strong','如何新增連線？'),el('p','建立停用草稿 → 驗證設定 → 匯出交管理員核准 → 匯入核准檔案。密碼只在 Windows 原生視窗輸入。'),
        btn('查看連線說明',()=>route('dev')),btn('偏好設定',()=>route('settings'))));
 function draw(){
    if(!center.isConnected)return;
    const current=api.current();
    sessions.replaceChildren();
    for(const w of slots){
        const b=btn(w.slot+'　'+(w.profile?w.environment+' · '+w.profile:'未連線'),()=>run('select',null,w.slot),w.slot===slot?'cmActive':'');
        b.setAttribute('aria-pressed',String(w.slot===slot));b.disabled=working||w.slot===slot;sessions.append(b)
    }
    sessions.append(fill(),el('small',slots.length+' / 3 個工作區'),more);
    more.disabled=slots.length>=3||api.busy();
    renew.disabled=create.disabled=api.busy();
    const all=api.profiles(),term=search.value.toUpperCase().trim();
    const rows=all.filter(p=>(!filter.value||p.environment===filter.value)&&[p.label,p.id,...(p.owners||[])].join(' ').toUpperCase().includes(term));
    count.textContent=rows.length+' / '+all.length+' 個核准 Profile';
    msg.textContent=api.busy()?'正在讀取…':api.problem()||'';
    list.replaceChildren();
    if(!rows.length&&!api.busy())list.append(el('p',all.length?'沒有符合的連線。':'尚無可用連線。可新增草稿或匯入已核准的設定。','cmHint'));
    for(const p of rows){
        const peer=slots.find(x=>x.slot!==slot&&x.profile===p.id),here=current===p.id;
        const state=here?'本區已連線':peer?'已在工作區 '+peer.slot:'未連線';
        const info=box('cmInfo',el('strong',p.label),el('small',p.id+'　·　'+p.transport+'　·　'+(p.owners?.join(', ')||'依政策取得 Schema')));
        const open=btn(here?'目前連線':peer?'切換工作區':current?'在新工作區開啟':'連線',()=>use(p),'go');
        const tools=row(open);
        if(here)tools.prepend(btn('中斷',api.disconnect));
        if(!here&&!peer&&!current)tools.append(btn('在新工作區開啟',()=>startNew(p.id)));
        if(!here&&!peer&&current)tools.append(btn('取代本區連線',()=>api.choose(p.id)));
        if(here||!current&&!peer)tools.prepend(btn('診斷',()=>api.choose(p.id,true)));
        for(const b of tools.children)b.disabled=api.busy()||(b.textContent==='在新工作區開啟'&&slots.length>=3);
        list.append(box('cmItem',el('b',p.environment,p.environment==='UAT'?'cmUat':'cmDev'),info,el('span',state,peer||here?'cmOnline':'cmHint'),tools))
    }
 }
 function notify(e){
    const m=e.data;
    if(m?.workspaceState&&Array.isArray(m.workspaceState)){
        slots=m.workspaceState;slot=m.slot;selected=m.selected;
        reviewWorkspace.revoke?.(slots);
        draw();
        if(selected&&stale&&!working)queueMicrotask(refresh)
    }
    if(m?.profilesChanged){stale=true;queueMicrotask(refresh)}
    if(m?.comparison28){
        const v=m.comparison28,peer=slots.find(x=>x.slot===v.slot);
        if(!selected||!v.lease||!v.peer||live()?.lease!==v.lease||peer?.lease!==v.peer||peer.shared!==v.title||peer.profile!==v.source||api.current()!==live().profile)return;
        reviewWorkspace.receive?.(v)
    }
    if(['settings','dev','about','lab','evidence','visual','connection'].includes(m?.openPage)){
        if(document.querySelector('dialog:modal'))return;
        if(m.chooseProfile)api.preselect(m.chooseProfile);
        route(m.openPage)
    }
 }
 nativeHost?.addEventListener('message',notify);
 return {
    mount(stage){stage.append(center);draw();refresh()},
    update(){draw();if(stale&&selected&&!working&&!api.busy())queueMicrotask(refresh)},
    run, peers:()=>slots.filter(s=>s.slot!==slot&&s.shared&&s.lease),current:live,
    openOther(){startNew(null)}
 }
};

// Session-only review notes. These never affect official acceptance readiness.
window.openChecks28=(()=>{
 const notes=phase2j.map(()=>({result:'REVIEW',note:''})),panel=el('dialog',undefined,'tools28 checks28');
 panel.id='checks28';document.body.append(panel);
 const btn=(t,fn)=>{const b=el('button',t);b.onclick=fn;return b};
 const row=(...c)=>{const r=el('div',undefined,'cmRow');r.append(...c);return r};
 function selector(label,values){
    const n=el('select');n.setAttribute('aria-label',label);
    values.forEach(t=>n.add(new Option(t,t)));n.onchange=render;return n
 }
 const groups=selector('類別',['全部類別',...new Set(phase2j.map(x=>x[0]))]);
 const results=['REVIEW','PASS','FAIL','BLOCKED','SKIPPED'],filter=selector('結果',['全部結果',...results]);
 const search=el('input'),count=el('small'),list=el('div',undefined,'reviewRows28');
 search.type='search';search.placeholder='編號或關鍵字';search.oninput=render;
 const missing=n=>results.indexOf(n.result)>1&&!n.note.trim();
 function update(){
    count.textContent=notes.filter(n=>n.result!=='REVIEW'&&!missing(n)).length+' / '+notes.length+' 已紀錄　·　'+notes.filter(missing).length+' 項待補原因'
 }
 function render(){
    list.replaceChildren();
    phase2j.forEach(([g,title,step],i)=>{
        const id='2J.'+(i+1),n=notes[i];
        const term=search.value.trim().toLowerCase();
        const match=/^(?:2j\.)?\d+$/.test(term)?Number(term.replace('2j.',''))===i+1:[id,g,title,step,n.note].join(' ').toLowerCase().includes(term);
        if(groups.selectedIndex&&g!==groups.value||filter.selectedIndex&&n.result!==filter.value||!match)return;
        const status=selector(id+' 結果',results),reason=el('input'),info=el('div',undefined,'cmInfo');
        info.append(el('b',id+'　'+title),el('small',g+' · '+step));status.value=n.result;
        reason.setAttribute('aria-label',id+' 紀錄');reason.placeholder='觀察或原因';reason.maxLength=500;reason.value=n.note;
        const change=()=>{n.note=reason.value;n.result=status.value;window.dirtyChecks28=true;reason.setAttribute('aria-invalid',String(missing(n)));update()};
        status.onchange=change;reason.oninput=change;reason.setAttribute('aria-invalid',String(missing(n)));
        list.append(row(info,status,reason))
    });
    if(!list.childNodes.length)list.append(el('p','沒有符合的項目。'));
    update()
 }
 function save(){
    if(notes.some(missing))return alert('FAIL、BLOCKED 或 SKIPPED 需填寫原因。');
    if(!confirm('請確認紀錄無敏感資料後匯出。'))return;
    downloadText('ODMS-RC28-2J.json',JSON.stringify({version:$('aboutDialog').dataset.version,manual:true,
      items:notes.map((v,i)=>({id:'2J.'+(i+1),...v}))},null,2),'application/json')
 }
 panel.append(row(el('h2','Phase 2J · 人工走查'),el('span',undefined,'spacer'),btn('關閉',()=>panel.close())),
     el('p','僅保留在本工作區，請於離開前匯出。不影響正式驗收。'),row(groups,filter,search,btn('匯出紀錄',save)),count,list);
 return ()=>{render();panel.showModal()}
})();
