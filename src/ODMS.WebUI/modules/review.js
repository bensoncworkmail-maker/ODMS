'use strict';
// Current session only. Imported snapshots are untrusted data, never bridge commands.
const reviewWorkspace=(()=>{
 const root=el('div',undefined,'reviewSpace'),dialog=el('dialog',undefined,'reviewExport');
 document.body.append(dialog);
 let items=[],records=[],left=null,right=null,mode=0,filter=0,query='',epoch=0,serial=0;
 const names=['全部','新增','刪除','修改','相同','只看差異'];
 const div=(cls,...nodes)=>{const n=el('div',undefined,cls);n.append(...nodes);return n};
 const row=(...nodes)=>div('rvRow',...nodes);
 const space=()=>el('span',undefined,'spacer');
 const btn=(name,fn,cls='')=>{const n=el('button',name,cls);n.type='button';n.onclick=fn;return n};
 const route=key=>document.dispatchEvent(new CustomEvent('odms-route',{detail:key}));
 let compared=false,foreign=null,peers='';
 const remote=()=>foreign&&(foreign===left||foreign===right);
 const blank=()=>{filter=0;query=''};
 const tab=(n,ready=false)=>{mode=n;compared=ready;blank();render()};
 function reset(){
    epoch++;foreign=null;items=[];records=[];left=right=null;mode=0;compared=false;blank();dialog.close();dialog.replaceChildren();
    root.replaceChildren();if(root.isConnected)render()
 }
 function add(s){
    if(items.length>=20){alert('本次工作階段最多 20 份快照，請先移除不再需要的項目。');return false}
    if(s.text.length>2000000||s.text.split('\n').length>10000){alert('單份快照最多 200 萬字及 10,000 行。');return false}
    s.created=new Date().toISOString();s.id=++serial;items.push(s);return true
 }
 function capture(t,d,label,open=true){
    const source=t.section==='source',columns=t.section==='columns';
    const text=d.rows.map(r=>source?String(r[1]??'').replace(/[\r\n]+$/,''):t.section==='ddl'?r[0]:JSON.stringify(r)).join('\n');
    // ALL_CONSTRAINTS.SEARCH_CONDITION_VC may truncate even a single result row.
    const preview=t.section==='constraints'&&d.rows.some(r=>r[1]==='C'||r.length<11||r[10]!=null);
    const partial=!!(preview||t.offset||d.hasMore||d.limitReached);
    if(preview)label+=' · CHECK 條件僅供預覽，請核對完整 DDL';
    const item={ticket:d.metadataTicket,section:t.section,title:label+' · '+t.owner+'.'+t.name+' / '+t.section,kind:columns?'columns':source?'source':'lines',text,partial,offset:t.offset||0};
    if(!add(item))return false;
    if(open){right=left?.kind===item.kind?left:items.find(x=>x!==item&&x.kind===item.kind);left=item;mode=0;compared=false;blank()}
    return true
 }
 function review(name,content){
    const rev=epoch,ack=el('input'),label=el('label'),save=btn('下載 JSON',()=>{
        if(rev!==epoch||!ack.checked)return;
        downloadText(name,content,'application/json');dialog.close()
    },'primary');
    ack.type='checkbox';save.disabled=true;ack.onchange=()=>save.disabled=!ack.checked;
    label.append(ack,' 已核對範圍及敏感內容，並獲准儲存至本機');
    dialog.replaceChildren(row(el('h2','匯出審閱'),space(),btn('關閉',()=>dialog.close())),el('pre',content),label,row(space(),save));
    dialog.onclose=()=>dialog.replaceChildren();dialog.showModal()
 }
 function file(){
    const input=el('input'),rev=epoch;input.type='file';input.accept='.json,.sql,.txt';
    input.onchange=async()=>{
        try{
            const f=input.files[0];if(!f)return;
            if(f.size>8000000)throw Error();
            const text=await f.text();if(rev!==epoch)return;
            let item={kind:'source',title:f.name,text:text.replace(/\r\n?/g,'\n'),partial:true,offset:0};
            if(/\.json$/i.test(f.name)){
                const v=JSON.parse(text);
                if(v.format!=='ODMS-snapshot-v1'||!['columns','source','lines'].includes(v.kind)||typeof v.title!=='string'||v.title.length>500||
                   typeof v.text!=='string'||typeof v.partial!=='boolean'||!Number.isSafeInteger(v.offset)||v.offset<0||v.offset>10000000)throw Error();
                item={title:v.title,kind:v.kind,text:v.text,partial:v.partial,offset:v.offset};
                if(item.kind==='columns')columnMap(item)
            }
            item.title='本機 · '+item.title;
            if(!add(item))return;
            if(!left)left=item;else right=item;tab(0)
        }catch{if(rev===epoch)alert('請選擇有效的 ODMS JSON 快照或 8 MB 以內的文字原始碼。')}
    };input.click()
 }
 const lines=s=>s.text===''?[]:s.text.split('\n');
 function columnMap(s){
    const map=new Map();
    for(const line of lines(s)){
        const value=JSON.parse(line);
        if(!Array.isArray(value)||typeof value[0]!=='string'||map.has(value[0])||value.length>100||value.some(x=>x!==null&&typeof x!=='string'&&typeof x!=='number'))throw Error();
        map.set(value[0],JSON.stringify(value.slice(1)))
    }
    return map
 }
 // Columns match by exact name. Bounded lookahead aligns short insertions in source.
 function diff(a,b){
    const out=[];
    function emit(key,l,r){out.push({key,l,r,state:l===r?4:l===undefined?2:r===undefined?1:3})}
    if(a.kind==='columns'){
        const x=columnMap(a),y=columnMap(b);
        for(const k of new Set([...x.keys(),...y.keys()]))emit(k,x.get(k),y.get(k));
    }else{
        const x=lines(a),y=lines(b);let i=0,j=0;
        const next=(p,n,v)=>{for(let k=n+1;k<Math.min(n+25,p.length);k++)if(p[k]===v)return k-n;return Infinity};
        while(i<x.length||j<y.length){
            const l=x[i],r=y[j],same=l===r,dx=same?0:next(x,i,r),dy=same?0:next(y,j,l);
            const useX=l!==undefined&&dx<=dy,useY=r!==undefined&&dy<=dx;
            emit((useX?i+1+a.offset:'—')+' / '+(useY?j+1+b.offset:'—'),useX?x[i++]:undefined,useY?y[j++]:undefined)
        }
    }
    return out
 }
 function selector(s,side){
    const select=el('select');select.setAttribute('aria-label','來源 '+side);
    select.add(new Option('選擇快照',''));
    for(const x of items)select.add(new Option('#'+x.id+' '+x.title,x.id));
    if(s&&s===foreign)select.add(new Option(s.title,'0'));
    select.value=s?.id??'';
    select.onchange=()=>{const x=items.find(v=>v.id===+select.value);if(side==='A')left=x;else right=x;tab(0)};
    return div('rvSource',el('strong','來源 '+side),select,el('small',s?s.kind+' · '+lines(s).length+' 行'+(s.partial?' · 部分或未核實範圍':''):'從 Explorer 加入或匯入本機快照'))
 }
 function results(out){
    const controls=row(),metrics=div('rvMetrics'),body=div('rvBody'),search=el('input'),select=el('select');
    let page=0;
    search.type='search';search.placeholder='搜尋欄位或內容';search.value=query;
    names.forEach((v,i)=>select.add(new Option(v,i)));select.value=filter;select.setAttribute('aria-label','差異狀態');
    const shown=()=>out.filter(x=>(!filter||x.state===filter||filter===5&&x.state!==4)&&[x.key,x.l,x.r].some(v=>v?.toLowerCase().includes(query.toLowerCase())));
    function update(){
        select.value=filter;metrics.replaceChildren();
        for(let i=1;i<=4;i++){
            const b=btn('',()=>{filter=filter===i?0:i;page=0;update()},filter===i?'active':'');
            b.append(el('span',names[i],'rvState s'+i),el('b',String(out.filter(x=>x.state===i).length)));metrics.append(b)
        }
        const rows=shown(),t=el('table'),h=t.createTHead().insertRow(),tb=t.createTBody();
        for(const name of [left.kind==='columns'?'欄位名稱':'行號 A / B','A · '+left.title,'B · '+right.title,'狀態'])h.append(el('th',name));
        for(const x of rows.slice(page*100,page*100+100)){
            const r=tb.insertRow();r.className='state'+x.state;
            r.insertCell().textContent=x.key;
            for(const v of [x.l,x.r])r.insertCell().textContent=left.kind==='columns'&&v!==undefined?
                JSON.parse(v).map(value=>value??'—').join(' · '):v??'—';
            r.insertCell().append(el('span',names[x.state],'rvState s'+x.state))
        }
        const prev=btn('上一頁',()=>{page--;update()}),next=btn('下一頁',()=>{page++;update()});
        prev.disabled=!page;next.disabled=(page+1)*100>=rows.length;
        body.replaceChildren(div('rvScroll',t),row(el('small','顯示 '+rows.length+' / '+out.length+' · 第 '+(page+1)+' 頁'),space(),prev,next))
    }
    search.oninput=()=>{query=search.value;page=0;update()};select.onchange=()=>{filter=+select.value;page=0;update()};
    controls.append(el('h2',left.kind==='source'?'原始碼差異':'結構差異'),space(),search,select,btn('清除篩選',()=>{blank();search.value='';page=0;update()}),
      btn('匯出審閱',()=>review('ODMS-comparison.json',JSON.stringify({A:left.title,B:right.title,partial:left.partial||right.partial,direction:'B → A',rows:shown().map(x=>({...x,state:names[x.state]}))},null,2))));
    if(remote())controls.lastElementChild.remove();
    update();return div('rvResults',metrics,div('rvPanel',controls,body))
 }
 function render(){
    // A cross-workspace grant is for the confirmed pair only, in either direction.
    if(foreign&&(!remote()||(left===foreign?right:left)?.ticket!==foreign.local)){
        if(right===foreign)right=null;
        if(left===foreign)left=null;
        foreign=null;compared=false;blank()
    }
    root.replaceChildren(row(el('h1','比較與快照'),space(),btn('從 Explorer 加入',()=>route('explore')),btn('匯入快照',file),btn('進階物件清單',()=>route('classic'))),
       row(...['物件比較','快照管理','比較紀錄'].map((name,i)=>btn(name,()=>tab(i),mode===i?'active':''))));
    if(mode===1){
        root.append(el('p','快照僅保留至切換環境或中斷連線。完整的中繼資料可在物件比較中分享。也可先審閱並下載，再於另一環境匯入。'));
        for(const x of items)root.append(div('rvPanel',row(el('b','#'+x.id+' '+x.title),space(),
            el('small',x.created),btn('重新命名',()=>{const title=prompt('快照名稱',x.title)?.trim();if(title&&title.length<=150){x.title=title;render()}}),
            btn('設為 A',()=>{left=x;tab(0)}),btn('設為 B',()=>{right=x;tab(0)}),
            btn('另存快照',()=>review('ODMS-snapshot.json',JSON.stringify({format:'ODMS-snapshot-v1',...x},null,2))),
            btn('移除',()=>{if(!confirm('移除此快照與相關紀錄？'))return;items=items.filter(s=>s!==x);records=records.filter(r=>r.a!==x&&r.b!==x);if(left===x)left=null;if(right===x)right=null;render()}))));
        if(!items.length)root.append(el('p','尚無快照。請在 Explorer 的物件分頁按「建立快照」。'));return
    }
    if(mode===2){
        root.append(row(el('p','本次比較紀錄 · '+records.length),space(),btn('清除紀錄',()=>{records=[];render()})));
        for(const r of records)root.append(div('rvPanel',row(el('b',r.time+' · '+r.count+' 項差異'),el('span',r.a.title+' ↔ '+r.b.title),space(),btn('重看',()=>{left=r.a;right=r.b;tab(0,true)}))));
        return
    }
    if(window.odms28){
        const host=window.odms28,shared=host.current()?.shared,tools=row();
        if(shared)tools.append(el('small','正在分享 '+shared),btn('撤回分享',()=>host.run('withdraw')));
        if(left?.ticket&&!left.partial){
            tools.append(btn('分享 A 至其他工作區',()=>host.run('publish',left.ticket)));
            for(const x of host.peers())tools.append(btn('比對 '+x.profile+' · '+x.shared,()=>host.run('compare',left.ticket,x.slot)));
        }else if(left)tools.append(el('small','跨區分享限本次驗證後從 Explorer 取得的完整中繼資料或程序參數。'));
        if(remote())tools.append(el('small','跨區內容僅供本次檢視，不納入比較紀錄及匯出。'),btn('結束跨區比較',()=>discard()));
        if(tools.childNodes.length)root.append(tools);
    }
    const run=btn('開始比較',()=>{
        const out=diff(left,right);
        if(!remote()){
            records.unshift({a:left,b:right,count:out.filter(x=>x.state!==4).length,time:new Date().toLocaleTimeString()});
            records.length=Math.min(30,records.length)
        }
        blank();compared=true;render()
    },'go');
    root.append(div('rvPair',selector(left,'A'),selector(right,'B')),row(btn('交換來源',()=>{[left,right]=[right,left];tab(0)}),el('small','B → A · 新增僅在 A，刪除僅在 B'),space(),run));
    run.disabled=left===right||!left||!right||left.kind!==right.kind;
    if(run.disabled){root.append(div('rvPanel',el('p',left&&right?(left===right?'請選擇兩份不同快照。':'兩側類型不同，請選擇相同類型。'):'在 Database Explorer 開啟物件，選擇欄位或原始碼，按「加入比較」。也可匯入兩份快照。')));return}
    if(left.partial||right.partial)root.append(el('p','部分內容或未核實範圍，只比較已載入部分。','rvWarning'));
    if(left.kind!=='columns')root.append(el('small','文字依行對齊，向前搜尋最多 24 行。大量插入或重複行請人工覆核。'));
    if(!remote())root.append(row(btn('並排比較',()=>workflow.compare(right.text,left.text,left.title+' / '+right.title))));
    if(compared)root.append(results(diff(left,right)))
 }
 function discard(){
    if(foreign===right)right=null;
    if(foreign===left)left=null;
    foreign=null;compared=false;blank();root.replaceChildren();
    if(root.isConnected)render()
 }
 function revoke(slots,localSlot){
    const signature=JSON.stringify([localSlot,...slots.map(x=>[x.slot,x.profile,x.shared,x.lease,x.share])]);
    if(peers===signature)return;
    peers=signature;
    if(foreign&&(!slots.some(x=>x.slot===localSlot&&x.lease===foreign.lease)||
        !slots.some(x=>x.slot===foreign.slot&&x.profile===foreign.source&&x.lease===foreign.peer&&
            x.share===foreign.share&&x.shared===foreign.shared)))discard();
    else if(root.isConnected)render()
 }
 function receive(v){
    const a=items.find(x=>x.ticket===v.local);
    if(!a||a.partial||v.section!==a.section||!Array.isArray(v.rows)||!root.isConnected)return;
    const text=v.rows.map(r=>v.section==='source'?String(r[1]??'').replace(/[\r\n]+$/,''):v.section==='ddl'?r[0]:JSON.stringify(r)).join('\n');
    const b={id:0,local:v.local,kind:a.kind,title:v.source+' · '+v.title,text,offset:0,partial:false,peer:v.peer,slot:v.slot,shared:v.title,source:v.source,share:v.share,lease:v.lease};
    if(text.length>2000000||lines(b).length>10000)return alert('內容超出比較上限。');
    if(a.kind==='columns')columnMap(b);
    left=a;right=foreign=b;tab(0,true)
 }
 return {reset,capture,receive,revoke,mount(stage){stage.append(root);render()},get dirty(){return !!items.length}}
})();
