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
function note(text){$('treeInfo').textContent=text}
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
    cursor+=delta;going=true;
    openItem(entry,entry.section,entry.offset,entry.line).finally(()=>going=false)
}
async function sectionData(t,key,offset=0){
    const data=await read('structure',{owner:t.owner,objectId:Number(t.row[3]),section:key,offset},'viewer','正在讀取 '+(labels[key]||key)+'…');
    if(!data)return;
    if(data.section!==key||!data.sections.includes(key)||[0,1,3,4,6].some(i=>data.item[i]!==t.row[i]))return note('權限或物件已變更，請重新查詢');
    return data
}
async function generateFor(t){
    clearTools();
    const d=await sectionData(t,'columns');if(!d)return;
    const rows=d.rows.filter(r=>r[9]!=='YES'&&r[10]!=='YES'&&r[11]!=='YES');
    if(d.hasMore||d.limitReached||!rows.length||rows.some(r=>r.length<14||!/^[A-Z][A-Z0-9_$#]{0,127}$/.test(r[0]))||!/^[A-Z][A-Z0-9_$#]{0,127}$/.test(t.name)||d.rows.some(r=>r[13]&&!rows.includes(r)))
        return popup('不能自動映射',el('p','欄位中繼資料不完整、超過 100 欄或含不可編輯主鍵。請改用手動 SQL Builder。'));
    exit();document.dispatchEvent(new CustomEvent('odms-generate',{detail:{scope:ctx.scope?.(),name:t.owner+'.'+t.name,rows}}))
}
function ai(t,range){
    if(ctx.busy())return note('請等候查詢完成');
    exit();ctx.addAi(t.owner,[t.row],range);document.dispatchEvent(new CustomEvent('odms-route',{detail:'ai'}))
}
function actions(t){
    const items=[button('開啟物件',()=>{clearTools();openItem(t)}),button('複製完整名稱',()=>copyText(t.owner+'.'+t.name)),
        button('依賴樹',()=>dependencies(t)),button('影響分析',()=>impact(t)),button('尋找引用',()=>references(t.name)),button('加入 AI Context',()=>ai(t))];
    items.push(button('加入比較',async()=>{
        clearTools();
        const key=['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION','TRIGGER','TYPE','TYPE BODY','JAVA SOURCE'].includes(t.type)?'source':'columns';
        const data=await sectionData(t,key);
        if(!data?.rows?.length)return note('請先開啟物件，選擇有資料的區段。');
        joinReview({...t,section:key,offset:0},data)
    }));
    if(t.type==='TABLE'&&!t.row[4])items.unshift(button('產生 SQL',()=>generateFor(t)),button('ER 關聯圖',()=>{clearTools();openItem(t,'relationships')}));
    if(['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION'].includes(t.type))items.push(button('程序參數與映射',()=>{exit();ctx.routine(t.owner,t.name)}));
    popup(t.owner+'.'+t.name,...items)
}
function references(name){
    clearTools();dock(true);$('q').value=name;$('kind').value='原始碼';$('scope').value=current?.owner||'';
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
    job.clear();
    job=null;
    ctx.cancel();
}
function reset(){
    clearTools();trail=[];cursor=-1;baseline=null;stop();dialog.close();root.replaceChildren();
    current=search=null;tabs=[];closed=[];favorites.clear();only=false;schemas=[];
}
document.addEventListener('odms-leave-explorer',()=>{if(dialog.open)exit()});
function exit(){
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
    const b=button('',()=>openItem(d),'node');
    b.oncontextmenu=e=>{e.preventDefault();actions(d)};
    b.dataset.key=d.key;b.title=d.owner+'.'+d.name+' · '+d.type;
    b.append(el('span',d.name),el('small',(favorites.has(d.key)?'★ ':'')+d.type+(d.row[2]==='INVALID'?' !':'')));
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
}
function tree(){
    const list=$('tree');list.replaceChildren();
    $('fav').classList.toggle('on',only);
    if(only){
        for(const d of favorites.values())if(d.name.toUpperCase().includes($('filter').value.trim().toUpperCase()))list.append(el('small',d.owner),node(d));
        if(!list.childElementCount)list.append(el('p','沒有符合的工作階段收藏','empty'));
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
function select(t){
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
        const pick=button((entry.pin?'◆ ':'')+(entry.alias||label),()=>{if(entry!==current)select(entry)});pick.title=title;
        pick.setAttribute('aria-selected',String(entry===t));
        const rename=()=>{const v=prompt('分頁名稱',entry.alias||entry.name);if(v!=null&&v.length<=100){entry.alias=v.trim();select(current)}};
        pick.ondblclick=rename;
        pick.oncontextmenu=e=>{
            e.preventDefault();popup(title,
                button(entry.pin?'取消固定':'固定分頁',()=>{clearTools();entry.pin=!entry.pin;select(current)}),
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
    if(closed.length)$('tabs').append(button('重開分頁',()=>{if(tabs.length>=12)return note('請先關閉分頁');const x=closed.shift();tabs.push(x);select(x)}));
    root.querySelectorAll('.node').forEach(n=>n.classList.toggle('on',n.dataset.key===t?.key));
    root.querySelector('.active')?.scrollIntoView({block:'nearest'});
    if(!t){$('viewer').append(el('p','展開 Schema 選擇物件，或按 Ctrl + Shift + F 搜尋。','empty'));return}
    $('viewer').append(t.panel);
    $('page').scrollTop=t.top||0;$('page').scrollLeft=t.left||0;
    $('pos').textContent=t.range;
}
async function openItem(d,section,offset=0,line=0,term=''){
    const prev=tabs.find(x=>x.key===d.key);
    if(!section&&prev&&prev.row[6]===d.row[6]&&prev.name===d.name&&prev.type===d.type)return select(prev);
    if(!prev&&tabs.length>=12)return note('最多 12 個分頁，請先關閉分頁。');
    section??=['TABLE','VIEW','MATERIALIZED VIEW'].includes(d.type)?'columns':['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION','TRIGGER','TYPE','TYPE BODY','JAVA SOURCE'].includes(d.type)?'source':'dependencies';
    if(offset>1000000)return note('超出可讀範圍');
    const action=section==='source'?'原始碼載入中':prev?(labels[section]||section)+'載入中':'物件開啟中';
    const data=await read('structure',{owner:d.owner,objectId:Number(d.row[3]),section,offset},
        'viewer',action+'… '+d.owner+'.'+d.name+' · 第 '+(offset/100+1)+' 頁');
    if(!data)return;
    if(prev&&!tabs.includes(prev))return;
    if(data.section!==section||[0,1,3,4,6].some(i=>data.item[i]!==d.row[i]))return note('物件已變更，請重新搜尋。');
    const t={...d,section,offset,line,term,pin:prev?.pin,alias:prev?.alias,wrap:prev?.wrap};
    closed=closed.filter(x=>x.key!==t.key);
    if(prev)tabs[tabs.indexOf(prev)]=t;else tabs.push(t);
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
        if(only)tree();else root.querySelectorAll('.node').forEach(b=>{if(b.dataset.key===t.key)b.replaceWith(node(item(t.owner,t.row)))});
    });
    star.title='本次連線收藏';
    const pin=button(t.pin?'取消固定':'固定',()=>{t.pin=!t.pin;pin.textContent=t.pin?'取消固定':'固定';select(t)});
    heading.append(title);
    if(d.rows.length)heading.append(button('建立快照',()=>{if(reviewWorkspace.capture(t,d,ctx.label(),false))note('已建立工作階段快照')}),button('加入比較',()=>joinReview(t,d)));
    if(['PACKAGE','PACKAGE BODY','PROCEDURE','FUNCTION'].includes(t.type))heading.append(button('程序參數',()=>{exit();ctx.routine(t.owner,t.name)}));
    heading.append(button('比較',()=>snapshot(t,d)),button('＋ AI',()=>ai(t)),button('⋯',()=>actions(t)),el('span',d.item[2],d.item[2]==='VALID'?'good':'bad'),star,pin);
    const tools=el('div',undefined,'tools'),body=el('div',undefined,'body'),page=el('div');
    page.id='page';body.append(page);panel.append(heading,tools,body);
    for(const s of d.sections){
        const tab=button(detailTabs[s]||labels[s]||s,()=>openItem(t,s),s===section?'on':'');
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
        page.append(el('p',!d.sections.includes(section)?'此物件或 Profile 不提供此區段，請選擇其他頁籤。':d.ddlStatus||'沒有資料','empty'));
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
    page.append(table);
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
                b.title=x.name;b.className='symbol'+(selected===x?' on':'');
                b.append(el('strong',x.kind.startsWith('PACKAGE')?'PKG':x.kind[0]),el('span',x.name),el('small',String(x.n)));list.append(b)
            }
            const {n,name,kind}=selected;
            if(kind.startsWith('PACKAGE'))return;
            const lookup=batch=>{exit();ctx.routine(t.owner,t.name,name.split('.').at(-1),batch)};
            bar.append(button('查看參數',()=>lookup(false)),button('送至批次處理',()=>lookup(true)),button('＋ AI 片段',()=>{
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
    $('fav').onclick=()=>{only=!only;tree()};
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
    if(e.key==='Escape'){e.preventDefault();if(overlay)clearTools();else exit();return}
    if(!e.ctrlKey)return;
    const k=e.key.toLowerCase();
    const target=k==='f'?(e.shiftKey?'quick':'needle'):k==='g'?'go':null;
    if(target&&$(target)){e.preventDefault();if(target==='quick')$('quick').click();else $(target).focus()}
};
return {show,reset};
}
