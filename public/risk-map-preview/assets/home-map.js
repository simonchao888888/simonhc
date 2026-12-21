/* 首頁台灣地圖（V7）：內政部國土測繪中心縣市界投影成的向量地圖（建置時產生，見 build_v4.home_map_svg）。
   - 三種模式：全部紀錄／住宅相關／交易揭露（圓的大小與數字跟著換）
   - 放大、縮小、回到全台、拖曳平移、雙指縮放；澎湖、金門、連江快速切換
   - 點選縣市：首屏顯示摘要，「探索各縣市」區塊同步更新；圓點是縣市統計標記，不是事故位置
   完整的 GIS 工作台（MapLibre、街道底圖、368 鄉鎮市區、五種模式）在地圖頁。 */
(function () {
  const RM = window.RM, box = document.getElementById('homeMap');
  if (!box) return;
  let D, CD = {};
  try { D = JSON.parse(document.getElementById('hmapData').textContent); } catch (e) { return; }
  try { CD = JSON.parse(document.getElementById('cityData').textContent); } catch (e) { }
  const svg = document.getElementById('tw7'), host = document.getElementById('hmapCanvas');
  const sub = document.getElementById('hmSub'), selBox = document.getElementById('hmSel'), leg = document.getElementById('hmLegend');
  const fmt = n => Number(n).toLocaleString('zh-TW'), esc = RM.esc;
  const MI = { all: 0, home: 1, dis: 2 };
  const ML = { all: '全部收錄紀錄', home: '住宅相關紀錄', dis: '交易揭露紀錄' };
  const LEG = { all: '圓越大代表全部收錄紀錄越多', home: '圓越大代表來源記載在住宅內的紀錄越多（含交易揭露）', dis: '圓越大代表實價登錄備註揭露的戶別越多' };
  const V0 = D.vb.slice(); let vb = D.vb.slice(), mode = 'all', sel = '';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const k = () => V0[2] / vb[2];   // 放大倍率
  const R = v => (v > 0 ? 4.5 + Math.sqrt(v) * 0.5 : 3.5);   // 半徑（螢幕像素）
  function setVB(n, anim) {
    const W = V0[2], H = V0[3], kk = Math.min(6, Math.max(1, W / n[2]));
    n[2] = W / kk; n[3] = H / kk;
    if (kk === 1) { n[0] = Math.min(Math.max(n[0], V0[0] - W * 0.6), V0[0] + W * 0.6); n[1] = Math.min(Math.max(n[1], V0[1] - H * 0.25), V0[1] + H * 0.25); }
    if (!anim || reduced) { vb = n; svg.setAttribute('viewBox', vb.map(x => x.toFixed(2)).join(' ')); scaleMarks(); return; }
    const a = vb.slice(), t0 = performance.now();
    const step = t => { const p = Math.min(1, (t - t0) / 320), e = 1 - Math.pow(1 - p, 3); vb = a.map((x, i) => x + (n[i] - x) * e); svg.setAttribute('viewBox', vb.map(x => x.toFixed(2)).join(' ')); scaleMarks(); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function zoomAt(f, cx, cy) {   // f > 1 放大；cx、cy 為地圖座標
    const w = vb[2] / f, h = vb[3] / f;
    if (cx === undefined) { cx = vb[0] + vb[2] / 2; cy = vb[1] + vb[3] / 2; }
    setVB([cx - (cx - vb[0]) / f, cy - (cy - vb[1]) / f, w, h], true);
  }
  function fitBox(b) {   // b = [x, y, w, h]
    const r = host.clientWidth / Math.max(1, host.clientHeight), W = V0[2], H = V0[3];
    let w = b[2], h = b[3]; if (w / h < r) w = h * r; else h = w / r;
    const kk = Math.min(6, Math.max(1, W / w));
    const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
    setVB([cx - W / kk / 2, cy - H / kk / 2, W / kk, H / kk], true);
  }
  function scaleMarks() {   // 圓的大小與文字以「螢幕像素」計算，縮放地圖時維持同樣大小
    const kk = k(), ppu = Math.min(svg.clientWidth / vb[2], svg.clientHeight / vb[3]) || 0.5;
    svg.querySelectorAll('.mk').forEach(g => {
      const c = D.c[g.dataset.code], v = c[MI[mode]], px = R(v) * (g.dataset.code === sel ? 1.12 : 1), r = px / ppu;
      const ci = g.querySelector('circle'), tn = g.querySelector('.bn'), tl = g.querySelector('.bl'), cx = +ci.getAttribute('cx'), cy = +ci.getAttribute('cy');
      ci.setAttribute('r', r.toFixed(2));
      const show = px >= 9.5;
      tn.style.fontSize = (px >= 12 ? 10 : 9) / ppu + 'px'; tn.setAttribute('y', (cy + (px >= 12 ? 3.6 : 3.2) / ppu).toFixed(2));
      tn.textContent = show ? v : ''; tn.style.display = show ? '' : 'none';
      const dx = +tl.dataset.dx, dy = +tl.dataset.dy, ox = dx ? Math.sign(dx) * (Math.abs(dx) - 6 + px) : 0;
      tl.style.fontSize = 12 / ppu + 'px'; tl.style.strokeWidth = 3 / ppu + 'px';
      tl.setAttribute('x', (cx + ox / ppu).toFixed(2)); tl.setAttribute('y', (cy + (dx ? dy : dy + Math.sign(dy) * (px - 6)) / ppu).toFixed(2));
      g.classList.toggle('zero', !v);
      g.setAttribute('aria-label', `${c[4]}：${ML[mode]} ${fmt(v)} ${mode === 'dis' ? '戶' : '筆'}（縣市統計，不是事故位置）`);
    });
    box.classList.toggle('zoomed', kk > 1.02);
  }
  function detail() {   // 「探索各縣市」區塊與首屏摘要
    const c = sel && D.c[sel], i = MI[mode];
    const tot = c ? c[0] : D.tot[0], res = c ? c[1] : D.tot[1], v = c ? c[i] : D.tot[i];
    const pct = tot ? res / tot * 100 : 0;
    const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    const det = document.getElementById('cdetail');
    if (det) {
      det.querySelector('.ct').textContent = c ? c[4] : '全台灣';
      set('cdMode', ML[mode]); set('cdNum', fmt(v));
      const bar = document.getElementById('cdBar'); if (bar) bar.style.width = pct.toFixed(1) + '%';
      set('cdRatio', `${fmt(res)} 筆・${pct.toFixed(1)}%（住宅相關含交易揭露）`);
      const L = document.getElementById('cdLinks');
      if (L) L.innerHTML = c
        ? `<a class="btn7 pri" href="${RM.link('city/' + c[3] + '/')}">${esc(c[4])}資料頁</a><a class="btn7" href="${RM.link('map/', 'city=' + c[3])}">在地圖上看</a><a class="btn7" href="${RM.link('events/', 'city=' + c[3])}">事件列表</a>`
        : `<a class="btn7 pri" href="${RM.link('city/')}">22 縣市資料頁</a><a class="btn7" href="${RM.link('map/')}">完整地圖</a>`;
    }
    document.querySelectorAll('#s-cities .cl7 button').forEach(b => { const cc = D.c[b.dataset.code]; b.querySelector('b').textContent = fmt(cc[i]); const on = b.dataset.code === sel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    set('cidxMode', ML[mode] + '（' + (mode === 'dis' ? '戶' : '筆') + '）');
    if (sub) sub.textContent = c ? `${c[4]}・${ML[mode]} ${fmt(v)} ${mode === 'dis' ? '戶' : '筆'}` : '點選縣市統計標記，探索區域資料';
    if (selBox) {
      if (!c) { selBox.hidden = true; return; }
      const x = CD[sel] || [];
      selBox.innerHTML = `<div><b>${esc(c[4])}</b><span>全部 <em class="num">${fmt(c[0])}</em>・住宅相關 <em class="num">${fmt(c[1])}</em>・交易揭露 <em class="num">${fmt(c[2])}</em></span>${x.length ? `<small>${x[2]}／${x[3]} 個鄉鎮市區有紀錄</small>` : ''}</div>`
        + `<a href="${RM.link('city/' + c[3] + '/')}">縣市頁 →</a><button type="button" class="x" aria-label="取消選取">×</button>`;
      selBox.hidden = false;
      selBox.querySelector('.x').onclick = () => choose('');
    }
  }
  function choose(code) {
    sel = code && D.c[code] ? code : '';
    svg.querySelectorAll('.cty').forEach(p => p.classList.toggle('sel', p.dataset.code === sel));
    svg.querySelectorAll('.mk').forEach(g => g.classList.toggle('sel', g.dataset.code === sel));
    scaleMarks(); detail();
  }
  function setMode(m) {
    mode = m in MI ? m : 'all';
    box.querySelectorAll('[data-mode]').forEach(b => { const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.dataset.mode = mode; if (leg) leg.textContent = '縣市統計標記，非事故位置・' + LEG[mode];
    scaleMarks(); detail();
  }
  // 互動：模式、縮放、離島、點選
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) setMode(b.dataset.mode);
    if (b.dataset.z === 'in') zoomAt(1.6); else if (b.dataset.z === 'out') zoomAt(1 / 1.6); else if (b.dataset.z === 'reset') { setVB(V0.slice(), true); choose(''); }
    if (b.dataset.isl) { fitBox(D.isl[b.dataset.isl]); choose((D.islc || {})[b.dataset.isl] || ''); }
  });
  document.querySelectorAll('#s-cities .cl7 button').forEach(b => b.addEventListener('click', () => choose(b.dataset.code === sel ? '' : b.dataset.code)));
  // 拖曳平移、雙指縮放（只在地圖內；地圖未放大時單指拖曳讓頁面捲動）
  const pts = new Map(); let drag = null, moved = 0, downT = null;
  const toMap = (x, y) => { const r = svg.getBoundingClientRect(), s = Math.max(vb[2] / r.width, vb[3] / r.height); const ox = (r.width - vb[2] / s) / 2, oy = (r.height - vb[3] / s) / 2; return [vb[0] + (x - r.left - ox) * s, vb[1] + (y - r.top - oy) * s, s]; };
  svg.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; downT = e.target.closest('.mk, .cty');
    if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, vb: vb.slice() };
    if (pts.size === 2) { try { svg.setPointerCapture(e.pointerId); } catch (x) { } const [a, b] = [...pts.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), vb: vb.slice(), mid: toMap((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; }
  });
  svg.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !drag) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && drag.pinch) {
      const [a, b] = [...pts.values()], f = Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.pinch, w = drag.vb[2] / f, h = drag.vb[3] / f, [cx, cy] = drag.mid;
      setVB([cx - (cx - drag.vb[0]) / f, cy - (cy - drag.vb[1]) / f, w, h]); moved = 99; return;
    }
    if (pts.size !== 1 || drag.pinch || (k() <= 1.02 && e.pointerType !== 'mouse')) return;
    const r = svg.getBoundingClientRect(), s = Math.max(drag.vb[2] / r.width, drag.vb[3] / r.height), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    moved = Math.max(moved, Math.hypot(dx, dy));
    if (moved > 3) { if (!box.classList.contains('dragging')) try { svg.setPointerCapture(e.pointerId); } catch (x) { } setVB([drag.vb[0] - dx * s, drag.vb[1] - dy * s, drag.vb[2], drag.vb[3]]); box.classList.add('dragging'); }
  });
  const end = e => { pts.delete(e.pointerId); if (!pts.size) { drag = null; box.classList.remove('dragging'); } };
  svg.addEventListener('pointerup', e => {
    const was = moved, t = downT; end(e); downT = null;
    if (was > 3 || !t) return;
    choose(t.dataset.code === sel ? '' : t.dataset.code);
  });
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => { if (!e.ctrlKey && !box.classList.contains('zoomed')) return; e.preventDefault(); const [x, y] = toMap(e.clientX, e.clientY); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); }, { passive: false });
  svg.addEventListener('keydown', e => {
    const g = e.target.closest('.mk'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(g.dataset.code === sel ? '' : g.dataset.code); }
    if (e.key === '+' || e.key === '=') zoomAt(1.6); if (e.key === '-') zoomAt(1 / 1.6);
  });
  // 提示框（滑鼠）
  const tip = document.createElement('div'); tip.className = 'tip7'; tip.hidden = true; host.appendChild(tip);
  svg.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || drag && moved > 3) { tip.hidden = true; return; }
    const t = e.target.closest('.mk, .cty'); if (!t) { tip.hidden = true; return; }
    const c = D.c[t.dataset.code]; if (!c) { tip.hidden = true; return; }
    tip.innerHTML = `<b>${esc(c[4])}</b><span>${ML[mode]} <em class="num">${fmt(c[MI[mode]])}</em> ${mode === 'dis' ? '戶' : '筆'}</span><small>縣市統計，不是事故位置；點選看摘要</small>`;
    const r = host.getBoundingClientRect(); tip.hidden = false;
    let L = e.clientX - r.left + 14, T = e.clientY - r.top + 14; if (L + tip.offsetWidth > r.width - 8) L -= tip.offsetWidth + 28; if (T + tip.offsetHeight > r.height - 8) T -= tip.offsetHeight + 28;
    tip.style.left = Math.max(6, L) + 'px'; tip.style.top = Math.max(6, T) + 'px';
  });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; });
  addEventListener('resize', () => scaleMarks());
  box.classList.add('js'); setMode('all');
})();
