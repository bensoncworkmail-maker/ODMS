from browser_test_support import launch_chromium, temp_path
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json
p=Path(__file__).resolve().parents[1]/'Oracle_Execution_Journal_Viewer_v2.2.1.html'
def file(id,kind,obj):return {'name':id+'.'+kind+'.json','mimeType':'application/json','buffer':json.dumps(dict(batchId=id,**obj)).encode()}
a='A'*32;b='B'*32;c='C'*32;d='D'*32
start={'profile':'DEV_EXEC','routine':'ODMS_TEST.P_TEST','caseId':'<img src=x onerror=alert(1)>','startedUtc':'2026-01-01T12:00:00Z','rowCount':1,'mode':'ROLLBACK_ONLY'}
end={'mode':'ROLLBACK_ONLY','status':'ROLLBACK_ACKNOWLEDGED','attempted':1,'failed':False}
commit_start=dict(start,mode='COMMIT_ON_SUCCESS',journalVersion=2,reviewerId='REVIEWER_A',reviewerKeyFingerprint='A'*64,rehearsalId=a)
commit_end=dict(end,mode='COMMIT_ON_SUCCESS',status='COMMIT_ACKNOWLEDGED',journalVersion=2)
intent={'journalVersion':2,'reviewerId':'REVIEWER_A','reviewerKeyFingerprint':'A'*64,'rehearsalId':a}
with sync_playwright() as pw:
 browser=launch_chromium(pw);page=browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True);errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.set_content(p.read_text());
 page.locator('#files').set_input_files([file(a,'start',start),file(a,'end',end),file(b,'start',start),file(c,'start',commit_start),file(c,'end',commit_end),file(c,'commit-intent',intent),file(d,'end',dict(end,status='UNKNOWN'))]);expect(page.locator('#total')).to_have_text('4');expect(page.locator('#issues')).to_have_text('2');expect(page.locator('#commits')).to_have_text('1');expect(page.locator('#rollbacks')).to_have_text('1');print('PASS journal grouping and missing/unknown evidence')
 assert page.locator('#rows img').count()==0;print('PASS text-only rendering')
 page.select_option('#filter','issue');expect(page.locator('#rows tr')).to_have_count(2);page.fill('#search',b);expect(page.locator('#rows tr')).to_have_count(1);print('PASS filter and search')
 with page.expect_download() as download: page.click('#export')
 data=json.loads(Path(download.value.path()).read_text());assert data['source']=='UNVERIFIED_LOCAL_FILES' and len(data['records'])==4;print('PASS evidence summary export')
 page.locator('#files').set_input_files([file(c,'start',commit_start),file(c,'end',commit_end),file(c,'commit-intent',dict(intent,reviewerId='OTHER'))]);expect(page.locator('#issues')).to_have_text('1');print('PASS reviewer mismatch flagged')
 page.fill('#search','');page.select_option('#filter','');page.locator('#files').set_input_files([file(c,'start',dict(commit_start,journalVersion=3,operatorId='OPERATOR_A')),file(c,'end',dict(commit_end,journalVersion=3,operatorId='OPERATOR_A',auditStartAcknowledged=True,auditIntentAcknowledged=True,auditEndAcknowledged=False)),file(c,'commit-intent',dict(intent,journalVersion=3,operatorId='OPERATOR_A'))]);expect(page.locator('#issues')).to_have_text('1');expect(page.locator('#rows')).to_contain_text('中央稽核接收確認缺失');print('PASS enterprise missing audit acknowledgement');
 page.locator('#files').set_input_files([file(c,'start',dict(commit_start,journalVersion=3,operatorId='OPERATOR_A')),file(c,'end',dict(commit_end,journalVersion=3,operatorId='OPERATOR_B',auditStartAcknowledged=True,auditIntentAcknowledged=True,auditEndAcknowledged=True)),file(c,'commit-intent',dict(intent,journalVersion=3,operatorId='OPERATOR_A'))]);expect(page.locator('#issues')).to_have_text('1');expect(page.locator('#rows')).to_contain_text('企業操作者');print('PASS enterprise actor mismatch');
 page.click('#clear');expect(page.locator('#total')).to_have_text('0');expect(page.locator('#export')).to_be_disabled();page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errs,errs;print('PASS clear and narrow layout');browser.close()
