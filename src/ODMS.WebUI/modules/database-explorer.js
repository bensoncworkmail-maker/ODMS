// Called after asynchronous metadata requests. No clipboard reads or host permission changes.
async function writeExplorerDDL(text,container){
    if(!text||!container.isConnected)return false;
    try{
        await navigator.clipboard.writeText(text);
        return true
    }catch{
        if(!container.isConnected||!document.hasFocus())return false
    }
    // WebView2 can reject an async write after user activation expires.
    // Focus a real selection inside the active dialog and supply plain text explicitly.
    const field=document.createElement('textarea'),prior=container.getRootNode().activeElement;
    field.readOnly=true;field.value=text;field.style.position='fixed';field.style.left='-9999px';
    let supplied=false;
    function provide(event){
        if(!event.clipboardData)return;
        event.clipboardData.setData('text/plain',text);
        event.preventDefault();supplied=true
    }
    try{
        container.append(field);field.focus();field.select();
        field.addEventListener('copy',provide);
        return document.execCommand('copy')&&supplied
    }catch{return false}
    finally{field.remove();prior?.focus()}
}
function createDatabaseExplorer(ctx){
const dialog=document.createElement('dialog');
dialog.id='databaseWorkspace';
dialog.setAttribute('aria-label','Database Explorer');
dialog.style.cssText='margin:0;padding:0;border:0;max-width:none;max-height:none;width:100vw;height:100dvh';
const host=document.createElement('div'),root=host.attachShadow({mode:'open'});
dialog.append(host);
document.body.append(dialog);
const $=id=>root.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icons={menu:'M3 4h18v16H3zM10 4v16M5 8h3m-3 4h3',db:'M3 6a9 4 0 1 0 18 0A9 4 0 1 0 3 6v12a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0',star:'M12 3l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',fold:'M5 9l7-6 7 6M5 15l7 6 7-6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',folder:'M3 6h7l2 2h9v12H3z',table:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',pin:'M8 3h8l-1 7 4 4H5l4-4zM12 14v7',copy:'M8 8h12v13H8zM15 5V3H4v13h1',loc:'M3 12h18M12 3v18M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
function highlight(s,q){
 if(!q)return esc(s);
 let a=s.toUpperCase(),b=q.toUpperCase(),p=0,i,h='';if(a.length!==s.length||b.length!==q.length)return esc(s);
 while((i=a.indexOf(b,p))>=0){h+=esc(s.slice(p,i))+'<mark>'+esc(s.slice(i,i+q.length))+'</mark>';p=i+q.length}
 return h+esc(s.slice(p))
}
function syntax(s,q){
 if(q&&s.toUpperCase().includes(q.toUpperCase()))return highlight(s,q);
 return s.split(/(--.*|'[^']*'|\b(?:CREATE|OR|REPLACE|PACKAGE|BODY|AS|IS|IN|BEGIN|END|SELECT|FROM|WHERE|AND|IF|THEN|NUMBER|VARCHAR2|RETURN|PROCEDURE|FUNCTION|EXCEPTION|WHEN|INTO|CONSTANT|VIEW|TABLE|DATE|TRIGGER|FOR|ON|PRIMARY|KEY|TYPE|NULL)\b|\b\d+\b)/gi).map((x,i)=>i%2?'<span class="'+(x.startsWith('--')?'com':x.startsWith("'")?'str':/^\d/.test(x)?'num':'kw')+'">'+esc(x)+'</span>':esc(x)).join('')
}
const types=['TABLE','VIEW','MATERIALIZED VIEW','PACKAGE','PACKAGE BODY','FUNCTION','PROCEDURE','TRIGGER','INDEX','SEQUENCE','SYNONYM','TYPE','TYPE BODY','JAVA SOURCE'];
// Display only. Keep shared Chinese labels for notices, actions and snapshots.
const detailTabs={columns:'Columns',constraints:'Constraints',indexes:'Indexes',triggers:'Triggers',
    properties:'Properties',dependencies:'Dependencies',dependents:'Dependents',partitions:'Partitions',
    subpartitions:'Subpartitions',relationships:'Relationships',ddl:'DDL'};
const labels={errors:'編譯錯誤',columns:'欄位',constraints:'約束',indexes:'索引',triggers:'觸發器',source:'原始碼',dependencies:'依賴',dependents:'被引用',properties:'屬性',attributes:'屬性欄位',partitions:'分割區',subpartitions:'子分割區',ddl:'DDL',relationships:'關聯'};
let current,tabs=[],closed=[],favorites=new Map(),only=false,job,search,schemas=[];
function button(text,fn,cls){
    const b=el('button',text,cls);
    b.type='button';b.onclick=fn;
    return b;
}
function note(text){if($('treeInfo'))$('treeInfo').textContent=text}
// Each indicator belongs to one request. A late reply cannot clear its successor.
function showProgress(area,message){
    if(!area)return ()=>{};
    const scanning=area==='results';
    const panel=$(area),status=$(scanning?'count':'viewStatus');
    panel.setAttribute('aria-busy','true');
    status.replaceChildren(el('span',message));
    status.hidden=false;
    status.classList.add('tree-loading');
    return ()=>{
        panel.removeAttribute('aria-busy');
        status.replaceChildren();
        status.classList.remove('tree-loading');
        if(!scanning)status.hidden=true;
    };
}
// Session-only tools. Always resolve metadata with the same owner and object revision.
let trail=[],cursor=-1,going=false,baseline=null,dragKey,overlay;
function clearTools(){
    cancelTask();
    overlay?.copyController?.abort();
    overlay?.remove();overlay=null;
}
function popup(title,...nodes){
    clearTools();overlay=el('div',undefined,'pop');
    overlay.setAttribute('role','dialog');
    const bar=el('div',undefined,'bar');bar.append(el('b',title,'grow'),button('關閉 ×',clearTools));
    overlay.append(bar,...nodes);$('shell').append(overlay);bar.lastChild.focus()
}
function historyMove(delta){
    const entry=trail[cursor+delta];if(!entry||job)return;
    if(current&&trail[cursor]?.key===current.key)Object.assign(trail[cursor],{
        top:$('page')?.scrollTop,left:$('page')?.scrollLeft,term:$('needle')?.value??current.term,filter:current.filter
    });
    cursor+=delta;going=true;
    openItem(entry,entry.section,entry.offset,entry.line,entry.term).then(()=>{
        if(current?.key!==entry.key||!$('page'))return;
        if($('sectionFilter')){$('sectionFilter').value=entry.filter||'';$('sectionFilter').oninput()}
        if(entry.top!=null){$('page').scrollTop=entry.top;$('page').scrollLeft=entry.left}
    }).finally(()=>going=false)
}
async function sectionData(t,key,offset=0){
    const data=await read('structure',{owner:t.owner,objectId:Number(t.row[3]),section:key,offset},'viewer','正在讀取 '+(labels[key]||key)+'…');
    if(!data||!dialog.open)return;
    if(data.section!==key||!data.sections.includes(key)||[0,1,3,4,6].some(i=>data.item[i]!==t.row[i]))return note('權限或物件已變更，請重新查詢');
    return data
}
async function generateFor(t,operation="INSERT"){
    clearTools();
    const d=await sectionData(t,'columns');if(!d)return;
    const rows=d.rows.filter(r=>r[9]!=='YES'&&r[10]!=='YES'&&r[11]!=='YES');
    if(d.hasMore||d.limitReached||!rows.length||rows.some(r=>r.length<14||!/^[A-Z][A-Z0-9_$#]{0,127}$/.test(r[0]))||!/^[A-Z][A-Z0-9_$#]{0,127}$/.test(t.name)||d.rows.some(r=>r[13]&&!rows.includes(r)))
        return popup('不能自動映射',el('p','欄位中繼資料不完整、超過 100 欄或含不可編輯主鍵。請改用手動 SQL Builder。'));
    exit();document.dispatchEvent(new CustomEvent('odms-generate',{detail:{scope:ctx.scope?.(),name:t.owner+'.'+t.name,rows,operation}}))
}
function ai(t,range){
    if(ctx.busy())return note('請等候查詢完成');
    exit();ctx.addAi(t.owner,[t.row],range);document.dispatchEvent(new CustomEvent('odms-route',{detail:'ai'}))
}
// Object selection is independent of the open document and keyboard focus.
const selectedObjects=new Map(), prefsKey='odms.explorer.v10';
const options={remember:true,byType:true,preview:true,persist:false,compact:false,info:true};
let remembered=new Map(),anchor,selectedOnly=false,sequence=0,task,queued;
try{
    const saved=JSON.parse(localStorage.getItem(prefsKey)||'null');
    if(saved?.persist===true){
        for(const k of Object.keys(options))if(typeof saved[k]==='boolean')options[k]=saved[k];
        for(const [k,v] of Object.entries(saved.tabs||{}))if((types.includes(k)||k==='*')&&Object.hasOwn(labels,v))remembered.set(k,v)
    }
}catch{}
function savePrefs(){
    try{
        if(options.persist)localStorage.setItem(prefsKey,JSON.stringify({...options,tabs:Object.fromEntries(remembered)}));
        else localStorage.removeItem(prefsKey)
    }catch{note('無法儲存偏好，本次連線仍可使用')}
}
function preferenceMenu(){
    const names=['保留詳細分頁','按物件類型記憶','重用預覽分頁','重新開啟後保留偏好及分頁記憶','緊湊密度','顯示物件快速資訊'];
    const boxes=Object.keys(options).map((k,i)=>checkLabel(names[i],options[k]));
    popup('Database Explorer · 偏好設定',...boxes,button('套用',()=>{
        Object.keys(options).forEach((k,i)=>options[k]=boxes[i].firstChild.checked);
        if(!options.preview)tabs.forEach(t=>t.preview=false);
        $('shell').classList.toggle('dense',options.compact);
        savePrefs();clearTools();syncSelection();select(current)
    },'primary'))
}
function checkLabel(text,value=false){
    const box=el('input'),label=el('label');box.type='checkbox';box.checked=value;label.append(box,' '+text);return label
}
const fullName=t=>t.owner+'.'+t.name;
const nodes=()=>Array.from($('tree').querySelectorAll('.node'));
const visibleNodes=()=>nodes().filter(b=>b.getClientRects().length);
function syncSelection(){
    for(const b of nodes()){
        const t=b.object,marked=selectedObjects.has(t.key);
        b.classList.toggle('deMarked',marked);b.setAttribute('aria-pressed',String(marked));
        b.title=fullName(t)+' · '+t.type+(options.info?' · '+t.row[2]+' · Last DDL '+(t.row[6]||'—'):'');
        b.lastChild.textContent=(favorites.has(t.key)?'★ ':'')+t.type+(t.row[2]==='INVALID'?' !':'')
    }
    $('deSelCount').textContent='已選 '+selectedObjects.size+' · 可見 '+new Set(visibleNodes().map(b=>b.dataset.key)).size;
    $('selActions').disabled=!selectedObjects.size;
    $('summaryAction').disabled=![...selectedObjects.values()].some(isTable)
}
function clearSelection(){
    selectedObjects.clear();anchor=null;
    if(selectedOnly){selectedOnly=false;tree()}else syncSelection()
}
function localFilter(){
    const v=$('localQuery').value.trim().toUpperCase(),mode=$('localMode').selectedIndex;
    for(const b of nodes()){
        const t=b.object,n=t.name.toUpperCase();
        let match=n[['includes','startsWith','endsWith'][mode]](v);
        if(v.includes('*')){
            const parts=v.split('*'),first=parts.shift(),last=parts.pop();
            let pos=first.length;
            match=n.startsWith(first)&&n.endsWith(last)&&parts.every(p=>{
                const i=n.indexOf(p,pos);pos=i+p.length;return i>=0
            })&&pos<=n.length-last.length
        }
        b.hidden=!match||!!($('localType').value&&t.type!==$('localType').value)||!!($('localStatus').value&&t.row[2]!==$('localStatus').value)
    }
    syncSelection()
}
function selectRange(b,add){
    const a=visibleNodes(),start=a.indexOf(anchor),end=a.indexOf(b);
    if(!add)selectedObjects.clear();
    for(const x of start<0?[b]:a.slice(Math.min(start,end),Math.max(start,end)+1))selectedObjects.set(x.object.key,x.object);
    if(start<0)anchor=b
}
function pickObject(b,e){
    const t=b.object;
    if(e.shiftKey)selectRange(b,e.ctrlKey);
    else{
        anchor=b;
        if(!e.ctrlKey)selectedObjects.clear();
        if(selectedObjects.has(t.key))selectedObjects.delete(t.key);else selectedObjects.set(t.key,t)
    }
    syncSelection();
    if(!e.ctrlKey&&!e.shiftKey)browse(t,e.detail>1);
    else if(selectedOnly)tree()
}
function browse(t,keep=false){
    clearTools();
    const request={t,keep};
    if(job?.navigation){queued=request;sequence++;return}
    if(ctx.busy())return note('請等候目前的查詢完成');
    const prior=tabs.find(x=>x.key===t.key);
    const section=prior?.pin?prior.section:options.remember?remembered.get(options.byType?t.type:'*'):null;
    if(keep&&prior)prior.preview=false;
    const run=openItem(t,section===prior?.section?null:section,0,0,'',{keep,serial:++sequence});
    if(job)job.navigation=true;
    run.finally(()=>{
        const next=queued;queued=null;
        if(next&&dialog.open)browse(next.t,next.keep)
    })
}
function treeKeys(e){
    if(e.target.closest('input,select,textarea'))return;
    const b=e.target.closest('.node'),a=visibleNodes();
    if(e.ctrlKey&&e.key.toLowerCase()==='a'){
        e.preventDefault();selectedObjects.clear();for(const n of a)selectedObjects.set(n.object.key,n.object);
        syncSelection();return
    }
    if(!b)return;
    const k=e.key;
    if(k==='F10'&&e.shiftKey){e.preventDefault();objectMenu(b,e);return}
    if(k==='F5'){e.preventDefault();openItem(b.object,current?.key===b.object.key?current.section:'dependencies');return}
    if(k==='Enter'&&e.ctrlKey){e.preventDefault();browse(b.object,true);return}
    if(k===' '){e.preventDefault();pickObject(b,{ctrlKey:true});return}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(k))return;
    e.preventDefault();
    const target=k==='Home'?a[0]:k==='End'?a.at(-1):a[a.indexOf(b)+(k==='ArrowDown'?1:-1)];
    if(!target)return;
    if(e.shiftKey){anchor??=b;selectRange(target,e.ctrlKey);syncSelection()}
    target.focus()
}
function objectMenu(b,e){
    e.preventDefault();const t=b.object;
    if(!selectedObjects.has(t.key)){selectedObjects.clear();selectedObjects.set(t.key,t);anchor=b;syncSelection()}
    selectionMenu();
    const s=$('shell').getBoundingClientRect(),r=b.getBoundingClientRect();
    overlay.style.right='auto';overlay.style.left=Math.max(0,Math.min((e.clientX||r.right)-s.left,s.width-overlay.offsetWidth-5))+'px';
    overlay.style.top=Math.max(0,Math.min((e.clientY||r.bottom)-s.top,s.height-overlay.offsetHeight-5))+'px'
}
function selectionMenu(){
    const a=[...selectedObjects.values()];
    if(a.length===1)return actions(a[0]);
    if(!a.length)return;
    popup('已選取 '+a.length+' 個物件',...sharedActions(a),button('開啟所選分頁',async()=>{
        if(new Set([...tabs,...a].map(x=>x.key)).size>12)return note('最多 12 個分頁，請減少選取');
        clearTools();const id=++sequence;
        for(const t of a){
            if(!dialog.open||id!==sequence||ctx.busy())break;
            const entry=tabs.find(x=>x.key===t.key);if(entry)entry.preview=false;
            await openItem(t)
        }
    }),button('加入 AI Context',()=>{
        if(ctx.busy())return;
        exit();for(const owner of new Set(a.map(x=>x.owner)))ctx.addAi(owner,a.filter(x=>x.owner===owner).map(x=>x.row));
        document.dispatchEvent(new CustomEvent('odms-route',{detail:'ai'}))
    }),button('清除選取',()=>{clearTools();clearSelection()}))
}
function explorerSetup(){
    $('shell').classList.toggle('dense',options.compact);
    $('localType').append(...types.map(t=>new Option('類型 · '+t,t)));
    for(const id of ['localQuery','localMode','localStatus','localType'])$(id).oninput=localFilter;
    $('localReset').onclick=()=>{
        for(const id of ['localQuery','localMode','localStatus','localType'])$(id).value='';
        $('localMode').selectedIndex=0;localFilter()
    };
    $('allView').onclick=()=>{only=selectedOnly=false;tree()};
    $('selectedView').onclick=()=>{selectedOnly=true;only=false;tree()};
    $('selActions').onclick=selectionMenu;
    $('summaryAction').onclick=()=>bulkSummary([...selectedObjects.values()]);
    $('dePrefs').onclick=preferenceMenu;
    $('tree').onkeydown=treeKeys;
    $('tree').addEventListener('toggle',syncSelection,true);
    $('tree').oncontextmenu=e=>{
        if(e.target.closest('.node'))return;
        e.preventDefault();popup('物件清單',button('清除選取',()=>{clearSelection();clearTools()}),button('重新整理清單',()=>{clearTools();tree()}))
    };
    $('shell').onpointerdown=e=>{if(overlay&&!overlay.contains(e.target)&&!task)clearTools()};
    syncSelection()
}


const isTable=t=>t.type==='TABLE'&&!t.row[4];
const safePart=s=>String(s).replace(/[^A-Za-z0-9_$#-]/g,'_').slice(0,80)||'object';
const complete=d=>d&&!d.limitReached&&!d.hasMore;
function sheet(rows,sep=','){
    return rows.map(row=>row.map(value=>{
        let s=String(value??'').replace(/[\r\n\t]/g,' ');
        if(/^\s*[=+@-]/.test(s))s="'"+s;
        return sep===','?'"'+s.replaceAll('"','""')+'"':s
    }).join(sep)).join('\r\n')
}
function reportTable(headers,rows){
    const table=el('table'),head=table.createTHead().insertRow();
    for(const name of headers)head.append(el('th',name));
    const body=table.createTBody();
    for(const row of rows){
        const tr=body.insertRow();
        for(const value of row)tr.insertCell().append(value instanceof Node?value:String(value??'—'))
    }
    return table
}
async function copyValue(value){
    if(!value)return note('沒有可複製內容');
    const ok=await copyText(value);
    if(dialog.open){note(ok?'已複製':'無法存取剪貼簿');if(ok)clearTools()}
}
function sharedActions(a){
    const t=a[0],remove=a.every(x=>favorites.has(x.key));
    const listing=[['Schema','Name','Type','Status'],...a.map(x=>[x.owner,x.name,x.type,x.row[2]])];
    const items=[
        button('複製　›',()=>{
            const choices=[button('物件名稱',()=>copyValue(a.map(x=>x.name).join('\n'))),
                button('完整名稱',()=>copyValue(a.map(fullName).join('\n'))),
                button('Schema',()=>copyValue([...new Set(a.map(x=>x.owner))].join('\n'))),
                button('物件資訊',()=>copyValue(sheet(listing,'\t'))),
                button('DDL',()=>collectDDL(a,true))];
            if(a.length===1){
                if(isTable(t))choices.push(button('欄位名稱、型別及主鍵',()=>allColumns(t)));
                if(/^(PACKAGE( BODY)?|FUNCTION|PROCEDURE|TRIGGER|TYPE( BODY)?|JAVA SOURCE)$/.test(t.type))choices.push(button('Source',()=>copySource(t)));
                if(/^PACKAGE( BODY)?$/.test(t.type))for(const type of ['PACKAGE','PACKAGE BODY'])choices.push(button(type==='PACKAGE'?'Specification':'Package Body',async()=>{
                    const pair=type===t.type?t:await exactObject(t.owner,type,t.name);
                    if(pair)copySource(pair);else if(dialog.open)note('未找到對應物件')
                }))
            }
            popup('複製到剪貼簿',...choices)
        }),
        button(a.length>1?'複製所選 DDL（'+a.length+'）':'複製 DDL',()=>collectDDL(a,true)),button('匯出 DDL…',()=>exportOptions(a)),
        button('匯出物件清單 CSV',()=>{if(confirm('確認允許將物件清單另存至本機？'))downloadText('objects.csv','\ufeff'+sheet(listing),'text/csv')}),
        button(remove?'移除收藏':'加入收藏',()=>{
            for(const x of a)if(remove)favorites.delete(x.key);else favorites.set(x.key,item(x.owner,x.row));
            clearTools();if(only)tree();else syncSelection();
            if(current?.star)current.star.textContent=favorites.has(current.key)?'★':'☆'
        })];
    if(a.some(isTable))items.push(button('多物件摘要',()=>bulkSummary(a)));
    if(a.length===2)items.push(button('比較物件',()=>compareObjects(a)));
    return items
}
async function exactObject(owner,objectType,name){
    const res=await read('catalog',{owner,objectType,query:name,offset:0},'viewer','核對同 Schema 物件…');
    const row=res?.rows.find(r=>r[0]===name&&r[1]===objectType&&!r[4]);
    return row&&item(owner,row)
}
function cancelTask(){
    if(task){task=null;stop()}
}
function startTask(title,count){
    if(ctx.busy()||task||!dialog.open)return;
    const progress=el('progress'),message=el('p','準備中…');
    progress.max=count;progress.value=0;
    popup(title,message,progress,button('取消整理',()=>{clearTools();note('已取消，沒有輸出檔案')}));
    const id=task={progress,message,focusEpoch:ddlFocusEpoch};
    return id
}
async function collectSection(t,key,id){
    const rows=[];let bytes=0;
    for(let offset=0;offset<5000;offset+=100){
        if(task!==id)return;
        const d=await sectionData(t,key,offset);
        if(task!==id||!d||key==='ddl'&&d.ddlStatus!=='collected'||d.limitReached||d.hasMore&&d.rows.length!==100)return;
        bytes+=JSON.stringify(d.rows).length;
        if(bytes>2*1024*1024)return;
        rows.push(...d.rows);
        if(!d.hasMore)return rows
    }
}
async function copySource(t){
    const id=startTask('讀取 Source',1);if(!id)return;
    const rows=await collectSection(t,'source',id);
    if(task!==id)return;
    clearTools();
    if(!rows?.length||rows.some((r,i)=>Number(r[0])!==i+1))return note('Source 不完整或超出限制，未複製');
    copyValue(rows.map(r=>String(r[1]??'').replace(/[\r\n]+$/,'')).join('\n'))
}
function archivePath(t,ext,paths,index){
    const clean=value=>{
        const part=safePart(value);
        return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(part)?'_'+part:part
    };
    const prefix=index?String(index).padStart(3,'0')+'_':'';
    const base=[clean(t.owner),clean(t.type),prefix+clean(t.name)].join('/');
    let path=base+'.'+ext,serial=2;
    while(paths.has(path.toUpperCase()))path=base+'_'+(serial++)+'.'+ext;
    paths.add(path.toUpperCase());
    return path
}
function matchesManifest(files,records){
    const paths=new Set();
    for(const r of records){
        if(r.status!=='成功'){if(r.path)return false;continue}
        if(!r.path||!Object.hasOwn(files,r.path)||!files[r.path].trim()||paths.has(r.path.toUpperCase()))return false;
        paths.add(r.path.toUpperCase())
    }
    return paths.size>0&&paths.size===Object.keys(files).length
}
let lastArchive="",archiveIndex=0;
function archiveName(){
    const d=new Date(),two=n=>String(n).padStart(2,'0');
    const stamp='ODMS_DDL_'+d.getFullYear()+two(d.getMonth()+1)+two(d.getDate())+'_'+two(d.getHours())+two(d.getMinutes())+two(d.getSeconds());
    archiveIndex=lastArchive===stamp?archiveIndex+1:0;
    lastArchive=stamp;
    return stamp+(archiveIndex?' ('+archiveIndex+')':'')+'.zip'
}
function saveDefinitions(name,data,mime){
    if(!nativeDdlOutput)return downloadText(name,data,mime);
    const panel=overlay;
    if(!panel||panel.dataset.saving)return;
    panel.dataset.saving='true';
    const status=panel.querySelector('.saveStatus')||el('p',undefined,'saveStatus');
    status.setAttribute('role','status');status.textContent='正在等候儲存確認…';panel.prepend(status);
    const link=el('a'),url=URL.createObjectURL(new Blob([data],{type:mime}));
    const timer=setTimeout(()=>finish('unknown'),180000);
    function finish(state){
        clearTimeout(timer);ddlDownloads.delete(url);URL.revokeObjectURL(url);
        if(!panel.isConnected)return;
        delete panel.dataset.saving;
        status.textContent=({saved:'檔案已儲存。',cancelled:'已取消儲存。',blocked:'下載遭安全檢查阻擋，請檢查檔名。',
            extension:'副檔名不符，請保留原副檔名。',failed:'儲存失敗，請檢查磁碟空間和寫入權限。'})[state]||'未收到儲存結果，請先檢查目的地。'
    }
    ddlDownloads.set(url,finish);
    try{link.href=url;link.download=name;document.body.append(link);link.click()}
    catch{finish('failed')}
    finally{link.remove()}
}
async function copyDefinitions(text,count,tickets,started=ddlFocusEpoch){
    const summary=count+' 個物件的 DDL，共 '+text.length.toLocaleString()+' 個字元';
    const panel=overlay;
    if(!panel?.isConnected||panel.copyController)return;
    const controller=panel.copyController=new AbortController();
    const progress=el('p','已取得 '+summary+'。正在寫入剪貼簿…');
    progress.setAttribute('role','status');
    panel.prepend(progress);
    let state='WRITE_FAILED',ok=false;
    if(nativeDdlOutput){
        try{
            // Wait only for short-lived metadata work. Never enqueue a write on refocus.
            for(let i=0;i<6&&nativePending.size&&started===ddlFocusEpoch&&!controller.signal.aborted;i++){
                progress.textContent='已取得 '+summary+'。正在等待資料讀取完成…';
                await new Promise(resolve=>setTimeout(resolve,75))
            }
            if(controller.signal.aborted)return;
            if(started!==ddlFocusEpoch)state='FOCUS_LOST';
            else if(nativePending.size)state='METADATA_BUSY';
            else{
                progress.textContent='正在複製 '+summary+'…';
                const response=await copyNativeDefinitions(tickets,controller);
                const data=await response.json();
                state=data.state||data.error;
                ok=response.ok&&state==='COPIED'
            }
        }catch{state='NO_REPLY'}
    }else ok=await writeExplorerDDL(text,panel);
    if(panel!==overlay||!dialog.open||!panel.isConnected)return;
    delete panel.copyController;
    progress.remove();
    const reason=({
        FOCUS_LOST:'已切換視窗，未自動複製。請回到 ODMS 確認，或全選後按 Ctrl+C。',
        SESSION_EXPIRED:'連線已逾時，請重新連線。',
        DDL_EXPIRED:'定義已失效，請重新取得。',
        METADATA_BUSY:'資料讀取仍在進行，請稍後重試。',
        CLIPBOARD_BUSY:'剪貼簿使用中，請稍後重試。',
        BUSY:'另一筆複製仍在進行。',CANCELLED:'已取消複製。',
        UNTRUSTED:'無法確認工作區來源。',INVALID_REQUEST:'複製要求無效，請重新取得定義。',
        NO_REPLY:'未收到 Windows 回覆，請先確認剪貼簿內容。'
    })[state]||'Windows 寫入失敗，請重試或全選後按 Ctrl+C。';
    if(ok){
        clearTools();
        const message='已複製 '+summary;
        note(message);
        const toast=el('div',message,'ddlNotice');
        toast.setAttribute('role','status');
        $('shell').querySelector('.ddlNotice')?.remove();
        $('shell').append(toast);
        setTimeout(()=>toast.remove(),4500);
        return
    }
    const preview=el('textarea',undefined,'ddlPreview');
    preview.readOnly=true;preview.value=text;preview.setAttribute('aria-label','DDL 預覽');
    const pending=state==='FOCUS_LOST';
    const retry=button(pending?'確認複製':'重新複製',()=>copyDefinitions(text,count,tickets),'primary');
    popup(pending?'DDL 已備妥，等待確認':'無法寫入剪貼簿',
        el('p',reason+'已取得 '+summary+'。'),retry,
        button('全選',()=>{preview.focus();preview.select()}),
        button('儲存 SQL',()=>{
            if(confirm('確認已獲授權將 '+count+' 份 DDL 另存至本機？'))
                saveDefinitions('ODMS_DDL.sql',text,'text/plain')
        }),preview)
}
function exportOptions(a){
    const format=el('select');format.append(new Option(a.length===1?'單一 SQL 檔案':'合併 SQL 檔案'),new Option('ZIP · 按 Schema 及物件類型分檔'));
    const numbered=checkLabel('ZIP 檔名加上序號');
    format.onchange=()=>{numbered.hidden=format.selectedIndex!==1};format.onchange();
    const comments=checkLabel('包含物件註解',true),indexes=checkLabel('相關 Indexes'),triggers=checkLabel('相關 Triggers');
    const nodes=[el('p','只匯出經授權的完整 Oracle DDL。保留原始 Schema 與儲存定義。UTF-8，未按相依性排序，請勿直接部署。'),format,comments,numbered];
    if(a.some(isTable))nodes.push(indexes,triggers,el('small','僅同 Schema 可見物件，索引可能已由主鍵建立。'));
    popup('匯出 DDL · '+a.length+' 個物件',...nodes,button('開始整理',()=>collectDDL(a,false,format.selectedIndex,comments.firstChild.checked,indexes.firstChild.checked,triggers.firstChild.checked,numbered.firstChild.checked),'primary'))
}
async function collectDDL(a,copy,zip,comments,indexes,triggers,numbered){
    if(a.length>100)return popup('超過上限',el('p','每批最多 100 個物件，請縮小範圍。'));
    const id=startTask(copy?'複製 DDL':'整理 DDL',a.length);if(!id)return;
    if(copy)$('shell').querySelector('.ddlNotice')?.remove();
    const queue=[...a],seen=new Set(a.map(x=>x.key)),files={},records=[],paths=new Set(),tickets=[];
    let size=0;
    for(let i=0;i<queue.length;i++){
        const t=queue[i];
        id.message.textContent=(i+1)+' / '+queue.length+'　'+fullName(t);
        const d=await sectionData(t,'ddl');
        if(task!==id)return;
        id.progress.value=i+1;
        const sql=d?.rows?.[0]?.[0];
        const rec={owner:t.owner,name:t.name,type:t.type,status:'無權限、不支援或物件已變更'};
        records.push(rec);
        if(d?.ddlStatus==='size_limit'){rec.status='超出大小限制';continue}
        if(!complete(d)||d.ddlStatus!=='collected'||d.rows.length!==1||typeof sql!=='string'||!sql.trim())continue;
        if(size+sql.length>8*1024*1024){rec.status='超出批量大小上限';continue}
        size+=sql.length;
        const ext=t.type==='PACKAGE'?'pks':t.type==='PACKAGE BODY'?'pkb':'sql';
        rec.path=archivePath(t,ext,paths,numbered?i+1:0);
        rec.status='成功';
        if(copy)tickets.push(d.ddlTicket);
        files[rec.path]=(comments?'-- '+safePart(t.type)+' '+safePart(t.owner)+'.'+safePart(t.name)+'\n':'')+sql;
        if(!isTable(t))continue;
        for(const [enabled,key,kind] of [[indexes,'indexes','INDEX'],[triggers,'triggers','TRIGGER']]){
            if(!enabled)continue;
            const list=await collectSection(t,key,id);
            if(task!==id)return;
            const skip=(name,status)=>records.push({owner:t.owner,type:kind,name,status});
            if(!list){skip(t.name,'關聯清單不完整');continue}
            for(const name of new Set(list.map(r=>r[0]))){
                if(queue.some(x=>x.owner===t.owner&&x.type===kind&&x.name===name))continue;
                if(queue.length>=100){skip(t.name,'達 100 個物件上限，餘下關聯未處理');break}
                const child=await exactObject(t.owner,kind,name);
                if(task!==id)return;
                if(!child){skip(name,'未能在核准範圍定位');continue}
                if(!seen.has(child.key)){seen.add(child.key);queue.push(child);id.progress.max=queue.length}
            }
        }
    }
    if(task!==id)return;
    task=null;
    const n=Object.keys(files).length,partial=n!==records.length;
    if(copy&&!partial)return copyDefinitions(Object.values(files).join('\n\n'),n,tickets,id.focusEpoch);
    const table=reportTable(['Owner','名稱','類型','結果'],records.map(r=>[r.owner,r.name,r.type,r.status]));
    const nodes=[el('p',copy?'資料不完整，未複製任何 DDL。':'請確認本機儲存權限。僅供審閱，非部署腳本。'),table];
    if(copy&&n)nodes.push(button('僅複製成功項目（'+n+'）',()=>copyDefinitions(Object.values(files).join('\n\n'),n,tickets),'primary'));
    if(!copy&&n)nodes.push(button((partial?'僅下載成功項目 ':'下載 ')+(zip?'ZIP':'SQL'),()=>{
        if(!confirm('確認已獲授權將 '+n+' 份 DDL 另存至本機？'))return;
        if(zip){
            if(!matchesManifest(files,records)){
                popup('無法匯出 ZIP',el('p','清單與 DDL 檔案不一致。請重新選取物件。'));
                return
            }
            const extra={'manifest.json':JSON.stringify({executionValidated:false,records},null,2),
                'export-summary.html':'<!doctype html><meta charset="utf-8"><title>ODMS</title><h1>ODMS · DDL 匯出摘要</h1>'+table.outerHTML};
            saveDefinitions(archiveName(),aiZip({...files,...extra}),'application/zip')
        }else saveDefinitions((n===1?safePart(records.find(r=>r.path).name):'ODMS_DDL')+'.sql','-- ODMS review only\n'+Object.values(files).join('\n\n'),'text/plain');
        if(!nativeDdlOutput)clearTools()
    },'primary'));
    popup('DDL 取得成功 '+n+' / '+records.length,...nodes)
}
async function bulkSummary(input){
    const a=input.filter(isTable);
    if(a.length>50)return popup('摘要上限',el('p','請選取最多 50 張資料表。'));
    const id=startTask('多物件摘要',a.length);if(!id)return;
    const rows=[];
    for(const t of a){
        id.message.textContent=fullName(t);
        const parts=[];
        for(const key of ['columns','indexes','triggers','dependents']){
            parts.push(await collectSection(t,key,id));if(task!==id)return
        }
        const [columns,indexes,triggers,dependents]=parts;
        const invalid=dependents?.some(([name,type])=>nodes().some(b=>b.object.owner===t.owner&&b.object.name===name&&b.object.type===type&&b.object.row[2]==='INVALID'));
        rows.push([fullName(t),columns?.length,columns?.every(r=>r.length>=14)?Number(columns.some(r=>r[13])):null,
            indexes?new Set(indexes.map(r=>r[0])).size:null,triggers?.length,triggers?.filter(r=>r[3]==='DISABLED').length,t.row[2],invalid?'有':'未確認']);
        id.progress.value++
    }
    task=null;
    const filter=el('select'),box=el('div'),head=['Table','Columns','PK','Indexes','Triggers','停用','Status','失效相依'];
    for(const s of ['全部','有 Trigger','沒有 PK','有停用 Trigger','有失效相依物件'])filter.append(new Option(s,s));
    let view=[];
    filter.onchange=()=>{
        view=rows.filter(r=>[true,r[4]>0,r[2]===0,r[5]>0,r[7]==='有'][filter.selectedIndex]);
        box.replaceChildren(reportTable(head,view.map(r=>r.map((v,i)=>i===4&&v!=null?button(String(v),()=>{
            clearTools();openItem(a[rows.indexOf(r)],'triggers')
        }):v))))
    };
    filter.onchange();
    popup('多物件摘要 · '+a.length+' 張表',el('p','僅限同 Schema。— 表示未取得完整清單。失效相依只比對已載入的物件。'),filter,box,
        button('複製至 Excel',()=>copyValue(sheet([head,...view],'\t'))),
        button('下載 CSV',()=>{if(confirm('確認允許將摘要儲存至本機？'))downloadText('summary.csv','\ufeff'+sheet([head,...view]),'text/csv')}))
}
async function compareObjects(a){
    if(a[0].type!==a[1].type)return popup('比較物件',el('p','請選擇兩個相同類型物件。'));
    const fields=isTable(a[0])?['columns','ddl']:['ddl',...(/^PACKAGE|^FUNCTION|^PROCEDURE|^TRIGGER/.test(a[0].type)?['source']:[])];
    async function compare(key){
        const id=startTask('比較物件',2);if(!id)return;
        const data=[];
        for(const t of a){
            const rows=await collectSection(t,key,id);
            if(task!==id)return;
            if(!rows?.length)return popup('無法比較',el('p','兩側都需要完整、已授權的定義。'));
            data.push(key==='ddl'?rows[0][0].split(/\r?\n/):rows);id.progress.value++
        }
        task=null;
        const maps=data.map(rows=>new Map(rows.map((r,i)=>key==='columns'?[r[0],JSON.stringify(r.slice(1))]:[i+1,key==='ddl'?r:r[1]])));
        const keys=[...new Set(maps.flatMap(m=>[...m.keys()]))];
        if(keys.length>10000)return popup('比較上限',el('p','超過 10,000 行，請匯出後比較。'));
        const table=reportTable([key==='columns'?'欄位':'行',...a.map(fullName)],keys.map(k=>[k,...maps.map(m=>m.get(k)??'缺少')]));
        keys.forEach((k,i)=>table.tBodies[0].rows[i].classList.toggle('diff',maps[0].get(k)!==maps[1].get(k)));
        popup('比較物件 · '+key,...fields.map(s=>button(detailTabs[s]||labels[s],()=>compare(s))),table)
    }
    compare(fields[0])
}


function columnMenu(t,rows,whole=false){
    if(!rows.length)return note('請先選取欄位');
    const list=rows.map(r=>r[0]),names=list.join(', '),items=[
        button('欄位名稱',()=>copyValue(names)),button('每行一欄',()=>copyValue(list.join('\n'))),
        button('欄位及型別',()=>copyValue(rows.map(r=>r[0]+' '+r[1]).join('\n'))),
        button('Excel TSV',()=>copyValue(sheet(rows,'\t'))),
        button('尋找引用 · '+list[0],()=>references(list[0],t.owner))];
    if(whole&&rows.every(r=>r.length>=14)){
        const pk=rows.filter(r=>r[13]).sort((a,b)=>Number(a[13])-Number(b[13]));
        if(pk.length)items.push(button('Primary Key',()=>copyValue(pk.map(r=>r[0]).join(', '))))
    }
    const safe=v=>/^[A-Z][A-Z0-9_$#]{0,127}$/.test(v);
    if([t.owner,t.name,...list].every(safe)&&rows.every(r=>r[9]!=='YES')){
        const bindings=list.map((_,i)=>':v'+(i+1)),target=fullName(t);
        const select='SELECT '+names+'\nFROM '+target+';';
        items.push(button('含別名 a',()=>copyValue(list.map(n=>'a.'+n).join(', '))),
            button('複製 SELECT SQL',()=>copyValue(select)),
            button('選取欄位 → SQL 草稿',()=>{exit();document.dispatchEvent(new CustomEvent('odms-editor-draft',{detail:select}))}),
            button('SELECT',()=>sqlPreview(select)),button('COUNT',()=>sqlPreview('SELECT COUNT(*) FROM '+target+';')),
            button('WHERE',()=>sqlPreview('WHERE '+list.map((n,i)=>n+' = '+bindings[i]).join('\n  AND '))));
        if(isTable(t)&&rows.every(r=>r.length>=14&&r[10]!=='YES'&&r[11]!=='YES'))
            items.push(button('INSERT · 綁定範本',()=>sqlPreview('INSERT INTO '+target+' ('+names+')\nVALUES ('+bindings.join(', ')+');')));
        if(isTable(t))for(const op of ['INSERT','UPDATE','DELETE','MERGE'])items.push(button('SQL Generator · '+op,()=>generateFor(t,op)))
    }
    popup((whole?'全部':'選取')+' '+rows.length+' 欄',...items)
}
function sqlPreview(sql){
    popup('SQL 草稿 · 不執行',el('pre',sql),button('複製',()=>copyValue(sql)),button('送至 SQL 編輯器',()=>{
        exit();document.dispatchEvent(new CustomEvent('odms-editor-draft',{detail:sql}))
    }))
}
async function allColumns(t){
    const id=startTask('讀取欄位',1);if(!id)return;
    const rows=await collectSection(t,'columns',id);
    if(task!==id)return;
    clearTools();if(!rows?.length)return note('未取得完整欄位');
    columnMenu(t,rows,true)
}
function selectableColumns(t,d,table,tools){
    const selected=new Set(),rows=Array.from(table.tBodies[0].rows);
    let start=0;
    const menu=()=>columnMenu(t,d.rows.filter((_,i)=>!rows[i].hidden&&(!selected.size||selected.has(i))),
        !selected.size&&!t.offset&&complete(d)&&rows.every(r=>!r.hidden));
    const actions=button('欄位操作 ▾',menu);
    const update=()=>{
        rows.forEach((r,i)=>{r.classList.toggle('deMarked',selected.has(i));r.setAttribute('aria-selected',String(selected.has(i)))});
        actions.textContent=selected.size?'已選 '+selected.size+' 欄 ▾':'欄位操作 ▾'
    };
    rows.forEach((r,i)=>{
        r.tabIndex=0;r.onclick=e=>{
            if(!e.ctrlKey)selected.clear();
            if(e.shiftKey){
                for(let j=Math.min(start,i);j<=Math.max(start,i);j++)if(!rows[j].hidden)selected.add(j)
            }else{start=i;if(selected.has(i))selected.delete(i);else selected.add(i)}
            update()
        };
        r.oncontextmenu=e=>{e.preventDefault();if(!selected.has(i))r.click();menu()};
        r.onkeydown=e=>{if(e.key===' '){e.preventDefault();r.onclick(e)}}
    });
    tools.append(actions,button('取消選取',()=>{selected.clear();update()}));
    return ()=>{selected.clear();update()}
}
function memberActions(t,x,entries,rows){
    const name=x.name.split('.').at(-1),full=fullName(t)+'.'+name;
    const lookup=batch=>{exit();ctx.routine(t.owner,t.name,name,batch)};
    const end=Number(entries[entries.indexOf(x)+1]?.n||Number(rows.at(-1)[0])+1)-1;
    const snippet=rows.filter(r=>Number(r[0])>=Number(x.n)&&Number(r[0])<=end).map(r=>r[1]).join('');
    const link=async type=>{
        clearTools();
        const pair=t.type===type?t:await exactObject(t.owner,type,t.name);
        if(!pair)return dialog.open&&note('找不到對應物件');
        await openItem(pair,'source',0,0,name);
        if(current?.key===pair.key)note('請確認同名多載，未顯示時請接續載入')
    };
    popup(full,button('Specification',()=>link('PACKAGE')),button('Body',()=>link('PACKAGE BODY')),
        button('複製完整名稱',()=>copyValue(full)),
        button('複製已載入片段',()=>{if(confirm('大綱切分可能不完整，僅複製已載入片段？'))copyValue(snippet)}),
        button('參數及呼叫範本',()=>lookup(false)),button('送至批次處理',()=>lookup(true)),
        button('尋找引用',()=>references(name,t.owner)),button('加入 AI Context',()=>{
            if(confirm('限定已載入第 '+x.n+'–'+end+' 行，可能不完整。'))ai(t,{start:Number(x.n),end})
        }))
}


function actions(t){
    const items=[button('複製 Owner',()=>copyValue(t.owner)),button('複製物件名稱',()=>copyValue(t.name)),
        button('定位目前物件',()=>{clearTools();locate(t.owner,t.name,t.type)}),
        button('插入編輯器草稿',()=>{exit();document.dispatchEvent(new CustomEvent('odms-editor-draft',{detail:t.owner+'.'+t.name}))}),
        button('開啟物件',()=>{clearTools();openItem(t)}),button('複製完整名稱',()=>copyText(t.owner+'.'+t.name)),
        button('依賴樹',()=>dependencies(t)),button('影響分析',()=>impact(t)),button('尋找引用',()=>references(t.name,t.owner)),button('加入 AI Context',()=>ai(t))];
    items.push(button('加入比較',async()=>{
        clearTools();
        const key=['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION','TRIGGER','TYPE','TYPE BODY','JAVA SOURCE'].includes(t.type)?'source':'columns';
        const data=await sectionData(t,key);
        if(!data?.rows?.length)return note('請先開啟物件，選擇有資料的區段。');
        joinReview({...t,section:key,offset:0},data)
    }));
    if(['FUNCTION','PROCEDURE'].includes(t.type))items.push(button('呼叫範本及參數',()=>{exit();ctx.routine(t.owner,t.name,t.name)}));
    if(t.type==='TABLE'&&!t.row[4])items.unshift(button('產生 SQL',()=>generateFor(t)),button('ER 關聯圖',()=>{clearTools();openItem(t,'relationships')}));
    if(['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION'].includes(t.type))items.push(button('程序參數與映射',()=>{exit();ctx.routine(t.owner,t.name)}));
    items.splice(1,0,button('在新分頁開啟',()=>browse(t,true)),button('固定分頁',async()=>{
        clearTools();await openItem(t);
        if(current?.key===t.key){current.pin=true;current.preview=false;current.pinButton.textContent='取消固定';select(current)}
    }),...sharedActions([t]));
    if(isTable(t))items.push(button('SQL 範本及欄位操作',()=>allColumns(t)));
    items.push(button('檢視詳細分頁　›',async()=>{
        clearTools();const data=await sectionData(t,'dependencies');if(!data)return;
        popup(t.name,...data.sections.map(k=>button(detailTabs[k]||labels[k],()=>{clearTools();chooseSection(t,k)})))
    }),button('重新整理',()=>{clearTools();openItem(t,current?.key===t.key?current.section:'dependencies')}));
    popup(t.owner+'.'+t.name,...items)
}
function references(name,owner=current?.owner){
    clearTools();dock(true);$('q').value=name;$('kind').value='原始碼';$('scope').value=owner||'';
    $('searchbar').requestSubmit()
}
async function locate(owner,name,type){
    if(!name||name.length>128)return note('請選取物件名稱');
    const res=await read('catalog',{owner,objectType:type||null,query:name,offset:0},'viewer','正在尋找定義…');
    if(!res)return;
    const rows=res.rows.filter(r=>r[0].toUpperCase()===name.toUpperCase()&&(!type||type===r[1]));
    if(!rows.length)return popup('查無定義',el('p','核准 Schema 的首批結果沒有完全相同的名稱，可透過全域搜尋繼續。'));
    if(rows.length===1){clearTools();return openItem(item(owner,rows[0]))}
    popup('選擇定義',...rows.map(r=>button(r[0]+' · '+r[1],()=>{clearTools();openItem(item(owner,r))})))
}
async function dependencies(t){
    clearTools();const d=await sectionData(t,'dependencies');if(!d)return;
    const list=el('div',undefined,'branches');
    for(const r of d.rows)list.append(button('↳ '+r[0]+' · '+r[1],()=>locate(t.owner,r[0],r[1])));
    popup(t.name+' · 同 Schema 直接依賴',el('p',d.rows.length?'開啟節點可繼續追蹤依賴。':'未找到可見依賴'),list,
        button(d.hasMore?'完整分頁 →':'檢視依賴',()=>{clearTools();openItem(t,'dependencies')}))
}
async function impact(t){
    clearTools();const a=await sectionData(t,'dependencies');if(!a)return;
    const b=await sectionData(t,'dependents');if(!b)return;
    const text=[t.owner+'.'+t.name,'僅同 Schema 可見直接關係，不涵蓋動態 SQL。',...[a,b].flatMap(d=>[
        labels[d.section]+(d.hasMore||d.limitReached?'（僅首批）':''),...d.rows.map(r=>'  '+r.join(' · '))])].join('\n');
    popup('影響分析',el('pre',text),button('匯出報告',()=>downloadText('impact.txt',text,'text/plain')))
}
function joinReview(t,d){
    if(!reviewWorkspace.capture(t,d,ctx.label()))return;
    exit();document.dispatchEvent(new CustomEvent('odms-route',{detail:'browse'}))
}
function snapshot(t,d){
    const text=d.rows.map(r=>t.section==='source'?r[1]?.replace(/[\r\n]+$/,''):t.section==='ddl'?r[0]:JSON.stringify(r)).join('\n');
    const title=ctx.label()+' · '+t.owner+'.'+t.name+' · '+labels[t.section]+' · '+t.range+(d.hasMore||t.offset?'（部分）':'');
    const compare=(other,label)=>{
        const a=other.split(/\r?\n/),b=text.split(/\r?\n/),table=el('table'),delta=[];
        if(Math.max(a.length,b.length)>10000)return popup('檔案過大',el('p','請選擇一萬行以內的檔案'));
        for(let i=0;i<Math.max(a.length,b.length);i++){
            const tr=table.insertRow();
            if(a[i]!==b[i]){tr.className='diff';delta.push(tr)}
            for(const v of [i+1,a[i],b[i]])tr.insertCell().textContent=v??''
        }
        let i=-1;
        const jump=n=>{if(delta.length)delta[i=(i+n+delta.length)%delta.length].scrollIntoView({block:'center'})};
        popup(delta.length+' 行差異 · 按行號比較',el('p','左側 '+label+'　／　右側 '+title),button('上一處',()=>jump(-1)),button('下一處',()=>jump(1)),table)
    };
    const f=el('input');f.type='file';f.accept='.sql,.txt,.json';
    f.onchange=async()=>{
        const file=f.files[0],active=overlay;if(!file)return;
        if(file.size>1024*1024)return alert('本機檔案上限 1 MB');
        const content=await file.text();if(overlay===active)compare(content,file.name)
    };
    const items=[el('p',title),el('p','比對目前已載入內容。快照只保留到斷線。跨環境請先核准並另存，再切換連線及選取檔案。'),
        button('建立本次快照',()=>{baseline={text,title};clearTools();note('已建立快照')}),
        button('另存目前內容',()=>{if(confirm('請先確認可將此中繼資料儲存至本機。'))downloadText('snapshot.txt',text,'text/plain')}),
        el('b','本機 SQL 或其他環境快照'),f];
    if(baseline)items.push(button('比對 '+baseline.title,()=>compare(baseline.text,baseline.title)));
    popup('比較與快照',...items)
}

function stop(){
    if(!job)return;
    queued=null;job.clear();
    job=null;
    ctx.cancel();
}
function reset(){
    selectedObjects.clear();selectedOnly=false;anchor=queued=null;sequence++;
    // Only type-to-tab preferences may survive. Do not rewrite storage on disconnect.
    if(!options.persist)remembered.clear();
    clearTools();trail=[];cursor=-1;baseline=null;stop();dialog.close();root.replaceChildren();
    current=search=null;tabs=[];closed=[];favorites.clear();only=false;schemas=[];
}
document.addEventListener('odms-leave-explorer',()=>{if(dialog.open)exit()});
function exit(){
    queued=null;sequence++;
    clearTools();
    if(job){
        const scanning=job.area==='results';
        stop();note('已取消請求');
        if(scanning){search=null;$('count').textContent='請重新搜尋';$('more').hidden=true}
    }
    dialog.close();
}
dialog.oncancel=e=>{e.preventDefault();exit()};
async function read(command,payload,area,message){
    if(ctx.busy()){note('請稍候再試');return}
    const token=job={area,clear:showProgress(area,message)};
    note('正在讀取…');
    let result;
    try{
        const ok=await ctx.request(command,payload,d=>{
            if(d.owner!==payload.owner||d.offset!==payload.offset||!Array.isArray(d.rows))throw Error('INVALID_METADATA');
            result=d;
        });
        if(token!==job)return;
        note(ok?'唯讀 · 每頁最多 100 筆':'請稍後再試');
        return ok?result:null;
    }finally{
        if(token===job){token.clear();job=null}
    }
}
function item(owner,row){
    return {owner,row,key:owner+'/'+row[3],name:row[0]+(row[4]?' / '+row[4]:''),type:row[1]};
}
function node(d){
    const b=button('',e=>pickObject(b,e),'node');
    b.object=d;b.oncontextmenu=e=>objectMenu(b,e);
    b.dataset.key=d.key;b.title=d.owner+'.'+d.name+' · '+d.type;
    const symbol=el('span');symbol.innerHTML=icon(['TABLE','VIEW','INDEX'].includes(d.type)?'table':'code');
    symbol.style.flex='none';b.append(symbol.firstChild,el('span',d.name),el('small',(favorites.has(d.key)?'★ ':'')+d.type+(d.row[2]==='INVALID'?' !':'')));
    b.classList.toggle('on',current?.key===d.key);
    return b;
}
async function catalog(box,owner,objectType,offset=0){
    if(box.hasAttribute('aria-busy'))return;
    const retry=()=>catalog(box,owner,objectType,offset);
    const summary=box.previousElementSibling;
    const status=el('span','載入中…','tree-loading');
    status.setAttribute('role','status');
    box.querySelector('.tree-retry')?.remove();
    box.setAttribute('aria-busy','true');
    summary.append(status);
    let d;
    try{
        d=await read('catalog',{owner,objectType,offset,query:$('filter').value.trim()});
    }finally{
        status.remove();
        box.removeAttribute('aria-busy');
    }
    if(!box.isConnected)return;
    if(!d){
        if(dialog.open)box.prepend(button('未載入，按此重試',retry,'tree-retry'));
        else if(!box.childNodes.length)box.parentElement.open=false;
        return;
    }
    box.replaceChildren(...d.rows.map(r=>node(item(owner,r))));
    if(!d.rows.length)box.append(el('small','沒有符合的物件'));
    if(offset)box.append(button('上一頁',()=>catalog(box,owner,objectType,offset-100)));
    if(d.hasMore)box.append(button('下一頁',()=>catalog(box,owner,objectType,offset+100)));
    if(d.limitReached)box.append('已達上限，請縮小範圍');
    localFilter();
}
function tree(){
    const list=$('tree');list.replaceChildren();
    $('fav').classList.toggle('on',only);
    $('selectedView').classList.toggle('on',selectedOnly);
    $('allView').classList.toggle('on',!only&&!selectedOnly);
    queueMicrotask(()=>{if(list.isConnected)localFilter()});
    if(only||selectedOnly){
        for(const d of (only?favorites:selectedObjects).values())if(d.name.toUpperCase().includes($('filter').value.trim().toUpperCase()))list.append(el('small',d.owner),node(d));
        if(!list.childElementCount)list.append(el('p',only?'沒有符合的工作階段收藏':'沒有已選物件','empty'));
        return;
    }
    for(const owner of schemas){
        const group=el('details');group.append(el('summary',owner));list.append(group);
        group.ontoggle=()=>{
            if(!group.open||group.children.length>1)return;
            for(const type of [null,...types]){
                const branch=el('details'),box=el('div');
                branch.append(el('summary',type||'所有物件'),box);group.append(branch);
                branch.ontoggle=()=>{if(branch.open&&!box.childNodes.length)catalog(box,owner,type)};
            }
        };
        group.open=owner===schemas[0];
    }
}
function chooseSection(t,key){
    remembered.set(options.byType?t.type:'*',key);savePrefs();
    return openItem(t,key)
}
function select(t){
    if(current&&current!==t&&trail[cursor]?.key===current.key&&!going){
        Object.assign(trail[cursor],{top:$('page')?.scrollTop,left:$('page')?.scrollLeft,term:$('needle')?.value??current.term,filter:current.filter})
    }
    if(t&&!going&&current!==t){
        trail.splice(cursor+1);
        const {owner,row,section,offset,name,type,key,line}=t;
        trail.push({owner,row,section,offset,name,type,key,line});if(trail.length>40)trail.shift();cursor=trail.length-1
    }
    if(current?.panel){current.top=$('page').scrollTop;current.left=$('page').scrollLeft}
    current=t;
    $('viewer').replaceChildren();$('tabs').replaceChildren();
    $('path').textContent=t?t.owner+' / '+t.name:'';
    $('pos').textContent='';
    for(const entry of tabs){
        const tab=el('div',undefined,'tab'+(entry===t?' active':''));
        const title=entry.owner+'.'+entry.name+' · '+entry.type;
        const label=tabs.some(x=>x.name===entry.name&&x.owner!==entry.owner)?title:entry.name+' · '+entry.type;
        const pick=button((entry.pin?'◆ ':entry.preview?'預覽 · ':'')+(entry.alias||label),()=>{if(entry!==current)select(entry)});pick.title=title;
        pick.setAttribute('aria-selected',String(entry===t));
        const rename=()=>{const v=prompt('分頁名稱',entry.alias||entry.name);if(v!=null&&v.length<=100){entry.alias=v.trim();select(current)}};
        pick.ondblclick=()=>{if(entry.preview){entry.preview=false;select(current)}else rename()};
        pick.oncontextmenu=e=>{
            e.preventDefault();popup(title,
                button(entry.pin?'取消固定':'固定分頁',()=>{clearTools();entry.pin=!entry.pin;entry.preview=false;entry.pinButton.textContent=entry.pin?'取消固定':'固定';select(current)}),
                button('重新命名',()=>{clearTools();rename()}),
                button('複製完整名稱',()=>copyText(entry.owner+'.'+entry.name)),
                button('關閉其他未固定分頁',()=>{clearTools();closed=[...tabs.filter(x=>x!==entry&&!x.pin),...closed].slice(0,5);tabs=tabs.filter(x=>x===entry||x.pin);select(entry)}))
        };
        const close=button('×',()=>{
            closed.unshift(entry);closed.length=Math.min(5,closed.length);
            tabs=tabs.filter(x=>x!==entry);select(entry===current?tabs.at(-1):current);
        });
        tab.draggable=true;tab.ondragstart=()=>dragKey=entry.key;
        tab.ondragover=e=>e.preventDefault();tab.ondrop=e=>{
            e.preventDefault();const from=tabs.findIndex(x=>x.key===dragKey),to=tabs.indexOf(entry);
            if(from>=0&&to>=0){tabs.splice(to,0,tabs.splice(from,1)[0]);select(current)}
        };
        pick.onauxclick=e=>{if(e.button===1)close.click()};
        close.title='關閉分頁';close.disabled=entry.pin;tab.append(pick,close);$('tabs').append(tab);
    }
    if(closed.length)$('tabs').append(button('重開分頁',()=>{if(tabs.length>=12)return note('請先關閉分頁');const x=closed.shift();x.preview=false;tabs.push(x);select(x)}));
    root.querySelectorAll('.node').forEach(n=>n.classList.toggle('on',n.dataset.key===t?.key));
    root.querySelector('.active')?.scrollIntoView({block:'nearest'});
    if(!t){$('viewer').append(el('p','展開 Schema 選擇物件，或按 Ctrl + Shift + F 搜尋。','empty'));return}
    $('viewer').append(t.panel);
    $('page').scrollTop=t.top||0;$('page').scrollLeft=t.left||0;
    $('pos').textContent=t.range;
}
async function openItem(d,section,offset=0,line=0,term='',intent=null){
    if(task)return note('請先完成或取消目前工作');
    const serial=intent?.serial??++sequence;
    const prev=tabs.find(x=>x.key===d.key);
    if(!section&&prev&&prev.row[6]===d.row[6]&&prev.name===d.name&&prev.type===d.type)return select(prev);
    const preview=intent&&options.preview&&!intent.keep;
    const replace=!prev&&preview?tabs.find(x=>x.preview&&!x.pin):null;
    if(!prev&&!replace&&tabs.length>=12)return note('最多 12 個分頁，請先關閉分頁。');
    const fallback=['TABLE','VIEW','MATERIALIZED VIEW'].includes(d.type)?'columns':['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION','TRIGGER','TYPE','TYPE BODY','JAVA SOURCE'].includes(d.type)?'source':'dependencies';
    section??=fallback;
    if(offset>1000000)return note('超出可讀範圍');
    const action=section==='source'?'原始碼載入中':prev?(labels[section]||section)+'載入中':'物件開啟中';
    const data=await read('structure',{owner:d.owner,objectId:Number(d.row[3]),section,offset},
        'viewer',action+'… '+d.owner+'.'+d.name+' · 第 '+(offset/100+1)+' 頁');
    if(!data||serial!==sequence||!dialog.open)return;
    if(prev&&!tabs.includes(prev))return;
    if(data.section!==section||[0,1,3,4,6].some(i=>data.item[i]!==d.row[i]))return note('物件已變更，請重新搜尋。');
    if(intent&&!data.sections.includes(section)&&data.sections.length){
        const alternate=data.sections.includes(fallback)?fallback:data.sections[0];
        if(section!==alternate)return openItem(d,alternate,0,0,'',intent)
    }
    const t={...item(d.owner,d.row),section,offset,line,term,pin:prev?.pin,alias:prev?.alias,wrap:prev?.wrap,
        preview:prev?!!prev.preview:!!preview};
    closed=closed.filter(x=>x.key!==t.key);
    if(prev)tabs[tabs.indexOf(prev)]=t;
    else if(replace&&tabs.includes(replace)&&replace.preview&&!replace.pin)tabs[tabs.indexOf(replace)]=t;
    else if(tabs.length<12)tabs.push(t);else return note('最多 12 個分頁');
    t.panel=el('div');t.panel.style.display='contents';
    render(t,data);select(t);
    if(innerWidth<=760)setTreeHidden(true);
    if(line)focusLine(line);
}
function focusLine(n){
    const row=$('L'+n);
    if(!row)return note('本頁沒有此行');
    root.querySelector('.target')?.classList.remove('target');
    row.classList.add('target');row.scrollIntoView({block:'center'});$('pos').textContent='第 '+n+' 行';
}
function render(t,d){
    const {section,offset,panel}=t;
    if(section==='columns')workflow.reference(t.owner+'.'+t.name,d.rows);
    const heading=el('div',undefined,'row'),title=el('div',undefined,'grow');
    title.append(el('small',t.owner+' / '+t.type,'muted'),el('h2',t.name));
    if(section==='source'&&d.hasMore){
        toolsAppend();
        function toolsAppend(){
            const more=button('接續載入',async()=>{
                const offset=t.offset+d.rows.length;
                const next=await sectionData(t,'source',offset);
                if(!next||current!==t)return;
                d.rows.push(...next.rows);d.hasMore=next.hasMore;d.limitReached=next.limitReached;
                t.panel.replaceChildren();render(t,d);select(t);focusLine(offset+1)
            });
            more.disabled=d.rows.length>=5000;heading.append(more)
        }
    }
    const star=button(favorites.has(t.key)?'★':'☆',()=>{
        if(favorites.has(t.key))favorites.delete(t.key);
        else favorites.set(t.key,item(t.owner,t.row));
        star.textContent=favorites.has(t.key)?'★':'☆';
        if(only)tree();else syncSelection();
    });
    star.title='本次連線收藏';
    const pin=button(t.pin?'取消固定':'固定',()=>{t.pin=!t.pin;t.preview=false;pin.textContent=t.pin?'取消固定':'固定';select(t)});
    t.star=star;t.pinButton=pin;
    heading.classList.add('objectHeading');heading.append(title);title.title=t.owner+'.'+t.name;
    if(d.sections.includes('ddl'))heading.append(button('複製目前 DDL',()=>collectDDL([t],true)));
    if(section==='ddl')heading.append(button('匯出 DDL',()=>exportOptions([t])));
    if(d.rows.length)heading.append(button('建立快照',()=>{if(reviewWorkspace.capture(t,d,ctx.label(),false))note('已建立工作階段快照')}),button('加入比較',()=>joinReview(t,d)));
    if(['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION'].includes(t.type))heading.append(button('程序參數',()=>{exit();ctx.routine(t.owner,t.name)}));
    heading.append(button('比較',()=>snapshot(t,d)),button('＋ AI',()=>ai(t)),button('⋯',()=>actions(t)),el('span',d.item[2],d.item[2]==='VALID'?'good':'bad'),star,pin);
    const identity=el('div',undefined,'objectIdentity');
    identity.append(title,star.previousElementSibling,star,pin);
    heading.prepend(identity);
    const tools=el('div',undefined,'tools'),body=el('div',undefined,'body'),page=el('div');
    page.id='page';body.append(page);panel.append(heading,tools,body);
    for(const s of d.sections){
        const tab=button(detailTabs[s]||labels[s]||s,()=>chooseSection(t,s),s===section?'on':'');
        if(detailTabs[s])tab.title=s==='ddl'?'資料定義語言':labels[s];
        tools.append(tab)
    }
    if(/^PACKAGE( BODY)?$/.test(t.type))tools.append(button(t.type==='PACKAGE'?'開啟 Body':'開啟 Spec',async()=>{
        const objectType=t.type==='PACKAGE'?'PACKAGE BODY':'PACKAGE';
        const res=await read('catalog',{owner:t.owner,objectType,query:t.name,offset:0},'viewer','正在尋找 '+objectType+'… '+t.name);
        if(!res)return;
        const match=res.rows.find(r=>r[0]===t.name);
        if(match)openItem(item(t.owner,match));else note('本頁找不到配對，請用全域搜尋');
    }));
    if(offset)tools.append(button('上一頁',()=>openItem(t,section,offset-100,0,t.term)));
    if(d.hasMore)tools.append(button('下一頁',()=>openItem(t,section,offset+d.rows.length,0,t.term)));
    t.range=(d.rows.length?(offset+1)+'–'+(offset+d.rows.length):'0')+(d.limitReached?' · 已達上限':'');
    if(!d.rows.length){
        page.append(el('p',!d.sections.includes(section)?'此物件或 Profile 不提供此區段，請選擇其他頁籤。':d.ddlStatus==='size_limit'?'超出 DDL 大小限制':d.ddlStatus==='unavailable'?'無法取得 DDL':section==='triggers'?'此資料表沒有可顯示的 Trigger。':'沒有資料','empty'));
        if(section!=='source'||!d.sections.includes('source'))return;
    }
    if(section==='source'&&d.sections.includes('source'))return source(t,d.rows,page,body,tools);
    const table=el('table'),head=table.createTHead().insertRow();
    for(const h of d.headers){const cell=el('th');cell.append(el('span',h,'resize'));head.append(cell)}
    if(['dependencies','dependents','errors'].includes(section))head.prepend(el('th','導覽'));
    const rows=table.createTBody();
    if(section==='relationships'){
        const graph=el('div',undefined,'branches');
        for(const [child,fk,parent,pk] of d.rows){
            const edge=el('div');
            edge.append(button(child+'.'+fk,()=>locate(t.owner,child,'TABLE')),el('span','　N ─────▶ 1　'),button(parent+'.'+pk,()=>locate(t.owner,parent,'TABLE')));
            graph.append(edge)
        }
        page.append(graph)
    }
    d.rows.forEach((r,i)=>{
        const tr=rows.insertRow();tr.id='L'+(offset+i+1);
        if(section==='errors'&&Number(r[0])>0)tr.insertCell().append(button('跳至行 '+r[0],()=>openItem(t,'source',Math.floor((Number(r[0])-1)/100)*100,Number(r[0]))));
        if(section==='dependencies'||section==='dependents')tr.insertCell().append(button('開啟',()=>locate(t.owner,r[0],r[1])));
        for(const v of r){const cell=tr.insertCell();cell.textContent=v??'';cell.style.whiteSpace='pre'}
    });
    const resetColumns=section==='columns'?selectableColumns(t,d,table,heading):null;
    const filter=el('input');filter.type='search';filter.placeholder='搜尋本頁';filter.id='sectionFilter';filter.value=t.filter||'';
    filter.oninput=()=>{
        t.filter=filter.value;resetColumns?.();
        Array.from(rows.rows).forEach((r,i)=>r.hidden=!d.rows[i].join(' ').toUpperCase().includes(filter.value.toUpperCase()))
    };
    const bar=el('div',undefined,'bar deTable');
    bar.append(el('b',detailTabs[section]||labels[section]),el('small',d.rows.length+' 筆','grow'),filter,
        button(options.remember?'✓ 分頁記憶':'偏好設定',preferenceMenu));
    page.append(bar,table);
}
function source(t,rows,page,body,tools){
    const find=el('div'),needle=el('input'),go=el('input'),total=el('small'),code=el('div'),outline=el('div');
    find.id='find';code.id='code';outline.id='outline';needle.id='needle';go.id='go';
    needle.placeholder='搜尋本頁';needle.value=t.term;needle.maxLength=128;
    go.type='number';go.min=1;go.max=1000100;go.placeholder='行號';
    let hits=[],index=-1;
    function paint(){
        t.term=needle.value;index=-1;hits=[];
        code.replaceChildren();code.classList.toggle('wrap',!!t.wrap);
        for(const [n,text] of rows){
            const s=(text||'').replace(/[\r\n]+$/,'');
            const row=el('div',undefined,'line'),span=el('span');
            row.id='L'+n;span.innerHTML=syntax(s,t.term);
            row.append(el('span',n,'ln'),span);code.append(row);
            if(t.term&&s.toUpperCase().includes(t.term.toUpperCase()))hits.push(n);
        }
        total.textContent=t.term?hits.length+' 行':'';
    }
    function move(delta){
        if(!hits.length)return;
        index=index<0?(delta===1?0:hits.length-1):(index+delta+hits.length)%hits.length;
        focusLine(hits[index]);
    }
    function jump(){
        const n=go.valueAsNumber;
        if(!Number.isInteger(n)||n<1||n>1000100)return note('請輸入有效行號');
        const start=Math.floor((n-1)/100)*100;
        if(n>t.offset&&n<=t.offset+rows.length)focusLine(n);else openItem(t,'source',start,n,t.term);
    }
    go.onkeydown=e=>{if(e.key==='Enter')jump()};
    needle.oninput=paint;needle.onkeydown=e=>{if(e.key==='Enter')move(e.shiftKey?-1:1)};
    find.append(needle,button('↑',()=>move(-1)),button('↓',()=>move(1)),total,go,button('跳行',jump));
    body.before(find);page.append(code);body.append(outline);
    const selection=()=>window.getSelection()?.toString().trim()||needle.value.trim();
    find.append(button('到定義',()=>locate(t.owner,selection().split('.').at(-1))),button('找引用',()=>references(selection())));
    const entries=[];
    for(const [n,text] of rows){
        const m=/^\s*(?:CREATE\s+(?:OR\s+REPLACE\s+)?)?(PROCEDURE|FUNCTION|PACKAGE(?: BODY)?)\s+([\w$#".]+)/i.exec(text);
        if(m)entries.push({n,name:m[2],kind:m[1].toUpperCase()})
    }
    outline.hidden=!entries.length;
    if(entries.length){
        const grip=el('div'),q=el('input'),filter=el('select'),list=el('div'),bar=el('div');
        grip.id='outlineGrip';grip.tabIndex=0;grip.title='拖曳或按方向鍵調整大綱闊度';
        grip.setAttribute('role','separator');grip.setAttribute('aria-label','調整程序大綱');outline.before(grip);
        const size=w=>{
            w=Math.round(Math.min(460,Math.max(240,w||310)));
            outline.style.width=w+'px';
            try{localStorage.setItem('odms.outline.width',String(w))}catch{}
        };
        try{size(Number(localStorage.getItem('odms.outline.width')))}catch{size(310)}
        grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);grip.onpointermove=x=>size(body.getBoundingClientRect().right-x.clientX)};
        grip.onlostpointercapture=()=>grip.onpointermove=null;
        grip.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();size(outline.offsetWidth+(e.key==='ArrowLeft'?12:-12))}};
        q.placeholder='搜尋程序名稱';q.type='search';q.setAttribute('aria-label',q.placeholder);
        for(const v of ['全部類型','Function','Procedure'])filter.add(new Option(v));
        filter.setAttribute('aria-label','大綱類型');bar.className='outlineActions';
        outline.append(el('b','程序大綱 · 已載入'),q,filter,list,bar);
        let selected=entries.find(x=>!x.kind.startsWith('PACKAGE'))||entries[0];
        function renderOutline(){
            const shown=entries.filter(x=>x.name.toUpperCase().includes(q.value.trim().toUpperCase())&&(!filter.selectedIndex||x.kind===filter.value.toUpperCase()));
            if(!shown.includes(selected))selected=shown[0];
            list.replaceChildren();bar.replaceChildren();
            if(!selected){list.textContent='沒有符合的程序';return}
            for(const x of shown){
                const b=button('',()=>{selected=x;focusLine(x.n);renderOutline();list.children[shown.indexOf(x)].focus({preventScroll:true})});
                if(!x.kind.startsWith('PACKAGE'))b.oncontextmenu=e=>{e.preventDefault();memberActions(t,x,entries,rows)};
                b.title=x.name;b.className='symbol'+(selected===x?' on':'');
                b.append(el('strong',x.kind.startsWith('PACKAGE')?'PKG':x.kind[0]),el('span',x.name),el('small',String(x.n)));list.append(b)
            }
            const {n,name,kind}=selected;
            if(kind.startsWith('PACKAGE'))return;
            const lookup=batch=>{exit();ctx.routine(t.owner,t.name,name.split('.').at(-1),batch)};
            bar.append(button('更多操作',()=>memberActions(t,selected,entries,rows)),button('查看參數',()=>lookup(false)),button('送至批次處理',()=>lookup(true)),button('＋ AI 片段',()=>{
                const end=Number(entries[entries.indexOf(selected)+1]?.n||Number(rows.at(-1)[0])+1)-1;
                if(confirm('只選取已載入第 '+n+'–'+end+' 行。依大綱分段，可能不完整，請審閱。'))ai(t,{start:Number(n),end})
            }))
        }
        q.oninput=filter.onchange=renderOutline;renderOutline()
    }
    tools.append(button('折行',()=>{t.wrap=!t.wrap;code.classList.toggle('wrap',t.wrap)}),
        button('複製本頁',async()=>{
            try{await navigator.clipboard.writeText(rows.map(r=>(r[1]||'').replace(/[\r\n]+$/,'')).join('\n'));if($('shell'))note('已複製本頁')}
            catch{if($('shell'))note('請選取文字手動複製')}
        }));
    paint();
}
const modes={'物件':null,'欄位':'column','原始碼':'source','狀態':'status'};
async function batch(){
    if(ctx.busy()||!search)return;
    const s=search,table=el('table'),head=table.createTHead().insertRow();
    for(const h of ['物件','類型','符合位置','內容'])head.append(el('th',h));
    const rows=table.createTBody();
    $('results').replaceChildren();$('more').hidden=true;
    // Bound empty scans too. Each continuation resumes the current owner and mode.
    for(let i=0;i<6&&s.jobs.length&&rows.rows.length<100;i++){
        const task=s.jobs[0],{owner,mode,offset}=task;
        const d=await read('catalog',{owner,query:s.query,searchMode:modes[mode],offset},
            'results','搜尋中… '+owner+' · '+mode+' · 第 '+(offset/100+1)+' 頁');
        if(search!==s||!$('shell'))return;
        if(!d)break;
        if(d.restricted)s.restricted=true;
        if(d.limitReached)s.limit=true;
        for(const row of d.rows){
            const obj=item(owner,row),tr=rows.insertRow(),line=Number(row[7]||0);
            const section=mode==='原始碼'?'source':mode==='欄位'?'columns':undefined;
            const open=()=>openItem(obj,section,line?100*Math.floor((line-1)/100):0,line,s.query);
            tr.dataset.hit='';tr.onclick=open;
            tr.insertCell().append(button(owner+'.'+obj.name,null));
            for(const v of [obj.type,mode+(line?' · '+line:''),row[8]||row[2]])tr.insertCell().textContent=v;
        }
        if(d.hasMore)task.offset+=100;else s.jobs.shift();
    }
    $('results').replaceChildren(table);
    $('more').hidden=!s.jobs.length;
    $('count').textContent=rows.rows.length+' 筆'+(s.jobs.length?' · 尚有範圍未查':' · 完成')+(s.restricted?' · 原始碼受限':'')+(s.limit?' · 達上限':'');
    $('results').scrollTop=0;
}
function dock(open){
    $('bottom').classList.toggle('closed',!open);
    $('toggle').textContent=open?'收合':'展開';
}
function setTreeHidden(hidden){
    $('shell').classList.toggle('hide',hidden);
    $('menu').setAttribute('aria-expanded',String(!hidden));
}
function show(docked=false){
    dialog.classList.toggle('inWorkspace',docked);
    if(!dialog.open){if(docked)dialog.show();else dialog.showModal()}
    if($('shell'))return;
    root.append(document.getElementById('databaseTemplate').content.cloneNode(true));
    root.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i));
    schemas=ctx.owners();$('profile').textContent=ctx.label();
    for(const o of schemas)$('scope').append(new Option(o,o));
    $('scope').options[0].textContent='全部已載入 Schema';
    if(docked)dock(false);
    $('help').onclick=exit;
    $('quick').before(button('←',()=>historyMove(-1)),button('→',()=>historyMove(1)),button('最近',()=>{
        const recent=[...new Map(trail.map(x=>[x.key,x])).values()].reverse();
        popup('最近物件',...recent.map(x=>button(x.owner+'.'+x.name,()=>{clearTools();openItem(x)})))
    }));
    $('menu').onclick=()=>setTreeHidden(!$('shell').classList.contains('hide'));
    explorerSetup();
    $('fav').onclick=()=>{selectedOnly=false;only=!only;tree()};
    $('fold').onclick=()=>root.querySelectorAll('details').forEach(g=>g.open=false);
    $('filter').onkeydown=e=>{if(e.key==='Enter')tree()};
    $('filter').onsearch=tree;
    $('toggle').onclick=()=>dock($('bottom').classList.contains('closed'));
    $('quick').onclick=()=>{dock(true);$('q').focus();$('q').select()};
    $('more').onclick=batch;
    for(const id of ['q','scope','kind'])$(id).oninput=()=>{
        if(job?.area==='results'){stop();note('已取消先前搜尋')}
        search=null;$('more').hidden=true;$('count').textContent='';$('results').replaceChildren();
    };
    $('searchbar').onsubmit=e=>{
        e.preventDefault();
        const query=$('q').value.trim();
        if(!query||ctx.busy()||/[\x00-\x1f\x7f-\x9f]/.test(query))return note('請核對搜尋字串或等候查詢完成');
        const owners=$('scope').value?[$('scope').value]:schemas;
        const kinds=$('kind').value?[$('kind').value]:Object.keys(modes);
        search={query,jobs:owners.flatMap(owner=>kinds.map(mode=>({owner,mode,offset:0})))};
        batch();
    };
    for(const axis of ['x','y']){
        const g=$(axis),x=axis==='x';
        const size=n=>$('shell').style.setProperty(x?'--tree':'--panel',(x?Math.max(215,Math.min(480,n,innerWidth-490)):Math.max(132,Math.min(innerHeight*.36,n)))+'px');
        try{const v=Number(localStorage.getItem('odms.explorer.'+axis));if(v>0)size(v)}catch{}
        const remember=()=>{try{localStorage.setItem('odms.explorer.'+axis,String(x?$('tree').offsetWidth:$('bottom').offsetHeight))}catch{}};
        g.onpointerup=remember;g.addEventListener('keyup',remember);
        g.onpointerdown=e=>{g.setPointerCapture(e.pointerId);if(!x)dock(true)};
        g.onpointermove=e=>{if(g.hasPointerCapture(e.pointerId))size(x?e.clientX-dialog.getBoundingClientRect().left:innerHeight-e.clientY-28)};
        g.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();size((x?$('tree').offsetWidth:$('bottom').offsetHeight)+(['ArrowRight','ArrowUp'].includes(e.key)?16:-16))}};
    }
    tree();select(null);note('選擇類型以載入物件');
}
dialog.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();if(overlay)clearTools();else if(selectedObjects.size&&($('tree').contains(root.activeElement)||selectedObjects.size>1))clearSelection();else exit();return}
    if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();historyMove(e.key==='ArrowLeft'?-1:1);return}
    if(!e.ctrlKey)return;
    const k=e.key.toLowerCase();
    const target=k==='f'?(e.shiftKey?'quick':'needle'):k==='g'?'go':null;
    if(target&&$(target)){e.preventDefault();if(target==='quick')$('quick').click();else $(target).focus()}
};
return {show,reset};
}
