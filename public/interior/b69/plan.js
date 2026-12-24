// 平面模型：由辨識結果推導開口（窗／門／待確認）、碰撞、自動配置。單位一律公尺。
import { analyze, dilate, maxRect, applyEdits, forcedOps, toUV, fromUV } from './detect.js';
import { layoutRoom } from './layout.js';
import { MODELS, STYLES } from './catalog.js';
import { HOUSES, houseGrid, houseItems } from './houses.js';
import { fitBath, fitBedroom, fitKitchen, wallSpot, spots } from './fit.js';
const PING = 3.305785;

// 輸入坪數時反覆修正比例，讓「含牆總面積」等於使用者輸入值
export { toUV, fromUV };
export function buildPlan(src, opt, over = {}) {
  let p = build(src, opt, over); if (opt.alg === 6 && opt.ping && opt.scaleMode !== 'width' && over.at?.some((t) => t.del)) { const q = build(src, { ...opt, ping: opt.ping * opt.ping / (p.area.gross / PING) }, over); if (q.rooms.length === p.rooms.length) p = q; } if (opt.alg === 6 || opt.scaleMode === 'width' || !opt.ping) return p; // B6.0 演算法直接解出比例，不必反覆修正
  let ping = opt.ping; for (let i = 0; i < 3; i++) { const g = p.area.gross / PING; if (Math.abs(g - opt.ping) < .04) break; ping *= opt.ping / g; const q = build(src, { ...opt, ping }, over); if (q.rooms.length !== p.rooms.length) break; p = q; }
  return p;
}
/** opt.alg===6 走 B6.0 辨識；沒有 alg 的是 B5.0 已存專案，走原本的辨識與參數，結果不變。
 *  over：types{id}／openings{key}（舊格式）、edits[{op,a,b,t}]、addOps[{type,a,b,hinge,side}]、at[{u,v,type,name}]（座標為處理後圖片 0～1） */
function build(src, opt, over) {
  const six = opt.alg === 6, edit = !six && over.edits?.length, A = analyze(src, six ? opt : { autoThr: true, thr: 128, open: 2, fill: 0, gap: 2, useThin: true, ...opt, ...(edit ? { mod: (g, gw, gh, W, H) => applyEdits(g, gw, gh, W, H, Math.sqrt((opt.ping || 30) * PING / (gw * gh * .6)), over.edits) } : {}) }, over);
  if (!A.rooms.length) throw new Error('沒有辨識到封閉的房間');
  const { gw, gh, m, walls, lab } = A, plan = { ...A, over };
  for (const r of A.rooms) if (over.types?.[r.id]) { r.type = over.types[r.id]; r.nm = 'user'; }
  for (const t of over.at || []) { const r = roomNear(A, t.u, t.v); if (!r) continue; if (t.type) r.type = t.type; if (t.name) r.name = t.name; if (t.del) r.del = true; r.confirmed = true; r.nm = t.user ? 'user' : 'ocr'; r.nc = t.c ?? 1; }
  plan.openings = six ? A.openings : findOpenings(A);
  if (!six && over.addOps?.length) for (const f of forcedOps(walls, gw, gh, A.W, A.H, m, over.addOps)) plan.openings = [...plan.openings.filter((o) => o.hor !== f.hor || (f.hor ? o.gx1 < f.s || o.gx0 > f.e || o.gy1 < f.a0 - 2 || o.gy0 > f.a1 + 2 : o.gy1 < f.s || o.gy0 > f.e || o.gx1 < f.a0 - 2 || o.gx0 > f.a1 + 2)), userOp(A, f)];
  if (plan.rooms.some((r) => r.del)) cutRooms(plan);
  for (const o of plan.openings) { const v = over.openings?.[o.key]; if (v) Object.assign(o, v, { confirmed: true, conf: 1 }); }
  plan.openings = plan.openings.filter((o) => { if (o.type !== 'wall') return true; for (let y = o.gy0; y <= o.gy1; y++) for (let x = o.gx0; x <= o.gx1; x++) walls[y * gw + x] = 1; return false; });
  return finish(plan);
}
/** 使用者刪除的空間：標成室外，連同只屬於它的牆與門窗一起拿掉 */
function cutRooms(p) {
  const { gw, gh, m, lab, walls } = p, gone = new Set(p.rooms.filter((r) => r.del).map((r) => r.id)), left = p.rooms.filter((r) => !r.del); if (!left.length) throw new Error('至少要保留一個空間'); p.rooms = left;
  for (let i = 0; i < lab.length; i++) if (gone.has(lab[i])) lab[i] = -1; const keep = new Uint8Array(gw * gh); for (let i = 0; i < keep.length; i++) keep[i] = lab[i] >= 1 ? 1 : 0; const near = dilate(keep, gw, gh, Math.round(.36 / m));
  p.openings = p.openings.filter((o) => { if (gone.has(o.a)) o.a = -1; if (gone.has(o.b)) o.b = -1; o.inner = o.a >= 1 && o.b >= 1; return o.a >= 1 || o.b >= 1; }); const b = { x0: gw, y0: gh, x1: -1, y1: -1 };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (walls[i] && !near[i]) walls[i] = 0; if (walls[i] || keep[i]) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); } } p.bounds = b;
}
function roomNear({ lab, gw, gh, W, H, rooms }, u, v) { const x = Math.floor(u * W / 3), y = Math.floor(v * H / 3); for (let r = 0; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < gw && b < gh && lab[b * gw + a] >= 1) return rooms.find((q) => q.id === lab[b * gw + a]); } return null; }
function userOp({ lab, gw, gh, m }, f) { const g = f.hor ? { gx0: f.s, gx1: f.e, gy0: f.a0, gy1: f.a1 } : { gx0: f.a0, gx1: f.a1, gy0: f.s, gy1: f.e }, L = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh ? -1 : Math.max(-1, lab[y * gw + x])), c = (f.s + f.e) >> 1, a = f.hor ? L(c, f.a0 - 3) : L(f.a0 - 3, c), b = f.hor ? L(c, f.a1 + 3) : L(f.a1 + 3, c); return { hor: f.hor, ...g, x0: g.gx0 * m, y0: g.gy0 * m, x1: (g.gx1 + 1) * m, y1: (g.gy1 + 1) * m, a, b, len: (f.e - f.s + 1) * m, thick: (f.a1 - f.a0 + 1) * m, inner: a >= 1 && b >= 1, hinge: f.hinge, side: f.side, type: f.type, key: f.key, user: true, confirmed: true, conf: 1 }; }
function finish(plan) {
  const { gw, gh, m, walls, lab } = plan; plan.open = new Int16Array(gw * gh).fill(-1); plan.solid = Uint8Array.from(walls); plan.lab = Int32Array.from(lab);
  plan.openings.forEach((o, i) => { for (let y = o.gy0; y <= o.gy1; y++) for (let x = o.gx0; x <= o.gx1; x++) { const j = y * gw + x; plan.open[j] = i; if (o.type === 'window' || o.type === 'rail') plan.solid[j] = 1; plan.lab[j] = o.a >= 1 ? o.a : o.b; } });
  plan.walk = dilate(plan.solid, gw, gh, Math.round(.22 / m));
  const wc = walls.reduce((s, v) => s + v, 0), net = plan.rooms.reduce((s, r) => s + r.area, 0); let inside = 0; for (let i = 0; i < lab.length; i++) if (lab[i] >= 1 || walls[i] || plan.open[i] >= 0) inside++;
  plan.area = { gross: inside * m * m, net, wall: wc * m * m }; plan.area.other = Math.max(0, plan.area.gross - net);
  const b = plan.bounds; plan.box = { x0: b.x0 * m, y0: b.y0 * m, x1: (b.x1 + 1) * m, y1: (b.y1 + 1) * m }; plan.cx = (plan.box.x0 + plan.box.x1) / 2; plan.cy = (plan.box.y0 + plan.box.y1) / 2;
  for (const r of plan.rooms) r.c = { x: r.rect.x + r.rect.w / 2, y: r.rect.y + r.rect.h / 2 };
  return plan;
}
/** 示範戶：直接由公尺資料建模，不經影像辨識 */
export function buildHouse(id, over = {}) {
  const h = HOUSES.find((q) => q.id === id), g = houseGrid(h), { gw, gh, m, walls, lab } = g, rooms = g.types.map((type, i) => ({ id: i + 1, type: over.types?.[i + 1] || type, cells: 0, b: { x0: gw, y0: gh, x1: -1, y1: -1 } })); let bx = { x0: gw, y0: gh, x1: -1, y1: -1 };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const v = lab[y * gw + x], grow = (b) => { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }; if (v >= 1) { rooms[v - 1].cells++; grow(rooms[v - 1].b); } if (v >= 1 || walls[y * gw + x]) grow(bx); }
  for (const r of rooms) { r.area = r.cells * m * m; const q = maxRect(lab, gw, r.id, r.b); r.rect = { x: q.x * m, y: q.y * m, w: q.w * m, h: q.h * m }; }
  const plan = { gw, gh, m, walls, lab, rooms, bounds: bx, over, org: g.org, house: h }; plan.openings = g.ops;
  for (const o of plan.openings) { const v = over.openings?.[o.key]; if (v) Object.assign(o, v); } plan.openings = plan.openings.filter((o) => { if (o.type !== 'wall') return true; for (let y = o.gy0; y <= o.gy1; y++) for (let x = o.gx0; x <= o.gx1; x++) walls[y * gw + x] = 1; return false; });
  return finish(plan);
}
/** 面積表：同一原始精度，以最大餘數法分配 0.1 坪尾差，讓各項相加等於總計 */
export function areaRows(plan) { const rows = [...plan.rooms.map((r) => ({ id: r.id, v: r.area / PING })), { id: 'wall', v: plan.area.other / PING }], tot = Math.round(plan.area.gross / PING * 10); for (const r of rows) { r.n = Math.floor(r.v * 10 + 1e-9); r.f = r.v * 10 - r.n; } let left = tot - rows.reduce((s, r) => s + r.n, 0); for (const r of [...rows].sort((a, b) => b.f - a.f)) { if (left <= 0) break; r.n++; left--; } return { total: tot / 10, net: rows.filter((r) => r.id !== 'wall').reduce((s, r) => s + r.n, 0) / 10, wall: rows.at(-1).n / 10, room: Object.fromEntries(rows.map((r) => [r.id, r.n / 10])) }; }
export const labAt = (p, x, y) => { const i = Math.floor(x / p.m), j = Math.floor(y / p.m); return i < 0 || j < 0 || i >= p.gw || j >= p.gh ? -1 : p.lab[j * p.gw + i]; };

function findOpenings({ walls, lab, gw, gh, m, bin, wb, W, H, proc }) {
  const px = W / gw, minRun = Math.max(3, Math.round(.3 / m)), off = Math.round(.34 / m), out = [], fat = dilate(wb, W, H, 2);
  const L = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh ? -1 : Math.max(-1, lab[y * gw + x]));
  for (const hor of [true, false]) {
    const mask = new Uint8Array(gw * gh), len = hor ? gw : gh, lines = hor ? gh : gw, at = (a, b) => (hor ? a * gw + b : b * gw + a);
    for (let a = 0; a < lines; a++) {
      let run = 0, pe = -1, pl = 0;
      for (let b = 0; b <= len; b++) {
        if (b < len && walls[at(a, b)]) { run++; continue; } if (!run) continue; const st = b - run, gap = st - pe - 1;
        if (pl >= minRun && run >= minRun && gap * m > .45 && gap * m < 7.5) {
          let diff = 0; for (let k = pe + 1; k < st; k++) { const u = hor ? L(k, a - off) : L(a - off, k), v = hor ? L(k, a + off) : L(a + off, k); if (u !== v) diff++; }
          if (diff / gap > .72) for (let k = pe + 1; k < st; k++) mask[at(a, k)] = 1;
        }
        pe = b - 1; pl = run; run = 0;
      }
    }
    const seen = new Uint8Array(gw * gh);
    for (let i = 0; i < mask.length; i++) if (mask[i] && !seen[i]) {
      const st = [i]; seen[i] = 1; let x0 = gw, y0 = gh, x1 = -1, y1 = -1;
      while (st.length) { const j = st.pop(), x = j % gw, y = (j / gw) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const k of [x ? j - 1 : -1, x < gw - 1 ? j + 1 : -1, j - gw, j + gw]) if (k >= 0 && k < mask.length && mask[k] && !seen[k]) { seen[k] = 1; st.push(k); } }
      const thick = (hor ? y1 - y0 + 1 : x1 - x0 + 1) * m, long = (hor ? x1 - x0 + 1 : y1 - y0 + 1) * m; if (thick < .05 || thick > .6 || long < .5) continue;
      const mx = (x0 + x1) >> 1, my = (y0 + y1) >> 1, a = hor ? L(mx, y0 - 3) : L(x0 - 3, my), b = hor ? L(mx, y1 + 3) : L(x1 + 3, my); if (a < 1 && b < 1) continue;
      const o = { hor, gx0: x0, gy0: y0, gx1: x1, gy1: y1, x0: x0 * m, y0: y0 * m, x1: (x1 + 1) * m, y1: (y1 + 1) * m, a, b, len: long, thick, inner: a >= 1 && b >= 1 };
      evidence(o); o.key = `${hor ? 'h' : 'v'}${Math.round((x0 + x1) / 4)}_${Math.round((y0 + y1) / 4)}`; out.push(o);
    }
  }
  return out;
  function evidence(o) {
    const X = (v) => Math.round((v / m) * px), dark = (x, y, r = 1) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && bin[b * W + a] && !fat[b * W + a]) return true; } return false; };
    const s0 = o.hor ? o.x0 : o.y0, t0 = o.hor ? o.y0 : o.x0, t1 = o.hor ? o.y1 : o.x1; let cov = 0; const N = 40;
    for (let i = 0; i < N; i++) { const s = s0 + o.len * (.08 + .84 * i / (N - 1)); let hit = false; for (let t = t0; t <= t1 && !hit; t += m / 3) { const [x, y] = o.hor ? [X(s), X(t)] : [X(t), X(s)]; if (x >= 0 && y >= 0 && x < W && y < H && bin[y * W + x]) hit = true; } if (hit) cov++; }
    cov /= N; let best = { v: 0 };
    const pt = (s, t) => (o.hor ? [X(s), X(t)] : [X(t), X(s)]);
    if (o.len < 1.7) for (const hinge of [0, 1]) for (const side of [-1, 1]) for (const e of [0, .06]) for (const g of [0, .07, .14]) {
      let arc = 0, leaf = 0; const face = (t0 + t1) / 2, R = o.len + g, h0 = hinge ? s0 + o.len + e : s0 - e, dir = hinge ? -1 : 1;
      for (let i = 1; i < 16; i++) { const a = i / 16 * Math.PI / 2; if (dark(...pt(h0 + dir * Math.cos(a) * R, face + side * Math.sin(a) * R), 2)) arc++; if (dark(...pt(h0, face + side * (o.thick / 2 + (R - o.thick) * i / 16)), 2)) leaf++; }
      const v = arc / 15 * .68 + leaf / 15 * .32; if (v > best.v) best = { v, hinge, side };
    }
    o.hinge = best.hinge ?? 0; o.side = best.side ?? (o.b >= 1 ? 1 : -1);
    if (best.v > .62) o.type = 'door'; else if (!o.inner && cov > .85) o.type = 'window'; else { o.type = 'open'; o.unsure = true; }
  }
}
// ── 家具 ──
export const dimOf = (it) => { const d = MODELS[it.model]?.d || [it.w || 1, .06, it.h || 2.5]; return it.model === '#panel' ? [it.w, .05, it.h] : [d[0] * it.s, d[1] * it.s, d[2] * it.s]; };
const footOf = (it) => { const M = MODELS[it.model], d = dimOf(it); return M?.foot ? [M.foot * it.s, M.foot * it.s] : d; };
export function corners(it, pad = 0, f = footOf(it)) { const c = Math.cos(it.r), s = Math.sin(it.r), w = f[0] / 2 + pad, d = f[1] / 2 + pad; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [it.x + a * c + b * s, it.y - a * s + b * c]); }
function sat(P, Q) { for (const R of [P, Q]) for (let i = 0; i < 2; i++) { const nx = R[i + 1][1] - R[i][1], ny = R[i][0] - R[i + 1][0], p = P.map((v) => v[0] * nx + v[1] * ny), q = Q.map((v) => v[0] * nx + v[1] * ny); if (Math.max(...p) <= Math.min(...q) + 1e-3 || Math.max(...q) <= Math.min(...p) + 1e-3) return false; } return true; }
export const isSoft = (it) => { const M = MODELS[it.model]; return !M || M.flat || M.hang || M.wall || M.y; };
export function swing(o) { if (o.type !== 'door') return null; const l = o.len, f = o.thick / 2; return o.hor ? { x0: o.x0, x1: o.x1, y0: o.side > 0 ? o.y0 + f : o.y0 + f - l, y1: o.side > 0 ? o.y0 + f + l : o.y0 + f } : { y0: o.y0, y1: o.y1, x0: o.side > 0 ? o.x0 + f : o.x0 + f - l, x1: o.side > 0 ? o.x0 + f + l : o.x0 + f }; }
/** 回傳衝突原因或 null */
export function clash(plan, it, items) {
  if (it.model === '#panel') return null; const M = MODELS[it.model], C = corners(it, -.015), f = footOf(it), c = Math.cos(it.r), s = Math.sin(it.r); let ids = new Set();
  const nx = Math.max(2, Math.ceil(f[0] / .1)), ny = Math.max(2, Math.ceil(f[1] / .1));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const a = (i / nx - .5) * (f[0] - .04), b = (j / ny - .5) * (f[1] - .04), x = it.x + a * c + b * s, y = it.y - a * s + b * c, g = Math.floor(y / plan.m) * plan.gw + Math.floor(x / plan.m); if (plan.lab[g] === undefined || plan.lab[g] === -1) return '超出室內範圍'; if (!M?.wall && !M?.y && plan.solid[g] && !M?.flat) return '碰到牆面'; if (plan.lab[g] >= 1) ids.add(plan.lab[g]); }
  if (isSoft(it)) return null;
  for (const o of plan.openings) { const z = swing(o) || (!['window', 'rail'].includes(o.type) && { x0: o.x0 - (o.hor ? 0 : .5), x1: o.x1 + (o.hor ? 0 : .5), y0: o.y0 - (o.hor ? .5 : 0), y1: o.y1 + (o.hor ? .5 : 0) }); if (z && sat(C, [[z.x0, z.y0], [z.x1, z.y0], [z.x1, z.y1], [z.x0, z.y1]])) return o.type === 'door' ? '擋到門片開啟' : '擋到通道開口'; }
  for (const q of items) if (q.id !== it.id && !isSoft(q) && q.model !== '#panel') { const pair = [M.kind, MODELS[q.model].kind].sort().join(); if (pair === 'chair,table') { if (sat(corners(it, -.17), corners(q, -.05))) return `與${MODELS[q.model].name}重疊`; } else if (sat(C, corners(q, -.015))) return `與${MODELS[q.model].name}重疊`; }
  return null;
}
let uid = 1; export const newId = () => 'i' + Date.now().toString(36) + (uid++).toString(36);
export const mk = (model, x, y, r = 0, o = {}) => ({ id: newId(), model, x, y, r, s: 1, room: 0, mats: {}, lock: false, ...o });
const pickKit = (st, kind) => STYLES[st].kit[kind]?.[0];
const LIV = { tv: 'media', floorLamp: 'lamp_floor', bookshelf: 'cabinet', shelf: 'shoe_cabinet', rug: 'rug', sofa: 'sofa_modern', coffee: 'coffee_stone', armchair: 'armchair', diningTable: 'table_dining', chair: 'chair_modern', pendant: 'pendant_disc', chandelier: 'pendant_disc' }, MINS = { media: .6, cabinet: .65, shoe_cabinet: .6, sofa_modern: .8, table_dining: .8 };
/** 自動配置（以現代風模型為底，再換成指定風格）。放不下的家具略過，不硬塞。 */
/** 斜角、多柱的臥室：最大矩形放不下床時，沿著牆逐點找得到的位置 */
function oddBedroom(plan, R) {
  const { m, gw, gh, solid, lab } = plan, B = [R.b.x0 * m, R.b.y0 * m, (R.b.x1 + 1) * m, (R.b.y1 + 1) * m], wall = (x, y) => { const i = Math.floor(x / m), j = Math.floor(y / m); return i < 0 || j < 0 || i >= gw || j >= gh || solid[j * gw + i] || lab[j * gw + i] < 1; }, out = [];
  const seek = (model, need) => { let best = null, bv = -1; for (let q = 0; q < 4; q++) { const r = q * Math.PI / 2, fx = Math.round(Math.sin(r)), fz = Math.round(Math.cos(r)), D = MODELS[model].d; for (let y = B[1]; y < B[3]; y += .08) for (let x = B[0]; x < B[2]; x += .08) { let n = 0; for (const u of [-.4, 0, .4]) if (wall(x - fx * (D[1] / 2 + .1) + fz * u * D[0], y - fz * (D[1] / 2 + .1) - fx * u * D[0])) n++; if (n < need) continue; let s = n; for (const e of [-1, 1]) if (wall(x + fz * e * (D[0] / 2 + .12), y - fx * e * (D[0] / 2 + .12))) s += .6; if (s <= bv) continue; const it = mk(model, x, y, r, { room: R.id }); if (!clash(plan, it, out)) { best = it; bv = s; } } } if (best) out.push(best); return best; };
  if (!seek('bed_double', 3)) seek('bed_single', 2); if (out.length) seek('wardrobe', 3) || seek('wardrobe_two', 3) || seek('nightstand', 3); return out;
}
export function autoLayout(plan, styleId, only) {
  let out = []; const doors = plan.openings.filter((o) => o.type !== 'window').map((o) => ({ ...o }));
  if (plan.house && !only) out = houseItems(plan.house, plan).filter((i, k, A) => { const bad = i.model !== '#panel' && clash(plan, i, A.slice(0, k)); if (bad && globalThis.DBG) console.log(plan.house.name, i.model, bad); return !bad; });
  else for (const R of plan.rooms) {
    if (only && R.id !== only) continue; let mine = [];
    if (R.type === 'bath') mine = fitBath(plan, R); else if (R.type === 'master' || R.type === 'bedroom') { mine = fitBedroom(plan, R, { slat: R.type === 'master' }); if (!mine.some((i) => MODELS[i.model]?.kind === 'bed')) mine = oddBedroom(plan, R); } else if (R.type === 'study') mine = fitBedroom(plan, R, { study: true }); else if (R.type === 'kitchen') mine = fitKitchen(plan, R);
    else if (R.type === 'studio') { mine = fitBedroom(plan, R); mine.push(...fitKitchen(plan, R).filter((i) => !clash(plan, i, mine))); }
    else for (const k of layoutRoom(R, {}, doors)) {
      const model = k.kind === 'plant' ? (R.area > 18 ? 'plant_olive' : 'plant_leafy') : LIV[k.kind]; if (!model) continue;
      const D = MODELS[model].d, it = mk(model, k.x, k.y, Math.atan2(k.fx, k.fy), { room: R.id }); it.s = k.kind === 'rug' ? Math.min(1, k.w / D[0], k.d / D[1]) : Math.min(1, Math.max(MINS[model] || .85, k.w / D[0]));
      if (['media', 'cabinet', 'shoe_cabinet'].includes(model)) { const g = (D[1] * it.s - k.d) / 2 + .03; it.x += k.fx * g; it.y += k.fy * g; }
      let ok = !clash(plan, it, mine); if (!ok) nudge: for (const st of [.05, .1, .16, .24, .34, .46]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const t = { ...it, x: it.x + a * st, y: it.y + b * st }; if (!clash(plan, t, mine)) { Object.assign(it, t); ok = true; break nudge; } } if (ok) mine.push(it);
    }
    out.push(...mine);
  }
  // 衣櫃前方不足 60 cm 時，優先拿掉擋在前面的床頭櫃與檯燈
  const wr = out.filter((i) => MODELS[i.model]?.kind === 'wardrobe'), hide = out.filter((n) => MODELS[n.model]?.kind === 'nightstand' && wr.some((w) => { const a = dimOf(w), b = dimOf(n), fx = Math.sin(w.r), fz = Math.cos(w.r), u = (n.x - w.x) * fx + (n.y - w.y) * fz, v = Math.abs((n.x - w.x) * fz - (n.y - w.y) * fx), t = Math.abs(Math.sin(n.r - w.r)) > .7, hd = t ? b[0] : b[1], hw = t ? b[1] : b[0]; return u > 0 && u - a[1] / 2 - hd / 2 < .6 && v < a[0] / 2 + hw / 2; }));
  const kept = out.filter((i) => !hide.some((h) => h === i || (MODELS[i.model]?.kind === 'tlamp' && Math.hypot(h.x - i.x, h.y - i.y) < .3)));
  const done = styleId === 'modern' ? kept : restyle(plan, kept, 'modern', styleId); return plan.house ? done : relax(plan, done);
}
/** 上傳圖的收尾：地毯縮到放得下；家具把通道擺窄時，先收掉次要家具。圖面本身就窄的地方不動 */
const SPARE = ['plant', 'lamp', 'bench', 'armchair', 'shoe', 'sideboard', 'cabinet', 'chair', 'coffee', 'nightstand', 'media', 'desk', 'table', 'wardrobe', 'sofa'];
export function relax(plan, items) {
  let L = items.flatMap((it) => { if (MODELS[it.model]?.kind !== 'rug' || !clash(plan, it, [])) return [it]; for (const k of [.92, .84, .76, .68, .6, .5]) for (const [a, b] of [[0, 0], [.12, 0], [-.12, 0], [0, .12], [0, -.12], [.25, 0], [-.25, 0], [0, .25], [0, -.25]]) { const t = { ...it, s: it.s * k, x: it.x + a, y: it.y + b }; if (!clash(plan, t, [])) return [t]; } return []; });
  const LIM = .6, w0 = new Map(aisles(plan, []).map((a) => [a.room, a.w])), bad = (I) => aisles(plan, I).filter((a) => a.w < LIM && a.w < (w0.get(a.room) ?? 0) - .02), cost = (B) => B.reduce((s, a) => s + LIM - a.w + .2, 0);
  for (let n = 0, B = bad(L); B.length && n < 8; n++) {
    const rank = (i) => SPARE.indexOf(MODELS[i.model]?.kind), c0 = cost(B), C = L.filter((i) => !i.lock && rank(i) >= 0).sort((a, b) => rank(a) - rank(b)); let hit = null;
    for (const i of C) { const I = L.filter((q) => q !== i), b = bad(I); if (cost(b) < c0 - .03) { hit = [I, b]; break; } }
    if (!hit) break; [L, B] = hit;
  }
  return L;
}
/** 換風格：同類家具依序試該風格的模型，放不下就試較小的；位置、朝向保留，已鎖定者不動 */
export function restyle(plan, items, from, to) {
  const kit = STYLES[to].kit, out = items.map((i) => i);
  items.forEach((it, n) => {
    if (it.lock) return; const M = MODELS[it.model], k = M?.kind, hist = { ...it.hist, [from]: { model: it.model, s: it.s, x: it.x, y: it.y, r: it.r, mats: it.mats } }, old = hist[to], rest = out.filter((q) => q.id !== it.id);
    const _p = it.hist?._p, still = _p && Math.hypot(_p[0] - it.x, _p[1] - it.y) + Math.abs(_p[2] - it.r) < 1e-6, fin = (t) => { out[n] = { ...t, hist: { ...hist, _p: [t.x, t.y, t.r] } }; };
    if (old && still && !clash(plan, { ...it, ...old }, rest)) return fin({ ...it, ...old });
    const cand = kit[k]; if (!cand || M.wall && MODELS[cand[0]].wall && it.dy && k === 'art' && cand[0] !== 'art') return fin({ ...it, mats: {} });
    const D = dimOf(it), bx = -Math.sin(it.r), by = -Math.cos(it.r); let best = null;
    const big = ['bed', 'vanity', 'wardrobe', 'media', 'nightstand', 'cabinet'].includes(k), fit = big ? cand.filter((m) => MODELS[m].d[0] <= D[0] * 1.1) : cand;
    for (const m of fit.length ? fit : cand) { const d = MODELS[m].d, fixed = ['table', 'coffee', 'chair', 'pendant', 'lamp', 'tlamp', 'plant', 'armchair', 'art', 'mirror'].includes(k), s = k === 'table' && D[0] < 1.45 && d[0] > 1.25 ? 0 : k === 'pendant' && it.s < 1 ? it.s : k === 'coffee' ? Math.min(1, D[0] / d[0] * 1.05) : k === 'armchair' || k === 'chair' ? Math.min(1, it.s) : 1; if (!s) continue;
      for (const sc of [s, s * .92, s * .85]) { const g = fixed ? 0 : (d[1] * sc - D[1]) / 2, t = { ...it, model: m, s: sc, mats: {}, hist, x: it.x - bx * g, y: it.y - by * g }; for (const e of [0, .1, -.1, .2, -.2, .32, -.32]) { const q = { ...t, x: t.x + by * -e, y: t.y + bx * e }; if (!clash(plan, q, rest) && (k !== 'sofa' || aisles(plan, [...rest, q]).every((a) => a.w >= .6))) { best = q; break; } } if (best) break; } if (best) break; }
    fin(best || { ...it, mats: {} });
  });
  return out;
}
/** 三種方案：0 留出活動空間、1 增加收納、2 居家辦公。都從基本配置重新計算。 */
export function scheme(plan, styleId, k) {
  let items = autoLayout(plan, 'modern'); const liv = plan.rooms.find((r) => ['livdin', 'living', 'studio'].includes(r.type)) || plan.rooms[0], beds = plan.rooms.filter((r) => r.type === 'bedroom').sort((a, b) => a.area - b.area), main = Math.max(...plan.rooms.map((r) => r.area));
  if (k === 0 && plan.area.gross < 110) items = items.filter((i) => MODELS[i.model]?.kind !== 'armchair' && i.model !== 'bench');
  if (k === 1) { let n = 0; for (const [R, ms, max] of [[liv, ['cabinet', 'sideboard', 'shoe_cabinet', 'shelf_iron'], 3], ...plan.rooms.filter((r) => r.type === 'entry').map((r) => [r, ['shoe_cabinet'], 1]), ...plan.rooms.filter((r) => ['master', 'bedroom'].includes(r.type)).map((r) => [r, ['wardrobe', 'wardrobe_two'], 1])]) { let c = 0; for (const m of ms) { if (c >= max) break; for (const Q of rectsOf(plan, R)) { const s = wallSpot(plan, m, R, items, .8, Q) || wallSpot(plan, m, R, items, .6, Q); if (s) { const t = [...items, s]; if (R !== liv || aisleOK(plan, items, t)) { items = t; c++; n++; break; } } } } } if (plan.area.gross < 110) items = items.filter((i) => MODELS[i.model]?.kind !== 'armchair'); }
  if (k === 2) { if (beds.length > 1) { const r = beds[0], q = fitBedroom(plan, r, { study: true }); items = [...items.filter((i) => i.room !== r.id), ...q]; } else { const its = items.filter((i) => MODELS[i.model]?.kind !== 'armchair'); let s = null, old = null; for (const m of ['desk', 'desk_oak']) { for (const R of [liv, ...beds]) { for (const Q of rectsOf(plan, R)) { s = wallSpot(plan, m, R, its, .8, Q); if (s) break; } if (s) break; } if (s) break; } if (!s && (old = its.find((i) => i.model === 'table_small'))) { const k = its.filter((i) => i !== old && MODELS[i.model]?.kind !== 'chair'); s = mk('desk_oak', old.x + Math.sin(old.r) * -.07, old.y + Math.cos(old.r) * -.07, old.r, { room: old.room }); its.length = 0; its.push(...k); } if (s) { const c = mk('chair_modern', s.x + Math.sin(s.r) * .62, s.y + Math.cos(s.r) * .62, s.r + Math.PI, { room: s.room }); items = [...its, s, ...(clash(plan, c, its) ? [] : [c])]; } } }
  return styleId === 'modern' ? items : restyle(plan, items, 'modern', styleId);
}
/** 把 L 形空間拆成數個矩形 */
export function rectsOf(plan, R) { const { gw, m } = plan, lab = Int32Array.from(plan.lab), out = []; for (let k = 0; k < 4; k++) { const q = maxRect(lab, gw, R.id, R.b); if (!q || q.w * m < .8 || q.h * m < .8) break; out.push({ x: q.x * m, y: q.y * m, w: q.w * m, h: q.h * m }); for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) lab[y * gw + x] = 0; } return out; }
/** 每格到最近障礙的距離（公尺）；含家具 */
export function clearance(plan, items) { const { gw, gh, m } = plan, D = new Float32Array(gw * gh); for (let i = 0; i < D.length; i++) D[i] = plan.solid[i] || plan.lab[i] < 1 ? 0 : 1e3; for (const it of items) { if (isSoft(it) || it.model === '#panel' || MODELS[it.model].kind === 'chair') continue; const C = corners(it, 0), xs = C.map((q) => q[0]), ys = C.map((q) => q[1]), f = footOf(it), c = Math.cos(it.r), s = Math.sin(it.r); for (let y = Math.max(0, Math.floor(Math.min(...ys) / m)); y <= Math.min(gh - 1, Math.max(...ys) / m); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs) / m)); x <= Math.min(gw - 1, Math.max(...xs) / m); x++) { const a = (x + .5) * m - it.x, b = (y + .5) * m - it.y; if (Math.abs(a * c - b * s) < f[0] / 2 && Math.abs(a * s + b * c) < f[1] / 2) D[y * gw + x] = 0; } }
  const Q = Math.SQRT2, st = (i, j, w) => { const v = D[j] + w; if (v < D[i]) D[i] = v; }; for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) { const i = y * gw + x; if (!D[i]) continue; st(i, i - 1, 1); st(i, i - gw, 1); st(i, i - gw - 1, Q); st(i, i - gw + 1, Q); } for (let y = gh - 2; y > 0; y--) for (let x = gw - 2; x > 0; x--) { const i = y * gw + x; if (!D[i]) continue; st(i, i + 1, 1); st(i, i + gw, 1); st(i, i + gw + 1, Q); st(i, i + gw - 1, Q); } for (let i = 0; i < D.length; i++) D[i] *= m; return D; }
/** 從大門到各房間：最寬路徑的最窄處（公尺）與位置 */
export function aisles(plan, items) { const { gw, gh, m } = plan, D = clearance(plan, items), best = new Float32Array(gw * gh), prev = new Int32Array(gw * gh).fill(-1), entry = plan.openings.find((o) => o.type === 'door' && !o.inner) || plan.openings.find((o) => o.type !== 'window' && o.type !== 'rail'); if (!entry) return []; const B = Array.from({ length: 64 }, () => []), key = (v) => Math.min(63, Math.floor(v / .025)), ex = Math.floor((entry.x0 + entry.x1) / 2 / m), ey = Math.floor((entry.y0 + entry.y1) / 2 / m), s0 = ey * gw + ex; for (const o of plan.openings) if (!['window', 'rail'].includes(o.type)) { const e = Math.round(.42 / m), h = Math.min(.6, o.len / 2); for (let y = o.gy0 - (o.hor ? e : 0); y <= o.gy1 + (o.hor ? e : 0); y++) for (let x = o.gx0 - (o.hor ? 0 : e); x <= o.gx1 + (o.hor ? 0 : e); x++) { const i = y * gw + x; if (D[i]) D[i] = Math.max(D[i], h); } } best[s0] = D[s0]; B[key(best[s0])].push(s0);
  for (let k = 63; k >= 0; k--) while (B[k].length) { const i = B[k].pop(); if (key(best[i]) !== k) continue; for (const j of [i - 1, i + 1, i - gw, i + gw]) { if (j < 0 || j >= D.length || !D[j]) continue; const v = Math.min(best[i], D[j]); if (v > best[j] + 1e-6) { best[j] = v; prev[j] = i; B[Math.min(k, key(v))].push(j); } } }
  return plan.rooms.filter((r) => !['none', 'balcony'].includes(r.type)).map((r) => { let g = -1; for (let i = 0; i < D.length; i++) if (plan.lab[i] === r.id && plan.open[i] < 0 && D[i] >= .28 && (g < 0 || best[i] > best[g])) g = i; if (g < 0 || !best[g]) return { room: r.id, w: 0, x: r.c.x, y: r.c.y }; let i = g, n = g; while (i >= 0) { if (D[i] < D[n] - 1e-4) n = i; i = prev[i]; } return { room: r.id, w: best[g] * 2, x: (n % gw + .5) * m, y: (Math.floor(n / gw) + .5) * m }; }); }
const aisleOK = (plan, a, b) => { const p = aisles(plan, a), q = aisles(plan, b); return q.every((v, i) => v.w >= .72 || v.w >= p[i].w - .06); };
