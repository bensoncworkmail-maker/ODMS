from browser_test_support import launch_chromium, temp_path
from playwright.sync_api import sync_playwright
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'ODMS_Offline.html'
with sync_playwright() as w:
 b=launch_chromium(w); page=b.new_page(viewport={'width':1440,'height':900}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.set_content(p.read_text()); print('loaded',errors)
 def ev(js): return page.evaluate(js)
 def ck(name, js):
  assert ev(js),name; print('PASS',name)
 page.click('#aboutOpen')
 ck('offline content ID', r"/內容 ID [a-f0-9]{12}/.test(document.getElementById('versionSummary').textContent)")
 page.click('#historyToggle')
 page.fill('#releaseQuery','nu1903')
 assert page.locator('#releaseHistory details:visible').count()==1
 page.fill('#releaseQuery','absent012345')
 assert page.locator('#releaseHistory details:visible').count()==0
 page.fill('#releaseQuery','rc.6')
 page.locator('#releaseHistory details:visible summary').first.click()
 assert not page.locator('#releaseHistory details:visible').first.evaluate('el=>el.open')
 page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined})")
 page.click('#versionCopy')
 assert page.input_value('#versionFallback')==page.text_content('#versionSummary')
 page.evaluate("delete navigator.clipboard")
 page.click('#aboutClose')
 page.click('#sampleBtn'); ck('existing sample' ,"validate().errorCount===0");page.click('#genBtn');page.check('#reviewMapping');page.check('#reviewTransaction');page.click('#approveGenerate');ck('generate rollback',"S.generated.includes('ROLLBACK TO obps_batch_start')&&S.lastRun.rows.length===3");
 ck('function parser',"(()=>{const r=parseDeclaration('FUNCTION HR.PKG.F(P_ID IN NUMBER) RETURN SYS_REFCURSOR;');return r.name==='HR.PKG.F'&&r.list.length===2&&r.list[1].returnValue&&r.list[1].type==='SYS_REFCURSOR'})()")
 ck('zero arg function',"parseDeclaration('FUNCTION F RETURN NUMBER;').list.length===1")
 ck('anchor parser',"(()=>{const p=parseDeclaration('PROCEDURE P(P_ID F_STAFF.STAFF_ID%TYPE);').list[0];return p.anchor==='F_STAFF.STAFF_ID%TYPE'&&p.type==='UNRESOLVED'})()")
 ck('metadata return',"parseArgumentsCSV('ARGUMENT_NAME,IN_OUT,DATA_TYPE,POSITION\\n,OUT,NUMBER,0\\nP_ID,IN,NUMBER,1').list[0].returnValue")
 ck('valid evidence',"(()=>{const r=S.lastRun,x='ODMS|'+r.id+'|';return parseEvidence([x+'BEGIN',...r.rows.map(n=>x+'ROW|'+n+'|CALL_OK'),x+'END|TEST_ROLLED_BACK'].join('\\n'),r).valid})()")
 ck('incomplete evidence blocked',"(()=>{const r=S.lastRun,x='ODMS|'+r.id+'|';return !parseEvidence(x+'BEGIN\\n'+x+'END|TEST_ROLLED_BACK',r).valid})()")
 ck('wrong batch rejected',"(()=>{const r=S.lastRun,x='ODMS|'+r.id+'|';return !parseEvidence([x+'BEGIN',...r.rows.map(n=>x+'ROW|'+n+'|CALL_OK'),x+'END|TEST_ROLLED_BACK','ODMS|'+'0'.repeat(32)+'|BEGIN'].join('\\n'),r).valid})()")
 page.click('#checkOpen');page.fill('#checkTable','HR.F_LEAVE');page.fill('#checkKey','LEAVE_ID');page.select_option('#checkSource','1');page.select_option('#checkType','NUMBER');page.fill('#checkCols','STATUS,STAFF_ID');page.check('#checkAck');page.click('#checkBuild');print(ev("[$('checkSql').value,$('checkStatus').textContent]"));ck('structured pre/post check',"$('checkSql').value.includes('SELECT LEAVE_ID, STATUS, STAFF_ID')&&$('checkSql').value.includes('1.0001E4')");page.fill('#checkCols','STATUS; DELETE FROM F_LEAVE');page.check('#checkAck');page.click('#checkBuild');ck('injection blocked',"$('checkSql').value===''&&$('checkDownload').disabled");page.click('#checkClose');
 page.click('#compareOpen');page.fill('#beforeText','ID,STATUS\n0001,A\n0002,A');page.fill('#afterText','STATUS,ID\nC,0001\nA,0003');page.fill('#compareKey','ID');page.click('#compareRun');ck('snapshot diff',"$('compareStatus').textContent.includes('新增 1 · 移除 1 · 變更 1 · 相同 0')");page.fill('#afterText','ID,STATUS\n0001,A\n0001,C');page.click('#compareRun');ck('duplicate key blocked',"$('compareStatus').className.includes('error')");page.click('#compareClose')
 ev("$('metaPaste').value='FUNCTION HR.PKG.F(P_STAFF_ID IN F_STAFF.STAFF_ID%TYPE) RETURN NUMBER;';$('metaMode').value='declaration';applyMeta();")
 # applyMeta calls dialog.close even if not open, harmless
 ev("$('targetEnv').value='DEV';$('ruleParam').value=S.params.find(isRet).id;$('ruleValue').value='0';")
 ck('unresolved anchor blocks',"validate().errors.some(x=>x.includes('%TYPE'))")
 ev("S.params[0].type='VARCHAR2';renderMap();invalidate();$('ruleParam').value=S.params.find(isRet).id;$('ruleValue').value='0';")
 ck('function generation',"(()=>{const v=validate();v.batchId='0'.repeat(32);const sql=generateSQL(v);return !v.errorCount&&sql.includes('v_2 := HR.PKG.F(')&&!sql.includes('ODMS_FUNCTION_RETURN =>')})()")
 ck('template return metadata',"(()=>{const t=templateData();const x=cleanLibraryTemplate(t);return x.params[0].anchor==='F_STAFF.STAFF_ID%TYPE'&&x.params[1].returnValue})()")
 ck('template legacy',"validExtra({name:'P_ID',mode:'IN',type:'NUMBER'})")
 ck('new template version',"templateData().version===2")
 ck('legacy template import',"(()=>{const t=templateData();t.version=1;t.params=t.params.filter(p=>!p.returnValue).map(({anchor,returnValue,...p})=>p);return cleanLibraryTemplate(t).version===2})()")
 page.select_option('#targetEnv','PROD');ck('prod manual only',"$('tx').value==='manual'&&$('tx').querySelector('option[value=commit]').disabled");ck('prod missing case blocks',"validate().errors.some(x=>x.includes('Case / Ticket'))");page.fill('#caseId','CASE-123');ck('prod validation with case',"validate().errorCount===0");
 page.click('#genBtn');page.check('#reviewMapping');page.check('#reviewTransaction');ck('prod explicit approval required',"$('approveGenerate').disabled");page.check('#prodReview');page.fill('#prodType','PROD');page.click('#approveGenerate');ck('prod generated no commit',"S.generated.includes('END|PENDING_COMMIT')&&!S.generated.split('\\n').some(x=>x.trim()==='COMMIT;')");
 ck('no script errors',"true"); assert not errors,errors
 page.screenshot(path=temp_path('studio_v13_desktop.png'),full_page=True);page.set_viewport_size({'width':390,'height':844});page.screenshot(path=temp_path('studio_v13_mobile.png'),full_page=True); print('mobile widths',ev('({scroll:document.documentElement.scrollWidth,view:innerWidth})'));b.close()
