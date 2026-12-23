// 空間健檢：全部由實際幾何計算。門檻是常用經驗值，不是法規。
import { MODELS } from './catalog.js';
import { clash, dimOf, corners, isSoft, aisles, clearance } from './plan.js';
const STORE = ['cabinet', 'sideboard', 'shoe', 'wardrobe', 'media', 'nightstand'], TALL = ['cabinet', 'wardrobe', 'k_tall', 'fridge'];
const inside = (i, x, y) => { const d = dimOf(i), c = Math.cos(i.r), s = Math.sin(i.r), a = x - i.x, b = y - i.y; return Math.abs(a * c - b * s) < d[0] / 2 && Math.abs(a * s + b * c) < d[1] / 2; };
/** 從家具某側往外量到牆或下一件家具的淨距；side 0 前、1 右、-1 左 */
export function gap(plan, items, it, side = 0, skip = () => false, max = 2) {
  const d = dimOf(it), c = Math.cos(it.r), s = Math.sin(it.r), f = [s, c], r = [c, -s], dir = side ? r.map((v) => v * side) : f, lat = side ? f : r, h = side ? d[0] / 2 : d[1] / 2, w = side ? d[1] : d[0]; let best = max;
  const obs = items.filter((q) => q.id !== it.id && q.model !== '#panel' && !isSoft(q) && !skip(MODELS[q.model]));
  for (const u of [-.35, -.12, .12, .35]) for (let t = .03; t < best; t += .03) { const x = it.x + dir[0] * (h + t) + lat[0] * u * w, y = it.y + dir[1] * (h + t) + lat[1] * u * w, i = Math.floor(y / plan.m) * plan.gw + Math.floor(x / plan.m); if (plan.walls[i] || plan.solid[i] || obs.some((q) => inside(q, x, y))) { best = t; break; } }
  return { w: best, x: it.x + dir[0] * (h + best / 2), y: it.y + dir[1] * (h + best / 2) };
}
export function stats(plan, items) { const D = clearance(plan, items); let n = 0, use = 0, tot = 0; const out = new Set(plan.rooms.filter((r) => r.type === 'balcony' || r.type === 'none').map((r) => r.id)); for (let i = 0; i < D.length; i++) { if (plan.lab[i] < 1 || out.has(plan.lab[i])) continue; tot++; if (D[i] > 0) n++; if (D[i] >= .3) use++; } const store = items.filter((i) => STORE.includes(MODELS[i.model]?.kind)).reduce((s, i) => { const d = dimOf(i); return { w: s.w + d[0], v: s.v + d[0] * d[1] * (MODELS[i.model].kind === 'media' ? .45 : d[2]) }; }, { w: 0, v: 0 }), A = aisles(plan, items).filter((a) => a.w > 0); return { free: n * plan.m ** 2, use: use * plan.m ** 2, total: tot * plan.m ** 2, store, aisle: A.length ? Math.min(...A.map((a) => a.w)) : 0 }; }
export function health(plan, items, name) {
  const out = [], cm = (v) => Math.round(v * 100) + ' cm', add = (level, title, text, p) => out.push({ level, title, text, x: p.x, y: p.y, id: p.id }), nm = (i) => MODELS[i.model].name, room = (id) => name(id);
  for (const it of items) { if (it.model === '#panel') continue; const c = clash(plan, it, items); if (c) add('bad', `${nm(it)}需要移動`, c + '。', it); }
  for (const a of aisles(plan, items)) { if (!a.w) add('bad', `${room(a.room)}走不進去`, '從大門到這裡的動線被家具或牆擋住。', a); else if (a.w < .6) add('bad', `往${room(a.room)}的通道太窄`, `最窄處約 ${cm(a.w)}，建議至少 75 cm。`, a); else if (a.w < .68) add('warn', `往${room(a.room)}的通道偏窄`, `最窄處約 ${cm(a.w)}，建議至少 75 cm。`, a); }
  for (const it of items) {
    const k = MODELS[it.model]?.kind; if (!k) continue;
    if (k === 'bed') { const n = (m) => m.kind === 'nightstand', L = gap(plan, items, it, -1, n), R = gap(plan, items, it, 1, n), b = L.w > R.w ? L : R, F = gap(plan, items, it, 0); if (b.w < .5) add('warn', `${nm(it)}兩側都不好下床`, `較寬的一側只有 ${cm(b.w)}，建議 60 cm 以上。`, b); if (F.w < .5 && Math.max(L.w, R.w) < .7) add('warn', '床尾通道偏窄', `床尾淨距 ${cm(F.w)}。`, F); }
    if (k === 'sofa') { const g = gap(plan, items, it, 0, (m) => m.kind !== 'coffee'); if (g.w < .28) add('warn', '沙發離茶几太近', `目前 ${cm(g.w)}，建議 35 到 45 cm 才好起身。`, g); }
    if (['wardrobe', 'cabinet', 'sideboard', 'shoe', 'fridge'].includes(k)) { const g = gap(plan, items, it, 0, (m) => m.kind === 'chair'); if (g.w < .6) add(g.w < .45 ? 'bad' : 'warn', `${nm(it)}前方太窄`, `櫃前淨距 ${cm(g.w)}，開門拿取建議 75 cm 以上。`, g); }
    if (/^k_(sink|hob)/.test(k)) { const g = gap(plan, items, it, 0); if (g.w < .75) add('warn', '廚具前操作空間不足', `目前 ${cm(g.w)}，建議 80 cm 以上。`, g); }
    if (k === 'toilet') { const g = gap(plan, items, it, 0); if (g.w < .5) add('warn', '馬桶前方空間偏小', `目前 ${cm(g.w)}，建議 60 cm 以上。`, g); }
    if (TALL.includes(k)) for (const o of plan.openings) if (o.type === 'window') { const x = (o.x0 + o.x1) / 2, y = (o.y0 + o.y1) / 2; if (corners(it, .1).some(([a, b]) => a > o.x0 - .3 && a < o.x1 + .3 && b > o.y0 - .3 && b < o.y1 + .3) && [0, .25, -.25].some((u) => inside({ ...it, s: it.s * 1.35 }, x + (o.hor ? u * o.len : 0), y + (o.hor ? 0 : u * o.len)))) { add('warn', `${nm(it)}擋到窗戶`, '會影響採光與通風。', it); break; } }
  }
  const rank = { bad: 0, warn: 1 }; return out.sort((a, b) => rank[a.level] - rank[b.level]).slice(0, 12);
}
