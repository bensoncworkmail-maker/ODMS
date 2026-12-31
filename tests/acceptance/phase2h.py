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
        expect(page.locator('.metric')).to_have_count(4)
        expect(page.locator('#res17 tbody tr')).to_have_count(40)
        shot('overview')
        page.locator('.metric').first.click()
        expect(page.locator('#res17 tbody tr')).to_have_count(4)
        page.locator('#runFilter').select_option(index=2)
        expect(page.locator('#res17 tbody tr')).to_have_count(1)
        hit('視覺覆核')
        expect(page.locator('#choose17 button')).to_have_count(6)
        hit('原生畫面')
        expect(page.locator('#choose17 button')).to_have_count(8)
        page.locator('#env17').select_option(index=1)
        page.locator('#mode17').select_option(index=2)
        expect(page.locator('#ratio17')).to_contain_text('RGB')
        shot('difference')
        page.locator('#decision17').select_option(index=2)
        hit('記錄意見')
        expect(page.locator('#ack17')).to_contain_text('原因')
        page.locator('#why17').fill('<b>test</b>')
        hit('記錄意見')
        hit('審閱歷史')
        expect(page.locator('#body17')).to_contain_text('<b>test</b>')
        hit('v16 對照')
        expect(page.locator('#pair17 img')).to_have_count(2)
        hit('人工走查')
        expect(page.locator('.wfScene')).to_have_count(100)
        with page.expect_download() as dl17:
            hit('匯出 v17 JSON')
        v17=json.loads(dl17.value.path().read_text(encoding='utf-8-sig'))
        assert v17['schema']=='ODMS.v17' and len(v17['records'])==200
        def import17():
            with page.expect_file_chooser() as fc:
                hit('匯入 v17 JSON')
            fc.value.set_files(dict(name='v17.json',mimeType='application/json',buffer=json.dumps(v17).encode()))
        v17['records'][199].update(s='UNKNOWN',note='retained')
        import17()
        last=page.locator('.wfManual tr[data-index="199"] input')
        expect(last).to_have_value('retained')
        v17['records'][199].update(id=1,note='invalid')
        with page.expect_event('dialog') as refused:
            import17()
        assert '未載入' in refused.value.message
        expect(last).to_have_value('retained')
        hit('RC26 工具')
        hit('2H 人工走查')
        scenes=page.locator('.wfScene')
        page.locator('.wfCard select').first.select_option(index=0)
        expect(scenes).to_have_count(200)
        catalog=json.loads((root.parents[1]/'phase2h.json').read_text(encoding='utf-8'))
        assert len(set(tuple(x) for x in catalog))==200
        assert scenes.all_text_contents()==[x[0]+' ↗' for x in catalog]
        assert ev("phase2h.every(([a,b,c])=>a&&b&&c)&&new Set(phase2h.map(x=>x[2])).size===20")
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
        query.fill('2H.200')
        expect(last).to_have_value('retained')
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
        print('PASS 200 indexed scenarios, editor, results, isolated 2H review, WebP, v16, Windows gates and narrow layouts')
        browser.close()


if __name__=='__main__':
    exercise()
