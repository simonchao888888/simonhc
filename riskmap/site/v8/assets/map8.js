/* 向量地圖引擎（SVG，不需要 WebGL）。行政區界是國土測繪中心資料投影後的路徑，和街道底圖同一種投影（Web Mercator），兩種引擎可以互換視角。
   座標：unit（經度 1 度＝300），畫面 px ＝ (unit − 中心) × k ＋ 畫面中心。所有標記都是縣市或行政區的統計標記，不是事故位置。
   手勢：首頁單指捲動頁面、雙指移動與縮放；完整地圖單指就能移動。桌面首頁要按住 Ctrl／⌘ 或先點一下地圖，滾輪才會縮放。 */
(function () {
  const RM = window.RM, NS = 'http://www.w3.org/2000/svg', D = document;
  const el = (n, a, p) => { const e = D.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p && p.appendChild(e); return e; };
  const R = Math.PI / 180, merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * R / 2)) / R, Y0 = merc(26.6);
  RM.G8 = {
    unit: (lon, lat) => [(lon - 118) * 300, (Y0 - merc(lat)) * 300], lon: x => x / 300 + 118, lat: y => (2 * Math.atan(Math.exp((Y0 - y / 300) * R)) - Math.PI / 2) / R,
    zoom: k => Math.log2(k * 300 * 360 / 512), k: z => Math.pow(2, z) * 512 / 360 / 300,
    // 分位數分級（和統計中心、V7 地圖相同規則：只用大於 0 的值）
    breaks: v => { const a = v.filter(x => x > 0).sort((x, y) => x - y); return a.length ? [...new Set([1, 2, 3, 4].map(i => a[Math.min(a.length - 1, Math.floor(a.length * i / 5))]))] : []; },
    cls: (n, br) => n ? Math.min(5, 1 + br.filter(b => n >= b).length) : 0
  };
  const G = RM.G8, wide = s => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2E7F ? 1 : .58), 0);
  RM.Map8 = function (host, A, opt) {
    const svg = host.querySelector('.m8'), gg = svg.querySelector('.gg'), gr = svg.querySelector('.gr'), ct = svg.querySelector('.ct'), tg = svg.querySelector('.tg'), ov = svg.querySelector('.ov'), hint = host.querySelector('.hn8'), sc = host.querySelector('.sc8');
    const on = {}, M = {}, cp = {}, small = () => W < 460;
    let W = 1, H = 1, V = { x: 800, y: 990, k: .46 }, st = { city: null, town: null, val: { c: {}, t: {} } }, raf = 0, an = 0, T = {}, geo = null, mv = false, engaged = false, hov = null, tip = null, base = null, own = false, pad = { t: 14, r: 14, b: 14, l: 14 };
    const emit = (t, ...a) => on[t] && on[t](...a), sx = x => (x - V.x) * V.k + W / 2, sy = y => (y - V.y) * V.k + H / 2, at = (x, y, n) => base && base.tilt() ? base.project(x, y, n) : [sx(x), sy(y)];
    ct.querySelectorAll('path').forEach(p => cp[p.dataset.c] = p);
    ov.querySelectorAll('.mk').forEach(g => { M[g.dataset.c] = { g, l: g.querySelector('.ln') || el('path', { class: 'ln' }, g), c: g.querySelector('.mb'), t: g.querySelector('.ml') }; });
    ov.querySelectorAll('.tl').forEach(n => n.remove());   // 靜態版的分色標籤，改由下面的標籤層重畫
    const sea = [...ov.querySelectorAll('.st')].map(t => ({ t, u: t.dataset.u.split(',').map(Number) })), gl = el('g', {}), tl = el('g', { class: 'tls' }, ov); ov.insertBefore(gl, ov.firstChild);
    const hl = el('path', { class: 'hl' }), hh = el('path', { class: 'hl h' });
    svg.removeAttribute('viewBox'); svg.removeAttribute('preserveAspectRatio');
    // ---- 視角 ----
    const lim = v => { v.k = Math.max(Math.min(W / 1500, H / 1900, .2), Math.min(90, v.k)); v.x = Math.max(-150, Math.min(1500, v.x)); v.y = Math.max(-150, Math.min(1900, v.y)); return v; };
    const P = () => typeof opt.pad === 'function' ? Object.assign({}, pad, opt.pad(st)) : pad;
    const view = (b, m = 1, max = 60) => { const p = P(), aw = Math.max(80, W - p.l - p.r), ah = Math.max(80, H - p.t - p.b), k = Math.min(max, m * Math.min(aw / Math.max(1, b[2] - b[0]), ah / Math.max(1, b[3] - b[1]))); return { k, x: (b[0] + b[2]) / 2 - (p.l + aw / 2 - W / 2) / k, y: (b[1] + b[3]) / 2 - (p.t + ah / 2 - H / 2) / k }; };
    function go(v, ms) {
      cancelAnimationFrame(an); v = lim(v); if (base) return base.go(v, ms); if (!ms || RM.reduced()) { V = v; mv = false; paint(); emit('move', true); return; }
      const a = V, t0 = performance.now(); mv = true; svg.classList.add('mv');
      const step = t => { const p = Math.min(1, (t - t0) / ms), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, k = a.k * Math.pow(v.k / a.k, e), s = Math.abs(v.k / a.k - 1) < .02 ? e : (1 / k - 1 / a.k) / (1 / v.k - 1 / a.k);
        V = { k, x: a.x + (v.x - a.x) * s, y: a.y + (v.y - a.y) * s }; if (p === 1) { V = v; mv = false; svg.classList.remove('mv'); } paint(); if (p < 1) an = requestAnimationFrame(step); else emit('move', true); };
      an = requestAnimationFrame(step);
    }
    const zoom = (f, px = W / 2, py = H / 2, ms = 0) => { own = true; const v = { k: V.k * f }; lim(Object.assign(v, { x: 0, y: 0 })); const k = v.k, ux = (px - W / 2) / V.k + V.x, uy = (py - H / 2) / V.k + V.y; go({ k, x: ux - (px - W / 2) / k, y: uy - (py - H / 2) / k }, ms); };
    const pan = (dx, dy) => { own = true; go({ k: V.k, x: V.x - dx / V.k, y: V.y - dy / V.k }); };
    const NB = () => W < 600 ? [600, 433, 1204, 1549] : [394, 433, 1204, 1549], boxOf = () => st.town && geo && geo.c === st.city && geo.tb[st.town] ? geo.tb[st.town] : st.city ? A.c[st.city].b : NB();
    const fit = ms => { own = false; go(view(boxOf(), st.town ? .62 : 1, st.town ? 46 : 60), ms); };
    // ---- 畫面 ----
    const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
    function paint() {
      if (!base) gg.setAttribute('transform', `translate(${(W / 2 - V.x * V.k).toFixed(2)} ${(H / 2 - V.y * V.k).toFixed(2)}) scale(${V.k.toFixed(5)})`);
      grid(); sea.forEach(o => { const x = sx(o.u[0]), y = sy(o.u[1]); o.t.style.display = st.city || V.k > 1.1 || base || small() ? 'none' : ''; o.t.setAttribute('x', x.toFixed(1)); o.t.setAttribute('y', y.toFixed(1)); o.t.setAttribute('transform', `rotate(${o.u[2]} ${x.toFixed(1)} ${y.toFixed(1)})`); });
      st.city || st.all || st.fill ? towns() : marks(); scale();
    }
    function grid() {
      const px = 300 * V.k, s = [1, .5, .2, .1, .05, .02, .01].filter(d => d * px >= (small() ? 70 : 96)).pop() || 1, x0 = G.lon(V.x - W / 2 / V.k), x1 = G.lon(V.x + W / 2 / V.k), y1 = G.lat(V.y - H / 2 / V.k), y0 = G.lat(V.y + H / 2 / V.k), dg = s < .1 ? 2 : s < 1 ? 1 : 0;
      let d = '', h = ''; const L = !small() && !base && !host.closest('.ton');
      if (!base) for (let i = Math.ceil(x0 / s); i * s <= x1; i++) { const u = G.unit(i * s, 24)[0], x = sx(u); d += `M${u.toFixed(2)} ${(V.y - H / V.k).toFixed(1)}v${(2 * H / V.k).toFixed(1)}`; if (L && x > (opt.legendW || 350) && x < W - 150) h += `<text class="gl8" x="${x.toFixed(0)}" y="${H - 8}" text-anchor="middle">${(i * s).toFixed(dg)}°E</text>`; }
      if (!base) for (let i = Math.ceil(y0 / s); i * s <= y1; i++) { const u = G.unit(120, i * s)[1], y = sy(u); d += `M${(V.x - W / V.k).toFixed(1)} ${u.toFixed(2)}h${(2 * W / V.k).toFixed(1)}`; if (L && y > 152 && y < H - 40) h += `<text class="gl8" x="${W - 8}" y="${(y + 3).toFixed(0)}" text-anchor="end">${(i * s).toFixed(dg)}°N</text>`; }
      gr.setAttribute('d', d); gl.innerHTML = h;
    }
    function scale() {
      if (!sc) return; const ppk = V.k * 300 / (111.32 * Math.cos(G.lat(V.y) * R)), km = [100, 50, 20, 10, 5, 2, 1, .5, .2, .1].find(n => n * ppk <= (small() ? 64 : 92)) || .1;
      sc.innerHTML = `${km < 1 ? km * 1000 + ' 公尺' : km + ' 公里'}<i style="width:${(km * ppk).toFixed(0)}px"></i>`;
    }
    function marks() {
      tl.textContent = ''; const val = st.val.c, mx = Math.max(1, ...Object.values(val)), big = small() ? 13 : 19, f = Math.max(1, Math.min(1.5, Math.sqrt(V.k / .42))), S = { W: [], E: [] }, isl = [];
      for (const c in M) {
        const m = M[c], d = A.c[c], n = val[c] || 0, x = sx(d.x), y = sy(d.y), r = n ? Math.max(2.6, big * f * Math.sqrt(n / mx)) : 3.2; m.g.style.display = x < -40 || y < -40 || x > W + 40 || y > H + 40 || (st.hide && st.hide(c)) ? 'none' : '';
        m.g.classList.toggle('z', !n); m.c.setAttribute('cx', x.toFixed(1)); m.c.setAttribute('cy', y.toFixed(1)); m.c.setAttribute('r', r.toFixed(1));
        const t = small() ? d.h : `${d.h} <tspan>${RM.fmt(n)}</tspan>`; if (m.h !== t) m.t.innerHTML = m.h = t; const w = wide(d.h) * 12.5 + (small() ? 0 : 6 + String(RM.fmt(n)).length * 6.8);
        const o = { m, x, y, r, w, ly: y }; let s = d.d; if ((s === 'W' || s === 'E')) { o.lx = sx(d.q) + (s === 'W' ? -13 : 13); if (s === 'W' ? o.lx - w < 4 : o.lx + w > W - 4) s = 'in'; }
        if (s === 'W' || s === 'E') S[s].push(o); else if (s === 'N') { const ty = sy(433) - 9; ty > 14 ? put(o, x, ty, 'middle', `M${x.toFixed(1)} ${(ty + 5).toFixed(1)}V${(y - r).toFixed(1)}`) : put(o, x, y - r - 6, 'middle', '', 1); } else if (s === 'L') isl.push(Object.assign(o, { q: sx(d.q) }));
        else x + r + 5 + w > W - 4 ? put(o, x - r - 5, y + 4.5, 'end', '', 1) : put(o, x + r + 5, y + 4.5, 'start', '', 1);
      }
      for (const s in S) { const L = S[s].sort((a, b) => a.y - b.y), gap = 15; for (let i = 1; i < L.length; i++) L[i].ly = Math.max(L[i].ly, L[i - 1].ly + gap); const over = L.length ? L[L.length - 1].ly - (H - 8) : 0; if (over > 0) for (let i = L.length - 1, y = H - 8; i >= 0 && L[i].ly > y; i--, y -= gap) L[i].ly = y;
        L.forEach(o => { const a = s === 'W' ? 1 : -1, x1 = o.lx + 3 * a, x2 = o.x - a * o.r; put(o, o.lx, o.ly + 4.5, s === 'W' ? 'end' : 'start', a * (x2 - x1) < 4 ? '' : Math.abs(o.ly - o.y) < 1 ? `M${x1.toFixed(1)} ${o.ly.toFixed(1)}H${x2.toFixed(1)}` : `M${x1.toFixed(1)} ${o.ly.toFixed(1)}h${7 * a}L${x2.toFixed(1)} ${o.y.toFixed(1)}`); }); }
      // 離島（澎湖）：先放島群左邊，放不下就放上方或下方，都會碰到別的標籤才不標
      isl.forEach(o => { const C = [[o.q - 5, 4.5], [o.x + o.w / 2, -16], [o.x + o.w / 2, 26], [o.w + 5, -16], [o.w + 5, 26]].find(([r, dy]) => r - o.w >= 3 && !S.W.some(l => l.lx - l.w - 4 < r && Math.abs(l.ly + 4.5 - o.y - dy) < 14)); o.m.t.style.display = C ? '' : 'none'; if (C) put(o, C[0], o.y + C[1], 'end', ''); });
    }
    const put = (o, x, y, a, ln, land) => { const t = o.m.t; t.setAttribute('x', x.toFixed(1)); t.setAttribute('y', y.toFixed(1)); t.setAttribute('text-anchor', a); t.classList.toggle('ld', !!land); o.m.l.setAttribute('d', ln || 'M0 0'); o.m.l.style.display = ln ? '' : 'none'; };
    function towns() {
      for (const c in M) M[c].g.style.display = 'none'; tl.textContent = ''; const nat = !st.city && !st.all, src = nat ? natP() : geo && geo.p; if (!src || mv) return;
      const box = [], hit = b => box.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3])), val = nat ? st.val.c : st.val.t, cls = nat ? st.ccls : st.cls, L = [];
      for (const c in src) { const g = src[c], n = val[c] || 0, [x, y] = at(g.x, g.y, n); if (x < 0 || y < 0 || x > W || y > H || (st.all && !n && V.k < 1.4)) continue; L.push({ c, x, y, n, r: g.r * V.k, nm: g.n, s: c === st.town ? 1e9 : st.all ? n * 100 + g.r : g.r * V.k + (n ? 8 : 0) }); }
      L.sort((a, b) => b.s - a.s).forEach(o => {
        const w = o.nm.length * 12 + 6, wn = String(RM.fmt(o.n)).length * 7 + 4; if (o.r < (nat ? 0 : 7) && o.c !== st.town) return;
        const two = o.r > 15 && !st.nocount; let b = [o.x - Math.max(w, wn) / 2, o.y - (two ? 14 : 7), o.x + Math.max(w, wn) / 2, o.y + (two ? 15 : 8)], t2 = two; if (hit(b)) { if (!two) return; b = [o.x - w / 2, o.y - 7, o.x + w / 2, o.y + 8]; t2 = false; if (hit(b)) return; }
        if ((b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2) && o.c !== st.town) return;   // 會被地圖邊緣切到的標籤不畫
        box.push(b); const t = el('text', { class: 'tl z' + (cls ? cls(o.n) : 0) + (o.r * 2 < w - 4 ? ' sm' : ''), x: o.x.toFixed(1), y: (o.y + (t2 ? -1.5 : 4)).toFixed(1) }, tl); t.textContent = o.nm; if (t2) { const s = el('tspan', { x: o.x.toFixed(1), dy: 13 }, t); s.textContent = RM.fmt(o.n); }
      });
    }
    let np = null; const natP = () => np || (np = Object.fromEntries(Object.entries(A.c).map(([c, d]) => { const l = d.l || [d.x, d.y, 20]; return [c, { x: l[0], y: l[1], r: l[2], n: d.h }]; })));
    // ---- 縣市內的鄉鎮市區 ----
    const nameOf = {}; Object.values(A.c).forEach(c => c.t.forEach(t => nameOf[t[0]] = t[1]));
    const bb = d => { let x = 0, y = 0, b = [1e9, 1e9, -1e9, -1e9]; const n = d.match(/[Ml z]|-?\d+/g); let abs = true, i = 0, sX = 0, sY = 0; const t = []; for (const k of n) { if (k === 'M') { abs = true; t.length = 0; } else if (k === 'l') { abs = false; t.length = 0; } else if (k === 'z') { x = sX; y = sY; } else if (k !== ' ') { t.push(+k); if (t.length === 2) { if (abs) { x = sX = t[0]; y = sY = t[1]; } else { x += t[0]; y += t[1]; } b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; t.length = 0; } } } return b; };
    function build(c, g) {
      const o = { c, p: {}, tb: {}, e: {} }; tg.textContent = ''; tg.setAttribute('transform', `scale(${1 / g.s})`); if (g.o) el('path', { class: 'to', d: g.o }, tg); const n = el('g', { class: 'tn' }, tg);
      g.t.forEach(([code, d, x, y, r]) => { o.p[code] = { x, y, r, n: nameOf[code] || '' }; o.tb[code] = bb(d).map(v => v / g.s); o.e[code] = el('path', { 'data-t': code, d }, n); }); tg.append(hh, hl); return o;
    }
    function shade() {
      const val = st.val.t; if (geo) for (const c in geo.e) geo.e[c].setAttribute('class', 'z' + (st.cls ? st.cls(val[c] || 0) : 0));
      hl.setAttribute('d', geo && st.town && geo.e[st.town] ? geo.e[st.town].getAttribute('d') : 'M0 0'); hh.setAttribute('d', 'M0 0');
      if (st.fill) for (const c in cp) cp[c].setAttribute('class', st.city || st.all ? '' : 'z' + st.ccls(st.val.c[c] || 0));
      if (base) base.draw(st);
    }
    let loading = null, pend;   // pend：行政區界還沒讀到就要移過去的動畫時間，讀到後再移（之後的重畫不會把它蓋掉）
    function show(s, ms) {   // s：{ city, town, val:{c,t}, cls, ccls, dis, fill }；ms 有值就把畫面移過去
      const ch = s.city !== st.city; st = Object.assign({}, st, s); svg.classList.toggle('dis', !!st.dis); host.classList.toggle('dis', !!st.dis); svg.classList.toggle('in', !!st.city || !!st.all); svg.classList.toggle('al', !!st.all && !st.city); svg.classList.toggle('fl', !!st.fill && !st.city && !st.all); if (ch) over(null);
      if (!st.city && st.all) {
        if (ms !== undefined) fit(ms); if (geo && geo.c === '*') { shade(); req(); return Promise.resolve(); } geo = null; tg.textContent = '';
        const my = loading = Promise.all([RM.geo(A.towns), A.lp]).then(([g]) => { if (loading !== my || st.city || !st.all) return; geo = build('*', { s: g.s, t: Object.entries(g.t).map(([c, d]) => [c, d, ...(g.l[c] || [0, 0, 0])]) }); shade(); req(); emit('geo', true); }); my.catch(() => { if (loading === my) emit('geo', false); }); return my.catch(() => { });
      }
      if (!st.city) { loading = null; geo = null; tg.textContent = ''; shade(); req(); if (ms !== undefined) fit(ms); return Promise.resolve(); }
      const c = st.city; if (ch || !geo || geo.c !== c) { geo = null; tg.textContent = ''; }
      if (ms !== undefined && (ch || !st.town || !geo)) fit(ms); if (ms !== undefined || ch) pend = !geo && st.town ? ms : undefined;
      if (geo) { shade(); req(); if (ms !== undefined && st.town) fit(ms); return Promise.resolve(); }
      const my = loading = RM.geo(A.c[c].f).then(g => { if (loading !== my || st.city !== c) return; geo = build(c, g); shade(); req(); if (pend !== undefined && st.town) fit(pend); pend = undefined; emit('geo', true); });
      my.catch(() => { if (loading === my) emit('geo', false); }); return my.catch(() => { });
    }
    // 較細的全台輪廓：首屏畫完才讀，讀不到就維持原本的
    RM.painted.then(() => RM.geo(A.nat)).then(g => { for (const c in g.c) if (cp[c]) cp[c].setAttribute('d', g.c[c]); ct.setAttribute('transform', `scale(${1 / g.s})`); }).catch(() => { });
    // ---- 操作 ----
    const say = t => { if (!hint) return; hint.textContent = t; hint.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => hint.classList.remove('on'), 1100); };
    const rel = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, ui = e => e.target.closest('button,a,input,select,label,.lg-8,.ws-s,.pp8,.tm8,.gn8,.gl8');
    const Q = new Map(), onUI = new Set(); let moved = 0;   // onUI：手指按在縮放鈕、圖例上。單指時不動地圖，但第二指放下來就當成雙指操作
    // 兩指張得開時，常有一指落在底部面板的把手（opt.grip）上：也當成地圖的雙指操作，面板不動。mf：街道引擎接手時，按在地圖上的手指
    const box = opt.box, mf = new Map(), onG = e => opt.grip && e.target.closest && e.target.closest(opt.grip); let gp = null, mix = false;
    const join = () => { if (mix || !gp || (base ? mf : Q).size !== 1) return; if (base) { base.hold(true); Q.clear(); mf.forEach((p, id) => Q.set(id, p)); } Q.set(gp.id, gp.p); onUI.add(gp.id); mix = true; moved = 99; cancelAnimationFrame(an); emit('grab'); };
    const part = () => { mix = false; Q.clear(); onUI.clear(); base && base.hold(false); emit('move', true); };
    if (box) {
      box.addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !gp && onG(e)) { gp = { id: e.pointerId, p: rel(e) }; join(); } });
      box.addEventListener('pointermove', e => { if (!gp || e.pointerId !== gp.id) return; mix ? move(e) : gp.p = rel(e); });
      const gu = e => { if (!gp || e.pointerId !== gp.id) return; gp = null; if (mix) part(); }; box.addEventListener('pointerup', gu); box.addEventListener('pointercancel', gu);
      const tg2 = e => { if (e.touches.length > 1 && e.cancelable && onG(e)) e.preventDefault(); }; box.addEventListener('touchstart', tg2, { passive: false }); box.addEventListener('touchmove', tg2, { passive: false });
      ['gesturestart', 'gesturechange'].forEach(n => box.addEventListener(n, e => { if (mix || e.target === box || onG(e)) e.preventDefault(); }));
    }
    host.addEventListener('pointerdown', e => { if (base) { if (e.pointerType === 'touch' && !e.target.closest('button,a,input,select,label,.lg-8,.pp8,.tm8,.gn8')) { mf.set(e.pointerId, rel(e)); join(); } return; } const u = ui(e); if (e.button || (u && (e.pointerType !== 'touch' || e.target.closest('.ws-s,.pp8,.tm8')))) return; Q.set(e.pointerId, rel(e)); u ? onUI.add(e.pointerId) : onUI.delete(e.pointerId); moved = Q.size > 1 ? 99 : 0; cancelAnimationFrame(an); if (mv) { mv = false; svg.classList.remove('mv'); } if (e.pointerType === 'mouse') { try { host.setPointerCapture(e.pointerId); } catch (x) { } } join(); });
    const move = e => {
      const q = Q.get(e.pointerId), p = rel(e); if (mf.has(e.pointerId)) mf.set(e.pointerId, p);
      if (q) { const dx = p[0] - q[0], dy = p[1] - q[1];
        if (Q.size === 1) { if (onUI.has(e.pointerId)) { Q.set(e.pointerId, p); return; } moved += Math.abs(dx) + Math.abs(dy); if (e.pointerType === 'mouse' || opt.free) { if (moved > 4) { host.classList.add('drag'); pan(dx, dy); } } else if (moved > 44) { moved = -1e6; say('用兩指移動或縮放地圖'); } }
        else if (Q.size === 2) { const o = [...Q].find(a => a[0] !== e.pointerId)[1], d0 = Math.hypot(q[0] - o[0], q[1] - o[1]), d1 = Math.hypot(p[0] - o[0], p[1] - o[1]), cx = (p[0] + o[0]) / 2, cy = (p[1] + o[1]) / 2; pan(dx / 2, dy / 2); if (d0 > 8) zoom(d1 / d0, cx, cy); }
        Q.set(e.pointerId, p); return; }
      if (e.pointerType === 'mouse' && !ui(e)) { const t = e.target.closest('[data-c],[data-t]'); over(t ? t.dataset.t || t.dataset.c : null, p); } else over(null);
    }; host.addEventListener('pointermove', move);
    const up = e => { mf.delete(e.pointerId); if (mix) return part(); Q.delete(e.pointerId); onUI.delete(e.pointerId); if (!Q.size) { host.classList.remove('drag'); if (Math.abs(moved) > 4) emit('move', true); } }; host.addEventListener('pointerup', up); host.addEventListener('pointercancel', e => { moved = 99; up(e); });
    host.addEventListener('pointerleave', () => { engaged = false; over(null); });
    // 兩指留給地圖：擋下瀏覽器自己的兩指捲動與整頁縮放（iOS 只靠 touch-action 擋不完整）；單指照常捲動頁面
    const two = e => { if (!base && e.touches.length > 1 && !e.target.closest('.ws-s,.pp8')) e.preventDefault(); }; host.addEventListener('touchstart', two, { passive: false }); host.addEventListener('touchmove', two, { passive: false });
    ['gesturestart', 'gesturechange'].forEach(n => host.addEventListener(n, e => { if (!base) e.preventDefault(); }));
    host.addEventListener('click', e => { if (ui(e) || base) return; if (Math.abs(moved) > 6 && e.detail) { moved = 0; return; } engaged = true; const p = rel(e), t = D.elementsFromPoint(e.clientX, e.clientY).find(x => x.dataset && (x.dataset.t || x.dataset.c || (x.parentNode && x.parentNode.dataset && x.parentNode.dataset.c && x.closest('.mk')))); if (!t) return; const m = t.closest('.mk'); m ? emit('pick', m.dataset.c) : emit('pick', t.dataset.t || t.dataset.c); });
    host.addEventListener('dblclick', e => { if (ui(e) || base) return; e.preventDefault(); const p = rel(e); zoom(2, p[0], p[1], 260); });
    host.addEventListener('wheel', e => { if (base || e.target.closest('.ws-s,.lg-8,.pp8')) return; if (!opt.free && !engaged && !e.ctrlKey && !e.metaKey) { say(/Mac|iPhone|iPad/.test(navigator.platform) ? '按住 ⌘ 再捲動，或先點一下地圖，就能縮放' : '按住 Ctrl 再捲動，或先點一下地圖，就能縮放'); return; } e.preventDefault(); const p = rel(e); zoom(Math.pow(2, -Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) / (e.ctrlKey ? 110 : 320)), p[0], p[1]); clearTimeout(host._w); host._w = setTimeout(() => emit('move', true), 220); }, { passive: false });
    host.addEventListener('keydown', e => { if (e.target !== host) return; const s = 70, k = e.key, m = { ArrowLeft: [s, 0], ArrowRight: [-s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[k]; if (m) { e.preventDefault(); base ? base.pan(...m) : pan(...m); emit('move', true); } else if (k === '+' || k === '=') { e.preventDefault(); api.zoom(1.5); } else if (k === '-' || k === '_') { e.preventDefault(); api.zoom(1 / 1.5); } else if (k === 'Escape') { e.preventDefault(); emit('up'); } });
    function over(code, p) {
      if (code !== hov) { hov = code; mark(code); emit('hover', code); }
      if (!opt.tip) return; const h = code && opt.tip(code); if (!h) { if (tip) tip.hidden = true; return; }
      if (!tip) { tip = D.createElement('div'); tip.className = 'tp8'; host.appendChild(tip); } if (tip.h !== h) tip.innerHTML = tip.h = h; tip.hidden = false; const w = tip.offsetWidth, hh_ = tip.offsetHeight; let x = p[0] + 16, y = p[1] + 14; if (x + w > W - 8) x = p[0] - w - 14; if (y + hh_ > H - 8) y = p[1] - hh_ - 12; tip.style.left = Math.max(6, x) + 'px'; tip.style.top = Math.max(6, y) + 'px';
    }
    function mark(code) { for (const c in cp) cp[c].classList.toggle('hv', c === code && !st.fill); for (const c in M) M[c].g.classList.toggle('hv', c === code); hh.setAttribute('d', geo && code && geo.e[code] && code !== st.town ? geo.e[code].getAttribute('d') : 'M0 0'); }
    const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h || (w === W && h === H)) return; const first = W === 1; W = w; H = h; if (first) { V = lim(view(boxOf())); paint(); } else if (!base) own ? paint() : fit(0); };   // 尺寸變了：使用者自己移動過就保留他的位置與比例
    new ResizeObserver(size).observe(host); size();
    const api = { on: (t, f) => (on[t] = f, api), show, fit, zoom: f => { if (base) return base.zoom(f); zoom(f, W / 2, H / 2, 220); }, view: () => Object.assign({}, V), setView: (v, ms) => { own = true; go(v, ms); }, hover: c => mark(c), pick: c => emit('pick', c), refresh: () => { shade(); req(); }, size: () => [W, H], bbox: boxOf, viewOf: view, geo: () => geo,
      // 街道引擎（WebGL）接手時：向量圖只留標籤層，視角由街道引擎回報
      attach: b => { base = b; svg.classList.toggle('gl', !!b); gg.style.display = b ? 'none' : ''; over(null); if (b) { b.draw(st); b.go(V, 0); } req(); }, sync: v => { V = v; req(); }, moving: f => { mv = f; req(); }, over, state: () => st, unit: (x, y) => [sx(x), sy(y)] };
    return api;
  };
})();
