"""Routed desktop UI, isolated synthetic metadata only. No live Oracle requests."""
import json
import os
import re
from pathlib import Path
import zipfile
from playwright.sync_api import expect, sync_playwright
from browser_test_support import launch_chromium
from desktop_fixture import mock

UI = Path(__file__).resolve().parents[1]/'src/ODMS.WebUI/dist/desktop'
fixture = """()=>{
 const items=['F_STAFF','F_ORGAN','F_COMPANY','F_DENIED','F_denied','S_COMMON'].map((n,i)=>
    [n,i===5?'PACKAGE':'TABLE','VALID',String(i+1),null,null,'2026-12-23']);
 window.aiFixture=m=>{
    const p=m.payload,base={owner:p.owner,offset:p.offset,identity:responses.test.identity,hasMore:false,limitReached:false};
    if(m.command==='catalog')return {...base,rows:items.filter(x=>!p.objectType||x[1]===p.objectType)};
    if(m.command!=='structure')return responses[m.command];
    const item=items[p.objectId-1], section=p.section,id=p.objectId;
    const sections=id===6?['source','dependencies','ddl']:['columns','triggers','indexes','dependents','dependencies','ddl'];
    const columns=['PERSON_ID','STAFF_NAME','EMAIL'].map((n,i)=>[n,'VARCHAR2','32','32','C',null,null,'N',String(1+i),'NO','NO','NO',null,i||id===2?null:'1',null]);
    const rows={columns,triggers:id===2?[]:[['TRG_'+item[0],'BEFORE','UPDATE','DISABLED']],
        ddl:id===4||id===5?[]:[['CREATE TABLE '+item[0]+' (PERSON_ID NUMBER)']],
        source:[['1','PACKAGE S_COMMON AS'],['2','FUNCTION F_CHECK_STAFF(P_ID NUMBER) RETURN NUMBER;'],['3','END;']]};
    return {...base,item,section,sections,headers:section==='columns'?['Column','Type','Bytes','Chars','Semantics','Precision','Scale','Nullable','Position','Hidden','Virtual','Identity','Default length','PK','Comment']:['Name','Type','Event','Status'],rows:rows[section]||[],
        ddlStatus:id===4?'unavailable':id===5?'size_limit':'collected'}
 };
}"""


def exercise():
    with sync_playwright() as pw:
        b=launch_chromium(pw)
        p=b.new_page(viewport={'width':1440,'height':900})
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('dialog',lambda d:d.accept())
        p.set_default_timeout(7000)
        def route(r):
            url=r.request.url
            path=url.removeprefix('https://odms.local/')
            if not url.startswith('https://odms.local/') or path not in {x.name for x in UI.iterdir()}:
                errors.append('external request')
                r.abort()
                return
            r.fulfill(path=UI/path,content_type={'html':'text/html','css':'text/css','js':'text/javascript'}[path.rsplit('.',1)[1]])
        p.route('**/*',route)
        p.add_init_script(mock.replace('status:200,data}}','status:200,ticket:m.id,data}}'))
        p.goto('https://odms.local/index.html')
        p.click('#signal')
        p.select_option('#dbProfile','DEV_READ')
        p.click('#dbTest')
        expect(p.locator('#dbIdentity')).to_be_visible()
        p.click('#dbClose')
        p.evaluate(fixture)
        p.click('#side [data-go=explore]')
        db=p.locator('#databaseWorkspace')
        def hit(text,within=None):
            (within or db).get_by_text(text,exact=True).first.click()
        pop=db.locator('.pop')
        hit('所有物件')
        nodes=db.locator('.node')
        expect(nodes).to_have_count(6)
        def pick(i,*mods):
            nodes.nth(i).click(modifiers=list(mods))
        def close():
            pop.locator('button').first.click()
        def shot(name):
            if os.environ.get('ODMS_DE_SHOTS'):
                p.screenshot(path=Path(os.environ['ODMS_DE_SHOTS'])/(name+'.png'))
        pick(0)
        expect(db.locator('#page')).to_contain_text('PERSON_ID')
        shot('columns')
        hit('Triggers')
        pick(1)
        expect(db.locator('#page')).to_contain_text('沒有可顯示')
        pick(5)
        expect(db.locator('#code')).to_contain_text('F_CHECK_STAFF')
        db.locator('.symbol').last.click(button='right')
        expect(pop).to_contain_text('參數及呼叫範本')
        close()
        pick(2)
        expect(db.locator('#page')).to_contain_text('TRG_F_COMPANY')
        expect(db.locator('.tab')).to_have_count(1)
        nodes.first.dblclick()
        expect(db.locator('#page')).to_contain_text('TRG_F_STAFF')
        hit('固定',db.locator('#viewer'))
        pick(1)
        expect(db.locator('.tab')).to_have_count(2)
        p.keyboard.press('Alt+ArrowLeft')
        expect(db.locator('#page')).to_contain_text('TRG_F_STAFF')
        print('PASS Explorer tab memory, blank triggers, package, pin and history')
        pick(1)
        n=p.evaluate('requests.length')
        pick(2,'Shift')
        pick(4,'Control')
        expect(db.locator('.deMarked.node')).to_have_count(3)
        nodes.nth(2).click(button='right')
        expect(pop).to_contain_text('已選取 3')
        shot('selection')
        assert p.evaluate('requests.length')==n
        close()
        nodes.nth(1).press('Control+a')
        expect(db.locator('.node.deMarked')).to_have_count(6)
        p.keyboard.press('Escape')
        expect(db.locator('.node.deMarked')).to_have_count(0)
        db.locator('#localQuery').fill('F_*AN')
        expect(db.locator('.node:visible')).to_have_count(1)
        hit('重設篩選')
        expect(nodes.first).to_have_attribute('title',re.compile('Last DDL'))
        pick(0)
        pick(1,'Control')
        nodes.first.press('Shift+F10')
        hit('比較物件',pop)
        expect(pop.locator('table')).to_contain_text('PERSON_ID')
        close()
        hit('摘要')
        expect(pop.locator('table')).to_contain_text('F_ORGAN')
        shot('summary')
        close()
        print('PASS Explorer selection, filter, comparison and metadata summary')
        pick(4,'Shift','Control')
        hit('操作 ▴')
        hit('匯出 DDL…',pop)
        pop.locator('select').select_option(index=1)
        hit('開始整理',pop)
        expect(pop).to_contain_text('成功 3 / 5')
        expect(pop).to_contain_text('超出大小限制')
        shot('export')
        with p.expect_download() as event:
            pop.get_by_text('僅下載成功項目 ZIP').click()
        with zipfile.ZipFile(event.value.path()) as z:
            assert z.testzip() is None
            records=json.loads(z.read('manifest.json'))['records']
            assert len(records)==5 and sum('path' in r for r in records)==3
            assert len(z.namelist())==5 and not any('DENIED' in v for v in z.namelist())
            assert records[0]['path']=='HR_SCHEMA/TABLE/F_STAFF.sql'
            assert b'CREATE TABLE F_STAFF' in z.read(records[0]['path'])
        # Simulate five authorized tables.
        p.evaluate("""()=>{
          window.originalFixture=window.aiFixture;
          window.aiFixture=m=>{
            const d=originalFixture(m);
            if(m.payload?.section==='ddl'){
              d.ddlStatus='collected';d.rows=[['CREATE TABLE '+d.item[0]+' (PERSON_ID NUMBER)']];
            }
            return d
          };
          window.writes=[];
          Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
              writeText:async s=>{if(window.rejectWrite)throw Error('denied');writes.push(s)}
          }});
          window.oldCommand=document.execCommand;
          document.execCommand=()=>false
        }""")
        def right_copy():
            nodes.first.click(button='right')
            hit('複製所選 DDL（5）',pop)
        right_copy()
        expect(db.locator('.ddlNotice')).to_contain_text('已複製 5 個物件')
        expected='\n\n'.join('CREATE TABLE '+name+' (PERSON_ID NUMBER)' for name in
            ['F_STAFF','F_ORGAN','F_COMPANY','F_DENIED','F_denied'])
        assert p.evaluate('writes')==[expected]
        p.evaluate('window.rejectWrite=true')
        right_copy()
        expect(pop.locator('textarea')).to_have_value(expected)
        hit('全選',pop)
        assert pop.locator('textarea').evaluate('t=>t.selectionEnd-t.selectionStart')==len(expected)
        with p.expect_download() as saved:
            hit('儲存 SQL',pop)
        assert saved.value.path().read_text(encoding='utf-8-sig')==expected
        p.evaluate('window.rejectWrite=false')
        hit('重新複製',pop)
        expect(pop).to_have_count(0)
        assert p.evaluate('writes')==[expected,expected]
        p.clock.set_fixed_time("2026-12-23T04:24:23Z")
        for numbered in (False,True):
            nodes.first.click(button='right')
            hit('匯出 DDL…',pop)
            pop.locator('select').select_option(index=1)
            toggle=pop.get_by_label('ZIP 檔名加上序號')
            expect(toggle).not_to_be_checked()
            if numbered:
                toggle.check()
            hit('開始整理',pop)
            with p.expect_download() as event:
                hit('下載 ZIP',pop)
            assert re.fullmatch(r'ODMS_DDL_[0-9]{8}_[0-9]{6}'+(r' \(1\)' if numbered else '')+r'\.zip',event.value.suggested_filename)
            with zipfile.ZipFile(event.value.path()) as z:
                records=json.loads(z.read('manifest.json'))['records']
                assert sorted(r['path'] for r in records)==sorted(set(z.namelist())-{'manifest.json','export-summary.html'})
                assert len(records)==5 and len(z.namelist())==7 and z.testzip() is None
                for i,r in enumerate(records,1):
                    prefix=f'{i:03}_' if numbered else ''
                    suffix='_2' if not numbered and i==5 else ''
                    assert r['path']==f"HR_SCHEMA/TABLE/{prefix}{r['name']}{suffix}.sql"
                    assert 'CREATE TABLE '+r['name'] in z.read(r['path']).decode()
        # Simulate host acknowledgements without opening an OS dialog or exposing any user data.
        p.evaluate("""()=>{
            chrome.webview.emitVersion({ddlOutput:true});
            const original=chrome.webview.postMessage;
            window.restoreHost=()=>{chrome.webview.postMessage=original;nativeDdlOutput=false};
            chrome.webview.postMessage=m=>{
                if(m.command!=='copyDdl')return original(m);
                window.nativeCopy=m.payload;
                chrome.webview.emitVersion({id:m.id,status:200,data:{state:'COPIED'}})
            }
        }""")
        right_copy()
        expect(pop).to_have_count(0)
        assert p.evaluate("""()=>Object.keys(nativeCopy).join()==='tickets'&&nativeCopy.tickets.length===5&&
            nativeCopy.tickets.every(id=>requests.some(m=>m.id===id&&m.payload.section==='ddl'))""")
        # Losing focus during the last read must require a fresh explicit action.
        p.evaluate("""()=>{
            const send=chrome.webview.postMessage;
            window.copyCalls=0;
            window.readCount=0;
            chrome.webview.postMessage=m=>{
                if(m.command==='structure'&&m.payload.section==='ddl'&&++readCount===5)
                    chrome.webview.emitVersion({ddlFocusLost:true});
                if(m.command==='copyDdl'){
                    copyCalls++;
                    if(window.reason==='HOLD'){window.heldCopy=m.id;return}
                    if(window.reason){
                        chrome.webview.emitVersion({id:m.id,status:409,data:{state:reason}});
                        return
                    }
                }
                send(m)
            }
        }""")
        right_copy()
        expect(pop).to_contain_text('DDL 已備妥，等待確認')
        expect(pop.locator('textarea')).to_have_value(expected)
        p.evaluate("window.dispatchEvent(new Event('focus'))")
        assert p.evaluate('copyCalls')==0
        hit('確認複製',pop)
        expect(pop).to_have_count(0)
        assert p.evaluate('[copyCalls,readCount]')==[1,5]
        for attempt in range(3):
            right_copy()
            expect(pop).to_have_count(0)
            assert p.evaluate('copyCalls')==attempt+2
        for reason,message in [('FOCUS_LOST','等待確認'),('METADATA_BUSY','資料讀取仍在進行'),
                               ('SESSION_EXPIRED','連線已逾時'),('DDL_EXPIRED','定義已失效'),
                               ('CLIPBOARD_BUSY','剪貼簿使用中')]:
            p.evaluate('state=>window.reason=state',reason)
            right_copy()
            expect(pop).to_contain_text(message)
            close()
        p.evaluate("window.reason='HOLD'")
        right_copy()
        expect(pop).to_contain_text('正在複製')
        close()
        assert p.evaluate("requests.some(r=>r.command==='cancel'&&r.id===heldCopy)")
        p.evaluate("chrome.webview.emitVersion({id:heldCopy,status:200,data:{state:'COPIED'}})")
        expect(db.locator('.ddlNotice')).to_have_count(0)
        p.evaluate('window.reason=null')
        print('PASS DE61–70 repeated copy, focus change during metadata, confirmation and distinct failures')
        nodes.first.click(button='right')
        hit('匯出 DDL…',pop)
        pop.locator('select').select_option(index=1)
        hit('開始整理',pop)
        for state,msg in [('cancelled','已取消儲存'),('blocked','安全檢查'),('failed','儲存失敗'),('saved','檔案已儲存')]:
            with p.expect_download() as event:
                hit('下載 ZIP',pop)
            assert event.value.path().stat().st_size>0
            expect(pop).to_contain_text('正在等候儲存確認')
            p.evaluate("""state=>chrome.webview.emitVersion({downloadUri:[...ddlDownloads.keys()][0],downloadState:state})""",state)
            expect(pop).to_contain_text(msg)
        close()
        p.evaluate('restoreHost()')
        print('PASS DE51–60 native references, timestamped ZIP, completion, rejection and cancellation')
        p.evaluate('window.aiFixture=originalFixture;true')
        right_copy()
        expect(pop).to_contain_text('資料不完整')
        assert len(p.evaluate('writes'))==2
        hit('僅複製成功項目（3）',pop)
        expect(pop).to_have_count(0)
        assert p.evaluate('writes[2]')=='\n\n'.join(expected.split('\n\n')[:3])
        p.evaluate('delete navigator.clipboard;document.execCommand=oldCommand;true')
        print('PASS DE41–50 synthetic ZIP, five-table copy, refusal, recovery and partial consent')
        for size in (2,1):
            pick(0)
            if size==2:
                pick(1,'Control')
            hit('操作 ▴')
            hit('匯出 DDL…',pop)
            hit('開始整理',pop)
            with p.expect_download() as event:
                hit('下載 SQL',pop)
            assert event.value.path().read_text().count('CREATE TABLE')==size
        print('PASS Explorer DDL SQL, ZIP, blocked definitions and manifest')
        hit('Columns')
        db.locator('#page tbody tr').first.click()
        db.locator('#page tbody tr').last.click(modifiers=['Shift'])
        db.locator('#page tbody tr').first.click(button='right')
        hit('SELECT',pop)
        expect(pop.locator('pre')).to_contain_text('SELECT PERSON_ID, STAFF_NAME, EMAIL')
        close()
        # Delay the real host boundary without changing the application module.
        p.evaluate("""()=>{
            const host=window.chrome.webview, send=host.postMessage;
            host.postMessage=m=>{
                if(!window.deferRead||m.command!=='structure')return send(m);
                window.deferRead=false;window.releaseRead=()=>send(m)
            };
            window.deferRead=true;
        }""")
        pick(3)
        expect(db.locator('#viewStatus')).to_be_visible()
        pick(4)
        pick(2)
        p.evaluate('window.releaseRead()')
        expect(db.locator('#viewer h2')).to_have_text('F_COMPANY')
        pick(0)
        hit('操作 ▴')
        hit('匯出 DDL…',pop)
        p.evaluate('window.deferRead=true')
        hit('開始整理',pop)
        hit('取消整理',pop)
        assert p.evaluate("requests.at(-1).command==='cancel'")
        p.evaluate('window.releaseRead()')
        expect(pop).to_have_count(0)
        pick(0)
        hit('Columns')
        print('PASS Explorer last navigation wins and export cancellation ignores late messages')
        hit('偏好設定',db.locator('header'))
        pop.locator('input').nth(3).check()
        hit('套用',pop)
        assert 'F_STAFF' not in p.evaluate("localStorage.getItem('odms.explorer.v10')")
        for width in (1440,1184,944,740,390):
            p.set_viewport_size({'width':width,'height':720})
            assert db.locator('#shell').evaluate('x=>x.scrollWidth<=x.clientWidth+1')
        assert not errors,errors
        assert not p.evaluate("requests.some(r=>r.command.startsWith('pilot/'))")
        print('PASS Explorer columns, SQL preview, preferences, viewport and isolation')
        b.close()


if __name__=='__main__':
    exercise()
