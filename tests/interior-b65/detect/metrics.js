// 瀏覽器端評測：把辨識結果與標註投影到同一張「原圖長邊 300 格」的格網上比較
const CS = 3, same = (a, b) => a === b || (['living', 'livdin'].includes(a) && ['living', 'livdin'].includes(b));
export function measure(plan, r) {
  const { canvas: c, T, toImg } = r, step = Math.max(c.width, c.height) / 300, nx = Math.floor(c.width / step), ny = Math.floor(c.height / step), n = nx * ny;
  const [ox, oy] = toImg(0, 0), [ax, ay] = toImg(1, 0), [bx, by] = toImg(0, 1), m0 = ax - ox, m1 = bx - ox, m2 = ay - oy, m3 = by - oy, det = m0 * m3 - m1 * m2;
  const inv = r.inv || ((x, y) => [((x - ox) * m3 - (y - oy) * m1) / det, ((y - oy) * m0 - (x - ox) * m2) / det]);
  const S = plan.srcM || [1, 0, 0, 0, 1, 0], sd = S[0] * S[4] - S[1] * S[3], toProc = (x, y) => { const a = x / c.width - S[2], b = y / c.height - S[5]; return [(a * S[4] - b * S[1]) / sd, (b * S[0] - a * S[3]) / sd]; };
  const tl = new Int16Array(n), dl = new Int16Array(n);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + .5) * step, y = (j + .5) * step, [mx, my] = inv(x, y), gx = Math.floor((mx + T.M) * T.S), gy = Math.floor((my + T.M) * T.S); tl[j * nx + i] = gx < 0 || gy < 0 || gx >= T.gw || gy >= T.gh ? 0 : T.lab[gy * T.gw + gx];
    const [u, v] = toProc(x, y), a = Math.floor(u * plan.W / CS), b = Math.floor(v * plan.H / CS), k = b * plan.gw + a; dl[j * nx + i] = a < 0 || b < 0 || a >= plan.gw || b >= plan.gh ? 0 : plan.walls[k] ? -1 : plan.lab[k] >= 1 ? plan.lab[k] : 0; }
  const near = (L, ok) => { const o = new Uint8Array(n); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (ok(L[j * nx + i])) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (i + a >= 0 && j + b >= 0 && i + a < nx && j + b < ny) o[(j + b) * nx + i + a] = 1; return o; };
  const tn = near(tl, (v) => v === -1), rn = near(tl, (v) => v === -3), dn = near(dl, (v) => v === -1); let tp = 0, dp = 0, hit = 0, tt = 0;
  for (let i = 0; i < n; i++) { if (dl[i] === -1 && (tn[i] || !rn[i])) { dp++; if (tn[i]) tp++; } if (tl[i] === -1) { tt++; if (dn[i]) hit++; } }
  // 房間：IoU ≥ 0.7 一對一
  const inter = {}, ta = {}, da = {}; for (let i = 0; i < n; i++) { const a = tl[i], b = dl[i]; if (a > 0) ta[a] = (ta[a] || 0) + 1; if (b > 0 && a !== -2 && a !== -1 && a !== -3) da[b] = (da[b] || 0) + 1; if (a > 0 && b > 0) inter[a + '_' + b] = (inter[a + '_' + b] || 0) + 1; }
  const best = Object.entries(inter).map(([k, v]) => { const [a, b] = k.split('_').map(Number); return { a, b, iou: v / (ta[a] + da[b] - v) }; }).filter((q) => q.iou >= .7), rooms = [];
  T.rooms.forEach((q, i) => { const m = best.find((z) => z.a === i + 1), d = m && plan.rooms.find((z) => z.id === m.b); rooms.push({ name: q.name, type: q.type, ok: !!m, det: d?.type, tok: !!d && same(d.type, q.type), err: d ? Math.abs(d.area - q.area) / q.area : null, conf: d?.conf }); });
  const extra = plan.rooms.filter((d) => !best.some((z) => z.b === d.id)).map((d) => ({ conf: d.conf, area: d.area }));
  // 開口：中心距離 ≤ 0.5 m（大開口放寬到寬度的 1/4）
  const O = plan.openings.filter((o) => o.type !== 'rail').map((o) => { const u = (o.x0 + o.x1) / 2 / plan.m * CS / plan.W, v = (o.y0 + o.y1) / 2 / plan.m * CS / plan.H, sx = (S[0] * u + S[1] * v + S[2]) * c.width, sy = (S[3] * u + S[4] * v + S[5]) * c.height, [x, y] = inv(sx, sy); return { type: o.type, x, y, conf: o.conf, used: false }; });
  const ops = T.ops.map((o) => { const x = o.hor ? o.x + o.w / 2 : o.x, y = o.hor ? o.y : o.y + o.w / 2, lim = Math.max(.5, o.w / 4); let bst = null, bd = lim; for (const d of O) { const q = Math.hypot(d.x - x, d.y - y); if (!d.used && q < bd) { bd = q; bst = d; } } if (bst) bst.used = true; const ok = !!bst && (bst.type === o.type || (o.slide && bst.type !== 'open')); if (bst) { bst.ok = ok; if (ok) bst.type = o.type; } return { type: o.type, x: +x.toFixed(2), y: +y.toFixed(2), det: bst ? (ok ? o.type : bst.type) : null, ok }; });
  return { wall: { tp, dp, hit, tt }, rooms, extra, ops, det: O.map((d) => ({ type: d.type, ok: !!d.ok, conf: d.conf, x: +d.x.toFixed(2), y: +d.y.toFixed(2) })), conf: plan.conf };
}
/** 疊圖（除錯與人工檢查用） */
export function overlay(plan, r) {
  const o = document.createElement('canvas'), w = plan.W, h = plan.H; o.width = w; o.height = h; const x = o.getContext('2d'); x.drawImage(plan.proc, 0, 0, w, h); x.globalAlpha = .45; const pal = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4', '#46f0f0', '#f032e6', '#bcf60c', '#fabebe', '#008080', '#9a6324'];
  for (let j = 0; j < plan.gh; j++) for (let i = 0; i < plan.gw; i++) { const k = j * plan.gw + i, v = plan.walls[k] ? '#f00' : plan.lab[k] >= 1 ? pal[plan.lab[k] % 12] : null; if (v) { x.globalAlpha = plan.walls[k] ? .8 : .35; x.fillStyle = v; x.fillRect(i * 3, j * 3, 3, 3); } }
  x.globalAlpha = 1; x.font = 'bold 15px sans-serif'; for (const q of plan.openings) { x.fillStyle = { door: '#00c', window: '#0aa', open: '#c60', rail: '#090' }[q.type]; x.fillRect(q.gx0 * 3, q.gy0 * 3, (q.gx1 - q.gx0 + 1) * 3, (q.gy1 - q.gy0 + 1) * 3); } x.fillStyle = '#000'; for (const q of plan.rooms) x.fillText(`${q.type} ${q.area.toFixed(1)} ${q.conf?.toFixed(2) || ''}`, q.b.x0 * 3 + 8, (q.b.y0 + q.b.y1) * 1.5 + 25); return o;
}
