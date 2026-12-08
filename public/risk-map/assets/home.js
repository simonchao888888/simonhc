/* 首頁：搜尋建議（縣市、鄉鎮市區、路名）與 V1 舊連結轉址 */
(function () {
  const RM = window.RM;
  const CN = { '一': '1', '二': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '臺': '台' };
  RM.nz = s => String(s || '').replace(/[一二三四五六七八九臺]/g, c => CN[c]).replace(/\s/g, '').toLowerCase();
  // V1 單筆連結：#f-案件編號、#a-公告編號、#新聞編號 → 事件資料庫
  const h = decodeURIComponent(location.hash.slice(1));
  if (h) {
    const id = h.startsWith('f-') ? 'nfa-' + h.slice(2) : h.startsWith('a-') ? 'nfan-' + h.slice(2) : h;
    location.replace(RM.link('events/', 'id=' + encodeURIComponent(id)));
    return;
  }
  const box = document.getElementById('heroSearch'); if (!box) return;
  const inp = box.querySelector('input'), sg = document.getElementById('hsugg');
  let S = null, items = [], cur = -1;
  const ensure = () => S ? Promise.resolve(S) : RM.json('search.json').then(d => (S = d));
  function render(q) {
    const n = RM.nz(q); items = [];
    if (!n) { sg.hidden = true; return; }
    for (const [slug, name, cnt] of S.c) if (RM.nz(name).includes(n)) items.push({ t: name, s: `縣市・${cnt} 筆`, href: RM.link('city/' + slug + '/') });
    for (const [code, city, name, cnt, slug] of S.t) if (RM.nz(city + name).includes(n) || RM.nz(name).includes(n)) items.push({ t: city + name, s: `鄉鎮市區・${cnt} 筆`, href: RM.link('events/', 'district=' + code) });
    for (const [slug, city, road, cnt] of S.r) if (RM.nz(road).includes(n)) items.push({ t: city + road, s: `路段・${cnt} 筆`, href: RM.link('events/', 'city=' + slug + '&q=' + encodeURIComponent(road)) });
    items = items.slice(0, 8);
    items.push({ t: `搜尋「${q}」的全部事件`, s: '', href: RM.link('events/', 'q=' + encodeURIComponent(q)) });
    cur = -1;
    sg.innerHTML = items.map((it, i) => `<a href="${it.href}" role="option" id="sg${i}">${RM.esc(it.t)}<small>${RM.esc(it.s)}</small></a>`).join('');
    sg.hidden = false;
  }
  inp.addEventListener('focus', ensure, { once: true });
  inp.addEventListener('input', () => ensure().then(() => render(inp.value.trim())));
  inp.addEventListener('keydown', e => {
    if (sg.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      sg.querySelectorAll('a').forEach((a, i) => a.classList.toggle('on', i === cur)); inp.setAttribute('aria-activedescendant', 'sg' + cur);
    } else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); location.href = items[cur].href; }
    else if (e.key === 'Escape') sg.hidden = true;
  });
  document.addEventListener('click', e => { if (!box.contains(e.target)) sg.hidden = true; });
})();
