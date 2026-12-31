function count() {
  return R.filter(r => r.status !== '待驗').length;
}
function progressHTML() {
  return '<div data-layout="6">' + D.slice(100).map(([a], i) => {
    if (i % 10) return '';
    let sub = R.slice(i + 100, i + 110),
      n = sub.filter(x => x.status !== '待驗').length;
    return '<button data-start19="' + (sub.find(x => x.status === '待驗')?.id || i + 101) + '" data-layout="7"><b>' + a + '　↗</b><br>2I.' + (101 + i) + '–' + (110 + i) + '　·　' + n + ' / 10<br><progress max="10" value="' + n + '" data-layout="8"></progress></button>';
  }).join('') + '</div><p>全部 200 項　' + ['待驗', 'PASS', 'FAIL', 'SKIP'].map(s => s + ' ' + R.filter(x => x.status === s).length).join('　') + '</p>';
}
function info() {
  let n = current19,
    [a, t, h] = D[n - 1];
  $('current').innerHTML = '<b>2I.' + n + '</b><span>' + t + '</span> ▾';
  $('hint').innerHTML = '<b>' + a + '</b>' + h;
  $('record').textContent = '記錄 · ' + R[n - 1].status;
  $('pct').textContent = count() + ' / 200';
  root.querySelector('progress').value = count();
}
function pair(on) {
  compare = on;
  main.classList.toggle('pair', on);
  $('compare').classList.toggle('on', on);
  if (on) {
    $("size").value = "";
    $("size").onchange();
  }
  if (on && !old) {
    old = frame('older');
  }
  if (on) baseline();
}
function baseline() {
  if (old?.show19) old.show19(current19, true);
}
function jump(n) {
  if (!Number.isInteger(n) || !D[n - 1]) return;
  current19 = n;
  info();
  $('library').close();
  if (n === 107) pair(true);else if (auto19 && compare) pair(false);
  auto19 = n === 107;
  if (n === 105 || n === 153) $('size').value = '944';else if (!compare) $('size').value = '';
  $('size').onchange();
  now.show19(n, false);
  if (compare) baseline();
}
$('size').onchange = () => {
  let s = $('size').value;
  $('newer').style.cssText = s ? 'flex:none;width:' + s + 'px' : '';
};
$('compare').onclick = () => pair(!compare);
$('prev').onclick = () => jump(current19 === 1 ? 200 : current19 - 1);
$('next').onclick = () => jump(current19 % 200 + 1);
$('reset').onclick = () => jump(current19);
$('pending').onclick = () => {
  for (let i = 0; i < 200; i++) {
    let v = R[(current19 + i) % 200];
    if (v.status === '待驗') return jump(v.id);
  }
  openList();
};
$('cat').add(new Option('全部工作區', ''));
for (let a of new Set(D.map(x => x[0]))) $('cat').add(new Option(a, a));
function list() {
  let q = $('q').value.toLowerCase().trim(),
    a = $('cat').value,
    v = $('range').selectedIndex,
    s = $('filter').value;
  let k = 0;
  $('list').innerHTML = D.map(([g, t, h], i) => {
    let n = i + 1;
    if (a && a !== g || v === 1 && n <= 100 || v === 2 && n > 100 || s !== '所有結果' && s !== R[i].status || (/^(2i[.])?\d+$/.test(q) ? +q.replace('2i.', '') !== n : !(g + t + h + R[i].note).toLowerCase().includes(q))) return '';
    k++;
    return '<button class="' + (n === current19 ? 'now' : '') + '" data-number="' + n + '"><b>2I.' + n + '</b><span>' + t + '<div>' + g + '　·　' + h + '</div></span>' + R[i].status + '</button>';
  }).join('') || '<p>找不到符合的情境</p>';
  $('count').textContent = k + ' 項';
}
function openList() {
  $('msg').textContent = '';
  $('q').value = '';
  list();
  $('library').showModal();
  $('q').focus();
}
$('catalog').onclick = $('current').onclick = openList;
for (let id of ['q', 'range', 'cat', 'filter']) $(id).oninput = list;
$('record').onclick = () => {
  let i = current19 - 1;
  $('mt').textContent = '2I.' + current19 + '　' + D[i][1];
  $('mh').textContent = D[i][2];
  $('status').value = R[i].status;
  root.querySelector('textarea').value = R[i].note;
  $('err').textContent = '';
  $('mark').showModal();
};
$('ok').onclick = () => {
  let status = $('status').value,
    note = root.querySelector('textarea').value.trim();
  if (['FAIL', 'SKIP'].includes(status) && !note) return $('err').textContent = '請填寫原因';
  hostWindow.review19Dirty = true;
  Object.assign(R[current19 - 1], {
    status,
    note
  });
  $('mark').close();
  info();
  if ([101, 199].includes(current19)) jump(current19);
};
$('save').onclick = () => {
  if (!confirm('已確認備註不含敏感內容並允許匯出？')) return;
  let a = document.createElement('a');
  a.download = 'ODMS_v19_2I.json';
  a.href = URL.createObjectURL(new Blob([JSON.stringify({
    schema: 'ODMS.v19',
    records: R
  }, null, 2)]));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1200);
};
$('load').onclick = () => $('file').click();
$('file').onchange = async e => {
  try {
    let f = e.target.files[0];
    if (!f || f.size > 1500000) throw Error();
    let x = JSON.parse(await f.text());
    if (x.schema !== 'ODMS.v19' || !Array.isArray(x.records) || x.records.length !== 200 || !x.records.every((r, i) => r.id === i + 1 && ['待驗', 'PASS', 'FAIL', 'SKIP'].includes(r.status) && typeof r.note === 'string' && r.note.length <= 800 && (!['FAIL', 'SKIP'].includes(r.status) || r.note.trim()))) throw Error();
    if (host.open && confirm('取代本次走查紀錄？')) {
      hostWindow.review19Dirty = true;
      R = x.records.map(({
        id,
        status,
        note
      }) => ({
        id,
        status,
        note
      }));
      info();
      if ([101, 199].includes(current19)) now.show19(current19, false);
      list();
      $('msg').textContent = '已匯入 200 項';
    }
  } catch {
    $('msg').textContent = '無法匯入，原紀錄保留。';
  }
  $('file').value = '';
};
now = frame('newer');
jump(101);
