// Phase 3 connector: offline HTML has connect-src none; served page is explicitly same-origin.
(()=>{
const origin='http://127.0.0.1:18765';
let token='', enterpriseToken='', profiles=[], active=null, verified=null, routine=null, result=null, epoch=0, busy=false, controller=null;
let pilotPlan=null,pilotRunning=false,pilotMappingRevision=0;
if(ODMS_EDITION==='legacy'&&location.origin===origin){const m=/^#odms=([A-F0-9]{64})$/.exec(location.hash);if(m){token=m[1];history.replaceState(null,'',location.pathname);}}
const desktopMode=ODMS_EDITION==='desktop'&&location.origin==='https://odms.local'&&!!window.chrome?.webview;
if(desktopMode){token='native';$('dbEnterprise').parentElement.hidden=true;}
// Read-only Connection Manager: filtered view of the native policy-approved catalog.
// Never modify configuration or retain credentials/profile selections on disk.
let lookupOffset=0, routineInfo=null;
const favoriteRoutines=new Set(), recentRoutines=[];
let requestedMember='',requestedPackage='',syncDesktop=null,lastScope=null,retry=false;
let profileFilter=null,profileSummary=null,profileCount=null,profileBusy=null,databaseExplorer=null,objectExplorer=null,aiContext=null;
if(desktopMode){
    $('dbTitle').textContent='Connection Manager · 唯讀連線';
    const field=$('dbProfile').parentElement;
    const label=el('label','搜尋已批准 Profile');label.htmlFor='desktopProfileSearch';
    profileFilter=el('input');profileFilter.id='desktopProfileSearch';profileFilter.type='search';profileFilter.placeholder='名稱、ID、DEV / UAT';profileFilter.maxLength=100;profileFilter.autocomplete='off';
    profileCount=el('p','尚未取得 Profile','hint');profileCount.setAttribute('aria-live','polite');field.prepend(label,profileFilter);field.append(profileCount);
    profileSummary=el('div',undefined,'db-profile-summary');profileSummary.id='desktopProfileSummary';profileSummary.setAttribute('aria-live','polite');
    $('dbProfile').closest('.dbgrid').after(profileSummary);
    const help=el('p','新增／編輯草稿：原生「設定 → Connection Profile Manager」。已獲管理員核准的新 Profile：使用「匯入已核准新 Profile」，再重新取得清單。既有正式設定與政策不會被覆蓋。','hint');profileSummary.after(help);
    profileBusy=el('div','正在處理請求，可使用「清除連線狀態」取消。','db-busy');profileBusy.id='desktopConnectionBusy';profileBusy.hidden=true;profileBusy.setAttribute('role','status');$('dbStatus').after(profileBusy);
    profileFilter.addEventListener('input',renderProfiles);
}
function renderProfiles(){
    const q=profileFilter?.value.trim().toUpperCase()||'',current=active?.id||$('dbProfile').value;
    const matching=profiles.filter(p=>[p.id,p.label,p.environment].some(v=>String(v||'').toUpperCase().includes(q)));
    // Filtering never changes the currently selected/verified profile.
    const visible=matching.slice();if(current&&!visible.some(p=>p.id===current)){const selected=profiles.find(p=>p.id===current);if(selected)visible.unshift(selected);}
    options($('dbProfile'),[['','請選擇'],...visible.map(p=>[p.id,p.label+' · '+p.environment])],current);
    if(profileCount)profileCount.textContent=`符合 ${matching.length} / ${profiles.length} 個 Profile`+(visible.length>matching.length?' · 保留目前選取':'');
    renderProfileSummary();
}
function renderProfileSummary(){
    if(!profileSummary)return;
    profileSummary.replaceChildren();
    if(!active){profileSummary.append(el('strong','尚未選擇 Profile'),el('p','僅顯示已通過本機政策的唯讀 Profile。'));return;}
    profileSummary.append(el('strong',active.label+' · '+active.environment),el('p','ID：'+active.id),el('p','核准 Schema：'+(Array.isArray(active.owners)?active.owners.join(', '):'—')),el('p','核准 View：'+(Array.isArray(active.views)?active.views.length:0)+' · '+(verified?'已驗證 DB 身分（每次請求仍重新驗證）':'尚未驗證 DB 身分')));
}

const status=(t,k='neutral')=>{setNotice('dbStatus',desktopMode&&k==='ok'&&(t.startsWith('連線成功')||t.startsWith('已載入'))?'':t,k);if(desktopMode&&$('objectPageStatus'))setNotice('objectPageStatus',t,k);};
const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
const fields=['ARGUMENT_NAME','IN_OUT','DATA_TYPE','POSITION','OVERLOAD','DEFAULTED','OWNER','PACKAGE_NAME','OBJECT_NAME','SUBPROGRAM_ID','TYPE_OWNER','TYPE_NAME','TYPE_SUBNAME','DATA_LENGTH','DATA_PRECISION','DATA_SCALE'];
const nameOf=r=>[r.owner,r.objectName,r.procedureName].filter(Boolean).join('.');
const identityOf=i=>[i.dbUniqueName,i.container,i.service,i.sessionUser,i.protocol,i.encryption,i.integrity].filter(Boolean).join(' / ');
const validIdentity=i=>i&&['dbUniqueName','container','service','sessionUser'].every(k=>typeof i[k]==='string'&&i[k].length>0);
function buttons(){syncDesktop?.();objectExplorer?.sync();aiContext?.sync();if(desktopMode&&$('objectPageEmpty')){$('objectPageEmpty').hidden=!!verified;$('objectPageDisconnect').disabled=!verified&&!busy;$('objectPageConnection').disabled=busy;$('objectPageIdentity').textContent=verified?active.label+' · '+active.environment+' · 已連線':'未連線';}if(profileBusy){profileBusy.hidden=!busy;renderProfileSummary();}pilotButtons();$('dbEnterpriseApply').disabled=busy||pilotRunning;$('dbEnterpriseClear').disabled=busy||pilotRunning;for(const id of ['dbProfiles','dbTest','dbDiagnostics','dbFind','dbRead','dbApply','dbFillKeys','dbObjectFind'])$(id).disabled=busy||({dbTest:!active,dbDiagnostics:!active,dbFind:!verified||!$('dbOwner').value,dbObjectFind:!verified||!$('dbOwner').value,dbRead:!verified||!$('dbReadAck').checked||!$('dbView').value,dbApply:!verified||!result,dbFillKeys:!verified}[id]||false);}
function badge(){ $('dbBadgeText').textContent=verified?'唯讀 · '+active.environment+' · '+verified.dbUniqueName:token?(desktopMode?'Desktop · 尚未驗證 DB':'Connector 已啟動 · 尚未驗證 DB'):'離線模式 · 不連線資料庫'; }
function resetRead(){ $('dbReadResults').replaceChildren();setNotice('dbReadInfo','');$('dbReadAck').checked=false;buttons(); }
function resetRoutine(){argsTicket=null;routineInfo?.reset();routine=null;result=null;$('dbRoutineName').textContent='請先選擇程序';$('dbArguments').replaceChildren();buttons();}
function resetObjects(){if(objectExplorer){objectExplorer.reset();return;} $('dbObjects').replaceChildren();$('dbColumns').replaceChildren();$('dbObjectCount').textContent='';$('dbColumnTitle').textContent='欄位 Metadata'; }
let sessionStart=0,lastActivity=0;
const diagnostics=[];
let centerError='',wanted='',argsTicket=null;
function diagnosticEvent(label){
    diagnostics.unshift(new Date().toLocaleString()+' · '+label);
    if(diagnostics.length>50)diagnostics.pop()
}
function sessionFailure(code){
    diagnosticEvent(/PROFILE|IDENTITY|NNE|PROTOCOL/.test(code)?'政策或身分不符':/AUTH|PASSWORD|01017/.test(code)?'認證失敗':/TIMEOUT|NETWORK|CONNECT/.test(code)?'網絡或逾時':'其他請求失敗')
}
function sessionActivity(path){
    lastActivity=Date.now();
    if(path==='test'){sessionStart=lastActivity;diagnosticEvent('唯讀認證成功')}
    sessionTick()
}
function sessionTick(){
    const timer=$('wfClock');if(!timer)return;
    timer.hidden=!verified||!sessionStart;
    if(timer.hidden){$('signal').title='唯讀連線';return}
    const sec=Math.max(0,Math.ceil((Math.min(lastActivity+900000,sessionStart+7200000)-Date.now())/1000));
    timer.textContent=(sec<=60?'⚠ ':'')+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
    timer.classList.toggle('wfWarn',sec<=60);
    timer.title=$('signal').title=active.environment+' / '+active.id+' / '+($('dbOwner').value||verified.sessionUser)+' · 預估剩餘 '+sec+' 秒，閒置 15 分鐘、最長 2 小時，以原生主機為準。按此重新認證。'
}
function clearWork(){
    if(desktopMode&&verified){diagnosticEvent('連線已中斷 · 舊映射失效');sessionStart=0;sessionTick()}
    favoriteRoutines.clear();recentRoutines.length=0;lookupOffset=0;
    requestedMember=requestedPackage='';
    if($('routinePackages')){$('routinePackages').replaceChildren();$('routineMember').value=''}
    if(desktopMode&&verified){
        window.batchStudio?.clearSession();
        workflow.reset();document.dispatchEvent(new Event('odms-session-ended'));
        reviewWorkspace.reset();
        // Invalidate the preview on session boundaries, keeping batch inputs and reconciliation evidence.
        resetReview();S.generated='';S.lastValidation=null;
        $('sql').value='';$('sqlExpanded').value='';
        $('outputInfo').textContent='工作階段已變更，請重新核對目標環境及產生 SQL';
        for(const id of ['copyBtn','downloadBtn','copyTop','downloadTop','expandSQL'])$(id).disabled=true;
    }
    databaseExplorer?.reset();aiContext?.reset();$('dbDiagnosticPanel').hidden=true;$('dbDiagnosticSummary').textContent='';$('dbDiagnosticSteps').replaceChildren();verified=null;clearPilot();$('pilotCard').hidden=true;resetObjects();$('dbObjectCard').hidden=true;resetRoutine();$('dbRoutines').replaceChildren();$('dbSearchCount').textContent='';$('dbKeys').value='';resetRead();$('dbIdentity').hidden=true;$('dbWork').hidden=true;$('dbReadCard').hidden=true;badge();buttons();}
function cancel(){if(pilotRunning)return;const wasBusy=busy;epoch++;controller?.abort();controller=null;busy=false;buttons();if(desktopMode&&wasBusy)status('已取消目前請求。');}
function selectProfile(){cancel();if(desktopMode)odmsNativeDisconnect();active=profiles.find(p=>p.id===$('dbProfile').value)||null;clearWork();status(active?'請測試連線，確認實際資料庫身分。':'請選擇已批准的 Profile。');}
async function request(path,payload,after){if(!token||busy)return;busy=true;const e=++epoch;controller=new AbortController();buttons();status(path.startsWith('pilot/')?'處理 DEV 受控執行請求…':'處理唯讀請求…');try{const r=desktopMode?await odmsNativeRequest(path,payload,controller.signal):await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-ODMS-Token':token,...(enterpriseToken?{'Authorization':'Bearer '+enterpriseToken}:{})},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});if(e!==epoch)return;let data=null;try{data=await r.json()}catch{}if(e!==epoch)return;if(!desktopMode&&(r.status===401||String(data?.error||'').startsWith('ENTERPRISE_TOKEN'))){$('dbEnterprise').open=true;}if(!r.ok)throw Error(typeof data?.error==='string'&&/^[A-Z0-9_-]{1,80}$/.test(data.error)?data.error:'HTTP '+r.status);if(path!=='profiles'&&path!=='diagnostics'){if(!validIdentity(data.identity))throw Error('INVALID_IDENTITY');if(path!=='test'&&(!verified||identityOf(data.identity)!==identityOf(verified)))throw Error('DB_IDENTITY_MISMATCH');}after(data);if(desktopMode&&verified&&!['profiles','diagnostics'].includes(path))sessionActivity(path);if(e===epoch&&path!=='diagnostics')status(desktopMode?({profiles:`已載入 ${profiles.length} 個可用 Profile。`,test:'連線成功；工作階段已建立。',catalog:'物件清單已更新。',structure:'物件結構已更新。',search:'程序搜尋完成。',arguments:'參數已取得。',read:'唯讀查詢完成。'}[path]||'已完成請求。'):'完成。','ok');return e===epoch;}catch(err){if(e!==epoch)return;if(desktopMode)sessionFailure(err.message);
if(window.odms28&&(path==='profiles'||path==='diagnostics')){
    if(path==='profiles'&&err.message!=='BUSY'){
        if(desktopMode&&verified)odmsNativeDisconnect();
        clearWork();profiles=[];active=null;renderProfiles();buttons()
    }
    centerError=(path==='profiles'?'無法重新取得核准清單':'診斷未完成')+' · '+err.message.slice(0,80);
    status(centerError,'error');if(path==='profiles')profileCount.textContent=centerError;return
}if(path==='test')retry=true;if(desktopMode&&err.message==='BUSY'){if(path==='catalog'||path==='structure')resetObjects();status('上一個請求仍在處理或取消中；請稍後再試。');return;}if(desktopMode)odmsNativeDisconnect();clearWork();if(path==='profiles'&&profileCount)profileCount.textContent='無法取得 Profile；請核對設定後重試。';status('請求失敗：'+String(err.message).slice(0,120)+'。已清除驗證及查詢結果；請重新測試連線。'+(path==='pilot/run'?' 批次結果未確認，請核對 execution-journal，禁止直接重跑。':''),'error');}finally{if(e===epoch){busy=false;controller=null;buttons();}}}
function refresh(){cancel();if(desktopMode)odmsNativeDisconnect();active=null;clearWork();profiles=[];if(profileFilter)profileFilter.value='';options($('dbProfile'),[['','請選擇']],'');if(profileCount)profileCount.textContent='正在取得 Profile…';request('profiles',{},data=>{if(!Array.isArray(data))throw Error('INVALID_PROFILES');profiles=data;renderProfiles();$('dbProfile').value='';
if(desktopMode){
    active=profiles.length===1?profiles[0]:profiles.find(p=>lastScope&&p.bookmarkScope===lastScope)||null;
    $('dbProfile').value=active?.id||'';renderProfileSummary()
}if(!profiles.length)setNotice('dbIdentity',desktopMode?'沒有可用唯讀 Profile；請從原生「設定 → Connection Profile Manager（草稿）」建立草稿，交管理員核准後使用「匯入已核准新 Profile」，再重新整理。':'沒有啟用的 Profile；請管理員設定 profiles.json 並重新啟動 Connector。');});}
$('dbEnterpriseApply').onclick=()=>{if(busy||pilotRunning)return;const candidate=$('dbEnterpriseToken').value.trim();$('dbEnterpriseToken').value='';if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(candidate)||candidate.length>8192){status('Access Token 格式不正確。','error');return;}enterpriseToken=candidate;refresh();};
$('dbEnterpriseClear').onclick=()=>{if(busy||pilotRunning)return;enterpriseToken='';$('dbEnterpriseToken').value='';refresh();};
function open(){
    if(desktopMode&&!active&&profiles.length){
        active=profiles.length===1?profiles[0]:profiles.find(p=>lastScope&&p.bookmarkScope===lastScope)||null;
        if(active){$('dbProfile').value=active.id;renderProfiles();buttons()}
    }
    $('dbOffline').hidden=!!token;$('dbOnline').hidden=!token;if(!$('dbDialog').open)$('dbDialog').showModal();if(token&&!profiles.length&&!busy)refresh();if(token)options($('dbKeySource'),columnChoices(),''); }
$('dbOpen').onclick=open;$('dbExplore').onclick=open;$('dbClose').onclick=()=>{if(!pilotRunning)$('dbDialog').close();};$('dbDialog').addEventListener('cancel',e=>{if(pilotRunning)e.preventDefault();});$('dbDialog').addEventListener('close',()=>{cancel();clearPilot();$('dbEnterpriseToken').value='';if(!verified)clearWork();});
$('dbProfile').onchange=selectProfile;$('dbProfiles').onclick=refresh;$('dbDisconnect').onclick=()=>{cancel();if(desktopMode)odmsNativeDisconnect();$('dbProfile').value='';active=null;clearWork();status('已清除連線狀態及資料。');};
const diagnosticStages={CONFIGURATION:'設定 / 密碼來源',DNS:'DNS 解析',PORT:'TCP Port',DRIVER:'Driver 設定',AUTHENTICATION:'Oracle 連線 / 認證',READ_ONLY:'唯讀交易',IDENTITY:'資料庫身分',ENCRYPTION:'傳輸 / 加密',AUTHORIZATION:'Metadata / View 授權',QUERY:'唯讀探測查詢'};
$('dbDiagnostics').onclick=()=>{if(!active||busy)return;const id=active.id;if(!window.odms28||!verified)clearWork();$('dbDiagnosticPanel').hidden=true;request('diagnostics',{profileId:id},d=>{
    const stages=Object.keys(diagnosticStages);if(d?.profileId!==id||d.environment!==active.environment||d.transport!==active.transport||!['PASS','FAIL'].includes(d.outcome)||!Array.isArray(d.steps)||d.steps.length!==stages.length||d.steps.some((x,i)=>x?.stage!==stages[i]||!['PASS','FAIL','NOT RUN'].includes(x.status)||typeof x.code!=='string'||!/^[A-Z0-9_-]{1,80}$/.test(x.code)||!Number.isFinite(x.durationMs)||x.durationMs<0))throw Error('INVALID_DIAGNOSTIC_RESULT');
    const success=d.steps.every(x=>x.status==='PASS');if(success!==(d.outcome==='PASS'))throw Error('INVALID_DIAGNOSTIC_RESULT');
    const fail=d.steps.find(x=>x.status==='FAIL');const hint=fail?.code==='ORA-01017'?'：請向 DBA 核對帳戶、密碼及 Service / SID；不會自動重試。':fail?.code==='PASSWORD_NOT_CONFIGURED'?(desktopMode?'：請在原生視窗重新輸入密碼。':'：請使用 Connector 啟動器重新輸入密碼。'):'';
    $('dbDiagnosticSummary').textContent=[d.account,d.target,d.transport,d.driverVersion?'Driver '+d.driverVersion:''].filter(x=>typeof x==='string'&&x).join(' · ');
    resultTable($('dbDiagnosticSteps'),['階段','狀態','代碼','耗時 (ms)'],d.steps.map(x=>[diagnosticStages[x.stage],x.status,x.code,x.durationMs]));$('dbDiagnosticPanel').hidden=false;
    status(success?(verified?'診斷通過。既有連線仍維持唯讀。':'診斷通過；仍須測試連線以啟用唯讀工作區。'):'診斷未通過 '+(fail?.code||'')+hint,success?'ok':'error');
});};
$('dbTest').onclick=()=>{if(!active)return;clearWork();request('test',{profileId:active.id},d=>{if(d.environment!==active.environment||d.mode!=='READ_ONLY')throw Error('PROFILE_MISMATCH');if(active.transport==='TCP_NNE'&&(d.identity.protocol?.toLowerCase()!=='tcp'||!['AES128','AES192','AES256'].includes(d.identity.encryption)||!['SHA256','SHA384','SHA512'].includes(d.identity.integrity)))throw Error('NNE_VERIFICATION_FAILED');if(active.transport==='TCPS'&&d.identity.protocol?.toLowerCase()!=='tcps')throw Error('NETWORK_PROTOCOL_MISMATCH');retry=false;verified=d.identity;setNotice('dbIdentity','已驗證：'+identityOf(verified)+' · '+active.environment,'ok');const owners=d.owners;if(!Array.isArray(owners)||owners.some(v=>typeof v!=='string'))throw Error('INVALID_OWNERS');options($('dbOwner'),owners.map(v=>[v,v]),owners[0]||'');if(d.ownersTruncated)$('dbIdentity').append(el('p','Schema 清單已截斷；請改用指定 Schema。','hint'));options($('dbView'),[['','選擇已批准 View'],...active.views.map(v=>[v.id,v.label])],'');$('dbWork').hidden=false;$('dbObjectCard').hidden=false;$('dbReadCard').hidden=false;setupPilot();$('dbViewFields').textContent='';badge();});};
$('dbOwner').onchange=()=>{cancel();resetObjects();resetRoutine();$('dbRoutines').replaceChildren();$('dbSearchCount').textContent='';};$('dbSearch').oninput=()=>{cancel();resetRoutine();$('dbRoutines').replaceChildren();$('dbSearchCount').textContent='';};
$('dbObjectType').onchange=$('dbObjectQuery').oninput=()=>{cancel();resetObjects();};
$('dbObjectFind').onclick=()=>{if(!verified||!$('dbOwner').value)return;resetObjects();const owner=$('dbOwner').value;request('objects',{profileId:active.id,owner,objectType:$('dbObjectType').value,query:$('dbObjectQuery').value},d=>{if(!Array.isArray(d.rows))throw Error('INVALID_METADATA');$('dbObjectCount').textContent=d.rows.length+' 筆'+(d.truncated?'（已截斷，請縮小搜尋）':'');const wrap=$('dbObjects');resultTable(wrap,['物件','型別','狀態'],d.rows);for(const [i,r] of d.rows.entries()){const cell=wrap.querySelectorAll('tbody tr')[i]?.firstElementChild;if(!cell)continue;const b=el('button',r[0],'small');b.style.whiteSpace='normal';b.style.textAlign='left';if(['TABLE','VIEW','MATERIALIZED VIEW'].includes(r[1]))b.onclick=()=>{if(!busy)loadColumns(owner,r);};else if(['PACKAGE','PROCEDURE','FUNCTION'].includes(r[1]))b.onclick=()=>{if(!busy){$('dbSearch').value=r[0];$('dbFind').click();$('dbSearch').focus();}};else continue;cell.replaceChildren(b);}});};
function loadColumns(owner,r){$('dbColumns').replaceChildren();$('dbColumnTitle').textContent=owner+'.'+r[0]+' · 欄位 Metadata';request('columns',{profileId:active.id,owner,objectName:r[0],objectType:r[1]},d=>{if(!Array.isArray(d.rows))throw Error('INVALID_METADATA');resultTable($('dbColumns'),['欄位','型別','Bytes','Precision','Scale','Nullable','位置','PK'],d.rows);if(d.truncated)$('dbColumns').append(el('p','已截斷，僅顯示前 200 欄。','hint'));});}
$('dbFind').onclick=()=>searchPage(0);
function searchPage(offset){
    if(busy||!verified||!active)return;
    resetRoutine();$('dbRoutines').replaceChildren();$('dbSearchCount').textContent='';
    const payload={profileId:active.id,owner:$('dbOwner').value,query:$('dbSearch').value};
    if(offset)payload.offset=offset;
    request('search',payload,d=>{
    lookupOffset=offset;if(!Array.isArray(d.rows))throw Error('INVALID_METADATA');$('dbSearchCount').textContent=d.rows.length+' 筆'+(d.truncated?'（已截斷，請縮小搜尋）':'');const wrap=$('dbRoutines');for(const r of d.rows){const b=el('button',nameOf(r)+(r.overload?' · Overload '+r.overload:''),'small');b.style.display='block';b.style.width='100%';b.style.whiteSpace='normal';b.style.textAlign='left';b.style.marginBottom='4px';if(desktopMode){
    b.dataset.pkg=r.procedureName?r.objectName:'Standalone';b.dataset.member=r.procedureName||r.objectName;
    b.title=nameOf(r);b.dataset.key=[r.owner,r.objectId,r.subprogramId,r.overload,nameOf(r)].join('/');
    b.dataset.kind=r.kind||r.objectType||'';
    b.classList.add('routineEntry');
    b.replaceChildren(el('strong',b.dataset.member+(r.overload?' · #'+r.overload:'')),el('span',b.dataset.pkg),
        el('small',({FUNCTION:'Function',PROCEDURE:'Procedure'})[b.dataset.kind]||'Member',b.dataset.kind==='FUNCTION'?'functionTag':'procedureTag'));

}b.onclick=()=>{if(!busy){for(const node of wrap.children)node.classList.toggle('picked',node===b);loadArgs(r)}};wrap.append(b);}
if(desktopMode){wrap.dataset.truncated=d.truncated?'yes':'no';wrap.dispatchEvent(new Event('loaded'))}});};
function loadArgs(r){resetRoutine();request('arguments',{profileId:active.id,owner:r.owner,objectId:r.objectId,subprogramId:r.subprogramId},d=>{if(!d.item||nameOf(d.item)!==nameOf(r)||d.item.objectId!==r.objectId||d.item.subprogramId!==r.subprogramId||d.item.overload!==r.overload||!Array.isArray(d.rows))throw Error('METADATA_CHANGED');routine=d.item;argsTicket=d.metadataTicket?{item:d.item,rows:d.rows,key:d.metadataTicket}:null;routineInfo?.loaded(r,d.rows);$('dbRoutineName').textContent=nameOf(r)+(r.overload?' · Overload '+r.overload:'');resultTable($('dbArguments'),['參數','模式','型別','預設','長度','Precision / Scale'],d.rows.map(a=>[a[0]??'RETURN',a[1],a[2],a[5],a[13],[a[14],a[15]].map(x=>x??'—').join(' / ')]));if(!validProc(nameOf(r))||nameOf(r)!==nameOf(r).toUpperCase())throw Error('UNSUPPORTED_IDENTIFIER');try{const parsed=d.rows.length?parseArgumentsCSV(csv([fields,...d.rows])):{name:nameOf(r),list:[]};if(parsed.name!==nameOf(r))throw Error('METADATA_NAME_MISMATCH');result={name:parsed.name,list:parsed.list,overload:r.overload};if(!d.rows.length)$('dbArguments').append(el('p','沒有參數；請向 DBA 確認 Metadata 完整性。','hint'));}catch(e){result=null;$('dbArguments').append(el('p','無法自動套用：'+e.message,'hint'));}buttons();});}
$('dbApply').onclick=()=>{if(!result||!verified||busy)return;if(!confirm('套用 '+result.name+' 的 Metadata？會取代目前映射、清除確認及預定環境。'+(result.overload?' Overload '+result.overload+' 仍須另行驗證。':'')))return;const data=result;const list=data.list.map(p=>({...p,id:uid(),column:'',constant:''}));for(const p of list)mapOne(p);$('targetEnv').value='';$('caseId').value='';syncEnvironment();$('proc').value=data.name;S.params=list;renderMap();if(desktopMode)window.batchStudio?.metadata(active.environment,data.overload);$('noRuleAck').checked=false;$('ruleParam').value='';$('ruleWrap').hidden=true;$('ruleValue').value='';$('tx').value='rollback';$('commitAck').checked=false;$('commitAckWrap').hidden=true;$('allowDup').checked=false;invalidate();$('dbDialog').close();msg('已套用 DB Metadata；請重新確認目標環境、overload、映射及交易策略。','ok');};
$('dbView').onchange=()=>{cancel();resetRead();$('dbKeys').value='';const v=active?.views.find(v=>v.id===$('dbView').value);$('dbViewFields').textContent=v?'鍵：'+v.key+'；欄位：'+v.columns.join(', '):'';};
$('dbKeys').oninput=()=>{cancel();resetRead();};$('dbReadAck').onchange=buttons;$('dbClearRead').onclick=()=>{cancel();$('dbKeys').value='';resetRead();};
$('dbFillKeys').onclick=()=>{const col=$('dbKeySource').value;if(col===''||S.pending||S.importFailed||!S.selected.size){status('請先選取有效來源資料及鍵欄位。','error');return;}const keys=[...S.selected].map(i=>String(S.rows[i].values[Number(col)]??''));if(keys.length>100||keys.some(k=>!k.trim()||k.length>128||/[\x00-\x1f\x7f]/.test(k))||new Set(keys).size!==keys.length){status('選取資料需為 1–100 個非空白、不重複的有效鍵。','error');return;}$('dbKeys').value=keys.join('\n');resetRead();status('已帶入鍵；請核對並確認後查詢。');};
$('dbRead').onclick=()=>{if(!verified||!$('dbReadAck').checked)return;const keys=$('dbKeys').value.split(/\r?\n/).filter(k=>k!=='');if(!keys.length||keys.length>100||keys.some(k=>!k.trim()||k.length>128||/[\x00-\x1f\x7f]/.test(k))||new Set(keys).size!==keys.length){status('請提供 1–100 個不重複的有效鍵。','error');return;}resetRead();request('read',{profileId:active.id,viewId:$('dbView').value,keys},d=>{if(!Array.isArray(d.columns)||!Array.isArray(d.rows))throw Error('INVALID_RESULT');resultTable($('dbReadResults'),d.columns,d.rows.map(row=>row.map(v=>v===null?'[NULL]':v)));setNotice('dbReadInfo',d.rows.length+' 列'+(d.truncated?'（已截斷，不可視為完整核對）':'')+'；查詢不代表業務驗證或交易提交。',d.truncated?'neutral':'ok');});};

function pilotText(t,k='neutral'){setNotice('pilotStatus',t,k);}
function pilotConfirmation(plan){return plan?.mode==='COMMIT_ON_SUCCESS'?'COMMIT DEV '+plan.planId:'RUN DEV ROLLBACK';}
function pilotModeUI(){const allow=selectedPilot()?.canCommit===true;const mode=$('pilotMode');mode.options[1].disabled=!allow;if(!allow)mode.value='ROLLBACK_ONLY';$('pilotModeHint').textContent=mode.value==='COMMIT_ON_SUCCESS'?'警告：本次將永久提交資料。必須先完成相同 Profile、Case、程序及映射的成功回滾（10 分鐘內），並人工核對 Pre/Post-check。':'預設回滾；'+(allow?'此程序另有提交批准。':'此程序未開放提交。');}
function pilotButtons(){const enabled=!!verified&&!$('pilotCard').hidden;for(const id of ['pilotRoutine','pilotCase','pilotMode','pilotPrepare','pilotClear','pilotAck','pilotConfirm'])$(id).disabled=busy||!enabled;$('pilotRun').disabled=busy||!enabled||!pilotPlan||!$('pilotAck').checked||$('pilotConfirm').value!==pilotConfirmation(pilotPlan)||(pilotPlan?.mode==='COMMIT_ON_SUCCESS'&&(!$('pilotReviewer').value||!validApprovalSignature()))||Date.now()>=Date.parse(pilotPlan.expiresUtc);for(const id of ['dbClose','dbProfile','dbDisconnect','dbOwner','dbSearch','dbObjectType','dbObjectQuery','dbView','dbKeys','dbClearRead','dbReadAck'])$(id).disabled=pilotRunning;}
function validApprovalSignature(){return /^[A-Za-z0-9+/]+={0,2}$/.test($('pilotApprovalSignature').value.trim())&&$('pilotApprovalSignature').value.trim().length>=512&&$('pilotApprovalSignature').value.trim().length<=1024;}
function clearPilot(){pilotPlan=null;$('pilotGovernance').hidden=true;$('pilotApprovalSignature').value='';$('pilotReviewer').replaceChildren();$('pilotPreview').replaceChildren();$('pilotResults').replaceChildren();$('pilotAck').checked=false;$('pilotConfirm').value='';$('pilotConfirmBox').hidden=true;$('pilotPlanInfo').textContent='';pilotText('');}
function selectedPilot(){return active?.pilotRoutines?.find(r=>r.id===$('pilotRoutine').value);}
function pilotSignature(){const r=selectedPilot();$('pilotSignature').textContent=r?r.fullName+' · '+r.arguments.map(a=>a.name+' '+a.mode+' '+a.type).join('；')+' · '+r.resultParameter+' = '+r.successCode+' · 審核 '+r.reviewTicket:'';}
function setupPilot(){clearPilot();const routines=active?.pilotRoutines||[];$('pilotCard').hidden=!routines.length;options($('pilotRoutine'),routines.map(r=>[r.id,r.fullName]),routines[0]?.id||'');$('pilotCase').value=$('caseId').value;$('pilotMode').value='ROLLBACK_ONLY';pilotModeUI();pilotSignature();}
function buildPilotRows(r){if(!r||$('proc').value.trim().toUpperCase()!==r.fullName||$('targetEnv').value!=='DEV'||$('tx').value!=='rollback'||S.pending||S.importFailed||S.selected.size<1||S.selected.size>10)throw Error('請在主頁選擇正確的 Procedure、DEV、測試回滾及 1–10 筆資料。');if(S.params.length!==r.arguments.length||S.params.some(p=>isRet(p)||p.source==='default')||r.arguments.some(a=>!S.params.some(p=>p.name.trim().toUpperCase()===a.name&&p.mode===a.mode&&p.type===a.type)))throw Error('映射參數必須與後端審核簽名完全一致；不支援 DEFAULT / Function。');const inputs=r.arguments.filter(a=>a.mode!=='OUT');return [...S.selected].sort((a,b)=>a-b).map(i=>{const row=S.rows[i];if(!row)throw Error('來源列不存在');const values=Object.create(null);for(const a of inputs){const p=S.params.find(p=>p.name.trim().toUpperCase()===a.name);if(p.source==='column'&&(p.column===''||!/^\d+$/.test(p.column)||!S.headers[Number(p.column)]))throw Error(a.name+' 尚未映射');if(!['column','constant','null'].includes(p.source))throw Error(a.name+' 不支援此來源');const v=p.source==='null'?null:p.source==='constant'?p.constant:row.values[Number(p.column)];values[a.name]=v==null||v===''?null:String(v);}return {sourceRow:row.line,values};});}
document.addEventListener('odms-mapping-changed',()=>{pilotMappingRevision++;if(!pilotRunning){clearPilot();buttons();}});
$('pilotRoutine').onchange=()=>{clearPilot();$('pilotMode').value='ROLLBACK_ONLY';pilotModeUI();pilotSignature();buttons();};$('pilotMode').onchange=()=>{clearPilot();pilotModeUI();buttons();};$('pilotCase').oninput=()=>{clearPilot();buttons();};$('pilotAck').onchange=$('pilotConfirm').oninput=$('pilotApprovalSignature').oninput=$('pilotReviewer').onchange=buttons;$('pilotApprovalDownload').onclick=()=>{if(pilotPlan?.mode!=='COMMIT_ON_SUCCESS'||typeof pilotPlan.approvalRequest!=='string')return;const url=URL.createObjectURL(new Blob([pilotPlan.approvalRequest],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ODMS_APPROVAL_'+pilotPlan.planId+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};$('pilotClear').onclick=()=>{clearPilot();buttons();};
$('pilotPrepare').onclick=()=>{clearPilot();try{const r=selectedPilot(),rows=buildPilotRows(r),caseId=$('pilotCase').value.trim(),mode=$('pilotMode').value,revision=pilotMappingRevision;if(mode==='COMMIT_ON_SUCCESS'&&r.canCommit!==true)throw Error('此程序未批准提交');if(!/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,79}$/.test(caseId))throw Error('請填寫合法 Case / Ticket');request('pilot/prepare',{profileId:active.id,routineId:r.id,caseId,rows,mode},d=>{if(revision!==pilotMappingRevision)throw Error('MAPPING_CHANGED');if(d.mode!==mode||(mode==='COMMIT_ON_SUCCESS'&&(!/^[0-9A-F]{32}$/.test(d.rehearsalId)||typeof d.commitReviewTicket!=='string'||!d.commitReviewTicket||typeof d.approvalRequest!=='string'||!Array.isArray(d.reviewers)||!d.reviewers.length))||d.routine!==r.fullName||d.caseId!==caseId||d.resultParameter!==r.resultParameter||d.successCode!==r.successCode||!/^[0-9A-F]{32}$/.test(d.planId)||!Array.isArray(d.rows)||d.rows.length!==rows.length||!Number.isFinite(Date.parse(d.expiresUtc)))throw Error('INVALID_PILOT_PREVIEW');pilotPlan=d;if(mode==='COMMIT_ON_SUCCESS'){$('pilotGovernance').hidden=false;options($('pilotReviewer'),d.reviewers.map(v=>[v,v]),d.reviewers[0]);}const keys=r.arguments.filter(a=>a.mode!=='OUT').map(a=>a.name);resultTable($('pilotPreview'),['來源列',...keys],d.rows.map(x=>[x.sourceRow,...keys.map(k=>x.values[k]??'[NULL]')]));$('pilotPlanInfo').textContent='Batch '+d.planId+(d.operatorId?' · Operator '+d.operatorId:'')+' · '+d.routine+' · '+d.resultParameter+' = '+d.successCode+' · 有效至 '+new Date(d.expiresUtc).toLocaleTimeString();$('pilotConfirmBox').hidden=false;$('pilotConfirmLabel').textContent='輸入 '+pilotConfirmation(d);$('pilotRun').textContent=mode==='COMMIT_ON_SUCCESS'?'執行並永久提交（全部成功）':'執行一次並回滾';if(mode==='COMMIT_ON_SUCCESS')$('pilotPlanInfo').textContent+=' · 回滾證據 '+d.rehearsalId+' · 提交審核 '+d.commitReviewTicket;pilotText(mode==='COMMIT_ON_SUCCESS'?'注意：本計劃會重新執行 Procedure，全部成功後永久提交。請核對回滾證據、最新資料狀態及審核票據。':'後端已驗證 DB 身分、審核版本及實際映射值。尚未執行 Procedure。',mode==='COMMIT_ON_SUCCESS'?'neutral':'ok');});}catch(e){pilotText(e.message,'error');buttons();}};
$('pilotRun').onclick=()=>{buttons();if(!pilotPlan||$('pilotRun').disabled)return;const plan=pilotPlan,profileId=active.id,reviewerId=$('pilotReviewer').value,approvalSignature=$('pilotApprovalSignature').value.trim();pilotPlan=null;$('pilotApprovalSignature').value='';$('pilotGovernance').hidden=true;pilotRunning=true;$('pilotConfirmBox').hidden=true;$('pilotConfirm').value='';$('pilotAck').checked=false;pilotText('執行中：請勿關閉 Connector；等待交易結果。');buttons();request('pilot/run',{profileId,planId:plan.planId,confirmation:pilotConfirmation(plan),...(plan.mode==='COMMIT_ON_SUCCESS'?{reviewerId,approvalSignature}:{})},d=>{if(d.batchId!==plan.planId||d.mode!==plan.mode||(d.status==='COMMIT_ACKNOWLEDGED'&&plan.mode!=='COMMIT_ON_SUCCESS')||!['ROLLBACK_ACKNOWLEDGED','FAILED_ROLLBACK_ACKNOWLEDGED','NOT_STARTED','UNKNOWN','COMMIT_ACKNOWLEDGED'].includes(d.status)||!Array.isArray(d.rows))throw Error('PILOT_RESULT_INVALID');const root=$('pilotResults');root.replaceChildren();root.append(el('h3','Batch '+d.batchId),el('p',d.status+' · 未執行 '+d.notAttempted+' 筆'+(d.error?' · '+d.error:''),'hint'));const summary=el('div',undefined,'tablewrap dbscroll');root.append(summary);resultTable(summary,['來源列','呼叫結果','錯誤'],d.rows.map(x=>[x.sourceRow,x.status,x.error]));for(const row of d.rows){const outputs=Object.entries(row.outputs||{});if(!outputs.length)continue;root.append(el('h4','來源列 '+row.sourceRow+' · OUT'));for(const [key,value] of outputs){root.append(el('p',key,'hint'));if(value&&Array.isArray(value.columns)&&Array.isArray(value.rows)){const wrap=el('div',undefined,'tablewrap dbscroll');root.append(wrap);resultTable(wrap,value.columns,value.rows);if(value.truncated)root.append(el('p','僅顯示前 5 筆。','hint'));}else root.append(el('p',String(value??'[NULL]'),'mono'));}}pilotText(d.status==='UNKNOWN'?'交易結果不確定：停止後續批次，人工核對 journal。':d.status==='COMMIT_ACKNOWLEDGED'?'已收到 COMMIT 成功回應；請執行 Post-check，不要重複執行。':'Connector 回報交易狀態；仍需核對外部副作用。',d.status==='UNKNOWN'?'error':['ROLLBACK_ACKNOWLEDGED','COMMIT_ACKNOWLEDGED'].includes(d.status)?'ok':'neutral');}).finally(()=>{pilotRunning=false;buttons();});};

if(desktopMode){
    $('dbObjectQuery').oninput=null;$('dbObjectType').onchange=null;
    objectExplorer=createObjectExplorer({busy:()=>busy,ready:()=>!!verified&&!!$('dbOwner').value,bookmarkScope:()=>verified?active?.bookmarkScope:null,cancel,open,addAi:(owner,rows)=>aiContext?.add(owner,rows),openAi:()=>aiContext?.show(),request:(path,payload,after)=>request(path,{profileId:active.id,...payload},after)});
    const page=el('section',undefined,'object-workspace');page.id='desktopObjectPage';page.setAttribute('aria-labelledby','objectPageTitle');
    const top=el('div',undefined,'object-page-head'),label=el('div'),heading=el('h2','進階物件清單');heading.id='objectPageTitle';heading.tabIndex=-1;label.append(heading,el('p','瀏覽核准 Schema、物件及結構。','hint'));
    const actions=el('div',undefined,'object-bar'),identity=el('span','未連線','object-connection-state');identity.id='objectPageIdentity';identity.setAttribute('role','status');
    const connect=el('button','連線設定','small');connect.id='objectPageConnection';connect.type='button';connect.onclick=open;
    const disconnect=el('button','中斷連線','small');disconnect.id='objectPageDisconnect';disconnect.type='button';disconnect.onclick=()=>$('dbDisconnect').click();
    databaseExplorer=createDatabaseExplorer({
        scope:()=>verified?active?.bookmarkScope:null,
        addAi:(owner,rows,range)=>aiContext.add(owner,rows,range),
        routine:showRoutine,
        owners:()=>Array.from($('dbOwner').options,o=>o.value).filter(Boolean),
        label:()=>active.label,busy:()=>busy,cancel,
        request:(path,payload,after)=>request(path,{profileId:active.id,...payload},after)
    });
    function exploreDatabase(){
        if(busy)return;
        if(verified){
            if($('dbDialog').open)$('dbDialog').close();
            databaseExplorer.show($('desktopDatabase').dataset.inline==='yes')
        }
        else if(!$('dbDialog').open)open();
        else status('請先選擇 Profile 並測試連線。');
    }
    $('desktopDatabase').onclick=exploreDatabase;
    const launch=el('button','Database Explorer','small');
    launch.type='button';launch.onclick=exploreDatabase;
    const inside=launch.cloneNode(true);inside.onclick=exploreDatabase;
    $('dbTest').parentElement.append(inside);
    actions.append(identity,connect,disconnect,launch,objectExplorer.forget);top.append(label,actions);
    const notice=el('div',undefined,'notice neutral');notice.id='objectPageStatus';notice.hidden=true;notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
    const empty=el('div',undefined,'object-empty');empty.id='objectPageEmpty';const start=el('button','選擇 Profile 並連線','primary');start.type='button';start.onclick=open;empty.append(el('h3','尚未連線'),el('p','先驗證已批准的唯讀 Profile，再瀏覽物件。','hint'),start);
    page.append(top,notice,empty,$('dbObjectCard'));document.querySelector('main').append(page);
    function jump(){if($('dbDialog').open)$('dbDialog').close();document.body.classList.remove('ai-page');$('desktopAi').removeAttribute('aria-current');document.body.classList.add('object-page');for(const b of document.querySelectorAll('[data-page]'))b.removeAttribute('aria-current');$('desktopObjects').setAttribute('aria-current','page');heading.focus({preventScroll:true});window.scrollTo(0,0);buttons();}
    aiContext=createAiContext({ready:()=>!!verified,busy:()=>busy,cancel,browse:jump,request:(path,payload,after)=>request(path,{profileId:active.id,...payload},after)});
    $('desktopObjects').addEventListener('click',jump);
    const quick=el('button','Object Explorer','small');quick.type='button';quick.id='desktopObjectQuick';quick.addEventListener('click',jump);document.querySelector('.toolbar-inner').append(quick);
    const jumpInside=el('button','前往物件瀏覽','small');jumpInside.type='button';jumpInside.id='objectJumpInside';jumpInside.addEventListener('click',jump);$('dbTest').parentElement.append(jumpInside);
    $('dbTest').textContent='連線';$('dbDisconnect').textContent='中斷連線';
    // Keep the original controls and the verified request pipeline. Only their hosts change.
    const dialog=$('dbDialog'),card=$('dbProfile').closest('.dbcard'),grid=card.querySelector('.dbgrid');
    const header=dialog.querySelector('.panel-head'),foot=el('div',undefined,'connectionFoot');
    const content=el('div',undefined,'connectionBody'),details=el('details'),tools=$('dbTest').parentElement;
    const routine=$('dbWork'),read=$('dbReadCard'),holder=el('div');
    const action=(label,fn)=>{const b=el('button',label,'small');b.type='button';b.onclick=fn;return b};
    const manage=action('管理 Profile',()=>{
        if(window.odms28)window.odms28.run('draft');
        else {dialog.close();document.dispatchEvent(new CustomEvent('odms-route',{detail:'settings'}))}
    });
    const change=action('切換連線',()=>{switching=true;buttons();$('dbProfile').focus()});
    const abort=action('取消請求',()=>{cancel();status('已取消目前請求。')});
    const finder=action('選擇程序',()=>showRoutine());
    const launchView=action('核准 View 查詢',()=>{dialog.close();document.dispatchEvent(new CustomEvent('odms-route',{detail:'view'}))});
    const liveStatus=el('div',undefined,'notice neutral');liveStatus.setAttribute('role','status');
    let switching=false;
    // Only persist an opaque host-issued bookmark scope on explicit opt-in.
    const scopeKey='odms.last.scope.v1',remember=el('input'),pref=el('label');
    remember.type='checkbox';remember.id='rememberScope';
    try{
        const saved=localStorage.getItem(scopeKey);
        if(/^[a-f0-9]{64}$/i.test(saved)){lastScope=saved;remember.checked=true}
    }catch{}
    function saveScope(){
        try{
            if(!remember.checked)localStorage.removeItem(scopeKey);
            else if(verified&&/^[a-f0-9]{64}$/i.test(active.bookmarkScope))localStorage.setItem(scopeKey,active.bookmarkScope)
        }catch{remember.checked=false}
    }
    remember.onchange=saveScope;
    pref.append(remember,' 在此裝置記住上次驗證的選擇（不會自動連線）');
    profileSummary.after(pref);
    dialog.classList.add('lightConnection');
    header.querySelector('p').textContent='只允許核准的 DEV / UAT，禁止直接執行及提交。';
    card.querySelector('h3').remove();grid.lastElementChild.remove();
    if(window.installCenter28){
        const bar=el('div',undefined,'cmRow cmDialog');
        bar.append(action('＋ 新增連線',()=>window.odms28.run('newDraft')),
           action('匯入核准檔案',()=>window.odms28.run('import')),
           action('連線管理',()=>{if(!busy){dialog.addEventListener('close',()=>document.dispatchEvent(new CustomEvent('odms-route',{detail:'connection'})),{once:true});dialog.close()}}));
        card.prepend(bar)
    }
    details.id='connectionAdvanced';details.append(el('summary','進階連線資訊'),...card.querySelectorAll(':scope > p.hint'),$('dbProfiles'),jumpInside,finder,launchView);
    card.append(details);inside.className='primary';inside.textContent='開啟 Database Explorer';
    if(window.installCenter28){
        $('dbProfiles').textContent='重新整理';
        card.querySelector('.cmDialog').append($('dbProfiles'));
        const compareArgs=action('參數加入比較',()=>{
            if(!verified||!argsTicket||busy)return;
            if(reviewWorkspace.capture({name:[argsTicket.item.objectName,argsTicket.item.procedureName].filter(Boolean).join('.'),owner:argsTicket.item.owner,section:'arguments'},
                {rows:argsTicket.rows,metadataTicket:argsTicket.key},active.environment+' · '+active.id)){
                dialog.close();document.dispatchEvent(new CustomEvent('odms-route',{detail:'browse'}))
            }
        });
        compareArgs.id='cmCompareArgs';$('dbArguments').before(compareArgs)
    }
    foot.append($('dbDiagnostics'),manage,change,$('dbDisconnect'),$('dbTest'),inside,abort);
    tools.remove();holder.hidden=true;document.body.append(holder);holder.append(read);
    routine.querySelectorAll('h3').forEach(x=>x.textContent=x.textContent.replace(/^\d+\s*/,''));
    read.querySelector('h3').textContent='已批准的資料查詢';
    content.append($('desktopConnectionBusy'),$('dbStatus'),$('dbOffline'),$('dbOnline'));
    dialog.append(content,foot);
    profileBusy.textContent='正在處理唯讀請求…';
    function protect(){
        return !(verified&&(window.odmsHasDrafts?.()||reviewWorkspace.dirty||$('dbKeys').value))||
          confirm('切換或結束工作階段會清除物件、比較紀錄、快照、查詢結果及批次 SQL 預覽，保留批次輸入。請先保存需要的內容。確定繼續？')
    }
    $('dbExplore').onclick=()=>verified?showRoutine():open();
    const packages=el('select'),member=el('input'),detailsToggle=el('button','進階 Metadata','small');
    packages.id='routinePackages';packages.setAttribute('aria-label','篩選 Package');
    member.id='routineMember';member.placeholder='篩選已載入的程序名稱';member.setAttribute('aria-label',member.placeholder);
    $('dbSearchCount').after(packages,member);$('dbArguments').before(detailsToggle);
    detailsToggle.onclick=()=>{$('dbArguments').classList.toggle('expandedMeta');detailsToggle.textContent=$('dbArguments').classList.contains('expandedMeta')?'精簡 Metadata':'進階 Metadata'};
    const kinds=el('select'),group=el('select'),pages=el('div',undefined,'routinePager');
    kinds.setAttribute('aria-label','程序類型');group.setAttribute('aria-label','本頁清單');
    options(kinds,[['','全部類型'],['FUNCTION','Function'],['PROCEDURE','Procedure']],'');
    options(group,[['','全部'],['fav','★ 收藏'],['recent','最近使用']],'');
    const filters=el('div',undefined,'routineFilters');
    member.after(filters);filters.append(kinds,group,action('清除篩選',()=>{member.value=kinds.value=group.value=packages.value='';refilter()}));
    $('dbRoutines').after(pages);
    const previous=action('上一頁',()=>searchPage(lookupOffset-200)),next=action('下一頁',()=>searchPage(lookupOffset+200));
    $('dbSearch').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('dbFind').click()}};
    const pageReset=()=>{pages.replaceChildren($('dbSearchCount'));lookupOffset=0};
    for(const id of ['dbOwner','dbSearch'])$(id).addEventListener(id==='dbOwner'?'change':'input',pageReset);
    const filterMembers=()=>{
        const buttons=[...$('dbRoutines').children];
        for(const b of buttons)b.hidden=!!((kinds.value&&b.dataset.kind!==kinds.value)||
            (group.value==='fav'&&!favoriteRoutines.has(b.dataset.key))||
            (group.value==='recent'&&!recentRoutines.includes(b.dataset.key))||(packages.value&&b.dataset.pkg!==packages.value)||!b.dataset.member.toUpperCase().includes(member.value.toUpperCase()));
        const more=$('dbRoutines').dataset.truncated==='yes',count=buttons.filter(b=>!b.hidden).length;
        $('dbSearchCount').textContent=(count?'本頁符合 '+count+' / '+buttons.length+' 筆':'沒有相符項目')+(more?(lookupOffset<10000?' · 尚有下一頁':' · 請縮小搜尋'):'');
        $('dbSearchCount').setAttribute('aria-live','polite');
        previous.disabled=!lookupOffset;next.disabled=!more||lookupOffset>=10000;
        pages.replaceChildren($('dbSearchCount'),previous,el('span','第 '+(lookupOffset/200+1)+' 頁'),next);
        for(const b of buttons)b.classList.toggle('favorite',favoriteRoutines.has(b.dataset.key))
    };
    function refilter(){cancel();resetRoutine();filterMembers()}
    packages.onchange=member.oninput=kinds.onchange=group.onchange=refilter;
    const applyBar=el('div',undefined,'routineActions'),tabs=el('div',undefined,'routineTabs'),extra=el('pre',undefined,'routineText');
    const name=$('dbRoutineName'),args=$('dbArguments');
    const favorite=action('☆ 收藏',()=>{
        const key=$('dbRoutines').querySelector('.picked')?.dataset.key;
        if(!key)return;
        if(favoriteRoutines.has(key))favoriteRoutines.delete(key);else favoriteRoutines.add(key);
        favorite.textContent=favoriteRoutines.has(key)?'★ 取消收藏':'☆ 收藏';
        filterMembers();if($('dbRoutines').querySelector('.picked')?.hidden)resetRoutine()
    });
    const stop=action('取消搜尋',cancel),review=action('核對映射',()=>{
        if(!result||busy||!verified)return;
        const d=el('dialog',undefined,'devModal'),ack=el('input'),label=el('label');
        const original=result,apply=action('確認套用',()=>{
            if(original!==result||!verified||busy||!ack.checked)return;
            d.close();$('dbApply').click()
        });
        ack.type='checkbox';label.append(ack,' 已核對來源及程序簽名');
        apply.disabled=true;ack.onchange=()=>apply.disabled=!ack.checked;
        const mapped=result.list.map(p=>{const row={...p,column:'',constant:''};mapOne(row);return p.name+' · '+p.type+' ← '+(row.column!==''?S.headers[row.column]:'待映射或輸出')});
        d.append(el('h3',result.name),el('pre',mapped.join('\n')),label,action('取消',()=>d.close()),apply);
        dialog.append(d);d.onclose=()=>d.remove();d.showModal()
    });
    applyBar.append(stop,review,$('dbApply'));dialog.append(applyBar);
    name.after(tabs);args.after(extra);
    // Keep the session and request lifecycle in the existing controller.
    const [library,metadata]=routine.children;
    const grip=el('div',undefined,'routineGrip'),query=el('div',undefined,'routineQuery');
    const toggle=action('收合篩選',()=>{
        filters.hidden=!filters.hidden;
        toggle.textContent=filters.hidden?'展開篩選':'收合篩選';
        toggle.setAttribute('aria-expanded',String(!filters.hidden))
    });
    const ownerField=$('dbOwner').closest('.field'),searchField=$('dbSearch').closest('.field');
    ownerField.before(query);query.append(ownerField,searchField,$('dbFind').parentElement);
    toggle.setAttribute('aria-expanded','true');filters.prepend(packages);
    const local=el('div',undefined,'routineLocal');member.before(local);local.append(member,toggle);
    pages.prepend($('dbSearchCount'));
    library.after(grip);grip.tabIndex=0;grip.setAttribute('role','separator');
    grip.setAttribute('aria-orientation','vertical');grip.setAttribute('aria-label','調整程序清單寬度');
    let ratio=42;
    function setRatio(n,save=true){
        ratio=Math.round(Math.max(30,Math.min(65,n)));
        routine.style.setProperty('--routineRatio',ratio+'%');
        grip.setAttribute('aria-valuenow',String(ratio));
        if(save)try{localStorage.setItem('odms.routine.ratio.v1',String(ratio))}catch{}
    }
    try{setRatio(Number(localStorage.getItem('odms.routine.ratio.v1'))||42,false)}catch{}
    grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
    grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))setRatio((e.clientX-routine.getBoundingClientRect().left)*100/routine.clientWidth,false)};
    grip.onpointerup=()=>setRatio(ratio);
    grip.ondblclick=()=>setRatio(42);
    grip.onkeydown=e=>{
        if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){
            e.preventDefault();setRatio(e.key==='Home'?42:ratio+(e.key==='ArrowLeft'?-2:2))
        }
    };
    const maximize=action('最大化',()=>{
        maximize.textContent=dialog.classList.toggle('routineMax')?'還原':'最大化'
    });
    $('dbClose').before(maximize);
    dialog.addEventListener('close',()=>{
        if(dialog.classList.contains('routineMode')&&!dialog.classList.contains('routineMax')&&dialog.style.width){
            try{sessionStorage.setItem('odms.routine.size.v1',JSON.stringify([parseFloat(dialog.style.width),parseFloat(dialog.style.height)]))}catch{}
        }
        dialog.style.width=dialog.style.height='';dialog.classList.remove('routineMax');maximize.textContent='最大化'
    });
    $('dbRoutines').addEventListener('keydown',e=>{
        const visible=[...$('dbRoutines').querySelectorAll('button:not([hidden]):not(:disabled)')];
        const i=visible.indexOf(e.target);
        if(i<0||busy||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
        e.preventDefault();
        const n=e.key==='Home'?0:e.key==='End'?visible.length-1:i+(e.key==='ArrowDown'?1:-1);
        const target=visible[Math.max(0,Math.min(visible.length-1,n))];
        target.focus()
    });
    metadata.classList.add('routineDetail');
    review.classList.add('reviewRoutine');

    const labels=['Parameters','Signature','Source','Dependencies','Usage'];
    let selected=null, signature='', usage='', statusTimer;
    const controls=labels.map((label,i)=>action(label,()=>detail(i)));
    const routineTools=el('div',undefined,'routineTools');tabs.after(routineTools);
    tabs.append(...controls);routineTools.append(favorite,action('複製簽名',()=>{if(selected&&!busy)copyText(signature)}),
        action('複製呼叫範本',()=>{if(selected&&!busy)copyText(usage)}));
    function detail(i){
        if(busy&&i>0||!selected)return;
        controls.forEach((b,j)=>{
            b.classList.toggle('active',i===j);b.setAttribute('aria-pressed',String(i===j))
        });
        controls[i].scrollIntoView({block:'nearest',inline:'nearest'});
        args.hidden=detailsToggle.hidden=i!==0;extra.hidden=i===0;
        extra.textContent=i===1?signature:i===4?usage:'';
        if(i!==2&&i!==3)return;
        const t=selected, section=i===2?'source':'dependencies';
        extra.textContent='正在讀取已核准的物件結構…';
        request('structure',{profileId:active.id,owner:t.owner,objectId:t.objectId,section,offset:0},d=>{
            if(d.owner!==t.owner||d.offset!==0||d.section!==section||!d.sections?.includes(section)||!Array.isArray(d.rows)||
                d.item?.[0]!==t.objectName||d.item[1]!==t.objectType||Number(d.item[3])!==t.objectId)throw Error('METADATA_CHANGED');
            if(t===selected)extra.textContent=(d.rows.map(row=>i===2?row[1]:row.join(' · ')).join('\n')||'沒有資料')+
                (d.hasMore||d.limitReached?'\n僅顯示首批結果，請於 Database Explorer 繼續。':'')
        })
    }
    routineInfo={
        reset(){
            selected=null;signature=usage=extra.textContent='';routineTools.hidden=tabs.hidden=extra.hidden=true;
            detailsToggle.hidden=args.hidden=false;
            clearTimeout(statusTimer)
        },
        loaded(r,rows){
            selected=r;routineTools.hidden=tabs.hidden=false;
            const key=$('dbRoutines').querySelector('.picked')?.dataset.key;
            if(key){const index=recentRoutines.indexOf(key);if(index>=0)recentRoutines.splice(index,1);recentRoutines.unshift(key);recentRoutines.length=Math.min(30,recentRoutines.length)}
            favorite.textContent=favoriteRoutines.has(key)?'★ 取消收藏':'☆ 收藏';
            const ret=rows.find(a=>a[0]==null&&Number(a[3])===0), params=rows.filter(a=>a[0]!=null);
            signature=(ret?'FUNCTION ':'PROCEDURE ')+nameOf(r)+'('+params.map(a=>a.slice(0,3).join(' ')).join(', ')+')'+(ret?' RETURN '+ret[2]:'');
            usage='-- 呼叫示意 · 不執行\n'+(ret?'result := ':'')+nameOf(r)+'('+params.map(a=>a[0]+' => :'+a[0]).join(', ')+');';
            detail(0);
            clearTimeout(statusTimer);
            statusTimer=setTimeout(()=>{if(!busy&&selected===r&&$('dbStatus').classList.contains('ok'))status('')},3500)
        }
    };
    routineInfo.reset();
    $('dbRoutines').addEventListener('loaded',()=>{
        kinds.value=group.value='';
        $('dbRoutines').scrollTop=0;
        const rows=[...$('dbRoutines').children];
        packages.replaceChildren(new Option('全部 Package',''));
        for(const k of new Set(rows.map(b=>b.dataset.pkg)))packages.add(new Option(k,k));
        packages.value=rows.some(b=>b.dataset.pkg===requestedPackage)?requestedPackage:'';
        member.value=requestedMember;filterMembers();
        const exact=rows.filter(b=>!b.hidden&&b.dataset.member===requestedMember&&(b.dataset.pkg===requestedPackage||b.dataset.pkg==='Standalone'&&requestedPackage===requestedMember));
        if(exact.length===1&&$('dbRoutines').dataset.truncated!=='yes')queueMicrotask(()=>{if(dialog.open&&!busy&&exact[0].isConnected)exact[0].click()});
        requestedMember=requestedPackage=''
    });
    function showRoutine(owner,name,symbol='',batch=false){
        if(!verified||busy)return;
        $('dbApply').textContent='套用至參數映射';dialog.classList.add('routineMode');
        try{
            const [w,h]=JSON.parse(sessionStorage.getItem('odms.routine.size.v1')||'[]');
            if(Number.isFinite(w)&&Number.isFinite(h)&&w>=600&&h>=360){
                dialog.style.width=Math.min(innerWidth*.96,w)+'px';dialog.style.height=Math.min(innerHeight*.94,h)+'px'
            }
        }catch{}
        open();buttons();
        if(owner){
            $('dbOwner').value=owner;$('dbOwner').onchange();
            $('dbSearch').value=name;$('dbSearch').oninput();requestedMember=symbol;requestedPackage=name;
            $('dbApply').textContent=batch?'套用至批次處理':'套用至參數映射';$('dbFind').click()
        }
        $('dbSearch').focus()
    }
    function syncConnection(){
        if($('cmCompareArgs'))$('cmCompareArgs').hidden=!argsTicket||busy;
        window.odms28?.update();
        const live=!!verified,selecting=!live||switching,inRoutine=dialog.classList.contains('routineMode')&&live;
        if(!live){dialog.classList.remove('routineMode');pageReset()}
        maximize.hidden=!inRoutine;
        applyBar.hidden=!inRoutine;stop.hidden=!busy;review.disabled=busy||!result||!live;
        favorite.disabled=busy;for(const b of controls)b.disabled=busy;
        $('dbTitle').textContent=inRoutine?'程序與參數映射':live&&!switching?'目前連線':'資料庫連線';
        grid.hidden=!selecting;inside.hidden=!live||switching;inside.disabled=busy;
        $('dbTest').hidden=live;$('dbDisconnect').disabled=!live&&!busy;
        change.hidden=!live||switching;change.disabled=busy;abort.hidden=!busy;
        $('dbProfile').disabled=profileFilter.disabled=busy;
        $('dbDisconnect').hidden=!live;finder.hidden=jumpInside.hidden=launchView.hidden=!live;
        manage.disabled=busy;finder.disabled=jumpInside.disabled=launchView.disabled=busy;
        $('dbTest').textContent=busy?'連線中…':retry?'重新連線':'連線';
        $('signal').textContent=live?active.environment+' · '+active.id+' · 唯讀 ▾':'未連線 ▾';
        $('signal').classList.toggle('offline',!live);
        if(live&&active.bookmarkScope&&lastScope!==active.bookmarkScope){lastScope=active.bookmarkScope;saveScope()}
        pref.hidden=!active?.bookmarkScope;
        if(!live){switching=false;$('dbViewFields').textContent=''}
        const gate=$('viewGate');if(gate)gate.hidden=live;
        if($('viewEmpty'))$('viewEmpty').hidden=!live||!!active.views?.length;
        if($('viewScope'))$('viewScope').textContent=live?active.environment+' · '+active.id+' · 唯讀':'尚未驗證';
    }
    if(window.installCenter28){
        function reload(){
            if(busy)return;
            centerError='';
            request('profiles',{},data=>{
                if(!Array.isArray(data))throw Error('INVALID_PROFILES');
                const existing=active&&data.find(p=>p.id===active.id&&p.bookmarkScope===active.bookmarkScope);
                if(verified&&!existing){
                    odmsNativeDisconnect();clearWork();
                    centerError='核准設定已變動。請重新驗證連線。'
                }
                profiles=data;
                active=(!verified&&wanted&&profiles.find(p=>p.id===wanted))||existing||profiles.find(p=>lastScope&&p.bookmarkScope===lastScope)||(profiles.length===1?profiles[0]:null);
                profileFilter.value='';$('dbProfile').value='';renderProfiles();buttons();
                if(wanted){
                    const found=wanted===active?.id;wanted='';
                    if(found)open();else centerError='找不到此核准設定，請重新選取。'
                }
            })
        }
        window.odms28=window.installCenter28({busy:()=>busy,profiles:()=>profiles,current:()=>verified?active?.id:null,
          problem:()=>centerError,preselect:id=>{wanted=id},disconnect:()=>$('dbDisconnect').click(),reload,
          choose(id,diagnose){
            if(busy||!profiles.some(p=>p.id===id))return;
            if(verified&&active.id!==id){
                if(!confirm('取代連線會清除本區物件、快照、核對狀態及 SQL 預覽。建議另開工作區以保留目前內容。繼續？'))return;
                cancel();odmsNativeDisconnect();clearWork()
            }
            profileFilter.value='';active=profiles.find(p=>p.id===id);renderProfiles();buttons();open();
            if(diagnose)$('dbDiagnostics').click();else if(!verified)$('dbTest').focus()
          }
        });
        $('dbProfiles').onclick=reload;
    }
    syncDesktop=syncConnection;
    dialog.addEventListener('close',()=>{switching=false;details.open=false;dialog.classList.remove('routineMode');syncConnection()});
    const originalOpen=$('dbOpen').onclick;
    $('dbOpen').onclick=()=>{originalOpen();syncConnection()};
    const selecting=$('dbProfile').onchange;
    $('dbProfile').onchange=()=>{
        if(verified&&$('dbProfile').value===active.id){switching=false;buttons();return}
        if(!protect()){$('dbProfile').value=active.id;switching=false;buttons();return}
        retry=false;selecting()
    };
    for(const id of ['dbDisconnect','dbDiagnostics','dbProfiles']){
        const original=$(id).onclick;
        $(id).onclick=()=>{
            if(id==='dbProfiles'&&window.odms28){original();return}
            if(id==='dbDiagnostics'&&window.odms28){original();return}
            if(!protect())return;
            if(id==='dbDiagnostics'&&verified&&!confirm('診斷會先中斷連線，完成後請重新連線。繼續？'))return;
            original()
        }
    }
    const menu=el('div',undefined,'profileMenu');menu.hidden=true;menu.id='profileMenu';
    $('signal').after(menu);$('signal').setAttribute('aria-controls',menu.id);
    function hideMenu(){menu.hidden=true;$('signal').setAttribute('aria-expanded','false')}
    function choice(label,fn){return action(label,()=>{hideMenu();fn()})}
    const timer=action('',()=>{if(!busy){open();change.click()}});timer.id='wfClock';timer.hidden=true;
    $('signal').before(timer);setInterval(sessionTick,1000);
    menu.append(choice('目前連線',open),choice('切換連線',()=>{open();change.click()}),
        choice('連線診斷',()=>{open();$('dbDiagnostics').click()}),choice('中斷連線',()=>$('dbDisconnect').click()),choice('管理 Profile',()=>manage.click()),choice('工作階段紀錄',()=>alert([$('signal').title,...diagnostics].join('\n'))));
    document.addEventListener('odms-connection-menu',()=>{
        if(!verified){open();return}
        if(!menu.hidden)return hideMenu();
        menu.hidden=false;$('signal').setAttribute('aria-expanded','true');menu.firstChild.focus()
    });
    document.addEventListener('click',e=>{if(!menu.contains(e.target)&&e.target!==$('signal'))hideMenu()},true);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){hideMenu();$('signal').focus()}});
    menu.onfocusout=e=>{if(e.relatedTarget&&!menu.contains(e.relatedTarget)&&e.relatedTarget!==$('signal'))hideMenu()};
    document.addEventListener('odms-show-view',()=>{
        const gate=action('選擇環境',open),empty=el('p','此環境沒有核准的 View，請聯絡管理員。','notice neutral'),scope=el('span');
        gate.id='viewGate';empty.id='viewEmpty';scope.id='viewScope';
        options($('dbKeySource'),columnChoices(),'');liveStatus.hidden=true;
        $('stage').append(scope,gate,empty,liveStatus,read);syncConnection()
    });
    document.addEventListener('odms-hide-view',()=>{
        if(!holder.contains(read)){
            if(busy)cancel();
            $('dbKeys').value='';resetRead();holder.append(read)
        }
    });
    new MutationObserver(()=>{
        if(!holder.contains(read)){
            liveStatus.hidden=$('dbStatus').hidden;liveStatus.className=$('dbStatus').className;liveStatus.textContent=$('dbStatus').textContent
        }
    }).observe($('dbStatus'),{childList:true,attributes:true,subtree:true});
    nativeHost.addEventListener('message',event=>{if(event.data?.sessionState==='disconnected'){cancel();clearWork();status('連線工作階段已逾時或關閉；請重新連線。');}});

}
badge();buttons();
})();

