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
        old = base64.b64decode(json.loads(previous.read_text())[key],validate=True)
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
            p.locator('#side [data-go='+key+']').evaluate('e=>e.click()')
        def snap(key):
            compare(key,p,out['screens'])
        def passed(key):
            assert not errors, errors
            out['passed'].append(key)
            print('PASS',key,flush=True)
        snap('home')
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
        passed('collect')
        visit('results')
        p.click('#bsDemo')
        snap('results')
        p.locator('.bsDialog details summary').first.click()
        p.fill('#bsLabel1','已覆核')
        expect(p.locator('.bsScroll')).to_contain_text('已覆核')
        p.keyboard.press('Escape')
        passed('results')
        p.click('#stage [data-go=s1]')
        p.evaluate("""()=>{setDataset([['ID','NUM'],['DEMO','1'],['DEMO2','2']],'fixture');
           $('proc').value='DEMO.PKG.P_MULTI';
           S.params=[['P_ID','IN','VARCHAR2'],['P_NUM','IN','NUMBER'],['O_RESULT','OUT','NUMBER'],['O_NOTE','OUT','VARCHAR2']].map(p=>buildImportedParam(...p,false));
           S.params.forEach(mapOne);renderMap();invalidate()}""")
        assert p.locator('.bsMap select').count()==p.locator('.bsMap [id^=bsLog]').count()==2
        assert p.evaluate("""async()=>{const t=templateData();t.version=1;
          t.params.forEach(p=>{delete p.anchor;delete p.returnValue});
          return await loadTemplate(new Blob([JSON.stringify(t)]),true)&&!$('targetEnv').value&&!validate(1).errorCount}""")
        assert p.evaluate("""()=>{S.params[0].mode='IN OUT';S.params[3].type='SYS_REFCURSOR';
          S.params=S.params.slice();renderMap();invalidate();return !validate(1).errorCount}""")
        expect(p.locator('.bsMap')).to_contain_text('游標預覽')
        expect(p.locator('.bsModes button').last).to_have_attribute('aria-pressed','true')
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
                  for(const b of buttons){
                    if(b.scrollWidth>b.clientWidth+3)a.push('文字截斷 '+b.innerText.slice(0,16));
                    if(b.closest('.batchActions')&&b.getBoundingClientRect().bottom>innerHeight+2)a.push('底列超出視窗')
                  }
                  const rects=buttons.filter(x=>x.closest('.batchActions,.bsModes')).map(x=>x.getBoundingClientRect());
                  if(rects.some((r,i)=>rects.slice(i+1).some(t=>r.left<t.right-2&&t.left<r.right-2&&r.top<t.bottom-2&&t.top<r.bottom-2)))a.push('按鈕重疊');
                  return [...new Set(a)]}""")
                out['sizes'].append([width,height,scale,target,issues])
        assert not any('頁面溢出' in x[-1] or '按鈕重疊' in x[-1] for x in out['sizes'])
        passed('layout')
        browser.close()


if __name__=='__main__':
    data={'screens':{},'sizes':[],'passed':[]}
    try:
        exercise(data)
    finally:
        Path(sys.argv[1]).write_text(json.dumps(data),encoding='utf-8')
