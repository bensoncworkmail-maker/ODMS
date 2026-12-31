"""Deterministic build: one source, three editions. No external packages or network."""
from pathlib import Path
import argparse, hashlib, base64, html, re
import xml.etree.ElementTree as ET
root=Path(__file__).resolve().parents[1]; ui=root/'src/ODMS.WebUI'
parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
modules=['state','data-parser','sql-generator','workspace','native-bridge','object-explorer','ai-context','connection','desktop-workspace','version-history']
version=ET.parse(root/'Version.props').findtext('./PropertyGroup/Version','')
if not re.fullmatch(r'\d+\.\d+\.\d+-rc\.\d+(?:\.\d+)?',version):
    raise SystemExit('Expected an RC version in Version.props')
history=[]
for section in re.split(r'^## ',(root/'CHANGELOG.md').read_text(encoding='utf-8'),flags=re.M)[1:]:
    title,_,body=section.partition('\n')
    if title.strip()=='Unreleased':
        continue
    current=not history
    if current and title.split()[0].lstrip('v')!=version:
        raise SystemExit('First changelog release must match Version.props')
    notes=''.join('<li>'+html.escape(line.removeprefix('- '))+'</li>' for line in body.splitlines() if line.strip())
    badge='<strong>目前版本</strong> ' if current else ''
    history.append('<details'+(' open' if current else '')+'><summary>'+badge+html.escape(title)+'</summary><ul>'+notes+'</ul></details>')
if not history:
    raise SystemExit('No version history')
sidebar='''<aside class="desktop-rail" aria-label="桌面工作區"><div class="rail-brand"><strong>ODMS</strong><button id="desktopRailToggle" type="button" aria-label="收合導覽" aria-expanded="true" title="收合導覽">«</button></div><small>DESKTOP / DEV</small><div class="rail-label">工作區</div><button id="desktopConnections" type="button" title="資料庫連線"><span aria-hidden="true">◇</span><span class="rail-text">資料庫連線</span></button><button id="desktopImport" type="button" title="快速匯入"><span aria-hidden="true">＋</span><span class="rail-text">快速匯入</span></button><nav aria-label="工作區頁面"><button data-page="data" type="button" title="資料工作區"><span aria-hidden="true">01</span><span class="rail-text">資料工作區</span></button><button data-page="procedure" type="button" title="參數映射"><span aria-hidden="true">02</span><span class="rail-text">參數映射</span></button><button data-page="policy" type="button" title="執行策略"><span aria-hidden="true">03</span><span class="rail-text">執行策略</span></button></nav><div class="rail-label">工具</div><button id="desktopDatabase" type="button" title="Database Explorer"><span>◫</span><span class="rail-text">Database Explorer</span></button><button id="desktopObjects" type="button" title="物件瀏覽"><span aria-hidden="true">▦</span><span class="rail-text">物件瀏覽</span></button><button id="desktopAi" type="button" title="AI Context Export"><span aria-hidden="true">AI</span><span class="rail-text">AI Context Export</span></button><button data-dock="validation" type="button" title="資料驗證"><span aria-hidden="true">✓</span><span class="rail-text">資料驗證</span></button><button data-dock="verify" type="button" title="核對與日誌"><span aria-hidden="true">≡</span><span class="rail-text">核對與日誌</span></button><button data-dock="output" type="button" title="SQL 預覽"><span aria-hidden="true">⌘</span><span class="rail-text">SQL 預覽</span></button><button id="desktopTemplates" type="button" title="範本庫"><span aria-hidden="true">▤</span><span class="rail-text">範本庫</span></button><div class="rail-foot"><button type="button" id="railHistory">v__VERSION__<br><span data-build></span><br>查看更新歷史</button>唯讀 · 禁止執行</div></aside>'''
def source_hash(body):
    digest=base64.b64encode(hashlib.sha256(body.encode('utf-8')).digest()).decode('ascii')
    return "'sha256-"+digest+"'"

errors=[]
def write(p,s):
    b=s.encode('utf-8')
    if args.check:
        if not p.is_file():
            errors.append(f'Missing generated file: {p.relative_to(root)}')
        elif p.read_bytes()!=b:
            errors.append(f'Stale generated file: {p.relative_to(root)}')
    else:
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
for edition,label,output in [('offline','Offline Edition',root/'ODMS_Offline.html'),('legacy','Legacy Connector (development)',root/'Connector/wwwroot/index.html'),('desktop','Desktop Release Candidate',ui/'dist/desktop/index.html')]:
    text=(ui/'index.template.html').read_text(encoding='utf-8'); code='const ODMS_EDITION="'+edition+'";\n'; scripts=[(m+'.js',(ui/'modules'/f'{m}.js').read_text(encoding='utf-8')) for m in modules];css=(ui/'styles/base.css').read_text(encoding='utf-8')
    if edition=='desktop':
        scripts.insert(modules.index('connection'),('connection-center.js','const phase2j='+(ui/'phase2j.json').read_text(encoding='utf-8')+';\n'+(ui/'modules/review-2j.js').read_text(encoding='utf-8')+'\n'+(ui/'modules/connection-center.js').read_text(encoding='utf-8')))
        scripts.insert(modules.index('connection'),('database-explorer.js',(ui/'modules/database-explorer.js').read_text(encoding='utf-8')))
        scripts.insert(modules.index('connection'),('review.js',(ui/'modules/review.js').read_text(encoding='utf-8')))
        text=text.replace('</body>',(ui/'database-explorer.html').read_text(encoding='utf-8')+'</body>')
        scripts.append(('clipboard.js',(ui/'modules/clipboard.js').read_text(encoding='utf-8')))
        for feature in ('workflow','acceptance'):
            body=(ui/'modules'/(feature+'.js')).read_text(encoding='utf-8')
            if feature=='acceptance':
                reference=(ui/'rc26-reference.json').read_text(encoding='utf-8')
                review=(ui/'modules/acceptance-review.js').read_text(encoding='utf-8')
                body='const rc26Reference='+reference+';\n'+review+'\n'+body
                body="const phase2h="+(ui/"phase2h.json").read_text(encoding="utf-8")+";\nconst phase2g="+(ui/'phase2g.json').read_text(encoding='utf-8')+";\n"+body
            scripts.append((feature+'.js',body))
        scripts.append(('development.js',(ui/'modules/development.js').read_text(encoding='utf-8')))
        scripts.append(('batch-studio.js',(ui/'modules/batch-studio.js').read_text(encoding='utf-8')))
        scripts.append(('navigation.js',(ui/'modules/navigation.js').read_text(encoding='utf-8')))
        text=text.replace('<header>',(ui/'navigation.html').read_text(encoding='utf-8')+'<header>',1)
        if hashlib.sha256((output.parent/'rc261-images.js').read_bytes().replace(b'\r\n',b'\n')).hexdigest()!='f84c5dd03f75291a9f6736bdaf46339f61012a1afa03f7648fd600862f6ae9bc':
            raise SystemExit('Unexpected RC26.1 historical image bundle')
        workbench="const phase2i="+(ui/"phase2i.json").read_text(encoding="utf-8")+";\nconst rc261Runs="+(ui/"rc261-runs.json").read_text(encoding="utf-8")+";\n"
        scripts.append(('workbench.js',workbench+(ui/'modules/workbench.js').read_text(encoding='utf-8')))
        scripts.append(('rehearsal.js',(ui/'modules/rehearsal.js').read_text(encoding='utf-8')))
        target=output.parent;write(target/'edition.js',code);write(target/'styles.css',css+'\n'+(ui/'styles/desktop.css').read_text(encoding='utf-8')+'\n'+(ui/'styles/navigation.css').read_text(encoding='utf-8')+'\n'+(ui/'styles/workbench.css').read_text(encoding='utf-8'))
        for name,body in scripts:write(target/name,body)
        js='\n'.join('<script src="'+name+'"></script>' for name in ['edition.js']+[n for n,_ in scripts]);styles='<link rel="stylesheet" href="styles.css">';csp="script-src 'self'"
        shadow_styles=re.findall(r'<style>(.*?)</style>',text,re.S)
        if len(shadow_styles)!=1:
            raise SystemExit('Unexpected desktop style template')
        text=text.replace('__ODMS_STYLE_CSP__',"style-src 'self' "+source_hash(shadow_styles[0])).replace("form-action 'none'","form-action 'none'; frame-src 'none'; worker-src 'none'")
        text=text.replace('沒有長駐 DB Session','沒有長駐 DB Session；15 分鐘閒置或 2 小時後需重新連線').replace('Database Connector · 安全連線','Desktop · 安全連線').replace('不會保存或要求 Oracle 密碼','Oracle 密碼僅暫存於原生記憶體，不傳入 WebView、不寫入磁碟').replace('Connector 啟動器','Desktop 原生視窗').replace('直接開啟 HTML 不會連接資料庫。請依 ZIP 內 README 啟動 C# Connector，並使用終端顯示的私人啟動連結。現有離線功能仍可使用。','Native Bridge 尚未就緒；請從 ODMS.Desktop.exe 啟動。現有離線功能仍可使用。')
    else:
        combined=code+'\n'.join(body for _,body in scripts);js='<script>\n'+combined+'</script>';styles='<style>\n'+css+'</style>'
        csp="script-src "+source_hash('\n'+combined)
        text=text.replace('__ODMS_STYLE_CSP__',"style-src "+source_hash('\n'+css))
    text=text.replace('<!-- ODMS_SCRIPTS -->',js).replace('<!-- ODMS_STYLES -->',styles).replace('__ODMS_SCRIPT_CSP__',csp).replace('__ODMS_EDITION_LABEL__',label+' · Oracle 19c').replace('__ODMS_BODY_CLASS__','desktop' if edition=='desktop' else '').replace('<!-- ODMS_SIDEBAR -->',sidebar if edition=='desktop' else '')
    text=text.replace('__VERSION__',version).replace('__HISTORY__',''.join(history))
    build='__ODMS_HOST_REVISION__' if edition=='legacy' else 'unknown'
    if edition=='offline':
        build=hashlib.sha256(text.encode('utf-8')).hexdigest()[:12]
    if edition=="desktop":
        from review_bundle import review_bundle
        review_bundle(ui,text.replace("__BUILD__",build),scripts,write,target)
    write(output,text.replace('__BUILD__',build))
if errors:
    raise SystemExit('\n'.join(errors+['Regenerate with python tools/build-webui.py and review the diff.']))
print('PASS generated WebUI artifacts' if args.check else 'Built Desktop / Offline / legacy WebUI')
