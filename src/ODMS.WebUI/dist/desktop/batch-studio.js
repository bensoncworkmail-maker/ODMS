'use strict';
// Presentation state is session-only. No bridge commands or execution capability.
window.batchStudio=(()=>{
 const btn=(text,fn,id='')=>{const b=el('button',text,'small');b.type='button';b.onclick=fn;if(id)b.id=id;return b};
 const group=(cls,...nodes)=>{const d=el('div',undefined,cls);d.append(...nodes);return d};
 const row=(...nodes)=>group('bsRow',...nodes);
 const badge=t=>el('span',t,'bsBadge'),gap=()=>el('span',undefined,'spacer');
 const field=(text,node)=>{const label=el('label',text);label.append(node);return label};
 const input=(id,placeholder)=>{const e=el('input');e.id=id;e.placeholder=placeholder;e.setAttribute('aria-label',placeholder);return e};
 const pick=(id,label,items)=>{const s=el('select');s.id=id;s.setAttribute('aria-label',label);for(const [v,t] of items)s.add(new Option(t,v));return s};
 const ack=(id,text)=>{const i=input(id,text);i.type='checkbox';const l=el('label',undefined,'check');l.append(i,text);return l};
 const details=(title,...nodes)=>{const d=el('details',undefined,'bsDetails');d.append(el('summary',title),...nodes);return d};
 const route=n=>document.dispatchEvent(new CustomEvent('odms-route',{detail:'s'+n}));
 const args=()=>S.params.filter(p=>p.mode!=='OUT'),outputs=()=>S.params.filter(p=>p.mode!=='IN');
 const ret=()=>S.params.find(isRet),name=p=>isRet(p)?'RETURN VALUE':p.name;
 const rows=()=>[...S.selected].sort((a,b)=>a-b).map(i=>S.rows[i]).filter(Boolean);
 const format=pick('batchFormat','SQL 格式',[['Standard','Standard'],['Compact','Compact'],['Expanded','Expanded']]);
 const output=pick('batchOutput','輸出方式',[['batch','PL/SQL · 逐列紀錄'],['select','SELECT · 查詢結果']]);
 const source=el('span',undefined,'hint'),map=el('div',undefined,'bsMap'),panel=el('section',undefined,'panel bsSide');
 panel.id='batchSummary';$('desktopDockContent').before(panel);
 const procedure=$('procedure'),policy=$('policy'),advanced=details('進階參數設定 · 型別、固定值、預設值及移除');
 const editor=procedure.querySelector('.mappingwrap');
 const editTools=$('addParam').closest('.between');
 advanced.append(editTools,editor,editor.nextElementSibling||el('span'));
 procedure.append(map,advanced);
 const sendDraft=btn('開啟編輯器',()=>{
    if(!S.generated||S.generated!==$('sql').value)return alert('先核對並產生有效 SQL。');
    document.dispatchEvent(new CustomEvent('odms-editor-draft',{detail:S.generated}))
 },'batchToEditor');
 const formatRow=row(sendDraft,el('strong','SQL 格式'),format,gap(),btn('結果分析',results,'batchResults'));
 $('output').querySelector('.panel-head').after(formatRow);
 const sql=$('sql'),query=input('findSql','搜尋 SQL'),counter=el('small'),pos=el('small');
 const numbers=el('pre',undefined,'sqlNums'),holder=group('sqlView',numbers);
 numbers.setAttribute('aria-hidden','true');
 sql.before(holder);holder.append(sql);sql.wrap='off';
 function syncLines(){
    sendDraft.disabled=!S.generated||S.generated!==sql.value;
    const state=panel.querySelector('.sqlValidity');
    if(state)state.textContent=sql.value?'SQL 已產生':'尚未產生有效 SQL';
    const total=sql.value?sql.value.split('\n').length:0;
    numbers.textContent=Array.from({length:Math.min(total,50000)},(_,i)=>i+1).join('\n');
    numbers.hidden=total>50000||sql.wrap!=='off';pos.textContent=total+' 行';counter.textContent='';
    numbers.scrollTop=sql.scrollTop
 }
 sql.onscroll=()=>numbers.scrollTop=sql.scrollTop;
 function findText(next){
    const s=sql.value.toLowerCase(),q=query.value.toLowerCase();
    if(!q||!s){counter.textContent='';return}
    let i=s.indexOf(q,next?sql.selectionEnd:0);
    if(i<0)i=s.indexOf(q);
    if(i<0){counter.textContent='沒有符合文字';return}
    const line=s.slice(0,i).split('\n').length;
    counter.textContent='第 '+line+' 行';sql.focus();sql.setSelectionRange(i,i+q.length);
    if(sql.wrap==='off')sql.scrollTop=(line-1)*parseFloat(getComputedStyle(sql).lineHeight)
 }
 query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();findText(false)}};
 const wrapLines=btn('換行',()=>{sql.wrap=sql.wrap==='off'?'soft':'off';wrapLines.setAttribute('aria-pressed',String(sql.wrap==='soft'));syncLines()});
 holder.before(row(query,btn('搜尋',()=>findText(false)),btn('下一筆',()=>findText(true)),counter,gap(),pos,wrapLines));
 new MutationObserver(syncLines).observe($('outputInfo'),{childList:true,subtree:true,characterData:true});
 document.addEventListener('odms-mapping-changed',()=>queueMicrotask(syncLines));
 $('approveGenerate').addEventListener('click',()=>queueMicrotask(syncLines));syncLines();
 const safe=ack('bsSafe','已確認此 Function 可在 SQL 呼叫、無副作用，且已核對實際簽名');
 const modeRow=row(el('strong','輸出方式'),output);
 const advancedPolicy=details('進階選項 · 日誌與重複輸入', $('keyCol').closest('.field'),$('allowDup').parentElement);
 const same=btn('使用相同環境',()=>{
    if(!origin)return;
    $('targetEnv').value=origin;$('targetEnv').dispatchEvent(new Event('change',{bubbles:true}))
 },'sameEnv');
 const originRow=row(source,same);
 policy.querySelector('.panel-head').after(originRow,modeRow,safe);
 policy.append(advancedPolicy);
 const keep=btn('保留全部回傳值',()=>{
    ret().log=true;renderMap();
    $('ruleParam').value='';$('ruleParam').onchange();$('noRuleAck').checked=false;
    $('failMode').value='collect';invalidate();$('noRuleAck').focus()
 },'keepValues');
 const compare=btn('指定成功碼',()=>{
    if($('ruleParam').options.length===2){$('ruleParam').selectedIndex=1;$('ruleParam').onchange()}
    $('noRuleAck').checked=false;invalidate();($('ruleParam').value?$('ruleValue'):$('ruleParam')).focus()
 });
 $('ruleParam').closest('.field').before(row(keep,compare));
 let stepNo=-1,cursor=0,advancedMode=false,previous=null,origin='',overload='',context=null;
 const checked=ack('mappingChecked','已核對來源及參數順序');
 let suggested=null;
 const single=()=>args().length===1&&S.headers.length===1&&args()[0].source==='column';
 function suggest(){
    const p=args()[0];
    suggested=p;p.column='0';p.columnName=S.headers[0];checked.firstChild.checked=false;
    renderMap();invalidate()
 }
 const findParam=input('findParam','搜尋參數'),filterParam=pick('filterParam','參數篩選',
    ['全部參數','未映射','映射錯誤','IN','IN OUT','OUT','RETURN'].map(v=>[v,v]));
 const empty=el('small','沒有符合條件的參數');
 function filterRows(){
    const q=findParam.value.trim().toUpperCase(),f=filterParam.value;
    let count=0;
    for(const line of map.querySelectorAll('[data-mode]')){
        line.hidden=!line.firstChild.textContent.toUpperCase().includes(q)||
          !['全部參數',line.dataset.mode,line.dataset.issue].includes(f);
        if(!line.hidden)count++
    }
    empty.hidden=count>0
 }
 findParam.oninput=filterParam.onchange=filterRows;
 function renderInputs(){
    document.dispatchEvent(new Event('odms-mapping-state'));
    if(!S.params.length&&!$('proc').value.trim()){
        map.replaceChildren();return
    }
    const f=!!ret(),complex=S.params.some(p=>p.mode==='IN OUT'||p.type==='SYS_REFCURSOR');
    const modes=group('bsModes');
    ['Function 查詢','Procedure 處理','進階批次'].forEach((t,i)=>{
        const b=btn(t,()=>{advancedMode=i===2;advanced.open=advancedMode;if(advancedMode)output.value='batch';invalidate()});
        b.disabled=i===0&&!f||i===1&&f;
        b.setAttribute('aria-pressed',String((advancedMode?2:f?0:1)===i));
        b.append(el('small',['取得各列結果','核對 OUT 參數','型別與交易設定'][i]));modes.append(b)
    });
    const title=row(badge(f?'FUNCTION':'PROCEDURE'),el('strong',$('proc').value||'請選擇程序','bsName'));
    if(overload)title.append(badge('Overload '+overload));
    title.classList.add('routineIdentity');
    map.replaceChildren(title,modes);
    if(!S.params.length){map.append(el('p','搜尋 DB 程序、貼上定義或在下方新增參數。','hint'));return}
    const ins=args(),chosen=rows()[cursor];
    const mapped=ins.filter(p=>p.source!=='column'||p.column!=='').length;
    const bar=row(findParam,filterParam,badge(mapped+' / '+ins.length+' 已配對'),btn('自動映射',()=>$('autoMap').click(),'bsAuto'));
    bar.classList.add('paramTools');map.append(bar);
    const matrix=el('div',undefined,'paramTable'),labels=row(...['參數名稱','模式 · 型別','來源欄位','資料預覽','狀態'].map(t=>el('b',t)));
    labels.className='paramHeader';matrix.tabIndex=0;
    matrix.append(labels);map.append(matrix,empty);
    if(single()&&ins[0].column==='')map.append(btn('建議配對 '+S.headers[0]+' → '+ins[0].name+' · 請核對含義',suggest,'bsSuggest'));
    for(const p of ins){
        const line=row(el('b',p.name||'未命名','bsName'),badge(p.mode+' · '+p.type));
        line.dataset.mode=p.mode;
        const value=raw(p,chosen);
        let issue=p.source==='column'&&p.column===''?'未映射':'';
        if(!issue&&chosen&&['column','constant'].includes(p.source)){
            try{convert(value,p)}catch{issue='映射錯誤'}
        }
        line.dataset.issue=issue;
        if(p.source==='column'){
            const s=pick('bsCol'+S.params.indexOf(p),p.name+' 來源',columnChoices());s.value=p.column;
            s.onchange=()=>{p.column=s.value;p.columnName=s.value===''?'':S.headers[+s.value];renderMap();invalidate()};
            line.append(s)
        }else line.append(btn(({constant:'固定值',default:'DEFAULT',null:'NULL'})[p.source]||'進階設定',()=>{advanced.open=true;advanced.scrollIntoView({block:'nearest'})}));
        const edit=btn(issue||'設定',()=>{
            advanced.open=true;
            const tr=$('mapBody').rows[S.params.indexOf(p)];
            tr?.scrollIntoView({block:'center'});tr?.querySelector('select')?.focus()
        });
        edit.title='進階設定 · '+p.name;
        line.append(el('small',value??'—','bsValue'),edit);matrix.append(line)
    }
    if(ins.length)map.append(checked);
    if(!ins.includes(suggested))suggested=null;

    for(const p of outputs()){
        const log=ack('bsLog'+S.params.indexOf(p),p.type==='SYS_REFCURSOR'?'游標預覽':'日誌');
        log.firstChild.checked=!!p.log;log.firstChild.onchange=()=>{p.log=log.firstChild.checked;renderMap();invalidate()};
        const mode=isRet(p)?'RETURN':p.mode;
        const line=row(el('b',name(p),'bsName'),badge(mode+' · '+p.type),el('span','輸出'),log,el('span','—'));
        line.dataset.mode=mode;matrix.append(line)
    }
    filterRows();
    if(complex)map.append(el('small','請核對 IN OUT 初始值及游標預覽限制。'))
 }
 function raw(p,r){
    if(p.source==='column')return p.column===''?null:r?.values[+p.column];
    return p.source==='constant'?p.constant:p.source.toUpperCase()
 }
 function policyView(){
    const query=output.value==='select';
    source.textContent=staleParams===S.params?'舊 Metadata 及映射已失效，請重新載入。':origin?'Metadata 來源 · '+origin+'（執行環境仍未驗證）':'預定環境需手動確認';
    same.hidden=!origin;modeRow.hidden=!ret()||advancedMode;safe.hidden=!query;
    for(const id of ['tx','failMode'])$(id).closest('.field').hidden=query;
    keep.hidden=!ret()||query;compare.hidden=query;
    $('noRuleAck').parentElement.lastChild.textContent=ret()?' 已確認只收集回傳值，僅以 Oracle 例外判斷呼叫失敗':' 已確認沒有業務回傳碼，或只依 Oracle 例外判定成功';
    $('ruleParam').closest('.field').hidden=query;
    $('noRuleAck').parentElement.hidden=!!$('ruleParam').value;
    $('ruleWrap').hidden=query||!$('ruleParam').value;
    if($('allowDup').checked)advancedPolicy.open=true
 }
 let staleParams=null;
 function validatePolicy(v,err,warn){
    if(staleParams===S.params)err('工作階段已變更，請重新取得程序 Metadata 或重新匯入參數後核對映射。');
    if(output.value!=='select'){
        if(ret()&&!v.rule&&!ret().log)warn('未勾選 RETURN 日誌，無法從輸出分析回傳值。');
        return
    }
    v.query=true;
    if(!ret()||advancedMode||S.params.some(p=>!isRet(p)&&(p.mode!=='IN'||p.source==='default')||!['VARCHAR2','CHAR','NUMBER','DATE','TIMESTAMP'].includes(p.type)))err('SELECT 僅支援 SQL 純量 IN 參數與單一 RETURN，請改用 PL/SQL');
    if(!$('bsSafe').checked)err('SELECT 需要確認實際簽名及無副作用');
    if($('tx').value!=='rollback'||$('targetEnv').value==='PROD'||v.rule)err('SELECT 請使用 DEV / UAT、測試預設及保留全部回傳值');
    warn('SELECT 遇到例外可能整體失敗，不會建立交易或批次日誌。請先核實 Function 無副作用。')
 }
 function querySQL(v,header){
    const inputs=args(),cols=inputs.map((p,i)=>'arg_'+(i+1));
    const style=format.value,indent=style==='Expanded'?',\n       ':', ';
    const body=v.records.map(r=>{
        const vals=r.values.map(x=>'CAST('+x.literal+' AS '+({CHAR:'VARCHAR2(4000)',VARCHAR2:'VARCHAR2(4000)',TIMESTAMP:'TIMESTAMP(9)'}[x.p.type]||x.p.type)+')');
        return '  SELECT '+[r.row,...vals].join(indent)+' FROM dual'
    }).join(style==='Compact'?' UNION ALL\n':'\n  UNION ALL\n');
    const params=inputs.map((p,i)=>p.name.trim().toUpperCase()+' => '+cols[i]);
    const sql=[header,'-- SELECT | '+v.records.length+' rows | '+$('targetEnv').value+' (NOT verified) | '+v.batchId,
        '-- Verify identity, overload and side effects. A single exception may abort the query.',
        'SET DEFINE OFF','SET SQLBLANKLINES ON','WITH input_data ('+['row_no',...cols].join(', ')+') AS (',body,')',
        'SELECT '+['row_no',...cols,v.proc+'('+params.join(indent)+') AS result'].join(indent),
        'FROM input_data ORDER BY row_no;','SET DEFINE ON',''].join('\n');
    if(sql.split('\n').some(line=>bytesLen(line)>2000))throw Error('SELECT 單行過長，請使用 Expanded 或縮小輸入');
    if(bytesLen(sql)>LIMIT.sql)throw Error('SQL 超過 12 MB，請縮小批次');
    return sql
 }
 function summary(){
    const records=rows();cursor=Math.max(0,Math.min(cursor,records.length-1));
    const current=records[cursor],caption=['資料摘要','映射預覽','策略摘要','審閱摘要'][stepNo];
    panel.replaceChildren(row(el('h2',caption),gap(),badge('已選 '+S.selected.size+' / '+S.rows.length+' 筆')));
    if(stepNo===0){
        panel.append(el('p',S.headers.length+' 欄 · '+(S.source||'請匯入資料'),'hint'));
        if(current)panel.append(el('div',S.headers.slice(0,5).map((h,i)=>h+'　'+current.values[i]).join('\n'),'bsValue'))
    }else if(stepNo===1){
        const back=btn('←',()=>{cursor--;refresh()}),next=btn('→',()=>{cursor++;refresh()});
        back.disabled=cursor===0;next.disabled=cursor+1>=records.length;
        panel.append(row('第 '+(current?cursor+1:0)+' / '+records.length+' 筆',gap(),back,next));
        panel.append(row(badge('參數 '+args().filter(p=>p.source!=='column'||p.column!=='').length+' / '+args().length),
            el('small',S.generated?'SQL 已產生':'尚未產生有效 SQL','sqlValidity')));
        const unmapped=args().filter(p=>p.source==='column'&&p.column==='').length;
        if(unmapped)panel.append(btn('只看未映射（'+unmapped+'）',()=>{
            findParam.value='';filterParam.value='未映射';filterRows();
            map.querySelector('[data-mode]:not([hidden]) select')?.focus()
        },'showUnmapped'));
        const parts=args().filter(p=>p.source!=='default').map(p=>{
            let value='？';
            try{if(p.source==='null')value='NULL';else if(raw(p,current)!=null)value=convert(raw(p,current),p).literal}catch{value='〈請檢查資料〉'}
            return '  '+p.name+' => '+value
        });
        panel.append(el('pre',($('proc').value||'尚未選擇程序')+'(\n'+parts.join(',\n')+'\n)','bsCode'),el('small','輸入配對示意 · 不執行 SQL'));
        for(const r of records.slice(cursor,cursor+4))panel.append(el('div','列 '+r.line+'　'+args().map(p=>raw(p,r)??'—').join(' · '),'bsValue'))
    }else{
        panel.append(el('strong',$('proc').value,'bsName'),el('p',[$('targetEnv').value||'環境待確認',output.value==='select'?'SELECT':$('tx').selectedOptions[0]?.textContent,$('ruleParam').value?'成功碼 '+$('ruleValue').value:$('noRuleAck').checked?'保留回傳值':'判定待確認'].join(' · ')));
        if(stepNo===3)panel.append(row(btn('修改執行策略',()=>route(2)),btn('結果分析',results)))
    }
 }
 function refresh(){
    if(previous!==S.params){
        findParam.value='';filterParam.selectedIndex=0;
        previous=S.params;checked.firstChild.checked=false;cursor=0;advancedMode=S.params.some(p=>p.mode==='IN OUT'||p.type==='SYS_REFCURSOR');
        output.value='batch';$('bsSafe').checked=false;advanced.open=advancedMode;
        if(context!==previous){origin=overload=''}
    }
    if(!ret()||$('targetEnv').value==='PROD')output.value='batch';
    if($('ruleParam').value)$('noRuleAck').checked=false;
    if(stepNo===1){
        const pos=map.querySelector('.paramTable')?.scrollTop||0;
        renderInputs();
        const table=map.querySelector('.paramTable');if(table)table.scrollTop=pos
    }
    policyView();if(stepNo>=0)summary()
 }
 function step(n){
    stepNo=n;cursor=0;
    if(n===3)policy.before(panel);else $('desktopDockContent').before(panel);
    refresh();
    if(n<3)$('dockTab-output').click();
    if(n===3)advancedPolicy.open=true
    $('dockTab-output').textContent=['資料摘要','映射預覽','策略摘要','SQL 預覽'][n]
 }
 function issue(text){
    const li=el('li',undefined,'err'),match=/^列 (\d+)/.exec(text);
    const jump=()=>{
        if(match){
            const index=S.rows.findIndex(r=>r.line===+match[1]);
            if(index>=0){
                route(0);$('onlySelected').checked=false;S.page=Math.floor(index/25);renderData();
                const p=S.params.find(p=>text.includes('· '+p.name+':'));
                const tr=$('preview').querySelectorAll('tbody tr')[index%25];
                const cell=tr?.cells[p?.column!==''&&p?.column!=null?+p.column+2:2];
                cell?.focus();cell?.scrollIntoView({block:'center'});return
            }
        }
        const p=S.params.find(x=>x.name&&text.includes(x.name));
        let id=/請核對並確認/.test(text)?'mappingChecked':/成功回傳值/.test(text)?'ruleValue':/成功碼|業務/.test(text)?'ruleParam':/環境/.test(text)?'targetEnv':/Case/.test(text)?'caseId':/SELECT/.test(text)?'batchOutput':/COMMIT/.test(text)?'commitAck':/選取|匯入|批次最多/.test(text)?'drop':'proc';
        route(id==='drop'?0:['proc','mappingChecked'].includes(id)?1:2);
        const target=p&&id==='proc'?$('bsCol'+S.params.indexOf(p))||$('proc'):$(id);
        target.scrollIntoView({block:'center'});target.focus()
    };
    li.append(btn(text,jump));return li
 }
 function check(n){
    const v=validate(n);
    if(v.errorCount){$('dockTab-validation').click();if(!$('validation').offsetWidth)showErrors(v.errors);return false}
    if(n<2)msg('本步檢查通過 · '+(n?'下一步請設定環境與回傳規則':'下一步請確認參數映射'),'ok');
    return true
 }
 const dialog=el('dialog',undefined,'bsDialog');document.body.append(dialog);
 const dismiss=()=>{dialog.close();dialog.replaceChildren()};
 function showErrors(errors){
    dialog.replaceChildren(row(el('h2','本步檢查'),gap(),btn('關閉',dismiss)));
    for(const t of errors){const entry=issue(t);entry.firstChild.addEventListener('click',dismiss,true);dialog.append(entry)}
    dialog.showModal()
 }

 function results(){
    dialog.classList.add('wfResults');
    let rolledBack=false,unverified=false;
    const expand=btn('最大化',()=>expand.textContent=dialog.classList.toggle('wfFull')?'還原':'最大化');
    const rawText=el('textarea'),view=el('div'),notice=el('div'),search=input('bsSearch','搜尋結果'),status=pick('bsStatus','結果篩選',['全部','正常','符合','NULL','業務失敗','例外','未處理','未知'].map(t=>[t,t]));
    const demoRule=pick('demoRule','範例成功碼',[['','保留全部回傳值'],['0','成功碼 0'],['1','成功碼 1']]);
    demoRule.value=$('ruleParam').value&&['0','1'].includes($('ruleValue').value)?$('ruleValue').value:'';
    const demoFailure=pick('demoFailure','範例錯誤處理',[['collect','逐列收集'],['stop','遇錯即停']]);
    const labels=['0','1','NULL'].map(s=>input('bsLabel'+s,s+' 的說明'));
    const cols=['來源列','輸入識別','結果','狀態','說明'];
    let records=[],example=false,linked=null,errors=new Map(),codes=[];
    const failed=r=>['例外','業務失敗'].includes(r[3]);
    const only=ack('wfFailed','僅失敗');
    const filter=pick('wfCode','錯誤類別',[['','全部錯誤類別'],...['ORA','PLS','SP2'].map(k=>[k,k])]);
    const resetLink=()=>{linked=null;rolledBack=unverified=false;errors.clear();codes=[];filter.value='';only.firstChild.checked=false};
    function correction(){
        const evidence=linked&&parseEvidence(rawText.value,linked);
        if(!rolledBack||linked!==S.lastRun||!evidence?.valid||evidence.end!=='FAILED_ROLLED_BACK'||!S.generated)return alert('無法核對目前批次。');
        const ids=new Set(filtered().filter(failed).map(r=>r[0]));
        const selected=S.rows.flatMap((r,i)=>ids.has(r.line)?[i]:[]);
        if([...ids].some(id=>evidence.seen.get(id)!=='FAILED')||!ids.size||ids.size!==selected.length||!confirm('批次 '+linked.id+' · 僅選取 '+ids.size+' 筆失敗列，保留原資料並清除目前 SQL 與核對狀態。請先保存日誌，核對實際交易後再重新驗證。'))return;
        dismiss();S.selected=new Set(selected);S.page=0;$('onlySelected').checked=true;renderData();invalidate();route(0)
    }
    function journal(){
        if(linked!==S.lastRun||!linked)return;
        if($('logText').value&&$('logText').value!==rawText.value&&!confirm('取代核對視窗中的日誌？'))return;
        dismiss();$('logOpen').click();$('logText').value=rawText.value;$('logRun').click()
    }
    rawText.placeholder='貼上目前批次的完整 DBMS_OUTPUT，或含 ROW_NO、RESULT 標題的 SELECT 結果（TSV / CSV）';
    rawText.rows=4;rawText.setAttribute('aria-label','結果文字');
    const filtered=()=>records.filter(a=>(!only.firstChild.checked||failed(a))&&(!filter.value||errors.get(a[0])?.toUpperCase().includes(filter.value+'-'))&&(status.value==='全部'||status.value===a[3])&&(a.join(' ')+' '+(errors.get(a[0])||'')).toLowerCase().includes(search.value.toLowerCase())).map(a=>{
        const label=labels[['0','1','NULL'].indexOf(a[2])]?.value;
        return [...a,label||'']
    });
    const render=()=>{
        view.replaceChildren();const visible=filtered();
        view.append(el('p',(example?'合成範例 · ':'手動匯入 · ')+visible.length+' / '+records.length+' 筆 · 僅供分析，不能證明已提交','hint'));
        const summary=row(),byStatus=(label,cls,count)=>{
            const item=badge(label+' '+count);item.classList.add(cls);summary.append(item)
        };
        if(!records.length)byStatus(unverified?'? 未知交易':'尚無結果',unverified?'wfUnknown':'wfNeutral',0);
        else{
            byStatus('✓ 正常','wfPass',records.filter(r=>['正常','符合'].includes(r[3])).length);
            byStatus('× 失敗','wfFail',records.filter(failed).length);
            byStatus('– 未處理','wfSkip',records.filter(r=>r[3]==='未處理').length);
            byStatus('? 未知','wfUnknown',records.filter(r=>r[3]==='未知').length);
            if(records.some(r=>r[3]==='NULL'))byStatus('NULL','wfNeutral',records.filter(r=>r[3]==='NULL').length)
        }
        if(linked){
            const draft=btn('建立修正草稿',correction,'wfFix');draft.disabled=!rolledBack||!visible.some(failed)||linked!==S.lastRun||!S.generated;
            summary.append(el('small','Batch ID · '+linked.id),btn('核對與日誌',journal),draft)
        }
        view.prepend(summary);
        if(codes.length)view.append(details('錯誤代碼 · '+codes.length,...[...new Set(codes)].slice(0,100).map(c=>btn(c+' × '+codes.filter(x=>x===c).length,()=>{search.value=search.value===c?'':c;render()}))));
        const table=el('table'),head=table.createTHead().insertRow(),body=table.createTBody();
        for(const c of cols)head.append(el('th',c));
        const panel=group('wfCard wfDetail');
        function inspect(rec,tr){
            body.querySelector('.wfCurrent')?.classList.remove('wfCurrent');tr.classList.add('wfCurrent');
            panel.replaceChildren(el('h3','第 '+rec[0]+' 列 · '+rec[3]),el('small','來源識別 '+rec[1]));
            const message=errors.get(rec[0]);
            if(message){
                const help=/ORA-00001/i.test(message)?'核對唯一鍵與重複資料。':/PLS-/i.test(message)?'核對簽章、參數及多載版本。':/SP2-/i.test(message)?'核對腳本路徑及檔案權限。':'請核對原始輸出。';
                panel.append(el('pre',message),el('small',help),btn('複製錯誤詳情',()=>{
                    if(confirm('確認有權複製批次及錯誤資訊？'))copyText((linked?.id||'未核實')+' · '+message)
                }))
            }
            if(!linked||linked!==S.lastRun)return;
            const index=S.rows.findIndex(r=>r.line===rec[0]);
            if(index<0)return;
            panel.append(details('來源資料',el('pre',JSON.stringify(S.rows[index]))),btn('定位來源列',()=>{
                if(linked!==S.lastRun||S.rows[index]?.line!==rec[0]||!confirm('關閉分析並前往來源列？請先保存日誌。'))return;
                dismiss();route(0);$('onlySelected').checked=false;S.page=Math.floor(index/25);renderData();
                const target=$('preview').querySelectorAll('tbody tr')[index%25];
                if(target){target.scrollIntoView({block:'center'});target.querySelector('input')?.focus()}
            }))
        }
        for(const rec of visible){
            const tr=body.insertRow();for(const v of rec)tr.insertCell().textContent=v;
            tr.cells[3].className=failed(rec)?'wfFail':rec[3]==='未處理'?'wfSkip':rec[3]==='未知'?'wfUnknown':rec[3]==='NULL'?'wfNeutral':'wfPass';
            tr.cells[0].replaceChildren(btn(String(rec[0]),()=>inspect(rec,tr)));
            tr.onclick=()=>inspect(rec,tr)
        }
        const list=group('tablewrap bsScroll',table);
        if(visible.length){
            const index=Math.max(0,visible.findIndex(failed));inspect(visible[index],body.rows[index]);
            view.append(group('wfResultPair',list,panel))
        }else view.append(list)
    };
    function analyze(){
        records=[];example=false;resetLink();notice.replaceChildren();
        try{
            const text=rawText.value;
            if(text.length>5*1024*1024||!text.trim())throw Error('請貼上不超過 5 MB 的結果');
            codes=(text.match(/\b(?:ORA|PLS|SP2)-\d{4,5}\b/gi)||[]).slice(0,5000).map(c=>c.toUpperCase());
            if(/^\s*ODMS\|/m.test(text)){
                unverified=true;const parsed=parseEvidence(text,S.lastRun);
                if(!parsed.valid)throw Error('批次識別、列或交易標記不完整，請至核對與日誌檢查');
                rolledBack=parsed.end==='FAILED_ROLLED_BACK';unverified=false;linked=S.lastRun;const values=new Map(),business=new Set(),keys=new Map();
                for(const line of text.split(/\r?\n/)){
                    const verdict=/^ROW=(\d+)(?: KEY=(.*?))? (?:CALL_OK|FAILED: (.*))$/.exec(line);
                    if(verdict){
                        if(verdict[3]&&parsed.seen.get(+verdict[1])==='FAILED')errors.set(+verdict[1],line.slice(0,4000));
                        if(verdict[2])keys.set(+verdict[1],verdict[2]);
                        if(verdict[3]?.startsWith('ORA-20001: Unexpected business result: '))business.add(+verdict[1])
                    }
                    const match=/^ROW=(\d+) ODMS_FUNCTION_RETURN=(.*)$/.exec(line);
                    if(match)values.set(+match[1],match[2]==='<NULL>'?'NULL':match[2])
                }
                records=S.lastRun.rows.map(n=>{
                    const state=parsed.seen.get(n),v=values.get(n);
                    return [n,keys.get(n)||'—',v??'—',!state?'未處理':state==='FAILED'?(business.has(n)?'業務失敗':'例外'):v==='NULL'?'NULL':'正常']
                });
                notice.textContent=parsed.end+' · 日誌值可能截斷，分類僅依日誌文字推測，請核對原始輸出。'
            }else if(/^ROW=\d+ FAILED:/m.test(text)){
                unverified=true;
                for(const line of text.split(/\r?\n/)){
                    const match=/^ROW=(\d+) FAILED:/.exec(line);
                    if(!match)continue;
                    const id=Number(match[1]);
                    if(!Number.isSafeInteger(id)||id<=0||errors.has(id)||errors.size>=LIMIT.batch)throw Error('列號錯誤、重複或超過上限');
                    errors.set(id,line.slice(0,4000))
                }
                records=[...errors.keys()].map(id=>[id,'—','—','例外']);
                notice.textContent='未知交易 · 片段僅供診斷，無法核對批次或建立草稿。'
            }else{
                const matrix=clipboardMatrix(text,'auto'),headers=matrix.shift().map(x=>x.trim().toUpperCase());
                const line=headers.indexOf('ROW_NO'),result=headers.indexOf('RESULT'),id=headers.indexOf('ARG_1');
                if(line<0||result<0||!matrix.length||matrix.length>LIMIT.batch)throw Error('需有 ROW_NO、RESULT 欄位，最多 1,000 筆');
                const seen=new Set();
                records=matrix.map(a=>{
                    if(a.length!==headers.length)throw Error('結果欄數與標題不符');
                    const n=Number(a[line]);if(!Number.isSafeInteger(n)||n<1||seen.has(n))throw Error('來源列須為唯一正整數');seen.add(n);
                    const v=a[result];return [n,a[id]??'—',v||'NULL',!v||v==='NULL'?'NULL':'正常']
                });notice.textContent='外部表格，未核實來源。空白及 NULL 作空值顯示。'
            }
        }catch(e){records=[];notice.textContent=e.message}
        render()
    }
    const exportRows=csv=>{
        const a=filtered();if(!a.length||!confirm('確認已審閱 '+a.length+' 筆，且有權輸出識別及回傳值？'))return;
        const text=[cols,...a].map(r=>r.map(x=>{
            let v=String(x).replace(/[\x00-\x1f]/g,' ');if(/^\s*[=+@-]/.test(v))v="'"+v;
            return csv?'"'+v.replaceAll('"','""')+'"':v
        }).join(csv?',':'\t')).join('\r\n');
        if(csv)downloadText(example?'ODMS-demo.csv':'ODMS-results.csv','\ufeff'+text,'text/csv');else copyText(text)
    };
    const demo=()=>{
        resetLink();example=true;
        let stopped=false;
        records=Array.from({length:53},(_,i)=>{
            const value=stopped||i%11===5?'—':i%8===3?'NULL':String(i%2);
            const state=stopped?'未處理':value==='—'?'例外':demoRule.value?(demoRule.value===value?'符合':'業務失敗'):value==='NULL'?'NULL':'正常';
            if(demoFailure.value==='stop'&&['例外','業務失敗'].includes(state))stopped=true;
            return [i+2,'DEMO'+String(i+1).padStart(4,'0'),value,state]
        });
        notice.textContent='合成示例 · 未呼叫任何 Function，範例策略不會改動批次。';render()
    };
    demoRule.onchange=demoFailure.onchange=()=>{if(example)demo()};
    for(const x of [search,status,filter,only.firstChild,...labels])x.oninput=render;
    rawText.oninput=()=>{resetLink();records=[];example=false;notice.replaceChildren();render()};
    const log=details('原始日誌',rawText,row(btn('分析結果',analyze,'bsAnalyze')));
    log.open=true;
    const examples=details('模擬資料與回傳值',row(btn('載入 53 筆模擬結果',demo,'bsDemo'),demoRule,demoFailure),
        details('自訂回傳值說明',row(...labels)));
    log.classList.add('log16');examples.classList.add('demo16');
    const reset=btn('重設篩選',()=>{
        status.selectedIndex=filter.selectedIndex=0;only.firstChild.checked=false;search.value='';render()
    });
    dialog.replaceChildren(row(el('h2','結果分析'),badge('離線分析'),gap(),expand,btn('關閉',dismiss)),
        row(btn('原始日誌',()=>{log.open=!log.open;examples.open=false}),
            btn('模擬工具',()=>{examples.open=!examples.open;log.open=false})),
        log,examples,notice,row(search,status,only,filter,gap(),reset,btn('複製表格',()=>exportRows(false)),
            btn('匯出 CSV',()=>exportRows(true),'bsExport')),view);
    render();dialog.showModal()
 }
 dialog.onclose=()=>{if(dialog.open)return;dialog.classList.remove('wfFull','wfResults');dialog.replaceChildren()};
 output.onchange=()=>{
    if(output.value==='select'&&($('tx').value!=='rollback'||$('ruleParam').value)){
        output.value='batch';alert('請先選擇測試回滾並取消業務成功碼，才能切換 SELECT。');return
    }
    $('bsSafe').checked=false;invalidate()
 };
 $('bsSafe').onchange=()=>invalidate();
 format.onchange=()=>{const confirmed=$('bsSafe').checked;invalidate();$('bsSafe').checked=confirmed};
 $('proc').addEventListener('input',()=>{origin=overload='';output.value='batch';$('bsSafe').checked=false;refresh()});
 $('targetEnv').addEventListener('change',()=>{$('bsSafe').checked=false;refresh()});
 let lastRows=S.rows;
 document.addEventListener('odms-mapping-changed',()=>{
    if(!document.activeElement?.closest('#policy')&&document.activeElement!==format)$('bsSafe').checked=false;
    if(document.activeElement?.closest('#procedure,#data')||lastRows!==S.rows)checked.firstChild.checked=false;
    lastRows=S.rows;
    refresh()
 });
 checked.firstChild.onchange=()=>{if(!checked.firstChild.checked)invalidate();else summary()};
 function validateMapping(err){
    if(single()&&args()[0]===suggested&&suggested.column!==''&&!checked.firstChild.checked)err('請核對並確認建議映射')
 }
 return {step,issue,check,validateMapping,validatePolicy,querySQL,results,
    metadata(env,id){staleParams=null;origin=env;context=S.params;overload=id||''},
    clearSession(){if(origin&&context===S.params)staleParams=context;origin=overload='';$('bsSafe').checked=false;dismiss();refresh()}
 }
})();
