'use strict';
(()=>{
  const dialog=$('aboutDialog'), history=$('releaseHistory'), query=$('releaseQuery');
  const releases=[...history.querySelectorAll('details')];
  const edition={desktop:'Desktop',offline:'Offline',legacy:'Legacy Connector'}[ODMS_EDITION];
  const version=dialog.dataset.version;
  function identify(revision,hostVersion=version){
    const valid=/^[a-f0-9]{12}$/.test(revision);
    const id=valid ? revision : '無法取得';
    const build=ODMS_EDITION==='offline' ? '內容 ID '+id : 'Build '+id;
    dialog.dataset.sqlBuild=build;
    document.querySelectorAll('[data-build]').forEach(node=>node.textContent=build);
    const mode=ODMS_EDITION==='offline'?'離線 · 不連線資料庫':'唯讀 / Offline';
    const mismatch=hostVersion!==version;
    $('versionWarning').hidden=!mismatch;
    $('versionWarning').textContent=mismatch?'主程式與 WebUI 版本不符，請關閉並重新建置。':'';
    $('versionSummary').textContent=[
      'ODMS v'+hostVersion+' · '+edition+' · Release Candidate',
      build+(mismatch?' · WebUI v'+version:''),
      mode+' · Direct Execution 與 Commit 禁用'
    ].join('\n');
    $('versionFallback').hidden=true;
    $('versionResult').textContent='';
  }
  function filter(){
    const term=query.value.trim().toLowerCase();
    let count=0;
    releases.forEach((item,index)=>{
      item.hidden=!item.textContent.toLowerCase().includes(term);
      item.open=term ? !item.hidden : index===0;
      if(!item.hidden)count++;
    });
    $('historyCount').textContent=count ? '符合 '+count+' / '+releases.length+' 筆':'沒有符合的更新紀錄';
  }
  function setHistory(show){
    history.hidden=!show;
    $('historyToggle').setAttribute('aria-expanded',String(show));
    $('historyToggle').textContent=show?'收合更新歷史':'查看更新歷史';
    if(show){filter();query.focus();}
  }
  function open(show){
    query.value='';
    $('versionFallback').hidden=true;
    $('versionResult').textContent='';
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('.version-body').scrollTop=0;
    setHistory(show);
  }
  $('aboutOpen').onclick=()=>open(false);
  $('railHistory')?.addEventListener('click',()=>open(true));
  $('aboutClose').onclick=()=>dialog.close();
  $('historyToggle').onclick=()=>setHistory(history.hidden);
  query.oninput=filter;
  $('versionCopy').onclick=async()=>{
    const text=$('versionSummary').textContent;
    try{
      await navigator.clipboard.writeText(text);
      $('versionResult').textContent='已複製';
    }catch{
      const box=$('versionFallback');
      box.value=text;box.hidden=false;box.select();
      $('versionResult').textContent='請按 Ctrl+C 複製';
    }
  };
  identify(dialog.dataset.revision);
  if(nativeHost)nativeHost.addEventListener('message',({data})=>{
    if(typeof data?.buildRevision!=='string'||typeof data.hostVersion!=='string')return;
    identify(data.buildRevision,data.hostVersion);
    if(data.showAbout===true)open(false);
  });
})();
