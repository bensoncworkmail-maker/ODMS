"""Mock UI contract only; no actual HTTP, DNS, Oracle or .NET execution."""
from browser_test_support import fixture_csp
from browser_test_support import launch_chromium, temp_path
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
root=Path(__file__).resolve().parents[1]
html=(root/'Connector/wwwroot/index.html').read_text()
assert 'const ODMS_EDITION="legacy"' in html and 'const ODMS_EDITION="offline"' in (root/'ODMS_Offline.html').read_text()
stages=['CONFIGURATION','DNS','PORT','DRIVER','AUTHENTICATION','READ_ONLY','IDENTITY','ENCRYPTION','AUTHORIZATION','QUERY']
profile={'id':'DEV_TEST','label':'DEV test','environment':'DEV','transport':'TCP_NNE','owners':[],'views':[]}
report={'profileId':'DEV_TEST','environment':'DEV','account':'ODMS_READ','target':'db.example.invalid:1521/DEV','transport':'TCP_NNE','driverVersion':'test','outcome':'FAIL','steps':[{'stage':x,'status':'PASS' if i<4 else 'FAIL' if i==4 else 'NOT RUN','code':'OK' if i<4 else 'ORA-01017' if i==4 else 'PREREQUISITE_FAILED','durationMs':1} for i,x in enumerate(stages)]}
mock="""window.fixture=FIXTURE;window.calls=[];window.fetch=async(path,opts)=>{calls.push([path,JSON.parse(opts.body)]);return {ok:true,json:async()=>structuredClone(path.endsWith('/profiles')?[fixture.profile]:fixture.report)};};""".replace('FIXTURE',json.dumps({'profile':profile,'report':report}))
html=html.replace("if(ODMS_EDITION==='legacy'&&location.origin===origin){const m=/^#odms=([A-F0-9]{64})$/.exec(location.hash);if(m){token=m[1];history.replaceState(null,'',location.pathname);}}", "token='"+'A'*64+"';").replace('<script>','<script>'+mock+'</script><script>',1)
with sync_playwright() as pw:
    b=launch_chromium(pw);page=b.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(fixture_csp(html))
    page.click('#dbOpen');expect(page.locator('#dbDiagnostics')).to_be_disabled();page.select_option('#dbProfile','DEV_TEST');page.click('#dbDiagnostics')
    expect(page.locator('#dbDiagnosticPanel')).to_be_visible();expect(page.locator('#dbStatus')).to_contain_text('ORA-01017');expect(page.locator('#dbDiagnosticSteps tbody tr')).to_have_count(10);expect(page.locator('#dbWork')).to_be_hidden();assert page.evaluate('calls.at(-1)')==['/api/diagnostics',{'profileId':'DEV_TEST'}];print('PASS failed diagnostic shows fixed stages, account and reason; no automatic retry or verified state')
    page.evaluate("fixture.report.outcome='PASS';fixture.report.steps.forEach(x=>{x.status='PASS';x.code='OK'});fixture.report.account='<img src=x onerror=alert(1)>';");page.click('#dbDiagnostics');expect(page.locator('#dbStatus')).to_contain_text('診斷通過');assert page.locator('#dbDiagnosticSummary img').count()==0;expect(page.locator('#dbWork')).to_be_hidden();print('PASS success is diagnostic only, text escaped')
    page.select_option('#dbProfile','');expect(page.locator('#dbDiagnosticPanel')).to_be_hidden();expect(page.locator('#dbDiagnostics')).to_be_disabled();print('PASS profile change clears diagnostics')
    page.select_option('#dbProfile','DEV_TEST');page.evaluate("fixture.report.steps.pop()");page.click('#dbDiagnostics');expect(page.locator('#dbStatus')).to_contain_text('INVALID_DIAGNOSTIC_RESULT');expect(page.locator('#dbDiagnosticPanel')).to_be_hidden();assert not errors,errors;print('PASS malformed report rejected')
    b.close()
