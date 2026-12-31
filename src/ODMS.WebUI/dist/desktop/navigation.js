'use strict';
(()=>{
const get=id=>document.getElementById(id),hit=id=>get(id).click(),body=document.body,ui=get('ui'),stage=get('stage'),home=get('commands'),intro=get('intro');

const paths={
 db:'M3 6a9 4 0 1 0 18 0A9 4 0 1 0 3 6v12a9 4 0 0 0 18 0V6M3 12a9 4 0 0 0 18 0',
 house:'M3 10l9-8 9 8v11h-7v-7h-4v7H3Z',menu:'M3 6h18M3 12h18M3 18h18',grid:'M3 4h18v16H3zM3 10h18M9 10v10M15 10v10M3 15h18',
 code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',check:'M4 4h16v16H4zM8 12l3 3 6-7',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6M9 16h6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2',ai:'M10 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 2v6M16 5h6',
 gear:'M3 6h5m4 0h9M3 18h9m4 0h5M8 3h4v6H8zM12 15h4v6h-4z',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v1',next:'M9 5l7 7-7 7',plus:'M12 4v16M4 12h16',link:'M9 8l3-3a5 5 0 0 1 7 7l-3 3M15 16l-3 3a5 5 0 0 1-7-7l3-3M8 16l8-8',folder:'M2 5h8l2 3h10v12H2z',copy:'M8 8h13v13H8zM4 16H2V2h14v2',upload:'M12 16V3M6 9l6-6 6 6M3 16v5h18v-5'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
const sections=[['start','工作首頁','house'],'資料庫開發',['explore','Database Explorer','db'],['generator','SQL Generator','code'],['browse','比較與快照','grid'],['editor','SQL 編輯器','file'],['ai','AI Context','ai'],'資料維護',['batch','批次處理','grid'],['results','結果分析','grid'],['audit','核對與日誌','check'],['view','核准 View 查詢','search'],'資源管理',['templates','範本庫','folder'],['connection','連線管理','link'],'驗收與診斷',['visual','視覺基準','grid'],['evidence','驗收中心','check'],['lab','測試實驗室','gear'],'系統管理',['dev','開發指南','info'],['settings','偏好設定與工具','gear']];
const dev=createDevelopment(stage,go,library);
// Keep only the initial, empty form's settings. Draft values stay in this workspace.
const policyFields=['targetEnv','caseId','tx','failMode','ruleParam','ruleValue','keyCol','noRuleAck','allowDup','commitAck','batchOutput','batchFormat'];
function policyState(){
 return JSON.stringify(policyFields.map(id=>{
    const input=get(id);return input?.type==='checkbox'?input.checked:input?.value
 }))
}
const initialPolicy=policyState();
function batchChanged(){
 return !!(S.params.length||get('proc').value||policyState()!==initialPolicy)
}
window.odmsHasDrafts=()=>!!(batchChanged()||window.dirtyChecks28||window.review19Dirty||window.odmsWorkbench?.dirty||acceptanceDesk.dirty||reviewWorkspace.dirty||dev.hasDrafts()||S.rows.length||get('paste').value||get('objectSqlText')?.value);
const density=get('density');
function applyDensity(){
 body.classList.toggle('largeType',density.selectedIndex===3);
 body.classList.toggle('dense',density.selectedIndex===1);
 body.classList.toggle('focused',density.selectedIndex===2);
 try{localStorage.setItem('odms.density.v1',String(density.selectedIndex))}catch{}
}
density.add(new Option('大字'));try{const v=Number(localStorage.getItem('odms.density.v1'));density.selectedIndex=[1,3].includes(v)?v:0}catch{}
density.onchange=applyDensity;applyDensity();
document.addEventListener('keydown',e=>{
 if(e.key==='F8'&&!document.querySelector('dialog:modal')){e.preventDefault();density.selectedIndex=density.selectedIndex===2?0:2;applyDensity()}
});
const transfer=el('button','送至產生器','small');transfer.onclick=dev.fromBatch;get('rangeToggle').after(transfer);
const settings=el('details'),summary=el('summary','匯入選項');
get('drop').after(settings);settings.append(summary,get('encoding').closest('.grid2'));
new MutationObserver(()=>{if(!get('sheetWrap').hidden)settings.open=true}).observe(get('sheetWrap'),{attributes:true,attributeFilter:['hidden']});
get('preview').addEventListener('dblclick',e=>{
 const c=e.target.closest('td');
 if(!c||c.cellIndex<2||S.pending||S.importFailed)return;
 const r=S.rows.find(r=>String(r.line)===c.parentNode.cells[1].textContent);
 if(!r)return;
 const i=c.cellIndex-2,v=prompt('修改 '+S.headers[i],r.values[i]);
 if(v===null||v===r.values[i])return;
 if(v.length>LIMIT.text)return alert('超出欄位長度上限');
 r.values[i]=v;invalidate();renderData()
});
get('preview').title='按兩下資料格修改，修改後需重新驗證';
window.addEventListener('beforeunload',e=>{if(batchChanged()||S.rows.length||get('paste').value){e.preventDefault();e.returnValue=''}});
// Keep the original handlers and native file picker.
const more=el('details',undefined,'mappingMore');
more.append(el('summary','更多'));
const choices=el('div');
get('metaBtn').after(more);
more.append(choices);
choices.append(get('saveTemplate'),get('loadTemplate'));
get('metaBtn').classList.remove('primary');
get('metaBtn').classList.add('mappingPaste');
const guide=el('section',undefined,'mappingGuide');
const guideActions=el('div',undefined,'actions');
guide.append(el('h3','選擇 Procedure 或 Function'),el('p','搜尋 DB 程序或貼上定義。類型會隨定義自動判別。','hint'),guideActions);
get('procedure').querySelector('.panel-head').after(guide);
const narrowActions=matchMedia('(max-width:1120px)');
function arrangeActions(){
 more.open=false;
 const empty=!S.params.length&&!get('proc').value.trim();
 guide.hidden=!empty;
 const search=get('dbExplore'),paste=get('metaBtn');
 search.classList.toggle('primary',empty);
 if(empty){
    guideActions.append(search,paste);
 }else{
    get('libraryBtn').before(search);
    if(narrowActions.matches)choices.prepend(paste);
    else more.before(paste);
 }
}
narrowActions.addEventListener('change',arrangeActions);arrangeActions();
document.addEventListener('odms-mapping-state',arrangeActions);
get('proc').addEventListener('input',()=>{if(guide.hidden!==!!(S.params.length||get('proc').value.trim()))arrangeActions()});
document.addEventListener('click',e=>{if(!more.querySelector('summary').contains(e.target))more.open=false});
more.onkeydown=e=>{if(e.key==='Escape'){more.open=false;more.firstChild.focus()}};
const fixed=el('div',undefined,'batchActions');document.body.append(fixed);
new ResizeObserver(()=>body.style.setProperty('--action-clearance',(fixed.offsetHeight+18)+'px')).observe(fixed);
get('topStatus').setAttribute('role','status');
document.addEventListener('odms-generate',e=>dev.create(e.detail));
document.addEventListener('odms-editor-draft',e=>{if(typeof e.detail==='string')dev.put(e.detail,'Explorer SQL')});
document.addEventListener('odms-route',e=>go(e.detail));

const standard28=['start','connection','explore','browse','editor','generator','ai','batch','results','audit','templates'];
const startup28=['start','connection','editor','generator','batch','templates'];
const preferencesKey='odms.preferences.v28';
const label28=k=>k==='about'?'更新歷史':sections.find(x=>x[0]===k)?.[1]||k;
let order28=standard28.slice(),first28='start',fromGuide=false;
function valid28(p){
 return p&&p.version===1&&Array.isArray(p.order)&&p.order.length===standard28.length&&standard28.every(k=>p.order.includes(k))&&
 startup28.includes(p.start)&&[0,1,3].includes(p.density)&&[0,1,2].includes(p.layout)
}
try{
 const p=JSON.parse(localStorage.getItem(preferencesKey));
 if(valid28(p)){order28=p.order;first28=p.start}
}catch{}
const pop28=el('dialog',undefined,'tools28');pop28.id='menu28';document.body.append(pop28);
const action28=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b};
const row28=(...children)=>{const r=el('div',undefined,'cmRow');r.append(...children);return r};
function sidebar28(){
 const side=get('side');
 side.innerHTML='<div class="brand">'+icon('db')+'<span>ODMS</span></div>';
 order28.forEach((key,i)=>{
    if([1,4,7,10].includes(i)&&order28.every((v,n)=>standard28[n]===v))side.append(el('div',({1:'資料庫',4:'SQL 開發',7:'資料維護',10:'資源管理'})[i],'groupLabel'));
    const b=el('button'),x=sections.find(a=>a[0]===key);
    b.dataset.go=key;b.title=x[1];b.innerHTML=icon(x[2]);b.append(el('span',x[1]));
    b.setAttribute('aria-label',b.title);side.append(b)
 });
 side.append(el('div',undefined,'spacer'));
 const tools=action28('',()=>menu28('tools'));
 tools.id='tools28';tools.title='工具與說明';tools.innerHTML=icon('gear')+'<span>工具與說明</span>';
 tools.setAttribute('aria-label',tools.title);
 side.append(tools,el('div','v'+get('aboutDialog').dataset.version+' · 唯讀','version'))
}
sidebar28();
function menu28(k){
 body.classList.remove('openNav');
 const close=action28('關閉',()=>pop28.close());
 const link=key=>{
    const b=action28(label28(key),()=>{pop28.close();go(key)});b.dataset.page=key;return b
 };
 const settingsPage=k==='settings';
 pop28.replaceChildren(row28(el('h2',k==='tools'?'工具與說明':settingsPage?'偏好設定':label28(k)),el('span',undefined,'spacer'),close));
 if(k==='tools'){
    pop28.append(el('h3','常用工具'),row28(...['settings','dev','about','connection','view'].map(link)),
       el('h3','驗收與診斷'),row28(...['evidence','visual','lab'].map(link)));
    if(window.openChecks28)pop28.append(row28(action28('Phase 2J 走查',()=>{pop28.close();window.openChecks28()})))
 }else if(!settingsPage){
    pop28.append(el('h3','新增或切換連線'),el('p','在連線管理建立停用草稿，檢查後匯出交管理員核准。匯入核准檔案，再選擇連線並於原生視窗驗證。每個工作區獨立保留物件與 SQL 分頁。'),
        row28(link('connection'),action28('開啟物件樹',()=>{pop28.close();fromGuide=true;go('explore');fromGuide=false})),
        el('h3','比較兩個環境'),el('p','在來源 Explorer 選擇完整的欄位、DDL、索引、限制、原始碼或程序參數並加入比較。分享 A 後切換工作區，在目標加入同名同類物件的相同區段，再按比對並核對兩端。'),row28(link('browse'),link('ai')),
        el('h3','快速鍵'),el('p','Ctrl + K 搜尋功能　·　F8 專注模式　·　Ctrl + Shift + F 搜尋物件'))
 }else{
    const select=(arr,index)=>{const n=el('select');arr.forEach(v=>n.add(new Option(v)));n.selectedIndex=index;return n};
    const field=(t,n)=>{const l=el('label',t);l.append(n);return l};
    const start=select(startup28.map(label28),startup28.indexOf(first28)),size=select(['標準','緊湊','大字'],[0,1,3].indexOf(density.selectedIndex===2?0:density.selectedIndex)),layout=select(['自動布局','單欄檢視','並排檢視'],layoutMode);
    let order=order28.slice();
    const list=el('div',undefined,'order28'),feedback=el('p');
    function draw(){
        list.replaceChildren();
        order.forEach((v,i)=>{
            const r=row28(el('span',label28(v)),el('span',undefined,'spacer'));
            for(const d of [-1,1]){
                const direction=d===1?'下移':'上移';
                const b=action28(direction,()=>{[order[i],order[i+d]]=[order[i+d],order[i]];draw();list.children[i+d].querySelector('button:not(:disabled)')?.focus()});
                b.disabled=!order[i+d];b.setAttribute('aria-label',label28(v)+direction);r.append(b)
            }
            list.append(r)
        })
    }
    function stageOptions(p){
        if(!valid28(p))throw Error();
        start.selectedIndex=startup28.indexOf(p.start);size.selectedIndex=[0,1,3].indexOf(p.density);layout.selectedIndex=p.layout;order=p.order.slice();draw()
    }
    function backup(){return {version:1,start:startup28[start.selectedIndex],density:[0,1,3][size.selectedIndex],layout:layout.selectedIndex,order}}
    const load=el('input');load.type='file';load.accept='.json';load.hidden=true;
    load.onchange=async()=>{
        const f=load.files[0];if(!f)return;
        try{if(f.size>16384)throw Error();stageOptions(JSON.parse(await f.text()));feedback.textContent='已載入預覽，按套用才會儲存。'}
        catch{feedback.textContent='無效的偏好設定，未套用。'}
        finally{load.value=''}
    };
    const apply=action28('套用',()=>{
        const p=backup();
        if(!valid28(p))return;
        try{
            localStorage.setItem(preferencesKey,JSON.stringify(p));
            localStorage.setItem('odms.batch.layout.v2',String(p.layout))
        }catch{feedback.textContent='無法寫入本機設定。';return}
        first28=p.start;order28=order;density.selectedIndex=p.density;applyDensity();
        layoutMode=p.layout;if(screen==='batch')batch(step);
        sidebar28();highlight(screen);syncNav();pop28.close()
    });
    apply.className='primary';
    draw();
    pop28.append(row28(field('啟動頁面',start),field('顯示密度',size),field('批次布局',layout)),el('h3','導覽順序'),list,
        el('p','僅備份這些介面設定。其他已開啟工作區保留原布局。'),load,row28(
          action28('匯出設定',()=>downloadText('ODMS-preferences.json',JSON.stringify(backup(),null,2),'application/json')),
          action28('匯入設定',()=>load.click()),action28('還原預設',()=>stageOptions({version:1,start:'start',order:standard28,density:0,layout:0})),el('span',undefined,'spacer'),apply),
        feedback,el('h3','Windows 原生工具'),el('p','設定 → Connection Profile Manager、原則與設定目錄。工具 → 離線 SQL Studio、Connection Profile Generator、Execution Journal Viewer。'),row28(link('connection'),link('templates'),link('about')))
 }
 if(!pop28.open)pop28.showModal()
}
get('navBtn').innerHTML=icon('menu');get('look').innerHTML=icon('search')+'<span>搜尋功能</span><kbd>Ctrl K</kbd>';get('about2').innerHTML=icon('info');
const nav=get('navBtn');
// Compact navigation is transient. Preserve the user's wide-screen preference.
let compactExpanded=false;
for(const button of get('side').querySelectorAll('button'))button.setAttribute('aria-label',button.title);
function syncNav(){
 const compact=innerWidth>740&&innerWidth<=1120;
 body.classList.toggle('autoRail',compact&&!compactExpanded);
 body.classList.toggle('pinRail',compact&&compactExpanded);
 const mobile=innerWidth<=740;
 nav.setAttribute('aria-expanded',String(mobile?body.classList.contains('openNav'):compact?compactExpanded:!body.classList.contains('rail-collapsed')));
 nav.setAttribute('aria-controls','side');
}
nav.onclick=()=>{
 if(density.selectedIndex===2){density.selectedIndex=0;applyDensity();return}
 if(innerWidth<=740)body.classList.toggle('openNav');
 else if(innerWidth<=1120)compactExpanded=!compactExpanded;
 else hit('desktopRailToggle');
 syncNav();
};
window.addEventListener('resize',()=>{body.classList.remove('openNav');syncNav()});
syncNav();
get('about2').onclick=()=>hit('aboutOpen');
get('signal').onclick=()=>document.dispatchEvent(new Event('odms-connection-menu'));
const commands=[
 ['visual','視覺基準'],['evidence','驗收中心'],['lab','測試實驗室'],
 ['generator','SQL Generator 快速範本與資料庫輔助'],['editor','SQL 編輯器與草稿'],['view','核准 View 查詢'],['sqlTemplates','SQL 範本庫'],
 ['start','工作首頁'],['s0','匯入與選取 Excel / CSV'],['file','快速匯入檔案'],['s1','參數映射'],['s2','執行策略'],['s3','SQL 預覽'],['results','結果分析'],
 ['validate','資料驗證'],['templates','範本庫'],['dev','開發指南 · 資料庫開發'],['connection','連線管理、程序與 View 查詢'],
 ['explore','Database Explorer 物件樹與原始碼搜尋'],['browse','比較與快照'],['classic','進階物件清單與 DDL'],['ai','AI Context Export'],
 ['audit','核對與日誌'],['check','Pre / Post-check SQL'],['csv','比對前後 CSV'],['log','匯入執行日誌'],
 ['settings','偏好設定與工具 · Profile Manager / Generator、離線 SQL Studio、Journal Viewer'],['about','版本與更新歷史']
];
const input=get('findCommand'),list=get('commandList');
function matches(){
 list.replaceChildren();
 for(const [key,name] of commands){
  if(!name.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
  const button=el('button',name);
  button.onclick=()=>{home.close();go(key)};
  list.append(button);
 }
 if(!list.children.length)list.textContent='沒有符合的功能';
}
input.oninput=matches;
input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();list.querySelector('button')?.click()}};
function palette(){
 if(document.querySelector('dialog:modal'))return;
 input.value='';matches();home.showModal();input.focus();
}
get('look').onclick=palette;
get('closeCommands').onclick=()=>home.close();
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();palette()}
 if(e.key==='Escape'){body.classList.remove('openNav');syncNav()}
});
const act=(key,i,name,sub)=>'<button class="act" data-go="'+key+'"><span>'+icon(i)+'</span><div><strong>'+name+'</strong><small>'+sub+'</small></div>'+icon('next')+'</button>';
const btn=(key,name,cls='')=>'<button data-go="'+key+'" class="'+cls+'">'+name+'</button>';
const box=(title,items,right='')=>'<div class="box"><div class="sectiontop"><h2>'+title+'</h2><div class="spacer"></div>'+right+'</div>'+items+'</div>';
const tip=text=>'<div class="tip">'+icon('info')+'<div>'+text+'</div></div>';
const title=(name,sub,actions='')=>{intro.innerHTML='<div class="hrow"><div><h1>'+name+'</h1><p>'+sub+'</p></div><span class="spacer"></span>'+actions+'</div>'};
const cols=(a,b)=>'<div class="cols"><div class="stack">'+a+'</div><div class="stack">'+b+'</div></div>';
const tags=['匯入與選取','參數映射','執行策略','驗證與 SQL'];
let screen='start',step=0,split=!body.classList.contains('dock-collapsed');
const illustration='<svg viewBox="0 0 230 212" aria-hidden="true"><defs><linearGradient id=a><stop stop-color="#0d857f"/><stop offset=".6" stop-color="#32c3a9"/><stop offset="1" stop-color="#128e88"/></linearGradient><pattern id=p width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#a2d9ce"/></pattern></defs><rect width="230" height="212" fill="url(#p)"/><path d="M12 145L114 91 218 145 114 201Z" fill="#b7e5db"/><path d="M12 137L114 83 218 137 114 193Z" fill="#fff" stroke="#8bd3c7"/><path d="M18 80V56L117 10 211 55V120" fill="none" stroke="#4eb2a5" stroke-dasharray="4 4"/>'+[102,73,44].map(y=>'<g transform="translate(60 '+y+')"><path d="M0 20V48A54 20 0 0 0 108 48V20" fill="url(#a)"/><ellipse cx="54" cy="20" rx="54" ry="20" fill="#80e2cc" stroke="#e6fff9" stroke-width="2"/><circle cx="18" cy="49" r="3" fill="white"/></g>').join('')+'<g transform="translate(5 85) skewY(14)"><rect width="70" height="49" rx="6" fill="#faffff" stroke="#75c5ba"/><path stroke="#167977" stroke-width="4" d="M11 12H57M11 23H37M11 34H48"/></g><circle cx="177" cy="131" r="25" fill="#163f51" stroke="white" stroke-width="4"/><path d="M166 131l8 8 15-17" fill="none" stroke="#76e9ca" stroke-width="5"/></svg>';
function welcome(){
 title('工作首頁','從目前批次繼續，或瀏覽資料庫物件。',S.rows.length?btn('sample','載入範例')+btn('batch','繼續批次','go'):'');
 const stats='<div class="numbers">'+[['資料列',S.rows.length],['已選取',S.selected.size],['已定義參數',S.params.length]].map(a=>'<div><small>'+a[0]+'</small><strong>'+a[1]+'</strong></div>').join('')+'</div>';
 const path=tags.map((name,i)=>'<button class="path" data-go="s'+i+'"><b>'+(i+1)+'</b><div><strong>'+name+'</strong><small>'+['檔案、貼上或手動選取資料列','檢查來源欄位與 OUT 參數','設定回傳碼和交易處理方式','檢查資料、審閱及匯出腳本'][i]+'</small></div>'+icon('next')+'</button>').join('');
 const empty='<section class="box rcHero"><div><strong>ODMS　/　目前批次</strong><h2>建立第一個批次</h2><p id="liveRows">尚未匯入資料。從 Excel 貼上資料，逐步完成參數映射與 SQL 預覽。</p><div class="rowline">'+btn('quickPaste',icon('copy')+'貼上資料','go')+btn('sample','載入範例')+'</div></div>'+illustration+'</section>';
 const current=box('目前批次',stats+'<div class="tablebox" id="liveRows"></div><div class="rowline pad"><small id="srcName"></small><span class="spacer"></span>'+btn('s0','編輯資料','link')+btn('s1','設定映射 '+icon('next'),'go')+'</div>','<span class="tag">'+(S.generated?'已有 SQL':'尚未產生 SQL')+'</span>');
 stage.innerHTML=cols((S.rows.length?current:empty)+box('常用操作',act('explore','db','Database Explorer','搜尋物件、欄位、原始碼和狀態')+act('generator','code','SQL Generator','將表格轉為 SQL 預覽')+act('templates','folder','範本庫','重用程序與映射設定')+act('csv','copy','比對前後 CSV','依鍵值查看新增、刪除及變更')),box('批次流程',path)+tip('首頁最多預覽前 6 列及 5 欄。選取會同步至批次處理，變更選取後需重新驗證。只產生 SQL，不直接執行。'));
 if(!S.rows.length)return;
 get('srcName').textContent=get('fileName').textContent;
 const table=document.createElement('table'),head=table.createTHead().insertRow(),rows=table.createTBody();
 const label=['選取',...S.headers.slice(0,5)];label.forEach(s=>{const th=document.createElement('th');th.textContent=s;head.append(th)});
 S.rows.slice(0,6).forEach((r,i)=>{const tr=rows.insertRow(),check=document.createElement('input');check.type='checkbox';check.checked=S.selected.has(i);check.disabled=S.pending||S.importFailed;check.setAttribute('aria-label','選取第 '+(i+1)+' 列');check.onchange=()=>{check.checked?S.selected.add(i):S.selected.delete(i);renderData();invalidate();welcome()};tr.insertCell().append(check);r.values.slice(0,5).forEach(v=>tr.insertCell().textContent=String(v??'').slice(0,160))});
 if(S.rows.length)get('liveRows').append(table);else get('liveRows').innerHTML='<div class="pad">尚未匯入資料。請選擇檔案或載入範例。</div>';
}
let layoutMode=0;
try{
 const v=localStorage.getItem('odms.batch.layout.v2');
 if(v==='1'||v==='2')layoutMode=Number(v);
 else if(v===null){
    const saved=JSON.parse(localStorage.getItem('odms.desktop.layout.v1')||'null');
    if(saved?.dock)layoutMode=1;
    else if(saved?.width&&saved.width!==38)layoutMode=2
 }
}catch{}
function chooseLayout(v){
 layoutMode=v;
 try{localStorage.setItem('odms.batch.layout.v2',String(v))}catch{}
 batch(step)
}
function applyBatchLayout(){
 const empty=!S.rows.length;
 split=layoutMode===2||(!layoutMode&&!empty);
 body.classList.toggle('split',split);
 body.classList.toggle('emptyBatch',empty);
 body.classList.toggle('autoBatch',!layoutMode);
 const main=document.querySelector('main');
 let width=[25,35,40,70][step];
 try{
    const saved=Number(localStorage.getItem('odms.batch.step.'+step));
    if(saved>=22&&saved<=75)width=saved;
    else if(layoutMode===2){
        const prior=JSON.parse(localStorage.getItem('odms.desktop.layout.v1')||'null')?.width;
        if(Number.isFinite(prior)&&prior!==38&&prior>=30&&prior<=55)width=prior
    }
 }catch{}
 main.style.setProperty('--auto-width',width+'%');
 body.dataset.step=String(step);
 if(layoutMode&&step!==3&&split===body.classList.contains('dock-collapsed'))hit('desktopDockOpen');
 if(get('batchToggle'))get('batchToggle').textContent=split?'單欄檢視':'並排結果';
 if(get('batchNext'))get('batchNext').disabled=step===0&&(empty||!S.selected.size||S.pending||S.importFailed)
}
// Delegate edits to the paged preview, preserving multiline values and invalidating stale reviews.
const preview=get('preview');
function editCell(cell){
 if(!cell||cell.cellIndex<2||S.pending||S.importFailed||cell.firstElementChild)return;
 const tr=cell.parentNode,column=cell.cellIndex-2;
 const record=S.rows.find(r=>r.line===Number(tr.cells[1].textContent));
 if(!record||column>=record.values.length)return;
 const old=record.values[column],field=el('textarea');
 field.setAttribute('aria-label',record.line+' · '+S.headers[column]);
 field.rows=2;field.value=old;
 field.oninput=()=>{
    record.values[column]=field.value;invalidate()
 };
 field.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Escape'){record.values[column]=old;invalidate()}
    else if(e.key!=='Enter'||e.shiftKey)return;
    e.preventDefault();e.stopPropagation();field.blur();cell.focus()
 };
 field.onblur=()=>{
    const value=record.values[column];cell.title=value;
    cell.textContent=value.length>160?value.slice(0,160)+'…':value
 };
 cell.replaceChildren(field);field.focus();field.select()
}
preview.addEventListener('click',e=>editCell(e.target.closest('td')));
preview.addEventListener('keydown',e=>{if(e.target.matches('td')&&e.key==='Enter'){e.preventDefault();editCell(e.target)}});
installBatchPaste(()=>screen==='batch'&&step===0&&!document.querySelector('dialog[open]'));
new MutationObserver(()=>{if(screen==='batch')applyBatchLayout()}).observe(get('selCount'),{childList:true});
document.addEventListener('odms-resize-batch',e=>{
 if(screen!=='batch')return;
 const key='odms.batch.step.'+step;
 try{if(e.detail==null)localStorage.removeItem(key);else localStorage.setItem(key,String(e.detail))}catch{}
 applyBatchLayout()
});
function batch(n){
 step=n;screen='batch';body.classList.remove('ai-page','object-page');body.classList.add('work');body.classList.toggle('result',n===3);
 document.querySelector('[data-page="'+(['data','procedure','policy'][Math.min(n,2)])+'"]').click();
 if(n===3)hit(S.generated?'dockTab-output':'dockTab-validation');
 title('批次處理','',btn('split','並排結果'));
 const toggle=intro.querySelector('[data-go=split]');toggle.id='batchToggle';
 const select=el('select');select.setAttribute('aria-label','批次布局');
 ['自動布局','單欄檢視','並排檢視'].forEach(s=>select.add(new Option(s)));select.selectedIndex=layoutMode;
 select.onchange=()=>chooseLayout(select.selectedIndex);toggle.before(select);
 stage.innerHTML='<div class="box steps">'+tags.map((t,i)=>btn('s'+i,'<b>'+(i+1)+'</b>'+t,i===step?'active':'')).join('')+'</div>';
 const validate=get('validateBtn'),generate=get('genBtn');
 fixed.replaceChildren(el('span','步驟 '+(n+1)+' / 4　·　僅預覽'),el('div',undefined,'spacer'),get('topStatus'));
 if(n){const back=el('button','上一步');back.onclick=()=>go('s'+(n-1));fixed.append(back)}
 validate.textContent=n===2?'驗證資料':'檢查資料';validate.classList.toggle('primary',n===2);
 generate.textContent=n===3?'產生 SQL':'快速產生 SQL';generate.classList.toggle('primary',n===3);
 fixed.append(validate,generate);
 if(n<2){
    const next=el('button','下一步 →','primary');next.id='batchNext';next.onclick=()=>{if(batchStudio.check(n))go('s'+(n+1));else hit('dockTab-validation')};fixed.append(next)
 }
 batchStudio.step(n);applyBatchLayout()
}
function highlight(key){
 if(key==='classic')key='explore';
 for(const b of get('side').querySelectorAll('button')){
  const selected=b.dataset.go===key;
  b.classList.toggle('active',selected);
  if(selected)b.setAttribute('aria-current','page');
  else b.removeAttribute('aria-current');
 }
}
function go(k){
 if(k==='settings'||k==='dev'){menu28(k);return}
 if(k==='checks28'){window.openChecks28?.();return}
 if(window.odmsWorkbench?.navigate(k))return;
 if(k!=='explore')document.dispatchEvent(new Event('odms-leave-explorer'));

 if(k==='results'){batchStudio.results();return}
 if(k==='sqlTemplates'){dev.templates();return}
 if(k==='batchTemplates'){hit('desktopTemplates');return}
 body.classList.remove('openNav');syncNav();
 const dialogs={tplIn:'loadTemplate',tplOut:'saveTemplate',connection:window.odms28?null:'desktopConnections',about:'railHistory',csv:'compareOpen',log:'logOpen',check:'checkOpen',sample:'sampleBtn'};
 if(dialogs[k]){hit(dialogs[k]);if(k==='sample'&&screen==='start')welcome();return}
 if(k==='explore'){
    const trigger=get('desktopDatabase');
    trigger.dataset.inline=fromGuide?'no':'yes';hit('desktopDatabase');delete trigger.dataset.inline;
    if(get('databaseWorkspace')?.open){highlight('explore');get('crumb').textContent='Database Explorer'}
    return
 }
 if(k==='quickPaste'){go('s0');hit('batchPaste');return}
 if(screen==='start'&&/^s[123]$/.test(k)&&(!S.selected.size||S.pending||S.importFailed)){
    go('s0');get('batchPaste').focus();return
 }
 if(k==='file'){go('s0');hit('fileBtn');return}
 if(k==='validate'){go('s3');hit('validateBtn');return}
 if(k==='split'){chooseLayout(split?1:2);return}
 document.dispatchEvent(new Event('odms-hide-view'));
 body.classList.remove('work','result','split','object-page','ai-page');intro.replaceChildren();stage.replaceChildren();
 screen=k;body.classList.toggle('editing',k==='generator'||k==='editor');
 if(k==='start')welcome();
 else if(k==='generator')dev.render();
 else if(k==='editor')dev.editor();
 else if(['visual','evidence','lab'].includes(k)){
    title(sections.find(x=>x[0]===k)[1],'本機工作階段 · 不變更正式驗收結果',btn('evidence','驗收中心')+btn('visual','視覺基準')+btn('lab','測試實驗室')+(window.openChecks28?btn('checks28','Phase 2J 走查'):''));
    acceptanceDesk.mount(stage,k,dev.walkthrough)
 }
 else if(k==='templates'){
    title('範本庫','重用常用 SQL、程序映射與文字片段。');
    dev.hub()
 }
 else if(k==='batch'||/^s\d$/.test(k))batch(k==='batch'?step:+k[1]);
 else if(k==='browse')reviewWorkspace.mount(stage);
 else if(k==='view'){title('核准 View 查詢','僅限已核准的唯讀查詢。離開時清除查詢結果。');document.dispatchEvent(new Event('odms-show-view'))}
 else if(k==='classic'||k==='ai')hit(k==='classic'?'desktopObjects':'desktopAi');
else if(k==='audit'){
 title('核對與日誌','依序準備核對查詢、比對結果及追蹤交易。');
 stage.innerHTML=cols(box('資料核對',act('check','code','產生 Pre / Post-check SQL','使用已選資料的鍵值建立核對腳本')+act('csv','copy','比對前後 CSV','依指定鍵欄位比對兩份檔案')+act('view','db','唯讀 View 查詢','選擇已批准的 View，輸入核對鍵')),box('日誌分析',act('log','file','匯入執行日誌','檢視批次結果及錯誤列')+act('settings','clock','Execution Journal Viewer 位置','從原生工具選單檢視交易與異常紀錄'))+tip('交易結果不明時，請先核對日誌及實際狀態，避免重複執行。'));
 }else if(k==='connection'&&window.odms28)window.odms28.mount(stage);
 get('crumb').textContent=screen==='classic'?'進階物件清單':sections.find(a=>a[0]===screen)?.[1]||'工作區';
 highlight(screen);
 window.scrollTo(0,0);
}
ui.addEventListener('click',e=>{const t=e.target.closest('[data-go]');if(t)go(t.dataset.go);else if(e.target===ui)body.classList.remove('openNav')});
$('validateBtn').onclick=()=>batchStudio.check(step);
for(const id of ['validateBtn','validateBtn2','genBtn','mappingPreview'])get(id).addEventListener('click',()=>{if(screen==='batch'&&(!split||step===2)&&step!==3&&!(id==='validateBtn'&&step<2)){go('s3');hit('dockTab-validation')}});
get('approveGenerate').addEventListener('click',()=>{if(S.generated)go('s3')});
get('dbApply').addEventListener('click',()=>{if(!get('dbDialog').open)go(S.rows.length?'s1':'s0')});


new MutationObserver(()=>{
 const active=body.classList.contains('ai-page')?'ai':body.classList.contains('object-page')?'classic':null;
 if(!active||screen===active)return;
 document.dispatchEvent(new Event('odms-hide-view'));
 screen=active;body.classList.remove('work','split','result');stage.replaceChildren();intro.replaceChildren();
 get('crumb').textContent=active==='ai'?'AI Context':'進階物件清單';
 highlight(active);
}).observe(body,{attributes:true,attributeFilter:['class']});
// Refresh the bounded preview after asynchronous imports without retaining hidden rows.
new MutationObserver(()=>{if(screen==='start')welcome();else if(screen==='batch')applyBatchLayout()}).observe(get('rowCount'),{childList:true});
get('databaseWorkspace')?.addEventListener('close',()=>{
    if(!get('databaseWorkspace').open){highlight(screen);get('crumb').textContent=sections.find(a=>a[0]===screen)?.[1]||'工作區'}
});
go(first28);
window.startWorkbench=mount=>mount(dev,go,()=>screen);
})();
