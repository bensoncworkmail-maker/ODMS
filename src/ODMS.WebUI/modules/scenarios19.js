function extra(n) {
  const i = n % 10;
  const show = k => go(k, n);
  const original = t => {
    enabled = false;
    activeDesk = null;
    baseGo('lab');
    acceptanceDesk.launch(t);
  };
  const click = t => all('button').find(x => x.textContent.trim() === t && x.getClientRects().length)?.click();
  const dash = () => {
    show('start');
    $('body18').innerHTML = '<section class="card" data-layout="1"><div>' + tag('方案 C　／　Prototype v19') + '<h2 data-layout="2">繼續工作區走查</h2><p data-layout="3">從 RC27.1 的十個工作區開始，或在情境目錄搜尋 2I.1–200。</p>' + r(b('下一個待驗 →', () => parent.document.getElementById('pending').click(), 'pri'), b('搜尋情境', () => parent.openList()), b('驗收摘要', () => parent.jump(181))) + '</div><div data-layout="4"><svg data-layout="5" viewBox="0 0 230 212" aria-hidden="true"><defs><linearGradient id=a><stop stop-color="#0d857f"/><stop offset=".6" stop-color="#32c3a9"/><stop offset="1" stop-color="#128e88"/></linearGradient><pattern id=p width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#a2d9ce"/></pattern></defs><rect width="230" height="212" fill="url(#p)"/><path d="M12 145L114 91 218 145 114 201Z" fill="#b7e5db"/><path d="M12 137L114 83 218 137 114 193Z" fill="#fff" stroke="#8bd3c7"/><path d="M18 80V56L117 10 211 55V120" fill="none" stroke="#4eb2a5" stroke-dasharray="4 4"/>' + [102, 73, 44].map(y => '<g transform="translate(60 ' + y + ')"><path d="M0 20V48A54 20 0 0 0 108 48V20" fill="url(#a)"/><ellipse cx="54" cy="20" rx="54" ry="20" fill="#80e2cc" stroke="#e6fff9" stroke-width="2"/><circle cx="18" cy="49" r="3" fill="white"/></g>').join('') + '<g transform="translate(5 85) skewY(14)"><rect width="70" height="49" rx="6" fill="#faffff" stroke="#75c5ba"/><path stroke="#167977" stroke-width="4" d="M11 12H57M11 23H37M11 34H48"/></g><circle cx="177" cy="131" r="25" fill="#163f51" stroke="white" stroke-width="4"/><path d="M166 131l8 8 15-17" fill="none" stroke="#76e9ca" stroke-width="5"/></svg></div></section>' + card(h('走查進度') + parent.progressHTML());
    all('[data-start19]').forEach(e => e.onclick = () => parent.jump(+e.dataset.start19));
  };
  if (n === 101 || n === 199) {
    dash();
    return;
  }
  if (n <= 110) {
    if (n === 103) {
      if (!docs[0].text.endsWith('-- 待覆核')) docs[0].text += '\n-- 待覆核';
      di = 0;
      show('editor');
      return;
    }
    if (n === 110) {
      star = ['explore', 'editor', 'generator', 'batch'];
      homeFlags = [true, true, true];
    }
    show('start');
    if (n === 104 || n === 108) {
      search();
      $('seek18').value = n === 104 ? 'SQL' : '範本';
      $('seek18').oninput();
    }
    if (n === 106) {
      $('density').selectedIndex = 1;
      $('density').dispatchEvent(new Event('change'));
    }
    if (n === 109) custom();
    return;
  }
  if (n <= 120) {
    state = n === 120 ? 3 : 0;
    oq = n === 111 ? 'STAFF' : '';
    ofilter = [0, n === 112 ? 1 : n === 113 ? 2 : n === 114 ? 3 : 0, n === 115 ? 2 : 0, 0];
    picked = new Set(n === 116 ? [0, 1, 2] : [0]);
    oi = n === 113 ? 2 : n === 114 ? 4 : n === 115 ? 5 : 0;
    tabs = [...new Set([oi, 0, 1, 2])];
    otab = n === 118 ? 2 : 0;
    selected = obj[oi][3].map((_, i) => i);
    show('explore');
    if (n === 117) pop('欄位差集 · T_STAFF ↔ V_STAFF', table(['欄位', 'T_STAFF', 'V_STAFF'], cols.map(x => [x, tag('有'), obj[2][3].includes(x) ? tag('有') : tag('缺少', 'warn')])) + b('只選共同欄位', () => {
      selected = [0, 1];
      shut();
      explorer();
    }, 'pri'));
    if (n === 118) {
      let q = 'SELECT s.PERSON_ID, s.NAME, d.DEPT_NAME\nFROM DEMO.T_STAFF s\nJOIN DEMO.T_DEPT d ON d.DEPT_ID = s.DEPT_ID;';
      pop('關聯查詢 · 草稿', pre(q) + b('開啟編輯器', () => newDoc('部門查詢', q), 'pri'));
    }
    if (n === 119) compareDDL();
    return;
  }
  if (n <= 130) {
    if (n === 130) {
      let saved = di;
      show('generator');
      di = saved;
      show('editor');
      return;
    }
    let d = doc('工作草稿 ' + n, n === 121 ? 'SELECT s.\nFROM DEMO.T_STAFF s' : n === 122 ? 'SELECT  FROM DEMO.T_STAFF s' : n === 123 ? "select 'a from b', q'[where]' from dual -- from" : n === 128 ? 'SELECT NVL(ROUND(SALARY, 2), 0) FROM DEMO.T_STAFF;' : n === 129 ? '' : sql0);
    di = docs.push(d) - 1;
    d.at = d.end = n === 121 ? 9 : n === 122 ? 7 : n === 128 ? 10 : 0;
    if (n === 124 || n === 123) d.end = d.text.length;
    if (n === 126) d.text += '\n-- 修改後\nFETCH FIRST 10 ROWS ONLY';
    if (n === 127) closed.push(doc('已關閉 · 查詢', 'SELECT 27 FROM DUAL;'));
    sep = n === 122 ? 2 : 0;
    refs = [0, 1];
    showRef = n !== 129;
    show('editor');
    if (n === 121) $('comp18').click();
    if (n === 125) {
      $('findBtn').click();
      click('全部取代預覽');
    }
    if (n === 126) $('diff18').click();
    return;
  }
  if (n <= 140) {
    initGrid(n === 139 ? 1000 : 12);
    freeze = n === 135;
    auto = n === 135;
    from = [1, n === 133 ? 4 : 1];
    to = [4, n === 133 ? 4 : 2];
    if (n === 134) hide = [2];
    if (n === 136) rows[0][3] = '2026-02-30';
    if (n === 137) {
      rows[0][1] = '';
      rows[1][0] = rows[2][0];
    }
    if (n === 138) from = to = [2, 1];
    show('generator');
    if (n === 134) $('field18').click();
    if (n === 138) {
      paste();
      $('raw18').value = 'Annie\t18500\nKelvin\t19200';
      $('raw18').oninput();
    }
    if (n >= 139) {
      summary();
      if (n === 139) for (let k = 1; k < 20; k++) click('下一批');
    }
    return;
  }
  if (n <= 150) {
    original(n - 100);
    if (n === 150) {
      let list = all('dialog[open] input[type=checkbox]');
      if (list.length && !list.at(-1).checked) list.at(-1).click();
      click('套用至資料表');
      click('產生 SQL');
    }
    return;
  }
  if (n <= 153 || n === 160) {
    if (n === 151) {
      baseGo('start');
      $('sampleBtn').click();
    }
    return original(n === 160 ? 57 : n - 100);
  }
  if (n <= 159) {
    mapping = n === 154 ? [0, -1, -1] : n === 156 ? [0, 1, 1] : n === 157 ? [0, -1, 2] : [0, 1, 2];
    stop = rule = n === 158 ? 1 : 0;
    show('batch');
    if (n === 155) {
      $('source18').value = 'SAL';
      $('source18').oninput();
    }
    if (n === 159) summaryBatch();
    return;
  }
  if (n <= 167) return original(n === 167 ? 28 : n - 140);
  if (n <= 170) {
    group = n === 168;
    ri = 1;
    code = resultState = 0;
    show('results');
    if (n === 169) fix();
    if (n === 170) journal();
    return;
  }
  if (n <= 180) {
    if (n >= 176 && n <= 179) {
      window.responses.profiles = n === 176 ? [] : [{
        id: 'DEV_READ',
        label: 'DEV · 模擬唯讀',
        environment: 'DEV',
        owners: ['HR_SCHEMA'],
        transport: 'TCPS',
        metadataScope: 'ExplicitAllowlist',
        views: [],
        bookmarkScope: 'A'.repeat(64)
      }];
    }
    original(n - 110);
    if (n === 178) setTimeout(() => {
      const e = $('dbProfile');
      if (e && parent.current19 === 178 && e.options.length > 1) {
        e.selectedIndex = 1;
        e.dispatchEvent(new Event('change'));
      }
    }, 100);
    if (n === 172) click('★ 收藏');
    if (n === 173) click('開啟編輯器');
    if (n === 179) {
      window.chrome.webview.emitExpiry();
      toast('模擬工作階段已過期，請重新核對 Profile');
    }
    ;
    return;
  }
  if (n === 189 || n === 190) return original(n === 189 ? 141 : 71);
  if (n === 191) return original(10);
  if (n >= 192 && n <= 196) {
    panel = 6;
    show('evidence');
    $('cmd18').selectedIndex = n - 192;
    return;
  }
  if (n === 197 || n === 198) {
    show('start');
    if (n === 197) {
      const items = ['Git', 'Python 3.12', '.NET 10 SDK', 'WebView2', 'Windows PowerShell 5.1', 'PowerShell 7', 'OpenSSL'];
      const yes = new Set();
      function checklist() {
        pop('本機環境 · 自行核對', note('本頁不讀取電腦設定。請自行確認版本。') + items.map(t => r(check(t, yes.has(t), v => {
          v ? yes.add(t) : yes.delete(t);
          checklist();
        }))).join('') + tag(yes.size === items.length ? '已自行確認 · 等候實機驗收' : '待確認 ' + (items.length - yes.size) + ' 項'));
      }
      checklist();
    } else pop('編輯器 → 資料表 · 快速切換', note('逐輪切換 21 個畫面。僅記錄本頁事件錯誤。') + b('執行 12 輪', async () => {
      let failures = 0,
        inc = () => failures++;
      observeErrors(inc);
      try {
        for (let j = 1; j <= 12; j++) {
          for (let t = 36; t <= 56; t++) scene(t);
          toast(j + ' / 12');
          await new Promise(resolve => setTimeout(resolve, 65));
          if (parent.current19 !== 198 || !parent.visible()) return;
        }
        N = n;
        show('start');
        pop('快速切換結果', pre('12 輪 · ' + failures + ' 個頁面錯誤'));
      } finally {
        observeErrors(null);
      }
    }, 'pri'));
    return;
  }
  if (n >= 185 && n <= 188) {
    sceneKey = ['home', 'narrow', 'templates', 'mapping'][n - 185];
    source = 0;
    panel = 3;
    show('visual');
    return;
  }
  show('evidence');
  const results = [['結果分析', '37.07%', 85], ['參數映射', '9.96%', 80], ['執行策略', '3.44%', 82], ['工作首頁', '2.50%', 1], ['SQL Generator', '2.46%', 56], ['比較與快照', '0.94%', 174]];
  function view(k, only = true) {
    let body = k === 0 ? table(['RC27', '通過', '未執行', '判定'], [['Windows Push', 38, 3, tag('REVIEW', 'warn')], ['Windows PR', 38, 3, tag('REVIEW', 'warn')], ['Linux', 21, 20, tag('FAIL', 'bad')]]) + note('D01–D200 全數通過。32 組版面量測無警示。剪貼簿及設定隔離通過。') : k === 1 ? table(['來源', '提交', '用途'], [['Push', 'c0e19377fa9d', '分支'], ['PR', '68044e1dd2f0', '測試合併']]) + note('不同提交分開記錄。PR 測試合併不會改動 main。') + b('匯入其他紀錄', () => {
      panel = 1;
      source = 4;
      proof();
    }) : k === 2 ? r(check('僅超過 3%', only, v => view(2, v))) + table(['畫面', '偏差', '操作'], results.filter(x => !only || parseFloat(x[1]) > 3).map(([t, v, g]) => [t, tag(v, parseFloat(v) > 3 ? 'warn' : ''), b('檢視情境', () => parent.jump(g))])) : table(['必要條件', '狀態'], ['Oracle 19c', '實體多螢幕 DPI', '簽署與安裝回復', '4 個環境差異及 4 個缺少基準'].map(x => [x, tag('待驗收', 'warn')])) + r(b('查看人工紀錄', () => parent.jump(199)), b('環境核對', () => parent.jump(197)), tag('Stable · BLOCKED', 'bad'));
    paint(r(...['本輪結果', '提交配對', '視覺偏差', '放行條件'].map((t, j) => b(t, () => view(j), k === j ? 'on' : ''))) + card(h('RC27 · 已存驗收結果') + body) + note('以上為 RC27 歷史數值。v19 僅供互動評估，未執行發版或資料庫操作。'));
  }
  view(n === 200 ? 3 : Math.min(n - 181, 2));
  if (n === 184) pop('結果分析 · 37.07%', note('檢查分組標記、詳細資料和修正草稿區。') + b('檢視分組結果', () => parent.jump(168), 'pri'));
}
