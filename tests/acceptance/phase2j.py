"""Desktop workflow regression. Synthetic data only; no Windows host, DB or clipboard."""
import sys
from pathlib import Path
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
        def capture(label):
            if len(sys.argv)==2:
                page.screenshot(path=str(Path(sys.argv[1])/('2j-'+label+'.png')))
        def click(label,scope='body'):
            page.locator(scope).get_by_role('button',name=label,exact=True).click()
        def go(k):
            page.locator('#side [data-go='+k+']').evaluate('e=>e.click()')
        def menu(k):
            page.click('#tools28')
            page.click('#menu28 [data-page='+k+']')
        assert page.locator('#side [data-go]').count()==11
        assert page.get_by_placeholder('搜尋 2J 編號、情境或備註',exact=True).count()==1
        ev("responses.profiles.push({...responses.profiles[0],id:'UAT_READ',label:'Test two',owners:['ABC'],environment:'UAT'})")
        go('connection')
        expect(page.locator('.cmItem')).to_have_count(2)
        page.set_viewport_size({'width':1184,'height':636})
        capture('connections')
        assert ev("document.querySelector('#tools28').getBoundingClientRect().bottom<=innerHeight")
        page.set_viewport_size({'width':1440,'height':900})
        page.select_option('[aria-label=連線環境]','UAT')
        expect(page.locator('.cmItem')).to_have_count(1)
        page.fill('[aria-label=搜尋連線]','absent')
        expect(page.locator('.cmItem')).to_have_count(0)
        page.fill('[aria-label=搜尋連線]','abc')
        expect(page.locator('.cmItem')).to_contain_text('UAT_READ')
        click('＋ 新增連線','.connectionCenter')
        assert ev("requests.at(-1).payload.action")=='newDraft'
        click('匯入已核准 Profile','.connectionCenter')
        assert ev("requests.at(-1).payload.action")=='import'
        click('在新工作區開啟','.cmItem')
        assert ev('requests.at(-1).payload')==dict(action='new',key='UAT_READ',slot=0)
        assert not ev("requests.some(x=>x.command==='test')")
        ev("""window.announce=(shared=null,lease='second',share='publish1',local='first')=>chrome.webview.emitVersion({
          workspaceState:[{slot:1,profile:'DEV_READ',environment:'DEV',lease:local},
             {slot:2,profile:'UAT_READ',environment:'UAT',lease,shared,share:shared?share:null},{slot:3}],
             selected:true,slot:1});chrome.webview.emitVersion({workspaceState:[{slot:1},{slot:2,profile:'UAT_READ',environment:'UAT',lease:'second'},{slot:3}],selected:true,slot:1})""")
        expect(page.get_by_role('button',name='新工作區',exact=True)).to_be_disabled()
        click('切換工作區','.cmItem')
        assert ev("requests.at(-1).payload.action==='select'&&requests.at(-1).payload.slot===2")
        page.select_option('[aria-label=連線環境]','DEV')
        page.fill('[aria-label=搜尋連線]','dev_read')
        click('連線','.cmItem')
        expect(page.locator('#dbProfile')).to_have_value('DEV_READ')
        page.click('#dbTest')
        page.click('#dbClose')
        click('重新整理','.connectionCenter')
        expect(page.locator('.cmItem')).to_contain_text('本區已連線')
        assert not ev("requests.some(x=>x.command==='disconnect')")
        ev("""announce();reviewWorkspace.capture({owner:'HR',name:'T',section:'columns'},
            {rows:[['PERSON_ID','NUMBER']],metadataTicket:'test-ticket'},'DEV_READ');
            announce('HR.T · TABLE / columns')""")
        expect(page.locator('.cmVerified')).to_contain_text('DEV 與 UAT 已分別驗證')
        go('browse')
        click('分享 A 至其他工作區')
        assert ev("requests.at(-1).payload.action==='publish'")
        click('比對 UAT_READ · HR.T · TABLE / columns')
        assert ev("requests.at(-1).payload.action==='compare'&&requests.at(-1).payload.slot===2")
        ev("""window.compare28=(peer,share='publish1')=>chrome.webview.emitVersion({comparison28:{peer,share,slot:2,source:'UAT_READ',
          local:'test-ticket',section:'columns',lease:'first',rows:[['PERSON_ID','REMOTE_TYPE']],title:'HR.T · TABLE / columns'}});
          compare28('stale')""")
        assert 'REMOTE_TYPE' not in page.locator('.reviewSpace').inner_text()
        ev("compare28('second')")
        expect(page.locator('.reviewSpace')).to_contain_text('REMOTE_TYPE')
        capture('compare')
        ev("announce('HR.T · TABLE / columns','second','publish2');compare28('second')")
        expect(page.locator('.reviewSpace')).not_to_contain_text('REMOTE_TYPE')
        ev("compare28('second','publish2')")
        expect(page.locator('.reviewSpace')).to_contain_text('REMOTE_TYPE')
        ev("announce('HR.T · TABLE / columns','second','publish2','new-local')")
        expect(page.locator('.reviewSpace')).not_to_contain_text('REMOTE_TYPE')
        ev("announce('HR.T · TABLE / columns');compare28('second')")
        expect(page.locator('.reviewSpace')).to_contain_text('REMOTE_TYPE')
        assert '匯出審閱' not in page.locator('.reviewSpace').inner_text()
        ev("announce()")
        expect(page.locator('.reviewSpace')).not_to_contain_text('REMOTE_TYPE')
        ev('''announce('HR.T · TABLE / columns');compare28('second');
            reviewWorkspace.capture({owner:'HR',name:'OTHER',section:'columns'},
            {rows:[['PERSON_ID','NUMBER']],metadataTicket:'unrelated'},'DEV_READ',false)''')
        expect(page.locator('.reviewSpace')).to_contain_text('REMOTE_TYPE')
        click('快照管理','.reviewSpace')
        page.get_by_role('button',name='設為 A',exact=True).last.click()
        expect(page.locator('.reviewSpace')).not_to_contain_text('REMOTE_TYPE')
        expect(page.locator('select[aria-label="來源 B"]')).to_have_value('')
        print('PASS 2J profiles, search, environment, workspace selection, compare, stale lease and withdrawal')
        menu('settings')
        page.locator('#menu28 select').nth(0).select_option(label='SQL 編輯器')
        click('連線管理上移','#menu28')
        capture('settings')
        click('套用','#menu28')
        assert ev("document.querySelector('#side [data-go]').dataset.go")=='connection'
        assert sorted(ev("JSON.parse(localStorage.getItem('odms.preferences.v28'))"))==['density','layout','order','start','version']
        page.reload()
        expect(page.locator('#crumb')).to_have_text('SQL 編輯器')
        menu('settings')
        click('還原預設','#menu28')
        click('套用','#menu28')
        assert ev("document.querySelector('#side [data-go]').dataset.go")=='start'
        page.click('#tools28')
        click('Phase 2J 走查','#menu28')
        assert page.locator('.reviewRows28 .cmRow').count()==200
        capture('walk')
        page.set_viewport_size({'width':944,'height':636})
        capture('walk-narrow')
        page.set_viewport_size({'width':1440,'height':900})
        assert ev("new Set(phase2j.map(x=>x[1])).size") == 200
        page.select_option('[aria-label="2J.1 結果"]','FAIL')
        expect(page.locator('#checks28>small:not(.cmFeedback)')).to_contain_text('1 項待補原因')
        page.fill('[aria-label="2J.1 紀錄"]','test')
        expect(page.locator('#checks28>small:not(.cmFeedback)')).to_contain_text('1 / 200')
        page.fill('#checks28 input[type=search]','2J.1')
        assert page.locator('.reviewRows28 .cmRow').count()==1
        page.fill('#checks28 input[type=search]','2J.100')
        assert page.locator('.reviewRows28 .cmRow').count()==1
        click('重設篩選','#checks28')
        page.select_option('[aria-label="走查範圍"]',label='2J.101–200')
        entries=page.locator('.reviewRows28 .cmRow')
        assert entries.count()==100
        click('下一個待驗','#checks28')
        assert ev("document.activeElement.getAttribute('aria-label')")=='2J.101 結果'
        page.select_option('[aria-label="2J.101 結果"]','BLOCKED')
        click('匯出紀錄','#checks28')
        assert ev("document.activeElement.getAttribute('aria-label')")=='2J.101 紀錄'
        page.fill('[aria-label="2J.101 紀錄"]','synthetic')
        click('重設篩選','#checks28')
        page.fill('#checks28 input[type=search]','200')
        assert entries.count()==1
        page.select_option('[aria-label="2J.200 結果"]','PASS')
        ev("chrome.webview.emitVersion({buildRevision:'abc123456789',hostVersion:document.querySelector('#aboutDialog').dataset.version})")
        page.fill('[aria-label="2J.200 紀錄"]','DEV\tUAT')
        ev("window.savedConfirm=window.confirm;window.confirm=()=>false")
        click('匯出紀錄','#checks28')
        expect(page.locator('#checks28 .cmFeedback')).to_contain_text('2J.200')
        ev("window.confirm=window.savedConfirm")
        import json, tempfile
        with tempfile.TemporaryDirectory() as folder:
            with page.expect_download() as saved:
                click('匯出紀錄','#checks28')
            file=Path(folder)/'walk.json'
            saved.value.save_as(file)
            record=json.loads(file.read_text(encoding='utf-8-sig'))
            assert len(record['items'])==200 and record['build']=='abc123456789'
            assert record['items'][100]['note']=='synthetic'
            assert record['items'][199]['note']=='DEV UAT'
            expect(page.locator('[aria-label="2J.200 紀錄"]')).to_have_value('DEV\tUAT')
            def load(doc):
                page.locator('#checks28 input[type=file]').set_input_files(
                    dict(name='record.json',mimeType='application/json',buffer=json.dumps(doc).encode()))
            load(dict(record,build='b'*12))
            expect(page.locator('#checks28 .cmFeedback')).to_contain_text('無法匯入')
            expect(page.locator('[aria-label="2J.200 結果"]')).to_have_value('PASS')
            record['items'][199]['result']='REVIEW'
            load(record)
            expect(page.locator('#checks28 .cmFeedback')).to_contain_text('已載入')
            expect(page.locator('[aria-label="2J.200 結果"]')).to_have_value('REVIEW')
            for patch in [dict(id='2J.1'),dict(note='N'*501),dict(note='DEV\tUAT'),dict(result='FAIL',note=''),dict(result='UNKNOWN'),dict(extra='1')]:
                invalid=dict(record,items=[*record['items'][:-1],dict(record['items'][-1],**patch)])
                assert ev("""doc=>{try{readReview2J(doc,doc.version,doc.build,200);return false}catch{return true}}""",invalid)
        print('PASS FS05 manual JSON round trip, normalization consent and strict import')
        page.set_viewport_size({'width':944,'height':636})
        assert ev("document.querySelector('#checks28').scrollWidth<=document.querySelector('#checks28').clientWidth+1")
        click('關閉','#checks28')
        page.set_viewport_size({'width':780,'height':540})
        go('connection')
        assert ev('document.documentElement.scrollWidth<=innerWidth')
        page.set_viewport_size({'width':1440,'height':900})
        stabilization(page,click,go)
        assert not errors,errors
        browser.close()
        print('PASS 2J settings, navigation, persistence, compact layout and 200 manual review entries')



def stabilization(page,click,go):
    """Exercise production UI and export paths with synthetic data and a mock bridge."""
    ev=page.evaluate

    def reset():
        page.goto('https://odms.local/index.html')
        assert not ev("odmsHasDrafts()")

    def column(name,kind='VARCHAR2',precision=None,scale=None,key=None):
        return [name,kind,'40','40','C',precision,scale,'N','1','NO','NO','NO',None,key,None]

    pk=column('ID',key='1')
    value=column('NAME')
    rate=column('RATE','NUMBER','5','2')

    def start(op,cols,data):
        ev("""([operation,rows])=>document.dispatchEvent(new CustomEvent('odms-generate',{
              detail:{name:'DEMO.SAMPLE',scope:'A'.repeat(64),rows,operation}}))""",[op,cols])
        click('貼上資料','.devDoc')
        page.fill('.devModal textarea',data)
        click('匯入','.devModal')

    def generate(error=None):
        click('產生 SQL','.devDoc')
        sql=page.input_value('#devOutput')
        if error:
            assert not sql,sql
            expect(page.locator('.devNotice')).to_contain_text(error)
        else:
            assert sql,page.locator('.devNotice').inner_text()
        return sql

    reset()
    start('INSERT',[column('ID','NUMBER','5','2','1'),value],'1.231\tAlice\n1.232\tBob')
    generate('四捨五入')
    start('UPDATE',[pk,rate],'K01\t1000.00')
    generate('精度')
    start('INSERT',[pk,rate],'K01\t-999.990')
    assert '-999.990' in generate()
    start('INSERT',[pk,column('RATE','NUMBER','3','-2')],'A\t1201')
    generate('四捨五入')
    start('INSERT',[pk,column('RATE','NUMBER','3','-2')],'A\t1200')
    assert '1200' in generate()
    start('INSERT',[pk,column('RATE','NUMBER','4','5')],'A\t0.10000')
    generate('精度')
    start('INSERT',[pk,column('RATE','NUMBER','4','5')],'A\t0.09999')
    assert '0.09999' in generate()
    start('INSERT',[column('ID','NUMBER','38','0','1'),value],
          '12345678901234567890123456789012345678\tA\n12345678901234567890123456789012345679\tB')
    assert generate().count('INSERT INTO')==2

    reset()
    for kind in ('CHAR','NCHAR'):
        start('UPDATE',[column('ID',kind,key='1'),value],'K01\tA\nK01 \tB')
        generate('重複鍵值')
    start('UPDATE',[pk,value],'K01\tA\nK01 \tB')
    assert generate().count('UPDATE')==2
    compound=[column('ID','CHAR',key='1'),column('SEQ','NUMBER','9','2','2'),value]
    start('UPDATE',compound,'K01\t+001.00\tA\nK01 \t1\tB')
    generate('重複鍵值')
    start('UPDATE',compound,'K01\t001.00\tA\nK01 \t2\tB')
    assert generate().count('UPDATE')==2
    print('PASS FS01–02 decimal limits, CHAR padding and composite keys')

    reset()
    for op in ('INSERT','MERGE','UPDATE','DELETE','SELECT'):
        key_only=op in ('DELETE','SELECT')
        start(op,[pk,value,rate],'ID\nK01' if key_only else 'ID\tNAME\nK01\tAlice')
        modal=page.locator('.devModal')
        apply=modal.get_by_text('套用至資料表',exact=True)
        modal.get_by_text('已核對映射',exact=False).locator('input').check()
        if op in ('INSERT','MERGE'):
            expect(apply).to_be_disabled()
            click('取消','.devModal')
            if modal.is_visible():
                page.keyboard.press('Escape')
        else:
            apply.click()
            sql=generate()
            assert op in sql and "WHERE ID = 'K01'" in sql and 'RATE' not in sql
            assert ("NAME = 'Alice'" in sql)==(not key_only)
    start('UPDATE',[pk,value],'K01\tAlice')
    click('欄位設定','.devDoc')
    page.locator('.devModal select[aria-label="來源欄"]').nth(1).select_option(index=1)
    ev("window.savedConfirm=window.confirm;window.confirm=msg=>{window.reusePrompt=msg;return false}")
    click('套用','.devModal')
    assert '來源欄位重複' in ev('window.reusePrompt')
    expect(page.locator('.devModal')).to_be_visible()
    ev("window.confirm=window.savedConfirm")
    click('套用','.devModal')
    assert "NAME = 'K01'" in generate()
    expect(page.locator('.devNotice')).to_contain_text('已確認重用')
    print('PASS FS03 operation-aware mapping and explicit reuse')

    reset()
    go('batch')
    page.locator('#stage [data-go=s1]').click()
    assert not ev('odmsHasDrafts()')
    page.fill('#proc','DEMO.P_TEST')
    assert ev('odmsHasDrafts()')
    page.fill('#proc','')
    assert not ev('odmsHasDrafts()')
    page.locator('summary').filter(has_text='進階參數設定').first.click()
    page.click('#addParam')
    page.locator('#mapBody input').first.fill('P_EMPLOYEE')
    go('start')
    assert ev('odmsHasDrafts()')
    reset()
    ev("document.getElementById('targetEnv').value='DEV'")
    assert ev('odmsHasDrafts()')
    print('PASS FS04 unimported procedure, parameter and strategy drafts')

    reset()
    ev("""localStorage.setItem('odms.explorer.v10',JSON.stringify({persist:true,byType:true,
        tabs:{TABLE:'columns',VIEW:'constraints'}}))""")
    reset()
    go('connection')
    click('連線','.cmItem')
    page.click('#dbTest')
    expect(page.locator('#signal')).to_contain_text('DEV_READ')
    assert ev("JSON.parse(localStorage.getItem('odms.explorer.v10')).tabs")==dict(TABLE='columns',VIEW='constraints')
    page.click('#dbClose')
    ev("""reviewWorkspace.capture({owner:'HR',name:'T',section:'constraints'},
       {rows:[['CK','C','ENABLED','ID',null,null,null,null,null,null,'ID>0']],metadataTicket:'preview'},'DEV')""")
    go('browse')
    assert page.get_by_role('button',name='分享 A 至其他工作區').count()==0
    expect(page.locator('#stage')).to_contain_text('部分或未核實範圍')
    go('connection')
    ev("window.nextError='CONFIGURATION_UNREADABLE'")
    click('重新整理','.connectionCenter')
    expect(page.locator('#signal')).to_contain_text('未連線')
    expect(page.locator('.cmItem')).to_have_count(0)
    print('PASS FS06–08 preferences, CHECK previews and profile reload failure')


if __name__=='__main__':
    exercise()
