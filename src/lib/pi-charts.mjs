// 被動收入研究所 V5 圖表：建置時用真實結構化資料產生 SVG（無外部依賴）。
// 每個圖形元素帶 data-tip（滑鼠移入或點擊顯示數值）與 <title>（螢幕閱讀器）。
// 多系列配色經 dataviz 驗證器檢查（色盲辨識、對比 ≥ 3:1）：SERIES；單一系列用品牌深藍。
import { fmtMoney, fmtPct } from './pi-calc.mjs';

export const SERIES = ['#2370cd', '#e0692e', '#0b9e7c', '#b8860b'];
export const NATURE_COLOR = { inv: '#2370cd', rent: '#0b9e7c', op: '#e0692e', fin: '#6B7785', sale: '#6B7785', prin: '#6B7785', inst: '#6B7785' };
const NAVY = '#102C40', INK = '#172B3A', SUB = '#5D6C75', GRID = '#E3E6E5', POS = '#26745E', NEG = '#B54848';
const FONT = `font-family="Inter,'Noto Sans TC',sans-serif"`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (w, h, label, body) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" ${FONT}><title>${esc(label)}</title>${body}</svg>`;
const t = (x, y, s, o = '') => `<text x="${x}" y="${y}" font-size="13" fill="${SUB}" ${o}>${esc(s)}</text>`;
const niceMax = (v) => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
// 刻度一定涵蓋最大值（最後一格 ≥ max），避免長條超出座標軸
const ticks = (min, max, n = 4) => { const span = niceMax((max - min) / n) || 1; const a = Math.floor(min / span) * span; const out = []; for (let v = a, i = 0; i < 50; v += span, i++) { out.push(+v.toFixed(10)); if (v >= max - span * 0.001) break; } return out; };

/** 環形圖：segments [{label, value, color}]，value 為正數；center 為中心文字 */
export function donut(segments, { center = '', sub = '', label = '環形圖' } = {}) {
  const W = 260, H = 260, cx = 130, cy = 130, R = 112, r = 70;
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0) || 1;
  let a0 = -Math.PI / 2, body = '';
  for (const s of segments) {
    if (s.value <= 0) continue;
    const a1 = a0 + (s.value / total) * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (ang, rad) => `${(cx + rad * Math.cos(ang)).toFixed(2)},${(cy + rad * Math.sin(ang)).toFixed(2)}`;
    const tip = `${s.label}：${fmtMoney(s.value)}（${((s.value / total) * 100).toFixed(1)}%）`;
    body += `<path d="M${p(a0, R)} A${R},${R} 0 ${large} 1 ${p(a1 - 0.012, R)} L${p(a1 - 0.012, r)} A${r},${r} 0 ${large} 0 ${p(a0, r)} Z" fill="${s.color}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></path>`;
    a0 = a1;
  }
  body += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="22" font-weight="700" fill="${NAVY}">${esc(center)}</text><text x="${cx}" y="${cy + 20}" text-anchor="middle" font-size="12.5" fill="${SUB}">${esc(sub)}</text>`;
  return svg(W, H, label, body);
}

/** 水平堆疊長條：rows [{label, parts:[{label, value, color}]}]，各列共用同一比例尺 */
export function stacked(rows, { label = '堆疊長條圖', fmt = fmtMoney } = {}) {
  const W = 640, LW = 120, BH = 30, GAP = 26, H = rows.length * (BH + GAP) + 26;
  const max = niceMax(Math.max(...rows.map((r) => r.parts.reduce((s, p) => s + Math.max(0, p.value), 0)), 1));
  const sx = (v) => ((W - LW - 20) * v) / max;
  let body = '';
  for (const tk of ticks(0, max)) { const x = LW + sx(tk); body += `<line x1="${x}" x2="${x}" y1="6" y2="${H - 22}" stroke="${GRID}"/>` + t(x, H - 6, fmt(tk), 'text-anchor="middle" font-size="11.5"'); }
  rows.forEach((r, i) => {
    const y = 10 + i * (BH + GAP); let x = LW;
    body += t(0, y + BH / 2 + 5, r.label, `font-size="13.5" fill="${INK}"`);
    for (const p of r.parts) {
      if (p.value <= 0) continue;
      const w = sx(p.value), tip = `${r.label}・${p.label}：${fmt(p.value)}`;
      body += `<rect x="${x.toFixed(1)}" y="${y}" width="${Math.max(1, w - 2).toFixed(1)}" height="${BH}" rx="3" fill="${p.color}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></rect>`;
      if (w > 64) body += `<text x="${(x + w / 2).toFixed(1)}" y="${y + BH / 2 + 5}" text-anchor="middle" font-size="12" fill="#fff">${esc(p.label)}</text>`;
      x += w;
    }
  });
  return svg(W, H, label, body);
}

/** 折線圖：series [{name, color, points:[[x,y]], dash}]；marks [{x, label}] 垂直參考線；yZero 顯示 0 軸 */
export function lines(series, { label = '折線圖', xFmt = (x) => x, yFmt = fmtMoney, marks = [], hRefs = [] } = {}) {
  const W = 640, H = 300, L = 72, R = 16, T = 14, B = 38;
  const xs = series.flatMap((s) => s.points.map((p) => p[0])), ys = series.flatMap((s) => s.points.map((p) => p[1])).concat(hRefs.map((h) => h.y), [0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const yt = ticks(Math.min(...ys), Math.max(...ys)); const y0 = yt[0], y1 = yt[yt.length - 1] || 1;
  const sx = (x) => L + ((W - L - R) * (x - x0)) / (x1 - x0 || 1), sy = (y) => T + ((H - T - B) * (y1 - y)) / (y1 - y0 || 1);
  let body = '';
  for (const v of yt) body += `<line x1="${L}" x2="${W - R}" y1="${sy(v)}" y2="${sy(v)}" stroke="${v === 0 ? '#9AA6AD' : GRID}"/>` + t(L - 8, sy(v) + 4, yFmt(v), 'text-anchor="end" font-size="11.5"');
  const xt = [...new Set(series[0].points.map((p) => p[0]))]; const step = Math.ceil(xt.length / 8);
  xt.forEach((x, i) => { if (i % step === 0 || i === xt.length - 1) body += t(sx(x), H - 14, xFmt(x), 'text-anchor="middle" font-size="11.5"'); });
  for (const h of hRefs) body += `<line x1="${L}" x2="${W - R}" y1="${sy(h.y)}" y2="${sy(h.y)}" stroke="${h.color || SUB}" stroke-dasharray="4 4"/>` + t(W - R, sy(h.y) - 6, h.label, 'text-anchor="end" font-size="11.5"');
  for (const m of marks) body += `<line x1="${sx(m.x)}" x2="${sx(m.x)}" y1="${T}" y2="${H - B}" stroke="${SUB}" stroke-dasharray="3 4"/>` + t(Math.min(W - R - 4, sx(m.x) + 4), T + 12, m.label, 'font-size="11.5"');
  for (const s of series) {
    body += `<polyline points="${s.points.map((p) => `${sx(p[0]).toFixed(1)},${sy(p[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.5" ${s.dash ? 'stroke-dasharray="6 5"' : ''} stroke-linejoin="round"/>`;
    for (const p of s.points) { const tip = `${s.name}｜${xFmt(p[0])}：${yFmt(p[1])}`; body += `<circle cx="${sx(p[0]).toFixed(1)}" cy="${sy(p[1]).toFixed(1)}" r="9" fill="transparent" data-tip="${esc(tip)}"><title>${esc(tip)}</title></circle><circle cx="${sx(p[0]).toFixed(1)}" cy="${sy(p[1]).toFixed(1)}" r="3" fill="${s.color}" pointer-events="none"/>`; }
  }
  return svg(W, H, label, body);
}

/** 雷達圖：axes [標籤]、series [{name, color, values:[0~100 或 null]}] */
export function radar(axes, series, { label = '雷達圖' } = {}) {
  const W = 420, H = 360, cx = 210, cy = 182, R = 128, n = axes.length;
  const pt = (i, v) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [cx + R * (v / 100) * Math.cos(a), cy + R * (v / 100) * Math.sin(a)]; };
  let body = '';
  for (const lv of [25, 50, 75, 100]) body += `<polygon points="${axes.map((_, i) => pt(i, lv).map((z) => z.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${GRID}"/>`;
  axes.forEach((a, i) => { const [x, y] = pt(i, 100), [lx, ly] = pt(i, 118); body += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${GRID}"/>` + t(lx.toFixed(1), (ly + 4).toFixed(1), a, `text-anchor="${Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end'}" font-size="12.5" fill="${INK}"`); });
  series.forEach((s) => {
    const ps = s.values.map((v, i) => pt(i, v ?? 0));
    body += `<polygon points="${ps.map((p) => p.map((z) => z.toFixed(1)).join(',')).join(' ')}" fill="${s.color}" fill-opacity="${series.length > 1 ? 0.08 : 0.16}" stroke="${s.color}" stroke-width="2.2"/>`;
    ps.forEach((p, i) => { const tip = `${s.name}・${axes[i]}：${s.values[i] == null ? '待查證' : Math.round(s.values[i])}`; body += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="8" fill="transparent" data-tip="${esc(tip)}"><title>${esc(tip)}</title></circle><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="${s.color}" pointer-events="none"/>`; });
  });
  return svg(W, H, label, body);
}

/** 熱力圖：rows/cols 標籤、values[r][c]；以 0 為中點的發散色（暗紅－灰－深綠），格內直接標數值 */
export function heatmap(rows, cols, values, { label = '熱力圖', fmt = fmtMoney, rowTitle = '', colTitle = '', colorOf } = {}) {
  const CW = 92, CH = 40, L = 118, T = 40, W = L + cols.length * CW + 6, H = T + rows.length * CH + 8;
  const flat = values.flat().filter((v) => v != null), mx = Math.max(...flat.map(Math.abs), 1);
  const mix = (a, b, k) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join(''); };
  const col = colorOf || ((v) => (v >= 0 ? mix('#F1F2EF', POS, Math.min(1, v / mx)) : mix('#F1F2EF', NEG, Math.min(1, -v / mx))));
  let body = t(L, 14, colTitle, `font-size="12.5" fill="${INK}" font-weight="600"`) + t(0, 14, rowTitle, `font-size="12.5" fill="${INK}" font-weight="600"`);
  cols.forEach((c, j) => { body += t(L + j * CW + CW / 2, T - 8, c, 'text-anchor="middle" font-size="12"'); });
  rows.forEach((r, i) => {
    body += t(0, T + i * CH + CH / 2 + 5, r, `font-size="12.5" fill="${INK}"`);
    cols.forEach((c, j) => {
      const v = values[i][j], fill = v == null ? '#fff' : col(v), dark = v != null && Math.abs(v) / mx > 0.55 && !colorOf;
      const tip = `${rowTitle} ${r}・${colTitle} ${c}：${v == null ? '—' : fmt(v)}`;
      body += `<rect x="${L + j * CW + 1}" y="${T + i * CH + 1}" width="${CW - 2}" height="${CH - 2}" rx="4" fill="${fill}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></rect><text x="${L + j * CW + CW / 2}" y="${T + i * CH + CH / 2 + 5}" text-anchor="middle" font-size="12.5" font-weight="600" fill="${dark ? '#fff' : INK}" pointer-events="none">${esc(v == null ? '—' : fmt(v))}</text>`;
    });
  });
  return svg(W, H, label, body);
}

/** 水平長條：items [{label, value, color, note}]；refs [{value, label}] 參考線；支援負值 */
export function hbars(items, { label = '水平長條圖', fmt = (v) => fmtPct(v), refs = [], compact = false } = {}) {
  const LW = compact ? 118 : 168, W = compact ? 320 : 680, CH = compact ? 7 : 11, // compact：手機寬度用，字不會被縮小
    BH = 20, GAP = 12, H = items.length * (BH + GAP) + 34;
  const vals = items.map((i) => i.value).concat(refs.map((r) => r.value), [0]);
  const tk = ticks(Math.min(...vals), Math.max(...vals)); const lo = tk[0], hi = tk[tk.length - 1] || 1;
  const sx = (v) => LW + ((W - LW - 70) * (v - lo)) / (hi - lo || 1);
  let body = items.some((i) => i.eaten > 0) ? '<defs><pattern id="eaten" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#F3D2A2"/><rect width="4" height="8" fill="#C77700"/></pattern></defs>' : '';
  for (const [ti, v] of tk.entries()) body += `<line x1="${sx(v)}" x2="${sx(v)}" y1="4" y2="${H - 24}" stroke="${v === 0 ? '#9AA6AD' : GRID}"/>` + (compact && ti % 2 ? '' : t(sx(v), H - 8, fmt(v), 'text-anchor="middle" font-size="11.5"'));
  for (const r of refs) body += `<line x1="${sx(r.value)}" x2="${sx(r.value)}" y1="4" y2="${H - 24}" stroke="${SUB}" stroke-dasharray="4 4"/>`;
  items.forEach((it, i) => {
    const y = 8 + i * (BH + GAP), x0 = sx(Math.min(0, it.value)), w = Math.abs(sx(it.value) - sx(0));
    const tip = `${it.label}：${fmt(it.value)}${it.note ? '（' + it.note + '）' : ''}`;
    body += t(LW - 10, y + BH / 2 + 5, it.label.length > CH ? it.label.slice(0, CH) + '…' : it.label, `text-anchor="end" font-size="${compact ? 12.5 : 13}" fill="${INK}"`);
    body += `<rect x="${x0.toFixed(1)}" y="${y}" width="${Math.max(2, w).toFixed(1)}" height="${BH}" rx="3" fill="${it.color || (it.value < 0 ? NEG : NAVY)}" data-tip="${esc(tip)}"><title>${esc(tip)}</title></rect>`;
    if (it.eaten > 0 && it.value > 0) { const ew = Math.min(w, w * it.eaten / it.value); body += `<rect x="${(x0 + w - ew).toFixed(1)}" y="${y}" width="${ew.toFixed(1)}" height="${BH}" fill="url(#eaten)" pointer-events="none"/>`; } // 被近一年跌價吃掉的部分
    body += t((it.value >= 0 ? sx(it.value) + 6 : sx(0) + 6).toFixed(1), y + BH / 2 + 5, fmt(it.value), `font-size="12.5" fill="${INK}" font-weight="600"`);
  });
  refs.forEach((r, i) => { body += t(sx(r.value) + 4, 16 + i * 14, r.label, 'font-size="11.5"'); });
  return svg(W, H, label, body);
}

/** 流程圖：steps [{label, sub, tone}] 由左至右，tone: in（進）／out（出）／debt（借款）／neutral */
export function flowSteps(steps, { label = '流程圖' } = {}) {
  const n = steps.length, BW = 150, GAP = 30, W = n * BW + (n - 1) * GAP + 8, H = 118;
  const TONE = { in: ['#E5F1EC', POS], out: ['#F7E6E6', NEG], debt: ['#F6EEDF', '#7E5A1F'], neutral: ['#E8EEF2', NAVY] };
  let body = `<defs><marker id="pa" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="${SUB}"/></marker></defs>`;
  steps.forEach((s, i) => {
    const x = 4 + i * (BW + GAP), [bg, fg] = TONE[s.tone || 'neutral'];
    body += `<rect x="${x}" y="20" width="${BW}" height="78" rx="8" fill="${bg}" stroke="${fg}" stroke-opacity=".5"/><text x="${x + BW / 2}" y="52" text-anchor="middle" font-size="14.5" font-weight="700" fill="${fg}">${esc(s.label)}</text><text x="${x + BW / 2}" y="74" text-anchor="middle" font-size="12" fill="${SUB}">${esc(s.sub || '')}</text>`;
    if (i < n - 1) body += `<line x1="${x + BW + 3}" y1="59" x2="${x + BW + GAP - 4}" y2="59" stroke="${SUB}" stroke-width="1.6" marker-end="url(#pa)"/>`;
  });
  return svg(W, H, label, body);
}

/** 資產活化關聯圖：中心＝資產，第二層＝收入本質（收益／營運／融資／提領／出售），第三層＝具體方式；可連到研究頁 */
const KIND_STYLE = { inv: ['#E3ECF8', '#2370cd'], rent: ['#E1F2EC', '#0b7a60'], op: ['#FBE9DF', '#B5521E'], fin: ['#EEF0F2', '#4E5A62'], wd: ['#F6EEDF', '#7E5A1F'], sell: ['#F1EDE6', '#6B5B45'] };
export function relGraph(asset, kinds, { base = '/passive-income/' } = {}) {
  const groups = Object.keys(kinds).map((k) => ({ k, label: kinds[k], items: asset.options.filter((o) => o.kind === k) })).filter((g) => g.items.length);
  const total = groups.reduce((s, g) => s + g.items.length, 0);
  const W = 760, H = Math.max(420, 150 + total * 26), cx = 120, cy = H / 2;
  let body = '', y = 30;
  const gx = 330, lx = 470;
  groups.forEach((g) => {
    const [bg, fg] = KIND_STYLE[g.k] || KIND_STYLE.fin;
    const h = g.items.length * 26, gy = y + h / 2 - 4;
    body += `<path d="M${cx + 70},${cy} C${cx + 150},${cy} ${gx - 90},${gy} ${gx - 70},${gy}" fill="none" stroke="${fg}" stroke-opacity=".45" stroke-width="2"/>`;
    body += `<rect x="${gx - 70}" y="${gy - 17}" width="140" height="34" rx="17" fill="${bg}" stroke="${fg}" stroke-opacity=".6"/><text x="${gx}" y="${gy + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="${fg}">${esc(g.label.replace(/（.*）/, ''))}</text>`;
    g.items.forEach((o, i) => {
      const oy = y + i * 26 + 8;
      body += `<path d="M${gx + 70},${gy} C${gx + 100},${gy} ${lx - 30},${oy} ${lx - 6},${oy}" fill="none" stroke="${fg}" stroke-opacity=".3"/>`;
      const href = o.ref?.startsWith('e:') ? `${base}${o.ref.slice(2)}/` : o.ref?.startsWith('a:') ? `${base}activation/#${o.ref.slice(2)}` : o.candEntry ? `${base}${o.candEntry}/` : o.candCat ? `${base}category/${o.candCat}/` : null;
      const txt = `<circle cx="${lx}" cy="${oy}" r="4" fill="${fg}"/><text x="${lx + 10}" y="${oy + 4.5}" font-size="13" fill="${href ? fg : '#5B6770'}"${href ? ' text-decoration="underline"' : ''}>${esc(o.name)}${href ? '' : '（待研究）'}</text>`;
      body += href ? `<a href="${href}">${txt}</a>` : txt;
    });
    y += h + 18;
  });
  body = `<circle cx="${cx}" cy="${cy}" r="70" fill="#102C40"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="18" font-weight="700" fill="#fff">${esc(asset.name)}</text>` + body;
  return svg(W, Math.max(H, y + 10), `${asset.name}的活化方式關聯圖`, body);
}
