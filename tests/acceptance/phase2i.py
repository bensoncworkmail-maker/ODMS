"""Desktop workflow regression. Synthetic data only; no Windows host, DB or clipboard."""
import re
import io
import json
import sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright, expect

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from browser_test_support import launch_chromium
from desktop_fixture import mock

root=Path(__file__).resolve().parents[2]/'src/ODMS.WebUI/dist/desktop'


def exercise():
    with sync_playwright() as pw:
        browser=launch_chromium(pw)
        page=browser.new_page(viewport={'width':1440,'height':900})
        errors=[]
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.accept('review'))
        page.set_default_timeout(12000)
        page.add_init_script(mock)

        def route(r):
            path=r.request.url.removeprefix('https://odms.local/')
            if path not in [p.name for p in root.iterdir() if p.is_file()]:
                errors.append('external request')
                r.abort()
                return
            r.fulfill(path=root/path,content_type={'js':'text/javascript','html':'text/html','css':'text/css'}[path.split('.')[-1]])

        page.route('**/*',route)
        page.goto('https://odms.local/index.html')
        ev=page.evaluate
        def visit(key):
            if key in ('visual','evidence','lab','dev','settings','view','about'):
                page.locator('#tools28').evaluate('e=>e.click()')
                page.locator('#menu28 [data-page='+key+']').evaluate('e=>e.click()')
            else:
                page.locator('#side [data-go='+key+']').evaluate('e=>e.click()')
        def hit(text):
            page.get_by_role('button',name=text,exact=True).first.click()
        def shot(name):
            if len(sys.argv)>1:
                page.screenshot(path=str(Path(sys.argv[1])/('2i-'+name+'.png')))
        page.on('console',lambda msg:errors.append(msg.text[:175]) if msg.type=='error' else None)
        page.locator('#rc27Toggle').click()
        hit('2I 走查')
        expect(page.locator('[data-task]')).to_have_count(100)
        page.locator('#taskQuery').fill('2I.21')
        page.locator('[data-task]').click()
        def jump(n):
            ev('n=>window.odmsWorkbench.walk(n)',n)
        for i in range(1,101):
            jump(i)
            if i==96:
                page.locator('#body18 img').first.wait_for()
            assert '2I.'+str(i)+'　' in ev("document.getElementById('guide27').textContent"),i
            assert ev("document.getElementById('body18').textContent").strip(),i
            if i in [1,21,36,56,80,85,91,96]:
                shot(str(i))
            assert not errors,(i,errors)
        hit('開始演練')
        jump(32)
        hit('SQL 編輯器 →')
        assert 'PERSON_ID' in page.locator('#code18').input_value()
        jump(41)
        hit('SELECT')
        assert page.locator('#code18').input_value()=='SELECT'
        jump(72)
        hit('確認套用')
        assert page.locator('#ce0x1').input_value()=='Alicia'
        jump(75)
        hit('送至 SQL 編輯器')
        assert 'INSERT INTO' in page.locator('#code18').input_value()
        jump(79)
        hit('按名稱建議')
        hit('最終核對')
        hit('建立草稿')
        jump(89)
        hit('另開 Generator 草稿')
        jump(1)
        hit('記錄結果 · REVIEW')
        page.locator('#result27').select_option('FAIL')
        hit('儲存走查')
        expect(page.locator('#memo27')).to_be_visible()
        page.locator('#memo27').fill('Review')
        hit('儲存走查')
        hit('結束演練')
        visit('editor')
        assert not page.locator('#code18').input_value()
        page.locator('#code18').fill('SELECT 27 FROM DUAL')
        hit('送到原版編輯器')
        assert page.locator('#devEditor').input_value()=='SELECT 27 FROM DUAL'
        assert not errors,errors
        visit('generator')
        hit('貼上資料')
        page.get_by_placeholder('從 Excel 貼上資料').fill("A\tB\tC\tD\nE\tF\tG\tH")
        hit('匯入')
        hit('範圍編輯')
        assert page.locator('#ce0x0').input_value()=='A'
        page.locator('#ce0x0').fill("D'Angelo")
        hit('預覽 SQL →')
        expect(page.locator('#pop18')).to_contain_text("D''Angelo")
        hit('套用至資料表')
        hit('範圍編輯')
        assert page.locator('#ce0x0').input_value()=="D'Angelo"
        hit('貼上資料')
        page.locator('#raw18').fill('too\tmany\tcolumns\tto\taccept')
        expect(page.get_by_role('button',name='確認套用')).to_have_count(0)
        hit('關閉 ×')
        hit('預覽 SQL →')
        hit('送至 SQL 編輯器')
        assert "D''Angelo" in page.locator('#code18').input_value()
        # Trigger queued select/scroll callbacks after the owning textarea leaves.
        ev("""()=>{for(let i=36;i<=56;i++)window.odmsWorkbench.walk(i)}""")
        ev("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
        assert not errors,errors
        page.set_viewport_size({'width':944,'height':636})
        jump(10)
        assert ev('document.documentElement.scrollWidth<=innerWidth+1')
        assert not errors,errors
        page.set_viewport_size({'width':1440,'height':900})
        jump(1)
        # The v19 dialog has two independent synthetic surfaces. Exercise both without
        # changing actual drafts, local preferences or issuing a WebView request.
        snapshot = """()=>JSON.stringify([requests.length,{...localStorage},odmsDocumentStats()])"""
        before=ev(snapshot)
        hit('2I.101–200')
        review=page.locator('#review19')
        expect(review.locator('#newer #screen18')).to_be_visible(timeout=20000)
        ev("""()=>{window.shell19=document.querySelector('.reviewShell').shadowRoot;
            window.pane19=shell19.querySelector('#newer .surface').shadowRoot}""")
        def scenario(n):
            ev("""i=>{
                const q=shell19.querySelector('#q')
                shell19.querySelector('#catalog').click()
                q.value='2I.'+i
                q.dispatchEvent(new Event('input'))
                const matches=shell19.querySelectorAll('#list button')
                if(matches.length!==1||+matches[0].dataset.number!==i)throw Error('catalog '+i)
                matches[0].click()
            }""",n)
            assert not errors,(n,errors)
            assert ev("shell19.querySelector('#current b').textContent")=='2I.'+str(n)
        for i in range(101,201):
            scenario(i)
            if i==107:
                expect(review.locator('#older #stage')).to_be_visible()
            if i in [101,107,118,123,138,142,154,161,171,181,197,200]:
                shot(str(i))
        scenario(138)
        def action(name):
            review.locator('#newer').get_by_role('button',name=name,exact=True).first.click()
        action('確認套用')
        assert ev("pane19.getElementById('ce2x1').value")=='Annie'
        scenario(140)
        action('送至 SQL 編輯器')
        assert 'INSERT' in ev("pane19.getElementById('code18').value")
        scenario(118)
        action('開啟編輯器')
        assert 'JOIN' in ev("pane19.getElementById('code18').value")
        scenario(197)
        review.locator('#newer #pop18 input').first.check()
        expect(review.locator('#newer #pop18')).to_contain_text('待確認 6')
        scenario(198)
        action('執行 12 輪')
        expect(review.locator('#newer #pop18')).to_contain_text('12 輪 · 0 個頁面錯誤',timeout=90000)
        scenario(199)
        review.locator('#record').click()
        review.locator('#mark #status').select_option('FAIL')
        review.locator('#ok').click()
        expect(review.locator('#err')).to_contain_text('請填寫原因')
        review.locator('#mark textarea').fill('fixture')
        review.locator('#ok').click()
        expect(review.locator('#pct')).to_have_text('1 / 200')
        review.locator('#catalog').click()
        with page.expect_download() as export:
            review.locator('#save').click()
        data=json.loads(export.value.path().read_text(encoding='utf-8'))
        assert len(data['records'])==200 and data['records'][198]['status']=='FAIL'
        def upload(record):
            review.locator('#library #file').set_input_files({
                'name':'review.json','mimeType':'application/json',
                'buffer':json.dumps(record).encode()})
        upload(dict(data,records=data['records'][:-1]))
        expect(review.locator('#library #msg')).to_contain_text('無法匯入')
        upload(data)
        expect(review.locator('#library #msg')).to_contain_text('已匯入')
        review.locator('#library [data-dismiss]').click()
        review.locator('#leave').click()
        assert ev(snapshot)==before
        assert not errors,errors
        print('PASS 2I.101-200, v19 flows, review round trip and isolation')

        browser.close()
        print('2I.1-100 routes and cross-workspace flows PASS')

if __name__=='__main__':
    exercise()
