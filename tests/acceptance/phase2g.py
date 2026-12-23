"""Desktop workflow regression. Synthetic data only; no Windows host, DB or clipboard."""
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
        page.set_default_timeout(5000)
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
                page.screenshot(path=str(Path(sys.argv[1])/('2g-'+name+'.png')))
        visit('editor')
        editor=page.locator('#devEditor')
        q="select 'where', q'[it''s from]' from dual; -- select\nselect 2 from dual;"
        editor.fill(q)
        hit('格式化')
        assert "'where', q'[it''s from]'" in editor.input_value()
        expect(page.locator('.wfkw').first).to_have_text('SELECT')
        hit('↶ 復原')
        expect(editor).to_have_value(q)
        hit('↷ 重做')
        editor.press('Control+s')
        editor.press('Control+f')
        page.locator('.wfEditor input[placeholder="尋找"]').fill('SELECT')
        page.locator('.wfEditor input[placeholder="取代為"]').fill('select')
        hit('全部取代')
        assert editor.input_value().startswith('select')
        page.locator('.wfNums div').first.click()
        hit('--')
        assert editor.input_value().startswith('-- ')
        hit('↶ 復原')
        hit('比較原稿')
        expect(page.locator('.wfDiff')).to_have_count(2)
        page.locator('#wfCompare').get_by_text('忽略大小寫').click()
        expect(page.locator('#wfCompare .wfFocus')).to_have_count(0)
        page.keyboard.press('Escape')
        assert ev("workflow.align(['x','a','b'],['a','q','b'],false,false).map(x=>x[2])")==['minus','same','plus','same']
        assert ev("workflow.align(['  A'],['a'],true,true)[0][2]")== 'same'
        ev("workflow.reference('DEMO.T',[['PERSON_ID','NUMBER']])")
        hit('物件參照')
        hit('PERSON_ID')
        assert 'PERSON_ID' in editor.input_value()
        shot('editor')
        ev("workflow.reset()")
        assert 'DEMO.T' not in page.locator('#wfRefs').inner_text()
        print('PASS editor, diff, draft and metadata isolation')
        visit('results')
        raw=page.get_by_label('結果文字')
        key='a'*32
        ev("id=>{S.lastRun={id,rows:[2],tx:'rollback'};S.generated='demo'}",key)
        text=f'ODMS|{key}|BEGIN\nROW=2 FAILED: ORA-00001: test\nODMS|{key}|ROW|2|FAILED\nODMS|{key}|END|'
        raw.fill(text+'UNKNOWN')
        page.click('#bsAnalyze')
        expect(page.locator('#wfFix')).to_have_count(0)
        raw.fill(text+'FAILED_ROLLED_BACK')
        page.click('#bsAnalyze')
        expect(page.locator('#wfFix')).to_be_enabled()
        page.select_option('#wfCode','PLS')
        expect(page.locator('#wfFix')).to_be_disabled()
        page.select_option('#wfCode','ORA')
        expect(page.locator('#wfFix')).to_be_enabled()
        shot('results')
        page.keyboard.press('Escape')
        print('PASS unknown refusal, linked failures and Oracle code filters')
        visit('evidence')
        hit('人工走查')
        expect(page.locator('.wfDesk tbody tr')).to_have_count(100)
        assert ev("phase2g.every(x=>x.length===2&&x[0]&&x[1])")
        shot('evidence')
        visit('visual')
        def upload(color,mode):
            buf=io.BytesIO()
            Image.new('RGB',(100,60),color).save(buf,format='PNG')
            record=dict(mode=mode,version=ev("$('aboutDialog').dataset.version"),revision='b'*40,utc='DEMO',
                        dirty=False,checks=[dict(name='Demo',status='PASS')],
                        native={'home':dict(environment=['1',96,1,100,60,0,0,1],decision='REVIEW')})
            with page.expect_file_chooser() as chooser:
                hit('載入驗收紀錄與原生 PNG')
            chooser.value.set_files([
                dict(name='acceptance.json',mimeType='application/json',buffer=json.dumps(record).encode()),
                dict(name='home.png',mimeType='image/png',buffer=buf.getvalue())])
        upload('white','ci')
        expect(page.locator('.wfImages img')).to_have_count(2)
        upload('black','local')
        expect(page.locator('.wfRow select').first.locator('option')).to_have_count(2)
        hit('拖曳比較')
        expect(page.locator('.wfOverlay')).to_be_visible()
        hit('差異標示')
        expect(page.locator('.wfDesk')).to_contain_text('100.00%')
        hit('核准此環境副本')
        expect(page.locator('.wfDesk tbody tr')).to_have_count(0)
        visit('lab')
        hit('量測 50,000 列')
        expect(page.locator('.wfDesk pre')).to_contain_text('5000')
        for width in [944,1184,1440]:
            page.set_viewport_size({'width':width,'height':700})
            for key in ('evidence','editor','visual','lab','browse'):
                visit(key)
                assert ev('document.documentElement.scrollWidth<=innerWidth+1'),(width,key)
        assert not errors,errors
        print('PASS 100 manual scenarios registered, pixel comparison, revision gate, narrow layouts')
        browser.close()


if __name__=='__main__':
    exercise()

