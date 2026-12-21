'use strict';
// Local-only documents. No bridge, dynamic evaluation or persistent document storage.
function createDevelopment(stage, go) {
 const box=(...items)=>{const d=el('div',undefined,'devLine');d.append(...items);return d};
 const btn=(s,fn,c='')=>{const b=el('button',s,c);b.type='button';b.onclick=fn;return b};
 const field=(v,fn,label,multi=false)=>{
    const a=el(multi?'textarea':'input');a.value=v;a.placeholder=label;a.setAttribute('aria-label',label);
    a.oninput=()=>fn(a.value);a.spellcheck=false;return a
 };
 const check=(name,v,fn)=>{const a=el('input'),l=el('label');a.type='checkbox';a.checked=v;a.onchange=()=>fn(a.checked);l.append(a,name);return l};
 const pick=(items,v,fn,label)=>{const a=el('select');items.forEach((x,i)=>a.add(new Option(x,i)));a.selectedIndex=v;a.onchange=()=>fn(a.selectedIndex);a.setAttribute('aria-label',label);return a};
 const gap=()=>el('span',undefined,'spacer');
 const panel=(title,...items)=>{const a=el('div',undefined,'devPane');a.append(title,...items);return a};
 const modal=el('dialog',undefined,'devModal');document.body.append(modal);
 const close=()=>modal.close();
 function show(title,...items){
    modal.replaceChildren(box(el('strong',title),gap(),btn('關閉 ×',close)),...items);
    if(!modal.open)modal.showModal()
 }
 const save=(name,s)=>downloadText(name,s,'text/plain;charset=utf-8');
 const formats=['索引 {0}','Excel {A}','欄名 {CODE}'],operations=['INSERT','UPDATE','MERGE','DELETE','SELECT'];
 const kinds=['文字','NUMBER','DATE','TIMESTAMP','固定文字','SYSDATE','SYSTIMESTAMP','略過'];
 let sheets=[],g,output,grid,feedback,zoom=-1,layout=0,draft='',history=[],dirty=false,revision=0;
 let sizes=[1,1,1];
 try{
    const p=JSON.parse(localStorage.getItem('odms.dev.layout.v1'));
    if(p?.layout===1)layout=1;
    if(p?.sizes?.length===3&&p.sizes.every(n=>Number.isFinite(n)&&n>=1&&n<=5000))sizes=p.sizes
 }catch{}
 function remember(){try{localStorage.setItem('odms.dev.layout.v1',JSON.stringify({layout,sizes}))}catch{}}
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
let library=[{name:'Insert HRSCTL',cat:'常用',sql:"INSERT INTO F_HRSCTL (ORGAN_ID, KEY_TYPE, ITEM_KEY, ITEM_VALUE)\nVALUES ('{0}', '{1}', '{2}', '{3}');",star:true},{name:'Insert Message',cat:'訊息',sql:"INSERT INTO F_MESSAGE (CODE, MESSAGE) VALUES ('{0}', '{1}');",star:true},{name:'Insert Lang',cat:'語言',sql:"INSERT INTO F_LANG (CODE, LANG, LABEL) VALUES ('{0}', '{1}', '{2}');"},{name:'依鍵查詢',cat:'查詢',sql:"SELECT * FROM F_DEMO WHERE CODE = '{0}';"},{name:'PL/SQL 呼叫',cat:'程序',sql:"BEGIN\n  P_DEMO('{0}', '{1}');\nEND;\n/"},{name:'自訂文字',cat:'程式碼',sql:'// {0}\npublic string {1} { get; set; }',plain:true}];
const abc=i=>(i>=26?abc(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26);
function metadata(names){return names.map((name,i)=>({name,type:'文字',key:false,idx:i,fixed:'',nullable:true}))}
function token(i,fmt=g.fmt){return '{'+[i,abc(i),g.head[i]][fmt]+'}'}
const ident=s=>/^[A-Za-z][A-Za-z0-9_$#]{0,127}$/.test(s),fail=s=>{throw Error(s)},quote=s=>"'"+s.replaceAll("'","''")+"'";
function literal(c,r){
 let t=c.type;if(['SYSDATE','SYSTIMESTAMP'].includes(t))return t;
 let v=t==='固定文字'?c.fixed:r[c.idx];if(v===undefined||t==='略過')fail(c.name+' 未映射');
 if(v===''){if(c.key||!c.nullable)fail(c.name+' 不可空白');if(g.nulls)return 'NULL';if(t==='文字'||t==='固定文字')return "''";fail('請設定空值')}
 if(c.bytes&&new TextEncoder().encode(v).length>c.bytes)fail(c.name+' 超出位元組上限');
 if(c.length&&[...v].length>c.length)fail(c.name+' 超長');
 if(t==='NUMBER'){if(!/^[+-]?\d+(\.\d+)?$/.test(v))fail(c.name+' 需為數字');return v}
 if(t==='DATE'||t==='TIMESTAMP'){let date=v.slice(0,10),d=new Date(date+'T00:00:00Z');if(!/^\d{4}-\d\d-\d\d$/.test(date)||isNaN(+d)||d.toISOString().slice(0,10)!==date||!/^(\d{4}-\d\d-\d\d)( [01]\d:[0-5]\d:[0-5]\d| 2[0-3]:[0-5]\d:[0-5]\d)?$/.test(v))fail(c.name+' 日期格式錯誤');return t==='TIMESTAMP'?'TIMESTAMP '+quote(v.length===10?v+' 00:00:00':v):v.length===10?'DATE '+quote(v):'TO_DATE('+quote(v)+", 'YYYY-MM-DD HH24:MI:SS')"}
 return quote(v)
}
function statement(r,seen,warn){
 if(!g.method){
 if(g.template.length>32000)fail('範本長度超過上限');
 if(!g.plain){
    // Only substitute whole literal values, never fragments of quoted expressions.
    for(const [part] of g.template.matchAll(/'(?:''|[^'])*'|"(?:""|[^"])*"/g)){
        if(/\{[\w$#]+\}/.test(part)&&!/^'\{[\w$#]+\}'$/.test(part))fail('佔位符須為完整資料值')
    }
 }
 let used=new Set(),s=g.template.replace(/'(\{[^{}'\n]+\})'|(\{[^{}'\n]+\})/g,(all,a,b)=>{let j=g.head.findIndex((v,i)=>token(i)===(a||b));if(j<0)fail('找不到欄位 '+(a||b));used.add(j);return g.plain?r[j]:literal(g.cols[j],r)});
 if(!g.plain)warn.add('自訂 SQL 請人工核對語意與 WHERE 條件');if(!used.size)fail('缺少佔位符');if(used.size<r.length)warn.add('有未使用欄位');if(/\b(COMMIT|DELETE|DROP|UPDATE|TRUNCATE)\b/i.test(s))warn.add('手動核對交易與條件');return s
 }
 const target=g.target.trim(),active=g.cols.filter(c=>c.type!=='略過'),keys=active.filter(c=>c.key),vals=active.filter(c=>!c.key);
 if(g.cols.some(c=>c.key&&['略過','固定文字','SYSDATE','SYSTIMESTAMP'].includes(c.type)))fail('鍵欄不可略過或使用常數');
 if(g.meta&&g.cols.some(c=>c.pk&&c.idx<0))fail('缺少主鍵映射');
 if(!target.split('.').every(ident)||target.split('.').length>2||!active.length||!active.every(c=>ident(c.name))||new Set(active.map(c=>c.name.toUpperCase())).size!==active.length)fail('表名或欄名錯誤');
 let value=c=>literal(c,r),names=active.map(c=>c.name).join(', '),vv=active.map(value).join(', '),where=keys.map(c=>c.name+' = '+value(c)).join(' AND ');
 if(keys.length){
    const key=JSON.stringify(keys.map(c=>c.type==='NUMBER'?value(c).replace(/^\+/,'').replace(/^(-?)0+(?=\d)/,'$1').replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'').replace(/^-0$/,'0'):value(c)));
    if(seen.has(key))fail('重複鍵值');seen.add(key)
 }
 if(g.op==='INSERT')return 'INSERT INTO '+target+' ('+names+')\nVALUES ('+vv+');';
 if(!keys.length)fail('請在欄位設定勾選 WHERE 鍵');
 if(g.op==='SELECT')return 'SELECT * FROM '+target+' WHERE '+where+';';
 if(g.op==='DELETE'){warn.add('DELETE · 核對刪除範圍');return 'DELETE FROM '+target+' WHERE '+where+';'}
 if(!vals.length)fail('缺少更新欄位');
 if(g.op==='UPDATE')return 'UPDATE '+target+'\nSET '+vals.map(c=>c.name+' = '+value(c)).join(', ')+'\nWHERE '+where+';';
 return 'MERGE INTO '+target+' t\nUSING (SELECT '+active.map(c=>value(c)+' AS '+c.name).join(', ')+' FROM dual) s\nON ('+keys.map(c=>'t.'+c.name+' = s.'+c.name).join(' AND ')+')\nWHEN MATCHED THEN UPDATE SET '+vals.map(c=>'t.'+c.name+' = s.'+c.name).join(', ')+'\nWHEN NOT MATCHED THEN INSERT ('+names+') VALUES ('+active.map(c=>'s.'+c.name).join(', ')+');'
}
 function create(meta){
    if(sheets.length>=10){alert('最多 10 個分頁，請先關閉一個。');return false}
    const head=meta?meta.rows.map(r=>r[0]):['ORGAN_ID','KEY_TYPE','ITEM_KEY','ITEM_VALUE'];
    const cols=metadata(head);
    if(meta)cols.forEach((c,i)=>{
        const r=meta.rows[i],t=r[1]||'';
        c.key=!!r[13];c.pk=c.key;c.nullable=r[7]==='Y'&&!c.key;
        c.type=/^TIMESTAMP(?:\(\d+\))?$/.test(t)?'TIMESTAMP':t==='NUMBER'||t==='DATE'?t:/^(N?VARCHAR2|N?CHAR)$/.test(t)?'文字':'略過';
        c.length=c.type==='文字'?Number(r[3])||0:0;
        c.bytes=r[4]==='B'?Number(r[2])||0:0
    });
    g={head,cols,meta:!!meta,name:meta?.name||'快速範本',target:meta?.name||'F_HRSCTL',op:'INSERT',method:meta?2:0,fmt:0,
       template:library[0]?.sql||'',plain:false,auto:true,nulls:true,values:[],sel:[],sql:'',notice:''};
    sheets.push(g);zoom=-1;go('generator');return true
 }
 function ingest(matrix,first){
    const a=matrix.filter(r=>r.some(v=>String(v??'').trim())),n=a[0]?.length;
    if(!n||n>100||a.length>500+Number(first)||a.some(r=>r.length!==n))fail('限 500 列、100 欄，各列欄數須相同');
    const h=first?a.shift().map(v=>String(v).trim().toUpperCase()):Array.from({length:n},(_,i)=>g.head[i]||'COL_'+(i+1));
    if(!a.length||new Set(h).size!==n||h.some(v=>!v||v.length>128))fail('資料不可空白，欄名需唯一且不超過 128 字');
    if(g.values.length&&!confirm('取代本分頁的來源資料？'))return;
    if(g.meta)g.cols.forEach((c,i)=>c.idx=first?h.indexOf(c.name):i<n?i:-1);
    else g.cols=metadata(h);
    g.head=h;g.values=a.map(r=>r.map(v=>String(v??'')));g.sel=a.map(()=>true);close();redraw()
 }
 function paste(v=''){
    let first=false,sep=0;const a=field(v,()=>{},'從 Excel 貼上資料',true);
    show('貼上資料 · 上限 500 列 × 100 欄',a,box(check('第一列為欄名',false,x=>first=x),pick(['自動','Tab','CSV'],0,x=>sep=x,'分隔符號'),gap(),
        btn('匯入',()=>{try{ingest(parseDelimited(a.value,['auto','tab',','][sep]),first)}catch(e){alert(e.message)}},'go')));a.focus()
 }
 async function file(f){
    const doc=g,epoch=++revision;
    try{
        if(!f||f.size>LIMIT.file)fail('檔案過大');
        let a;
        if(/\.xlsx$/i.test(f.name)){
            const book=await openWorkbook(await f.arrayBuffer(),f.name);
            const i=book.sheets.length===1?0:Number(prompt('輸入工作表編號\n'+book.sheets.map((s,i)=>(i+1)+' '+s.name).join('\n'),'1'))-1;
            const d=await readSheet(book,i);a=d.matrix;if(d.notes?.length)alert(d.notes.join('\n'))
        }else a=parseDelimited(await f.text());
        if(g!==doc||epoch!==revision||!grid.isConnected)return;
        ingest(a,confirm('將第一列視為欄名？取消表示保留首列資料。'))
    }catch(e){alert(e.message)}
 }
 function choose(accept,fn){
    const f=el('input');f.type='file';f.accept=accept;f.onchange=()=>{if(f.files[0])fn(f.files[0])};f.click()
 }
 function fromBatch(){
    if(S.pending||S.importFailed||!S.selected.size)return alert('請先完成批次匯入及選取');
    if(!create())return;
    try{
        g.method=1;g.name='批次選取';g.target='';
        ingest([S.headers,...S.rows.filter((_,i)=>S.selected.has(i)).map(r=>r.values)],true)
    }catch(e){alert(e.message)}
 }
 function mapping(){
    const cols=g.cols.map(c=>({...c}));let nulls=g.nulls;
    const rows=cols.map((c,i)=>{
        const name=field(c.name,v=>c.name=v.trim().toUpperCase(),'目標欄名');name.readOnly=g.meta||!g.method;
        const src=pick(['未映射',...g.head],c.idx+1,v=>c.idx=v-1,'來源欄');src.disabled=!g.method;
        const key=check('鍵',c.key,v=>c.key=v);key.firstChild.disabled=!!c.pk;
        return box(name,src,pick(kinds,kinds.indexOf(c.type),v=>c.type=kinds[v],'型別'),key,field(c.fixed,v=>c.fixed=v,'固定文字'))
    });
    show('欄位設定 · 目標、來源、型別、條件鍵、常數',el('p','日期 YYYY-MM-DD，可附 HH:MM:SS。請核對必要欄、預設值及鍵值。略過欄不會寫入。'),
        ...rows,box(check('空白轉 NULL',nulls,v=>nulls=v),gap(),btn('套用',()=>{g.cols=cols;g.nulls=nulls;close();redraw()},'go')))
 }
 function generate(all){
    g.sql='';output.value='';const seen=new Set(),warn=new Set(),out=[],errors=[];let size=0;
    for(const tr of grid.querySelectorAll('.err'))tr.classList.remove('err');
    for(const [i,r] of g.values.entries()){
        if(!g.sel[i])continue;
        try{
            if(r.some(x=>x.length>LIMIT.text))fail('超出欄位長度上限');
            const sql=statement(r,seen,warn);
            if(sql.includes('&'))warn.add('請核對 SQL*Plus 替代變數');
            size+=sql.length;if(size>5000000){errors.push('輸出超過 500 萬字元');break}
            out.push(sql)
        }catch(e){errors.push('第 '+(i+1)+' 列 · '+e.message);grid.querySelectorAll('tbody tr')[i].classList.add('err')}
        if(!all)break
    }
    if(!out.length&&!errors.length)errors.push('請貼上或選取資料');
    if(!errors.length){output.value=out.join('\n\n');if(all)g.sql=output.value}
    feedback.textContent=g.notice=errors.length?errors.join(' ／ '):(all?'已產生 '+out.length+' 筆':'首列預覽')+' · 僅供審閱，未執行 '+[...warn].join(' · ');
    feedback.classList.toggle('devError',!!errors.length)
 }
 function invalidate(){revision++;dirty=true;g.sql='';output.value='';feedback.textContent=g.notice='請重新產生';if(g.auto)generate(false)}
 function redraw(){g.sql='';dirty=true;revision++;render()}
 function selectRange(){
    const s=prompt('列號或範圍，例如 1,3-5','1-'+g.values.length);if(!s)return;
    const ranges=s.split(',').map(x=>x.split('-').map(Number));
    if(ranges.some(a=>a.length>2||a.some(i=>i<1||i>g.values.length||!Number.isInteger(i))||a[1]<a[0]))return alert('請核對範圍');
    g.sel=g.values.map((_,i)=>ranges.some(([l,h=l])=>i>=l-1&&i<h));redraw()
 }
 function gridView(){
    grid=el('div',undefined,'devGrid');const table=el('table'),tr=table.createTHead().insertRow();
    tr.insertCell().append(check('全選',g.sel.length&&g.sel.every(Boolean),v=>{g.sel.fill(v);redraw()}));
    g.head.forEach((h,i)=>tr.insertCell().append(btn(abc(i)+' '+token(i)+' · '+h,()=>{
        if(g.method)return mapping();const a=$('devTpl');a.setRangeText(token(i),a.selectionStart,a.selectionEnd,'end');g.template=a.value;invalidate();a.focus()
    })));
    const rows=table.createTBody();
    g.values.forEach((r,i)=>{
        const line=rows.insertRow();line.insertCell().append(check(String(i+1),g.sel[i],v=>{g.sel[i]=v;invalidate()}));
        r.forEach((v,j)=>{
            const a=field(v,t=>{r[j]=t;invalidate()},g.head[j]+' '+(i+1));
            a.onpaste=e=>{const s=e.clipboardData.getData('text/plain');if(/[\t\n]/.test(s)){e.preventDefault();paste(s)}};
            line.insertCell().append(a)
        });
        line.insertCell().append(btn('×',()=>{g.values.splice(i,1);g.sel.splice(i,1);redraw()}))
    });
    grid.append(table);if(!g.values.length)grid.append(btn('貼上 Excel / CSV 資料',()=>paste()));
    grid.ondragover=e=>e.preventDefault();grid.ondrop=e=>{e.preventDefault();file(e.dataTransfer.files[0])};return grid
 }
 function templates(){
    const list=el('div'),search=field('',draw,'搜尋名稱或分類');
    function draw(){
        list.replaceChildren();
        library.map((t,i)=>({...t,i})).filter(t=>(t.name+t.cat).toUpperCase().includes(search.value.toUpperCase()))
          .sort((a,b)=>Number(!!b.star)-Number(!!a.star)).forEach(t=>{
            list.append(box(btn(t.star?'★':'☆',()=>{library[t.i].star=!t.star;draw()}),el('strong',t.name),el('small',t.cat),gap(),
                btn('編輯',()=>edit(t.i)),btn('刪除',()=>{if(confirm('刪除範本？')){library.splice(t.i,1);dirty=true;draw()}}),
                btn('套用',()=>{
                    if(!create())return;close();Object.assign(g,{name:t.name,template:t.sql,fmt:t.fmt||0,plain:!!t.plain});redraw()
                },'go')),el('pre',t.sql.slice(0,200)))
          })
    }
    show('SQL / 文字範本 · 關閉前請匯出自訂範本',box(search,btn('新增',()=>edit()),btn('匯出 JSON',()=>save('templates.json',JSON.stringify(library,null,2))),
        btn('匯入',()=>choose('.json',async f=>{
            try{
                if(f.size>500000)fail('');
                const arr=JSON.parse(await f.text());
                if(!Array.isArray(arr)||arr.length+library.length>100)fail('');
                library.push(...arr.map(({name,cat,sql,fmt=0,plain=false,star=false})=>{
                    if(![name,cat,sql].every(x=>typeof x==='string')||![0,1,2].includes(fmt)||typeof plain!=='boolean')fail('');
                    return {name,cat,sql,fmt,plain,star:star===true}
                }));dirty=true;draw()
            }catch{alert('請核對範本格式，最多 100 筆。')}
        }))),list);draw()
 }
 function edit(i,source){
    const t={name:'',cat:'自訂',sql:'',fmt:0,plain:false,...(source||library[i])};
    show('範本設定',box(field(t.name,v=>t.name=v,'名稱'),field(t.cat,v=>t.cat=v,'分類'),pick(formats,t.fmt,v=>t.fmt=v,'佔位符'),
        check('純文字，不套用 SQL 引號',t.plain,v=>t.plain=v)),field(t.sql,v=>t.sql=v,'內容',true),
        btn('儲存至本次工作階段',()=>{
            if(!t.name.trim()||!t.sql.trim()||(i==null&&library.length>=100))return alert('請核對內容及數量');
            library[i??library.length]=t;dirty=true;templates()
        },'go'))
 }
 function put(text){if(draft)history.push(draft);if(history.length>10)history.shift();dirty=true;draft=text;go('editor')}
 function editor(){
    const a=field(draft,v=>{draft=v;dirty=true},'本機 SQL 草稿 · 不執行',true);a.id='devEditor';
    stage.replaceChildren(panel(box(el('strong','SQL 草稿 · 本次工作階段'),gap(),btn('上一份',()=>{if(history.length){draft=history.pop();editor()}}),
        btn('複製',()=>copyText(draft)),btn('下載',()=>save('draft.sql',draft)),btn('清空',()=>put(''))),a))
 }
 function act(i){
    if(!g.sql)return alert('請先產生完整輸出');
    if(i===0)copyText(g.sql);
    if(i===1)save(g.plain&&!g.method?'output.txt':'output.sql',g.sql);
    if(i===2)put(g.sql);
    if(i===3&&!g.plain){
        // Preserve all literal contents, comments and custom template syntax.
        if(!g.method){output.value=g.sql=g.sql.split(/('(?:''|[^'])*'|--[^\n]*|\/\*[\s\S]*?\*\/)/).map((s,i)=>i%2?s:s.replace(/[ \t]+(VALUES|WHERE|FROM|SET)\b/gi,'\n$1')).join('');return}
        output.value=g.sql=g.sql.split(/('(?:''|[^'])*')/).map((v,j)=>j%2?v:v.replace(/, /g,',\n    ')).join('')
    }
 }
 // Rebuilding the grid can return focus to the document body after paste.
 document.addEventListener('keydown',e=>{
    if(e.ctrlKey&&e.key==='Enter'&&!e.isComposing&&output?.isConnected&&
       !document.querySelector('dialog[open]')&&document.body.classList.contains('editing')){
        e.preventDefault();generate(true)
    }
 });
 function render(){
    if(!g)return create();
    const doc=el('div',undefined,'devDoc'),layoutBox=el('div',undefined,'devZones'+(layout?' devSplit':''));

    const tabs=sheets.map((s,i)=>btn((i+1)+'　'+s.name,()=>{g=s;zoom=-1;render()},s===g?'active':''));
    doc.append(box(...tabs,btn('＋',()=>create()),btn('×',()=>{
        if(!confirm('關閉本分頁並捨棄內容？'))return;
        sheets=sheets.filter(t=>t!==g);g=sheets.at(-1);zoom=-1;render()
    }),gap(),btn('範本庫',templates),pick(['Classic','Split'],layout,i=>{layout=i;remember();render()},'布局')));
    doc.append(box(...['快速範本','SQL Builder','資料庫輔助'].map((s,i)=>btn(s,()=>{
        if(i===2&&!g.meta){alert('請在已連線的物件樹右鍵選擇資料表，再按「產生 SQL」。');go('explore');return}
        if(g.meta&&i!==2){if(create()){g.method=i;redraw()}return}
        g.method=i;redraw()
    },g.method===i?'active':'')),gap(),check('首列預覽',g.auto,v=>{g.auto=v;invalidate()}),btn('欄位設定',mapping),btn(g.plain&&!g.method?'產生文字':'產生 SQL',()=>generate(true),'go')));
    const expand=i=>btn(zoom===i?'還原':'⛶',()=>{zoom=zoom===i?-1:i;render()});
    let top;
    if(!g.method){
        const a=field(g.template,v=>{g.template=v;invalidate()},'使用 {0}、{A} 或欄名',true);a.id='devTpl';
        top=panel(box(el('b',g.plain?'01　純文字範本':'01　SQL 範本'),gap(),pick(formats,g.fmt,f=>{
            g.template=g.template.replace(/\{[\w$#]+\}/g,m=>{const j=g.head.findIndex((_,i)=>token(i)===m);return j<0?m:token(j,f)});
            g.fmt=f;redraw()
        },'佔位符'),btn('儲存範本',()=>edit(null,{name:g.name,sql:g.template,fmt:g.fmt,plain:g.plain})),expand(0)),a)
    }else{
        const a=field(g.target,v=>{g.target=v;invalidate()},'SCHEMA.TABLE');a.readOnly=g.meta;
        const list=box(...g.cols.map(c=>btn((c.key?'◆ ':'')+c.name+' · '+c.type,mapping)));list.classList.add('devWrap');
        top=panel(box(el('b','01　目標與欄位'),pick(operations,operations.indexOf(g.op),i=>{g.op=operations[i];invalidate()},'SQL 類型'),a,expand(0)),list)
    }
    const mid=panel(box(el('b','02　資料'),gap(),btn('貼上資料',()=>paste(),'active'),btn('Excel / CSV',()=>choose('.xlsx,.csv,.tsv,.txt',file)),
        btn('＋ 列',()=>{if(g.values.length<500){g.values.push(g.head.map(()=>''));g.sel.push(true);redraw();grid.scrollTop=grid.scrollHeight}}),
        btn('＋ 欄',()=>{const h=prompt('輸入欄名')?.toUpperCase();if(!h)return;if(!ident(h)||g.head.includes(h)||g.head.length>=100)return alert('請核對欄名和數量');g.head.push(h);g.values.forEach(r=>r.push(''));if(!g.meta)g.cols.push({...metadata([h])[0],idx:g.head.length-1});redraw()}),
        btn('選取範圍',selectRange),btn('清空',()=>{if(confirm('清空分頁資料？')){g.values=[];g.sel=[];redraw()}}),expand(1)),gridView());
    feedback=el('div',g.notice,'devNotice');output=el('textarea');output.readOnly=true;output.id='devOutput';output.value=g.sql;
    const end=panel(box(el('b','03　輸出'),gap(),...['格式化','複製','下載','草稿'].map((s,i)=>btn(s,()=>act((i+3)%4))),expand(2)),feedback,output);
    const panes=[top,mid,end];
    panes.forEach((p,i)=>{
        if(zoom>=0&&zoom!==i)return;
        if(!layout&&zoom<0)p.style.flex=sizes[i]+' 1 0';
        layoutBox.append(p);
        if(i===2||layout||zoom>=0)return;
        const handle=el('div',undefined,'devResize');handle.tabIndex=0;handle.setAttribute('role','separator');
        const shift=dy=>{
            const a=panes.map(x=>x.offsetHeight),d=Math.max(95-a[i],Math.min(dy,a[i+1]-95));
            a[i]+=d;a[i+1]-=d;sizes=a;panes.forEach((x,j)=>x.style.flex=a[j]+' 1 0')
        };
        handle.onpointerdown=e=>handle.setPointerCapture(e.pointerId);
        handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))shift(e.movementY)};
        handle.onpointerup=remember;handle.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();shift(e.key==='ArrowUp'?-12:12);remember()}};
        layoutBox.append(handle)
    });
    doc.append(layoutBox);stage.replaceChildren(doc);
    if(!g.sql&&g.auto)generate(false)
 }
 return {render,editor,templates,fromBatch,create,hasDrafts:()=>dirty}
}
