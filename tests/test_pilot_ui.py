"""UI-only mock; no Oracle, HTTP security or C# verification."""
from browser_test_support import fixture_csp
from browser_test_support import launch_chromium, temp_path
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
from datetime import datetime, timezone, timedelta
html=(Path(__file__).resolve().parents[1]/'Connector/wwwroot/index.html').read_text().replace("connect-src 'none'","connect-src 'self'")
identity={'dbUniqueName':'DEV_TEST','container':'DEV_PDB','service':'dev','sessionUser':'ODMS_EXEC_TEST','protocol':'tcp','encryption':'AES256','integrity':'SHA256'}
args=[{'name':'P_STAFF_ID','mode':'IN','type':'VARCHAR2','nullable':False,'exposeOutput':False},{'name':'P_RESULT','mode':'OUT','type':'NUMBER','nullable':False,'exposeOutput':True}]
routine={'id':'TEST','fullName':'ODMS_TEST.P_PROBE','resultParameter':'P_RESULT','successCode':0,'reviewTicket':'DEV-TEST','arguments':args}
profile={'id':'DEV_EXEC','label':'DEV mock','environment':'DEV','owners':['ODMS_TEST'],'transport':'TCP_NNE','metadataScope':'ExplicitAllowlist','views':[],'pilotRoutines':[routine]}
responses={'profiles':[profile],'test':{'identity':identity,'environment':'DEV','mode':'READ_ONLY','owners':['ODMS_TEST'],'ownersTruncated':False}}
mockjs="""window.mockResponses=RESP;window.mockRequests=[];window.mockUnknown=false;window.fetch=async(path,opts)=>{let key=path.replace('/api/',''),body=JSON.parse(opts.body);mockRequests.push([key,body]);let d=structuredClone(mockResponses[key]);if(key==='pilot/prepare')d={identity:mockResponses.test.identity,planId:'A'.repeat(32),expiresUtc:new Date(Date.now()+120000).toISOString(),routine:'ODMS_TEST.P_PROBE',caseId:body.caseId,mode:'ROLLBACK_ONLY',resultParameter:'P_RESULT',successCode:0,rows:body.rows};if(key==='pilot/run')d={identity:mockResponses.test.identity,batchId:body.planId,mode:'ROLLBACK_ONLY',status:mockUnknown?'UNKNOWN':'ROLLBACK_ACKNOWLEDGED',error:null,notAttempted:0,rows:[{sourceRow:2,status:'CALL_OK',error:null,outputs:{P_RESULT:'0',MESSAGE:'<img src=x onerror=alert(1)>'}}]};return {ok:true,json:async()=>d};};""".replace('RESP',json.dumps(responses))
html=html.replace("if(ODMS_EDITION==='legacy'&&location.origin===origin){const m=/^#odms=([A-F0-9]{64})$/.exec(location.hash);if(m){token=m[1];history.replaceState(null,'',location.pathname);}}", "token='"+'A'*64+"';").replace('<script>','<script>'+mockjs+'</script><script>',1)
with sync_playwright() as pw:
 b=launch_chromium(pw);page=b.new_page(viewport={'width':1440,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(fixture_csp(html))
 page.click('#sampleBtn');page.evaluate("$('proc').value='ODMS_TEST.P_PROBE';S.params=[{name:'P_STAFF_ID',mode:'IN',type:'VARCHAR2',source:'column',column:'0',constant:'',id:uid()},{name:'P_RESULT',mode:'OUT',type:'NUMBER',source:'null',column:'',constant:'',id:uid()}];$('targetEnv').value='DEV';$('tx').value='rollback';$('caseId').value='DEV-TEST';S.selected=new Set([0]);")
 page.click('#dbOpen');page.select_option('#dbProfile','DEV_EXEC');page.click('#dbTest');expect(page.locator('#pilotCard')).to_be_visible();expect(page.locator('#pilotRun')).to_be_disabled();print('PASS pilot opt-in card, no automatic execute')
 page.click('#pilotPrepare');expect(page.locator('#pilotConfirmBox')).to_be_visible();expect(page.locator('#pilotPreview')).to_contain_text('P_STAFF_ID');expect(page.locator('#pilotRun')).to_be_disabled();assert page.evaluate('mockRequests.at(-1)[0]')=='pilot/prepare';assert page.evaluate("Object.keys(mockRequests.at(-1)[1].rows[0].values).join(',')")=='P_STAFF_ID';print('PASS mapped input, server preview before execution')
 page.fill('#pilotConfirm','RUN DEV ROLLBACK');expect(page.locator('#pilotRun')).to_be_disabled();page.check('#pilotAck');expect(page.locator('#pilotRun')).to_be_enabled();page.click('#pilotRun');expect(page.locator('#pilotResults')).to_contain_text('ROLLBACK_ACKNOWLEDGED');assert page.evaluate('mockRequests.at(-1)[1].confirmation')=='RUN DEV ROLLBACK';assert page.locator('#pilotResults img').count()==0;expect(page.locator('#pilotRun')).to_be_disabled();print('PASS explicit confirmation, single use, escaped output')
 page.click('#pilotPrepare');expect(page.locator('#pilotConfirmBox')).to_be_visible();page.fill('#pilotCase','DEV-CHANGED');expect(page.locator('#pilotConfirmBox')).to_be_hidden();print('PASS change invalidates preview')
 page.evaluate('mockUnknown=true');page.click('#pilotPrepare');page.fill('#pilotConfirm','RUN DEV ROLLBACK');page.check('#pilotAck');page.click('#pilotRun');expect(page.locator('#pilotStatus')).to_contain_text('交易結果不確定');print('PASS unknown result warning')
 assert not errors,errors;b.close()
