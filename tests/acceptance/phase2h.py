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
            page.locator('#side [data-go='+key+']').evaluate('e=>e.click()')
        def hit(text):
            page.get_by_role('button',name=text,exact=True).first.click()
        def shot(name):
            if len(sys.argv)>1:
                page.screenshot(path=str(Path(sys.argv[1])/('2h-'+name+'.png')))
        visit('editor')
        ev("workflow.reference('DEMO.T',[['PERSON_ID'],['NAME']])")
        hit('物件參照')
        editor=page.locator('#devEditor')
        editor.fill('SELECT FROM T')
        editor.evaluate('a=>a.setSelectionRange(7,7)')
        page.locator('#refSearch16').fill('person')
        expect(page.locator('#wfRefs button:visible')).to_have_count(1)
        page.locator('#wfRefs button:visible').dblclick()
        expect(editor).to_have_value('SELECT PERSON_ID FROM T')
        before=ev('JSON.stringify(localStorage)')
        hit('專注')
        expect(page.locator('.wfSide')).to_be_hidden()
        hit('還原')
        assert ev('JSON.stringify(localStorage)')==before
        shot('editor')
        visit('results')
        hit('模擬工具')
        page.click('#bsDemo')
        page.check('#wfFailed')
        hit('重設篩選')
        assert not page.is_checked('#wfFailed')
        expect(page.locator('#wfFix')).to_have_count(0)
        shot('results')
        page.keyboard.press('Escape')
        visit('evidence')
        hit('2H 人工走查')
        scenes=page.locator('.wfScene')
        expect(scenes).to_have_count(100)
        catalog=json.loads((root.parents[1]/'phase2h.json').read_text(encoding='utf-8'))
        assert len(set(x[0] for x in catalog))==100
        assert scenes.all_text_contents()==[x[0]+' ↗' for x in catalog]
        assert ev("phase2h.every(([a,b,c])=>a&&b&&c)&&new Set(phase2h.map(x=>x[2])).size===10")
        shot('review')
        query=page.get_by_placeholder('編號、關鍵字或備註')
        query.fill('2H.22')
        expect(scenes).to_have_count(1)
        entry=page.locator('.wfManual tr[data-index="21"]')
        entry.locator('select').select_option('FAIL')
        progress=page.locator('.wfDesk progress')
        expect(progress).to_have_js_property('value',0)
        entry.locator('input').fill('synthetic')
        expect(progress).to_have_js_property('value',1)
        buf=io.BytesIO()
        Image.new('RGB',(32,18),'red').save(buf,format='WEBP')
        with page.expect_file_chooser() as fc:
            entry.locator('button').last.click()
        fc.value.set_files(dict(name='review.webp',mimeType='image/webp',buffer=buf.getvalue()))
        expect(entry.locator('button').last).to_have_text('檢視')
        with page.expect_download() as dl:
            hit('匯出 v16 JSON')
        data=json.loads(dl.value.path().read_text(encoding='utf-8-sig'))
        assert data['schema']=='ODMS.v16' and len(data['records'])==100
        assert data['records'][21]['img'].startswith('data:image/webp;')
        entry.locator('select').select_option('REVIEW')
        def load(v):
            with page.expect_file_chooser() as fc:
                hit('匯入 v16 JSON')
            fc.value.set_files(dict(name='v16.json',mimeType='application/json',buffer=json.dumps(v).encode()))
        load(data)
        expect(progress).to_have_js_property('value',1)
        data['records'][21]['id']=1
        with page.expect_event('dialog') as dialog:
            load(data)
        assert '未載入' in dialog.value.message
        expect(progress).to_have_js_property('value',1)
        query.fill('2H.11')
        scenes.first.click()
        expect(editor).to_be_visible()
        page.locator('#wfGuide .go').click()
        page.locator('.wfModal select').select_option('PASS')
        page.locator('.wfModal').get_by_text('儲存',exact=True).click()
        assert 'DEMO.T_SAMPLE' in editor.input_value()
        page.locator('#wfRefs button').filter(has_text='PERSON_ID').first.dblclick()
        assert editor.input_value().startswith('SELECT PERSON_ID')
        hit('結束走查')
        visit('evidence')
        expect(progress).to_have_js_property('value',2)
        for n in [42,45,46,48,49]:
            query.fill('2H.'+str(n))
            scenes.first.click()
            sheet=page.locator('.pasteReview')
            expect(sheet).to_be_visible()
            apply=sheet.get_by_text('套用至資料表',exact=True)
            expect(apply).to_be_disabled()
            if n==42:
                expect(sheet).to_contain_text('未映射 7 欄')
                shot('mapping')
            if n in (45,46):
                expect(sheet).to_contain_text('來源欄位重複' if n==45 else '請完成必填映射')
            if n==48:
                expect(sheet).to_have_class(re.compile('.*wideReview.*'))
            if n==49:
                sheet.locator('input[type=checkbox]').last.check()
                expect(apply).to_be_enabled()
                sheet.get_by_text('按位置',exact=True).click()
                expect(apply).to_be_disabled()
            sheet.get_by_text('取消',exact=True).click()
            hit('結束走查')
            visit('evidence')
        hit('人工走查')
        expect(progress).to_have_js_property('value',0)
        hit('Windows 演練')
        run=page.get_by_role('button',name='開始演練')
        env=page.get_by_label('模擬環境')
        for i in [1,2,6]:
            env.select_option(index=i)
            expect(run).to_be_disabled()
        env.select_option(index=3)
        run.click()
        expect(page.locator('.wfSteps')).to_contain_text('保留剪貼簿')
        page.get_by_label('執行方式').select_option(index=2)
        expect(run).to_be_disabled()
        env.select_option(index=5)
        run.click()
        expect(page.locator('.wfSteps')).to_contain_text('僅重試')
        shot('windows')
        for width in [944,1184,1440]:
            page.set_viewport_size({'width':width,'height':636})
            for key in ['editor','evidence','generator','batch','templates']:
                visit(key)
                assert ev('document.documentElement.scrollWidth<=innerWidth+1'),(width,key)
        assert not errors,errors
        print('PASS 100 indexed scenarios, editor, results, isolated 2H review, WebP, v16, Windows gates and narrow layouts')
        browser.close()


if __name__=='__main__':
    exercise()
