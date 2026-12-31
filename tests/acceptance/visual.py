"""Synthetic browser checks. No access to the native host, network or user profile."""
import base64
import io
import json
from pathlib import Path
import sys

from PIL import Image, ImageChops, ImageOps
from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from browser_test_support import launch_chromium
from desktop_fixture import mock

UI = HERE.parents[1] / 'src/ODMS.WebUI/dist/desktop'
REFS = json.loads((HERE/'prototypes.json').read_text())
SIZES = [(1280,720,100),(1366,768,100),(1366,768,125),(1920,1080,100),
         (1920,1080,125),(1920,1080,150),(2560,1440,125),(2560,1440,150)]


def jpeg(image):
    data = io.BytesIO()
    image.save(data, 'JPEG', quality=80, optimize=True)
    return base64.b64encode(data.getvalue()).decode()


def diff(left, right):
    delta = ImageChops.difference(left, right).convert('L')
    percent = round(100 * sum(delta.histogram()[36:]) / (delta.width * delta.height), 2)
    return percent, jpeg(ImageOps.colorize(delta, '#f4f7fb', '#a41135'))


def signature(image):
    return image.convert('L').resize((64,40),Image.Resampling.BOX).tobytes()


def compare(key, page, output):
    ref = REFS[key]
    expected = Image.open(io.BytesIO(base64.b64decode(ref['jpeg']))).convert('RGB')
    page.evaluate("document.fonts.ready.then(()=>true)")
    image = Image.open(io.BytesIO(page.screenshot(animations='disabled'))).convert('RGB')
    image.thumbnail(expected.size)
    pct, heat = diff(expected, image)
    sig = signature(image)
    previous = HERE/'layout.json'
    if previous.exists():
        reference=json.loads(previous.read_text())
        dimensions=page.evaluate('''()=>({viewport:[innerWidth,innerHeight],deviceScaleFactor:devicePixelRatio,
            density:document.querySelector('#density').selectedIndex,rail:document.querySelector('#side').offsetWidth})''')
        if any(reference['_reference'][k]!=v for k,v in dimensions.items()):
            raise ValueError('Invalid reference viewport')
        old = base64.b64decode(reference[key],validate=True)
        if len(old)!=len(sig):
            raise ValueError('Invalid layout grid')
        drift = round(100 * sum(abs(a-b)>22 for a,b in zip(old,sig))/len(sig),2)
    else:
        drift = None
    output[key] = dict(actual=jpeg(image), heat=heat, pct=pct, drift=drift,
                       grid=base64.b64encode(sig).decode())


def exercise(out):
    errors = []
    def route(r):
        url = r.request.url
        path = url.removeprefix('https://odms.local/')
        if not url.startswith('https://odms.local/') or path not in assets:
            errors.append('external request')
            r.abort()
            return
        r.fulfill(path=UI/path,content_type={'html':'text/html','css':'text/css','js':'text/javascript'}[path.rsplit('.',1)[1]])
    assets = {f.name for f in UI.iterdir() if f.is_file()}
    with sync_playwright() as pw:
        browser = launch_chromium(pw)
        p = browser.new_page(viewport={'width':1440,'height':900})
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('dialog', lambda d: d.accept())
        p.set_default_timeout(6000)
        p.add_init_script(mock)
        p.route('**/*',route)
        p.goto('https://odms.local/index.html')
        def visit(key):
            if key in ('visual','evidence','lab','dev','settings','view','about'):
                p.locator('#tools28').evaluate('e=>e.click()')
                p.locator('#menu28 [data-page='+key+']').evaluate('e=>e.click()')
            else:
                p.locator('#side [data-go='+key+']').evaluate('e=>e.click()')
        def snap(key):
            compare(key,p,out['screens'])
        def passed(key):
            assert not errors, errors
            out['passed'].append(key)
            print('PASS',key,flush=True)
        def sample(name):
            out.setdefault('workspaces',{})[name]=base64.b64encode(p.screenshot(type='jpeg',quality=70)).decode()
        snap('home')
        visit('batch')
        p.click('#stage [data-go=s1]')
        from phase2f import measure
        sample('mapping-empty')
        measure(p,out)
        p.reload()
        p.set_viewport_size({'width':1440,'height':900})
        visit('templates')
        expect(p.locator('#stage [data-go=batchTemplates]')).to_be_visible()
        expect(p.locator('#stage [data-go=sqlTemplates]')).to_be_visible()
        visit('audit')
        expect(p.locator('#stage')).to_contain_text('日誌')
        visit('browse')
        snap('compare')
        visit('generator')
        p.evaluate("""()=>document.dispatchEvent(new CustomEvent('odms-generate',{detail:{
          name:'DEMO.TABLE_25',scope:'A'.repeat(64),
          rows:Array.from({length:25},(_,i)=>[i?'FIELD_'+i:'PARTY_ID','VARCHAR2',80,80,'B',null,null,'N',i,'NO','NO','NO',null,i?null:'1',null])
        }}))""")
        expect(p.locator('.sheetScroll th button')).to_have_count(25)
        snap('generator')
        assert 'PK' in p.locator('.sheetScroll th button').first.inner_text()
        assert '欄位' in p.locator('.devDoc').inner_text()
        p.click('.devDoc details summary')
        expect(p.locator('.devWrap')).to_be_visible()
        p.click('.devDoc details summary')
        expect(p.locator('.devWrap')).to_be_hidden()
        p.evaluate("""()=>{const d=new DataTransfer();
          for(const [n,t] of [[2,'dragstart'],[3,'dragover'],[3,'drop']]){
            document.querySelector('.sheetScroll button[data-col="'+n+'"]').dispatchEvent(
              new DragEvent(t,{dataTransfer:d,bubbles:true,cancelable:true}))
          }}""")
        assert p.locator('.sheetScroll th button').nth(2).get_attribute('data-col')=='3'
        p.get_by_text('只看已映射',exact=True).click()
        assert p.get_by_text('只看已映射',exact=True).locator('input').is_checked()
        p.get_by_text('只看已映射',exact=True).click()
        p.select_option('.devDoc [aria-label="布局"]',label='Split')
        visit('audit')
        visit('generator')
        expect(p.locator('.devSplit')).to_be_visible()
        tabs = p.locator('.devDoc [aria-label^="關閉 "]')
        n = tabs.count()
        tabs.last.click()
        expect(tabs).to_have_count(n-1)
        p.locator('.devDoc').get_by_text('範本庫',exact=True).click()
        p.locator('.devModal').get_by_text('☆',exact=True).first.click()
        expect(p.locator('.devModal')).to_contain_text('★')
        with p.expect_download() as export:
            p.locator('.devModal').get_by_text('匯出 JSON',exact=True).click()
        assert any(x.get('star') for x in json.loads(export.value.path().read_text(encoding='utf-8-sig')))
        p.keyboard.press('Escape')
        p.locator('.devDoc').get_by_text('貼上資料',exact=True).click()
        p.fill('.devModal textarea','0001\tname\t\tvalue')
        p.locator('.devModal').get_by_text('匯入',exact=True).click()
        p.locator('.devDoc').get_by_text('欄位設定',exact=True).click()
        kinds=p.locator('.devModal [aria-label=型別]')
        kinds.nth(1).select_option(label='固定文字')
        p.locator('.devModal [aria-label=固定文字]').nth(1).fill("O'Brien")
        kinds.nth(3).select_option(label='SYSDATE')
        p.locator('.devModal').get_by_text('空白轉 NULL').locator('input').check()
        p.locator('.devModal').get_by_text('套用',exact=True).click()
        p.keyboard.press('Control+Enter')
        assert all(t in p.input_value('#devOutput') for t in ["O''Brien","NULL","SYSDATE"])
        passed('generator')
        visit('batch')
        p.evaluate("""()=>{const c=new DataTransfer();c.setData('text/plain',['PERSON_ID',...Array.from({length:53},(_,i)=>'DEMO'+String(i+1).padStart(4,'0'))].join('\\n'));
           $('drop').dispatchEvent(new ClipboardEvent('paste',{clipboardData:c,bubbles:true,cancelable:true}))}""")
        expect(p.locator('#selCount')).to_have_text('53')
        assert p.evaluate('window.odmsHasDrafts()')
        p.click('#batchNext')
        p.evaluate("""()=>{$('proc').value='DEMO.S_COMMON.F_CHECK_ACTIVE_STAFF';
           S.params=[buildReturn('NUMBER'),buildImportedParam('P_PERSON_ID','IN','VARCHAR2',false)];
           mapOne(S.params[1]);renderMap();invalidate();batchStudio.metadata('DEV','');batchStudio.step(1)}""")
        expect(p.locator('.bsModes button')).to_have_count(3)
        sample('mapping-function')
        snap('map')
        p.locator('#batchSummary').get_by_text('→',exact=True).click()
        expect(p.locator('.bsMap')).to_contain_text('DEMO0002')
        p.check('#mappingChecked')
        p.click('#batchNext')
        p.select_option('#targetEnv','UAT')
        expect(p.locator('#batchSummary')).to_contain_text('UAT')
        p.click('#sameEnv')
        expect(p.locator('#targetEnv')).to_have_value('DEV')
        p.click('#keepValues')
        p.check('#noRuleAck')
        expect(p.locator('#failMode')).to_have_value('collect')
        expect(p.locator('#batchSummary')).to_contain_text('保留回傳值')
        snap('strategy')
        p.click('#genBtn')
        p.check('#reviewMapping')
        p.check('#reviewTransaction')
        p.click('#approveGenerate')
        sql=p.input_value('#sql')
        assert 'Unexpected business result' not in sql and 'DEMO0053' in sql and 'ODMS_FUNCTION_RETURN=' in sql
        p.click('#stage [data-go=s3]')
        expect(p.locator('#batchSummary')).to_contain_text('審閱摘要')
        p.fill('#findSql','DEMO0053')
        p.press('#findSql','Enter')
        assert p.eval_on_selector('#sql','e=>e.value.slice(e.selectionStart,e.selectionEnd)')=='DEMO0053'
        expect(p.locator('.sqlNums')).to_be_visible()
        p.click('#stage [data-go=s2]')
        passed('collect')
        visit('results')
        p.get_by_role('button',name='模擬工具',exact=True).click()
        p.click('#bsDemo')
        snap('results')
        p.locator('.bsDialog .demo16 details summary').first.click()
        p.fill('#bsLabel1','已覆核')
        expect(p.locator('.bsScroll')).to_contain_text('已覆核')
        p.keyboard.press('Escape')
        passed('results')
        p.click('#stage [data-go=s1]')
        p.evaluate("""()=>{setDataset([['ID','NUM'],['DEMO','1'],['DEMO2','2']],'fixture');
           $('proc').value='DEMO.PKG.P_MULTI';
           S.params=[['P_ID','IN','VARCHAR2'],['P_NUM','IN','NUMBER'],['O_RESULT','OUT','NUMBER'],['O_NOTE','OUT','VARCHAR2']].map(p=>buildImportedParam(...p,false));
           S.params.forEach(mapOne);renderMap();invalidate()}""")
        assert p.locator('.bsMap select[id^=bsCol]').count()==p.locator('.bsMap [id^=bsLog]').count()==2
        p.fill('#findParam','P_NUM')
        expect(p.locator('.paramTable [data-mode]:visible')).to_have_count(1)
        p.fill('#findParam','')
        p.select_option('#filterParam','OUT')
        expect(p.locator('.paramTable [data-mode]:visible')).to_have_count(2)
        p.select_option('#filterParam',index=0)
        assert p.evaluate("""async()=>{const t=templateData();t.version=1;
          t.params.forEach(p=>{delete p.anchor;delete p.returnValue});
          return await loadTemplate(new Blob([JSON.stringify(t)]),true)&&!$('targetEnv').value&&!validate(1).errorCount}""")
        assert p.evaluate("""()=>{S.params[0].mode='IN OUT';S.params[3].type='SYS_REFCURSOR';
          S.params=S.params.slice();renderMap();invalidate();return !validate(1).errorCount}""")
        expect(p.locator('.bsMap')).to_contain_text('游標預覽')
        expect(p.locator('.bsModes button').last).to_have_attribute('aria-pressed','true')
        sample('mapping-procedure')
        passed('advanced')
        p.select_option('[aria-label=批次布局]',label='並排檢視')
        assert p.evaluate("localStorage.getItem('odms.batch.layout.v2')==='2'")
        p.select_option('[aria-label=批次布局]',label='自動布局')
        for width,height,scale in SIZES:
            p.set_viewport_size({'width':round(width*100/scale),'height':round(height*100/scale)})
            for target in ['s1','s2','s0','generator']:
                if target=='generator':
                    visit(target)
                else:
                    visit('batch')
                    p.click('#stage [data-go='+target+']')
                p.wait_for_timeout(150)
                issues = p.evaluate("""()=>{const a=[];
                  if(document.documentElement.scrollWidth>innerWidth+2)a.push('頁面溢出');
                  const buttons=[...document.querySelectorAll('.batchActions button,.bsModes button,.devDoc button')].filter(x=>x.offsetWidth);
                  if(!buttons.length) a.push('沒有可檢查的按鈕');
                  for(const b of buttons){
                    const style=getComputedStyle(b);
                    if(parseFloat(style.fontSize)<12 || style.color===style.backgroundColor)a.push('字級或色彩待覆核');
                    if(!b.disabled && b.tabIndex<0)a.push('鍵盤焦點待覆核');
                    if(!style.fontFamily || b.offsetHeight<22)a.push('尺寸待覆核');
                    if(b.scrollWidth>b.clientWidth+3)a.push('文字截斷 '+b.innerText.slice(0,16));
                    if(b.closest('.batchActions')&&b.getBoundingClientRect().bottom>innerHeight+2)a.push('底列超出視窗')
                  }
                  const rects=buttons.filter(x=>x.closest('.batchActions,.bsModes')).map(x=>x.getBoundingClientRect());
                  if(rects.some((r,i)=>rects.slice(i+1).some(t=>r.left<t.right-2&&t.left<r.right-2&&r.top<t.bottom-2&&t.top<r.bottom-2)))a.push('按鈕重疊');
                  return [...new Set(a)]}""")
                out['sizes'].append([width,height,scale,target,issues])
        assert not any('頁面溢出' in x[-1] or '按鈕重疊' in x[-1] for x in out['sizes'])
        passed('layout')
        # Independent desktop session, including migration of the old layout key.
        p.set_viewport_size({'width':1440,'height':900})
        p.reload()
        p.evaluate("""()=>{localStorage.clear();localStorage.setItem('odms.dev.layout.v1',
            JSON.stringify({layout:1,sizes:[30,40,30]}));window.prompt=()=> '2-3';
            Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.copied=t}})}""")
        visit('generator')
        doc=p.locator('.devDoc')
        def action(text):
            doc.get_by_role('button',name=text,exact=True).first.click()
        expect(doc.locator('.devSplit')).to_be_visible()
        layout=doc.locator('[aria-label=布局]')
        layout.select_option(label='Classic')
        heights=lambda: doc.locator('.devZones').evaluate('e=>[...e.children].filter(x=>x.style.flex).map(x=>parseFloat(x.style.flexGrow))')
        assert heights()==[30,40,30],heights()
        expect(doc.locator('.devNotice')).to_contain_text('貼上資料後')
        assert not doc.locator('.devError').count()
        action('SQL Builder')
        expect(doc.locator('.devSplit')).to_be_visible()
        layout.select_option(label='Classic')
        doc.locator('.devResize').first.press('ArrowDown')
        sizes=heights()
        assert sizes!=[30,40,30] and len(sizes)==3
        action('快速範本')
        assert heights()==[30,40,30]
        action('SQL Builder')
        assert heights()==sizes
        action('快速範本')
        with p.expect_file_chooser() as dialog:
            action('Excel / CSV')
        dialog.value.set_files(dict(name='demo.csv',mimeType='text/csv',
            buffer=b"ORGAN_ID,KEY_TYPE,ITEM_KEY,ITEM_VALUE\n0001,K,A,Skip\n0002,K,B,O'Brien\n0003,K,C,Keep"))
        expect(doc.locator('[data-cell="2-0"]')).to_have_value('0003')
        action('更多 ▾')
        p.locator('.devModal').get_by_text('選取範圍',exact=True).click()
        expect(doc).to_contain_text('已選 2')
        action('產生 SQL')
        action('格式化')
        sql=p.input_value('#devOutput')
        assert 'Skip' not in sql and "O''Brien" in sql and 'Keep' in sql and '\nVALUES' in sql,sql
        action('複製')
        assert p.evaluate('window.copied')==sql
        with p.expect_download() as download:
            action('下載')
        assert download.value.path().read_text(encoding='utf-8-sig')==sql
        action('範本庫')
        modal=p.locator('.devModal')
        modal.get_by_text('新增',exact=True).click()
        modal.locator('[aria-label=名稱]').fill('Raw18')
        modal.locator('[aria-label=內容]').fill('record={0}')
        modal.locator('input[type=checkbox]').check()
        modal.get_by_text('儲存至本次工作階段',exact=True).click()
        modal.get_by_text('Raw18',exact=True).locator('..').get_by_text('套用',exact=True).click()
        action('貼上資料')
        modal.locator('textarea').fill("O'Brien")
        modal.get_by_text('匯入',exact=True).click()
        action('產生文字')
        assert p.input_value('#devOutput').strip()=="record=O'Brien"
        with p.expect_download() as raw:
            action('下載')
        assert raw.value.suggested_filename=='output.txt'
        doc.get_by_role('button',name='1 快速範本').first.click()
        expect(doc.locator('[data-cell="2-0"]')).to_have_value('0003')
        assert p.evaluate("""()=>!JSON.stringify(localStorage).includes("O'Brien")""")
        passed('documents')
        visit('batch')
        p.click('#stage [data-go=s0]')
        if not p.is_visible("#paste"):
            p.click("#batchPaste")
        p.fill('#paste','ID,NAME\n001,EXCLUDE\n002,INCLUDE')
        p.click('#pasteBtn')
        expect(p.locator('#selCount')).to_have_text('2')
        p.locator('#preview tbody input[type=checkbox]').first.uncheck()
        p.get_by_text('送至產生器',exact=True).click()
        expect(doc.locator('[data-cell="0-0"]')).to_have_value('002')
        expect(doc.locator('[data-cell="0-1"]')).to_have_value('INCLUDE')
        assert not doc.locator('[data-cell="1-0"]').count()
        visit('batch')
        expect(p.locator('#selCount')).to_have_text('1')
        assert not p.evaluate("requests.some(x=>['pilot/run','pilot/prepare','execute','commit'].includes(x.command))")
        passed('transfer')
        # Phase 2D. Keep the 32 historical cases and cover both sides of each breakpoint.
        stored=p.evaluate("localStorage.getItem('odms.desktop.layout.v1')")
        for w in (1184,1121,1120,1028,944,900,741,740,560):
            p.set_viewport_size({'width':w,'height':636})
            p.wait_for_function("()=>document.body.classList.contains('autoRail')===(innerWidth>740&&innerWidth<=1120)")
            assert p.locator('#side').is_visible()==(w>740)
            if w>740:
                assert p.locator('#side').bounding_box()['width']==(212 if w>1120 else 66)
                expect(p.locator('#side [data-go=explore]')).to_have_accessible_name('Database Explorer')
            if w==944:
                for expanded in ('true','false'):
                    p.click('#navBtn')
                    expect(p.locator('#navBtn')).to_have_attribute('aria-expanded',expanded)
                p.select_option('#density',index=3)
                assert p.evaluate("getComputedStyle(document.body).fontSize==='16px'")
                p.select_option('#density',index=0)
            if w==740:
                p.click('#navBtn')
                expect(p.locator('#side')).to_be_visible()
                p.keyboard.press('Escape')
                expect(p.locator('#side')).to_be_hidden()
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
        assert p.evaluate("localStorage.getItem('odms.desktop.layout.v1')")==stored
        p.set_viewport_size({'width':944,'height':636})
        p.click('#stage [data-go=s1]')
        expect(p.locator('.mappingGuide #metaBtn')).to_be_visible()
        p.fill('#proc','DEMO.PKG.P_TEST')
        expect(p.locator('#metaBtn')).to_be_hidden()
        p.click('.mappingMore summary')
        expect(p.locator('#metaBtn')).to_be_visible()
        p.keyboard.press('Escape')
        expect(p.locator('#metaBtn')).to_be_hidden()
        assert p.locator('.batchActions button.primary:visible').count()==1
        assert p.evaluate("""()=>{const next=document.querySelector('#batchNext'),s=getComputedStyle(next);
            return s.backgroundColor==='rgb(8, 119, 108)' && next.offsetHeight>=36 &&
            s.borderRadius==='7px' && next.getBoundingClientRect().bottom<=innerHeight &&
            getComputedStyle(document.querySelector('#side')).backgroundColor==='rgb(17, 47, 64)'}""")
        passed('RC19 shell')
        p.click('#stage [data-go=s0]')
        for key in ('importNote','dbStatus'):
            p.evaluate("k=>setNotice(k,'測試錯誤','error')",key)
            expect(p.locator('#'+key)).to_have_attribute('role','alert')
            assert p.locator('#'+key).evaluate("n=>getComputedStyle(n).backgroundColor==='rgb(252, 236, 233)'")
            p.evaluate("k=>setNotice(k,'已更正','ok')",key)
            expect(p.locator('#'+key)).to_have_attribute('role','status')
            p.evaluate("k=>setNotice(k,'')",key)
            assert p.locator('#'+key).evaluate("n=>n.hidden && !n.textContent")
        # Exercise the real parser with a malformed row, then correct it in place.
        if not p.is_visible('#paste'):
            p.locator('#paste').evaluate('e=>e.closest("details").open=true')
        p.fill('#paste','ID,NAME\n003')
        p.click('#pasteBtn')
        expect(p.locator('#importNote')).to_have_attribute('role','alert')
        expect(p.locator('#paste')).to_have_value('ID,NAME\n003')
        expect(p.locator('#selCount')).to_have_text('1')
        p.fill('#paste','ID,NAME\n003,REPAIRED')
        p.click('#pasteBtn')
        p.click('#pasteReplace')
        expect(p.locator('#importNote')).to_have_attribute('role','status')
        expect(p.locator('#preview')).to_contain_text('REPAIRED')
        passed('RC19 notices')
        visit('start')
        expect(p.locator('#liveRows input:checked')).to_have_count(1)
        assert not p.evaluate("requests.some(r=>/execute|commit|pilot/i.test(r.command))")
        p.reload()
        p.click('#stage .path[data-go=s1]')
        expect(p.locator('#data')).to_be_visible()
        expect(p.locator('#batchNext')).to_be_disabled()
        p.click('#stage [data-go=s1]')
        expect(p.locator('.mappingGuide #dbExplore')).to_be_visible()
        expect(p.locator('.mappingGuide #metaBtn')).to_be_visible()
        expect(p.locator('.bsModes')).to_have_count(0)
        visit('start')
        p.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:async()=>{throw Error('denied')}}})")
        p.click('#stage [data-go=quickPaste]')
        expect(p.locator('#paste')).to_be_focused()
        assert not p.evaluate("window.odmsHasDrafts()")
        passed('RC19 isolation')
        # v9 scenarios use the real desktop modules with the isolated WebView2 fixture.
        p.set_viewport_size({'width':1440,'height':900})
        p.reload()
        visit('templates')
        p.select_option('#density',index=1)
        expect(p.locator('body')).to_have_class(__import__('re').compile('dense'))
        p.select_option('#density',index=0)
        out['workspaceMetrics']=[]
        for width,height in [(944,636),(1184,636),(1440,900)]:
            p.set_viewport_size(dict(width=width,height=height))
            p.wait_for_function("()=>document.body.classList.contains('autoRail')===(innerWidth>740&&innerWidth<=1120)")
            p.evaluate("async()=>{await document.fonts.ready; await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))}")
            info=p.evaluate('''()=>{
                const rect=e=>e.getBoundingClientRect();
                const levels=q=>Array.from(document.querySelectorAll(q),e=>rect(e).top+rect(e).height/2);
                const diff=v=>Math.max(...v)-Math.min(...v);
                // Compare rendered text to the content edge across CSS serialization variants.
                const offsets=Array.from(document.querySelectorAll('.hubItems button:first-child'),b=>{
                    const style=getComputedStyle(b),range=document.createRange();
                    range.selectNodeContents(b);
                    return Math.abs(rect(range).left-rect(b).left-parseFloat(style.borderLeftWidth)-parseFloat(style.paddingLeft))
                });
                return {width:innerWidth,toolbar:diff(levels('.hubActions button')),
                    filters:diff(levels('.hubFilters button')),align:offsets.length>=2?Math.max(...offsets):null}
            }''')
            out['workspaceMetrics'].append(info)
            assert info['toolbar']<=1 and info['filters']<=1 and info['align'] is not None and info['align']<=1,info
        p.locator('.batchIO').click()
        expect(p.locator('.devModal')).to_contain_text('匯入映射')
        p.keyboard.press('Escape')
        p.fill('.v9Pair input','no-result-v13')
        p.locator('.v9Pair').get_by_text('清除篩選').click()
        expect(p.locator('.hubItems')).to_contain_text('Insert HRSCTL')
        sample('templates-list')
        passed('2E.1')
        p.fill('.v9Pair input','HRSCTL')
        expect(p.locator('.hubItems')).to_contain_text('1 個範本')
        expect(p.locator('.v9Pair pre')).to_contain_text('INSERT INTO')
        p.locator('.hubItems button').first.click()
        p.locator('.v9Pair').get_by_text('最近使用',exact=True).click()
        expect(p.locator('.hubItems')).to_contain_text('Insert HRSCTL')
        sample('templates-search')
        passed('2E.2')
        p.locator('.hubGrip').press('ArrowRight')
        visit('start')
        visit('templates')
        assert p.locator('.v9Pair').evaluate("e=>e.style.getPropertyValue('--hub')")=='42%'
        sample('templates-resize')
        passed('2E.13')
        for width in (1184,944,740,390):
            p.set_viewport_size({'width':width,'height':730})
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            assert p.locator('.v9Pair').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        p.set_viewport_size({'width':1440,'height':900})
        passed('2E.14')
        visit('editor')
        p.fill('#devEditor','select 42 from dual')
        p.locator('.v9Tabs').get_by_text('＋',exact=True).click()
        expect(p.locator('#devEditor')).to_have_value('')
        p.locator('.v9Strip button').first.click()
        expect(p.locator('#devEditor')).to_have_value('select 42 from dual')
        passed('2E.4')
        visit('generator')
        p.evaluate("""()=>document.dispatchEvent(new CustomEvent('odms-generate',{detail:{
          name:'HR_SCHEMA.DEMO',rows:['PARTY_ID','APP_PARTY_ID'].map(n=>[n,'VARCHAR2',80,80,'B',null,null,'N'])}}))""")
        p.select_option('.devDoc [aria-label=布局]',label='Classic')
        expect(p.locator('.compactTarget')).to_be_visible()
        for row in out['workspaceMetrics']:
            p.set_viewport_size(dict(width=row['width'],height=636 if row['width']<1400 else 900))
            row.update(p.evaluate('''()=>{
                const output=document.getElementById('devOutput'),tools=document.querySelector('.dataTools');
                const bounds=output.getBoundingClientRect();
                return {output:Math.round(Math.min(bounds.bottom,innerHeight)-bounds.top),
                    overflow:Math.max(0,tools.scrollWidth-tools.clientWidth)}
            }'''))
            assert row['output']>=50 and row['overflow']<=1,row
        p.locator('.devResize').last.press('ArrowUp')
        p.locator('.devResize').last.dblclick()
        expect(p.locator('.compactTarget')).to_be_visible()
        expect(p.locator('.devResize')).to_have_count(1)
        p.click('.devDoc details summary')
        expect(p.locator('.devResize')).to_have_count(2)
        p.click('.devDoc details summary')
        expect(p.locator('.devResize')).to_have_count(1)
        sample('generator-target')
        passed('2E.5')
        p.locator('.devDoc').get_by_text('貼上資料',exact=True).click()
        p.fill('.devModal textarea',"D82_SAFETY\tD82_VIDEO_FULL\tVIDEO\tS3\tF\t6\t7\t8\t9")
        sample('paste-input')
        modal=p.locator('.devModal')
        modal.get_by_text('匯入',exact=True).click()
        expect(modal).to_contain_text('未映射 7 欄')
        source=modal.locator('[aria-label="來源 APP_PARTY_ID"]')
        source.select_option(index=1)
        expect(modal).to_contain_text('來源欄位重複')
        saved=p.viewport_size
        out['pasteBounds']=[]
        for width,height in [(944,636),(1184,636),(1440,900)]:
            p.set_viewport_size(dict(width=width,height=height))
            measurement=modal.evaluate("""d=>{
                const [head,pair,foot]=d.children, rect=x=>x.getBoundingClientRect();
                const list=pair.querySelectorAll('.mapList')[1], bottom=rect(foot).top;
                list.scrollTop=list.scrollHeight;
                return {width:innerWidth, overlap:Math.max(0,rect(list).bottom-bottom),
                    displacement:Math.abs(rect(foot).top-bottom),inside:rect(foot).bottom<=innerHeight+1&&
                    rect(head).bottom<=rect(pair).top+1&&rect(list.lastElementChild).bottom<=bottom+1,
                    overflow:d.scrollWidth>d.clientWidth+1}
            }""")
            out['pasteBounds'].append(measurement)
            assert measurement['inside'] and not measurement['overflow'] and measurement['overlap']<=1 and measurement['displacement']<=1,measurement
        p.set_viewport_size(saved)
        expect(modal.locator('.sourceHeader')).to_contain_text('資料預覽')
        expect(modal.locator('.conflict')).to_have_count(1)
        sample('paste-conflict')
        source.select_option(index=2)
        apply=modal.get_by_text('套用至資料表',exact=True)
        expect(apply).to_be_disabled()
        modal.locator('input[type=checkbox]').last.check()
        expect(modal.locator('.paired')).to_have_count(2)
        expect(modal.locator('.unpaired')).to_have_count(7)
        modal.locator('input[type=checkbox]').first.check()
        expect(apply).to_be_disabled()
        modal.locator('input[type=checkbox]').first.uncheck()
        modal.locator('input[type=checkbox]').last.check()
        sample('paste-confirm')
        apply.click()
        p.locator('.devDoc').get_by_text('產生 SQL',exact=True).click()
        sql=p.input_value('#devOutput')
        assert 'D82_VIDEO_FULL' in sql and 'S3' not in sql
        sample('generator-output')
        passed('2E.6')
        expect(p.locator('.unmapped')).to_have_count(7)
        p.locator('.pinCol').nth(1).click()
        expect(p.locator('th.pinned')).to_have_count(2)
        p.get_by_text('只看已映射',exact=True).click()
        expect(p.locator('[data-col]')).to_have_count(2)
        sample('generator-columns')
        passed('2E.7')
        p.click('#signal')
        p.select_option('#dbProfile','DEV_READ')
        p.click('#dbTest')
        expect(p.locator('#dbIdentity')).to_be_visible()
        p.click('#dbClose')
        visit('explore')
        db=p.locator('#databaseWorkspace')
        sample('explorer-start')
        db.locator('#menu').click()
        expect(db.locator('#menu')).to_have_attribute('aria-expanded','false')
        sample('explorer-fold')
        db.locator('#menu').click()
        db.locator('#quick').click()
        expect(db.locator('#q')).to_be_focused()
        sample('explorer-search')
        db.locator('#help').click()
        passed('2E.3')
        p.evaluate("""()=>{
            const r=window.responses;
            const item={owner:'HR_SCHEMA',objectName:'P_DEMO',objectType:'PROCEDURE',kind:'PROCEDURE',procedureName:null,objectId:42,subprogramId:1,overload:null};
            r.search={identity:r.test.identity,truncated:true,rows:[item,...Array.from({length:199},(_,i)=>({...item,objectId:100+i,objectName:'M'+i,kind:'FUNCTION'}))]};
            r.arguments={identity:r.test.identity,item,rows:[['P_ID','IN','NUMBER',1,null,'N','HR_SCHEMA',null,'P_DEMO',1,null,null,null,22,null,null]]};
        }""")
        p.click('#signal')
        p.locator('#profileMenu').get_by_text('目前連線',exact=True).click()
        p.locator('#connectionAdvanced').evaluate('e=>e.open=true')
        p.get_by_text('選擇程序',exact=True).click()
        p.evaluate('window.hold=true')
        p.click('#dbFind')
        p.locator('.routineActions').get_by_text('取消搜尋').click()
        p.evaluate('window.hold=false')
        expect(p.locator('#dbApply')).to_be_disabled()
        passed('2E.11')
        p.click('#dbFind')
        entries=p.locator('#dbRoutines button:visible')
        expect(entries).to_have_count(200)
        grip=p.locator('.routineGrip')
        grip.press('Home')
        grip.press('ArrowRight')
        expect(grip).to_have_attribute('aria-valuenow','44')
        grip.dblclick()
        expect(grip).to_have_attribute('aria-valuenow','42')
        p.locator('#dbDialog').get_by_text('最大化',exact=True).click()
        p.locator('#dbDialog').get_by_text('還原',exact=True).click()
        p.locator('#dbRoutines').evaluate('e=>e.scrollTop=e.scrollHeight')
        expect(p.locator('.routinePager')).to_be_in_viewport()
        p.locator('.routineLocal button').click()
        expect(p.locator('.routineFilters')).to_be_hidden()
        p.locator('.routineLocal button').click()
        entries.first.press('ArrowDown')
        expect(entries.nth(1)).to_be_focused()
        p.select_option('[aria-label=程序類型]',label='Procedure')
        expect(entries).to_have_count(1)
        passed('2E.8')
        p.evaluate('responses.search.rows.length=1;responses.search.truncated=false')
        p.locator('.routinePager').get_by_role('button',name='下一頁',exact=True).click()
        assert p.evaluate("requests.filter(r=>r.command==='search').at(-1).payload.offset")==200
        expect(p.locator('.routinePager')).to_contain_text('第 2 頁')
        passed('2E.9')
        entries.first.click()
        expect(p.locator('#dbArguments')).to_contain_text('P_ID')
        expect(p.locator('.routineTools')).to_be_visible()
        p.locator('.routineTabs').get_by_text('Signature').click()
        expect(p.locator('.routineText')).to_contain_text('P_ID IN NUMBER')
        p.locator('.routineTabs').get_by_text('Parameters').click()
        passed('2E.10')
        expect(p.locator('#dbApply')).to_be_in_viewport()
        p.locator('.routineActions').get_by_text('核對映射').click()
        confirm=p.locator('#dbDialog dialog')
        expect(confirm.get_by_text('確認套用')).to_be_disabled()
        confirm.get_by_text('取消').click()
        expect(p.locator('#dbApply')).to_be_enabled()
        passed('2E.12')
        assert not p.evaluate("JSON.stringify(localStorage).includes('D82_VIDEO_FULL')")
        assert p.evaluate("requests.every(m=>!m.command.startsWith('pilot/'))")
        assert len(out['workspaces'])==15
        p.reload()
        visit('generator')
        action('貼上資料')
        modal.locator('textarea').fill('\n'.join(f'X{i}\tY\tZ\tN' for i in range(53)))
        modal.get_by_text('匯入',exact=True).click()
        scroll=p.locator('.sheetScroll')
        scroll.press('PageDown')
        assert scroll.evaluate('e=>e.scrollTop>0')
        scroll.press('End')
        assert scroll.evaluate('e=>e.scrollTop+e.clientHeight>=e.scrollHeight-1')
        scroll.press('Home')
        scroll.hover()
        p.mouse.wheel(0,420)
        for _ in range(40):
            if scroll.evaluate('e=>e.scrollTop>0'):
                break
            p.wait_for_timeout(50)
        else:
            raise AssertionError('Mouse wheel did not scroll the data grid')
        passed('2E.15')
        browser.close()


if __name__=='__main__':
    data={'screens':{},'sizes':[],'passed':[]}
    try:
        exercise(data)
    except Exception as error:
        import traceback
        for frame in traceback.extract_tb(error.__traceback__):
            if Path(frame.filename).name=='visual.py':
                print('VISUAL_LINE',frame.lineno,flush=True)
        raise
    finally:
        Path(sys.argv[1]).write_text(json.dumps(data),encoding='utf-8')
