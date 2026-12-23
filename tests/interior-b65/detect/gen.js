// 合成平面圖產生器（瀏覽器內執行，固定亂數種子）。輸出 canvas 與人工定義的標註。
import { LAYOUTS } from './layouts.js';
const PING = 3.305785, S = 40; // 標註格：每公尺 40 格（2.5 cm）
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const EN = { livdin: 'LDK', living: 'LIVING', dining: 'DINING', kitchen: 'KITCHEN', bath: 'BATH', master: 'M.BR', bedroom: 'BR', corridor: 'HALL', balcony: 'BALCONY', study: 'STUDY', entry: 'ENTRY', storage: 'STORAGE' };

/** 解析格局並套用鏡射／旋轉 90 度 → 公尺標註 */
export function truthOf(cs) {
  const L = LAYOUTS[cs.lay], st = cs.st;
  let rooms = L.rooms.split(';').map((s) => { const [t, n, r] = s.split(' '); return { type: t, name: n, r: r.split('+').map((q) => q.split(',').map(Number)) }; });
  let ops = L.ops.split(';').filter(Boolean).map((s) => { const [k, d, p, w, h = 0, sd = 1] = s.split(' '), [x, y] = p.split(',').map(Number); return { type: { d: 'door', w: 'window', o: 'open' }[k[0]], slide: k[1] === 's', hor: d === 'h', x, y, w: +w, hinge: +h, side: +sd }; });
  let cuts = (L.cut || []).map((c) => [...c]), arcs = (L.arc || []).map((c) => [...c]);
  const all = rooms.flatMap((r) => r.r), X0 = Math.min(...all.map((r) => r[0])), X1 = Math.max(...all.map((r) => r[0] + r[2])), Y0 = Math.min(...all.map((r) => r[1]));
  const tr = (f) => { rooms.forEach((r) => { r.r = r.r.map(([x, y, w, h]) => { const a = f(x, y), b = f(x + w, y + h); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; }); }); cuts = cuts.map((c) => [...f(c[0], c[1]), ...f(c[2], c[3]), ...f(c[4], c[5])]); arcs = arcs.map((c) => [...f(c[0], c[1]), c[2], ...f(c[3], c[4])]); };
  tr((x, y) => [x - X0, y - Y0]); ops.forEach((o) => { o.x -= X0; o.y -= Y0; });
  if (st.flip) { const W = X1 - X0; tr((x, y) => [W - x, y]); ops.forEach((o) => { if (o.hor) { o.x = W - o.x - o.w; o.hinge ^= 1; } else { o.x = W - o.x; o.side *= -1; } }); }
  if (st.rot90) { tr((x, y) => [y, x]); ops = ops.map((o) => ({ ...o, hor: !o.hor, x: o.y, y: o.x })); }
  const rs = rooms.flatMap((r) => r.r), W = Math.max(...rs.map((r) => r[0] + r[2])), H = Math.max(...rs.map((r) => r[1] + r[3]));
  const base = (x, y) => { // 該點屬於哪一間（牆中心線界定），0＝戶外
    for (const [x1, y1, x2, y2, cx, cy] of cuts) { const s = (px, py) => (x2 - x1) * (py - y1) - (y2 - y1) * (px - x1); if (x >= Math.min(x1, x2) && x <= Math.max(x1, x2) && y >= Math.min(y1, y2) && y <= Math.max(y1, y2) && s(x, y) * s(cx, cy) > 0) return 0; }
    for (const [cx, cy, r, qx, qy] of arcs) if ((x - cx) * (qx - cx) > 0 && (y - cy) * (qy - cy) > 0 && Math.abs(x - cx) < r && Math.abs(y - cy) < r && Math.hypot(x - cx, y - cy) > r) return 0;
    for (let i = 0; i < rooms.length; i++) for (const [a, b, w, h] of rooms[i].r) if (x > a && x < a + w && y > b && y < b + h) return i + 1; return 0;
  };
  // 牆段：矩形邊以 5 cm 為單位檢查兩側
  const segs = [], E = .05, bal = (v) => v && rooms[v - 1].type === 'balcony', xs = new Set(rs.flatMap((r) => [r[0], r[0] + r[2]]).map((v) => +v.toFixed(3))), ys = new Set(rs.flatMap((r) => [r[1], r[1] + r[3]]).map((v) => +v.toFixed(3)));
  const run = (hor, line, len) => { let cur = null; for (let i = 0; i < Math.round(len / E); i++) { const s = (i + .5) * E, a = hor ? base(s, line - .01) : base(line - .01, s), b = hor ? base(s, line + .01) : base(line + .01, s); let k = null; if (a !== b) k = a && b ? (bal(a) || bal(b) ? 'out' : 'in') : bal(a || b) ? 'rail' : 'out'; if (cur && cur.k === k) cur.b = (i + 1) * E; else { if (cur?.k) segs.push(cur); cur = { k, hor, line, a: i * E, b: (i + 1) * E }; } } if (cur?.k) segs.push(cur); };
  for (const y of ys) run(true, y, W); for (const x of xs) run(false, x, H);
  const T = { out: st.out || .2, in: st.in || .12, rail: .1 };
  for (const s of segs) s.t = T[s.k];
  for (const o of ops) { const s = segs.find((s) => s.hor === o.hor && Math.abs(s.line - (o.hor ? o.y : o.x)) < .02 && s.a <= (o.hor ? o.x : o.y) + .3 && s.b >= (o.hor ? o.x : o.y) + o.w - .3); if (!s) throw new Error(`${cs.id} 開口不在牆上 ${JSON.stringify(o)}`); o.t = s.t; o.k = s.k; }
  const pieces = [];
  for (const s of segs) { // 扣掉開口
    let cur = s.a, first = true; const on = ops.filter((o) => o.hor === s.hor && Math.abs(s.line - (o.hor ? o.y : o.x)) < .02).map((o) => [o.hor ? o.x : o.y, (o.hor ? o.x : o.y) + o.w]).filter(([a, b]) => b > s.a && a < s.b).sort((a, b) => a[0] - b[0]);
    for (const [a, b] of on) { if (a > cur + .01) pieces.push({ ...s, a: cur, b: a, ea: first ? 1 : 0, eb: 0 }); cur = b; first = false; } if (s.b > cur + .01) pieces.push({ ...s, a: cur, b: s.b, ea: first ? 1 : 0, eb: 1 });
  }
  const rects = pieces.map((s) => { const h = s.t / 2, a = s.a - (s.ea ? h : 0), b = s.b + (s.eb ? h : 0); return { ...s, x0: s.hor ? a : s.line - h, x1: s.hor ? b : s.line + h, y0: s.hor ? s.line - h : a, y1: s.hor ? s.line + h : b }; });
  const diag = cuts.map((c) => [c[0], c[1], c[2], c[3], T.out]);
  // 標註格點
  const M = .3, gw = Math.ceil((W + 2 * M) * S), gh = Math.ceil((H + 2 * M) * S), lab = new Int16Array(gw * gh); // >0 房間、-1 牆、-2 開口、-3 陽台欄杆、0 戶外
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = (i + .5) / S - M, y = (j + .5) / S - M; let v = base(x, y);
    for (const [x1, y1, x2, y2, t] of diag) { const l = Math.hypot(x2 - x1, y2 - y1), u = ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / l, d = Math.abs((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) / l; if (d < t / 2 && u > -.05 && u < l + .05) v = -1; }
    for (const [cx, cy, r, qx, qy] of arcs) if ((x - cx) * (qx - cx) > -.05 && (y - cy) * (qy - cy) > -.05 && Math.abs(Math.hypot(x - cx, y - cy) - r) < T.out / 2) v = -1;
    lab[j * gw + i] = v; }
  const stamp = (x0, y0, x1, y1, v) => { for (let j = Math.max(0, Math.round((y0 + M) * S)); j < Math.min(gh, Math.round((y1 + M) * S)); j++) for (let i = Math.max(0, Math.round((x0 + M) * S)); i < Math.min(gw, Math.round((x1 + M) * S)); i++) lab[j * gw + i] = v; };
  for (const o of ops) o.hor ? stamp(o.x, o.y - o.t / 2, o.x + o.w, o.y + o.t / 2, -2) : stamp(o.x - o.t / 2, o.y, o.x + o.t / 2, o.y + o.w, -2);
  for (const r of rects) stamp(r.x0, r.y0, r.x1, r.y1, r.k === 'rail' ? -3 : -1);
  let gross = 0; for (const r of rooms) r.cells = 0; for (const v of lab) { if (v) gross++; if (v > 0) rooms[v - 1].cells++; }
  rooms.forEach((r) => { r.area = r.cells / S / S; const b = r.r.reduce((p, q) => (q[2] * q[3] > p[2] * p[3] ? q : p)); r.c = [b[0] + b[2] / 2, b[1] + b[3] / 2]; });
  return { W, H, rooms, ops, rects, diag, arcs, T, lab, gw, gh, S, M, ping: gross / S / S / PING, base };
}

/** 畫圖。回傳 { canvas, T, toImg(xm,ym)→[px,py] } */
export async function render(cs) {
  const st = cs.st, R = rng([...cs.id].reduce((s, c) => s * 31 + c.charCodeAt(0), 7)); if (st.neg) return { canvas: negative(st.neg, R) };
  const T = truthOf(cs), px = st.px || 80, pad = (st.pad || 1.3) + (st.dims ? .5 : 0), W = Math.round((T.W + pad * 2) * px), H = Math.round((T.H + pad * 2 + (st.title ? 1 : 0)) * px), oy = pad + (st.title ? 1 : 0);
  let c = document.createElement('canvas'); c.width = W; c.height = H; let x = c.getContext('2d'); const P = (v) => (v + pad) * px, Q = (v) => (v + oy) * px, wall = st.wall || '#161616', lw = (st.lw || 1.2) * px / 60;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.lineCap = 'butt';
  const line = (a, b, d, e, w = lw, col) => { x.lineWidth = w; if (col) x.strokeStyle = col; x.beginPath(); x.moveTo(P(a), Q(b)); x.lineTo(P(d), Q(e)); x.stroke(); }, rect = (a, b, w, h, f) => { if (f) { x.fillStyle = f; x.fillRect(P(a), Q(b), w * px, h * px); } x.strokeRect(P(a), Q(b), w * px, h * px); };
  // 地坪
  const PAS = { living: '#f4ead8', livdin: '#f4ead8', dining: '#f7e6cf', kitchen: '#dfe9ec', bath: '#d3e6f1', master: '#efdfd3', bedroom: '#eee3cf', study: '#e6e6d0', balcony: '#dbe8d2', corridor: '#f3efe6', entry: '#e9e4da', storage: '#e6e0ea', studio: '#f4ead8' }, STR = { living: '#f2c46d', livdin: '#f2c46d', dining: '#ef9f62', kitchen: '#7fc4b8', bath: '#6fb1e0', master: '#e98f8f', bedroom: '#f0b3c0', study: '#b9a3dc', balcony: '#9ccc65', corridor: '#d8d8d8', entry: '#c9b79c', storage: '#b0a8a0' };
  if (st.fill) T.rooms.forEach((r, i) => { const m = document.createElement('canvas'); m.width = W; m.height = H; const g = m.getContext('2d'); g.fillStyle = st.fill === 'strong' ? STR[r.type] : st.fill === 'wood' && !['bath', 'kitchen', 'balcony'].includes(r.type) ? '#d9b98c' : PAS[r.type]; for (const [a, b, w, h] of r.r) g.fillRect(P(a), Q(b), w * px, h * px);
    if (st.fill === 'wood') { g.globalCompositeOperation = 'source-atop'; const wet = ['bath', 'kitchen', 'balcony'].includes(r.type), s = wet ? .3 : .16; for (let v = 0; v < T.H + 1; v += s) { if (!wet) { g.fillStyle = `rgba(120,80,40,${.04 + R() * .16})`; g.fillRect(0, Q(v), W, s * px); } g.strokeStyle = 'rgba(90,60,30,.35)'; g.lineWidth = Math.max(1, px / 70); g.beginPath(); g.moveTo(0, Q(v)); g.lineTo(W, Q(v)); g.stroke(); if (wet) for (let u = 0; u < T.W; u += s) { g.beginPath(); g.moveTo(P(u), 0); g.lineTo(P(u), H); g.stroke(); } } }
    x.drawImage(m, 0, 0); });
  if (T.diag.length || T.arcs.length) { x.fillStyle = '#fff'; const d = 1 / 40; if (st.fill) for (let a = 0; a < T.W; a += d) for (let b = 0; b < Math.min(T.H, 3); b += d) if (!T.base(a + d / 2, b + d / 2)) x.fillRect(P(a), Q(b), d * px + 1, d * px + 1); }
  // 家具
  if (st.furn && st.furn !== 'none') { const col = st.furn === 'color', F = (f) => (col ? f : null); x.strokeStyle = col ? '#8a7a6a' : '#555'; x.lineWidth = lw;
    for (const r of T.rooms) { const [a, b, w, h] = r.r.reduce((p, q) => (q[2] * q[3] > p[2] * p[3] ? q : p)), m = .12;
      if (r.type === 'master' || r.type === 'bedroom' || r.type === 'studio') { const bw = r.type === 'master' ? 1.8 : 1.4, bl = 2; if (w > bw + .8 && h > bl + .4) { const bx = a + (w - bw) / 2; rect(bx, b + h - m - bl, bw, bl, F('#e6d8c6')); rect(bx + .1, b + h - m - .5, bw / 2 - .15, .38, F('#fff')); rect(bx + bw / 2 + .05, b + h - m - .5, bw / 2 - .15, .38, F('#fff')); line(bx, b + h - m - 1.3, bx + bw, b + h - m - 1.3); rect(bx - .5, b + h - m - .45, .45, .45, F('#a98b63')); }
        else if (h > bw + .5 && w > bl + .1) { rect(a + m, b + h - m - bw, bl, bw, F('#e6d8c6')); rect(a + m + .08, b + h - m - bw + .1, .4, bw - .2, F('#fff')); }
        if (w > 2.4) { rect(a + w - m - .6, b + m, .6, Math.min(1.6, h * .45), F('#c7a77b')); line(a + w - m - .6, b + m, a + w - m, b + m + Math.min(1.6, h * .45)); } }
      if (r.type === 'living' || r.type === 'livdin') { const sx = a + .9, sy = b + h * .3; rect(sx, sy, .9, 2.2, F('#b9c0c4')); rect(sx, sy, .25, 2.2, F('#a5adb2')); rect(sx + 1.3, sy + .5, .6, 1.2, F('#8d6e4c')); if (w > 3.6) rect(a + w - .5, sy + .2, .38, 1.8, F('#6d5844')); }
      if (r.type === 'dining' || r.type === 'livdin') { const cx = a + w * .7, cy = b + h * .72; rect(cx - .7, cy - .4, 1.4, .8, F('#b98d5c')); for (const [u, v] of [[-.4, -.65], [.4, -.65], [-.4, .65], [.4, .65]]) { x.beginPath(); x.arc(P(cx + u), Q(cy + v), .2 * px, 0, 7); if (col) { x.fillStyle = '#d9c8ae'; x.fill(); } x.stroke(); } }
      if (r.type === 'kitchen') { rect(a + .08, b + .08, w - .16, .6, F('#cfd4d6')); rect(a + .3, b + .18, .6, .38); x.beginPath(); x.arc(P(a + w - .7), Q(b + .38), .14 * px, 0, 7); x.stroke(); }
      if (r.type === 'bath') { x.beginPath(); x.ellipse(P(a + w - .5), Q(b + h * .5), .2 * px, .28 * px, 0, 0, 7); if (col) { x.fillStyle = '#fff'; x.fill(); } x.stroke(); rect(a + w - .72, b + h * .5 - .5, .44, .2, F('#fff')); if (h > 2) rect(a + .12, b + h - .12 - .7, Math.min(1.6, w - .3), .7, F('#fff')); }
      if (r.type === 'study') { rect(a + w - .75, b + .2, .6, 1.3, F('#b98d5c')); x.beginPath(); x.arc(P(a + w - 1.05), Q(b + .85), .22 * px, 0, 7); x.stroke(); }
    } }
  // 牆
  const L = T.rects.filter((r) => r.k !== 'rail'), rails = T.rects.filter((r) => r.k === 'rail'), hollow = st.mode === 'hollow' || st.mode === 'hatch';
  const paint = (grow, col) => { x.fillStyle = x.strokeStyle = col; for (const r of L) x.fillRect(P(r.x0) - grow, Q(r.y0) - grow, (r.x1 - r.x0) * px + grow * 2, (r.y1 - r.y0) * px + grow * 2); for (const [a, b, d, e, t] of T.diag) line(a, b, d, e, t * px + grow * 2); for (const [cx, cy, r, qx, qy] of T.arcs) { x.lineWidth = T.T.out * px + grow * 2; const a = Math.atan2(qy - cy, qx - cx); x.beginPath(); x.arc(P(cx), Q(cy), r * px, a - Math.PI / 4, a + Math.PI / 4); x.stroke(); } };
  if (!hollow) paint(0, wall); else { paint(lw / 2, wall); paint(-lw / 2, '#fff'); if (st.mode === 'hatch') { x.save(); x.beginPath(); for (const r of L) x.rect(P(r.x0), Q(r.y0), (r.x1 - r.x0) * px, (r.y1 - r.y0) * px); x.clip(); x.strokeStyle = wall; x.lineWidth = lw * .7; for (let k = -H; k < W; k += .07 * px) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + H, H); x.stroke(); } x.restore(); } }
  x.strokeStyle = wall; for (const r of rails) { x.lineWidth = lw; if (st.rail === 'solid') { x.fillStyle = wall; x.fillRect(P(r.x0), Q(r.y0), (r.x1 - r.x0) * px, (r.y1 - r.y0) * px); } else x.strokeRect(P(r.x0), Q(r.y0), (r.x1 - r.x0) * px, (r.y1 - r.y0) * px); }
  // 開口
  for (const o of T.ops) { const h = o.t / 2, p = (s, t) => (o.hor ? [o.x + s, o.y + t] : [o.x + t, o.y + s]), ln = (s0, t0, s1, t1, w) => line(...p(s0, t0), ...p(s1, t1), w); x.strokeStyle = wall === '#161616' ? '#333' : wall;
    if (o.type === 'window') { const n = st.win || 3; if (n === 'gray') { x.fillStyle = '#c9ced2'; const [a, b] = p(0, -h), [d, e] = p(o.w, h); x.fillRect(P(a), Q(b), (d - a) * px, (e - b) * px); ln(0, -h, o.w, -h); ln(0, h, o.w, h); } else if (o.slide) { ln(0, -h, 0, h); ln(o.w, -h, o.w, h); ln(0, -.035, o.w * .55, -.035); ln(o.w * .45, .035, o.w, .035); } else for (let i = 0; i < n; i++) ln(0, -h + (2 * h * i) / (n - 1), o.w, -h + (2 * h * i) / (n - 1)); }
    if (o.type === 'door' && !st.noarc) { const hs = o.hinge ? o.w : 0, d = o.hinge ? -1 : 1; ln(hs, 0, hs, o.side * o.w, lw * 1.8); const [a, b] = p(hs, 0); const a0 = o.hor ? Math.atan2(0, d) : Math.atan2(d, 0), a1 = o.hor ? Math.atan2(o.side, 0) : Math.atan2(0, o.side); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; x.lineWidth = lw; x.beginPath(); x.arc(P(a), Q(b), o.w * px, a0, a0 + da, da < 0); x.stroke(); }
  }
  // 文字
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (st.text) for (const r of T.rooms) { const fs = Math.max(10, Math.min(.36, Math.min(...r.r[0].slice(2)) * .3) * px); x.fillStyle = st.textc || '#222'; x.font = `${fs}px "WenQuanYi Zen Hei", "Noto Sans TC", sans-serif`; const t = st.en ? EN[r.type] : r.name; x.fillText(t, P(r.c[0]), Q(r.c[1])); r.label = t; if (st.dims && r.area > 5) { x.font = `${fs * .7}px sans-serif`; x.fillText((r.area / PING).toFixed(1) + '坪', P(r.c[0]), Q(r.c[1]) + fs * 1.1); } }
  if (st.dims) { x.strokeStyle = x.fillStyle = '#666'; x.font = `${.2 * px}px sans-serif`; const cut = (f) => [...new Set(T.rooms.flatMap((r) => r.r.flatMap(f)).map((v) => +v.toFixed(2)))].sort((a, b) => a - b); const xs = cut((r) => [r[0], r[0] + r[2]]), ys = cut((r) => [r[1], r[1] + r[3]]);
    for (const [k, lst] of [[-.75, xs], [-1.1, [0, T.W]]]) { line(0, k, T.W, k); lst.forEach((v, i) => { line(v, k - .1, v, k + .45); line(v - .07, k + .07, v + .07, k - .07); if (i) x.fillText(Math.round((v - lst[i - 1]) * 100), P((v + lst[i - 1]) / 2), Q(k - .14)); }); }
    line(-.75, 0, -.75, T.H); ys.forEach((v, i) => { line(-.85, v, -.3, v); if (i) { x.save(); x.translate(P(-.9), Q((v + ys[i - 1]) / 2)); x.rotate(-Math.PI / 2); x.fillText(Math.round((v - ys[i - 1]) * 100), 0, 0); x.restore(); } }); }
  x.strokeStyle = x.fillStyle = '#222';
  if (st.frame) { x.lineWidth = lw * 2.5; x.strokeRect(px * .25, px * .25, W - px * .5, H - px * .5); x.lineWidth = lw; const bw = 3.6 * px, bh = .8 * px; if (st.pad > 3) { x.strokeRect(W - px * .25 - bw, H - px * .25 - bh, bw, bh); x.font = `${.3 * px}px "WenQuanYi Zen Hei"`; x.fillText('平面配置圖 S:1/50', W - px * .25 - bw / 2, H - px * .25 - bh / 2); } }
  if (st.title) { x.font = `bold ${.55 * px}px "WenQuanYi Zen Hei"`; x.fillText(`測試格局 ${cs.id.toUpperCase()} 戶`, W / 2, .75 * px); x.fillRect(px * .4, 1.15 * px, W - px * .8, 3); }
  if (st.legend) { x.font = `${.2 * px}px "WenQuanYi Zen Hei"`; [['#161616', '結構牆'], ['#999', '隔間牆'], ['#9cc', '窗']].forEach(([f, t], i) => { const a = P(T.W) - 3.6 * px + i * 1.3 * px, b = Q(T.H) + .75 * px; x.fillStyle = f; x.fillRect(a, b - .1 * px, .3 * px, .2 * px); x.fillStyle = '#222'; x.fillText(t, a + .7 * px, b); }); }
  if (st.compass) { const a = P(T.W) + .6 * px, b = .8 * px; x.beginPath(); x.arc(a, b, .35 * px, 0, 7); x.stroke(); x.beginPath(); x.moveTo(a, b - .35 * px); x.lineTo(a - .14 * px, b + .2 * px); x.lineTo(a + .14 * px, b + .2 * px); x.fill(); }
  if (st.mark) { x.save(); x.translate(W / 2, H / 2); x.rotate(-.5); x.fillStyle = 'rgba(90,90,90,.22)'; x.font = `bold ${1.3 * px}px "WenQuanYi Zen Hei"`; x.fillText('測試浮水印', 0, 0); x.restore(); }
  const ang = ((st.rot || 0) * Math.PI) / 180; let toImg = (a, b) => [P(a), Q(b)];
  if (ang) { const co = Math.cos(ang), si = Math.sin(ang), W2 = Math.ceil(W * Math.abs(co) + H * Math.abs(si)), H2 = Math.ceil(W * Math.abs(si) + H * Math.abs(co)), q = document.createElement('canvas'); q.width = W2; q.height = H2; const g = q.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W2, H2); g.translate(W2 / 2, H2 / 2); g.rotate(ang); g.drawImage(c, -W / 2, -H / 2); c = q; x = g; toImg = (a, b) => { const u = P(a) - W / 2, v = Q(b) - H / 2; return [W2 / 2 + u * co - v * si, H2 / 2 + u * si + v * co]; }; }
  if (st.invert || st.grad || st.noise) { const g = c.getContext('2d'), I = g.getImageData(0, 0, c.width, c.height), d = I.data; for (let j = 0, k = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, k += 4) { let f = 1; if (st.grad) f = st.grad === 2 ? 1 - .45 * Math.exp(-(((i / c.width - .8) / .3) ** 2 + ((j / c.height - .75) / .35) ** 2)) : .98 - .36 * (i / c.width) - .12 * (j / c.height); const n = st.noise ? (R() + R() - 1) * st.noise : 0; for (let q = 0; q < 3; q++) { let v = d[k + q]; if (st.invert) v = 28 + (255 - v) * .86 + (q === 2 ? 14 : 0); d[k + q] = v * f + n; } } g.putImageData(I, 0, 0); }
  if (st.jpeg) { const im = new Image(); im.src = c.toDataURL('image/jpeg', st.jpeg); await im.decode(); c.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); c.getContext('2d').drawImage(im, 0, 0); }
  // 手繪：整張依低頻雜訊扭動（最多約 5 公分），線條變粗細不一
  if (st.hand) { const s = c.getContext('2d').getImageData(0, 0, c.width, c.height), q = document.createElement('canvas'); q.width = c.width; q.height = c.height; const g = q.getContext('2d'), I = g.createImageData(c.width, c.height), f = Array.from({ length: 6 }, () => [R() * 6.28, 1.2 + R() * 3]), A = .05 * px * st.hand; for (let j = 0, k = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, k += 4) { const u = i / px, v = j / px, a = Math.round(i + A * (Math.sin(v * f[0][1] + f[0][0]) + .5 * Math.sin(v * f[1][1] * 2 + u + f[1][0]) + .35 * Math.sin(u * 9 + v * 11 + f[4][0]))), b = Math.round(j + A * (Math.sin(u * f[2][1] + f[2][0]) + .5 * Math.sin(u * f[3][1] * 2 + v + f[3][0]) + .35 * Math.sin(u * 10 - v * 9 + f[5][0]))), z = (Math.min(c.height - 1, Math.max(0, b)) * c.width + Math.min(c.width - 1, Math.max(0, a))) * 4; for (let w = 0; w < 3; w++) I.data[k + w] = s.data[z + w] * .86 + 30 + (R() - .5) * 26; I.data[k + 3] = 255; } g.putImageData(I, 0, 0); c = q; }
  // 手機翻拍：梯形變形＋桌面背景＋陰影＋雜訊＋壓縮
  let inv = null; if (st.photo) { const W1 = c.width, H1 = c.height, o = .07 * st.photo, W2 = Math.round(W1 * 1.12), H2 = Math.round(H1 * 1.12), q4 = [[.05 + o, .05], [.95 - o * .4, .05 + o * .5], [.95, .95 - o * .3], [.04, .94]].map(([a, b]) => [a * W2, b * H2]), h = homo([[0, 0], [W1, 0], [W1, H1], [0, H1]], q4), hi = homo(q4, [[0, 0], [W1, 0], [W1, H1], [0, H1]]), ap = (m, a, b) => { const w = m[6] * a + m[7] * b + 1; return [(m[0] * a + m[1] * b + m[2]) / w, (m[3] * a + m[4] * b + m[5]) / w]; }, s = c.getContext('2d').getImageData(0, 0, W1, H1).data, q = document.createElement('canvas'); q.width = W2; q.height = H2; const g = q.getContext('2d'), I = g.createImageData(W2, H2); for (let j = 0, k = 0; j < H2; j++) for (let i = 0; i < W2; i++, k += 4) { const [a, b] = ap(hi, i, j), x0 = a | 0, y0 = b | 0, out = a < 0 || b < 0 || x0 >= W1 - 1 || y0 >= H1 - 1, l = (1 - .3 * i / W2 - .18 * j / H2) * (1 - .35 * Math.exp(-(((i / W2 - .75) / .22) ** 2 + ((j / H2 - .8) / .25) ** 2))), n = (R() + R() - 1) * 14; for (let w = 0; w < 3; w++) { let v = [150, 118, 86][w]; if (!out) { const e = (y0 * W1 + x0) * 4 + w, fx = a - x0, fy = b - y0; v = (s[e] * (1 - fx) + s[e + 4] * fx) * (1 - fy) + (s[e + W1 * 4] * (1 - fx) + s[e + W1 * 4 + 4] * fx) * fy; v = v * .9 + 18; } I.data[k + w] = v * l * [1.02, 1, .93][w] + n; } I.data[k + 3] = 255; } g.putImageData(I, 0, 0); c = q; const im = new Image(); im.src = c.toDataURL('image/jpeg', .7); await im.decode(); g.drawImage(im, 0, 0); const t0 = toImg; toImg = (a, b) => ap(h, ...t0(a, b)); inv = (a, b) => { const [u, v] = ap(hi, a, b); return [u / px - pad, v / px - oy]; }; }
  return { canvas: c, T, toImg, inv };
}
/** 四點對應的投影矩陣 */
function homo(p, q) { const A = []; p.forEach(([x, y], i) => { const [u, v] = q[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); }); for (let i = 0; i < 8; i++) { let m = i; for (let r = i; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r; [A[i], A[m]] = [A[m], A[i]]; for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let k = i; k < 9; k++) A[r][k] -= f * A[i][k]; } } return A.map((r, i) => r[8] / r[i]); }
function negative(k, R) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 700; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 700); x.fillStyle = '#222';
  if (k === 'text') { x.font = '22px "WenQuanYi Zen Hei"'; for (let i = 0; i < 22; i++) x.fillText('本頁為買賣契約條款說明文字用來測試非平面圖內容是否會被拒絕'.slice(0, 18 + ((R() * 11) | 0)), 60, 60 + i * 28); }
  if (k === 'photo') for (let i = 0; i < 260; i++) { x.fillStyle = `rgb(${R() * 255 | 0},${R() * 255 | 0},${R() * 255 | 0})`; x.globalAlpha = .5; x.beginPath(); x.arc(R() * 900, R() * 700, 20 + R() * 130, 0, 7); x.fill(); }
  if (k === 'table') { x.lineWidth = 1.5; for (let i = 0; i <= 12; i++) { x.beginPath(); x.moveTo(60, 60 + i * 45); x.lineTo(840, 60 + i * 45); x.stroke(); } for (let i = 0; i <= 5; i++) { x.beginPath(); x.moveTo(60 + i * 156, 60); x.lineTo(60 + i * 156, 600); x.stroke(); } x.font = '16px sans-serif'; for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) x.fillText((R() * 9999 | 0).toString(), 80 + j * 156, 88 + i * 45); }
  return c;
}
