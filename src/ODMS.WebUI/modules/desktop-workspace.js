'use strict';
if(ODMS_EDITION==='desktop'){
  // Persist only presentation choices; never store profile IDs, imported data or SQL.
  const prefKey='odms.desktop.layout.v1', defaults={rail:false,dock:false,width:38};
  let prefs={...defaults};
  try{const saved=JSON.parse(localStorage.getItem(prefKey)||'null');if(saved&&typeof saved==='object')prefs={rail:saved.rail===true,dock:saved.dock===true,width:Number.isFinite(saved.width)?Math.max(30,Math.min(55,saved.width)):defaults.width};}catch{}
  const persist=()=>{try{localStorage.setItem(prefKey,JSON.stringify(prefs));}catch{}};
  const main=document.querySelector('main'),left=main.querySelector('.left'),right=main.querySelector('.right');
  const pages=['data','procedure','policy'],tabs=[['output','SQL 預覽'],['validation','資料驗證'],['verify','核對 / 日誌']];
  left.append($('policy'));
  let page='data',tab='output';
  const head=el('div',undefined,'workspace-head'),heading=el('h2','資料工作區'),desc=el('p','匯入、選取資料，再設定參數映射。','hint');
  heading.id='desktopPageTitle';heading.tabIndex=-1;head.append(heading,desc);left.prepend(head);left.setAttribute('aria-labelledby',heading.id);
  const dockBar=el('div',undefined,'dock-bar'),dockTabs=el('div',undefined,'dock-tabs');dockTabs.setAttribute('role','tablist');dockTabs.setAttribute('aria-label','結果面板');
  const collapse=el('button','收合','small');collapse.type='button';collapse.id='desktopDockToggle';collapse.setAttribute('aria-controls','desktopDockContent');
  const body=el('div',undefined,'dock-content');body.id='desktopDockContent';
  for(const [id,label] of tabs){const btn=el('button',label);btn.type='button';btn.id='dockTab-'+id;btn.setAttribute('role','tab');btn.setAttribute('aria-controls',id);btn.addEventListener('click',()=>setTab(id));dockTabs.append(btn);const panel=$(id);panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',btn.id);body.append(panel);}
  dockBar.append(dockTabs,collapse);right.append(dockBar,body);
  const splitter=el('div',undefined,'dock-splitter');splitter.id='desktopSplitter';splitter.tabIndex=0;splitter.setAttribute('role','separator');splitter.setAttribute('aria-label','調整結果面板寬度');splitter.setAttribute('aria-orientation','vertical');splitter.setAttribute('aria-valuemin','30');splitter.setAttribute('aria-valuemax','55');main.insertBefore(splitter,right);
  const dockToggle=el('button','結果面板','small');dockToggle.id='desktopDockOpen';dockToggle.type='button';dockToggle.setAttribute('aria-controls',body.id);document.querySelector('.toolbar-inner').append(dockToggle);
  function layout(){document.body.classList.toggle('rail-collapsed',prefs.rail);document.body.classList.toggle('dock-collapsed',prefs.dock);main.style.setProperty('--dock-width',prefs.width+'%');const rail=$('desktopRailToggle');rail.textContent=prefs.rail?'»':'«';rail.setAttribute('aria-expanded',String(!prefs.rail));rail.setAttribute('aria-label',prefs.rail?'展開導覽':'收合導覽');rail.title=prefs.rail?'展開導覽':'收合導覽';body.hidden=prefs.dock&&!document.body.classList.contains('result');collapse.textContent=prefs.dock?'展開':'收合';collapse.setAttribute('aria-expanded',String(!prefs.dock));dockToggle.setAttribute('aria-expanded',String(!prefs.dock));splitter.setAttribute('aria-valuenow',String(prefs.width));}
  function setPage(id,focus=false){if(!pages.includes(id))return;document.body.classList.remove('object-page','ai-page');$('desktopAi')?.removeAttribute('aria-current');$('desktopObjects').removeAttribute('aria-current');page=id;for(const p of pages)$(p).hidden=p!==id;for(const b of document.querySelectorAll('[data-page]')){if(b.dataset.page===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}const copy={data:['資料工作區','匯入、選取資料，再設定參數映射。'],procedure:['參數映射','選擇程序並對應來源欄位。'],policy:['執行策略','設定離線 SQL 的交易與業務成功條件；不會直接執行。']};heading.textContent=copy[id][0];desc.textContent=copy[id][1];if(focus){heading.focus({preventScroll:true});window.scrollTo(0,0);}}
  function setTab(id,focus=false){if(!tabs.some(x=>x[0]===id))return;if(document.body.classList.contains('object-page')||document.body.classList.contains('ai-page'))setPage(page);tab=id;for(const [t] of tabs){$(t).hidden=t!==id;const b=$('dockTab-'+t);b.setAttribute('aria-selected',String(t===id));b.tabIndex=t===id?0:-1;}for(const b of document.querySelectorAll('[data-dock]'))b.classList.toggle('current-tool',b.dataset.dock===id);layout();persist();if(focus)$('dockTab-'+id).focus();}
  function toggleDock(){prefs.dock=!prefs.dock;layout();persist();}
  function width(n){
    const auto=document.body.classList.contains('autoBatch');
    const value=Math.round(Math.max(auto?22:30,Math.min(auto?75:55,n)));
    if(!auto)prefs.width=value;
    document.dispatchEvent(new CustomEvent('odms-resize-batch',{detail:value}));layout();
    splitter.setAttribute('aria-valuenow',String(value))
  }
  splitter.ondblclick=()=>{document.dispatchEvent(new CustomEvent('odms-resize-batch'));prefs.width=38;layout();persist()};
  let dragging=false;
  splitter.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;splitter.setPointerCapture(e.pointerId);e.preventDefault();});
  splitter.addEventListener('pointermove',e=>{if(!dragging)return;const r=main.getBoundingClientRect();width((r.right-e.clientX)/r.width*100);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])splitter.addEventListener(event,()=>{if(dragging){dragging=false;persist();}});
  splitter.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();width(e.key==='Home'?30:e.key==='End'?55:(document.body.classList.contains('autoBatch')?parseFloat(main.style.getPropertyValue('--auto-width')):prefs.width)+(e.key==='ArrowLeft'?2:-2));persist();});
  dockTabs.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const i=tabs.findIndex(x=>x[0]===tab);setTab(tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:tabs.length-1))%tabs.length][0],true);});
  for(const b of document.querySelectorAll('.desktop-rail button[title]:not(#desktopRailToggle)'))b.setAttribute('aria-label',b.title);
  for(const b of document.querySelectorAll('[data-page]'))b.addEventListener('click',()=>setPage(b.dataset.page,true));
  for(const b of document.querySelectorAll('[data-dock]'))b.addEventListener('click',()=>{setTab(b.dataset.dock,true);if(innerWidth<=1150)right.scrollIntoView({block:'nearest'});});
  $('desktopRailToggle').addEventListener('click',()=>{prefs.rail=!prefs.rail;layout();persist();});collapse.addEventListener('click',()=>{toggleDock();if(prefs.dock)dockToggle.focus();});dockToggle.addEventListener('click',toggleDock);
  $('desktopConnections').addEventListener('click',()=>$('dbOpen').click());$('desktopTemplates').addEventListener('click',()=>$('libraryBtn').click());$('desktopImport').addEventListener('click',()=>{setPage('data');$('fileBtn').click();});
  // Keep the same DOM elements and validation logic; only select the relevant view.
  for(const id of ['validateBtn','validateBtn2'])$(id).addEventListener('click',()=>setTab('validation'),true);
  for(const id of ['genBtn','mappingPreview'])$(id).addEventListener('click',()=>{setTab('validation');},true);
  $('approveGenerate').addEventListener('click',()=>{if(S.generated){setTab('output');if(innerWidth<=1150)right.scrollIntoView({block:'nearest'});}});
  $('copyTop').addEventListener('click',()=>setTab('output'),true);
  $('dbApply').addEventListener('click',()=>{if(!$('dbDialog').open)setPage('procedure',true);});
  const next=el('button','下一步：參數映射 →','primary');next.type='button';next.id='desktopNext';next.addEventListener('click',()=>setPage('procedure',true));$('data').append(next);
  const policy=el('button','下一步：執行策略 →','primary');policy.type='button';policy.id='desktopPolicyNext';policy.addEventListener('click',()=>setPage('policy',true));$('procedure').append(policy);
  setPage(page);const wasCollapsed=prefs.dock;setTab(tab);prefs.dock=wasCollapsed;layout();persist();
}
