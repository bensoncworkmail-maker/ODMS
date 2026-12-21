from browser_test_support import launch_chromium, temp_path
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from openpyxl import Workbook
import json
p=Path(__file__).resolve().parents[1]/'ODMS_Offline.html'
w=Workbook();w.active.append(['STAFF_ID','LEAVE_ID','LEAVE_DATE']);w.active.append(['000111',10001,'2026-12-01']);w.active.append(['000112',10002,'2026-12-02']);w.save(temp_path('studio_regression.xlsx'))
with sync_playwright() as pw:
 b=launch_chromium(pw);page=b.new_page(accept_downloads=True);page.on('dialog',lambda d:d.accept());errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.set_content(p.read_text());page.click('#sampleBtn');page.locator('#file').set_input_files(temp_path('studio_regression.xlsx'));expect(page.locator('#rowCount')).to_have_text('2');assert '000111' in page.locator('#preview').inner_text();page.click('#genBtn');expect(page.locator('#reviewTable')).to_contain_text('000111');page.check('#reviewMapping');page.check('#reviewTransaction');page.click('#approveGenerate');assert '000111' in page.input_value('#sql');print('PASS Excel import and existing mapping')
 page.locator('#pasteDetails').evaluate('(e)=>e.open=true');page.fill('#paste','STAFF_ID,LEAVE_ID,LEAVE_DATE\n000101,1,2026-12-01\n000101,1,2026-12-01');page.click('#pasteBtn');assert page.locator('#downloadTop').is_disabled();page.click('#genBtn');assert '映射輸入相同' in page.locator('#issues').inner_text();print('PASS CSV paste, duplicate blocking, stale SQL reset')
 page.click('#sampleBtn');page.select_option('#targetEnv','PROD');page.fill('#caseId','HR-002');page.select_option('#ruleParam','');page.check('#noRuleAck');page.click('#genBtn');assert '正式環境必須設定明確業務成功回傳碼' in page.locator('#issues').inner_text();page.fill('#caseId','HR-002\n--');# browser single-line strips newline, remaining content is still safe; test invalid punctuation
 page.fill('#caseId','HR-002;COMMIT');page.click('#genBtn');assert 'Case / Ticket 僅允許' in page.locator('#issues').inner_text();print('PASS production required success code and case validation')
 page.click('#sampleBtn');page.click('#libraryBtn');page.fill('#libName','Sample');page.click('#libSave');
 with page.expect_download() as di:page.click('#libExport')
 content=Path(di.value.path()).read_bytes();page.click('#closeLibrary');page.reload();page.set_content(p.read_text());page.click('#libraryBtn');page.locator('#libFile').set_input_files({'name':'library.json','mimeType':'application/json','buffer':content});expect(page.locator('#libList')).to_contain_text('Sample');page.get_by_role('button',name='套用',exact=True).click();expect(page.locator('#proc')).to_have_value('DEMO_HR.P_CANCEL_LEAVE');print('PASS library export/import roundtrip')
 assert not errs,errs;b.close()
