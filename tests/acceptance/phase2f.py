"""Synthetic DOM measurements and privacy-preserving acceptance metadata."""
from pathlib import Path
import base64
import hashlib
import os

SIZES = ((944,636), (1184,636), (1440,900), (1920,1080), (390,730))
MEASURE = """() => {
 const library=document.querySelector('#libraryBtn'),more=document.querySelector('.mappingMore summary');
 const a=library.getBoundingClientRect(),b=more.getBoundingClientRect(),style=getComputedStyle(more.parentNode);
 return {delta:Math.abs((a.top+a.bottom-b.top-b.bottom)/2),gap:b.left-a.right,
    height:a.height,other:b.height,border:parseFloat(style.borderTopWidth),
    clipped:[library,more].some(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1),
    overflow:document.documentElement.scrollWidth>innerWidth+2||b.right>innerWidth+1||a.left<0,
    overlap:!!document.querySelector('.batchActions')&&document.querySelector('#proc').getBoundingClientRect().top<
      document.querySelector('.batchActions').getBoundingClientRect().bottom&&
      document.querySelector('#proc').getBoundingClientRect().bottom>document.querySelector('.batchActions').getBoundingClientRect().top}
}"""


def valid(r):
    return (r['delta']<=1 and 6<=r['gap']<=8 and r['height']==r['other']>0
            and not any(r[k] for k in ('border','clipped','overflow','overlap')))


def measure(page,out):
    out['metrics']=[]
    for w,h in SIZES:
        page.set_viewport_size(dict(width=w,height=h))
        for density in (0,1,2):
            page.select_option('#density',index=density,force=True)
            page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
            r=page.evaluate(MEASURE)
            out['metrics'].append(dict(width=w,viewport=h,density=density,**r))
            if not valid(r):
                out['faultImage']=base64.b64encode(page.screenshot(type='jpeg')).decode()
                raise AssertionError(('Layout',w,h,density,r))
    page.select_option('#density',index=0,force=True)
    page.locator('#libraryBtn').focus()
    page.keyboard.press('Tab')
    assert page.locator('.mappingMore summary').evaluate("e=>e===document.activeElement&&getComputedStyle(e).outlineStyle!=='none'")
    page.keyboard.press('Enter')
    assert page.locator('.mappingMore').evaluate('e=>e.open')
    page.keyboard.press('Escape')
    assert not page.locator('.mappingMore').evaluate('e=>e.open')
    page.fill('#proc','DEMO.'+'A'*110)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+2")
    page.fill('#proc','')
    page.evaluate("document.scrollingElement.scrollTop=0")


def snapshot():
    """Compare in memory only. Never read credentials, caches, profile contents or clipboard."""
    if os.name!='nt' or not os.environ.get('LOCALAPPDATA'):
        return None
    directory=Path(os.environ['LOCALAPPDATA'])/'ODMS'
    try:
        path=directory/'desktop-window.json'
        if not path.exists():
            return ('absent',)
        if path.is_symlink() or path.stat().st_size>65536:
            return None
        return path.stat().st_mtime_ns,hashlib.sha256(path.read_bytes()).digest()
    except OSError:
        return None


def actions(meta):
    from recovery import failed
    hints={'Build':'核對 .NET 10 SDK 及 Windows Desktop Runtime，再檢查建置。','Integrity':'確認本機提交和受追蹤檔案，勿重建清單掩蓋差異。',
           'Preflight':'檢查先決條件與驗收 venv。','Visual':'查看尺寸、密度與元件量測，核對溢出及遮擋。',
           'Explorer':'檢查五筆合成 DDL、確認流程及 ZIP 清單。','WPF / WebView2':'核對 WebView2 版本、互動桌面及來源限制。',
           'Windows DDL Clipboard':'若剪貼簿非空，保留內容。可在獨立空白工作階段重測。',
           'Settings isolation':'保留設定並核對是否同時開啟桌面程式。不要自動覆寫。'}
    try:
        failed(meta,meta['revision'],meta['dirty'])
        retry='同一乾淨提交可選 R，其後完整重跑 F'
    except ValueError:
        retry='修正後重跑 F'
    result=[[c['name'],c['status'],hints.get(c['name'],'檢視測試組及先決條件。'),retry if c['status']=='FAIL' else 'F']
            for c in meta['checks'] if c['status']!='PASS' and c['name'] not in ('Oracle 19c','Windows DPI','Stable')
            and not (c['name']=='Windows DDL Clipboard' and meta.get('nativeDiagnostics',{}).get('clipboard') in ('OCCUPIED','CHANGED'))]
    for key in meta['nativeAlerts']:
        state=meta['native'][key]['decision']
        result.append([key,state,{'ENV DIFF':'在核准的相同環境重測。','MISSING':'保留候選截圖，待人工批准基準。'}.get(state,'檢視同環境差異圖與元件位置。'),'F'])
    return result


def history(folder,version):
    import json
    result=[]
    for file in sorted(folder.glob('*/acceptance.json'),reverse=True)[:8]:
        try:
            if file.is_symlink() or file.stat().st_size>4000000:
                continue
            row=json.loads(file.read_text(encoding='utf-8'))
            if row.get('version')!=version or row.get('mode')!='local':
                continue
            result.append([file.parent.name[:16],*[sum(x['status']==k for x in row['checks'])
                                                     for k in ('PASS','FAIL','NOT RUN')]])
        except (ValueError,OSError,TypeError,KeyError,AttributeError,RecursionError):
            continue
    return result
