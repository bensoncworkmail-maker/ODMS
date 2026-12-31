"""Browser mock only. Never use real identity tokens or a real database here."""
from browser_test_support import fixture_csp
from browser_test_support import launch_chromium, temp_path
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
html=(root/'Connector/wwwroot/index.html').read_text()
launch="if(ODMS_EDITION==='legacy'&&location.origin===origin){const m=/^#odms=([A-F0-9]{64})$/.exec(location.hash);if(m){token=m[1];history.replaceState(null,'',location.pathname);}}"
assert launch in html
prefix="""<script>window.calls=[];window.fetch=async(path,o)=>{calls.push({path,headers:o.headers});return o.headers.Authorization==='Bearer fake.payload.signature'?{ok:true,status:200,json:async()=>[{id:'DEV',label:'DEV',environment:'DEV',views:[]}]}:{ok:false,status:401,json:async()=>({error:'ENTERPRISE_TOKEN_REQUIRED'})};};</script>"""
with sync_playwright() as pw:
 b=launch_chromium(pw);p=b.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
 p.set_content(fixture_csp(html.replace(launch,"token='"+'A'*64+"';").replace('<script>',prefix+'<script>',1)))
 p.click('#dbOpen');expect(p.locator('#dbStatus')).to_contain_text('ENTERPRISE_TOKEN_REQUIRED');expect(p.locator('#dbEnterprise')).to_have_attribute('open','');print('PASS enterprise authentication prompt on 401')
 p.fill('#dbEnterpriseToken','invalid');p.click('#dbEnterpriseApply');expect(p.locator('#dbStatus')).to_contain_text('格式不正確');assert p.evaluate('calls.length')==1;print('PASS invalid token not sent')
 p.fill('#dbEnterpriseToken','fake.payload.signature');p.click('#dbEnterpriseApply');expect(p.locator('#dbProfile option')).to_have_count(2);expect(p.locator('#dbEnterpriseToken')).to_have_value('');assert p.evaluate('calls.at(-1).headers.Authorization')=='Bearer fake.payload.signature';assert p.evaluate('calls.at(-1).headers["X-ODMS-Token"]')=='A'*64;print('PASS enterprise and local token both sent; input cleared')
 p.click('#dbEnterpriseClear');expect(p.locator('#dbStatus')).to_contain_text('ENTERPRISE_TOKEN_REQUIRED');assert p.evaluate('!calls.at(-1).headers.Authorization');expect(p.locator('#dbProfile option')).to_have_count(1);assert not errs,errs;print('PASS clear token removes auth and profile state');b.close()
