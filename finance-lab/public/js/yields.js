// 美國公債殖利率互動圖表（曲線、歷史走勢、利差）：資料來自 /rates/treasury.json（財政部官方 CSV，由資料管線產生）
// 純 SVG，支援滑鼠與觸控查值；不使用任何外部圖表套件。
(function () {
  const ZH = { '1M': '1個月', '3M': '3個月', '6M': '6個月', '1Y': '1年', '2Y': '2年', '3Y': '3年', '5Y': '5年', '7Y': '7年', '10Y': '10年', '20Y': '20年', '30Y': '30年' };
  const COLORS = ['#2457A6', '#B89B62', '#10243A', '#C0392B', '#2E8B57', '#6C8FC7', '#8E44AD', '#D35400', '#16A085', '#7F8C8D', '#34495E'];
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
  const pctTxt = (v) => (v == null ? '—' : `${(+v).toFixed(2)}%`);
  const RANGE_DAYS = { '1M': 31, '3M': 92, '6M': 183, '1Y': 366, '3Y': 1096, '5Y': 1827, '10Y': 3653, ALL: 1e6 };

  fetch('/rates/treasury.json').then((r) => r.json()).then((D) => {
    if (!D.rows || !D.rows.length) return;
    const idx = Object.fromEntries(D.tenors.map((t, i) => [t, i + 1]));
    const last = D.rows[D.rows.length - 1][0];
    const rowAt = (date) => { for (let i = D.rows.length - 1; i >= 0; i--) if (D.rows[i][0] <= date) return D.rows[i]; return null; };
    const daysBefore = (d, n) => new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10);

    // ---------- 通用折線圖（x 為日期） ----------
    function lineChart(box, tip, series, opts) {
      box.innerHTML = '';
      const W = Math.max(320, Math.round(box.clientWidth || 720)), H = Math.round(Math.min(380, Math.max(230, W * 0.45))), L = 42, R = 10, T = 12, B = 30;
      const all = series.flatMap((s) => s.pts.map((p) => p[1]));
      if (!all.length) { box.textContent = '所選範圍沒有資料'; return; }
      let lo = Math.min(...all), hi = Math.max(...all);
      if (opts.zero) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
      const pad = (hi - lo) * 0.08 || 0.1; lo -= pad; hi += pad;
      const xs = series[0].pts.map((p) => p[0]);
      const t0 = Date.parse(xs[0]), t1 = Date.parse(xs[xs.length - 1]) || t0 + 1;
      const X = (d) => L + ((Date.parse(d) - t0) / (t1 - t0 || 1)) * (W - L - R);
      const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}` }, box);
      for (let i = 0; i <= 4; i++) { const v = lo + ((hi - lo) * i) / 4; el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#DCE2EA' }, svg); el('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#5A6675' }, svg).textContent = v.toFixed(2); }
      if (opts.zero && lo < 0) { el('rect', { x: L, y: Y(0), width: W - L - R, height: Math.max(0, Y(lo) - Y(0)), fill: 'rgba(192,57,43,.07)' }, svg); el('line', { x1: L, x2: W - R, y1: Y(0), y2: Y(0), stroke: '#C0392B', 'stroke-dasharray': '4 3' }, svg); el('text', { x: W - R - 4, y: Y(0) + 14, 'text-anchor': 'end', 'font-size': 11, fill: '#C0392B' }, svg).textContent = '0 以下＝倒掛'; }
      const nt = W < 500 ? 3 : 6; for (let i = 0; i <= nt; i++) { const t = t0 + ((t1 - t0) * i) / nt; const d = new Date(t).toISOString().slice(0, 10); el('text', { x: X(d), y: H - 10, 'text-anchor': i === 0 ? 'start' : i === nt ? 'end' : 'middle', 'font-size': 11, fill: '#5A6675' }, svg).textContent = (t1 - t0) > 400 * 864e5 ? d.slice(0, 7) : d.slice(5); }
      series.forEach((s) => { const step = Math.max(1, Math.floor(s.pts.length / 900)); const p = s.pts.filter((_, i) => i % step === 0 || i === s.pts.length - 1); el('polyline', { points: p.map((q) => `${X(q[0]).toFixed(1)},${Y(q[1]).toFixed(1)}`).join(' '), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }, svg); });
      const vline = el('line', { y1: T, y2: H - B, stroke: '#10243A', 'stroke-width': 1, opacity: 0 }, svg);
      const dots = series.map((s) => el('circle', { r: 4, fill: s.color, opacity: 0 }, svg));
      const show = (clientX) => {
        const r = svg.getBoundingClientRect(); const x = ((clientX - r.left) / r.width) * W;
        const t = t0 + ((x - L) / (W - L - R)) * (t1 - t0);
        let best = 0, bd = Infinity; xs.forEach((d, i) => { const dd = Math.abs(Date.parse(d) - t); if (dd < bd) { bd = dd; best = i; } });
        const d = xs[best]; vline.setAttribute('x1', X(d)); vline.setAttribute('x2', X(d)); vline.setAttribute('opacity', 0.5);
        const parts = series.map((s, i) => { const p = s.pts.find((q) => q[0] === d); if (p) { dots[i].setAttribute('cx', X(d)); dots[i].setAttribute('cy', Y(p[1])); dots[i].setAttribute('opacity', 1); } else dots[i].setAttribute('opacity', 0); return `<span style="color:${s.color}">●</span> ${s.name} ${p ? (opts.fmt || pctTxt)(p[1]) : '—'}`; });
        tip.innerHTML = `<strong>${d}</strong>　${parts.join('　')}`;
      };
      svg.addEventListener('pointermove', (e) => show(e.clientX));
      svg.addEventListener('pointerdown', (e) => show(e.clientX));
      show(svg.getBoundingClientRect().right - 1);
    }

    const redraws = [];
    let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => redraws.forEach((f) => f()), 200); });
    // ---------- 殖利率曲線（x 為實際年期，等比例） ----------
    const curve = document.querySelector('[data-ychart="curve"]');
    if (curve) {
      const box = curve.querySelector('.ysvg'), tip = curve.querySelector('.ytip'), input = curve.querySelector('[data-cmp]');
      const draw = () => {
        box.innerHTML = '';
        const dates = [last]; if (input.value) dates.push(input.value);
        const curves = dates.map((d) => rowAt(d)).filter(Boolean).map((r, i) => ({ date: r[0], color: COLORS[i], pts: D.tenors.map((t, k) => [D.years[k], r[k + 1], t]).filter((p) => p[1] != null) }));
        const W = Math.max(320, Math.round(box.clientWidth || 720)), H = Math.round(Math.min(360, Math.max(230, W * 0.42))), L = 42, R = 14, T = 14, B = 34;
        const vals = curves.flatMap((c) => c.pts.map((p) => p[1])); let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.1 || 0.2; lo -= pad; hi += pad;
        const X = (y) => L + (y / 30) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
        const svg = el('svg', { viewBox: `0 0 ${W} ${H}` }, box);
        for (let i = 0; i <= 4; i++) { const v = lo + ((hi - lo) * i) / 4; el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#DCE2EA' }, svg); el('text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#5A6675' }, svg).textContent = v.toFixed(2); }
        (W < 500 ? [2, 5, 10, 20, 30] : [1, 2, 5, 7, 10, 20, 30]).forEach((y) => el('text', { x: X(y), y: H - 12, 'text-anchor': 'middle', 'font-size': 11, fill: '#5A6675' }, svg).textContent = `${y}年`);
        curves.forEach((c) => { el('polyline', { points: c.pts.map((p) => `${X(p[0])},${Y(p[1])}`).join(' '), fill: 'none', stroke: c.color, 'stroke-width': 2.4 }, svg); c.pts.forEach((p) => el('circle', { cx: X(p[0]), cy: Y(p[1]), r: 3.5, fill: c.color }, svg)); });
        const legend = curves.map((c) => `<span style="color:${c.color}">●</span> ${c.date}`).join('　');
        const show = (clientX) => {
          const r = svg.getBoundingClientRect(); const yr = (((clientX - r.left) / r.width) * W - L) / (W - L - R) * 30;
          let k = 0, bd = Infinity; D.years.forEach((y, i) => { if (Math.abs(y - yr) < bd) { bd = Math.abs(y - yr); k = i; } });
          tip.innerHTML = `${legend}<br><strong>${ZH[D.tenors[k]]}期</strong>　` + curves.map((c) => { const p = c.pts.find((q) => q[2] === D.tenors[k]); return `<span style="color:${c.color}">●</span> ${p ? pctTxt(p[1]) : '—'}`; }).join('　');
        };
        svg.addEventListener('pointermove', (e) => show(e.clientX)); svg.addEventListener('pointerdown', (e) => show(e.clientX));
        tip.innerHTML = legend;
      };
      curve.querySelectorAll('[data-cmp-preset]').forEach((b) => b.addEventListener('click', () => { input.value = daysBefore(last, +b.dataset.cmpPreset); draw(); }));
      curve.querySelector('[data-cmp-clear]').addEventListener('click', () => { input.value = ''; draw(); });
      input.addEventListener('change', draw);
      input.value = daysBefore(last, 365);
      draw(); redraws.push(draw);
    }

    // ---------- 歷史走勢 / 利差 ----------
    function wire(sec, build, def, opts) {
      if (!sec) return;
      const box = sec.querySelector('.ysvg'), tip = sec.querySelector('.ytip');
      let range = def;
      const draw = () => lineChart(box, tip, build(daysBefore(last, RANGE_DAYS[range])), opts);
      sec.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { range = b.dataset.range; sec.querySelectorAll('[data-range]').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); draw(); }));
      sec.querySelectorAll('input[type=checkbox]').forEach((c) => c.addEventListener('change', draw));
      draw(); redraws.push(draw);
    }
    const hist = document.querySelector('[data-ychart="history"]');
    wire(hist, (from) => [...hist.querySelectorAll('[data-tenor]:checked')].map((c, i) => {
      const k = idx[c.dataset.tenor];
      return { name: ZH[c.dataset.tenor], color: COLORS[D.tenors.indexOf(c.dataset.tenor) % COLORS.length], pts: D.rows.filter((r) => r[0] >= from && r[k] != null).map((r) => [r[0], r[k]]) };
    }).filter((s) => s.pts.length), '1Y', {});
    const sp = document.querySelector('[data-ychart="spread"]');
    wire(sp, (from) => [...sp.querySelectorAll('[data-spread]:checked')].map((c, i) => {
      const [a, b] = c.dataset.spread.split('-'); const ka = idx[a], kb = idx[b];
      return { name: `${a}−${b}`, color: COLORS[i * 3 % COLORS.length], pts: D.rows.filter((r) => r[0] >= from && r[ka] != null && r[kb] != null).map((r) => [r[0], +(r[ka] - r[kb]).toFixed(2)]) };
    }).filter((s) => s.pts.length), '5Y', { zero: true, fmt: (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)} 百分點` });
  }).catch(() => {});
})();
