// 研究頁圖表：建置時由結構化資料產生 SVG（不使用裝飾性圖片）。每個資料點附 <title> 提供滑鼠提示。
import { CAT_COLORS, NATURE_COLORS, fmtMoney, costTotals } from './pi-calc.mjs';
const INK = '#233444', MUTED = '#5B6B7C', GRID = '#E3E7EC', POS = '#0E9F6E', NEG = '#C4302B', NAVY = '#122B40', GOLD = '#D4A04B';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 12}" fill="${o.fill || INK}" text-anchor="${o.anchor || 'start'}"${o.weight ? ` font-weight="${o.weight}"` : ''}>${esc(s)}</text>`;
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function flow(e) {
  const W = 680, H = 132, bw = 120, gap = (W - bw * 5) / 4;
  const cells = [
    ['投入', e.scenario ? fmtMoney(e.scenario.capital) : (e.minCapital?.note ? '資金或時間' : '—')],
    ['資產／事業', short(e.name, 9)],
    ['收入來源', short(e.income.replace(/。$/, ''), 9)],
    ['扣除', '成本・稅費・空租'],
    ['淨現金流', e.scenario ? '見下方拆解' : '資料不足'],
  ];
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(e.name)}商業模式運作圖" class="pi-svg">`;
  cells.forEach(([h, v], i) => {
    const x = i * (bw + gap);
    const fill = i === 4 ? NAVY : '#F2F5F8';
    s += `<g><title>${esc(h)}：${esc(v)}</title><rect x="${x}" y="22" width="${bw}" height="78" rx="6" fill="${fill}" stroke="${i === 4 ? NAVY : '#D5DCE3'}"/>`;
    s += T(x + bw / 2, 48, h, { anchor: 'middle', size: 12, fill: i === 4 ? GOLD : MUTED, weight: 700 });
    s += T(x + bw / 2, 74, v, { anchor: 'middle', size: 13, fill: i === 4 ? '#fff' : INK, weight: 700 }) + '</g>';
    if (i < 4) { const ax = x + bw + 4, bx = x + bw + gap - 4; s += `<path d="M${ax} 61H${bx}" stroke="${MUTED}" stroke-width="2" marker-end="url(#pa)"/>`; }
  });
  s += `<defs><marker id="pa" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" fill="${MUTED}"/></marker></defs>`;
  return s + T(0, 124, `收入來源：${e.income}`, { size: 11, fill: MUTED }) + '</svg>';
}

export function capitalBar(sc) {
  const W = 680, H = 40 + sc.capitalItems.length * 22, total = sc.capital;
  const cols = ['#2878B5', '#7FB0D8', '#B9D3EA', '#DCE9F5'];
  let x = 0, s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="資金投入組成" class="pi-svg">`;
  sc.capitalItems.forEach(([k, v], i) => {
    const w = (v / total) * W; const gapW = i < sc.capitalItems.length - 1 ? 2 : 0;
    s += `<rect x="${x}" y="4" width="${Math.max(1, w - gapW)}" height="22" rx="${i === 0 ? 4 : 0}" fill="${cols[i % 4]}"><title>${esc(k)}：${fmtMoney(v)}（${((v / total) * 100).toFixed(1)}%）</title></rect>`;
    x += w;
  });
  sc.capitalItems.forEach(([k, v], i) => {
    const y = 48 + i * 22;
    s += `<rect x="0" y="${y - 10}" width="10" height="10" rx="2" fill="${cols[i % 4]}"/>` + T(16, y, `${k}`, { size: 12 }) + T(W, y, `${fmtMoney(v)}（${((v / total) * 100).toFixed(1)}%）`, { anchor: 'end', size: 12, weight: 700 });
  });
  return s + '</svg>';
}

export function waterfall(sc, mt) {
  const rows = [['毛收入', sc.gross, 'g']].concat((sc.costs || []).filter((c) => c.v).map((c) => [c.k, -c.v, 'c']));
  if (mt.tax != null && mt.tax !== 0) rows.push([mt.tax > 0 ? '所得稅（估）' : '股利可抵減退稅（估）', -mt.tax, 't']);
  if (mt.nhi) rows.push(['補充保費（估）', -mt.nhi, 't']);
  const final = mt.netAfter ?? mt.netPre;
  rows.push([mt.netAfter != null ? '稅後淨現金流' : '稅前淨現金流', final, 'n']);
  const W = 680, rowH = 30, H = rows.length * rowH + 16, L = 200, R = W - 90;
  const vals = []; let run = 0;
  rows.forEach(([, v, t]) => { if (t === 'g') { vals.push([0, v]); run = v; } else if (t === 'n') vals.push([0, v]); else { vals.push([run, run + v]); run += v; } });
  const lo = Math.min(0, ...vals.flat()), hi = Math.max(...vals.flat());
  const sx = (v) => L + ((v - lo) / (hi - lo || 1)) * (R - L);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="收益與成本拆解（瀑布圖）" class="pi-svg">`;
  s += `<line x1="${sx(0)}" y1="0" x2="${sx(0)}" y2="${H - 8}" stroke="${GRID}"/>`;
  rows.forEach(([k, v, t], i) => {
    const [a, b] = vals[i]; const y = 8 + i * rowH; const x0 = sx(Math.min(a, b)), w = Math.max(2, Math.abs(sx(b) - sx(a)));
    const fill = t === 'g' ? '#2878B5' : t === 'n' ? (v >= 0 ? POS : NEG) : t === 't' ? '#9AA7B4' : '#E39A7B';
    s += T(L - 8, y + 17, short(k, 15), { anchor: 'end', size: 12, weight: t === 'n' || t === 'g' ? 700 : 400 });
    s += `<rect x="${x0}" y="${y + 4}" width="${w}" height="18" rx="3" fill="${fill}"><title>${esc(k)}：${fmtMoney(v)}</title></rect>`;
    s += T(R + 6, y + 17, fmtMoney(v), { size: 12, weight: t === 'n' ? 700 : 400 });
  });
  return s + '</svg>';
}

export function riskMatrix(all, metricsById, curId) {
  const W = 680, H = 380, L = 56, B = 330, R = W - 16, Tp = 16;
  const sx = (v) => L + ((v - 0.5) / 5) * (R - L), sy = (v) => B - ((v - 0.5) / 5) * (B - Tp);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="風險矩陣：本金風險與被動程度" class="pi-svg">`;
  for (let i = 1; i <= 5; i++) {
    s += `<line x1="${sx(i)}" y1="${Tp}" x2="${sx(i)}" y2="${B}" stroke="${GRID}"/><line x1="${L}" y1="${sy(i)}" x2="${R}" y2="${sy(i)}" stroke="${GRID}"/>`;
    s += T(sx(i), B + 18, String(i), { anchor: 'middle', size: 11, fill: MUTED }) + T(L - 10, sy(i) + 4, String(i), { anchor: 'end', size: 11, fill: MUTED });
  }
  s += T((L + R) / 2, H - 8, '本金風險（1 低 → 5 高）', { anchor: 'middle', size: 12, fill: MUTED });
  s += `<text x="14" y="${(Tp + B) / 2}" font-size="12" fill="${MUTED}" text-anchor="middle" transform="rotate(-90 14 ${(Tp + B) / 2})">被動程度（1 主動 → 5 被動）</text>`;
  const seen = {};
  all.forEach((e) => {
    const key = e.principalRisk + '-' + e.passivity; const n = (seen[key] = (seen[key] || 0) + 1) - 1;
    const ang = n * 2.4, rad = n ? 9 + n * 1.6 : 0;
    const cx = sx(e.principalRisk) + Math.cos(ang) * rad, cy = sy(e.passivity) + Math.sin(ang) * rad;
    const cur = e.id === curId; const mt = metricsById[e.id];
    s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${cur ? 9 : 5}" fill="${NATURE_COLORS[e.nature] || CAT_COLORS[e.cat]}" stroke="#fff" stroke-width="2" opacity="${cur ? 1 : 0.75}"><title>${esc(e.name)}｜本金風險 ${e.principalRisk}、被動程度 ${e.passivity}${mt?.cqi != null ? `、CQI ${mt.cqi.toFixed(0)}` : ''}</title></circle>`;
    if (cur) s += `<text x="${cx + 13}" y="${cy - 10}" font-size="12" font-weight="700" fill="${INK}" stroke="#fff" stroke-width="4" paint-order="stroke">${esc(e.name)}</text>`;
  });
  return s + '</svg>';
}

export function rciBars(e) {
  const W = 680, H = 84, L = 150, R = W - 60;
  const rows = [['資本複製（錢能否複製）', e.rciCapital], ['商業系統複製（流程能否複製）', e.rciSystem]];
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="可複製性分析" class="pi-svg">`;
  rows.forEach(([k, v], i) => {
    const y = 10 + i * 36;
    s += T(L - 8, y + 15, k, { anchor: 'end', size: 12 });
    s += `<rect x="${L}" y="${y + 2}" width="${R - L}" height="18" rx="4" fill="#EEF2F6"/><rect x="${L}" y="${y + 2}" width="${((R - L) * v) / 5}" height="18" rx="4" fill="#2878B5"><title>${esc(k)}：${v} / 5</title></rect>`;
    s += T(R + 8, y + 16, `${v} / 5`, { size: 12, weight: 700 });
  });
  return s + '</svg>';
}

export function breakeven(sc, mt) {
  const { fixed, variable } = costTotals(sc);
  const vr = sc.gross > 0 ? variable / sc.gross : 0;
  const W = 680, H = 300, L = 70, B = 260, R = W - 20, Tp = 16;
  const maxX = Math.max(sc.gross * 1.6, (mt.breakevenGross || 0) * 1.3, 1);
  const maxY = Math.max(maxX, fixed + vr * maxX);
  const sx = (v) => L + (v / maxX) * (R - L), sy = (v) => B - (v / maxY) * (B - Tp);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="損益平衡分析" class="pi-svg">`;
  for (let i = 0; i <= 4; i++) { const v = (maxY * i) / 4; s += `<line x1="${L}" y1="${sy(v)}" x2="${R}" y2="${sy(v)}" stroke="${GRID}"/>` + T(L - 6, sy(v) + 4, fmtMoney(v), { anchor: 'end', size: 10, fill: MUTED }); }
  s += `<path d="M${sx(0)} ${sy(0)}L${sx(maxX)} ${sy(maxX)}" stroke="#2878B5" stroke-width="2" fill="none"/>`;
  s += `<path d="M${sx(0)} ${sy(fixed)}L${sx(maxX)} ${sy(fixed + vr * maxX)}" stroke="${NEG}" stroke-width="2" fill="none"/>`;
  s += T(sx(maxX) - 4, sy(maxX) + 16, '收入', { anchor: 'end', size: 12, fill: INK, weight: 700 });
  s += T(sx(maxX) - 4, sy(fixed + vr * maxX) - 8, '總成本', { anchor: 'end', size: 12, fill: INK, weight: 700 });
  if (mt.breakevenGross != null && mt.breakevenGross <= maxX) {
    const bx = sx(mt.breakevenGross), by = sy(mt.breakevenGross);
    s += `<circle cx="${bx}" cy="${by}" r="6" fill="${GOLD}" stroke="#fff" stroke-width="2"><title>損益平衡年收入：${fmtMoney(mt.breakevenGross)}</title></circle>` + T(bx + 8, by - 8, `平衡點 ${fmtMoney(mt.breakevenGross)}`, { size: 12, weight: 700 });
  }
  const cx = sx(sc.gross);
  s += `<line x1="${cx}" y1="${Tp}" x2="${cx}" y2="${B}" stroke="${MUTED}" stroke-dasharray="4 4"/>` + T(cx + 4, Tp + 12, `目前情境 ${fmtMoney(sc.gross)}`, { size: 11, fill: MUTED });
  s += T((L + R) / 2, H - 8, '年收入（毛收入）', { anchor: 'middle', size: 12, fill: MUTED });
  return s + '</svg>';
}

export function stressBars(mt, label) {
  const W = 680, H = 110, L = 150, R = W - 100;
  const rows = [['基本情境（稅前）', mt.netPre], ['壓力情境（稅前）', mt.stressedNet]];
  const lo = Math.min(0, ...rows.map((r) => r[1])), hi = Math.max(1, ...rows.map((r) => r[1]));
  const sx = (v) => L + ((v - lo) / (hi - lo)) * (R - L);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="壓力測試" class="pi-svg"><line x1="${sx(0)}" y1="0" x2="${sx(0)}" y2="80" stroke="${GRID}"/>`;
  rows.forEach(([k, v], i) => {
    const y = 8 + i * 36;
    s += T(L - 8, y + 16, k, { anchor: 'end', size: 12 });
    s += `<rect x="${Math.min(sx(0), sx(v))}" y="${y + 3}" width="${Math.max(2, Math.abs(sx(v) - sx(0)))}" height="20" rx="3" fill="${v >= 0 ? (i ? '#7CCBA8' : POS) : NEG}"><title>${esc(k)}：${fmtMoney(v)}</title></rect>`;
    s += T(R + 8, y + 18, fmtMoney(v), { size: 12, weight: 700 });
  });
  return s + T(0, 100, `壓力假設：${label}`, { size: 11, fill: MUTED }) + '</svg>';
}
