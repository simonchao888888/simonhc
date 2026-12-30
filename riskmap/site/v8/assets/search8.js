/* 搜尋建議：縣市、行政區、路段或社區。臺／台、全形、國字數字相容；鍵盤可操作；門牌與樓層在本機就拿掉，不寫進網址。
   選縣市或行政區 → 同一頁有地圖就直接在地圖上開啟；選路段 → 歷史事件的查詢結果。 */
(function () {
  const RM = window.RM, D = document, box = D.getElementById('se8');
  // V1 單筆連結：#f-案件編號、#a-公告編號、#新聞編號 → 事件頁
  const h = decodeURIComponent(location.hash.slice(1));
  if (h && D.querySelector('.home8') && /^(f-|a-|n-|new-|tw-|nfa)/.test(h)) { location.replace(RM.link('events/', 'id=' + encodeURIComponent(h.startsWith('f-') ? 'nfa-' + h.slice(2) : h.startsWith('a-') ? 'nfan-' + h.slice(2) : h))); return; }
  if (!box) return;
  const inp = box.querySelector('input'), sg = box.querySelector('.sg8'), form = box.querySelector('form'), nz = RM.nz;
  let S = null, items = [], cur = -1, tm, seq = 0;
  const load = () => S ? Promise.resolve(S) : RM.json('search').then(d => {
    const cn = {}, tn = {}; d.c.forEach(c => cn[c[0]] = c[1]);
    const c = d.c.map(x => ({ k: 'c', slug: x[0], t: x[1], n: x[2], z: nz(x[1]), y: nz(x[1]).slice(0, -1) }));
    const slugOf = {}; d.c.forEach(x => slugOf[x[1]] = x[0]);
    const t = d.t.map(x => { tn[+x[0]] = x[2]; return { k: 't', code: x[0], slug: slugOf[x[1]], t: x[1] + x[2], n: x[3], z: nz(x[1] + x[2]), y: nz(x[2]), w: nz(x[1]).slice(0, -1) + nz(x[2]) }; });
    const r = d.r.map(x => ({ k: x[4] ? 'p' : 'r', slug: x[0], code: x[1] ? String(x[1]).padStart(8, '0') : '', name: x[2], t: cn[x[0]] + (x[1] ? tn[x[1]] : '') + x[2], n: x[3], y: nz(x[2]), z: nz(cn[x[0]] + (x[1] ? tn[x[1]] : '') + x[2]), w: nz(cn[x[0]] + x[2]) }));
    return S = { c, t, r };
  });
  // 分數：完全相同 → 開頭相同 → 包含；同分依筆數
  const score = (o, q) => { const ks = [o.y, o.z, o.w].filter(Boolean); return ks.some(k => k === q) ? 3 : ks.some(k => k.startsWith(q)) ? 2 : ks.some(k => k.includes(q)) ? 1 : 0; };
  const find = q => { const f = (a, m) => a.map(o => [score(o, q), o]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || b[1].n - a[1].n).slice(0, m).map(x => x[1]); return [...f(S.c, 3), ...f(S.t, 5), ...f(S.r, 6)].slice(0, 9); };
  const href = o => o.k === 'c' ? RM.link('city/' + o.slug + '/') : o.k === 't' ? RM.link('events/', 'district=' + o.code) : RM.link('events/', (o.code ? 'district=' + o.code : 'city=' + o.slug) + '&q=' + encodeURIComponent(o.name));
  const L = { c: '縣市', t: '行政區', r: '路段', p: '社區' };
  const close = () => { sg.hidden = true; cur = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  const hi = (t, raw) => { const i = t.indexOf(raw); return raw && i >= 0 ? RM.esc(t.slice(0, i)) + '<mark>' + RM.esc(raw) + '</mark>' + RM.esc(t.slice(i + raw.length)) : RM.esc(t); };
  function render() {
    const c = RM.cleanQ(inp.value), q = nz(c.q); if (!q) return close();
    items = find(q); cur = -1; const raw = c.q.replace(/臺/g, '台');
    let h = items.map((o, i) => `<a role="option" id="sg8-${i}" aria-selected="false" data-i="${i}" href="${href(o)}"><i>${L[o.k]}</i><span>${hi(o.t, raw)}</span><small>${o.n ? RM.fmt(o.n) + ' 筆' : '目前 0 筆'}</small></a>`).join('');
    if (!items.length) h = `<p><b>資料庫沒有收錄「${RM.esc(c.q)}」。</b><br>可能是寫法不同，或這條路目前沒有紀錄；不代表沒有發生過事故。可以改查所在的行政區。</p>`;
    else if (c.cut) h += '<p>已略過門牌、巷弄與樓層，本站只查到路段。</p>';
    sg.innerHTML = h; sg.hidden = false; inp.setAttribute('aria-expanded', 'true');
  }
  const run = () => { const n = ++seq; load().then(() => { if (n === seq && D.activeElement === inp) render(); }).catch(() => { sg.innerHTML = '<p>搜尋建議暫時載入不了，可以直接按「查詢」。</p>'; sg.hidden = false; }); };
  const open = o => { close(); if ((o.k === 'c' || o.k === 't') && RM.ws) { inp.value = o.t; inp.blur(); RM.ws.go(o.slug, o.k === 't' ? o.code : null, true); } else if (RM.ws && RM.ws.road) { inp.value = o.name; inp.blur(); RM.ws.road(o); } else location.href = href(o); };
  inp.addEventListener('focus', () => { load().catch(() => { }); if (inp.value.trim()) run(); });
  inp.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 110); });
  inp.addEventListener('keydown', e => {
    if (e.isComposing) return; const as = [...sg.querySelectorAll('a')];
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !sg.hidden && as.length) { e.preventDefault(); cur = (cur + (e.key === 'ArrowDown' ? 1 : cur < 0 ? as.length : -1) + as.length) % as.length; as.forEach((a, i) => a.setAttribute('aria-selected', i === cur)); inp.setAttribute('aria-activedescendant', 'sg8-' + cur); as[cur].scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' && cur >= 0) { e.preventDefault(); open(items[cur]); }
    else if (e.key === 'Escape' && !sg.hidden) { e.stopPropagation(); close(); }
  });
  sg.addEventListener('mousedown', e => e.preventDefault());
  sg.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey) return; e.preventDefault(); open(items[+a.dataset.i]); });
  D.addEventListener('pointerdown', e => { if (!box.contains(e.target)) close(); });
  form.addEventListener('submit', e => {
    e.preventDefault(); const c = RM.cleanQ(inp.value), q = nz(c.q); if (!q) { inp.focus(); return; }
    const go = () => { close(); if (RM.ws && RM.ws.find) { inp.blur(); return RM.ws.find(c.q, c.cut); } location.href = RM.link('events/', 'q=' + encodeURIComponent(c.q) + (c.cut ? '&cut=1' : '')); };
    load().then(() => { const a = [...S.c, ...S.t].filter(o => score(o, q) === 3); if (a.length === 1) return open(a[0]); go(); }).catch(() => go());
  });
})();
