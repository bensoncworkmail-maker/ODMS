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
