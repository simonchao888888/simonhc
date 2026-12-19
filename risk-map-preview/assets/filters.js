/* 事件篩選：資料載入、URL 同步、篩選邏輯（事件資料庫與地圖共用） */
(function () {
  const RM = window.RM;
  const CN = { '一': '1', '二': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '臺': '台' };
  RM.nz = RM.nz || (s => String(s || '').replace(/[一二三四五六七八九臺]/g, c => CN[c]).replace(/\s/g, '').toLowerCase());
  const KEYS = ['q', 'city', 'district', 'type', 'y0', 'y1', 'src', 'lvl', 'rel', 'view', 'id', 'page'];
  const F = RM.F = {};
  F.load = () => Promise.all([RM.json('index.json'), RM.json('areas.json')]).then(([idx, areas]) => {
    const C = {}; idx.columns.forEach((c, i) => C[c] = i);
    const rows = idx.rows.map(r => ({ id: r[C.id], year: r[C.year], date: r[C.date], slug: r[C.slug], district: r[C.district_code], label: r[C.label], type: r[C.type], level: r[C.level],
      rel: r[C.relevance], deaths: r[C.deaths], src: r[C.source_type], cause: r[C.cause], related: r[C.related] || [], summary: r[C.summary], caveat: r[C.caveat],
      dprec: r[C.date_precision], lprec: r[C.location_precision], city: r[C.city], dname: r[C.district], building: r[C.building], space: r[C.space], nsrc: r[C.n_sources], view: r[C.view] }));
    const VR = { residential: 0, unknown_use: 1, non_residential: 2 };
    rows.forEach((r, i) => { r.ord = i; r.vr = VR[r.view] ?? 1; });
    rows.forEach(r => r.key = RM.nz(r.city + (r.dname || '') + r.label));
    const years = rows.map(r => r.year).filter(Boolean);
    return { rows, areas, minY: Math.min(...years), maxY: Math.max(...years) };
  });
  F.read = () => { const p = new URLSearchParams(location.search), s = {}; KEYS.forEach(k => { if (p.get(k)) s[k] = p.get(k); }); return s; };
  F.write = (s, replace = true) => {
    const p = new URLSearchParams(); KEYS.forEach(k => { if (s[k] !== undefined && s[k] !== '' && s[k] !== null) p.set(k, s[k]); });
    const url = location.pathname + (p.toString() ? '?' + p : '') + location.hash;
    replace ? history.replaceState(null, '', url) : history.pushState(null, '', url);
  };
  F.url = s => { const p = new URLSearchParams(); KEYS.forEach(k => { if (s[k]) p.set(k, s[k]); }); return location.origin + location.pathname + (p.toString() ? '?' + p : ''); };
  F.match = (r, s, opt = {}) => {
    if (s.id) return r.id === s.id || r.related.includes(s.id);
    if (s.city && r.slug !== s.city) return false;
    if (s.district && r.district !== s.district) return false;
    if (s.type && r.type !== s.type) return false;
    if (s.y0 && (!r.year || r.year < +s.y0)) return false;
    if (s.y1 && (!r.year || r.year > +s.y1)) return false;
    if (s.src === 'official' && !r.src.includes('official')) return false;
    if (s.src === 'news' && !r.src.includes('news')) return false;
    if (s.src === 'registry' && r.src !== 'registry') return false;
    if (s.src === 'both' && r.src !== 'official+news') return false;
    if (s.lvl && !s.lvl.includes(r.level)) return false;
    if (s.rel && r.rel !== s.rel) return false;
    if (s.view && r.view !== s.view) return false;
    if (s.q && !r.key.includes(RM.nz(s.q))) return false;
    if (opt.year && r.year !== opt.year) return false;
    return true;
  };
  F.bind = (pfx, s, D, onChange) => {
    const $ = k => document.getElementById(pfx + k);
    const ys = []; for (let y = D.maxY; y >= D.minY; y--) ys.push(y);
    $('y0').innerHTML = '<option value="">不限</option>' + ys.slice().reverse().map(y => `<option>${y}</option>`).join('');
    $('y1').innerHTML = '<option value="">不限</option>' + ys.map(y => `<option>${y}</option>`).join('');
    const towns = {}; D.areas.towns.forEach(t => towns[t.code] = t);
    const slugOf = {}; D.areas.counties.forEach(c => slugOf[c.slug] = c);
    if (s.district && !s.city) { const t = towns[s.district]; if (t) { const c = D.areas.counties.find(c => c.code === t.city_code); if (c) s.city = c.slug; } }
    const fillD = () => {
      const c = slugOf[s.city], sel = $('district');
      sel.disabled = !c;
      sel.innerHTML = '<option value="">全部鄉鎮市區</option>' + (c ? c.towns.map(code => towns[code]).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant')).map(t => `<option value="${t.code}">${RM.esc(t.name)}</option>`).join('') : '');
    };
    const sync = () => { ['q', 'city', 'type', 'y0', 'y1', 'src', 'lvl', 'rel', 'view'].forEach(k => { const el = $(k); if (el) el.value = s[k] || ''; }); fillD(); $('district').value = s.district || ''; };
    sync();
    let tm;
    ['city', 'district', 'type', 'y0', 'y1', 'src', 'lvl', 'rel', 'view'].forEach(k => $(k) && $(k).addEventListener('change', e => {
      s[k] = e.target.value; if (k === 'city') { s.district = ''; fillD(); } delete s.id; s.page = ''; onChange();
    }));
    $('q') && $('q').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => { s.q = e.target.value.trim(); delete s.id; s.page = ''; onChange(); }, 180); });
    return { sync, towns, counties: slugOf };
  };
})();
