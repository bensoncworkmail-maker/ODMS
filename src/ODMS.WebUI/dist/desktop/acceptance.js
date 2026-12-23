const phase2g=[
  [
    "原生基準管理",
    "同時載入同一次驗收的 acceptance.json 與原生 PNG，選取畫面。"
  ],
  [
    "八個原生畫面清單",
    "逐一選取八個畫面，核對 ENV DIFF 及 MISSING。"
  ],
  [
    "多組已核准環境",
    "切換不同執行環境，確認核准副本只對應原來環境。"
  ],
  [
    "基準與實際並排",
    "選取左右參照與候選，核對工具列、內容與頁尾。"
  ],
  [
    "拖曳視覺比較",
    "拖動圖片下方滑桿，向左顯示更多本機畫面。"
  ],
  [
    "差異區域與比例",
    "查看紅色像素及比例，對照環境差異說明。"
  ],
  [
    "環境差異說明",
    "核對 WebView2、視窗大小及 DPI。環境不同時保留候選。"
  ],
  [
    "人工核准與拒絕",
    "核對完整驗收、版本、原始檔案與環境，填寫審查意見後核准或拒絕。"
  ],
  [
    "基準歷史與回復",
    "為同一畫面建立兩筆核准紀錄，從歷史回復上一版。"
  ],
  [
    "防止未核准替換",
    "以不同版本或重試證據嘗試核准，確認正式基準不變。"
  ],
  [
    "手動驗收清單",
    "切換人工走查項目的狀態並記錄原因。"
  ],
  [
    "自動與手動證據",
    "切換自動與人工分頁，確認手動標記不影響自動結果。"
  ],
  [
    "CI 與本機差異",
    "分別匯入 CI 及本機紀錄，核對各測試結果。"
  ],
  [
    "Clipboard 安全略過",
    "檢查 Clipboard 略過原因，保留既有剪貼簿內容。"
  ],
  [
    "Oracle 驗收紀錄",
    "核對 Oracle 狀態，於人工走查記錄待驗證條件。"
  ],
  [
    "DPI 驗收紀錄",
    "檢查實機 DPI 狀態，前往 2G.98 模擬切換螢幕。"
  ],
  [
    "驗收匯入與匯出",
    "在人工走查附加已審查截圖，匯出 JSON 再匯入。"
  ],
  [
    "Commit 一致性",
    "匯入不同提交的驗收紀錄，確認不可混用。"
  ],
  [
    "未完成與下一步",
    "逐項檢視未執行及欠缺基準的項目。"
  ],
  [
    "發佈條件摘要",
    "確認 Stable 保持 BLOCKED，人工紀錄不會解除限制。"
  ],
  [
    "連線狀態整合",
    "連線後查看頂部 Profile、時限及工作階段紀錄。"
  ],
  [
    "Profile、Schema 與環境",
    "查看時限提示、連線資訊、Schema 與 DEV 或 UAT。"
  ],
  [
    "Session 剩餘時間",
    "觀察唯讀請求後閒置計時與絕對時限。"
  ],
  [
    "逾時前提示",
    "等待倒數結束，觀察工作區如何保留草稿。"
  ],
  [
    "重新認證",
    "在原生視窗重新認證，核對新環境。"
  ],
  [
    "已核准 Profile 切換",
    "切換至另一已批准的 Profile 並重新認證，核對舊輸出失效。"
  ],
  [
    "連線診斷紀錄",
    "在合成測試或授權環境開啟工作階段紀錄。"
  ],
  [
    "失敗原因分類",
    "比對連線診斷階段與失敗分類。"
  ],
  [
    "Metadata 與映射失效",
    "重新認證後檢查舊映射，手動重新載入 Metadata。"
  ],
  [
    "中斷後保留草稿",
    "中斷後切到 SQL 編輯器，核對未儲存內容仍在。"
  ],
  [
    "最近物件與收藏",
    "選擇物件後按收藏，切換最近及收藏清單。"
  ],
  [
    "定位目前物件",
    "開啟目前物件的更多選單，按定位目前物件。"
  ],
  [
    "物件分頁管理",
    "開啟多個物件，切換並關閉分頁。"
  ],
  [
    "批量物件操作",
    "勾選兩個物件，合併匯出 DDL。"
  ],
  [
    "欄位搜尋與篩選",
    "使用欄位篩選文字，檢視名稱或型別。"
  ],
  [
    "複製欄位與定義",
    "分別複製名稱和定義，確認本頁剪貼簿內容。"
  ],
  [
    "複製 Owner 與物件名稱",
    "比較 Owner、名稱與完整名稱三種格式。"
  ],
  [
    "送往 SQL 編輯器",
    "從欄位操作建立 SELECT，再送往編輯器。"
  ],
  [
    "送往 SQL Generator",
    "按 SQL Generator，核對目標及欄位。"
  ],
  [
    "Procedure／Function 映射",
    "開啟程序或函數，按批次映射並自動配對。"
  ],
  [
    "DDL 預覽與匯出",
    "檢視 DDL 後使用既有授權複製及匯出。"
  ],
  [
    "Dependencies 導覽",
    "點擊相依物件，使用上方分頁返回。"
  ],
  [
    "Relationships 導覽",
    "沿著關聯欄位前往另一張表。"
  ],
  [
    "比較與快照整合",
    "建立快照後按比較，編輯右側以觀察差異。"
  ],
  [
    "AI Context 整合",
    "按 AI Context，確認只有物件定義。"
  ],
  [
    "多分頁與重新命名",
    "新增分頁，重新命名後關閉。"
  ],
  [
    "未儲存標示",
    "輸入 SQL 觀察圓點，再儲存草稿。"
  ],
  [
    "Oracle SQL 語法高亮",
    "切換 Check.sql，核對關鍵字、字串及數字顏色。"
  ],
  [
    "行號與選取",
    "按左側行號選取整行。"
  ],
  [
    "尋找與取代",
    "輸入關鍵字並按下一筆，再逐筆或全部取代。"
  ],
  [
    "跳至指定行",
    "輸入有效行號，測試超出範圍的提示。"
  ],
  [
    "自動換行",
    "加入長行並開關換行，觀察行號。"
  ],
  [
    "格式化 SQL",
    "輸入 select 'from' from dual; 並格式化，確認字串不變。"
  ],
  [
    "獨立復原與重做",
    "修改兩個分頁，再分別復原與重做。"
  ],
  [
    "單行及區塊註解",
    "選取 SQL 後按 -- 或 /* */，再次按下取消註解。"
  ],
  [
    "縮排與反縮排",
    "選取多行後按 Tab 或 Shift+Tab。"
  ],
  [
    "插入物件參照",
    "從右側選物件，按完整名稱或欄位插入。"
  ],
  [
    "插入範本",
    "在游標位置插入範本。"
  ],
  [
    "原稿與目前差異",
    "暫存草稿，修改後按比較原稿。"
  ],
  [
    "儲存與匯出",
    "儲存本頁草稿，再匯出 SQL。"
  ],
  [
    "左右並排比較",
    "選擇兩份同類型快照，開啟並排比較。"
  ],
  [
    "差異行對齊",
    "比較兩份含插入行的檔案，核對相同行對齊。"
  ],
  [
    "新增、刪除與修改",
    "比較綠色新增、紅色刪除和黃色修改。"
  ],
  [
    "同步捲動",
    "捲動任一側，關閉同步再比較。"
  ],
  [
    "上一個與下一個差異",
    "使用上下箭頭逐一檢視差異。"
  ],
  [
    "忽略空白",
    "切換忽略空白，比較差異總數。"
  ],
  [
    "忽略大小寫",
    "切換忽略大小寫，檢查 CREATE 行。"
  ],
  [
    "DDL 結構摘要",
    "向下檢視結構摘要，核對欄位與型別。"
  ],
  [
    "快照名稱與時間",
    "由 Explorer 建立快照，在快照管理重新命名並查看時間。"
  ],
  [
    "匯出差異報告",
    "匯出差異 JSON，核對方向、原文與行號。"
  ],
  [
    "成功及失敗摘要",
    "匯入日誌後核對正常、失敗、未處理及空值。"
  ],
  [
    "Oracle 錯誤分類",
    "使用錯誤類別選單篩選，展開錯誤代碼。"
  ],
  [
    "ORA／PLS／SP2 辨識",
    "切換 ORA、PLS、SP2 類別，檢查原文。"
  ],
  [
    "定位原始資料列",
    "展開來源列號，核對來源識別、內容及錯誤。"
  ],
  [
    "批次 ID 追蹤",
    "核對 Batch ID，前往核對與日誌。"
  ],
  [
    "只顯示失敗",
    "取消再勾選僅失敗，確認未知列不會被重送。"
  ],
  [
    "複製錯誤詳情",
    "按複製詳情檢視完整錯誤。"
  ],
  [
    "匯出失敗資料",
    "選擇錯誤類別後匯出失敗資料。"
  ],
  [
    "建立待修正批次",
    "對已核對的失敗回滾日誌建立修正選取，確認原資料仍在。"
  ],
  [
    "Journal 與核對狀態",
    "由已識別的批次開啟核對與日誌，再核對交易標記。"
  ],
  [
    "Explorer → Editor",
    "在 Explorer 的欄位 SQL 預覽送至編輯器。"
  ],
  [
    "Explorer → Generator",
    "選擇測試資料表，按產生 SQL。"
  ],
  [
    "Explorer → 批次",
    "從程序或套件進入參數映射。"
  ],
  [
    "Explorer → Compare",
    "將目前 DDL 送往比較與快照。"
  ],
  [
    "Explorer → AI Context",
    "檢視 AI Context 的實際範圍與敏感資訊警示。"
  ],
  [
    "範本 → Editor／Generator／批次",
    "由 SQL、文字或映射範本進入適用工作區，核對預覽。"
  ],
  [
    "Generator → Editor",
    "通過驗證並產生 SQL，再按草稿。"
  ],
  [
    "批次 SQL → Editor",
    "將預覽送往編輯器，確認新增獨立分頁。"
  ],
  [
    "匯入日誌 → 結果 → 核對",
    "在結果分析匯入同批次日誌，再前往核對與日誌。"
  ],
  [
    "失敗列 → 修正草稿",
    "選擇失敗列，建立修正草稿並核對來源。"
  ],
  [
    "工作區狀態隔離",
    "在兩個工作區修改資料後檢視分頁及草稿。"
  ],
  [
    "Profile 切換失效",
    "切換 Profile，重新認證後檢查失效映射。"
  ],
  [
    "未儲存內容保護",
    "建立未儲存分頁並嘗試關閉，測試取消。"
  ],
  [
    "大量資料效能",
    "量測合成資料生成與篩選，另核對真實批次上限。"
  ],
  [
    "多分頁記憶體",
    "開啟多個分頁，檢查草稿字元數與系統記憶體，再關閉分頁。"
  ],
  [
    "長時間操作",
    "檢查長時間閒置、重新認證與工作區還原。"
  ],
  [
    "快捷鍵衝突",
    "測試編輯器與全域快捷鍵的作用範圍。"
  ],
  [
    "Windows DPI 與多螢幕",
    "在 Windows 切換螢幕與 DPI，檢查尺寸、重啟及縮放。"
  ],
  [
    "完整回歸與 CI",
    "匯入相同版本的本機及 CI 報告，核對未完成項目。"
  ],
  [
    "安全負面測試與歷史",
    "覆核拒絕執行、未核准環境、錯誤版本與 UNKNOWN 交易測試，查看更新歷史。"
  ]
]
;
// Review copies only. No access to the release gate, native bridge or approved files.
const acceptanceDesk=(()=>{
 const {row,box,btn,check,gap,node}=workflow;
 const keys=['home','mapping','narrow','reopen','explorer','generator','paste','templates'];
 const labels=['工作首頁','參數映射','窄視窗','重新開啟','物件瀏覽器','SQL Generator','貼上映射','範本庫'];
 const statuses=['REVIEW','PASS','FAIL','SKIPPED','BLOCKED'];
 const runs=[],history=[],approved=new Map();
 let stage,screen,which=0,reference=0,shot=0,mode=0,view=0,manual={},photo='',generation=0,changed=false;
 const version=()=>$('aboutDialog').dataset.version;
 const build=()=>($('aboutDialog').dataset.sqlBuild||'').replace(/^Build /,'');
 const compatible=r=>r&&r.version===version()&&/^[a-f0-9]{12}$/.test(build())&&r.revision.slice(0,12)===build()&&!r.dirty&&r.mode!=='retry';
 const tag=s=>el('b',s,'wfTag'+(s==='PASS'?'':' wfWarn'));
 const section=(name,...body)=>box('wfCard',el('h3',name),...body);
 const save=(name,data)=>downloadText(name,JSON.stringify(data,null,2),'application/json');
 const input=(s,p)=>{const x=el('input');x.placeholder=p;x.value=s;x.maxLength=400;return x};
 function select(names,i,fn){
    const sel=el('select');names.forEach(x=>sel.add(new Option(x)));sel.selectedIndex=i;
    sel.onchange=()=>fn(sel.selectedIndex);return sel
 }
 function grid(head,rows){
    const t=el('table'),h=t.createTHead().insertRow(),b=t.createTBody();
    for(const s of head)h.append(el('th',s));
    for(const r of rows){const tr=b.insertRow();for(const item of r)tr.insertCell().append(StringOrNode(item))}
    return box('wfScroll',t)
 }
 function StringOrNode(v){return v instanceof Node?v:String(v)}
 function read(accept,multiple,fn){
    const f=el('input');f.type='file';f.accept=accept;f.multiple=multiple;
    f.onchange=async()=>{
        try{
            const files=[...f.files];
            if(files.length>9||files.reduce((n,x)=>n+x.size,0)>24000000)throw Error();
            await fn(files);changed=true;draw()
        }catch{alert('未載入。請檢查格式、版本、影像尺寸及總大小（最多 24 MB）。')}
    };f.click()
 }
 async function image(file){
    if(!file||file.size>3000000)throw Error();
    const bytes=new Uint8Array(await file.arrayBuffer()),data=new DataView(bytes.buffer);
    if(data.getUint32(0)!==0x89504e47||data.getUint32(4)!==0x0d0a1a0a||data.getUint32(16)>4096||data.getUint32(20)>4096)throw Error();
    const img=new Image();img.src=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(file)});
    await img.decode();return img
 }
 async function load(files){
    const json=files.filter(f=>f.name.endsWith('.json'));
    if(json.length!==1||json[0].size>4000000||runs.length>=8)throw Error();
    const data=JSON.parse(await json[0].text());
    const {version,revision,mode,dirty,checks,native,utc}=data;
    if(typeof version!=='string'||!/^[a-f0-9]{40}$/.test(revision)||!['local','retry','ci'].includes(mode)||typeof dirty!=='boolean'||
        !Array.isArray(checks)||!checks.length||checks.length>200||!checks.every(x=>typeof x.name==='string'&&typeof x.status==='string')||typeof utc!=='string')throw Error();
    const record={version,revision,mode,dirty,utc,checks,frames:{},clipboard:String(data.nativeDiagnostics?.clipboard||'NOT RUN')};
    for(const key of keys){
        const frame=native?.[key],env=frame?.environment;
        if(!Array.isArray(env)||env.length!==8||!env.slice(1).every(Number.isFinite)||typeof env[0]!=='string')continue;
        const f=files.find(x=>x.name===key+'.png'),img=f?await image(f):null;
        if(img&&(img.width!==env[3]||img.height!==env[4]))throw Error();
        record.frames[key]={env:JSON.stringify(env),label:env.slice(0,5).join(' / '),img,status:String(frame.decision||'REVIEW')}
    }
    runs.push(record);which=runs.length-1
 }
 function visual(root,run){
    const key=keys[shot],candidate=run?.frames[key],base=runs[reference]?.frames[key];
    const actual=candidate?.img,ref=base?.img,match=candidate&&base&&candidate.env===base.env;
    const rail=section('原生畫面 · '+keys.filter(x=>run?.frames[x]?.img).length+' / 8',...keys.map((k,i)=>{
        const f=run?.frames[k],b=approved.get(k+f?.env);
        return btn(labels[i]+'　'+(!f?.img?'缺圖':b?.run===which?'已核准副本':f.status),()=>{shot=i;draw()},i===shot?'active':'')
    }));
    const pane=section(labels[shot],row('參照',selector(reference,i=>{reference=i;draw()}),gap(),...['並排檢視','拖曳比較','差異標示'].map((s,i)=>btn(s,()=>{mode=i;draw()},mode===i?'active':''))));
    pane.append(el('p','參照與候選依次為 Runtime / DPI / Zoom / 寬 / 高。'+(match?'環境相符':'環境不同或資料不足，禁止直接替換。')),
        el('small','參照　'+(base?.label||'—')),el('small','候選　'+(candidate?.label||'—')));
    if(actual&&ref){
        const a=ref.cloneNode(),b=actual.cloneNode(),frame=box(mode?'wfOverlay':'wfImages',a,b);
        pane.append(frame);
        if(mode===1){
            const range=el('input');range.type='range';range.setAttribute('aria-label','拖曳對照');
            range.oninput=()=>b.style.clipPath='inset(0 0 0 '+range.value+'%)';range.oninput();pane.append(range)
        }
        if(mode===2){
            const c=el('canvas'),w=c.width=actual.width,h=c.height=actual.height,k=c.getContext('2d',{willReadFrequently:true});
            const pixels=img=>{k.drawImage(img,0,0,w,h);return k.getImageData(0,0,w,h).data};
            const x=pixels(ref),y=pixels(actual),z=k.createImageData(w,h);let count=0;
            for(let i=0;i<x.length;i+=4)if(Math.max(Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2]))>38){
                z.data[i]=230;z.data[i+3]=175;count++
            }
            k.putImageData(z,0,0);frame.append(c);
            pane.append(el('p','差異 '+(100*count/(w*h)).toFixed(2)+'% · RGB 單通道差 > 38。'+(match?'':'縮放後僅供目視。')))
        }
    }else pane.append(el('p','請同時選取同一次驗收的 acceptance.json 和八張原生 PNG。缺圖時不作核准。'));
    function decide(ok){
        if(!actual||!compatible(run)||!keys.every(k=>run.frames[k]?.img)||!run.checks.some(c=>c.name==='WPF / WebView2'&&c.status==='PASS')||run.checks.some(c=>c.status==='FAIL'))return alert('BLOCKED · 請先核對完整版本、非重試結果及影像。');
        if(history.length>=200)return alert('本次審查紀錄已達 200 筆');
        const reason=prompt('僅供本機審查。請填寫影像與環境核對意見。')?.trim();
        if(!reason)return;
        const v={run:which,key,env:candidate.env,reason:reason.slice(0,400),ok,time:new Date().toISOString(),revision:run.revision};
        history.push(v);if(ok)approved.set(key+v.env,v);changed=true;draw()
    }
    pane.append(row(btn('拒絕',()=>decide(false)),btn('核准此環境副本',()=>decide(true),'go')));
    root.append(box('wfReview',rail,pane),section('基準歷史 · 只管理本次工作階段的審查副本',
        grid(['時間','畫面','環境','紀錄','操作'],history.map(v=>[v.time,v.key,v.env,v.reason,!v.ok?'已拒絕':btn(approved.get(v.key+v.env)===v?'目前版本':'回復此版本',()=>{
            if(!confirm('僅回復同環境已核准的副本？'))return;
            approved.set(v.key+v.env,v);reference=v.run;shot=keys.indexOf(v.key);changed=true;draw()
        })])),btn('匯出審查歷史',()=>save('baseline-review.json',{history,current:[...approved.values()]}))))
 }
 const selector=(index,fn)=>!runs.length?el('small','尚未載入紀錄'):select(runs.map((v,i)=>'#'+(i+1)+' '+v.mode+' · '+v.revision.slice(0,12)+' · '+v.utc),index,fn);
 async function importManual([f]){
    const v=JSON.parse(await f.text());
    if(v.format!=='ODMS-review-v1'||v.version!==version()||v.build!==build()||!v.manual||!Object.entries(v.manual).every(([k,x])=>
        /^\d{1,3}$/.test(k)&&phase2g[k]&&Number.isInteger(x.state)&&statuses[x.state]&&typeof x.note==='string'&&x.note.length<=400))throw Error();
    if(v.photo){
        if(typeof v.photo!=='string'||!/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(v.photo))throw Error();
        await image(new Blob([Uint8Array.from(atob(v.photo.split(',')[1]),c=>c.charCodeAt(0))]))
    }
    if(confirm('僅取代人工走查紀錄，匯入結果不改變自動驗收。')){manual=v.manual;photo=v.photo||''}
 }
 function manualPanel(){
    const root=section('Phase 2G · 人工走查',row(btn('匯入走查',()=>read('.json',false,importManual)),
        btn(photo?'移除截圖':'附加審閱過的 PNG',()=>{
            if(photo){photo='';draw()}else if(confirm('已確認不含個人、連線或敏感資料？'))read('.png',false,async ([f])=>photo=(await image(f)).src)
        }),btn('匯出走查',()=>save('ODMS-manual.json',{format:'ODMS-review-v1',version:version(),build:build(),manual,photo}),'go')));
    if(photo){const img=new Image();img.src=photo;img.alt='人工審閱附件';root.append(img)}
    root.append(grid(['編號','情境及操作','結果','紀錄'],phase2g.map(([name,hint],i)=>{
        const rec=manual[i]||{state:0,note:''},memo=input(rec.note,'觀察或原因');
        memo.oninput=()=>{rec.note=memo.value;manual[i]=rec;changed=true};
        return ['2G.'+(i+1),node('details','',el('summary',name),hint),select(statuses,rec.state,j=>{rec.state=j;manual[i]=rec;changed=true}),memo]
    })));return root
 }
 function evidence(root,run){
    root.append(row(...['自動驗收','人工走查','放行與下一步'].map((s,i)=>btn(s,()=>{view=i;draw()},view===i?'active':''))));
    if(view===1){root.append(manualPanel());return}
    if(!run){root.append(el('p','請載入 acceptance.json，或前往人工走查。'));return}
    const all=new Set(runs.flatMap(x=>x.checks.map(c=>c.name)));
    const advice=name=>/Clipboard/.test(name)?'保留已有剪貼簿，於獨立空白工作階段重試':/Oracle/.test(name)?'等待授權的隔離環境':/DPI/.test(name)?'跨螢幕實測後重開':/Stable/.test(name)?'待簽章、安裝及回復驗收':'檢視診斷並執行完整驗收';
    root.append(row(tag(compatible(run)?'版本相符':'BLOCKED · 版本不同、工作樹或重試'),tag('Stable · BLOCKED'),el('small',run.version+' · '+run.revision)),
        el('p','Windows Clipboard · '+(['CHANGED','OCCUPIED'].includes(run.clipboard)?'SKIPPED · ':'')+run.clipboard));
    if(view===2){
        root.append(grid(['待完成','狀態','下一步'],run.checks.filter(c=>c.status!=='PASS').map(c=>[c.name,c.status,advice(c.name)]).concat(keys.filter(k=>run.frames[k]?.status!=='MATCH').map(k=>[k,run.frames[k]?.status||'MISSING','於視覺基準核對環境及畫面']))));return
    }
    root.append(grid(['項目',...runs.map((r,i)=>'#'+(i+1)+' '+r.mode),'判定'],[...all].map(name=>{
        const values=runs.map(r=>r.checks.find(c=>c.name===name)?.status||'MISSING');
        return [name,...values.map(tag),runs.some(r=>r.revision!==run.revision)?'版本不同':new Set(values).size>1?'結果不同':'一致']
    })))
 }
 function lab(root){
    const output=el('pre','尚未量測'),id=++generation;
    root.append(section('本機量測 · 與 CI、Windows 實機分開記錄',row(btn('量測 50,000 列',()=>{
        const start=performance.now(),rows=Array.from({length:50000},(_,i)=>'ROW'+i);
        output.textContent=rows.filter(x=>x.endsWith('7')).length+' 筆符合，生成及篩選 '+(performance.now()-start).toFixed(2)+' ms'
    }),btn('分頁及草稿',()=>output.textContent=JSON.stringify(window.odmsDocumentStats(),null,2)),
    btn('視窗與縮放',()=>output.textContent=innerWidth+' × '+innerHeight+' · DPR '+devicePixelRatio+' · 螢幕 '+screenInfo()),
    btn('工作階段',()=>output.textContent='本頁運行 '+Math.floor(performance.now()/1000)+' 秒 · '+$('signal').title),
    btn('開啟走查',()=>{if(id===generation){view=1;document.dispatchEvent(new CustomEvent('odms-route',{detail:'evidence'}))}})),output,
    ...phase2g.slice(90).map(([title,hint],i)=>el('p','2G.'+(i+91)+'　'+title+'　·　'+hint))));
    function screenInfo(){return window.screen.width+' × '+window.screen.height}
 }
 function draw(){
    if(!stage?.isConnected)return;
    stage.replaceChildren();
    if(screen==='lab')return lab(stage);
    const run=runs[which];
    stage.append(row(btn('載入驗收紀錄與原生 PNG',()=>read('.json,.png',true,load),'go'),selector(which,i=>{which=i;draw()}),gap(),btn('清除匯入紀錄',()=>{
        if(confirm('清除本次匯入的驗收及視覺紀錄？')){runs.length=history.length=0;approved.clear();which=reference=0;draw()}
    })),el('small','匯入內容僅供對照，未驗證來源。最多八組，須自行確認檔案來自同一輪。正式基準與發佈狀態維持唯讀。'));
    if(screen==='visual')visual(stage,run);else evidence(stage,run)
 }
 return {mount(host,key){screen=key;stage=box('wfDesk');host.append(stage);draw()},get dirty(){return changed}}
})();

