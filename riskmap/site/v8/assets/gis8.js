/* 完整地圖：篩選、紀錄清單、圖層（街道底圖、分色單位、年份時間軸、2.5D）、分享。核心行為在 ws8.js；街道與 2.5D 的引擎在 gl8.js，用到才下載。
   網址參數沿用舊版（city、district、type、y0、y1、src、lvl、rel、view、q、mode、t、bm、layer、v），舊連結照樣能開。 */
(function () {
  const RM = window.RM, X = RM.ws, D = document, $ = id => D.getElementById(id), S = X.S, A = X.A, map = X.map, G = RM.G8, esc = RM.esc, fmt = RM.fmt, ic = RM.ic, q = new URLSearchParams(location.search), root = $('ws'), host = $('wsM');
  const KEYS = ['type', 'y0', 'y1', 'src', 'lvl', 'view', 'rel', 'q'], F = X.F = {}; KEYS.forEach(k => F[k] = q.get(k) || ''); F.q = RM.cleanQ(F.q).q;
  const old = q.get('mode'), L = X.L = { base: old === 'dark' ? 'dark' : old === 'choropleth' || old === 'extrude' || old === 'timeline' ? 'none' : 'street', bm: q.get('bm') === 'nlsc' ? 'nlsc' : 'ofm', t: q.get('t') ? +q.get('t') : old === 'timeline' ? Math.min(2024, A.yr[1]) : null, ext: old === 'extrude' || q.get('h') === '1' };
  if (q.get('base')) L.base = ['street', 'dark', 'none'].includes(q.get('base')) ? q.get('base') : L.base; X.all = q.get('layer') === 'district';
  const TN = X.TN, box = {}; let limit = 60, inView = false;

  // ---- 篩選 ----
  const base = () => !F.view && !F.src ? 'all' : F.view === 'residential' && !F.src ? 'res' : F.src === 'registry' && !F.view ? 'dis' : 'x';
  const isX = () => X.filtered = !!(F.type || F.y0 || F.y1 || F.lvl || F.rel || F.q || L.t || base() === 'x');
  X.match = r => (!F.type || r.type === F.type) && (!F.y0 || (r.year && r.year >= +F.y0)) && (!F.y1 || (r.year && r.year <= +F.y1)) && (!F.src || (F.src === 'incident' ? r.src !== 'registry' : F.src === 'both' ? r.src === 'official+news' : F.src === 'registry' ? r.src === 'registry' : r.src.includes(F.src))) && (!F.lvl || F.lvl.includes(r.level)) && (!F.view || r.view === F.view) && (!F.rel || r.rel === F.rel) && (!F.q || (r.key || (r.key = RM.nz(r.label))).includes(RM.nz(F.q))) && (!L.t || r.year === L.t);
  const count0 = X.count, unit0 = X.unit;
  X.count = () => { if (!isX()) return count0(); const c = {}, t = {}; let tot = 0; (X.rows || []).forEach(r => { if (!X.match(r)) return; tot++; c[r.cc] = (c[r.cc] || 0) + 1; if (r.district) t[r.district] = (t[r.district] || 0) + 1; }); return { c, t, tot }; };
  X.unit = () => X.filtered ? (F.src === 'registry' ? '戶' : F.src || L.t || F.y0 || F.y1 ? '件' : '筆') : unit0();   // 有事故年份的只有事故紀錄，單位是件
  const SRC = { incident: '事故紀錄', official: '消防署官方紀錄', news: '新聞查證', both: '官方與新聞都有', registry: '交易揭露' };
  const cond = () => [F.q && `「${F.q}」`, F.type && RM.TYPE[F.type], L.t ? L.t + ' 年' : (F.y0 || F.y1) && `${F.y0 || '最早'}–${F.y1 || '最新'} 年`, F.src && SRC[F.src], F.lvl && (F.lvl === 'AB' ? 'A 與 B 級' : F.lvl + ' 級'), F.view && RM.VIEW[F.view], F.rel && RM.REL[F.rel]].filter(Boolean);
  X.note = () => X.filtered ? '條件：' + esc(cond().join('、')) : S.mode === 'all' ? '事故與交易揭露合計，不是凶宅總數' : S.mode === 'res' ? '來源記載發生在住宅內；含交易揭露' : '實價登錄備註揭露過非自然死亡';
  X.eq = o => { const p = new URLSearchParams(); if (S.city && !o) p.set('city', A.c[S.city].s); if (S.town && !o) p.set('district', S.town); if (o) Object.entries(o).forEach(([k, v]) => p.set(k, v)); KEYS.forEach(k => F[k] && p.set(k, F[k])); if (L.t) { p.set('y0', L.t); p.set('y1', L.t); } return p.toString(); };
  X.query = () => { const p = new URLSearchParams(X.eq()); if (L.t) { p.delete('y0'); p.delete('y1'); if (F.y0) p.set('y0', F.y0); if (F.y1) p.set('y1', F.y1); p.set('t', L.t); } if (L.base !== 'street') p.set('base', L.base); if (L.ext) p.set('h', '1'); if (L.bm === 'nlsc') p.set('bm', 'nlsc'); if (X.all && !S.city) p.set('layer', 'district'); if (X.moved) { const v = map.view(); p.set('v', [G.lon(v.x).toFixed(4), G.lat(v.y).toFixed(4), G.zoom(v.k).toFixed(2)].join(',')); } return p.toString(); };
  const sync = () => { D.querySelectorAll('#fp [data-f]').forEach(e => e.value = F[e.dataset.f] || ''); const n = cond().length - (base() === 'res' || base() === 'dis' ? 1 : 0); $('fN').hidden = n < 1; $('fN').textContent = n; const m = base(); S.mode = m; D.querySelectorAll('#wsMode [data-m]').forEach(b => { const o = b.dataset.m === m; b.setAttribute('aria-checked', o); b.tabIndex = o || (m === 'x' && b.dataset.m === 'all') ? 0 : -1; }); $('wsModeS').value = m === 'x' ? 'all' : m; };
  X.onmode = m => { if (m === 'x') return; F.view = m === 'res' ? 'residential' : ''; F.src = m === 'dis' ? 'registry' : ''; S.ev = null; limit = 60; sync(); };
  const changed = ms => { sync(); limit = 60; S.ev = null; X.render(ms); };
  D.querySelectorAll('#fp [data-f]').forEach(e => e.addEventListener('change', () => { F[e.dataset.f] = e.value; if ((e.dataset.f === 'y0' || e.dataset.f === 'y1') && L.t) time(null); if (F.y0 && F.y1 && +F.y0 > +F.y1) [F.y0, F.y1] = [F.y1, F.y0]; changed(); }));
  const clear = () => { KEYS.forEach(k => F[k] = ''); if (L.t) time(null, true); const i = D.querySelector('#se8 input'); if (i) i.value = ''; changed(); };
  $('fReset').addEventListener('click', clear);

  // ---- 紀錄清單 ----
  const inBox = r => { const g = map.geo(), v = map.view(), [w, h] = map.size(), b = r.district && g && g.tb && g.tb[r.district] || A.c[r.cc].b, x0 = v.x - w / 2 / v.k, x1 = v.x + w / 2 / v.k, y0 = v.y - h / 2 / v.k, y1 = v.y + h / 2 / v.k; return !(b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1); };
  const card = r => `<button class="ri8" type="button" data-id="${esc(r.id)}"${S.ev && S.ev.id === r.id ? ' aria-current="true"' : ''}><b>${esc(r.label)}</b><span>${r.src === 'registry' ? '交易揭露' : RM.TYPE[r.type]}・${esc(r.date || '日期不明')}${r.dprec === 'transaction_date' ? ' 交易' : ''}</span><small>${RM.LV[r.level]}・${RM.VIEW[r.view]}</small></button>`;
  X.rec = () => {
    const ll = $('ll'); $('llT').innerHTML = S.city ? `<button class="bk" type="button" data-up>${ic('arrow-right', 'ic sm')}${S.town ? esc(A.c[S.city].n) : '全台灣'}</button>` : '紀錄清單';
    if (!X.rows) { $('llN').textContent = ''; ll.innerHTML = '<div class="sk" style="height:64px;margin:8px 0"></div>'.repeat(5); return; }
    const a = X.rows.filter(r => (S.town ? r.district === S.town : !S.city || r.cc === S.city) && X.match(r) && (!inView || inBox(r))); $('llN').textContent = `${fmt(a.length)} ${X.unit()}`;
    ll.innerHTML = `<label class="iv8"><input type="checkbox" id="iv"${inView ? ' checked' : ''}>只列目前地圖範圍內</label>` + (a.length ? a.slice(0, limit).map(card).join('') + (a.length > limit ? `<button class="b8 w" type="button" id="more8">再顯示 60 筆（還有 ${fmt(a.length - limit)}）</button>` : '') : `<p class="em">目前沒有收錄到符合條件的紀錄，不代表沒有發生過事故。</p>${X.filtered ? '<button class="b8 w" type="button" id="clr8">清除條件</button>' : ''}`);
  };
  const list0 = X.list; X.list = () => { if (X.tab === 'rec') { X.setTab('list'); return; } list0(); };
  $('ll').addEventListener('change', e => { if (e.target.id === 'iv') { inView = e.target.checked; limit = 60; X.rec(); } });
  $('ll').addEventListener('click', e => { if (e.target.closest('#more8')) { limit += 60; const t = $('ll').scrollTop; X.rec(); $('ll').scrollTop = t; return; } if (e.target.closest('#clr8')) return clear(); const b = e.target.closest('.ri8'); if (!b) return; const r = X.rows.find(x => x.id === b.dataset.id); open(r); });
  function open(r) { S.ev = r; if (X.mobile()) { X.setTab('sum'); X.sheet('half'); } if (r.district !== S.town || r.cc !== S.city) X.pick(r.cc, r.district, { stay: true }); else { X.rec(); event(r); if (X.mobile()) map.fit(400); } }
  function event(r) {
    const rs = $('rs'), row = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`; if (root.dataset.sum === '0' && innerWidth >= 900) { root.dataset.sum = '1'; if (!X.narrow()) setTimeout(() => map.fit(0), 20); }
    rs.innerHTML = `<p class="rs-k"><button type="button" class="bk8" id="evX">${ic('chevron-left', 'ic sm')}區域摘要</button></p><p class="rs-n">${esc(r.label)}</p><p class="rs-u">${r.src === 'registry' ? '交易揭露（實價登錄備註）' : RM.TYPE[r.type]}</p>
<dl class="rs-d">${row(r.dprec === 'transaction_date' ? '交易年月' : '事件日期', esc(r.date || '不明') + (RM.DP[r.dprec] && r.dprec !== 'transaction_date' ? `<small>（${RM.DP[r.dprec]}）</small>` : ''))}${row('查證等級', RM.LV[r.level])}${row('住宅關聯性', RM.VIEW[r.view])}${row('公開位置', RM.PREC[r.lprec])}${row('最後查證', esc(r.ver || '—'))}</dl>
<div id="evB"><div class="sk" style="height:60px;margin-top:12px"></div></div><p class="rs-w">地圖只標示行政區範圍，不是事件的精確位置。收錄紀錄不等於法律上的凶宅。</p><div class="rs-a"><a class="b8 p w" href="${RM.link('event/' + encodeURIComponent(r.id) + '/')}">證據卡與來源（${r.nsrc}）</a></div>`;
    RM.json('events/' + r.slug + '.json').then(ev => { if (S.ev !== r) return; const e = ev.find(x => x.event_id === r.id); $('evB').innerHTML = e ? `<p class="evs">${esc(e.public_summary)}</p><p class="rs-h">來源</p><ul class="rs-l">${e.sources.slice(0, 4).map(s => `<li><a href="${/^https?:/.test(s.url || '') ? esc(s.url) : '#'}" target="_blank" rel="noopener nofollow">${esc(s.publisher)}<small>${esc(s.title)}</small></a></li>`).join('')}</ul>` : ''; }).catch(() => { if (S.ev === r) $('evB').innerHTML = '<p class="rs-u">摘要載入失敗，請開證據卡查看。</p>'; });
  }
  X.after = () => { if (S.ev && (S.ev.cc !== S.city || S.ev.district !== S.town)) S.ev = null; if (S.ev) event(S.ev); };
  $('rs').addEventListener('click', e => { if (e.target.closest('#evX')) { S.ev = null; X.render(); } });
  // 搜尋選到路段：直接在地圖上篩選
  X.road = o => { F.q = o.name; S.ev = null; sync(); const c = X.bySlug[o.slug]; if (X.mobile()) X.sheet('half'); X.setTab('rec'); X.pick(c, o.code || null, { stay: true }); };
  D.querySelector('#se8 input').addEventListener('input', e => { if (!e.target.value && F.q) { F.q = ''; changed(); } });

  // ---- 年份時間軸 ----
  const tr = $('tR'), tm = $('tm'), tl = $('tL'), tp = $('tPlay'); let play = null;
  const lab = y => y + ' 年' + (y >= 2025 ? '（不完整）' : y < 2013 ? '（僅新聞）' : '');
  const stop = () => { clearInterval(play); play = null; tp.innerHTML = ic('play'); tp.setAttribute('aria-label', '播放年度變化'); };
  function time(y, quiet) { L.t = y; $('tOn').checked = !!y; tm.hidden = !y; root.classList.toggle('ton', !!y); X.padB = y && !X.mobile() ? 74 : 0; if (y) { tr.value = y; tl.textContent = lab(y); } else stop(); if (!quiet) { sync(); S.ev = null; X.render(); } }
  $('tOn').addEventListener('change', e => { time(e.target.checked ? +tr.value : null); });
  tr.addEventListener('input', () => { stop(); time(+tr.value); });
  tp.addEventListener('click', () => { if (play) return stop(); tp.innerHTML = ic('pause'); tp.setAttribute('aria-label', '暫停'); let y = +tr.value >= A.yr[1] ? Math.max(A.yr[0], 2013) : +tr.value; play = setInterval(() => { y++; if (y > A.yr[1]) return stop(); time(y); }, 1100); });

  // ---- 圖層與街道引擎 ----
  let gl = null, opening = null, token = 0; let slow = 0; const msg = (t, re, busy) => { clearTimeout(slow); $('bmMsg').innerHTML = t ? esc(t) + (re ? ` <button type="button" class="lk" id="glRe">${ic('rotate-ccw', 'ic sm')}重試</button>` : '') : ''; const n = $('glN') || Object.assign(D.createElement('div'), { id: 'glN', className: 'gn8' }); if (!n.parentNode) { n.setAttribute('role', 'status'); host.appendChild(n); } n.innerHTML = re ? `<span>${esc(t)}</span><button type="button" class="b8" id="glRe2">重試</button><button type="button" class="ib8" id="glX" aria-label="關閉訊息">${ic('x', 'ic sm')}</button>` : busy ? `<span>${ic('loader-circle', 'ic sm sp8')}${esc(t)}</span>` : ''; n.hidden = !re && !busy; };
  const load = (tag, a) => new Promise((ok, no) => { const e = Object.assign(D.createElement(tag), a); e.onload = ok; e.onerror = () => no(new Error('下載失敗')); D.head.appendChild(e); });
  const can = () => { try { const c = D.createElement('canvas'); return !!c.getContext('webgl2'); } catch (e) { return false; } };
  const engine = () => gl ? Promise.resolve(gl) : opening || (opening = (async () => {
    if (!can()) throw new Error('webgl'); const u = RM.gl; await Promise.all([window.maplibregl ? 0 : load('script', { src: u.lib }), load('link', { rel: 'stylesheet', href: u.css }), RM.GL8 ? 0 : load('script', { src: u.js })]);
    return gl = await RM.GL8.open(host, A, { view: map.view, sync: v => { map.sync(v); const n = G.zoom(v.k) > 13; if (n !== near) { near = n; host.classList.toggle('near', n); X.relegend(); } }, moving: f => map.moving(f), moved: () => { X.moved = true; if (inView && X.tab === 'rec') X.rec(); X.url(); }, over: map.over, pick: c => map.pick(c), lost: () => { off(); msg('瀏覽器停止了 3D 繪圖，已改用行政區分色。', true); } });
  })().catch(e => { opening = null; throw e; }));
  let live = false, near = false; const lg0 = X.legendHTML; X.legendHTML = () => live && near && L.base !== 'none' && !L.ext ? '<span><b>街道層級只供對照位置</b>地圖上沒有事故點位；公開資料最細到路段</span>' : lg0();
  const off = () => { live = false; near = false; map.attach(null); gl && gl.show(false); host.classList.remove('gl', 'gd8', 'near'); };
  async function layers() {
    const my = ++token, want = L.base !== 'none' || L.ext, dark = L.base === 'dark' || RM.isDark(); D.querySelectorAll('[name=base]').forEach(r => r.checked = r.value === L.base); $('xOn').checked = L.ext; $('bmRow').hidden = L.base === 'none'; $('bmSel').value = L.bm;
    D.querySelectorAll('[data-lvl]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.lvl === 'district') === !!X.all)); X.url(); if (!want) { off(); msg(''); X.lgMore = null; X.render(undefined, true); return; }
    msg(gl ? '' : '地圖元件載入中…'); if (L.base !== 'none') slow = setTimeout(() => msg('街道底圖載入中…', false, true), 900);   // 先看得到行政區地圖，街道慢才顯示載入中
    X.lgMore = L.ext ? () => { const C = X.C, v = S.city ? A.c[S.city].t.map(t => C.t[t[0]] || 0) : Object.values(X.all ? C.t : C.c); return `<span class="lx">高度也是收錄筆數（最高 ${fmt(Math.max(0, ...v))}），不代表危險程度</span>`; } : null;
    try {
      const g = await engine(); if (my !== token) return; g.show(true); if (L.ext) { g.theme(dark); swap(g); g.extrude(true); }
      if (L.base !== 'none') { await g.base(L.bm, dark); if (my !== token) return; msg(''); $('bmMsg').textContent = '街道底圖已載入，出處在地圖右下角。'; } else { await g.base(null, dark); if (my !== token) return; msg(''); }
      swap(g); if (!L.ext) g.extrude(false); X.render(undefined, true);
    } catch (e) { if (my !== token) return; const w = X.glError = String(e && e.message); console.warn('street map', w); const nm = L.base === 'none' ? '2.5D 立體圖' : '街道底圖'; if (!L.ext || !gl) { off(); X.lgMore = null; } msg(w === 'webgl' ? `這個瀏覽器不支援${nm}，已改用行政區分色。` : nm + '載入不了，已改用行政區分色。', true); X.render(undefined, true); }
  }
  const swap = g => { host.classList.add('gl'); if (!live) { live = true; map.attach(g); } g.resize(); };
  host.addEventListener('click', e => { if (e.target.closest('#glRe2')) layers(); else if (e.target.closest('#glX')) $('glN').hidden = true; }); $('lp').addEventListener('click', e => { if (e.target.closest('#glRe')) layers(); });
  D.querySelectorAll('[name=base]').forEach(r => r.addEventListener('change', () => { L.base = r.value; layers(); })); $('bmSel').addEventListener('change', e => { L.bm = e.target.value; layers(); });
  $('xOn').addEventListener('change', e => { L.ext = e.target.checked; layers(); }); D.addEventListener('rm-theme', () => { if (live) layers(); else X.render(undefined, true); });
  D.querySelectorAll('[data-lvl]').forEach(b => b.addEventListener('click', () => { X.all = b.dataset.lvl === 'district'; D.querySelectorAll('[data-lvl]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (S.city) X.pick(null); else X.render(300); }));

  // ---- 面板開關、分享 ----
  const pops = [[$('fBtn'), $('fp')], [$('lBtn'), $('lp')]], shut = f => pops.forEach(([b, p]) => { if (p.hidden) return; p.hidden = true; b.setAttribute('aria-expanded', 'false'); if (f) b.focus(); });
  pops.forEach(([b, p]) => { b.addEventListener('click', () => { const o = p.hidden; shut(); p.hidden = !o; b.setAttribute('aria-expanded', o); if (o) { if (X.mobile()) X.sheet('peek'); const c = p.querySelector('select,input,button'); c && c.focus({ preventScroll: true }); } }); p.addEventListener('click', e => { if (e.target.closest('[data-x]')) shut(true); }); p.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); shut(true); } }); });
  D.addEventListener('pointerdown', e => { if (!X.mobile() && !e.target.closest('.pp8,#fBtn,#lBtn')) shut(); });
  $('shBtn').addEventListener('click', e => { X.moved = true; const u = location.origin + location.pathname + '?' + X.query(); try { history.replaceState(null, '', u); } catch (x) { } RM.copy(u, e.currentTarget); });
  map.on('move', () => { X.moved = true; if (inView && X.tab === 'rec') X.rec(); X.url(); });

  // ---- 開始 ----
  const v = (q.get('v') || '').split(',').map(Number), hasV = v.length === 3 && v.every(isFinite) && v[2] > 3;
  sync(); if (L.t) time(L.t, true); isX(); X.start(); if (hasV) { const u = G.unit(v[0], v[1]); map.setView({ x: u[0], y: u[1], k: G.k(v[2]) }, 0); X.moved = true; }
  RM.painted.then(() => { RM.core().then(r => { X.rows = r; if (X.filtered || X.tab === 'rec') X.render(undefined); }).catch(() => { msg('紀錄清單載入失敗，縣市與行政區的件數仍可查看。', true); }); layers(); });
})();
