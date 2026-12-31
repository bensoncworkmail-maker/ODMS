"""Real Chromium with mock WebView2 host; NOT a native host or Oracle integration test."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json, os, re
root=Path(__file__).resolve().parents[1]/'src/ODMS.WebUI/dist/desktop'
from desktop_fixture import mock, profile, identity, responses
with sync_playwright() as pw:
    opts={'args':['--no-sandbox']}; chromium=os.environ.get('ODMS_CHROMIUM') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)
    if chromium:opts['executable_path']=chromium
    b=pw.chromium.launch(**opts);page=b.new_page(viewport={'width':1440,'height':900});errors=[];external=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
    page.add_init_script(mock)
    def route(r):
        path=r.request.url.removeprefix('https://odms.local/')
        if path not in [p.name for p in root.iterdir() if p.is_file()]:external.append(r.request.url);r.abort();return
        r.fulfill(path=root/path,content_type='text/html' if path.endswith('.html') else 'text/javascript' if path.endswith('.js') else 'text/css')
    page.route('**/*',route)
    # The authoring sandbox blocks even intercepted navigation. A test-only inline copy
    # exercises the same module bodies and CSS; it is not evidence of CSP/origin enforcement.
    if os.environ.get('ODMS_TEST_INLINE')=='1':
        text=(root/'index.html').read_text(encoding='utf-8')
        assert "script-src 'self'" in text and "connect-src 'none'" in text
        import hashlib,base64
        def csp_hash(body):
            return "'sha256-"+base64.b64encode(hashlib.sha256(body.encode()).digest()).decode()+"'"
        text=text.replace('<link rel="stylesheet" href="styles.css">','<style>'+ (root/'styles.css').read_text(encoding='utf-8')+'</style>')
        def inline(m):
            code=(root/m[1]).read_text(encoding='utf-8').replace("location.origin==='https://odms.local'","true")
            return '<script>'+code+'</script>'
        text=re.sub(r'<script src="([^"]+)"></script>',inline,text)
        inline_document=text.replace('<script>','<script>'+mock+"{const m=Object.create(null);Object.defineProperties(m,{getItem:{value:k=>m[k]??null},setItem:{value:(k,v)=>m[k]=String(v)},removeItem:{value:k=>delete m[k]}});Object.defineProperty(window,'localStorage',{value:m});}"+"if(!crypto.randomUUID){let n=0;crypto.randomUUID=()=>('00000000-0000-4000-8000-'+String(++n).padStart(12,'0'));}</script><script>",1)
        for tag in ('script','style'):
            bodies=re.findall('<'+tag+'>(.*?)</'+tag+'>',inline_document,re.S)
            inline_document=inline_document.replace(tag+"-src 'self'",tag+"-src "+' '.join(map(csp_hash,bodies)))
        page.set_content(inline_document)
        print('NOTE mock inline harness; production origin/CSP and external asset loading NOT RUN')
    else:
        page.goto('https://odms.local/index.html')
    page.click('#tools28');page.click('#menu28 [data-page=about]')
    expect(page.locator('#releaseHistory')).to_be_visible()
    page.click('#aboutClose')
    page.evaluate("""()=>window.chrome.webview.emitVersion({buildRevision:'abc123456def',
        hostVersion:document.getElementById('aboutDialog').dataset.version,showAbout:true})""")
    expect(page.locator('#versionSummary')).to_contain_text('Build abc123456def')
    expect(page.locator('#versionWarning')).to_be_hidden()
    page.evaluate("()=>window.chrome.webview.emitVersion({buildRevision:'unknown',hostVersion:'old'})")
    expect(page.locator('#versionWarning')).to_be_visible()
    page.keyboard.press('Escape')
    expect(page.locator('#aboutDialog')).to_be_hidden()
    print('PASS Desktop version, host revision, mismatch and history')
    # Unified Workspace: local documents must not talk to the bridge.
    before=page.evaluate('requests.length')
    page.click('#side [data-go=generator]')
    def dev_click(label):
        page.locator('.devDoc').get_by_role('button',name=label,exact=True).first.click(timeout=4000)
    def paste_rows(text):
        dev_click('貼上資料')
        page.fill('.devModal textarea',text)
        page.locator('.devModal').get_by_role('button',name='匯入',exact=True).click()
    def accept_mapping():
        dialog=page.locator('.devModal')
        apply=dialog.get_by_text('套用至資料表',exact=True)
        expect(apply).to_be_disabled()
        dialog.get_by_text('已核對映射',exact=False).locator('input').check()
        apply.click()
    paste_rows("000323\tTEST\tA\tO'Brien\n000324\tTEST\tB\t中文")
    page.keyboard.press('Control+Enter')
    result=page.input_value('#devOutput')
    assert "O''Brien" in result and "'000323'" in result and '中文' in result, result
    expect(page.locator('.sheetScroll th button').first).to_contain_text('{0}')
    assert '{0}' in page.input_value('#devTpl')
    page.locator('[aria-label="佔位符"]').first.select_option(index=1)
    assert '{A}' in page.input_value('#devTpl')
    page.locator('[aria-label="佔位符"]').first.select_option(index=2)
    expect(page.locator('#devTpl')).to_have_value(re.compile(r'\{ORGAN_ID\}'))
    dev_click('產生 SQL')
    page.click('#side [data-go=audit]')
    page.click('#side [data-go=generator]')
    assert result==page.input_value('#devOutput')
    dev_click('SQL Builder')
    page.select_option('.devDoc [aria-label="SQL 類型"]',label='DELETE')
    dev_click('產生 SQL')
    expect(page.locator('.devNotice')).to_contain_text('WHERE')
    assert not page.input_value('#devOutput')
    dev_click('欄位設定')
    page.locator('.devModal input[type=checkbox]').first.check()
    page.locator('.devModal').get_by_text('套用',exact=True).click()
    for op in ['INSERT','UPDATE','MERGE','SELECT','DELETE']:
        page.select_option('.devDoc [aria-label="SQL 類型"]',label=op)
        dev_click('產生 SQL')
        assert page.input_value('#devOutput').startswith(op)
    dev_click('格式化')
    with page.expect_download() as draft:
        dev_click('下載')
    assert 'WHERE' in draft.value.path().read_text(encoding='utf-8-sig')
    dev_click('草稿')
    expect(page.locator('#devEditor')).to_have_value(re.compile('WHERE'))
    assert page.evaluate('requests.length')==before
    assert not page.evaluate("""Object.keys(localStorage).some(k=>localStorage.getItem(k).includes('000323'))""")
    print('PASS Unified Workspace template escaping, tabs, five builders, draft, no native requests')
    page.click('#side [data-go=start]')
    expect(page.locator('#liveRows')).to_contain_text('尚未匯入')
    page.set_viewport_size({'width':560,'height':780})
    page.click('#navBtn')
    expect(page.locator('#side')).to_be_visible()
    page.click('#side [data-go=audit]')
    expect(page.locator('#side')).to_be_hidden()
    page.set_viewport_size({'width':1440,'height':900})
    expect(page.locator('#stage')).to_contain_text('比對前後 CSV')
    page.click('#tools28');page.click('#menu28 [data-page=settings]')
    expect(page.locator('#menu28')).to_contain_text('Profile Manager')
    page.keyboard.press('Escape')
    page.keyboard.press('Control+k')
    page.fill('#findCommand','匯入與選取')
    page.press('#findCommand','Enter')
    expect(page.locator('#signal')).to_be_visible();expect(page.locator('#data')).to_be_visible();expect(page.locator('#procedure')).to_be_hidden();
    page.click('#stage [data-go=s1]');expect(page.locator('#procedure')).to_be_visible();expect(page.locator('#data')).to_be_hidden();page.click('#stage [data-go=s2]');expect(page.locator('#policy')).to_be_visible();page.click('#stage [data-go=s0]');
    page.click('#navBtn');assert page.locator('body').evaluate("b=>b.classList.contains('rail-collapsed')");page.click('#navBtn');
    page.select_option('[aria-label=批次布局]',label='並排檢視')
    page.click('#intro [data-go=split]');expect(page.locator('#desktopDockContent')).to_be_hidden();page.click('#intro [data-go=split]');expect(page.locator('#output')).to_be_visible();
    page.locator('#desktopSplitter').focus();page.keyboard.press('ArrowLeft');assert page.locator('#desktopSplitter').get_attribute('aria-valuenow')=='40';page.keyboard.press('Home');assert page.locator('#desktopSplitter').get_attribute('aria-valuenow')=='30';
    page.click('#dockTab-validation');expect(page.locator('#validation')).to_be_visible();page.keyboard.press('ArrowRight');expect(page.locator('#verify')).to_be_visible();
    print('PASS independent workspace, keyboard tabs, dock resize/collapse and rail')
    page.click('#intro [data-go=split]')
    page.click('#stage [data-go=s3]')
    expect(page.locator('#desktopDockContent')).to_be_visible()
    page.click('#stage [data-go=s0]')
    expect(page.locator('main>.right')).to_be_hidden()
    assert page.evaluate("JSON.parse(localStorage.getItem('odms.desktop.layout.v1')).dock")
    page.click('#intro [data-go=split]')
    page.click('#sampleBtn');page.click('#genBtn');page.check('#reviewMapping');page.check('#reviewTransaction');page.click('#approveGenerate');assert 'ROLLBACK TO' in page.input_value('#sql');expect(page.locator('#output')).to_be_visible();print('PASS desktop module bodies and existing SQL workflow')
    # Headless Chromium may omit the chrome namespace. Require a working mock before UI assertions.
    assert page.evaluate("typeof window.chrome?.webview?.postMessage === 'function' && !!nativeHost"), errors
    page.click('#side [data-go=start]')
    expect(page.locator('#liveRows input:checked')).to_have_count(3)
    page.click('#liveRows input >> nth=0')
    page.click('#side [data-go=batch]')
    expect(page.locator('#selCount')).to_have_text('2')
    assert page.input_value('#sql')==''
    page.click('#stage [data-go=s0]');page.click('#allRows')
    page.click('#signal')
    expect(page.locator('#dbDialog')).to_be_visible()
    assert page.evaluate("requests.some(r=>r.command==='profiles')"), errors
    expect(page.locator('#dbProfile option')).to_have_count(2)
    assert page.locator('#dbEnterprise').is_hidden();page.fill('#desktopProfileSearch','not matched');assert page.input_value('#dbProfile')=='DEV_READ';page.fill('#desktopProfileSearch','dev');expect(page.locator('#dbProfile option')).to_have_count(2);page.select_option('#dbProfile','DEV_READ');expect(page.locator('#desktopProfileSummary')).to_contain_text('DEV_READ');page.fill('#desktopProfileSearch','not matched');assert page.input_value('#dbProfile')=='DEV_READ';expect(page.locator('#desktopProfileSummary')).to_contain_text('尚未驗證');page.fill('#desktopProfileSearch','');page.click('#dbTest');expect(page.locator('#dbIdentity')).to_contain_text('DEV');page.locator('#connectionAdvanced').evaluate('e=>e.open=true');page.click('#objectJumpInside');expect(page.locator('#dbDialog')).to_be_hidden();expect(page.locator('#desktopObjectPage')).to_be_visible();assert page.locator('#dbObjectCard').evaluate("e=>!e.closest('dialog')");expect(page.locator('#objectPageIdentity')).to_contain_text('已連線');page.click('#dbObjectFind');expect(page.locator('#dbObjects')).to_contain_text('F_STAFF');page.click('#dbObjects button');expect(page.locator('#dbColumns')).to_contain_text('STAFF_ID');expect(page.locator('#objectTab-constraints')).to_be_visible();page.fill('#objectDetailFilter','not found');expect(page.locator('#dbColumns')).to_contain_text('沒有符合');page.fill('#objectDetailFilter','');expect(page.locator('#dbColumns')).to_contain_text('STAFF_ID');assert page.evaluate('requests.every(r=>Object.keys(r).sort().join()===\'command,id,payload\'&&!JSON.stringify(r).includes(\'password\'))');print('PASS profiles, verified identity, objects, no credential or HTTP transport')
    page.evaluate("""()=>{
        window.aiFixture=m=>{
          if(m.command!=='structure')return responses[m.command];
          const column=(n,t,pk)=>[n,t,'32','32','C',null,null,'N','1','NO','NO','NO',null,pk,null];
          return {...responses.structure,rows:[column('STAFF_ID','VARCHAR2','1'),column('SEQ_NO','NUMBER','2'),column('LABEL','VARCHAR2',null)]};
        }
    }""")
    page.click('#side [data-go=explore]')
    explorer=page.locator('#databaseWorkspace')
    expect(explorer.locator('#bottom')).to_have_class(re.compile('closed'))
    explorer.get_by_text('TABLE',exact=True).first.click()
    explorer.locator('.node').first.click(button='right')
    explorer.get_by_text('產生 SQL',exact=True).click()
    paste_rows("001\t2\tTest")
    page.select_option('.devDoc [aria-label="SQL 類型"]',label='UPDATE')
    dev_click('產生 SQL')
    assert "WHERE STAFF_ID = '001' AND SEQ_NO = 2" in page.input_value('#devOutput')
    paste_rows("001\t2\tA\n001\t2\tB")
    dev_click('產生 SQL')
    expect(page.locator('.devNotice')).to_contain_text('重複')
    assert not page.input_value('#devOutput')
    print('PASS metadata-assisted composite keys and duplicate refusal')
    page.evaluate("delete window.aiFixture")
    page.click('#side [data-go=explore]')
    explorer.locator('#filter').press('Enter')
    explorer.locator('#toggle').click()
    explorer.locator('#help').click()
    page.evaluate("""()=>{
      window.aiFixture=m=>{
        const p=m.payload,base={identity:responses.test.identity,owner:p.owner,offset:p.offset,hasMore:false,limitReached:false};
        const table=['F_STAFF','TABLE','VALID','123',null,null,null],pkg=['PKG_SAMPLE','PACKAGE BODY','VALID','456',null,null,null];
        if(m.command==='catalog')return {...base,rows:p.searchMode==='source'?[[...pkg,'102','-- <img> SAMPLE']]:[table]};
        if(m.command==='structure'&&p.section==='relationships')return {...base,item:table,section:p.section,
          sections:['columns','relationships'],headers:['Child','FK','Parent','PK'],rows:[['CHILD','EMP_ID','F_STAFF','ID']]};
        if(m.command==='structure')return {...base,item:p.objectId===123?table:pkg,
          sections:p.objectId===123?['columns','constraints','indexes','triggers','properties','dependencies','dependents','partitions','subpartitions','relationships','ddl']:[p.section],section:p.section,
          headers:['Column'],rows:p.section==='source'?[[String(p.offset+1),'PROCEDURE SAMPLE IS'],[String(p.offset+2),'-- <img> SAMPLE']]:[['STAFF_ID']]};
      };
    }""")
    page.click('#tools28');page.click('#menu28 [data-page=dev]');page.get_by_role('button',name='開啟物件樹',exact=True).click()
    db=page.locator('#databaseWorkspace')
    # Delay a synthetic catalog response and verify local feedback and cancellation.
    view=db.locator('summary').filter(has_text='VIEW').first
    page.evaluate('window.hold=true')
    view.click()
    expect(view.locator('.tree-loading')).to_be_visible()
    expect(db.locator('[aria-busy=true]')).to_have_count(1)
    pending=page.evaluate('requests.length')
    view.click()
    view.click()
    assert page.evaluate('requests.length')==pending
    db.get_by_text('TABLE',exact=True).first.click(timeout=3000)
    expect(db.locator('.tree-retry')).to_be_visible()
    db.locator('#help').click()
    expect(db.locator('.tree-loading')).to_have_count(0)
    assert page.evaluate("requests.at(-1).command==='cancel'")
    page.evaluate('window.hold=false')
    page.click('#tools28');page.click('#menu28 [data-page=dev]');page.get_by_role('button',name='開啟物件樹',exact=True).click()
    db.locator('.tree-retry').click()
    expect(db.locator('.tree-loading,.tree-retry,[aria-busy=true]')).to_have_count(0)
    # Hold the next host message until the indicator has actually been observed.
    page.evaluate("""()=>{
        const host=window.chrome.webview, send=host.postMessage;
        host.postMessage=m=>{
            if(!window.delayNext||['cancel','disconnect'].includes(m.command))return send(m);
            window.delayNext=false;
            window.releaseRead=()=>send(m);
        };
        window.delayNext=true;
    }""")
    def check_progress(panel,status,text):
        expect(db.locator(panel)).to_have_attribute('aria-busy','true')
        expect(db.locator(status)).to_be_visible()
        expect(db.locator(status)).to_contain_text(text)
        page.evaluate('window.releaseRead()')
        expect(db.locator(panel+'[aria-busy=true]')).to_have_count(0)
    db.locator('.node').first.click()
    check_progress('#viewer','#viewStatus','物件開啟中')
    for en,zh in zip('Columns Constraints Indexes Triggers Properties Dependencies Dependents Partitions Subpartitions Relationships DDL'.split(),
                     '欄位 約束 索引 觸發器 屬性 依賴 被引用 分割區 子分割區 關聯 資料定義語言'.split()):
        expect(db.locator('.tools').get_by_text(en,exact=True)).to_have_attribute('title',zh)
    expect(db.get_by_text('建立快照',exact=True)).to_be_visible()
    expect(db.get_by_text('加入比較',exact=True)).to_be_visible()
    size=page.viewport_size
    page.set_viewport_size({'width':820,'height':670})
    expect(db.locator('.tools').get_by_text('DDL',exact=True)).to_have_css('white-space','nowrap')
    assert db.locator('.tools').first.evaluate("e=>e.scrollWidth>e.clientWidth&&getComputedStyle(e).overflowX==='auto'")
    page.set_viewport_size(size)
    print('PASS RC14 eleven English detail tabs, Traditional Chinese tooltips and actions')
    expect(db.locator('#page')).to_contain_text('STAFF_ID')
    assert db.locator('#page td').first.evaluate("x=>getComputedStyle(x).position==='sticky'")
    assert db.locator('#page th .resize').first.evaluate("x=>getComputedStyle(x).resize==='horizontal'")
    db.locator('.node').first.click(button='right')
    db.get_by_text('ER 關聯圖',exact=True).click()
    expect(db.locator('#page .branches button')).to_have_text(['CHILD.EMP_ID','F_STAFF.ID'])
    db.locator('#page .branches button').last.click()
    db.locator('.tools').get_by_text('Columns',exact=True).click()
    expect(db.locator('#page')).to_contain_text('STAFF_ID')
    print('PASS RC18 ER edges and parent definition')
    db.locator('.node').first.click(button='right')
    db.get_by_text('影響分析',exact=True).click()
    expect(db.locator('.pop pre')).to_contain_text('STAFF_ID')
    with page.expect_download() as impact:
        db.get_by_text('匯出報告',exact=True).click()
    assert 'F_STAFF' in impact.value.path().read_text(encoding='utf-8-sig')
    db.locator('.pop button').first.click()
    db.locator('.node').first.click(button='right')
    db.get_by_text('依賴樹',exact=True).click()
    expect(db.locator('.pop .branches')).to_contain_text('STAFF_ID')
    db.locator('.pop button').first.click()
    db.locator('.node').first.click(button='right')
    db.get_by_text('尋找引用',exact=True).click()
    expect(db.locator('#q')).to_have_value('F_STAFF')
    expect(db.locator('#results button')).to_have_count(1)
    print('PASS Explorer impact export, dependencies, reference search and sticky first column')
    db.locator('#q').fill('SAMPLE')
    db.locator('#kind').select_option(label='原始碼')
    page.evaluate('window.delayNext=true')
    db.locator('#q').press('Enter')
    expect(db.locator('#count.tree-loading')).to_be_visible()
    db.locator('#q').fill('CHANGED')
    page.evaluate('window.releaseRead()')
    expect(db.locator('#results button,#count.tree-loading,[aria-busy=true]')).to_have_count(0)
    db.locator('#q').fill('SAMPLE')
    page.evaluate('window.delayNext=true')
    db.locator('#q').press('Enter')
    check_progress('#results','#count.tree-loading','搜尋中')
    page.evaluate('window.delayNext=true')
    db.locator('#results button').click(timeout=4000)
    check_progress('#viewer','#viewStatus','原始碼載入中')
    expect(db.locator('#viewStatus')).to_be_hidden()
    db.locator('#x').focus()
    page.keyboard.press('ArrowRight')
    tree_width=db.locator('aside').evaluate('e=>e.offsetWidth')
    for width in (1440,900,560):
        page.set_viewport_size({'width':width,'height':820})
        if db.locator('#menu').get_attribute('aria-expanded')=='false':
            db.locator('#menu').click()
        before=db.locator('section').evaluate('e=>e.offsetWidth')
        db.locator('#menu').click()
        expect(db.locator('#menu')).to_have_attribute('aria-expanded','false')
        assert db.locator('section').evaluate('e=>e.offsetWidth')>=width-2
        expect(db.locator('#results button')).to_have_count(1)
        expect(db.locator('.tab')).to_have_count(2)
        db.locator('#menu').click()
        assert db.locator('section').evaluate('e=>e.offsetWidth')==before
    page.set_viewport_size({'width':1440,'height':900})
    assert db.locator('aside').evaluate('e=>e.offsetWidth')==tree_width
    expect(db.locator('#L102.target')).to_contain_text('<img>')
    assert db.locator('img').count()==0
    expect(db.locator('.tab')).to_have_count(2)
    db.locator('#go').fill('1')
    page.evaluate('window.delayNext=true')
    db.locator('#go').press('Enter')
    check_progress('#viewer','#viewStatus','第 1 頁')
    expect(db.locator('#L1.target')).to_contain_text('PROCEDURE')
    db.locator('#needle').fill('NOT_FOUND')
    db.get_by_text('到定義',exact=True).click()
    expect(db.locator('.pop')).to_contain_text('查無定義')
    db.locator('.pop button').first.click()
    db.locator('#needle').fill('sample')
    expect(db.locator('#code mark')).to_have_count(2)
    db.locator('#needle').fill('F_STAFF')
    db.get_by_text('到定義',exact=True).click()
    expect(db.locator('#page')).to_contain_text('STAFF_ID')
    for arrow,name in [('←','PKG_SAMPLE'),('→','F_STAFF'),('←','PKG_SAMPLE')]:
        db.get_by_text(arrow,exact=True).first.click()
        expect(db.locator('.tab.active')).to_contain_text(name)
        expect(db.locator('#viewer[aria-busy=true]')).to_have_count(0)
    print('PASS RC18 definition and back forward trail')
    db.get_by_text('固定',exact=True).click()
    expect(db.locator('.tab.active button').last).to_be_disabled()
    tabs=db.locator('.tab')
    saved=tabs.all_inner_texts()
    for order in [saved[::-1],saved]:
        tabs.first.dispatch_event('dragstart')
        tabs.last.dispatch_event('drop')
        assert tabs.all_inner_texts()==order
    db.get_by_text('取消固定',exact=True).click()
    expect(db.locator('.tab.active button').last).to_be_enabled()
    db.locator('.tab').first.locator('button').first.click()
    expect(db.locator('#page')).to_contain_text('STAFF_ID')
    db.locator('.tab.active button').last.click()
    expect(db.locator('.tab')).to_have_count(1)
    db.get_by_text('重開分頁').click()
    expect(db.locator('.tab')).to_have_count(2)
    db.locator('#help').click()
    page.click('#tools28');page.click('#menu28 [data-page=dev]');page.get_by_role('button',name='開啟物件樹',exact=True).click()
    expect(db.locator('.tab')).to_have_count(2)
    page.evaluate('window.delayNext=true')
    db.locator('#results button').click()
    expect(db.locator('#viewStatus')).to_be_visible()
    db.locator('#help').click()
    page.evaluate('window.releaseRead()')
    page.click('#tools28');page.click('#menu28 [data-page=dev]');page.get_by_role('button',name='開啟物件樹',exact=True).click()
    expect(db.locator('.tree-loading,[aria-busy=true]')).to_have_count(0)
    expect(db.locator('#results button')).to_have_count(1)
    expect(db.locator('#page')).to_contain_text('STAFF_ID')
    db.locator('#help').click()
    page.evaluate("delete window.aiFixture")
    print('PASS object/source/line and global search progress, late reply discarded')
    print('PASS Database Explorer tree, source search, cross-page navigation, escaping, tabs and reopen')
    page.click('#side [data-go=browse]');page.get_by_role('button',name='進階物件清單',exact=True).click()
    page.click('#objectFavorite');expect(page.locator('#objectFavorite')).to_contain_text('已收藏');assert page.locator('#objectShortcuts optgroup[label=收藏] option').count()==1
    page.check('#objectRememberFavorites');assert page.evaluate("JSON.parse(localStorage.getItem('odms.object.bookmarks.v1'))['A'.repeat(64)]")==[['HR_SCHEMA','F_STAFF','TABLE',None]]
    page.locator('.object-compare-tools summary').click();page.click('#objectCompareBase');expect(page.locator('.object-compare-output')).to_contain_text('F_STAFF');page.click('#objectCompare');expect(page.locator('.object-compare-output')).to_contain_text('新增 / 變更後：0');expect(page.locator('#objectDiffPanel')).to_contain_text('沒有差異');assert page.evaluate("objectMetadataDiff([['A'],['A'],['B']],[['A'],['C']])") == {'removed':[['A'],['B']],'added':[['C']]}
    page.click('#objectCompareClear');page.locator('.object-compare-tools summary').click()
    page.evaluate("()=>{window.initialStructure=structuredClone(responses.structure);responses.structure.sections.push('ddl','relationships');}");page.click('#objectRefreshDetail');expect(page.locator('#objectTab-ddl')).to_be_visible()
    page.evaluate("()=>{responses.structure.section='ddl';responses.structure.headers=['DDL'];responses.structure.rows=[['CREATE TABLE X (ID NUMBER)']];responses.structure.ddlStatus='collected';}");page.click('#objectTab-ddl');expect(page.locator('#dbColumns')).to_contain_text('CREATE TABLE X');expect(page.locator('#objectSaveDDL')).to_be_enabled();page.click('#objectOpenCode');expect(page.locator('#objectSqlEditor')).to_be_visible();assert page.input_value('#objectSqlText')=='CREATE TABLE X (ID NUMBER)';page.fill('#objectSqlText','CREATE TABLE X (ID VARCHAR2(20))');page.click('#objectSqlCompare');expect(page.locator('#objectSqlEditor .object-diff-added')).to_contain_text('VARCHAR2(20)');page.click('#objectSqlRestore');assert page.input_value('#objectSqlText')=='CREATE TABLE X (ID NUMBER)';page.click('#objectSqlClose');expect(page.locator('#objectSqlEditor')).to_be_hidden();assert page.input_value('#objectSqlText')=='';assert page.evaluate("objectLineDiff('A\\nB\\nC','A\\nX\\nC')")=={'removed':['2  − B'],'added':['2  + X'],'limited':False}
    page.evaluate("()=>{responses.structure.rows=[];responses.structure.limitReached=true;responses.structure.ddlStatus='size_limit';}");page.click('#objectRefreshDetail');expect(page.locator('#dbColumns')).to_contain_text('超過安全大小上限');expect(page.locator('#objectSaveDDL')).to_be_disabled()
    page.evaluate("()=>{responses.structure.section='relationships';responses.structure.headers=['Child table','Child column','Parent table','Parent column','Foreign key','Position','Status'];responses.structure.rows=[['CHILD','ID','PARENT','ID','FK_TEST','1','ENABLED']];responses.structure.limitReached=false;}");page.click('#objectTab-relationships');expect(page.locator('.object-relations')).to_contain_text('CHILD.ID');expect(page.locator('.object-relations')).to_contain_text('PARENT.ID');page.evaluate("()=>{responses.structure=window.initialStructure;}");page.click('#objectTab-columns');expect(page.locator('#dbColumns')).to_contain_text('STAFF_ID');print('PASS favorites, recent, exact comparison, FK relationships and DDL view/oversize (mock)')
    if os.environ.get('ODMS_TEST_SCREENSHOTS'):page.screenshot(path=str(Path(os.environ['ODMS_TEST_SCREENSHOTS'])/'object.png'),full_page=True)

    # Server pagination and structured sections, including source text as inert text.
    table_row=['F_STAFF','TABLE','VALID','123',None,'2026-01-01','2026-01-02']
    page.evaluate("rows=>{responses.catalog.rows=rows;responses.catalog.hasMore=true}",[table_row]+[[f'F_TABLE_{i:03}','TABLE','VALID',str(1000+i),None,None,None] for i in range(99)])
    page.click('#objectKind1');expect(page.locator('#objectNext')).to_be_enabled();assert page.evaluate("requests.at(-1).payload.objectType==='TABLE'&&requests.at(-1).payload.offset===0")
    package_row=['PKG_SAMPLE','PACKAGE BODY','VALID','456',None,None,None]
    page.evaluate("row=>{responses.catalog.rows=[row];responses.catalog.offset=100;responses.catalog.hasMore=false}",package_row)
    page.click('#objectNext');expect(page.locator('#dbObjects')).to_contain_text('PKG_SAMPLE');assert page.evaluate("requests.at(-1).payload.offset===100");expect(page.locator('#objectPrev')).to_be_enabled();expect(page.locator('#objectNext')).to_be_disabled()
    page.evaluate("row=>{responses.structure.item=row;responses.structure.section='source';responses.structure.sections=['source','dependencies','dependents'];responses.structure.headers=['Line','Source'];responses.structure.rows=[['1','<img src=x onerror=alert(1)>'],['2','END;']];}",package_row)
    page.click('#dbObjects button');expect(page.locator('#dbColumns')).to_contain_text('<img src=x onerror=alert(1)>');assert page.locator('#dbColumns img').count()==0;expect(page.locator('#objectCopyDetails')).to_be_enabled();expect(page.locator('#objectRoutine')).to_be_disabled()
    page.evaluate("()=>{responses.structure.rows=[['OTHER_TABLE','TABLE','HARD']];responses.structure.headers=['Object','Type','Dependency'];responses.structure.section='dependencies'}")
    page.click('#objectTab-dependencies');expect(page.locator('#dbColumns')).to_contain_text('OTHER_TABLE');assert page.evaluate("requests.at(-1).payload.section==='dependencies'")
    page.fill('#dbObjectQuery','PKG');expect(page.locator('#objectCopyName')).to_be_disabled();expect(page.locator('#dbColumns')).to_be_empty();assert page.locator('#dbObjects').inner_text()==''
    page.evaluate("row=>{responses.catalog.rows=[row];responses.catalog.offset=0;responses.catalog.hasMore=false}",table_row)
    page.click('#objectClear');expect(page.locator('#dbObjects')).to_contain_text('F_STAFF');assert page.evaluate("requests.at(-1).payload.query===''&&requests.at(-1).payload.objectType===''&&requests.at(-1).payload.offset===0")
    # Independent workspace and local overflow on smaller desktop.
    page.set_viewport_size({'width':900,'height':620});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2');assert page.locator('#dbObjects table').evaluate("t=>getComputedStyle(t.querySelector('td:nth-child(2)')).whiteSpace==='nowrap'");page.set_viewport_size({'width':1440,'height':900})
    assert page.evaluate("requests.filter(r=>r.command==='test').length===1");page.locator('.object-resizer').focus();page.keyboard.press('ArrowRight');assert page.locator('.object-resizer').get_attribute('aria-valuenow')=='36';print('PASS catalog pagination, quick filters, structure section routing, inert source, filter reset and responsive independent workspace')
    n=page.evaluate('requests.length');assert page.evaluate("odmsNativeRequest('pilot/run',{},new AbortController().signal).then(r=>r.status)")==403;assert page.evaluate("odmsNativeRequest('profiles/save',{},new AbortController().signal).then(r=>r.status)")==403;assert page.evaluate('requests.length')==n;print('PASS unsupported bridge command and policy mutation blocked client-side')
    page.evaluate("window.nextError='BUSY'");page.click('#dbObjectFind');expect(page.locator('#objectPageStatus')).to_contain_text('上一個請求');expect(page.locator('#objectPageIdentity')).to_contain_text('已連線');expect(page.locator('#dbObjectFind')).to_be_enabled();print('PASS busy response preserves verified session, no automatic retry');page.evaluate('window.hold=true');page.click('#dbObjectFind');expect(page.locator('#dbObjectFind')).to_be_disabled();expect(page.locator('#objectPageStatus')).to_contain_text('處理唯讀');page.click('#objectPageDisconnect');expect(page.locator('#objectPageEmpty')).to_be_visible();assert page.evaluate("requests.at(-1).command==='disconnect'&&requests.at(-2).command==='cancel'&&requests.at(-2).id===requests.at(-3).id");assert page.locator('#dbIdentity').is_hidden();assert page.locator('#dbObjects').inner_text()=='';assert page.locator('#objectShortcuts optgroup[label=收藏] option').count()==0;print('PASS cancellation and cleared stale results')
    expect(db.locator('#shell')).to_have_count(0)
    page.evaluate('window.hold=false');page.click('#objectPageConnection');page.select_option('#dbProfile','DEV_READ');page.click('#dbTest');expect(page.locator('#dbIdentity')).to_contain_text('DEV');page.locator('#connectionAdvanced').evaluate('e=>e.open=true');page.click('#objectJumpInside');expect(page.locator('#dbDialog')).to_be_hidden();expect(page.locator('#objectRememberFavorites')).to_be_checked();assert page.locator('#objectShortcuts optgroup[label=收藏] option').count()==1;page.click('#objectSqlScratch');page.fill('#objectSqlText','SELECT 1 FROM DUAL');page.evaluate("window.chrome.webview.emitExpiry()");expect(page.locator('#objectSqlEditor')).to_be_hidden();assert page.input_value('#objectSqlText')=='';expect(page.locator('#objectPageEmpty')).to_be_visible();expect(page.locator('#objectPageStatus')).to_contain_text('逾時');print('PASS expiry notification clears workspace and requires reconnect');page.click('#side [data-go=batch]');page.click('#stage [data-go=s0]');expect(page.locator('#desktopObjectPage')).to_be_hidden();expect(page.locator('#data')).to_be_visible();page.set_viewport_size({'width':1280,'height':720});assert page.evaluate('document.documentElement.scrollWidth===innerWidth');page.set_viewport_size({'width':900,'height':620});assert page.evaluate('document.documentElement.scrollWidth===innerWidth');assert not errors,errors;assert not external,external;print('PASS desktop 1440/1280/900 widths, no external HTTP, no JS errors')
    # AI Context: same authorized bridge, synthetic metadata pages only. Capture local download bytes,
    # not evidence of WPF native save/clipboard integration.
    page.set_viewport_size({'width':1440,'height':900});page.click('#signal');page.select_option('#dbProfile','DEV_READ');page.click('#dbTest');expect(page.locator('#dbIdentity')).to_contain_text('DEV');page.locator('#connectionAdvanced').evaluate('e=>e.open=true');page.click('#objectJumpInside')
    page.evaluate("""()=>{
      const table=['F_STAFF','TABLE','VALID','123',null,'2026-01-01','2026-01-02'], pkg=['PKG_SAMPLE','PACKAGE','VALID','456',null,null,null],body=['PKG_SAMPLE','PACKAGE BODY','VALID','457',null,null,null],related=['OTHER_TABLE','TABLE','VALID','789',null,null,null];
      const identity=responses.test.identity;window.aiSecret=false;window.aiFixture=m=>{const p=m.payload,base={identity,owner:p.owner,offset:p.offset,hasMore:false,limitReached:false};
        if(m.command==='catalog')return {...base,rows:p.objectType==='PACKAGE BODY'?[body]:p.query==='OTHER_TABLE'?[related]:[table,pkg]};
        if(m.command==='structure'){const item=[table,pkg,body,related].find(r=>Number(r[3])===p.objectId),section=p.section,sections=item[1]==='TABLE'?['columns','dependencies']:['source','dependencies'];let headers=[],rows=[],hasMore=false;
          if(section==='columns'&&sections.includes(section)){headers=['Column','Type'];rows=p.offset===0?Array.from({length:100},(_,i)=>['COL_'+i,'VARCHAR2']):[['LAST_COL','NUMBER']];hasMore=p.offset===0;}
          if(section==='source'&&sections.includes(section)){headers=['Line','Source'];rows=[['1',window.aiSecret?"password := 'example-secret';":'<img src=x onerror=alert(1)>'],['2','END;']];}
          if(section==='dependencies'){headers=['Referenced object','Type','Dependency'];rows=item===table?[['OTHER_TABLE','TABLE','HARD']]:[];}
          return {...base,item,section,sections,headers,rows,hasMore};}
        if(m.command==='search')return {identity,rows:[{owner:'HR_SCHEMA',objectName:'PKG_SAMPLE',procedureName:'P_TEST',objectType:'PACKAGE',objectId:456,subprogramId:1,overload:null}],truncated:false};
        if(m.command==='arguments')return {identity,item:{owner:'HR_SCHEMA',objectName:'PKG_SAMPLE',procedureName:'P_TEST',objectType:'PACKAGE',objectId:456,subprogramId:1,overload:null},rows:[['P_ID','IN','NUMBER','1',null,'N','HR_SCHEMA','PKG_SAMPLE','P_TEST','1',null,null,null,'22',null,null]]};return structuredClone(responses[m.command]);};
      window.captured=[];window.downloadText=(name,data,mime)=>captured.push({name,data,mime});window.copyText=async text=>{window.copied=text;return true;};
    }""")
    page.click('#dbObjectFind');expect(page.locator('#dbObjects')).to_contain_text('PKG_SAMPLE');page.locator('#dbObjects input').nth(0).check();page.locator('#dbObjects input').nth(1).check();page.click('#objectAddCheckedAi');page.click('#objectOpenAi');expect(page.locator('#desktopAiPage')).to_be_visible();expect(page.locator('#desktopObjectPage')).to_be_hidden();expect(page.locator('#aiObjectList .ai-list-row')).to_have_count(2)
    page.click('#aiPair');expect(page.locator('#aiObjectList .ai-list-row')).to_have_count(3);page.click('#aiRelated');expect(page.locator('#aiObjectList .ai-list-row')).to_have_count(4)
    page.locator('.ai-named-tools summary').click();page.fill('#aiTemplateName','SQL metadata');page.click('#aiSaveNamed');page.select_option('#aiPreset','api');page.fill('#aiTemplateName','API metadata');page.click('#aiSaveNamed');assert page.locator('#aiNamedTemplate option').count()==3;page.select_option('#aiNamedTemplate','SQL metadata');page.click('#aiLoadNamed');assert page.evaluate("JSON.parse(localStorage.getItem('odms.ai.templates.v1')).map(x=>Object.keys(x).sort().join(','))")==['name,sections','name,sections'];page.select_option('#aiNamedTemplate','API metadata');page.click('#aiRemoveNamed');assert page.locator('#aiNamedTemplate option').count()==2;page.locator('.ai-named-tools summary').click();print('PASS named AI templates, isolated preference content and deletion')
    # Standard excludes source, all pages collected. Unknown sections explicitly unavailable.
    page.click('#aiCollect');expect(page.locator('#aiAck')).to_be_enabled(timeout=15000);
    if os.environ.get('ODMS_TEST_SCREENSHOTS'):page.screenshot(path=str(Path(os.environ['ODMS_TEST_SCREENSHOTS'])/'ai.png'),full_page=True)
    preview=page.input_value('#aiPreview');assert 'LAST_COL' in preview and 'unavailable' in preview and '<img' not in preview;expect(page.locator('#aiSaveJSON')).to_be_disabled();page.check('#aiAck');page.click('#aiSaveJSON');data=json.loads(page.evaluate('captured.at(-1).data'));assert len(data['objects'])==4;assert not any(x in json.dumps(data) for x in ['dbUniqueName','sessionUser','DEV_READ','passwordEnv']);assert data['coverage']['requestedSections']==['columns','constraints','indexes','properties'];assert page.evaluate("requests.some(r=>r.command==='structure'&&r.payload.offset===100)")
    page.click('#aiCopy');assert 'LAST_COL' in page.evaluate('copied');page.click('#aiSaveMD');assert page.evaluate("captured.at(-1).name==='ODMS_AI_Context.md'");page.click('#aiSaveSQL');assert all(x.startswith('--') for x in page.evaluate('captured.at(-1).data').splitlines());page.click('#aiSaveZIP')
    import io, zipfile, base64
    raw=base64.b64decode(page.evaluate("async()=>{const a=new Uint8Array(await captured.at(-1).data.arrayBuffer());let s='';for(const b of a)s+=String.fromCharCode(b);return btoa(s);}"));z=zipfile.ZipFile(io.BytesIO(raw));assert z.testzip() is None;assert {'AI_CONTEXT.md','CONTEXT.json','REFERENCE.sql','MANIFEST.json'}<=set(z.namelist());manifest=json.loads(z.read('MANIFEST.json'));assert len(manifest['entries'])==4;assert all(e['path'].startswith('objects/') and e['referenceOnly'] and all(line.startswith('--') for line in z.read(e['path']).decode().splitlines()) for e in manifest['entries']);assert json.loads(z.read('CONTEXT.json'))==data
    assert page.evaluate("""()=>{const t={section:'columns',status:'collected',headers:['Name'],rows:[['A']]};const o={object:{owner:'HR',name:'X',type:'TABLE'},sections:[t]};const d={request:'',coverage:{requestedSections:['columns','ddl'],limitations:[]},objects:[o,{object:{owner:'HR',name:'Y',type:'TABLE'},sections:[{...t,rows:[['B']]}]}]};const diff=aiCompareObjects(d);return diff.includes('新增 / 變更後 1')&&diff.includes('略過');}""")
    assert page.evaluate("""()=>{const d={request:'',coverage:{limitations:[]},objects:[{object:{owner:'HR',name:'../X',type:'TABLE'},sections:[{section:'ddl',status:'collected',headers:['DDL'],rows:[['CREATE TABLE X(ID NUMBER)']]}]}]};const f=aiBundleFiles(d);const m=JSON.parse(f['MANIFEST.json']);return m.entries.length===2&&m.entries.every(x=>!x.path.includes('../'))&&m.entries.some(x=>x.executionValidated===false&&f[x.path].includes('CREATE TABLE X'));}""")
    print('PASS AI multi-selection, package pairing, bounded related discovery, full metadata pages, review gate, Markdown/JSON/SQL/ZIP and CRC')
    page.select_option('#aiPreset','plsql');page.click('#aiApplyPrompt');assert 'transaction semantics' in page.input_value('#aiRequest');expect(page.locator('#aiSaveMD')).to_be_disabled();page.click('#aiCollect');expect(page.locator('#aiAck')).to_be_enabled(timeout=15000);assert 'P_ID' in page.input_value('#aiPreview') and '<img src=x onerror=alert(1)>' in page.input_value('#aiPreview');assert page.locator('#desktopAiPage img').count()==0
    page.evaluate('window.aiSecret=true');page.click('#aiCollect');expect(page.locator('#aiStatus')).to_contain_text('疑似敏感憑證',timeout=15000);expect(page.locator('#aiAck')).to_be_disabled();expect(page.locator('#aiSaveZIP')).to_be_disabled();page.evaluate('window.aiSecret=false');page.click('#aiCollect');expect(page.locator('#aiAck')).to_be_enabled(timeout=15000);page.check('#aiAck');page.fill('#aiRequest','Changed request');expect(page.locator('#aiSaveZIP')).to_be_disabled();assert page.input_value('#aiPreview')==''
    # Force a metadata paging cap without a real Oracle connection.
    page.evaluate("""()=>{window.originalAiFixture=window.aiFixture;window.aiFixture=m=>{const d=originalAiFixture(m);if(m.command==='structure'&&m.payload.section==='columns'&&d.sections.includes('columns')){d.rows=Array.from({length:100},(_,i)=>['CAP_'+(m.payload.offset+i),'NUMBER']);d.hasMore=true;}return d;};}""")
    page.select_option('#aiPreset','sql');page.click('#aiCollect');expect(page.locator('#aiAck')).to_be_enabled(timeout=20000);assert 'Page limit reached.' in page.input_value('#aiPreview');expect(page.locator('#aiSummary')).to_contain_text('部分結果');page.check('#aiAck');page.click('#aiSaveJSON');limited=json.loads(page.evaluate('captured.at(-1).data'));assert limited['coverage']['incomplete'] and any(t['status']=='truncated' and len(t['rows'])==3000 for o in limited['objects'] for t in o['sections']);page.evaluate('()=>{window.aiFixture=window.originalAiFixture;}');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2');print('PASS AI paging cap explicitly marked incomplete')
    page.set_viewport_size({'width':900,'height':620});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2');page.set_viewport_size({'width':1440,'height':900});page.evaluate('window.hold=true');page.click('#aiCollect');expect(page.locator('#aiCancel')).to_be_enabled();page.click('#aiCancel');expect(page.locator('#aiStatus')).to_contain_text('已取消');expect(page.locator('#aiSaveJSON')).to_be_disabled();assert page.input_value('#aiPreview')=='';page.evaluate('window.hold=false');page.evaluate('window.chrome.webview.emitExpiry()');expect(page.locator('#aiObjectList .ai-list-row')).to_have_count(0);expect(page.locator('#aiCollect')).to_be_disabled();assert page.input_value('#aiPreview')==''
    assert not errors,errors;assert not external,external;assert page.evaluate("requests.every(r=>['profiles','test','catalog','structure','search','arguments','cancel','disconnect'].includes(r.command))");print('PASS AI arguments/source, inert preview, secret warning, invalidation, cancellation, expiry, responsive layout and no new bridge commands')
    page.evaluate('delete window.aiFixture')
    page.click('#signal');page.select_option('#dbProfile','DEV_READ');page.click('#dbTest');expect(page.locator('#dbIdentity')).to_contain_text('DEV')
    page.keyboard.press('Escape')
    page.evaluate("""()=>{
       window.aiFixture=m=>{
          let p=m.payload,row=['PKG_DEMO','PACKAGE BODY','INVALID','123',null,null,null];
          const base={identity:responses.test.identity,owner:p.owner,offset:p.offset,hasMore:false,limitReached:false};
          if(m.command==='catalog')return {...base,rows:[row]};
          if(m.command==='structure'){
             const d={...base,section:p.section,item:row,sections:['source','errors'],headers:['Line','Source'],rows:[]};
             if(p.section==='source'){
               d.hasMore=p.offset===0;
               d.rows=p.offset?[['101','PROCEDURE TWO IS'],['102','BEGIN NULL; END;']]:Array.from({length:100},(_,i)=>[String(i+1),i?'-- TEST':'PROCEDURE ONE IS'])
             }
             if(p.section==='errors')d.rows=[['101','1','ERROR','synthetic']];
             return d
          }
       }
    }""")
    page.click('#side [data-go=explore]')
    db=page.locator('#databaseWorkspace')
    db.get_by_text('PACKAGE BODY',exact=True).first.click()
    db.locator('.node').first.click()
    db.get_by_text('接續載入',exact=True).click()
    expect(db.locator('#L101')).to_contain_text('TWO')
    db.locator('#outline input').fill('two')
    db.locator('#outline select').select_option('Procedure')
    expect(db.locator('#outline .symbol')).to_have_count(1)
    db.locator('#outline .symbol').click()
    expect(db.locator('#L101.target')).to_be_visible()
    expect(db.locator('#outline .symbol')).to_have_css('white-space','nowrap')
    expect(db.locator('#outline .symbol span').first).to_have_css('text-overflow','ellipsis')
    grip=db.locator('#outlineGrip').bounding_box()
    page.mouse.move(grip['x']+3,grip['y']+8)
    page.mouse.down()
    page.mouse.move(grip['x']-40,grip['y']+8,steps=4)
    page.mouse.up()
    assert page.evaluate("Number(localStorage.getItem('odms.outline.width'))>310")
    db.locator('#outlineGrip').press('ArrowLeft')
    assert page.evaluate("Number(localStorage.getItem('odms.outline.width'))>240")
    db.locator('#outline input').fill('')
    db.get_by_text('建立快照',exact=True).click()
    assert page.evaluate('reviewWorkspace.dirty')
    db.get_by_text('比較',exact=True).click()
    db.get_by_text('建立本次快照',exact=True).click()
    db.get_by_text('比較',exact=True).click()
    db.locator('.pop input[type=file]').set_input_files({'name':'example.sql','mimeType':'text/plain','buffer':b'SELECT 42 FROM DUAL'})
    expect(db.locator('.pop tr.diff').first).to_contain_text('SELECT 42 FROM DUAL')
    db.locator('.pop button').first.click()
    db.get_by_text('比較',exact=True).click()
    db.locator('.pop').get_by_text(re.compile('^比對 ')).click()
    expect(db.locator('.pop')).to_contain_text('0 行差異')
    db.locator('.pop button').first.click()
    db.get_by_text('編譯錯誤',exact=True).click()
    db.get_by_text('跳至行 101',exact=True).click()
    expect(db.locator('#L101.target')).to_be_visible()
    db.get_by_text('＋ AI 片段',exact=True).first.click()
    expect(page.locator('#aiObjectList')).to_contain_text('101–102')
    page.select_option('#aiPreset','plsql');page.click('#aiCollect')
    expect(page.locator('#aiAck')).to_be_enabled()
    text=page.input_value('#aiPreview')
    assert 'PROCEDURE TWO IS' in text and 'PROCEDURE ONE IS' not in text
    expect(page.locator('#aiSaveJSON')).to_be_disabled()
    assert not errors and not external,(errors,external)
    print('PASS append source, snapshots, error jump, scoped AI review')
    # An overloaded member must not select a signature by name alone.
    page.evaluate('''()=>{
       const previous=window.aiFixture;
       window.aiFixture=m=>m.command==='search'?{identity:responses.test.identity,
           rows:[1,2].map(i=>({owner:'HR_SCHEMA',objectName:'PKG_DEMO',procedureName:'TWO',objectId:123,subprogramId:i,overload:String(i)}))}:previous(m)
    }''')
    page.click('#side [data-go=explore]')
    db.locator('#outline input').fill('TWO')
    db.get_by_text('送至批次處理',exact=True).click()
    expect(page.locator('#routineMember')).to_have_value('TWO')
    expect(page.locator('#dbRoutines button:visible')).to_have_count(2)
    expect(page.locator('#dbApply')).to_be_disabled()
    assert page.locator('#dbRoutines button:visible').all_inner_texts()[0]!=page.locator('#dbRoutines button:visible').all_inner_texts()[1]
    print('PASS RC18 outline member identity with overload refusal')
    page.click('#dbClose')
    print('PASS RC15 filtered outline transfer and ambiguous signature selection')
    # RC11: seven v5 walkthroughs using only synthetic table shapes and local events.
    before=page.evaluate('requests.length')
    def open_table(n):
        page.evaluate("""n=>document.dispatchEvent(new CustomEvent('odms-generate',{detail:{
            name:'DEMO.TABLE_'+n,scope:'A'.repeat(64),
            rows:Array.from({length:n},(_,i)=>[i===0?'PARTY_ID':i===1?'FROM_DATE':i===2?'ADDRESS1':'LONG_COLUMN_NAME_'+i,
                i===1?'DATE':'VARCHAR2',80,80,'B',null,null,i<2?'N':'Y',i,'NO','NO','NO',null,i===0?'1':null])
        }}))""",n)
    def sheet_size(n,empty):
        assert page.locator('.sheetScroll').evaluate("""(s,[n,empty])=>{
            const cells=[...s.querySelectorAll('th button')];
            return cells.length===n && cells.every(b=>b.offsetWidth>=139&&b.parentElement.offsetHeight<=64&&
                getComputedStyle(b).whiteSpace==='nowrap') && (!empty||s.scrollHeight===s.clientHeight)
                && document.documentElement.scrollWidth<=innerWidth+1
        }""",[n,empty]),(n,empty)
    for n,w,h in [(5,900,700),(50,1093,680),(100,1366,768),(25,1440,900)]:
        page.set_viewport_size({'width':w,'height':h})
        open_table(n)
        sheet_size(n,True)
        assert not page.locator('.devError').count()
        expect(page.locator('.emptyPaste')).to_be_visible()
        paste_rows('\t'.join(['0001','2026-12-21']+['demo']*(n-2)))
        header=page.locator('.sheetScroll th button')
        assert 'DATE' in header.nth(1).inner_text() and 'PK' in header.first.inner_text()
        assert '{0}' not in header.first.inner_text() and '必填' in header.nth(1).inner_text()
        assert header.first.evaluate("b=>b.draggable && b.closest('th').offsetHeight<=64")
        sheet_size(n,False)
        dev_click('產生 SQL')
        assert "DATE '2026-12-21'" in page.input_value('#devOutput')
    print('PASS v5 empty and populated 5/25/50/100 columns at four widths')
    paste_rows("ADDRESS1\tPARTY_ID\tFROM_DATE\nO'Brien\t0001\t2026-12-21\nNorth\t0002\t2026-12-22")
    accept_mapping()
    dev_click('欄位設定')
    page.locator('.devModal').get_by_text('按欄名配對',exact=True).click()
    assert page.locator('.devModal [aria-label="來源欄"]').first.input_value()=='2'
    page.locator('.devModal').get_by_text('套用',exact=True).click()
    dev_click('產生 SQL')
    sql=page.input_value('#devOutput')
    assert "'0001', DATE '2026-12-21', 'O''Brien'" in sql and "'0002'" in sql,sql
    page.click('[data-cell="1-0"]')
    assert page.eval_on_selector('#devOutput',"a=>a.value.slice(a.selectionStart,a.selectionEnd).includes('North')")
    dev_click('第 1 列')
    expect(page.locator('[data-cell="0-0"]')).to_be_focused()
    page.click('[data-cell="0-0"]')
    page.locator('[data-cell="1-0"]').click(modifiers=['Shift'])
    assert page.locator('.marked').count()==2
    page.evaluate("window.oldPrompt=window.prompt;window.prompt=()=> 'RANGE18'")
    dev_click('填入')
    for i in range(2):
        expect(page.locator(f'[data-cell="{i}-0"]')).to_have_value('RANGE18')
    expect(page.locator('[data-cell="0-1"]')).to_have_value('0001')
    dev_click('復原')
    expect(page.locator('[data-cell="1-0"]')).to_have_value('North')
    page.evaluate("window.prompt=window.oldPrompt")
    print('PASS RC18 Shift fill undo and adjacent isolation')
    page.fill('[data-cell="0-0"]','Changed')
    dev_click('復原')
    expect(page.locator('[data-cell="0-0"]')).to_have_value("O'Brien")
    dev_click('重做')
    expect(page.locator('[data-cell="0-0"]')).to_have_value('Changed')
    dev_click('搜尋欄位')
    page.locator('.devModal input[type=checkbox]').first.uncheck()
    assert not page.locator('[data-col="0"]').count()
    page.fill('.devModal [aria-label^="搜尋所有"]','ADDRESS1')
    page.locator('.devModal').get_by_text('定位',exact=True).click()
    expect(page.locator('[data-cell="0-0"]')).to_be_focused()
    dev_click('自動欄寬')
    page.locator('.colGrip').first.dblclick()
    assert page.locator('.devGrid th button').first.evaluate('b=>b.parentElement.offsetWidth')>=140
    dev_click('欄位設定')
    page.locator('.devModal [aria-label="來源欄"]').nth(2).select_option(index=0)
    page.locator('.devModal').get_by_text('套用',exact=True).click()
    only=page.get_by_text('只看已映射',exact=True).locator('input')
    only.check()
    expect(page.locator('[data-col="0"]')).to_have_count(0)
    expect(page.locator('.devDoc')).to_contain_text('欄位 2/3')
    only.uncheck()
    expect(page.locator('[data-col="0"]')).to_have_count(1)
    dev_click('復原')
    print('PASS RC18 mapped filter and grid counters')
    print('PASS v5 header matching, SQL links, Shift range, undo/redo, hide/reveal and auto-fit')
    paste_rows("PARTY_ID\tFROM_DATE\n"+'\n'.join(str(i)+'\t2026-12-21' for i in range(25))+"\n26\t2026-02-30")
    accept_mapping()
    dev_click('產生 SQL')
    assert not page.input_value('#devOutput')
    page.locator('.devNotice button').first.click()
    expect(page.locator('[data-cell="25-1"]')).to_be_focused()
    page.fill('[data-cell="25-1"]','2026-02-28')
    dev_click('產生 SQL')
    assert page.input_value('#devOutput').count('INSERT INTO')==26
    page.select_option('.devDoc [aria-label="布局"]',label='Split')
    expect(page.locator('.devSplit')).to_be_visible()
    page.keyboard.press('F8')
    assert page.locator('body.focused').count()
    page.keyboard.press('F8')
    page.select_option('.devDoc [aria-label="布局"]',label='Classic')
    expect(page.locator('.devResize').first).to_be_visible()
    assert before==page.evaluate('requests.length')
    assert not errors and not external,(errors,external)
    print('PASS v5 error on page two, correction, Classic/Split/Focus, zero bridge requests')
    paste_rows("PARTY_ID\tADDRESS1\n001\tSample")
    page.locator('.devModal').get_by_text('已核對映射',exact=False).locator('input').check()
    expect(page.locator('.devModal').get_by_text('套用至資料表',exact=True)).to_be_disabled()
    page.locator('.devModal').get_by_text('取消',exact=True).click()
    expect(page.locator('.devModal textarea')).to_have_value("PARTY_ID\tADDRESS1\n001\tSample")
    page.locator('.devModal').get_by_text('關閉 ×',exact=True).click()
    assert page.input_value('#devOutput').count('INSERT INTO')==26
    # Independently verify that a manual change cannot bypass required-column validation.
    dev_click('欄位設定')
    page.locator('.devModal [aria-label="來源欄"]').nth(1).select_option(index=0)
    page.locator('.devModal').get_by_text('套用',exact=True).click()
    dev_click('產生 SQL')
    expect(page.locator('.devNotice')).to_contain_text('FROM_DATE')
    assert not page.input_value('#devOutput')
    dev_click('復原')
    dev_click('產生 SQL')
    assert page.input_value('#devOutput').count('INSERT INTO')==26
    dev_click('自動欄寬')
    if page.evaluate('!!crypto.subtle'):
        page.wait_for_function("Object.keys(localStorage).some(k=>/^odms\\.grid\\.[a-f0-9]{64}$/.test(k))",timeout=3500)
        assert page.evaluate("""()=>Object.keys(localStorage).filter(k=>k.startsWith('odms.grid.')).every(
            k=>JSON.parse(localStorage[k]).every(x=>Number.isInteger(x)&&x>=140&&x<=560))""")
    assert not errors and not external,(errors,external)
    print('PASS v5 missing required mapping blocks output and replace is reversible')
    # RC12 uses the same column metadata shape as the read-only Explorer.
    before=page.evaluate('requests.length')
    def temporal_table(types):
        page.evaluate("""types=>document.dispatchEvent(new CustomEvent('odms-generate',{detail:{
            name:'DEMO.TIME_TEST',rows:types.map((t,i)=>['FIELD_'+i,t,80,80,'B',null,
                t==='TIMESTAMP'?'3':null,i<2?'N':'Y',i,'NO','NO','NO',null,i===0?'1':null])
        }}))""",types)
    temporal_table(['NUMBER','TIMESTAMP(6)','TIMESTAMP(9)','DATE','TIMESTAMP(0)','TIMESTAMP']+['VARCHAR2']*14)
    def time_row(i,ts):
        return '\t'.join([str(i),ts,'2026-12-11T07:32:16.123456789','2024-02-29','2026-12-01 00:00:00.000',
                          '2026-12-21 01:02:03.123000','A']+['']*13)
    sample='2026-12-11 07:32:16.716921000'
    paste_rows('\n'.join(time_row(i,'2026-12-01 00:00:00.000000000' if i==1 else sample) for i in range(1,55)))
    expect(page.locator('.devDoc')).to_contain_text('首列預覽 1/54')
    assert page.locator('input[data-cell][placeholder]').count()==0
    page.eval_on_selector('.sheetScroll','s=>s.scrollTo(950,180)')
    page.wait_for_function("""()=>{const s=document.querySelector('.sheetScroll');
        const th=s.querySelector('th.frozen'),td=s.querySelector('td.frozen');
        const r=th.getBoundingClientRect(),b=s.getBoundingClientRect();
        return s.scrollLeft>500&&s.scrollTop>50&&Math.abs(r.x-td.getBoundingClientRect().x)<1&&
            Math.abs(r.y-b.y)<2&&document.elementFromPoint(r.x+18,r.y+20)?.closest('th')===th}""",timeout=4000)
    dev_click('產生 SQL')
    sql=page.input_value('#devOutput')
    assert sql.count('INSERT INTO')==54
    for fragment in ["TIMESTAMP '2026-12-11 07:32:16.716921'","TIMESTAMP '2026-12-01 00:00:00.000000'",
                     "TIMESTAMP '2026-12-11 07:32:16.123456789'","DATE '2024-02-29'",
                     "TIMESTAMP '2026-12-01 00:00:00'","TIMESTAMP '2026-12-21 01:02:03.123'"]:
        assert fragment in sql,fragment
    expect(page.locator('.devDoc')).to_contain_text('完整驗證 54/54')
    print('PASS RC12 54 rows, pinned axes, blank cells, DATE, TIMESTAMP 0/3/6/9 and ISO')
    paste_rows('\n'.join(time_row(n,'2026-01-01T12:30:45.'+'123456789'[:n]) for n in range(1,10)))
    dev_click('產生 SQL')
    expect(page.locator('.devNotice')).to_contain_text('完整驗證 9/9')
    assert page.locator('.devNotice button').count()==3
    assert not page.input_value('#devOutput')
    dev_click('日期轉換')
    expect(page.locator('.devModal').get_by_text('套用轉換',exact=True)).to_be_disabled()
    page.keyboard.press('Escape')
    for value in ['', '2026-02-29','0000-01-01','2026-01-01 24:00:00','2026-01-01T12:00:00+15:00',
                  '2026-12-01 00:00:00.123456001','2026-01-01 00:00:00.0000000000','<b>bad</b>']:
        page.fill('[data-cell="0-1"]',value)
        expect(page.locator('.devNotice')).to_contain_text('YYYY-MM-DD')
        assert value in page.locator('.devNotice').text_content() and not page.locator('.devNotice b').count()
        assert not page.input_value('#devOutput')
    print('PASS RC12 invalid input, required fields, excess precision, escaped diagnostics and blocked batch')
    paste_rows('1\t2026-01-01T01:30:00.123000000+08:00\t\t \t\t\tTest\n2\t2026-01-01T00:00:00Z\t\t\t\t\tTest')
    accept_mapping()
    assert not page.input_value('#devOutput')
    dev_click('日期轉換')
    modal=page.locator('.devModal')
    expect(modal).to_contain_text('2025-12-31 17:30:00.123000')
    apply=modal.get_by_text('套用轉換',exact=True)
    expect(apply).to_be_disabled()
    modal.locator('input[type=checkbox]').check()
    apply.click()
    dev_click('產生 SQL')
    assert "TIMESTAMP '2025-12-31 17:30:00.123000', NULL, NULL, NULL, NULL" in page.input_value('#devOutput')
    dev_click('復原')
    assert page.input_value('[data-cell="0-1"]').endswith('+08:00')
    dev_click('重做')
    assert page.input_value('[data-cell="1-1"]')=='2026-01-01 00:00:00'
    paste_rows('1\t2026-01-01T00:00:00Z\t\t\t\t\tTest\n2\t2026-02-01T00:00:00Z\t\t\t\t\tTest')
    accept_mapping()
    page.locator('.sheetScroll tbody tr').nth(1).locator('input[type=checkbox]').first.uncheck()
    dev_click('日期轉換')
    modal.locator('input[type=checkbox]').check()
    apply.click()
    assert not page.input_value('[data-cell="0-1"]').endswith('Z')
    assert page.input_value('[data-cell="1-1"]').endswith('Z')
    dev_click('復原')
    assert page.input_value('[data-cell="0-1"]').endswith('Z')
    print('PASS RC18 isolated temporal range undo')
    temporal_table(['TIMESTAMP(6)','DATE','NUMBER','VARCHAR2'])
    paste_rows("2026-01-01T00:00:00.10\t2026-01-01 01:02:03\t-1.50\tO'Brien\n2026-01-01 00:00:00.100000\t2026-01-01\t1\tTest")
    dev_click('產生 SQL')
    expect(page.locator('.devNotice')).to_contain_text('重複鍵值')
    page.fill('[data-cell="1-0"]','2026-01-01 00:00:00.2')
    dev_click('產生 SQL')
    assert "TO_DATE('2026-01-01 01:02:03', 'YYYY-MM-DD HH24:MI:SS'), -1.50, 'O''Brien'" in page.input_value('#devOutput')
    page.fill('[data-cell="0-1"]','2026-01-01 00:00:00.1')
    assert not page.input_value('#devOutput')
    page.fill('[data-cell="0-1"]','2026-01-01')
    page.fill('[data-cell="0-2"]','1,234')
    expect(page.locator('.devNotice')).to_contain_text('需為數字')
    assert before==page.evaluate('requests.length')
    assert not errors and not external,(errors,external)
    print('PASS RC12 UTC consent, undo/redo, nullable dates, canonical keys, DATE seconds, NUMBER and VARCHAR2')
    page.close()
    page=b.new_page(viewport={'width':1280,'height':760})
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.add_init_script(mock)
    page.route('**/*',route)
    if os.environ.get('ODMS_TEST_INLINE')=='1':
        page.set_content(inline_document)
    else:
        page.goto('https://odms.local/index.html')
    # RC14 · synthetic clipboard only. Never access the workstation clipboard.
    page.click('#side [data-go=batch]')
    page.click('#stage [data-go=s0]')
    page.evaluate("""()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      readText:async()=>{throw Error('denied')}
    }})""")
    page.click('#batchPaste')
    expect(page.locator('#paste')).to_be_focused()
    page.fill('#paste','ID,NAME\n000323,"A, B"')
    page.click('#pasteBtn')
    expect(page.locator('#preview')).to_contain_text('000323')
    def clipboard14(text,selector='#drop'):
        page.evaluate("""([text,selector])=>{
            const d=new DataTransfer();d.setData('text/plain',text);
            document.querySelector(selector).dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))
        }""",[text,selector])
    page.click('#pasteUndo')
    expect(page.locator('#rowCount')).to_have_text('0')
    clipboard14('ID\tNAME\n000323\t12345678901234567890.000000001\n000324\t"O\'Brien, C"')
    expect(page.locator('#preview')).to_contain_text('12345678901234567890.000000001')
    expect(page.locator('#preview')).to_contain_text("O'Brien, C")
    page.uncheck('#preview tbody input >> nth=0')
    clipboard14('ID,NAME\n000325,"Line one\nLine two"')
    page.click('#pasteAppend')
    expect(page.locator('#rowCount')).to_have_text('3')
    expect(page.locator('#selCount')).to_have_text('2')
    page.click('#pasteUndo')
    expect(page.locator('#selCount')).to_have_text('1')
    page.click('#pasteRedo')
    expect(page.locator('#rowCount')).to_have_text('3')
    clipboard14('ID,NAME\n000326,STAY','#paste')
    expect(page.locator('#rowCount')).to_have_text('3')
    expect(page.locator('#pasteAppend')).to_be_hidden()
    assert page.evaluate("""()=>{try{clipboardMatrix('a'.repeat(20*1024*1024+1),'auto');return false}
        catch(e){return e.message.includes('20 MB')}}""")
    clipboard14('NAME,ID\nXX,001')
    expect(page.locator('#pasteAppend')).to_be_disabled()
    page.click('#pasteCancel')
    clipboard14('ID,NAME\n1,2,3')
    expect(page.locator('#importNote')).to_contain_text('第 2 列')
    clipboard14('ID,NAME\n1,"broken')
    expect(page.locator('#importNote')).to_contain_text('未匯入')
    expect(page.locator('#rowCount')).to_have_text('3')
    page.uncheck('#batchHeader')
    page.evaluate("""()=>{navigator.clipboard.readText=async()=>'00123\\t<img src=x>'}""")
    page.click('#batchPaste')
    page.click('#pasteReplace')
    expect(page.locator('#preview')).to_contain_text('COL_1')
    expect(page.locator('#preview')).to_contain_text('00123')
    expect(page.locator('#preview img')).to_have_count(0)
    clipboard14('ignored','#paste')
    expect(page.locator('.pasteChoice')).to_be_hidden()
    page.click('#pasteUndo')
    expect(page.locator('#rowCount')).to_have_text('3')
    page.click('#pasteRedo')
    expect(page.locator('#rowCount')).to_have_text('1')
    page.check('#batchHeader')
    page.evaluate("""()=>{navigator.clipboard.readText=async()=>{throw Error('denied')}}""")
    assert not page.evaluate("JSON.stringify(localStorage).includes('000323')")
    assert not errors and not external,(errors,external)
    print('PASS RC14 clipboard text, TSV/CSV, headers, validation, selection, append, replace, cancel, undo/redo and fallback')
    page.click('#clearData')
    expect(page.locator('#pasteUndo')).to_be_disabled()
    # RC13 · isolated host fixtures for the ten v6 workflows
    page.evaluate("""()=>{
      const r=window.responses;
      r.profiles[0].views=[{id:'APPROVED',label:'Example',key:'ID',columns:['ID']}];
      const item={owner:'HR_SCHEMA',objectName:'P_DEMO',procedureName:null,objectId:42,subprogramId:1,overload:null};
      r.search={identity:r.test.identity,rows:[item]};
      r.arguments={identity:r.test.identity,item,rows:[['P_ID','IN','NUMBER',1,null,'N','HR_SCHEMA',null,'P_DEMO',1,null,null,null,22,null,null]]};
      r.read={identity:r.test.identity,columns:['ID'],rows:[['DEMO_01']]};
    }""")
    def click13(label):
        page.get_by_role('button',name=label,exact=True).click()
    page.click('#signal')
    expect(page.locator('#dbProfile')).to_have_value('DEV_READ')
    page.check('#rememberScope')
    page.evaluate("window.hold=true")
    page.click('#dbTest')
    expect(page.locator('#desktopConnectionBusy')).to_be_visible()
    expect(page.locator('#dbClose')).to_be_in_viewport()
    assert page.locator('#dbDialog').bounding_box()['width']<=661
    expect(page.locator('#dbRoutines')).to_be_hidden()
    expect(page.locator('.connectionFoot')).to_be_in_viewport()
    expect(page.locator('.connectionBody')).to_have_css('overflow-y','auto')
    expect(page.locator('#desktopConnectionBusy')).to_be_in_viewport()
    page.evaluate("""()=>{const body=document.querySelector('.connectionBody');
        const gap=document.createElement('div');gap.id='long18';gap.style.height='2200px';
        body.append(gap);body.scrollTop=0}""")
    bounds=page.locator('#dbDialog .panel-head').first.bounding_box()
    foot=page.locator('.connectionFoot').bounding_box()
    page.locator('.connectionBody').evaluate('e=>e.scrollTop=1200')
    assert page.locator('.connectionBody').evaluate('e=>e.scrollTop>0')
    for loc,rect in [('#dbDialog .panel-head',bounds),('.connectionFoot',foot)]:
        assert abs(page.locator(loc).first.bounding_box()['y']-rect['y'])<1
    page.evaluate("document.getElementById('long18').remove()")
    print('PASS RC18 scroll containment and fixed controls')
    click13('取消請求')
    page.evaluate("window.hold=false;window.nextError='TIMEOUT'")
    page.click('#dbTest')
    expect(page.locator('#dbTest')).to_have_text('重新連線')
    expect(page.locator('#dbStatus')).to_be_visible()
    expect(page.locator('#desktopConnectionBusy')).to_be_hidden()
    assert page.locator('#dbStatus').inner_text().strip()
    page.click('#dbTest')
    expect(page.locator('#dbIdentity')).to_be_visible()
    assert page.evaluate("localStorage.getItem('odms.last.scope.v1')")==profile['bookmarkScope']
    page.uncheck('#rememberScope')
    assert page.evaluate("localStorage.getItem('odms.last.scope.v1')") is None
    page.click('#connectionAdvanced summary')
    click13('選擇程序')
    page.fill('#dbSearch','P_DEMO')
    page.click('#dbFind')
    page.click('#dbRoutines button')
    expect(page.locator('#dbArguments')).to_contain_text('P_ID')
    assert all(not re.match(r'^\d+',t) for t in page.locator('#dbDialog h3:visible').all_inner_texts())
    click13('進階 Metadata')
    expect(page.locator('#dbArguments')).to_have_class(re.compile('expandedMeta'))
    assert all(not re.match(r'^\d\d',t.strip()) for t in page.locator('#dbDialog h3:visible').all_inner_texts())
    expect(page.locator('#dbArguments')).to_contain_text('NUMBER')
    click13('精簡 Metadata')
    page.click('#dbApply')
    expect(page.locator('#proc')).to_have_value('HR_SCHEMA.P_DEMO')
    assert page.evaluate("S.params.length===1 && S.params[0].name==='P_ID' && S.params[0].type==='NUMBER'")
    print('PASS RC18 verified argument mapping and unnumbered routine headings')
    page.click('#tools28');page.click('#menu28 [data-page=view]')
    page.select_option('#dbView','APPROVED')
    page.fill('#dbKeys','DEMO_01')
    expect(page.locator('#dbRead')).to_be_disabled()
    page.check('#dbReadAck')
    page.click('#dbRead')
    expect(page.locator('#dbReadResults')).to_contain_text('DEMO_01')
    page.click('#side [data-go=browse]')
    assert page.input_value('#dbKeys')==''
    print('PASS RC13 profile, cancel, retry, procedure to mapping and approved View')
    for section in ['columns','source']:
        page.evaluate("""section=>{
          const t={owner:'HR_SCHEMA',name:'DEMO',offset:0,section};
          reviewWorkspace.capture(t,{rows:section==='columns'?[['ID','NUMBER'],['A','DATE']]:[[1,'first'],[2,'old']]},'UAT');
          reviewWorkspace.capture(t,{rows:section==='columns'?[['ID','VARCHAR2'],['B','DATE']]:[[1,'first'],[2,'<new>']]},'DEV');
        }""",section)
        page.click('#side [data-go=browse]')
        click13('開始比較')
        if section=='columns':
            assert page.locator('.rvMetrics b').all_inner_texts()==['1','1','1','0']
            cells=page.locator('.rvBody .state3 td')
            assert {cells.nth(1).inner_text(),cells.nth(2).inner_text()}=={'NUMBER','VARCHAR2'}
            assert cells.nth(1).bounding_box()['x']<cells.nth(2).bounding_box()['x']
            headers=page.locator('.rvScroll th').all_inner_texts()
            assert 'UAT' in str(headers) and 'DEV' in str(headers)
            print('PASS RC18 DEV UAT comparison metrics and paired values')
        page.select_option('[aria-label=差異狀態]','3')
        page.fill('.reviewSpace input[type=search]','ID' if section=='columns' else 'new')
        expect(page.locator('.rvBody')).to_contain_text('VARCHAR2' if section=='columns' else '<new>')
        click13('匯出審閱')
        expect(page.locator('.reviewExport .primary')).to_be_disabled()
        page.check('.reviewExport input')
        with page.expect_download() as download13:
            page.click('.reviewExport .primary')
        assert len(json.loads(download13.value.path().read_text(encoding='utf-8-sig'))['rows'])==1
    click13('比較紀錄')
    expect(page.locator('.reviewSpace')).to_contain_text('本次比較紀錄 · 2')
    page.click('#signal')
    page.keyboard.press('Escape')
    expect(page.locator('#signal')).to_be_focused()
    page.click('#signal')
    page.click('#profileMenu button:text-is("切換連線")')
    page.evaluate("window.confirmCount=0")
    page.evaluate("window.ask13=window.confirm;window.confirm=()=>{window.confirmCount++;return false}")
    page.select_option('#dbProfile','')
    assert page.evaluate('reviewWorkspace.dirty')
    expect(page.locator('#dbIdentity')).to_be_visible()
    assert page.evaluate("window.confirmCount")>0
    print("PASS RC18 dirty session cancel retains connection")
    page.evaluate("window.confirm=window.ask13")
    page.click('#dbClose')
    page.click('#signal')
    page.click('#profileMenu button:text-is("中斷連線")')
    click13('快照管理')
    assert not page.evaluate('reviewWorkspace.dirty')
    print('PASS RC13 A/B diff, search, reviewed downloads, keyboard and session invalidation')
    page.click('#side [data-go=batch]')
    page.click('#stage [data-go=s0]')
    page.select_option('[aria-label=批次布局]',label='自動布局')
    expect(page.locator('main>.right')).to_be_hidden()
    click13('貼上資料')
    expect(page.locator('#paste')).to_be_focused()
    page.click('#sampleBtn')
    expect(page.locator('main>.right')).to_be_visible()
    page.click('#batchNext')
    expect(page.locator('#procedure')).to_be_visible()
    page.click('#batchNext')
    expect(page.locator('#policy')).to_be_visible()
    page.click('#validateBtn')
    expect(page.locator('#validation')).to_be_visible()
    assert not errors and not external,(errors,external)
    expect(page.locator('.batchActions button.primary:visible')).to_have_count(1)
    expect(page.locator('#validateBtn')).to_be_visible()
    expect(page.locator('#procedure')).to_be_hidden()
    print('PASS RC18 primary action and contextual validation')
    print('PASS RC13 automatic batch layout, paste, sample, steps and validation')
    page.click('#stage [data-go=s0]')
    date13='#preview tbody tr:nth-child(2) td:nth-child(5)'
    page.click(date13)
    page.fill(date13+' textarea','2026-02-30')
    page.press(date13+' textarea','Enter')
    page.click('#genBtn')
    assert not page.input_value('#sql')
    expect(page.locator('#issues')).to_be_visible()
    page.click(date13)
    page.fill(date13+' textarea','2026-02-28')
    page.press(date13+' textarea','Enter')
    page.click('#stage [data-go=s2]')
    page.click('#validateBtn')
    page.click('#genBtn')
    page.check('#reviewMapping')
    page.check('#reviewTransaction')
    page.click('#approveGenerate')
    assert '2026-02-28' in page.input_value('#sql')
    assert not errors and not external,(errors,external)
    page.click('#signal')
    page.click('#dbTest')
    expect(page.locator('#dbIdentity')).to_be_visible()
    page.click('#dbDisconnect')
    page.click('#dbClose')
    assert not page.input_value('#sql')
    expect(page.locator('#selCount')).to_have_text('3')
    print('PASS RC13 invalid date, inline correction and mandatory review before output')
    page.click('#side [data-go=batch]')
    page.evaluate("""()=>{setDataset([['SRC'],...Array.from({length:53},(_,i)=>['DEMO'+i])],'synthetic'); $('proc').value='DEMO.PKG.F_TEST'; S.params=[{...blankParam(),name:RETURN_NAME,returnValue:true,mode:'OUT',type:'NUMBER'},{...blankParam(),name:'P_PERSON_ID'}];renderMap();invalidate()}""")
    page.click('#stage [data-go=s1]')
    page.click('#batchNext')
    expect(page.locator('#issues')).to_contain_text('尚未映射')
    expect(page.locator('#validationResult')).to_contain_text('錯誤')
    expect(page.locator('#topStatus')).to_contain_text('檢查失敗')
    page.locator('#issues button').first.click()
    page.click('#bsSuggest')
    page.click('#batchNext')
    expect(page.locator('#issues')).to_contain_text('確認建議映射')
    page.check('#mappingChecked')
    expect(page.locator('#batchSummary')).to_contain_text('DEMO0')
    expect(page.locator('#batchSummary .bsCode')).to_contain_text("P_PERSON_ID => 'DEMO0'")
    expect(page.locator('#batchSummary')).to_contain_text('映射預覽')
    page.click('#batchNext')
    page.select_option('#targetEnv','DEV')
    page.select_option('#batchOutput','select')
    page.check('#noRuleAck')
    assert page.evaluate('validate().errorCount')>0
    assert 'DEMO.PKG.F_TEST' in page.locator('#batchSummary').inner_text()
    assert 'DEV' in page.locator('#batchSummary').inner_text()
    page.check('#bsSafe')
    def reviewed_sql():
        page.click('#genBtn')
        page.check('#reviewMapping')
        page.check('#reviewTransaction')
        page.click('#approveGenerate')
        return page.input_value('#sql')
    sql=reviewed_sql()
    assert 'WITH input_data' in sql and sql.count('FROM dual')==53 and 'COMMIT' not in sql
    page.click('#stage [data-go=s2]')
    page.select_option('#batchOutput','batch')
    page.get_by_text('指定成功碼',exact=True).click()
    page.fill('#ruleValue','0')
    sql=reviewed_sql()
    assert 'DEV (NOT verified)' in sql and 'ROLLBACK TO' in sql
    print('PASS RC18 explicit environment and transaction review')
    assert 'v_1 <> 0' in sql and '-- COMMIT;' not in sql and 'DEMO52' in sql
    assert page.evaluate("$('aboutDialog').dataset.version") in sql and 'Build ' in sql
    for style in ('Compact','Expanded'):
        page.select_option('#batchFormat',style)
        assert not page.input_value('#sql')
        sql=reviewed_sql()
        assert ('run_one(2, NULL,' in sql)==(style=='Compact')
    page.click('#batchResults')
    batch=page.evaluate('S.lastRun.id')
    evidence=f'ODMS|{batch}|BEGIN\nROW=2 ODMS_FUNCTION_RETURN=1\nODMS|{batch}|ROW|2|FAILED\nROW=2 FAILED: ORA-20001: Unexpected business result: ODMS_FUNCTION_RETURN\nODMS|{batch}|END|FAILED_ROLLED_BACK'
    page.fill('.bsDialog textarea',evidence)
    page.click('#bsAnalyze')
    expect(page.locator('.bsScroll tbody tr').first).to_contain_text('業務失敗')
    page.fill('.bsDialog textarea',evidence.replace(batch,'0'*32))
    page.click('#bsAnalyze')
    expect(page.locator('.bsScroll tbody tr')).to_have_count(0)
    page.get_by_role('button',name='模擬工具',exact=True).click()
    page.click('#bsDemo')
    page.select_option('#bsStatus','例外')
    assert page.locator('.bsScroll tbody tr').count()==5
    page.evaluate("()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>window.copy17=t}})")
    click13('複製表格')
    page.wait_for_function('window.copy17 && window.copy17.trim().split(/\\r?\\n/).length===6')
    with page.expect_download() as csv17:
        page.click('#bsExport')
    assert len(csv17.value.path().read_text(encoding='utf-8-sig').strip().splitlines())==6
    page.select_option('#demoRule','1')
    page.select_option('#demoFailure','stop')
    page.select_option('#bsStatus','未處理')
    assert page.locator('.bsScroll tbody tr').count()==52
    page.get_by_role('button',name='原始日誌',exact=True).click()
    page.fill('.bsDialog textarea','ROW_NO,ARG_1,RESULT\n2,DEMO0,1\n3,DEMO1,NULL')
    page.select_option('#bsStatus','全部')
    page.click('#bsAnalyze')
    assert page.locator('.bsScroll tbody tr').count()==2
    page.keyboard.press('Escape')
    assert not errors and not external,(errors,external)
    page.click('#side [data-go=audit]')
    page.click('#stage [data-go=log]')
    page.fill('#logText',evidence)
    page.click('#logRun')
    expect(page.locator('#logResult')).to_contain_text('FAILED')
    expect(page.locator('#logStatus')).not_to_have_text('')
    page.click('#logClear')
    expect(page.locator('#logText')).to_have_value('')
    expect(page.locator('#logResult')).to_have_text('')
    page.click('#logClose')
    assert not errors and not external,(errors,external)
    assert page.evaluate("requests.every(r=>!['pilot/run','pilot/prepare','execute','commit'].includes(r.command))")
    print('PASS RC18 log import summary and clear')
    print('PASS RC15 batch mapping, SELECT, PL/SQL, result filters and CSV')
    b.close()
