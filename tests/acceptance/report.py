"""Offline HTML. Render only bounded diagnostics and synthetic images."""
from collections import Counter
from html import escape
import json
import re
from pathlib import Path


def h(value):
    return escape(str(value))


def badge(status):
    return f'<b class="{status.split()[0]}">{status}</b>'


def table(head, rows):
    return '<div class="scroll"><table><thead><tr>'+''.join('<th>'+x+'</th>' for x in head.split('|'))+'</tr></thead><tbody>'+''.join(
        '<tr>'+''.join('<td>'+str(v)+'</td>' for v in row)+'</tr>' for row in rows)+'</tbody></table></div>'


def decision_panel(meta):
    info='兩端分別通過已核准基準。保留環境差異，無須降級。' if meta['environmentStatus']=='APPROVED VARIANT' else '各場景須符合正式基準與 3% 門檻。'
    return table('驗收項目|判定|依據',[
        ['功能一致性',h(meta['functionalParity']),'同一提交的檢查、D01–D200、WebUI 與佈局'],
        ['已核准環境',h(meta['environmentStatus']),info+' 本輪 '+h(meta['approvedWebView2'] or '—')+
         '　Push CI '+h(meta['ciApprovedWebView2'] or '—')],
        ['剪貼簿驗收',h(meta['clipboardAcceptance']),'本輪 '+h(meta['clipboardGuard'] or meta['clipboardAcceptance'])+
         '　Push CI '+h(meta['ciClipboardAcceptance'])+'。略過不計通過。']])


def native_panel(d):
    if not d:
        return ''
    tips={'FOCUS':'保持桌面可互動，測試期間避免切換視窗。',
          'SAFETY_CHECK':'停止操作並覆核主機安全政策。不要略過檢查。',
          'CLIPBOARD':'確認前景視窗、剪貼簿狀態及合成 DDL 讀回。',
          'RUNTIME_MISSING':'請確認 WebView2 Runtime 已安裝。',
          'STARTUP':'核對 Runtime、啟動權限和桌面工作階段。',
          'WINDOW_STATE':'核對視窗關閉與隔離偏好檔的還原。',
          'TIMEOUT':'查看最後到達的階段及耗時。',
          'CAPTURE_OR_VALIDATION':'核對視窗尺寸、來源與 PNG 證據完整性。',
          'UI_CHECK':'核對當前畫面、縮放及介面狀態。'}
    result='<section id="nativeDiag"><h2>Windows 原生診斷</h2>'
    result+=table('結果|分類|到達階段|WebView2|剪貼簿|擷取輸出',[[badge(d['status']),h(d['category']),h(d['stage']),h(d['runtime']),h(d['clipboard']),str(len(d['captures']))+' / 8']])
    if d['category'] in tips:
        result+='<p>'+tips[d['category']]+' 分類標示失敗位置，原因仍須覆核。</p>'
    if d.get('exception'):
        result+=f"<p>{h(d['exception'])} · 0x{h(d['hresult'])} · 例外行號 {h(d['line'] or '無符號資訊')}</p>"
    if d.get('image'):
        result+='<p>'+('失敗時畫面' if d['image']=='failure.png' else '最後一次擷取，可能早於失敗')+' · '+h(d['image'])+'</p>'
    result+='<p>本機報告目錄內的 NativeDiagnostics.zip 只包含診斷摘要及可用的失敗畫面。OCCUPIED 或 CHANGED 表示保留剪貼簿，略過讀回。</p>'
    result+=table('場景|DPI|縮放|寬|高|側欄|密度|DPR',[[h(v) for v in row] for row in d['views']])
    result+='<details><summary>階段紀錄 · 累計毫秒</summary>'+table('階段|毫秒',[[h(k),str(ms)] for k,ms in d['steps']])+'</details></section>'
    return result



def phase_panel(meta,data):
    import base64
    from phase2f import valid
    spec=json.loads(Path(__file__).with_name('phase2f.json').read_text(encoding='utf-8'))
    statuses=Counter(c['status'] for c in meta['checks'])
    summary={k:meta[k] for k in ('version','revision','status','readiness','stable','nextSteps')}
    token=base64.b64encode(json.dumps(summary,ensure_ascii=False,indent=2).encode()).decode()
    result='<section id="phase"><h2>驗收總覽　/　Phase 2J</h2>'
    result+='<div class="cards">'+''.join(f'<article><small>{k}</small><strong>{v}</strong></article>' for k,v in [
        ('檢查通過',statuses['PASS']),('失敗項目',statuses['FAIL']),('未執行',statuses['NOT RUN']),
        ('需求追蹤',len(meta['rows']))])+'</div>'
    result+=f'<a download="ODMS_summary.json" href="data:application/json;base64,{token}">下載本次摘要</a>'
    result+='<h3>需要留意</h3>'+table('步驟|狀態|修復建議|重跑',[[h(x) for x in r] for r in meta['nextSteps']])
    result+='<p>請另行安排 Oracle 19c、多螢幕 DPI 及 Stable 驗收。R 只適用於同版本最近一次失敗的本機完整驗收。</p>'
    result+='<details><summary>歷史比較 · 同版最近八次本機驗收</summary>'+table('紀錄|通過|失敗|未執行',
        [[h(x) for x in row] for row in meta['history']]+[['本次',statuses['PASS'],statuses['FAIL'],statuses['NOT RUN']]])+'</details>'
    result+='<details><summary>Phase 2F.1～2F.160 · 驗證途徑</summary>'+table('編號|項目|驗證方式|證據',
        [(f'2F.{i}',h(title),h(desc),f'<a href="#{target}">查看</a>') for i,(title,desc,target) in enumerate(spec['tasks'],1)])+'</details>'
    result+='<details><summary>DE01～DE70 · 群組追蹤</summary><p>共用 Explorer 測試組，個別編號仍需對照操作。</p><input placeholder="搜尋 DE 編號或名稱" oninput="for(const r of this.nextElementSibling.querySelectorAll(\'tbody tr\'))r.hidden=!r.textContent.toUpperCase().includes(this.value.toUpperCase())">'+table('編號|需求|測試組',[(f'DE{i:02}',h(n),'Explorer' if i<=40 else 'Explorer / DesktopPolicyChecks' if i<=60 else 'Explorer / WPF') for i,n in enumerate(spec['de'],1)])+'</details></section>'
    result+='<section id="metrics"><h2>UI 量測　/　範本庫與更多</h2><p>中心線 ≤ 1 px，間距 6–8 px，按鈕等高。檢查分隔線、裁切、溢出與底部操作列。</p>'+table('視窗|模式|中心差|間距|高度|判定',
        [(f"{r['width']} × {r['viewport']}",['標準','緊湊','專注'][r['density']],r['delta'],r['gap'],r['height'],badge('PASS' if valid(r) else 'FAIL')) for r in meta['metrics']])
    result+='<h3>貼上映射 · 捲至最後一欄</h3>'+table('寬度|底欄遮擋 px|底欄位移 px|完整可見',
        [(r['width'],r['overlap'],r['displacement'],'是' if r['inside'] and not r['overflow'] else '否') for r in data.get('pasteBounds',[])])
    result+='<p>2F.26–160 為原型操作與人工核對清單。各項的連結指向相關證據，開啟情境不計為通過。</p>'
    result+='<h3>RC28.6 · 工作區量測（px）</h3>'+table('寬度|範本工具列中心差|分類中心差|名稱左緣偏差|SQL 可見高度|操作列溢出',
        [(r['width'],r['toolbar'],r['filters'],h(r['align'] if r['align'] is not None else '未量測'),r.get('output','未量測'),r.get('overflow','未量測')) for r in data.get('workspaceMetrics',[])])
    result+='<h3>原生畫面覆核</h3><p>ENV DIFF 表示執行環境不同，MISSING 表示未核准基準。兩者均不自動更新參考圖。</p>'+table('畫面|尺寸|判定|差異率',
        [(h(k),h(v.get('size')),h(v.get('decision')),'未比較' if v.get('drift') is None else h(v['drift'])+'%') for k,v in meta.get('native',{}).items()])
    if data.get('faultImage'):
        result+='<img alt="量測失敗" src="data:image/jpeg;base64,'+data['faultImage']+'">'
    result+='</section><section id="workspaces"><h2>五個工作區　/　Chromium 實測</h2><p>使用隔離合成資料。點擊圖片放大，原生 WebView2 截圖另列。</p>'
    for name,title,labels in [('templates','範本庫','清單 搜尋 尺寸記憶'),('explorer','Database Explorer','物件樹 收合 搜尋'),
                              ('generator','SQL Generator','目標 SQL 欄位'),('paste','貼上資料映射','輸入 衝突 確認'),('mapping','程序與參數映射','引導 Function Procedure')]:
        images=[v for k,v in data.get('workspaces',{}).items() if k.startswith(name+'-')]
        result+='<details><summary>'+title+'　'+str(len(images))+' / 3</summary><div class="pair">'
        for label,img in zip(labels.split(),images):
            result+=f'<div>{label}<img loading="lazy" alt="{title} {label}" src="data:image/jpeg;base64,{img}"></div>'
        result+='</div></details>'
    return result+'</section>'+native_panel(meta.get('nativeDiagnostics'))


def render(meta, screens, folder=None, data=None):
    refs=json.loads(Path(__file__).with_name('prototypes.json').read_text())
    rows=meta['rows']
    totals=Counter(x['status'] for x in rows)
    tests=meta['checks']
    names={'home':'工作首頁','generator':'SQL Generator','compare':'比較與快照',
           'map':'參數映射','strategy':'執行策略','results':'結果分析','s0':'匯入','s1':'映射','s2':'策略'}
    title='ODMS · v'+h(meta['version'])
    dirty=' · 工作目錄有異動' if meta['dirty'] else ''
    count=sum(t['status']=='FAIL' for t in tests)
    cards=[('直接證據',totals['PASS']),('部分覆蓋',totals['REVIEW']),('缺少證據',totals['NOT RUN']),('失敗測試組',count)]
    manual=[c['name'] for c in tests if c['status']=='NOT RUN']
    info=''.join('<article><small>'+k+'</small><strong>'+str(v)+'</strong></article>' for k,v in cards)
    topics=['視覺密度','範本搜尋、收藏與最近使用','物件樹與全域搜尋','多分頁草稿','目標展開與收合','九欄貼上與兩欄映射','欄位固定與篩選','程序分類與鍵盤','第 201 筆及跨頁查詢','參數與簽名分頁','取消進行中請求','固定操作列與核對','分隔比例記憶','四種寬度','資料隔離及禁止執行']
    phase=table('項目|原型 v9 操作|自動化證據',[
        (f'2E.{i}',h(t),badge('PASS' if f'2E.{i}' in meta.get('phase2e',[]) else 'NOT RUN'))
        for i,t in enumerate(topics,1)])
    audit=meta['evidenceAudit']
    proof='　·　'.join(name+' '+('一致' if audit[key] else '未通過') for key,name in
                       [('web','WebUI 網格'),('native','原生 PNG 與重開量測'),('diagnostics','視窗與剪貼簿診斷')])
    env_rows=[(h(scene),h(field),h(value),h(reference))
              for scene,changes in meta.get('environmentDetails',{}).items()
              for field,value,reference in changes]
    panel=decision_panel(meta)
    trace=meta.get('clipboardTrace',{})
    if trace.get('events'):
        panel+='<h3>剪貼簿診斷 · '+h(trace['selection'])+'</h3>'+table('階段|狀態|自上次檢查變動',
            [[h(stage),h(state),'有' if changed else '—'] for stage,state,changed in trace['events']])
        panel+='<p>只記錄階段、狀態與變動，不記錄內容。B 只接受同一固定版最近一次符合條件的完整驗收。</p>'
    comparison=table('場景|差異欄位|本輪實測|Push CI',env_rows) if env_rows else ''
    intro=f"""<header><div><span>ODMS　 /　 RC28.6 · PHASE 2J　 /　 v{h(meta['version'])}</span>
    <h1>自動驗收與畫面比較　{badge(meta['status'])}</h1>
    <p>Build <code title="{h(meta['revision'])}">{h(meta['revision'][:12])}</code>{dirty}　·　{h(meta['system'])}　·　{h(meta['utc'])}</p>
    </div><button onclick="print()">列印報告</button></header>
    <nav><a href="#phase">驗收總覽</a><a href="#metrics">UI 量測</a><a href="#workspaces">五個工作區</a><a href="#gates">驗收結果</a><a href="#cases">15 個情境</a><a href="#visual">畫面比較</a><a href="#native">原生截圖</a><a href="#sizes">視窗檢查</a><a href="#index">D01–D200</a></nav>
    <main><div class="cards">{info}</div>
    {panel}<p>必要測試 {meta['requiredPassed']} / {meta['requiredTotal']}　·　CI {h(meta['comparison'])}　·　剪貼簿保護 {h(meta['clipboardGuard'] or '—')}。
    保護略過仍是 NOT RUN。若需補驗，請在獨立空白工作階段選 B 獨立補驗。環境不符的場景不計算原生畫面漂移。</p>
    <p>本輪證據　{proof}</p>{comparison}
    <p>正式基準 {h(meta['baselineReview']['build'][:12])}　·　{'原檔一致' if meta['baselineReview']['intact'] else '檔案不符，停止放行'}
   　·　WebUI 待覆核 {len(meta['baselineReview']['webReview'])} / 6　·　原生待覆核 {len(meta['baselineReview']['nativeReview'])} / 8。</p>
    <aside><strong>發佈仍需覆核</strong>　未執行項目包括 {h('、'.join(manual))}。先檢查 FAIL，再看 REVIEW 與 NOT RUN。這份報告不會授權合併或執行 SQL。</aside>
    <div class="pair"><article><small>PR 審閱條件</small><h2>{h(meta['readiness'])}</h2>
    <p>直接操作證據 {totals['PASS']} / 200 · 目標 200。需有同版 CI 與本機結果一致、必要檢查通過、視覺覆核無待處理項目。READY FOR REVIEW 只代表可提交人工審閱。</p></article>
    <article><small>Stable 發佈條件</small><h2>{h(meta['stable'])}</h2><p>獨立驗收 · {h('、'.join(meta['releasePending']) or '待最終核准')}。仍需完整覆核、簽章與還原驗證。</p></article></div>
    <details open><summary>人工確認重點 · 另請核對 Phase 2J 與發布條件</summary>
    <ol><li>共用介面 D62、D122、D146–D148。切換首頁、連線、產生器與批次，核對按鈕、提示、字級及鍵盤焦點。實機跨螢幕測試請移至不同 DPI 螢幕，確認沒有裁切。</li>
    <li>D200。覆核本次差異及權限限制，保持直接執行停用。Oracle 19c 及 Stable 由獨立流程驗收。</li></ol>
    <p>本次需覆核的需求 · {h('、'.join(x['id'] for x in rows if x['status']!='PASS') or '無')}</p></details>
    <p>APPROVED VARIANT 保留核准環境的差異。ENV DIFF 須核對環境並重新驗收。缺少基準不會記為通過。</p><p>CI 與本機 · {h(meta['comparison'])}　來源 · {h(meta['ciSource'])}　差異項目 · {h('、'.join(meta['differences']) or '—')}　尚未通過 · {h('、'.join(meta['incomplete']) or '—')}</p>
    <p>CI ONLY 表示這是 CI 基準。MISSING 表示缺少參照。MATCH 只表示同版檢查結果一致。DIFF 可包括畫面漂移及原生視窗尺寸差異。REVIEW 仍需人工覆核，沒有自動合併權限。</p>
    <p>若有失敗，請查看同目錄的 failures.json，按診斷建議選 F 或 R。重試不會取代完整驗收。沿用 57 項補充契約，新增操作檢查點須與原有證據一同通過，未能完整驗證的需求仍保留 REVIEW。</p>
    <details open><summary>Database Explorer · DE01–DE70</summary><p>Explorer 自動檢查組　{badge(next((x["status"] for x in tests if x["name"]=="Explorer"),"NOT RUN"))}</p><p>以合成 Metadata 驗證跨物件分頁、預覽、多選、欄位操作、摘要、比較及 SQL／ZIP 匯出。此狀態只代表測試組結果。實機權限與畫面仍需覆核。</p></details>
    <details open><summary>Phase 2E.1～2E.15 · 五個工作區</summary>
    <p>以下項目使用 Chromium、模擬主機及合成資料。獨立列出原有 15 個批次情境與 D01～D200。視覺偏差請另外查看畫面比較。</p>{phase}</details>
    <details><summary>Phase 2D.1～2D.10 · 設計與 PR 技術審查</summary>
    <p>2D.1–2D.6　共用元件、導覽斷點、操作層級、密度、訊息、首頁及批次。2D.7–2D.8　分環境比對，版面異常阻擋審查。</p>
    <p>2D.9　{ "　".join(h(r['id'])+' '+h(r['status']) for r in meta['rows'] if r.get('design')) }</p>
    <p>2D.10　{h(meta['readiness'])} · Stable {h(meta['stable'])}。需同版乾淨本機與 CI 一致，所有檢查有證據，並獨立覆核安全及視覺。禁止自動合併。</p></details>
    <h2 id="gates">01　驗收結果</h2><p>PASS 代表指定測試完成。REVIEW 代表部分覆蓋、視覺差異或外部驗收待確認。缺少應有證據會使自動檢查失敗。CI 步驟時間請見 Actions。</p>"""
    intro=intro.replace('<main>', '<main>'+phase_panel(meta,data or {}))
    checks=table('檢查項目|狀態|秒|執行依據',[(h(x['name']),badge(x['status']),x['seconds'] if x['seconds'] is not None else '—',h(x['detail'])) for x in tests])
    cases=[]
    for i,(label,ids) in enumerate(meta['scenarios'],1):
        subset=[rows[n-1] for n in ids]
        status=next((k for k in ['NOT RUN','REVIEW'] if any(x['status']==k for x in subset)),'PASS')
        cases.append((f'{i:02}',h(label),badge(status),' '.join(f'<button onclick="lookup(this.innerText)">{x["id"]}</button>' for x in subset)))
    scenarios='<h2 id="cases">02　批次處理 · 15 個情境</h2><p>狀態取自下列對應檢查點。按編號查看自動測試依據。多項需求可共用同一組操作。</p>'+table('編號|情境|證據|對應需求',cases)
    visual="""<h2 id="visual">03　原型與 Desktop WebUI</h2>
    <p>首頁、映射及策略使用 v8；產生器、比較、結果分析保留 v5–v7 的詳細版面參考。左圖為核准原型，右圖為模擬 WebView2 的 Chromium 實測，皆以 1440 × 900 擷取再縮小。原型導覽及合成資料有差異。色差圖以亮度差超過 35 的像素比例提示人工覆核。</p>
    <p>比較與快照保留 RC19（2978d8665b4d），其餘五個場景使用 RC28.2（dbc3f55cb2bf）的 64 × 40 亮度網格。亮度差超過 22 的區塊多於 3% 就需檢視。0% 仍可能有細小文字差異。點圖可放大。</p>"""
    import base64
    native='<h2 id="native">Windows 原生 WebView2 · 實測</h2><p>擷取隔離視窗內的 WebView2 內容。保留 RC19 的 4 組基準，加入 RC28.2 的 158 和 159 環境各 8 組。使用同場景、像素、CSS 視窗、側欄、密度、WebView2、DPI、縮放及裝置比例的獨立基準。MISSING 表示未建立基準，ENV DIFF 表示環境不符，均須覆核。亮度網格漂移超過 3% 或畫面像素尺寸不同時請核對。125% 與 150% 是 WebView2 縮放，實際 Windows DPI 詳見測試組。</p>'
    frames=meta.get('native',{})
    if not frames:
        native+='<aside>此輪未取得完整原生截圖，請檢查 WPF / WebView2 結果。</aside>'
    elif folder:
        from native import LABELS
        native+='<div class="tools" id="sceneBar"><button data-scene="all">全部畫面</button>'
        native+=''.join(f'<button data-scene="{k}">{label}</button>' for k,label in
                        LABELS.items())
        native+='</div><div class="pair" id="nativeFrames">'
        for key,label in LABELS.items():
            entry=frames[key]
            image=base64.b64encode((folder/(key+'.png')).read_bytes()).decode()
            state='REVIEW' if key in meta['nativeAlerts'] else 'PASS'
            size=' × '.join(map(str,entry['size']))
            repeat=f" · 與關閉前相差 {entry['repeat']}%" if 'repeat' in entry else ''
            env=entry.get('environment')
            detail='缺少執行環境資料'
            if env:
                runtime,dpi,zoom,w,t,rail,density,ratio=env
                detail=(f'WebView2 {runtime} · {dpi:g} DPI · 縮放 {zoom:.0%} · CSS {w} × {t} · '
                        f'側欄 {rail} px · 密度 {density} · DPR {ratio}')
            native+=f'<section data-frame="{key}"><b>{label}</b>　{badge(state)}<p>{size} · {h(entry["decision"])} · 漂移 {str(entry["drift"])+"%" if entry["drift"] is not None else "未比對"}{repeat}</p><p>{h(detail)}</p><img alt="WebView2 {label}" src="data:image/png;base64,{image}"></section>'
        native+='</div>'
    for k,x in screens.items():
        ref=refs[k]
        drift=x['drift']
        flag='FAIL' if drift is None else 'REVIEW' if drift>3 else 'PASS'
        def img(data,alt):
            return f'<img loading="lazy" alt="{alt}" src="data:image/jpeg;base64,{data}">'
        visual+=f"""<section><h3>{names[k]}　{badge(flag)}　<small>回歸差異 {drift}%　 /　原型差異 {x['pct']}%</small></h3>
        <div class="pair"><div>核准原型 v{ref['version']}{img(ref['jpeg'],'核准原型')}</div><div>實測 WebUI{img(x['actual'],'實測畫面')}</div></div>
        <details><summary>原型差異圖與來源</summary><code>SHA-256 {h(ref['source'])} · {h(ref['view'])}</code>{img(x['heat'],'差異圖')}</details></section>"""
    sizes='<h2 id="sizes">04　視窗與縮放</h2><p>依縮放比例換算 CSS 可用空間。檢查頁面溢出、指定操作按鈕重疊、截字及底列位置。沒有更改 Windows 系統設定。</p>'
    sizes+=table('解像度|模擬縮放|畫面|狀態|發現',[(f'{w} × {t}',f'{d}%',names[target],badge('REVIEW' if issues else 'PASS'),h('、'.join(issues) or '—')) for w,t,d,target,issues in meta['sizes']])
    index="""<h2 id="index">05　D01–D200 需求追蹤</h2><p>依 v4–v8 原型、RC12 指南及 RC14 驗收文件整理。每列顯示實際通過的相關檢查點或待補證據。測試名稱可在 test_desktop_ui.py 或 acceptance/visual.py 定位。這些檢查不涵蓋所有資料組合。</p>
    <div class="tools"><input id="search" placeholder="搜尋編號、功能或測試"><select id="filter"><option value="">全部狀態</option><option>PASS</option><option>REVIEW</option><option>NOT RUN</option></select><button onclick="lookup('')">重設</button><span id="total"></span></div>
    <div id="matrix">"""+table('編號|需求|覆蓋|檢查點',[(x['id'],h(x['title']),badge(x['status']),h(x['test'])+(' · '+h(x['design']) if x.get('design') else '')+(' · '+h(x['extra']) if x.get('extra') else '')+(' · 補充契約' if x.get('supplement') else '')) for x in rows])+'</div></main>'
    report='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title>'+STYLE+intro+checks+scenarios+visual+native+sizes+index+SCRIPT+'</html>'

    tasks=json.loads((Path(__file__).resolve().parents[2]/'src/ODMS.WebUI/phase2g.json').read_text(encoding='utf-8'))
    tasks_h=json.loads((Path(__file__).resolve().parents[2]/'src/ODMS.WebUI/phase2h.json').read_text(encoding='utf-8'))
    tasks_j=json.loads((Path(__file__).resolve().parents[2]/"src/ODMS.WebUI/phase2j.json").read_text(encoding="utf-8"))
    tasks_i=json.loads((Path(__file__).resolve().parents[2]/"src/ODMS.WebUI/phase2i.json").read_text(encoding="utf-8"))
    payload=dict(meta,report=report,phase2j=tasks_j,phase2i=tasks_i,phase2h=tasks_h,phase2g=tasks,spec=json.loads(Path(__file__).with_name('phase2f.json').read_text(encoding='utf-8')))
    template=Path(__file__).with_name('dashboard.html').read_text(encoding='utf-8')
    # Version only the shell's title/footer/export label, before adding any data.
    if re.fullmatch(r'3\.1\.0-rc\.[0-9]+(?:\.[0-9]+)?',meta['version']):
        template=template.replace('RC28.3','RC'+meta['version'].split('rc.')[1])
    helper=(Path(__file__).resolve().parents[2]/'src/ODMS.WebUI/modules/review-2j.js').read_text(encoding='utf-8')
    # Share one escaped decision table between the offline summary and the full report.
    template=template.replace('    pad(notes[e.comparison]', '    evidence.decisionPanel+pad(notes[e.comparison]')
    template=template.replace("  'ENV DIFF':", "  'APPROVED VARIANT':'兩端分別符合正式基準。保留實測差異。',\n  'ENV DIFF':")
    template=template.replace('在獨立空白工作階段選 F。','在獨立空白工作階段選 B 獨立補驗。')
    payload['decisionPanel']=panel
    template=template.replace('__READ_REVIEW_2J__',helper)
    return template.replace('__RESULT__',json.dumps(payload,ensure_ascii=False).replace('<',r'\u003c'))


STYLE="""<style>
*{box-sizing:border-box}body{font:15px/1.65 system-ui,"Microsoft JhengHei",sans-serif;color:#183749;background:#f3f6f9;margin:0}
main,header,nav{padding:18px max(4%,(100vw - 1260px)/2)}header,nav,.tools{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header{background:#122f42;color:white;justify-content:space-between;padding-block:30px}header span{color:#81e0d2;letter-spacing:.1em}h1{font-size:clamp(21px,3vw,32px);margin:12px 0}header p{margin:0;color:#cae1ed}nav{background:white;gap:25px;border-bottom:1px solid #dbe4ec}a,summary{color:#006d64;text-decoration:none;cursor:pointer}h2{font-size:21px;margin:38px 0 10px}h3{margin-top:0}
.cards,.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:15px}.pair{grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))}
article,section,.scroll{border:1px solid #dbe4ec;border-radius:12px;background:white;overflow:auto}article,section{padding:17px;margin-bottom:16px}article strong{display:block;font-size:30px}aside{padding:14px;background:#fff4dc;border-left:4px solid #cb8a31}
table{width:100%;border-collapse:collapse;text-align:left;font-size:14px}th,td{padding:10px 15px;border-bottom:1px solid #e5edf0}th{background:#e7f0f4;white-space:nowrap}tr:hover{background:#f2faf8}b{font-size:12px;border-radius:6px;display:inline-block;padding:3px 9px;vertical-align:middle;white-space:nowrap}.PASS{background:#d7f6ea;color:#075f48}.REVIEW{background:#ffebc2;color:#825112}.FAIL{background:#ffdede;color:#932434}.NOT{background:#e7ebef;color:#46586b}small{color:#50697c;font-size:14px}code{overflow-wrap:anywhere}
img{display:block;width:100%;border:1px solid #dde6eb;margin:7px 0;cursor:zoom-in}details img{max-width:800px}
button,input,select{font:inherit;border:1px solid #bfd2d7;border-radius:7px;background:white;color:#125e5a;padding:5px 11px;cursor:pointer}input{cursor:text}button:hover{background:#d5f2eb}.tools{padding-bottom:12px}dialog{max-width:98vw;border:none;border-radius:10px}dialog::backdrop{background:#112b3bc9}dialog img{width:min(90vw,1400px);cursor:zoom-out}
button[aria-pressed=true]{background:#08786e;color:white}
@media print{nav,.tools,header button,dialog{display:none}section,tr{break-inside:avoid}.scroll{overflow:visible}table{font-size:10px}td,th{padding:4px}}
</style>"""
SCRIPT="""<dialog><button>關閉</button><img alt="放大畫面"></dialog><script>
const q=document.querySelector('#search'),f=document.querySelector('#filter'),box=document.querySelector('dialog');
function apply(){let n=0;for(const row of document.querySelectorAll('#matrix tbody tr')){
 const term=q.value.trim().toLowerCase();
 const matches=/^d[0-9]{2,3}$/.test(term)?row.cells[0].textContent.toLowerCase()===term:row.textContent.toLowerCase().includes(term);
 row.hidden=!matches||!!(f.value&&row.cells[2].textContent!==f.value);if(!row.hidden)n++
}document.querySelector('#total').textContent=n+' / 200'}
function lookup(x){q.value=x;f.value='';apply();document.querySelector('#index').scrollIntoView()}
for(const btn of document.querySelectorAll('#sceneBar button'))btn.onclick=()=>{
 const key=btn.dataset.scene;
 for(const section of document.querySelectorAll('#nativeFrames section'))section.hidden=key!=='all'&&section.dataset.frame!==key;
 document.querySelector('#nativeFrames').style.gridTemplateColumns=key==='all'?'':'1fr';
 for(const choice of document.querySelectorAll('#sceneBar button'))choice.setAttribute('aria-pressed',choice===btn);
};
q.oninput=f.onchange=apply;apply();box.onclick=()=>box.close();
for(const im of document.querySelectorAll('section img'))im.onclick=()=>{box.querySelector('img').src=im.src;box.showModal()}
</script>"""
