// 平面模型：由辨識結果推導開口（窗／門／待確認）、碰撞、自動配置。單位一律公尺。
import { analyze, dilate } from './detect.js';
import { layoutRoom } from './layout.js';
import { MODELS, STYLES } from './catalog.js';

export function buildPlan(src, opt, over = {}) {
  const A = analyze(src, { autoThr: true, thr: 128, open: 2, fill: 0, gap: 2, useThin: true, ...opt });
  if (!A.rooms.length) throw new Error('沒有辨識到封閉的房間');
  const { gw, gh, m, walls, lab } = A, plan = { ...A, over };
  for (const r of A.rooms) if (over.types?.[r.id]) r.type = over.types[r.id];
  plan.openings = findOpenings(A);
  for (const o of plan.openings) { const v = over.openings?.[o.key]; if (v) Object.assign(o, v, { confirmed: true }); }
  plan.openings = plan.openings.filter((o) => { if (o.type !== 'wall') return true; for (let y = o.gy0; y <= o.gy1; y++) for (let x = o.gx0; x <= o.gx1; x++) walls[y * gw + x] = 1; return false; });
  plan.open = new Int16Array(gw * gh).fill(-1); plan.solid = Uint8Array.from(walls); plan.lab = Int32Array.from(lab);
  plan.openings.forEach((o, i) => { for (let y = o.gy0; y <= o.gy1; y++) for (let x = o.gx0; x <= o.gx1; x++) { const j = y * gw + x; plan.open[j] = i; if (o.type === 'window') plan.solid[j] = 1; plan.lab[j] = o.a >= 1 ? o.a : o.b; } });
  plan.walk = dilate(plan.solid, gw, gh, Math.round(.22 / m));
  const wc = walls.reduce((s, v) => s + v, 0), net = A.rooms.reduce((s, r) => s + r.area, 0); let inside = 0; for (let i = 0; i < lab.length; i++) if (lab[i] >= 1 || walls[i]) inside++;
  plan.area = { gross: inside * m * m, net, wall: wc * m * m }; plan.area.other = Math.max(0, plan.area.gross - net);
  const b = A.bounds; plan.box = { x0: b.x0 * m, y0: b.y0 * m, x1: (b.x1 + 1) * m, y1: (b.y1 + 1) * m }; plan.cx = (plan.box.x0 + plan.box.x1) / 2; plan.cy = (plan.box.y0 + plan.box.y1) / 2;
  for (const r of plan.rooms) { let sx = 0, sy = 0; r.c = { x: r.rect.x + r.rect.w / 2, y: r.rect.y + r.rect.h / 2 }; }
  return plan;
}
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
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const a = (i / nx - .5) * (f[0] - .04), b = (j / ny - .5) * (f[1] - .04), x = it.x + a * c + b * s, y = it.y - a * s + b * c, g = Math.floor(y / plan.m) * plan.gw + Math.floor(x / plan.m); if (plan.lab[g] === undefined || plan.lab[g] === -1) return '超出室內範圍'; if (!M?.wall && plan.solid[g] && !(M?.flat)) return '碰到牆面'; if (plan.lab[g] >= 1) ids.add(plan.lab[g]); }
  if (isSoft(it)) return null;
  for (const o of plan.openings) { const z = swing(o) || (o.type !== 'window' && { x0: o.x0 - (o.hor ? 0 : .5), x1: o.x1 + (o.hor ? 0 : .5), y0: o.y0 - (o.hor ? .5 : 0), y1: o.y1 + (o.hor ? .5 : 0) }); if (z && sat(C, [[z.x0, z.y0], [z.x1, z.y0], [z.x1, z.y1], [z.x0, z.y1]])) return o.type === 'door' ? '擋到門片開啟' : '擋到通道開口'; }
  for (const q of items) if (q.id !== it.id && !isSoft(q) && q.model !== '#panel') { const pair = [M.kind, MODELS[q.model].kind].sort().join(); if (pair === 'chair,table') { if (sat(corners(it, -.17), corners(q, -.05))) return `與${MODELS[q.model].name}重疊`; } else if (sat(C, corners(q, -.015))) return `與${MODELS[q.model].name}重疊`; }
  return null;
}
let uid = 1; export const newId = () => 'i' + Date.now().toString(36) + (uid++).toString(36);
export const mk = (model, x, y, r = 0, o = {}) => ({ id: newId(), model, x, y, r, s: 1, room: 0, mats: {}, lock: false, ...o });
const MAP = { tv: 'media', floorLamp: 'lamp_floor', counter: 'kitchen_run', bookshelf: 'cabinet', shelf: 'shoe_cabinet', island: 'sideboard', fridge: 'fridge', nightstand: 'nightstand', wardrobe: 'wardrobe', desk: 'desk', toilet: 'toilet', vanity: 'vanity', shower: 'shower', tub: 'tub', rug: 'rug' };
const MINS = { kitchen_run: .7, wardrobe: .55, media: .6, cabinet: .65, shoe_cabinet: .6, sofa_modern: .8, sideboard: .8 };
/** 自動配置；st 為風格。放不下的家具略過，不硬塞。 */
export function autoLayout(plan, styleId, only) {
  const kit = STYLES[styleId].kit, out = [], doors = plan.openings.filter((o) => o.type !== 'window').map((o) => ({ ...o }));
  for (const R of plan.rooms) {
    if (only && R.id !== only) continue; const raw = layoutRoom(R, {}, doors), mine = [];
    for (const k of raw) {
      let model = k.kind === 'bed' ? (k.w >= 1.7 ? 'bed' : 'bed_double') : k.kind === 'diningTable' ? kit.table : k.kind === 'chandelier' ? kit.pendant : k.kind === 'plant' ? (R.area > 18 ? 'plant_olive' : 'plant_leafy') : MAP[k.kind] || kit[k.kind]; if (!model) continue;
      const D = MODELS[model].d, it = mk(model, k.x, k.y, Math.atan2(k.fx, k.fy), { room: R.id }); if (k.kind !== 'rug') it.s = Math.min(1, Math.max(MINS[model] || .85, k.w / D[0])); else it.s = Math.min(1, k.w / D[0], k.d / D[1]);
      if (['kitchen_run', 'media', 'wardrobe', 'cabinet', 'shoe_cabinet', 'vanity', 'bed', 'bed_double', 'nightstand', 'toilet', 'desk', 'sofa'].includes(model)) { const g = (D[1] * it.s - k.d) / 2 + .03; it.x += k.fx * g; it.y += k.fy * g; }
      const all = [...out, ...mine]; let ok = !clash(plan, it, all);
      if (!ok) nudge: for (const st of [.05, .1, .16, .24, .34, .46]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const t = { ...it, x: it.x + a * st, y: it.y + b * st }; if (!clash(plan, t, all)) { Object.assign(it, t); ok = true; break nudge; } }
      if (ok) mine.push(it);
    }
    const ns = mine.filter((i) => i.model === 'nightstand'); for (const n of ns) mine.push(mk('lamp_table', n.x, n.y, 0, { room: R.id })); out.push(...mine);
  }
  return out;
}
/** 示範屋客餐廳：人工編排 */
export function demoLiving(plan, styleId) {
  const k = STYLES[styleId].kit, ox = plan.box.x0 + .1, oy = plan.box.y0 + .1, room = plan.rooms.find((r) => r.type === 'livdin').id, I = (m, x, y, r = 0, o = {}) => mk(m, ox + x, oy + y, r, { room, ...o });
  const t = [7.75, 6.75], L = [I('#panel', 1.68, 4.095, 0, { w: 3.18, h: 2.52 }), I('art', 1.72, 4.15, 0, { s: .92 }), I('rug', 1.95, 6.25, 0, { s: 1 }), ...(styleId === 'modern' ? [I('sofa_chaise', 1.62, 5.06, 0), I(k.coffee, 1.32, 6.72, 0), I(k.armchair, .98, 8.0, Math.PI - .22), I(k.armchair, 2.3, 8.05, Math.PI + .3)] : [I(k.sofa, 1.72, styleId === 'french' ? 4.9 : 4.78, 0), I(k.coffee, 1.75, 6.4, 0), I(k.armchair, 1.02, 7.72, Math.PI - .28), I(k.armchair, 2.45, 7.78, Math.PI + .28)]), I('lamp_floor', 3.5, 5.35, 0),
    I(k.table, ...t, 0), I(k.pendant, ...t, 0), I('rug', t[0], t[1], 0, { s: 1 }), I('cabinet', 7.72, 9.69, Math.PI), I('cabinet', 9.52, 9.69, Math.PI), I('plant_olive', .55, 9.3, 1, {}), I('plant_leafy', 10.75, 9.2, 0)];
  const round = k.table === 'table_round';
  if (round) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .3; L.push(I(k.chair, t[0] + Math.sin(a) * .82, t[1] + Math.cos(a) * .82, a + Math.PI)); }
  else for (const x of [-.55, 0, .55]) L.push(I(k.chair, t[0] + x, t[1] - .66, 0), I(k.chair, t[0] + x, t[1] + .66, Math.PI));
  return L;
}
/** 換風格：同類家具換成該風格的模型，位置、朝向保留；已鎖定者不動 */
export function restyle(items, from, to) {
  const b = STYLES[to].kit;
  return items.map((it) => { if (it.lock) return it; const k = MODELS[it.model]?.kind, hist = { ...it.hist, [from]: { model: it.model, s: it.s, mats: it.mats } }, old = hist[to]; if (old) return { ...it, ...old, hist }; const m = b[k] || it.model, s = m === it.model ? it.s : Math.min(1.1, Math.max(.85, MODELS[it.model].d[0] * it.s / MODELS[m].d[0])); return { ...it, model: m, s, mats: {}, hist }; });
}
