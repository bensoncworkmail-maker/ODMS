'use strict';
// Local-only documents. No bridge, dynamic evaluation or persistent document storage.
function createDevelopment(stage, go, procedures=[]) {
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
    modal.classList.remove('pasteReview','wideReview');
    modal.replaceChildren(box(el('strong',title),gap(),btn('關閉 ×',close)),...items);
    if(!modal.open)modal.showModal()
 }
 const save=(name,s)=>downloadText(name,s,'text/plain;charset=utf-8');
 const formats=['索引 {0}','Excel {A}','欄名 {CODE}'],operations=['INSERT','UPDATE','MERGE','DELETE','SELECT'];
 const kinds=['文字','NUMBER','DATE','TIMESTAMP','固定文字','SYSDATE','SYSTIMESTAMP','略過'];
 let sheets=[],g,output,grid,feedback,zoom=-1,layout=0,history=[],dirty=false,revision=0;
 let sizes;
 function remember(){try{localStorage.setItem('odms.dev.layout.v2.'+g.method,JSON.stringify({layout,sizes}))}catch{}}
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
let library=[{name:'Insert HRSCTL',cat:'常用',sql:"INSERT INTO F_HRSCTL (ORGAN_ID, KEY_TYPE, ITEM_KEY, ITEM_VALUE)\nVALUES ('{0}', '{1}', '{2}', '{3}');",star:true},{name:'Insert Message',cat:'訊息',sql:"INSERT INTO F_MESSAGE (CODE, MESSAGE) VALUES ('{0}', '{1}');",star:true},{name:'Insert Lang',cat:'語言',sql:"INSERT INTO F_LANG (CODE, LANG, LABEL) VALUES ('{0}', '{1}', '{2}');"},{name:'依鍵查詢',cat:'查詢',sql:"SELECT * FROM F_DEMO WHERE CODE = '{0}';"},{name:'PL/SQL 呼叫',cat:'程序',sql:"BEGIN\n  P_DEMO('{0}', '{1}');\nEND;\n/"},{name:'自訂文字',cat:'程式碼',sql:'// {0}\npublic string {1} { get; set; }',plain:true}];
const abc=i=>(i>=26?abc(Math.floor(i/26)-1):'')+String.fromCharCode(65+i%26);
function metadata(names){return names.map((name,i)=>({name,type:'文字',key:false,idx:i,fixed:'',nullable:true}))}
function token(i,fmt=g.fmt){return '{'+[i,abc(i),g.head[i]][fmt]+'}'}
const ident=s=>/^[A-Za-z][A-Za-z0-9_$#]{0,127}$/.test(s),fail=s=>{throw Error(s)},quote=s=>"'"+s.replaceAll("'","''")+"'";
// Keep fractional seconds as digits. Date is used only for whole-second calendar arithmetic.
const temporal=c=>c.type==='DATE'||c.type==='TIMESTAMP';
function dateValue(c,raw,review=false){
    const v=raw.trim(),p=c.type==='DATE'?0:c.precision??9;
    const hint='YYYY-MM-DD，可加空格或 T、HH:MM:SS'+(p?' 及最多 '+p+' 位小數秒':'');
    const error=reason=>fail(c.name+' '+reason+' · 輸入「'+raw.slice(0,80)+(raw.length>80?'…':'')+'」 · '+hint);
    if(p<0)error('欄位精度不明，請核對中繼資料');
    if(!v){
        if(c.key||!c.nullable)error('不可空白');
        if(!g.nulls)error('請啟用空白轉 NULL');
        return {text:'',sql:'NULL'}
    }
    const m=/^(\d{4}-\d\d-\d\d)(?:[ T]((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.(\d{1,9}))?(Z|[+-]\d\d:\d\d)?)?$/.exec(v);
    if(!m||m[1].startsWith('0000'))error('日期格式錯誤');
    const [,date,time='00:00:00',digits='',zone]=m;
    const d=new Date(date+'T'+time+'Z');
    if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==date)error('日期不存在');
    if(/[1-9]/.test(digits.slice(p)))error('超出 '+p+' 位精度，請人工確認有效小數');
    if(zone){
        if(zone!=='Z'){
            const h=Number(zone.slice(1,3)),min=Number(zone.slice(4));
            if(h>14||min>59||(h===14&&min)||zone==='-00:00')error('時區偏移無效或不明');
            d.setUTCMinutes(d.getUTCMinutes()-(zone[0]==='-'?-1:1)*(h*60+min))
        }
        if(d.getUTCFullYear()<1||d.getUTCFullYear()>9999)error('UTC 日期超出範圍');
        if(!review)error('含時區，請先用「日期轉換」確認轉為 UTC')
    }
    const frac=digits.slice(0,p);
    const stamp=d.toISOString().slice(0,19).replace('T',' ')+(frac?'.'+frac:'');
    if(c.type==='TIMESTAMP')return {text:stamp,sql:'TIMESTAMP '+quote(stamp)};
    if(!m[2])return {text:date,sql:'DATE '+quote(date)};
    return {text:stamp,sql:'TO_DATE('+quote(stamp)+", 'YYYY-MM-DD HH24:MI:SS')"}
}
function reviewDates(){
    const cols=g.cols.filter(c=>temporal(c)&&c.idx>=0);
    if(!cols.length)return mapping();
    const changes=[],issues=[],list=el('div','', 'dateReview');
    const shared=new Set(cols.filter(c=>g.cols.some(k=>k!==c&&k.idx===c.idx&&k.type!=='略過')).map(c=>c.idx));
    let checked=0,zoned=0;
    for(const [i,row] of g.values.entries()){
        if(!g.sel[i])continue;
        for(const c of cols){
            const j=c.idx,raw=row[j],label='第 '+(i+1)+' 列 · '+c.name;
            checked++;
            try{
                const result=dateValue(c,raw,true);
                if(result.text===raw)continue;
                if(shared.has(j))fail(c.name+' 共用來源，請分開映射');
                if(/(?:Z|[+-]\d\d:\d\d)$/.test(raw.trim()))zoned++;
                changes.push({i,j,label,raw,text:result.text})
            }catch(e){issues.push({i,j,label:'第 '+(i+1)+' 列 · '+e.message})}
        }
    }
    const items=[...issues,...changes];let offset=0;
    const prev=btn('上一頁',()=>{offset-=50;draw()}),next=btn('下一頁',()=>{offset+=50;draw()}),count=el('small');
    function draw(){
        list.replaceChildren();
        for(const item of items.slice(offset,offset+50)){
            const {i,j,label,raw,text}=item;
            if(text===undefined)list.append(btn(label,()=>{close();jump(i,j)},'devError'));
            else list.append(box(el('strong',label),el('code',raw),el('span','→'),el('code',text||'NULL')))
        }
        count.textContent=items.length?(offset+1)+'–'+Math.min(offset+50,items.length)+' / '+items.length:'無需轉換';
        prev.disabled=!offset;next.disabled=offset+50>=items.length
    }
    const apply=btn('套用轉換',()=>{
        if(!changes.length||issues.length)return;
        checkpoint();for(const {i,j,text} of changes)g.values[i][j]=text;
        close();redraw()
    },'go');
    apply.disabled=!changes.length||!!issues.length||!!zoned;
    const consent=check('確認將 '+zoned+' 格轉為 UTC 並移除時區標記',false,v=>apply.disabled=!v||!!issues.length);
    consent.hidden=!zoned;
    show('日期轉換 · 僅處理已選資料列',el('p','已檢查 '+checked+' 格 · 可轉換 '+changes.length+' 格 · 錯誤 '+issues.length+' 格。請先修正所有錯誤。可用復原取消轉換。'),
        list,box(prev,count,next,gap(),consent,apply));draw()
}
// Check the exact decimal digits, including negative scale and scale > precision.
// Never round the user's input or convert a key through binary floating point.
function numeric(c,v){
 if(!/^[+-]?\d+(?:\.\d+)?$/.test(v))fail(c.name+' 需為數字');
 const [whole,frac='']=v.replace(/^[+-]/,'').split('.');
 const digits=whole+frac, first=digits.search(/[1-9]/);
 if(first<0)return '0';
 const high=whole.length-first-1, significant=digits.slice(first).replace(/0+$/,'');
 const low=high-significant.length+1;
 if(high>125||high< -130)fail(c.name+' 超出 Oracle NUMBER 範圍');
 const p=c.numberPrecision,scale=c.numberScale;
 if((p!=null&&(!Number.isInteger(p)||p<1||p>38))||
    (scale!=null&&(!Number.isInteger(scale)||scale< -84||scale>127)))fail(c.name+' 欄位精度不明，請核對中繼資料');
 if(scale!=null){
    const type='NUMBER('+(p??'*')+','+scale+')';
    if(low< -scale)fail(c.name+' 超出 '+type+' 小數位限制，Oracle 會四捨五入，請先修正');
    if(high>=(p??38)-scale)fail(c.name+' 超出 '+type+' 精度');
 }
 if(significant.length>38)fail(c.name+' 超出 38 位有效數字，請核對精度');
 return (v[0]==='-'?'-':'')+significant+'e'+low
}
const constant=c=>['固定文字','SYSDATE','SYSTIMESTAMP'].includes(c.type);
const required=c=>c.key||(!c.nullable&&!c.def&&['INSERT','MERGE'].includes(g.op));
const usesSource=c=>c.type!=='略過'&&!constant(c);
function repeatedSources(cols){
 const targets=new Map();
 for(const c of cols)if(c.idx>=0&&usesSource(c)){
    if(!targets.has(c.idx))targets.set(c.idx,[]);
    targets.get(c.idx).push(c.name)
 }
 return [...targets].filter(([,names])=>names.length>1).map(([i,names])=>g.head[i]+' → '+names.join('、')).join('；')
}
function literal(c,r){
 let t=c.type;
 if(c.dbType==='NUMBER'&&!['NUMBER','文字','固定文字'].includes(t))fail(c.name+' 請使用數值型別');
 if(['SYSDATE','SYSTIMESTAMP'].includes(t))return t;
 let v=t==='固定文字'?c.fixed:r[c.idx];if(v===undefined||t==='略過')fail(c.name+' 未映射');
 if(temporal(c))return dateValue(c,v).sql;
 if(v===''){if(c.key||!c.nullable)fail(c.name+' 不可空白');if(g.nulls)return 'NULL';if(t==='文字'||t==='固定文字')return "''";fail('請設定空值')}
 if(c.bytes&&new TextEncoder().encode(v).length>c.bytes)fail(c.name+' 超出位元組上限');
 if(c.length&&[...v].length>c.length)fail(c.name+' 超長');
 if(t==='NUMBER'||c.dbType==='NUMBER'){numeric(c,v);return v}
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
 if(g.meta&&!seen.size&&g.head.some((_,j)=>!binding(j)))warn.add('部分來源欄未映射，請核對欄位設定');
 const reuse=repeatedSources(g.cols);
 if(reuse){
    if(reuse!==g.approvedReuse)fail('來源欄位重複，請在欄位設定重新核對');
    warn.add('已確認重用來源欄位 · '+reuse)
 }
 const keyOnly=['SELECT','DELETE'].includes(g.op);
 const target=g.target.trim(),active=g.cols.filter(c=>(!keyOnly||c.key)&&c.type!=='略過'&&(c.idx>=0||constant(c)||!g.meta));
 const keys=active.filter(c=>c.key),vals=active.filter(c=>!c.key);
 if(g.cols.some(c=>c.key&&['略過','固定文字','SYSDATE','SYSTIMESTAMP'].includes(c.type)))fail('鍵欄不可略過或使用常數');
 if(g.meta){
    const missing=g.cols.find(c=>!active.includes(c)&&required(c));
    if(missing)fail(missing.name+' 缺少必要映射')
 }
 if(keyOnly&&!keys.length)fail('請在欄位設定勾選 WHERE 鍵');
 if(!target.split('.').every(ident)||target.split('.').length>2||!active.length||!active.every(c=>ident(c.name))||new Set(active.map(c=>c.name.toUpperCase())).size!==active.length)fail('表名或欄名錯誤');
 const literals=new Map(active.map(c=>[c,literal(c,r)]));
 let value=c=>literals.get(c),names=active.map(c=>c.name).join(', '),vv=active.map(value).join(', '),where=keys.map(c=>c.name+' = '+value(c)).join(' AND ');
 if(keys.length){
    const key=JSON.stringify(keys.map(c=>{
        const sql=value(c);
        if(c.dbType==='CHAR'||c.dbType==='NCHAR')return r[c.idx].replace(/ +$/,'');
        if(c.type==='NUMBER'||c.dbType==='NUMBER')return numeric(c,sql);
        if(temporal(c)){
            const text=dateValue(c,r[c.idx]).text;
            return text.length===10?text+' 00:00:00':text.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'')
        }
        return sql
    }));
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
        c.dbType=t;c.def=Number(r[12])>0;c.key=!!r[13];c.pk=c.key;c.nullable=r[7]==='Y'&&!c.key;
        c.type=/^TIMESTAMP(?:\(\d+\))?$/.test(t)?'TIMESTAMP':t==='NUMBER'||t==='DATE'?t:/^(N?VARCHAR2|N?CHAR)$/.test(t)?'文字':'略過';
        if(t==='NUMBER'){
            const number=x=>x==null||x===''?null:/^-?\d+$/.test(x)?Number(x):NaN;
            c.numberPrecision=number(r[5]);c.numberScale=number(r[6])??(c.numberPrecision==null?null:0)
        }
        if(c.type==='TIMESTAMP'){
            const scale=/\((\d+)\)/.exec(t)?.[1]??r[6];
            c.precision=scale==null||scale===''?6:/^\d$/.test(scale)?Number(scale):-1
        }
        c.length=c.type==='文字'?Number(r[3])||0:0;
        c.bytes=r[4]==='B'?Number(r[2])||0:0
    });
    g={head,cols,approvedReuse:'',scope:meta?.scope,undo:[],redo:[],parts:[],meta:!!meta,name:meta?.name||'快速範本',target:meta?.name||'F_HRSCTL',op:meta&&operations.includes(meta.operation)?meta.operation:'INSERT',method:meta?2:0,fmt:0,
       template:library[0]?.sql||'',plain:false,auto:true,nulls:true,values:[],sel:[],sql:'',notice:''};
    resetColumns();sheets.push(g);zoom=-1;go('generator');return true
 }
 function ingest(matrix,first){
    const a=matrix.filter(r=>r.some(v=>String(v??'').trim())),n=a[0]?.length;
    if(!n||n>100||a.length>500+Number(first)||a.some(r=>r.length!==n))fail('限 500 列、100 欄，各列欄數須相同');
    const h=first?a.shift().map(v=>String(v).trim().toUpperCase()):Array.from({length:n},(_,i)=>(g.meta?g.cols[i]?.name:g.head[i])||'COL_'+(i+1));
    if(!a.length||new Set(h).size!==n||h.some(v=>!v||v.length>128))fail('資料不可空白，欄名需唯一且不超過 128 字');
    if(g.meta&&(n!==g.cols.length||first&&g.cols.some(c=>!h.includes(c.name)))){
        return reviewPaste(a,h,first)
    }
    if(g.values.length&&!confirm('取代本分頁的來源資料？'))return;
    checkpoint();g.approvedReuse='';if(g.meta)g.cols.forEach((c,i)=>c.idx=first?h.indexOf(c.name):i<n?i:-1);
    else g.cols=metadata(h);
    g.head=h;g.values=a.map(r=>r.map(v=>String(v??'')));g.sel=a.map(()=>true);resetColumns();close();redraw()
 }
 // Stage mismatches without changing the document or its undo history.
 function reviewPaste(rows,names,first,scene=0){
    const doc=g, cols=g.cols, list=el('div',undefined,'mapList'), preview=el('div',undefined,'mapList');
    const info=el('p'); info.setAttribute('role','status');
    const byPosition=()=>cols.map((_,i)=>i<names.length?i:-1);
    const byName=()=>cols.map(c=>names.indexOf(c.name));
    let map=first?byName():byPosition(),discard=false,confirmed=false;
    const ack=check('已核對映射，確認取代本分頁資料',false,v=>{confirmed=v;validate()});
    const apply=btn('套用至資料表',()=>{
        if(!validate()||doc!==g||cols!==g.cols||!sheets.includes(doc))return;
        const used=names.map((_,i)=>i).filter(i=>!discard||map.includes(i));
        checkpoint();
        g.approvedReuse='';g.head=used.map(i=>names[i]); g.values=rows.map(r=>used.map(i=>String(r[i]??'')));
        g.sel=rows.map(()=>true); cols.forEach((c,j)=>c.idx=used.indexOf(map[j]));
        resetColumns();close();redraw()
    },'go');
    const fixed=c=>['略過','SYSDATE','SYSTIMESTAMP','固定文字'].includes(c.type);
    function validate(){
        const used=map.filter(i=>i>=0);
        const missing=cols.some((c,j)=>required(c)&&(c.type==='略過'||(c.key&&constant(c))||(map[j]<0&&!constant(c))));
        const error=new Set(used).size!==used.length?'來源欄位重複':missing||!used.length?'請完成必填映射':'';
        info.textContent=error||'未映射 '+(names.length-used.length)+' 欄，不輸出至 SQL。';
        apply.disabled=!!error||!confirmed;
        return !apply.disabled
    }
    function update(){
        confirmed=ack.firstChild.checked=false;validate();preview.replaceChildren();
        const head=box(...['來源欄位','映射狀態','資料預覽'].map(t=>el('b',t)));
        head.classList.add('sourceHeader');preview.append(head);
        const counts=new Map();
        for(const i of map)if(i>=0)counts.set(i,(counts.get(i)||0)+1);
        names.forEach((name,i)=>{
            const count=counts.get(i)||0;
            const status=el('small',count>1?'重複':count?'已配對':'未映射',count>1?'conflict':count?'paired':'unpaired');
            const values=rows.slice(0,3).map(r=>String(r[i]??'').slice(0,80)||'（空白）');
            const sample=el('span',values.join('　·　'));
            sample.title=values.join('\n');
            if(!discard||count)preview.append(box(el('strong',name),status,sample))
        })
    }
    function draw(next){
        map=next;list.replaceChildren();
        cols.forEach((c,j)=>{
            if(fixed(c))map[j]=-1;
            const example=el('span'),show=()=>example.textContent=String(rows[0][map[j]]??'').slice(0,120);
            const select=pick(['未映射',...names.map((n,i)=>(i+1)+' · '+n)],map[j]+1,i=>{map[j]=i-1;show();update()},'來源 '+c.name);
            const title=()=>select.title=select.selectedOptions[0]?.textContent||'';
            title();select.addEventListener('change',title);
            select.disabled=fixed(c);show();list.append(box(el('strong',c.name),el('small',fixed(c)?c.type:required(c)?'必填':'選填'),select,example))
        });update()
    }
    const back=modal.open?Array.from(modal.children):[];
    show('貼上資料映射 · '+g.target,box(el('strong',rows.length+' 列 · 來源 '+names.length+' 欄 → 目標 '+cols.length+' 欄'),gap(),btn('按名稱',()=>draw(byName())),btn('按位置',()=>draw(byPosition())),btn('清除',()=>draw(cols.map(()=>-1)))),
        list,box(el('strong','來源預覽 · 前三列'),gap(),check('只保留已映射欄位',false,v=>{discard=v;update()})),preview,info,
        box(ack,gap(),btn('取消',()=>back.length&&back.some(x=>x.tagName==='TEXTAREA')?(modal.classList.remove('pasteReview','wideReview'),modal.replaceChildren(...back)):close()),apply));
    const [head,targets,,sources,,,foot]=modal.children;
    const pair=el('div',undefined,'pastePair'),left=el('section'),right=el('section');
    head.lastChild.before(btn('最大化',e=>{
        e.currentTarget.textContent=modal.classList.toggle('wideReview')?'還原':'最大化'
    }));
    for(const [node,label] of [[list,'目標欄位'],[preview,'來源預覽']]){
        node.tabIndex=0;node.setAttribute('aria-label',label)
    }
    left.append(targets,list,info);right.append(sources,preview);
    pair.append(left,right);modal.classList.add('pasteReview');
    modal.replaceChildren(head,pair,foot);
    if(scene===44)map=byPosition();
    if(scene===45)map[1]=map[0];
    if(scene===46)map[1]=-1;
    draw(map);
    if(scene===47)sources.querySelector('input').click();
    if(scene===48)head.lastChild.previousSibling.click()
 }
 function paste(v=''){
    let first=false,sep=0;const a=field(v,()=>{},'從 Excel 貼上資料',true);
    const header=check('第一列為欄名',false,x=>first=x);
    function detect(){
        const names=a.value.split(/\r?\n/,1)[0].split(/[\t,]/).map(s=>s.trim().replace(/^"|"$/g,'').toUpperCase());
        header.firstChild.checked=first=g.meta&&/[\r\n]/.test(a.value)&&names.every(n=>g.cols.some(c=>c.name===n))
    }
    a.oninput=detect;detect();
    const read=btn('讀取剪貼簿',async()=>{
        const original=a.value;
        try{
            const text=await readClipboardText();
            if(!a.isConnected||original!==a.value)return;
            if(original&&!confirm('取代目前貼上區的文字？'))return;
            a.value=text;detect()
        }catch{if(a.isConnected)alert('請在文字區按 Ctrl + V 貼上資料。')}
        a.focus()
    });
    show('貼上資料 · 上限 500 列 × 100 欄',a,box(header,pick(['自動','Tab','CSV'],0,x=>sep=x,'分隔符號'),gap(),
        read,btn('匯入',()=>{try{ingest(clipboardMatrix(a.value,['auto','tab',','][sep]),first)}catch(e){alert(e.message)}},'go')));a.focus()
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
 // Column identities are source indices. Display order never changes a binding.
 let summary,pager,links,scroll,anchor,extent,drag,marks=[],ranges=[],dragColumn;
 const pageSize=25;
 const binding=j=>g.cols.find(c=>c.idx===j&&c.type!=='略過'&&!['固定文字','SYSDATE','SYSTIMESTAMP'].includes(c.type));
 function resetColumns(){
    g.order=g.head.map((_,j)=>j);g.hidden=[];g.pins=[0];g.only=false;g.page=0;g.left=g.top=0;
    g.widths=g.head.map((h,j)=>Math.max(j?156:184,Math.min(320,48+h.length*9)));
    restoreWidths(g)
 }
 async function restoreWidths(s){
    const widths=s.widths,target=s.target,method=s.method;s.pref=null;
    if(!s.method||!s.target.trim()||!globalThis.crypto?.subtle||!s.meta&&!s.target.split('.').every(ident))return;
    try{
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([s.scope,s.target,s.head])));
        if(widths!==s.widths||s.target!==target||s.method!==method)return;
        s.pref='odms.grid.'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
        const stored=JSON.parse(localStorage.getItem(s.pref));
        if(!Array.isArray(stored)||stored.length!==widths.length||!stored.every(n=>Number.isInteger(n)&&n>=140&&n<=560))return;
        widths.splice(0,widths.length,...stored);
        if(s===g&&grid?.isConnected)resize()
    }catch{}
 }
 function rememberWidths(){
    try{if(g.pref)localStorage.setItem(g.pref,JSON.stringify(g.widths))}catch{}
 }
 const defaultSizes=[[30,40,30],[25,43,32],[15,49,36]];
 function modeLayout(){
    const defaults=defaultSizes;
    sizes=defaults[g.method].slice();layout=0;
    try{
        const p=JSON.parse(localStorage.getItem('odms.dev.layout.v2.'+g.method)||localStorage.getItem('odms.dev.layout.v1'));
        if(p?.layout===1)layout=1;
        if(Array.isArray(p?.sizes)&&p.sizes.length===3&&p.sizes.every(n=>Number.isFinite(n)&&n>=1&&n<=5000))sizes=p.sizes
    }catch{}
 }
 // Snapshots share immutable strings, never persisted or sent to the host.
 function snapshot(){
    const {undo,redo,sql,parts,notice,...state}=g;
    return {...state,values:g.values.map(r=>r.slice()),cols:g.cols.map(c=>({...c})),
        head:g.head.slice(),sel:g.sel.slice(),order:g.order.slice(),hidden:g.hidden.slice(),pins:g.pins.slice(),widths:g.widths.slice()}
 }
 function checkpoint(){
    g.undo.push(snapshot());g.redo=[];
    if(g.undo.length>15)g.undo.shift()
 }
 function restore(back){
    const a=back?g.undo:g.redo;if(!a.length)return;
    (back?g.redo:g.undo).push(snapshot());Object.assign(g,a.pop());redraw()
 }
 function mapping(){
    const cols=g.cols.map(c=>({...c}));let nulls=g.nulls;
    const list=el('div'),search=field('',draw,'搜尋目標欄名');
    function draw(){
        list.replaceChildren();
        cols.forEach(c=>{
            if(!c.name.includes(search.value.trim().toUpperCase()))return;
            const name=field(c.name,v=>c.name=v.trim().toUpperCase(),'目標欄名');name.readOnly=g.meta||!g.method;
            const src=pick(['未映射',...g.head],c.idx+1,v=>c.idx=v-1,'來源欄');src.disabled=!g.method;
            const key=check(c.pk?'PK':'鍵',c.key,v=>c.key=v);key.firstChild.disabled=!!c.pk;
            const fixed=field(c.fixed,v=>c.fixed=v,'固定文字');
            const kind=pick(kinds,kinds.indexOf(c.type),v=>{c.type=kinds[v];fixed.hidden=c.type!=='固定文字'},'型別');
            fixed.hidden=c.type!=='固定文字';
            list.append(box(name,el('small',required(c)?'必填':c.def?'DEFAULT':'選填'),src,kind,key,fixed))
        })
    }
    const bar=box(search);
    if(g.method)bar.append(btn('按欄名配對',()=>{cols.forEach(c=>c.idx=g.head.indexOf(c.name));draw()}));
    show('欄位設定 · 目標 ← 來源',el('p','日期 YYYY-MM-DD，可附 HH:MM:SS。TIMESTAMP 支援小數秒。含時區請先預覽日期轉換。未配對的選填及預設欄會略過。'),bar,list,
        box(check('空白轉 NULL',nulls,v=>nulls=v),gap(),btn('套用',()=>{
            const reuse=g.method?repeatedSources(cols):'';
            if(reuse&&!confirm('來源欄位重複：'+reuse+'。確定要將同一來源寫入多個目標欄位？'))return;
            checkpoint();g.approvedReuse=reuse;g.cols=cols;g.nulls=nulls;close();redraw()
        },'go')));
    draw()
 }
 function visible(){
    return [...g.pins,...g.order.filter(j=>!g.pins.includes(j))].filter(j=>!g.hidden.includes(j)&&(!g.only||binding(j)))
 }
 function jump(i,j){
    if(j<0){mapping();return}
    zoom=-1;g.hidden=g.hidden.filter(k=>k!==j);if(!binding(j))g.only=false;
    g.page=Math.floor(i/pageSize);render();
    const a=grid.querySelector('[data-cell="'+i+'-'+j+'"]')||grid.querySelector('[data-col="'+j+'"]');
    if(a){
        a.focus({preventScroll:true});a.scrollIntoView({block:'center',inline:'center'});
        if(!a.parentElement.classList.contains('frozen')){
            const pinned=Array.from(grid.querySelectorAll('th.frozen')).reduce((w,c)=>w+c.offsetWidth,76);
            const delta=a.getBoundingClientRect().left-scroll.getBoundingClientRect().left-pinned;
            if(delta<0)scroll.scrollLeft+=delta
        }
        highlight(i);locate(i)
    }
 }
 function columns(){
    const list=el('div'),q=field('',draw,'搜尋所有欄位（含隱藏）');
    function draw(){
        list.replaceChildren();
        for(const j of g.order){
            const h=g.head[j];if(!h.toUpperCase().includes(q.value.toUpperCase()))continue;
            const toggle=(key,v)=>{g[key]=g[key].filter(k=>k!==j);if(v)g[key].push(j);draw();render()};
            list.append(box(el('strong',h),gap(),check('顯示',!g.hidden.includes(j),v=>toggle('hidden',!v)),
                check('釘選',g.pins.includes(j),v=>{if(v&&g.pins.length===3){alert('最多釘選三欄');draw()}else toggle('pins',v)}),
                btn('定位',()=>{close();jump(g.page*pageSize,j)})))
        }
    }
    show('搜尋與管理欄位',box(q,btn('全部顯示',()=>{g.hidden=[];g.only=false;draw();render()})),list,
        box(el('small','隱藏不影響 SQL。窄視窗會暫停部分釘選。'),gap(),btn('完成',close,'go')));
    draw();q.focus()
 }
 function stats(status){
    summary.textContent=g.values.length+' 列　已選 '+g.sel.filter(Boolean).length+'　欄位 '+visible().length+'/'+g.head.length+'　'+status
 }
 function highlight(i){
    grid.querySelectorAll('.linked').forEach(x=>x.classList.remove('linked'));
    grid.querySelector('[data-row="'+i+'"]')?.classList.add('linked')
 }
 function preview(parts){
    links.replaceChildren();ranges=[];let offset=0;
    for(const {i,text} of parts){
        ranges.push({i,start:offset,end:offset+text.length});offset+=text.length+2;
        links.append(btn('第 '+(i+1)+' 列',()=>jump(i,visible()[0]??0)))
    }
    output.value=parts.map(p=>p.text).join('\n\n');
    links.hidden=!parts.length
 }
 function locate(i){
    const p=ranges.find(p=>p.i===i);if(!p)return;
    highlight(i);output.setSelectionRange(p.start,p.end);
    output.scrollTop=output.value.slice(0,p.start).split('\n').length*parseFloat(getComputedStyle(output).lineHeight)-36;
    for(const b of links.children)b.classList.toggle('active',b===links.children[ranges.indexOf(p)])
 }
 function generate(all){
    if(g.stale){feedback.textContent='連線已變更，請由 Explorer 重新載入資料表，核對映射後再產生 SQL。';return}
    g.validate=all;g.sql='';g.parts=[];const seen=new Set(),warn=new Set(),out=[],errors=[];let size=0,checked=0;
    feedback.replaceChildren();feedback.classList.remove('devError');preview([]);
    grid.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
    for(const [i,r] of g.values.entries()){
        if(!g.sel[i])continue;
        checked++;
        try{
            if(r.some(x=>x.length>LIMIT.text))fail('超出欄位長度上限');
            const sql=statement(r,seen,warn);
            if(sql.includes('&'))warn.add('請核對 SQL*Plus 替代變數');
            size+=sql.length;if(size>5000000){errors.push(el('span','輸出超過 500 萬字元'));break}
            out.push({i,text:sql})
        }catch(e){
            const c=g.cols.find(c=>e.message.startsWith(c.name+' '))||(e.message.includes('重複')&&g.cols.find(c=>c.key));
            const j=c?.idx??-1;
            errors.push(btn('第 '+(i+1)+' 列 · '+e.message,()=>jump(i,j)));
            grid.querySelector('[data-row="'+i+'"]')?.classList.add('err')
        }
        if(!all)break
    }
    const scope=(all?'完整驗證':'首列預覽')+' '+checked+'/'+g.sel.filter(Boolean).length+' 列';
    if(errors.length){
        feedback.append(el('strong',scope+' · 每列顯示首項錯誤 '),...errors);
        feedback.classList.add('devError');stats(scope+' · '+errors.length+' 項錯誤');return
    }
    if(!out.length){
        feedback.textContent=g.values.length?'請勾選要產生的資料列':'貼上資料後即可預覽 SQL';stats('待選取');return
    }
    preview(out);
    if(all){g.sql=output.value;g.parts=out}
    feedback.textContent=g.notice=(all?'已產生 '+out.length+' 筆':'首列預覽')+' · 僅供審閱，未執行 '+[...warn].join(' · ');
    stats(scope+' · 通過')
 }
 function invalidate(){
    revision++;dirty=true;g.validate=false;g.sql='';g.parts=[];g.notice='';preview([]);grid.querySelectorAll('.err').forEach(x=>x.classList.remove('err'));
    feedback.classList.remove('devError');feedback.textContent='請重新產生';stats('待驗證');if(g.auto)generate(false)
 }
 function redraw(){g.validate=false;g.sql='';g.parts=[];g.notice='';dirty=true;revision++;render()}
 function selectRange(){
    const s=prompt('列號或範圍，例如 1,3-5','1-'+g.values.length);if(!s)return;
    const ranges=s.split(',').map(x=>x.split('-').map(Number));
    if(ranges.some(a=>a.length>2||a.some(i=>i<1||i>g.values.length||!Number.isInteger(i))||a[1]<a[0]))return alert('請核對範圍');
    g.sel=g.values.map((_,i)=>ranges.some(([l,h=l])=>i>=l-1&&i<h));redraw()
 }
 function fit(j){
    g.widths[j]=Math.max(140,Math.min(560,Math.max(g.head[j].length*9+48,...g.values.map(r=>r[j].length*10+30))))
 }
 function resize(){
    const cols=visible(),table=grid.querySelector('table');
    let left=76,pinning=true;
    cols.forEach((j,k)=>{
        const width=g.widths[j];table.querySelector('colgroup').children[k+1].style.width=width+'px';
        pinning=pinning&&g.pins.includes(j)&&left+width<scroll.clientWidth*.72;
        for(const row of table.rows){
            const cell=row.cells[k+1];cell.classList.toggle('frozen',pinning);cell.style.left=pinning?left+'px':''
        }
        left+=width
    });
    table.style.width=left+44+'px'
 }
 const observer=new ResizeObserver(()=>{if(scroll?.isConnected)resize()});
 function mark(a,b){
    anchor=a;extent=b;
    marks.forEach(x=>x.classList.remove('marked'));marks=[];
    const cols=visible(),l=cols.indexOf(a.j),r=cols.indexOf(b.j),rows=scroll.querySelector('tbody').rows;
    for(let i=Math.min(a.i,b.i);i<=Math.max(a.i,b.i);i++){
        for(let k=Math.min(l,r);k<=Math.max(l,r);k++){
            const cell=rows[i%pageSize].cells[k+1];cell.classList.add('marked');marks.push(cell)
        }
    }
 }
 function fill(){
    if(!marks.length)return alert('先拖曳或按住 Shift 選取儲存格');
    const value=prompt('填入 '+marks.length+' 格');if(value===null)return;
    checkpoint();marks.forEach(x=>{const [i,j]=x.firstChild.dataset.cell.split('-');g.values[i][j]=value});redraw()
 }
 function header(j){
    const h=g.head[j],c=binding(j),th=el('th');
    const b=btn('',()=>{
        if(g.method)return mapping();
        const a=$('devTpl');a.setRangeText(token(j),a.selectionStart,a.selectionEnd,'end');g.template=a.value;invalidate();a.focus()
    });
    b.dataset.col=j;b.draggable=true;
    b.ondragstart=e=>{dragColumn=j;e.dataTransfer.setData('text/plain',abc(j))};
    b.ondragend=()=>dragColumn=null;
    th.ondragover=e=>e.preventDefault();
    th.ondrop=e=>{
        if(dragColumn==null)return;
        e.preventDefault();e.stopPropagation();
        const k=g.order.indexOf(j);g.order.splice(g.order.indexOf(dragColumn),1);g.order.splice(k,0,dragColumn);
        g.pins=g.order.filter(n=>g.pins.includes(n));dragColumn=null;render()
    };
    const desc=(g.method?'':token(j)+' · ')+(c?(c.dbType||c.type)+(c.pk?' · PK':c.key?' · 鍵':'')+(c.def?' · DEFAULT':!c.nullable&&!c.pk?' · 必填':''):'未映射');
    b.title=h+' · '+desc;b.append(el('strong',h),el('small',desc));
    const edge=el('span',undefined,'colGrip');edge.title='拖曳調整欄寬，雙擊自動調整';
    edge.onpointerdown=e=>{
        const x=e.clientX,w=g.widths[j];edge.setPointerCapture(e.pointerId);
        edge.onpointermove=p=>{if(edge.hasPointerCapture(p.pointerId)){g.widths[j]=Math.round(Math.min(560,Math.max(140,w+p.clientX-x)));resize()}}
    };
    edge.onpointerup=rememberWidths;edge.ondblclick=()=>{fit(j);resize();rememberWidths()};
    th.classList.toggle('unmapped',!c); th.classList.toggle('pinned',g.pins.includes(j));
    const pin=el('span',g.pins.includes(j)?'◆':'◇','pinCol');
    pin.setAttribute('role','button');pin.tabIndex=0;
    pin.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();pin.click()}};
    pin.onclick=()=>{
        g.pins=g.pins.includes(j)?g.pins.filter(x=>x!==j):[...g.pins,j];render()
    };
    pin.title=(g.pins.includes(j)?'取消固定 ':'固定 ')+h; pin.setAttribute('aria-label',pin.title);
    th.append(b,pin,edge);return th
 }
 function gridView(){
    observer.disconnect();anchor=extent=drag=null;marks=[];
    grid=el('div',undefined,'devGrid');scroll=el('div',undefined,'sheetScroll');
    scroll.tabIndex=0;scroll.setAttribute('role','region');scroll.setAttribute('aria-label','資料列捲動區');
    scroll.addEventListener('keydown',e=>{
        if(e.target!==e.currentTarget||e.altKey||e.shiftKey||e.ctrlKey||e.metaKey)return;
        const pane=e.currentTarget;
        const pos={Home:0,End:pane.scrollHeight,PageDown:pane.scrollTop+pane.clientHeight,PageUp:pane.scrollTop-pane.clientHeight};
        if(Object.hasOwn(pos,e.key)){e.preventDefault();pane.scrollTop=pos[e.key]}
    });
    const table=el('table'),group=el('colgroup'),tr=table.createTHead().insertRow(),cols=visible();
    table.prepend(group);
    for(const width of [76,...cols.map(j=>g.widths[j]),44]){
        const col=el('col');col.style.width=width+'px';group.append(col)
    }
    const first=el('th');first.append(check('全選',g.sel.length&&g.sel.every(Boolean),v=>{g.sel.fill(v);redraw()}));
    tr.append(first,...cols.map(header),el('th',''));
    const rows=table.createTBody(),pages=Math.max(1,Math.ceil(g.values.length/pageSize));
    g.page=Math.min(g.page,pages-1);
    const start=g.page*pageSize;
    g.values.slice(start,start+pageSize).forEach((r,n)=>{
        const i=start+n,line=rows.insertRow();line.dataset.row=i;
        line.insertCell().append(check(String(i+1),g.sel[i],v=>{g.sel[i]=v;redraw()}));
        line.cells[0].onclick=()=>locate(i);
        cols.forEach((j,k)=>{
            const a=field(r[j],t=>{r[j]=t;invalidate()},g.head[j]+' '+(i+1));
            a.removeAttribute('placeholder');a.dataset.cell=i+'-'+j;
            a.onbeforeinput=()=>checkpoint();
            a.onpointerdown=e=>{
                if(e.shiftKey&&anchor){e.preventDefault();mark(anchor,{i,j});return}
                drag={i,j};mark(drag,drag);locate(i)
            };
            a.onpointerenter=e=>{if(e.buttons===1&&drag)mark(drag,{i,j})};
            a.onkeydown=e=>{
                if(e.isComposing||e.ctrlKey)return;
                const move={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0],Enter:[1,0]}[e.key];
                if(!move)return;
                const y=i+move[0],x=cols[k+move[1]];if(y<0||y>=g.values.length||x==null)return;
                e.preventDefault();
                if(Math.floor(y/pageSize)!==g.page)return jump(y,x);
                const next=rows[y-start].cells[k+move[1]+1].firstChild;
                next.focus();next.select();mark(e.shiftKey&&anchor?anchor:{i:y,j:x},{i:y,j:x});locate(y)
            };
            a.onpaste=e=>{const s=e.clipboardData.getData('text/plain');if(/[\t\n]/.test(s)){e.preventDefault();paste(s)}};
            line.insertCell().append(a)
        });
        line.insertCell().append(btn('×',()=>{checkpoint();g.values.splice(i,1);g.sel.splice(i,1);redraw()}))
    });
    scroll.append(table);grid.append(scroll);
    if(!g.values.length){
        grid.classList.add('empty');
        grid.append(btn('貼上 Excel / CSV 資料　·　Ctrl + V 或拖放檔案',()=>paste(),'emptyPaste'))
    }
    const sheet=g;scroll.onscroll=e=>{if(!e.target.isConnected)return;sheet.left=e.target.scrollLeft;sheet.top=e.target.scrollTop};
    observer.observe(scroll);
    const move=d=>{g.page+=d;g.top=0;render()};
    pager=box(btn('上一頁',()=>move(-1)),el('small',(g.page+1)+' / '+pages),btn('下一頁',()=>move(1)));
    pager.firstChild.disabled=!g.page;pager.lastChild.disabled=g.page===pages-1;pager.hidden=pages===1;
    grid.ondragover=e=>e.preventDefault();grid.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)file(e.dataTransfer.files[0])};return grid
 }
 document.addEventListener('paste',e=>{
    if(!grid?.isConnected||document.querySelector('dialog[open]')||e.target.closest?.('input,textarea,[contenteditable]'))return;
    e.preventDefault();paste(e.clipboardData.getData('text/plain'))
 });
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
        btn('匯入',()=>importLibrary(draw))),list);draw()
 }
 function importLibrary(draw){
    choose('.json',async f=>{
            try{
                if(f.size>500000)fail('');
                const arr=JSON.parse(await f.text());
                if(!Array.isArray(arr)||arr.length+library.length>100)fail('');
                library.push(...arr.map(({name,cat,sql,fmt=0,plain=false,star=false})=>{
                    if(![name,cat,sql].every(x=>typeof x==='string')||![0,1,2].includes(fmt)||typeof plain!=='boolean')fail('');
                    return {name,cat,sql,fmt,plain,star:star===true}
                }));dirty=true;draw()
            }catch{alert('請核對範本格式，最多 100 筆。')}
        })

 }
 function edit(i,source){
    const t={name:'',cat:'自訂',sql:'',fmt:0,plain:false,...(source||library[i])};
    show('範本設定',box(field(t.name,v=>t.name=v,'名稱'),field(t.cat,v=>t.cat=v,'分類'),pick(formats,t.fmt,v=>t.fmt=v,'佔位符'),
        check('純文字，不套用 SQL 引號',t.plain,v=>t.plain=v)),field(t.sql,v=>t.sql=v,'內容',true),
        btn('儲存至本次工作階段',()=>{
            if(!t.name.trim()||!t.sql.trim()||(i==null&&library.length>=100))return alert('請核對內容及數量');
            library[i??library.length]=t;dirty=true;if(stage.querySelector(".v9Pair")){close();go("templates")}else templates()
        },'go'))
 }
 const recent=[], drafts=[{name:'查詢草稿',text:''}];
 let current=drafts[0];
 function hub(){
    const search=field('',draw,'搜尋名稱、Package 或內容'),filters=box(),items=el('div'),preview=el('section');
    const wrap=el('div',undefined,'v9Pair'),left=el('section');
    let filter=0,chosen=null;
    const touch=t=>{const i=recent.indexOf(t);if(i>=0)recent.splice(i,1);recent.unshift(t);recent.length=Math.min(12,recent.length)};
    const controls=box(btn('參數映射範本',()=>go('batchTemplates')),btn('SQL 範本庫',templates),gap(),
        btn('匯入 JSON',()=>importLibrary(draw)),btn('匯出 JSON',()=>save('templates.json',JSON.stringify(library,null,2))),btn('新增範本',()=>edit(),'go'));
    const batchIO=btn('映射檔案 ▾',()=>show('參數映射檔案',
        btn('匯入映射',()=>{close();go('tplIn')}),btn('匯出映射',()=>{close();go('tplOut')})),'batchIO');
    controls.classList.add('hubActions');filters.classList.add('hubFilters');
    batchIO.setAttribute('aria-haspopup','dialog');
    controls.insertBefore(batchIO,controls.children[2]);
    controls.children[0].dataset.go='batchTemplates';controls.children[1].dataset.go='sqlTemplates';
    controls.children[0].onclick=controls.children[1].onclick=null;
    function draw(){
        const all=[...library,...procedures], proc=t=>procedures.includes(t);
        const fav=t=>proc(t)?'favorite':'star';
        const arr=(filter===2?recent:all).filter(t=>all.includes(t)&&
            (!filter||filter===2||filter===1&&t[fav(t)]||filter===3&&!proc(t)&&!t.plain||filter===4&&proc(t)||filter===5&&t.plain)&&
            [t.name,t.cat,t.category,t.sql,t.template?.procedure].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()));
        if(!arr.includes(chosen))chosen=arr[0];
        filters.replaceChildren(...['全部','★ 收藏','最近使用','SQL','程序','文字'].map((x,i)=>btn(x,()=>{filter=i;draw()},filter===i?'active':'')));
        [...filters.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===filter)));
        items.replaceChildren(el('small',arr.length+' 個範本 · 本次工作階段'));
        preview.replaceChildren(el('h2','範本預覽'));
        for(const t of arr){
            const row=box(btn(t.name,()=>{chosen=t;touch(t);draw()},chosen===t?'active':''),el('small',proc(t)?'程序':t.cat),btn(t[fav(t)]?'★':'☆',()=>{t[fav(t)]=!t[fav(t)];draw()}));
            row.firstChild.title=t.name;
            row.firstChild.setAttribute('aria-pressed',String(chosen===t));
            row.lastChild.setAttribute('aria-pressed',String(!!t[fav(t)]));
            row.lastChild.setAttribute('aria-label',(t[fav(t)]?'取消收藏 ':'收藏 ')+t.name);
            items.append(row)
        }
        const t=chosen;
        if(!t){
            preview.append(el('p','沒有符合的範本，請調整篩選或新增。'),
                btn('清除篩選',()=>{search.value='';filter=0;draw();search.focus()}));return
        }
        const content=proc(t)?t.template.procedure:t.sql;
        preview.append(el('h3',t.name),el('small',(t.category||t.cat||'一般')+' · '+(proc(t)?'程序':t.plain?'文字':'SQL')),el('pre',content));
        if(proc(t)){
            preview.append(btn('開啟參數映射範本',()=>{touch(t);$('libSearch').value=t.name;go('batchTemplates')},'go'))
        }else preview.append(box(btn('複製內容',()=>copyText(content)),btn('編輯',()=>edit(library.indexOf(t))),
            btn('更多…',()=>show('範本操作',btn('建立副本',()=>edit(null,{...t,name:t.name+' 副本'})),btn('匯出 JSON',()=>save('template.json',JSON.stringify([t]))),btn('刪除',()=>{if(confirm('刪除範本？')){library.splice(library.indexOf(t),1);dirty=true;close();draw()}}))),
            btn('套用',()=>{if(create()){touch(t);Object.assign(g,{name:t.name,template:t.sql,fmt:t.fmt||0,plain:!!t.plain});redraw()}}),
            btn('開啟編輯器',()=>{touch(t);put(t.sql,t.name)},'go')));
        preview.append(el('p','本機工作階段 · SQL 與文字請另行匯出。程序使用既有核對流程。','hint'))
    }
    left.append(search,filters,items);items.className='hubItems';
    const grip=el('div',undefined,'hubGrip');grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-label','調整範本清單寬度');
    let percent=40;
    function split(v){percent=Math.max(25,Math.min(65,v));wrap.style.setProperty('--hub',percent+'%')}
    try{const v=Number(localStorage.getItem('odms.desktop.hub.width'));if(v>=25&&v<=65)split(v)}catch{}
    const store=()=>{try{localStorage.setItem('odms.desktop.hub.width',String(percent))}catch{}};
    grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
    grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))split(100*(e.clientX-wrap.getBoundingClientRect().left)/wrap.clientWidth)};
    grip.onpointerup=store;
    grip.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();split(percent+(e.key==='ArrowLeft'?-2:2));store()}};
    grip.ondblclick=()=>{split(40);store()};
    wrap.append(left,grip,preview);stage.append(controls,wrap);draw()
 }
 // Tab operations only mutate the in-memory lists. Never store a draft in preferences.
 function bar(list,active,select,add){
    const strip=box(),root=box(strip,btn('＋',add),btn('⌄',()=>show('已開啟分頁',...list.map(d=>btn(d.name,()=>{close();select(d)})))),btn('⋯',()=>optionsFor(active)));
    root.classList.add('v9Tabs'); strip.classList.add('v9Strip');
    root.children[1].title='新增分頁';root.children[2].title='所有分頁';root.children[3].title='分頁操作';
    function remove(d,others=false){
        const doomed=list.filter(x=>!x.pin&&(others?x!==d:x===d));
        if(!doomed.length||!confirm('關閉所選分頁並捨棄內容？'))return;
        close();for(const x of doomed)list.splice(list.indexOf(x),1);
        if(!list.length){if(list===sheets)g=null;add()}else select(others?d:list.includes(active)?active:list.at(-1))
    }
    function rename(d){const n=prompt('分頁名稱',d.name)?.trim();if(n&&n.length<=100){d.name=n;close();select(d)}}
    function optionsFor(d){
        show('分頁操作 · '+d.name,btn(d.pin?'取消固定':'固定分頁',()=>{d.pin=!d.pin;close();select(d)}),
            btn('重新命名',()=>rename(d)),btn('複製分頁',()=>{
                if(list.length>=10)return alert('最多 10 個分頁');
                const copy=structuredClone({...d,undo:[],redo:[],pin:false,name:d.name+' 副本'});
                list.push(copy);close();select(copy)
            }),btn('關閉其他未固定分頁',()=>remove(d,true)),btn('關閉此分頁',()=>remove(d)))
    }
    list.forEach((d,i)=>{
        const group=box(),button=btn((d.pin?'◆ ':'')+(i+1)+'　'+d.name,()=>{if(d!==active)select(d)},d===active?'active':'');
        if(list===drafts&&d.text!==(d.base||''))button.classList.add('wfDirty');button.title=d.name;button.ondblclick=()=>rename(d);button.oncontextmenu=e=>{e.preventDefault();optionsFor(d)};
        button.onauxclick=e=>{if(e.button===1)remove(d)};
        button.setAttribute('aria-selected',String(d===active));
        const x=btn('×',()=>remove(d));x.setAttribute('aria-label','關閉 '+d.name);x.disabled=!!d.pin;
        group.append(button,x);strip.append(group);
        if(d===active)requestAnimationFrame(()=>{if(group.isConnected)group.scrollIntoView({block:'nearest',inline:'nearest'})})
    });
    return root
 }
 function put(text,name){
    if(name||text&&current.text){
        if(drafts.length>=10)return alert('最多 10 個草稿，請先關閉一個。');
        current={name:name||'草稿 '+(drafts.length+1),text:''};drafts.push(current)
    }
    if(current.text)history.push(current.text);if(history.length>10)history.shift();dirty=true;current.text=text;go('editor')
 }
 function editor(){
    const a=field(current.text,v=>{current.text=v;dirty=true},'本機 SQL 草稿 · 不執行',true);a.id='devEditor';
    const tabs=bar(drafts,current,d=>{current=d;editor()},()=>put('','草稿 '+(drafts.length+1)));
    workflow.editor(stage,current,tabs,box(btn('上一份',()=>{if(history.length){current.text=history.pop();editor()}else if(drafts.length>1){current=drafts[(drafts.indexOf(current)+drafts.length-1)%drafts.length];editor()}}),
        btn('複製',()=>copyText(current.text)),btn('下載',()=>save('draft.sql',current.text)),btn('另存範本',()=>edit(null,{name:current.name,sql:current.text})),btn('清空',()=>{if(!current.text||confirm('清空目前 SQL 草稿？'))put('')})),a,library,()=>{dirty=true})
 }
 function act(i){
    if(!g.sql)return alert('請先產生完整輸出');
    if(i===0)copyText(g.sql);
    if(i===1)save(g.plain&&!g.method?'output.txt':'output.sql',g.sql);
    if(i===2)put(g.sql);
    if(i===3&&(!g.plain||g.method)){
        for(const p of g.parts){
            p.text=p.text.split(/('(?:''|[^'])*'|--[^\n]*|\/\*[\s\S]*?\*\/)/).map((s,i)=>i%2?s:g.method?s.replace(/, /g,',\n    '):s.replace(/[ \t]+(VALUES|WHERE|FROM|SET)\b/gi,'\n$1')).join('')
        }
        preview(g.parts);g.sql=output.value
    }
 }
 document.addEventListener('keydown',e=>{
    if(!e.ctrlKey||e.isComposing||!stage.querySelector('.devDoc')||document.querySelector('dialog[open]'))return;
    if(e.key==='Enter'){e.preventDefault();generate(true)}
    if(['z','y'].includes(e.key.toLowerCase())&&!e.target.closest?.('textarea,input:not([data-cell])')){
        e.preventDefault();restore(e.key.toLowerCase()==='z'&&!e.shiftKey)
    }
 });
 function render(){
    if(!g)return create();
    modeLayout();
    const doc=el('div',undefined,'devDoc'),layoutBox=el('div',undefined,'devZones'+(layout?' devSplit':''));
    const tabs=bar(sheets,g,s=>{g=s;zoom=-1;render()},()=>create());
    if(g.values.length)tabs.append(btn('範圍編輯',()=>window.odmsWorkbench?.openGrid()));
    tabs.append(gap(),btn('範本庫',templates),pick(['Classic','Split'],layout,i=>{layout=i;remember();render()},'布局'));
    doc.append(tabs);
    doc.append(box(...['快速範本','SQL Builder','資料庫輔助'].map((s,i)=>btn(s,()=>{
        if(i===2&&!g.meta){alert('請在已連線的物件樹右鍵選擇資料表，再按「產生 SQL」。');go('explore');return}
        if(g.meta&&i!==2){if(create()){g.method=i;restoreWidths(g);zoom=-1;redraw()}return}
        g.method=i;restoreWidths(g);zoom=-1;redraw()
    },g.method===i?'active':'')),gap(),check('首列預覽',g.auto,v=>{g.auto=v;invalidate()}),btn('欄位設定',mapping),btn(g.plain&&!g.method?'產生文字':'產生 SQL',()=>generate(true),'go')));
    const expand=i=>{
        const b=btn(zoom===i?'還原':'⛶',()=>{zoom=zoom===i?-1:i;render()});
        b.title=(zoom===i?'還原':'放大')+['目標','資料','輸出'][i];
        b.setAttribute('aria-label',b.title);return b
    };
    let top;
    if(!g.method){
        const a=field(g.template,v=>{g.template=v;invalidate()},'使用 {0}、{A} 或欄名',true);a.id='devTpl';
        top=panel(box(el('b',g.plain?'01　純文字範本':'01　SQL 範本'),gap(),pick(formats,g.fmt,f=>{
            g.template=g.template.replace(/\{[\w$#]+\}/g,m=>{const j=g.head.findIndex((_,i)=>token(i)===m);return j<0?m:token(j,f)});
            g.fmt=f;redraw()
        },'佔位符'),btn('儲存範本',()=>edit(null,{name:g.name,sql:g.template,fmt:g.fmt,plain:g.plain})),expand(0)),a)
    }else{
        const a=field(g.target,v=>{g.target=v;g.pref=null;invalidate()},'SCHEMA.TABLE');a.readOnly=g.meta;a.onchange=()=>restoreWidths(g);
        const details=el('details'),list=box(...g.cols.map(c=>btn((c.key?'◆ ':'')+c.name+' · '+c.type,mapping)));
        list.classList.add('devWrap');details.append(el('summary',g.cols.length+' 欄 · '+g.cols.filter(c=>c.key).length+' 鍵'));
        details.open=!!g.expanded;details.ontoggle=()=>{if(details.isConnected){g.expanded=details.open;top.classList.toggle('compactTarget',!details.open&&zoom<0&&!layout)}};
        top=panel(box(el('b','01　目標'),pick(operations,operations.indexOf(g.op),i=>{g.op=operations[i];invalidate()},'SQL 類型'),a,details,expand(0)));
        top.append(list);list.hidden=!details.open;
        details.addEventListener('toggle',()=>{
            list.hidden=!details.open;
            if(top.isConnected&&zoom<0&&!layout&&!!top.nextElementSibling?.classList.contains('devResize')!==details.open){
                render();stage.querySelector('details summary')?.focus()
            }
        });
        if(!g.expanded&&zoom<0&&!layout)top.classList.add('compactTarget')
    }
    summary=el('small');links=box();links.classList.add('devLinks');
    const mid=panel(box(el('b','02　資料'),btn('搜尋欄位',columns),check('只看已映射',g.only,v=>{g.only=v;render()}),btn('自動欄寬',()=>{g.order.forEach(fit);resize();rememberWidths()}),gap(),btn('貼上資料',()=>paste(),'active'),btn('Excel / CSV',()=>choose('.xlsx,.csv,.tsv,.txt',file)),
        btn('＋ 列',()=>{if(g.values.length<500){checkpoint();g.page=Math.floor(g.values.length/pageSize);g.values.push(g.head.map(()=>''));g.sel.push(true);redraw();scroll.scrollTop=scroll.scrollHeight}}),
        btn('更多 ▾',()=>show('資料操作',btn('＋ 欄',()=>{close();const h=prompt('輸入欄名')?.toUpperCase();if(!h)return;if(!ident(h)||g.head.includes(h)||g.head.length>=100)return alert('請核對欄名和數量');checkpoint();g.head.push(h);resetColumns();g.values.forEach(r=>r.push(''));if(!g.meta)g.cols.push({...metadata([h])[0],idx:g.head.length-1});redraw()}),
        btn('選取範圍',()=>{close();selectRange()}),btn('清空',()=>{close();if(confirm('清空分頁資料？')){checkpoint();g.values=[];g.sel=[];redraw()}})),'dataMore'),expand(1)),gridView());
    mid.firstChild.classList.add('dataTools');
    mid.firstChild.querySelector('.dataMore').setAttribute('aria-haspopup','dialog');
    const convert=btn('日期轉換',reviewDates);
    convert.hidden=!g.cols.some(temporal);
    mid.append(box(summary,gap(),pager,convert,btn('復原',()=>restore(true)),btn('重做',()=>restore(false)),btn('填入',fill)));
    feedback=el('div',g.notice,'devNotice');output=el('textarea');output.readOnly=true;output.id='devOutput';output.value=g.sql;
    const end=panel(box(el('b','03　輸出'),gap(),...['格式化','複製','下載','草稿'].map((s,i)=>btn(s,()=>act((i+3)%4))),expand(2)),feedback,links,output);
    output.onclick=()=>{
        const p=ranges.find(r=>output.selectionStart>=r.start&&output.selectionStart<=r.end);
        if(p)jump(p.i,visible()[0]??0)
    };
    layoutBox.classList.toggle('classicView',!layout&&zoom<0);
    const panes=[top,mid,end];
    panes.forEach((p,i)=>{
        if(zoom>=0&&zoom!==i)return;
        if(!layout&&zoom<0)p.style.flex=sizes[i]+' 1 0';
        layoutBox.append(p);
        if(i===2||layout||zoom>=0)return;
        const handle=el('div',undefined,'devResize');handle.tabIndex=0;handle.setAttribute('role','separator');
        if(i===0&&top.classList.contains('compactTarget'))return;
        const shift=dy=>{
            const a=panes.map(x=>x.offsetHeight),mins=[top.classList.contains('compactTarget')?46:105,194,110];
            const d=Math.max(mins[i]-a[i],Math.min(dy,a[i+1]-mins[i+1]));
            if(i===0)top.classList.remove('compactTarget');
            if(i===1&&top.classList.contains('compactTarget'))a[0]=sizes[0]*(a[1]+a[2])/(sizes[1]+sizes[2]);
            a[i]+=d;a[i+1]-=d;sizes=a;panes.forEach((x,j)=>x.style.flex=a[j]+' 1 0')
        };
        handle.setAttribute('aria-label',i?'調整資料及輸出高度':'調整目標及資料高度');
        handle.title='拖曳或按上下鍵，雙擊還原預設比例';
        handle.ondblclick=()=>{sizes=defaultSizes[g.method].slice();remember();render()};
        handle.onpointerdown=e=>handle.setPointerCapture(e.pointerId);
        handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))shift(e.movementY)};
        handle.onpointerup=remember;handle.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();shift(e.key==='ArrowUp'?-12:12);remember()}};
        layoutBox.append(handle)
    });
    doc.append(layoutBox);stage.replaceChildren(doc);
    resize();scroll.scrollLeft=g.left;scroll.scrollTop=g.top;
    if(g.sql){preview(g.parts);stats('完整驗證 '+g.parts.length+'/'+g.parts.length+' 列 · 通過')}
    else if(g.validate||g.auto)generate(!!g.validate);
    else{preview([]);stats('待驗證')}
 }
 window.odmsDocumentStats=()=>({drafts:drafts.length,sheets:sheets.length,characters:drafts.reduce((n,d)=>n+d.text.length,0),unsaved:drafts.filter(d=>d.text!==(d.base||'')).length});
 document.addEventListener('odms-session-ended',()=>{
    for(const sheet of sheets)if(sheet.meta){
        sheet.stale=true;sheet.sql='';sheet.parts=[];sheet.undo=[];sheet.redo=[];
        sheet.notice='原有 Metadata 已失效，保留資料供核對。'
    }
    if(g?.stale&&stage.querySelector('.devDoc')){revision++;preview([]);feedback.textContent=g.notice}
 });
 // Walkthroughs use separate, labelled local documents and the same editing/validation paths.
 function walkthrough(n){
    if(n>=11&&n<=20){
        const samples=[
            'SELECT |\n       FROM DEMO.T_SAMPLE\n      WHERE DEPARTMENT_ID = 10\n   ORDER BY NAME;',
            "|select 'where', q'[it''s from]'\nFROM DUAL; -- select\nselect 2 FROM DUAL;",
            'SELECT |OLD_NAME|, PERSON_ID FROM DEMO.T_SAMPLE;',
            'SELECT t.| FROM DEMO.T_SAMPLE t;', 'SELECT NAME| FROM DEMO.T_SAMPLE;',
            'SELECT |NAME| FROM DEMO.T_SAMPLE ORDER BY NAME;',
            "|select q'[from where]', NAME from DEMO.T_SAMPLE; -- select|",
            'SELECT | FROM DEMO.T_SAMPLE;', '|', 'SELECT NAME |FROM DEMO.T_SAMPLE;'
        ];
        const sample=samples[n-11],text=sample.replaceAll('|',''),start=sample.indexOf('|'),end=Math.max(start,sample.lastIndexOf('|')-1);
        const old=drafts.find(d=>d.demo===n);
        if(old){current=old;go('editor');return}
        if(drafts.length>=10){alert('最多 10 個草稿，請先關閉一個。');return}
        current={name:'演練 2H.'+n,demo:n,text,base:n===20?'SELECT * FROM DEMO.T_SAMPLE;':text,cursor:start,end};
        drafts.push(current);go('editor');
        if(n===19)stage.querySelector('.wfSide .wfRow button:last-child')?.click();
        if(n===20)workflow.compare(current.base,text,current.name);
        return
    }
    if(n<41||n>50)return;
    const sample=sheets.find(s=>s.demo&&!s.stale);
    if(!sample){
        const rows=['PERSON_ID','NAME'].map(name=>[name,'VARCHAR2',80,80,'B',null,null,'N']);
        if(!create({rows,name:'DEMO.T_SAMPLE',scope:'walkthrough-2h'}))return;
        g.demo=true;g.name='演練 · DEMO.T_SAMPLE'
    }else g=sample;
    go('generator');
    if(n===41)return;
    const names=['PERSON_ID','NAME',...Array.from({length:7},(_,i)=>'COL_'+(i+3))];
    const values=['S001','DEMO','3','4','5','6','7','8','9'];
    if(n===43||n===44){names.reverse();values.reverse()}
    reviewPaste([values],names,true,n)
 }

 // Plan C works on a private copy until the user explicitly applies changes.
 function rangeView(){
    if(!g||!g.values.length||g.stale)return null;
    const sheet=g, stamp=revision;
    function check(values){
        const errors=[],sql=[],warn=new Set(),seen=new Set();
        if(g!==sheet||revision!==stamp||sheet.stale)return {errors:[[0,0,'來源已變更，請重新載入']],sql:[],warn:[]};
        if(!values.length||values.length>500||values.some(r=>r.length!==g.head.length))
            return {errors:[[0,0,'限 500 列，欄數須一致']],sql:[],warn:[]};
        let size=0;
        for(const [i,r] of values.entries()){
            const j=r.findIndex(x=>typeof x!=='string'||x.length>LIMIT.text);
            if(j>=0){errors.push([i,j,'欄位過長']);continue}
            if(g.sel[i]===false)continue;
            try{
                const text=statement(r,seen,warn);
                if(text.includes('&'))warn.add('請核對 SQL*Plus 替代變數');
                size+=text.length;
                if(size>5000000){errors.push([i,0,'輸出超過 500 萬字元']);break}
                sql.push(text)
            }catch(e){
                const c=g.cols.find(c=>e.message.startsWith(c.name+' '))||(e.message.includes('重複')&&g.cols.find(c=>c.key));
                errors.push([i,Math.max(0,c?.idx??0),e.message])
            }
        }
        if(!sql.length&&!errors.length)errors.push([0,0,'尚未選取資料列']);
        return {errors,sql,warn:[...warn]}
    }
    return {current:()=>g===sheet&&revision===stamp&&!sheet.stale,head:g.head.slice(),target:g.method?g.target:g.name,op:g.method?g.op:'範本',
        types:g.head.map((_,i)=>binding(i)?.type||'未映射'),values:g.values.map(r=>r.slice()),selected:g.sel.slice(),check,
        apply(values){
            if(check(values).errors.length)return false;
            checkpoint();g.values=values.map(r=>r.slice());g.sel=values.map((_,i)=>g.sel[i]!==false);
            g.sql='';g.notice='';g.parts=[];g.validate=false;revision++;dirty=true;return true
        }}
 }
 return {rangeView,activeDraft:()=>current,walkthrough,hub,render,editor,put,templates,fromBatch,create,hasDrafts:()=>dirty}
}
