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
    METADATA_CHANGED:'分享已更新，請重新選擇來源。',METADATA_EXPIRED:'快照已過期，請從 Explorer 重新加入。',METADATA_MISMATCH:'請選擇相同物件名稱、類型與區段的完整快照。',SESSION_EXPIRED_OR_DISCONNECTED:'請先重新連線。'};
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
 const verified=el('small','','cmVerified');
 verified.setAttribute('role','status');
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
    sessions,verified,box('cmBox',row(search,filter,fill(),count,renew),msg,list),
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
    const confirmed=slots.filter(w=>w.lease&&w.profile);
    verified.textContent=live()?.lease?'已驗證 '+confirmed.length+' / '+slots.length+'　·　'+
        (['DEV','UAT'].every(env=>confirmed.some(w=>w.environment===env))?'DEV 與 UAT 已分別驗證，跨區比較仍需雙方確認。':'每區獨立驗證，閒置 15 分鐘或滿 2 小時後需重新連線。'):'';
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
        reviewWorkspace.revoke?.(slots,slot);
        draw();
        if(selected&&stale&&!working)queueMicrotask(refresh)
    }
    if(m?.profilesChanged){stale=true;queueMicrotask(refresh)}
    if(m?.comparison28){
        const v=m.comparison28,peer=slots.find(x=>x.slot===v.slot);
        if(!selected||peer?.slot===slot||!v.share||v.share!==peer?.share||!v.lease||!v.peer||live()?.lease!==v.lease||peer?.lease!==v.peer||peer.shared!==v.title||peer.profile!==v.source||api.current()!==live().profile)return;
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
    run, peers:()=>slots.filter(s=>s.slot!==slot&&s.shared&&s.lease&&s.share),current:live,
    openOther(){startNew(null)}
 }
};

// Session only. Native host policy, automated evidence and release decisions remain read-only.
window.openChecks28=(()=>{
 const panel=el('dialog',undefined,'tools28 checks28');
 panel.id='checks28';panel.setAttribute('aria-label','Phase 2J 人工走查');document.body.append(panel);
 let notes=phase2j.map(()=>({result:'REVIEW',note:''})),cursor=-1,revision=0;
 const version=()=>$('aboutDialog').dataset.version,build=()=>($('aboutDialog').dataset.sqlBuild||'').replace(/^Build /,'');
 const btn=(t,fn)=>{const b=el('button',t);b.type='button';b.onclick=fn;return b};
 const row=(...c)=>{const r=el('div',undefined,'cmRow');r.append(...c);return r};
 function selector(label,values){
    const n=el('select');n.setAttribute('aria-label',label);
    values.forEach(t=>n.add(new Option(t,t)));n.onchange=render;return n
 }
 const groups=selector('類別',['全部類別',...new Set(phase2j.map(x=>x[0]))]);
 const range=selector('走查範圍',['全部編號','2J.1–100','2J.101–200']);
 const results=['REVIEW','PASS','FAIL','BLOCKED','SKIPPED'],filter=selector('結果',['全部結果',...results,'待補原因','未通過']);
 const search=el('input'),count=el('small'),list=el('div',undefined,'reviewRows28'),progress=el('progress'),notice=el('small');
 const stats=el('small'),picker=el('input');
 progress.max=notes.length;progress.setAttribute('aria-label','走查進度');
 notice.setAttribute('role','status');notice.className='cmFeedback';
 search.type='search';search.placeholder='搜尋 2J 編號、情境或備註';search.setAttribute('aria-label',search.placeholder);search.oninput=render;
 picker.type='file';picker.accept='.json';picker.hidden=true;
 const missing=n=>!['PASS','REVIEW'].includes(n.result)&&!n.note.trim();
 function update(){
    progress.value=notes.filter(n=>n.result!=='REVIEW'&&!missing(n)).length;
    count.textContent=progress.value+' / '+notes.length+' 已紀錄　·　'+notes.filter(missing).length+' 項待補原因';
    stats.textContent=results.map(s=>s+' '+notes.filter(n=>n.result===s).length).join('　')
 }
 function match(i){
    const [g,title,step]=phase2j[i],id='2J.'+(i+1),n=notes[i],term=search.value.trim().toLowerCase();
    if(range.selectedIndex&&range.selectedIndex!==(i<100?1:2)||groups.selectedIndex&&g!==groups.value)return false;
    if(filter.selectedIndex&&!(filter.value==='待補原因'?missing(n):filter.value==='未通過'?n.result!=='PASS':n.result===filter.value))return false;
    return /^(?:2j\.)?\d+$/.test(term)?Number(term.replace('2j.',''))===i+1:
        [id,g,title,step,n.note].join(' ').toLowerCase().includes(term)
 }
 function render(){
    const fragment=document.createDocumentFragment();
    phase2j.forEach(([g,title,step],i)=>{
        if(!match(i))return;
        const id='2J.'+(i+1),n=notes[i];
        const status=selector(id+' 結果',results),reason=el('input'),info=el('div',undefined,'cmInfo');
        info.append(el('b',id+'　'+title),el('small',g+' · '+step));status.value=n.result;
        reason.setAttribute('aria-label',id+' 紀錄');reason.placeholder='觀察或原因';reason.maxLength=500;reason.value=n.note;
        const change=()=>{
            cursor=i;n.note=reason.value;n.result=status.value;window.dirtyChecks28=true;revision++;
            reason.setAttribute('aria-invalid',String(missing(n)));notice.textContent='';update()
        };
        status.onchange=change;reason.oninput=change;reason.setAttribute('aria-invalid',String(missing(n)));
        const entry=row(info,status,reason);entry.dataset.index=i;
        entry.onfocusin=()=>{cursor=i};
        entry.onfocusout=e=>{if(e.relatedTarget&&!entry.contains(e.relatedTarget)&&!match(i))entry.remove()};
        fragment.append(entry)
    });
    if(!fragment.childNodes.length)fragment.append(el('p','沒有符合的項目。'));
    list.replaceChildren(fragment);list.scrollTop=0;notice.textContent='';update()
 }
 function next(){
    for(let n=1;n<=notes.length;n++){
        const i=(cursor+n)%notes.length;
        if(!match(i)||!(missing(notes[i])||notes[i].result==='REVIEW'))continue;
        const entry=list.querySelector('[data-index="'+i+'"]');
        if(entry){entry.scrollIntoView({block:'center'});entry.querySelector(missing(notes[i])?'input':'select').focus();return}
    }
    notice.textContent='目前篩選範圍沒有待驗或待補原因的項目。'
 }
 function reset(){range.selectedIndex=groups.selectedIndex=filter.selectedIndex=0;search.value='';render()}
 function save(){
    if(notes.some(missing)){reset();filter.value='待補原因';render();next();notice.textContent='FAIL、BLOCKED 或 SKIPPED 需填寫原因。';return}
    function locate(i,message){
        reset();
        list.querySelector('[data-index="'+i+'"] input').focus();
        notice.textContent='2J.'+(i+1)+' · '+message
    }
    const invalid=notes.findIndex(n=>/[\x00-\x08\x0a-\x1f\x7f]/.test(n.note)||n.note.length>500);
    if(invalid>=0)return locate(invalid,'備註含控制字元或超過 500 字，請修正。');
    if(!$('versionWarning').hidden||!/^[0-9a-f]{12}$/.test(build())){
        notice.textContent='無法核對版本及 Build，請保留本工作區。';return
    }
    const tab=notes.findIndex(n=>n.note.includes('\t'));
    if(tab>=0&&!confirm('2J.'+(tab+1)+' 等備註含 Tab。匯出時將所有 Tab 改為空格？本機原稿保持不變。'))
        return locate(tab,'請修正 Tab 後再匯出。');
    const text=JSON.stringify({format:'ODMS-review-2J-v1',version:version(),build:build(),manual:true,
      items:notes.map((v,i)=>({id:'2J.'+(i+1),result:v.result,note:v.note.replaceAll('\t',' ')}))},null,2);
    try{
        if(new Blob([text]).size>1048576)throw Error();
        readReview2J(JSON.parse(text),version(),build(),notes.length)
    }catch{notice.textContent='紀錄未通過匯入檢查，未匯出。請檢查版本、Build 及備註。';return}
    if(!confirm('請確認紀錄不含帳號、密碼、主機名稱或查詢資料。匯出全部 200 項？'))return;
    downloadText('ODMS-RC28.7-2J.json',text,'application/json')
 }
 picker.onchange=async()=>{
    const f=picker.files[0],before=revision;picker.value='';
    if(!f)return;
    try{
        if(!/\.json$/i.test(f.name)||f.size>1048576||!$('versionWarning').hidden)throw Error();
        const restored=readReview2J(JSON.parse(await f.text()),version(),build(),notes.length);
        if(!panel.open||before!==revision)throw Error();
        const done=restored.filter(n=>n.result!=='REVIEW').length;
        if(!confirm('相同版本與 Build，已紀錄 '+done+' 項。來源未驗證。取代本工作區全部走查紀錄？'))return;
        notes=restored;cursor=-1;revision++;window.dirtyChecks28=true;reset();notice.textContent='已載入人工紀錄，正式驗收狀態不變。'
    }catch{notice.textContent='無法匯入。請檢查版本、Build、檔案大小與 200 項內容。原紀錄已保留。'}
 };
 panel.onclose=()=>{revision++};
 const advance=btn('下一個待驗',next);advance.className='go';
 panel.append(row(el('h2','Phase 2J · 人工走查'),el('span',undefined,'spacer'),btn('匯入紀錄',()=>picker.click()),btn('匯出紀錄',save),btn('關閉',()=>panel.close())),
     el('p','離開工作區前請匯出。人工紀錄僅供覆核，不會變更 CI 或正式驗收結果。'),
     row(stats,el('span',undefined,'spacer'),advance),progress,count,
     row(range,groups,filter,search,btn('重設篩選',reset)),picker,notice,list);
 return ()=>{render();panel.showModal()}
})();
