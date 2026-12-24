// 材質紋理：先給平均色，在背景 Worker 算好後換上。不依賴 3D 引擎，首頁與 2D 圖可以單獨用
import { MATS, CATS, RESOF, sizeOf, avg, compute } from './tex.js';
export { MATS, CATS };
const cache = new Map(), subs = new Set(); let RES = 1, pool = null, next = 0, pending = 0; const waits = [];
export const setTexScale = (s) => { RES = s; };
export const onTex = (f) => { subs.add(f); };
export const texReady = () => (pending ? new Promise((r) => waits.push(r)) : Promise.resolve());
function workers() { if (pool) return pool; pool = []; const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)); try { for (let i = 0; i < n; i++) { const w = new Worker(new URL('./texw.js', import.meta.url), { type: 'module' }); w.ok = false; w.jobs = new Set(); w.onmessage = (e) => { if (e.data.hello) { w.ok = true; return; } w.jobs.delete(e.data.id); fill(e.data); }; w.onerror = () => dead(w); pool.push(w); } setTimeout(() => pool.forEach((w) => w.ok || dead(w)), 5000); } catch { pool = []; } return pool; }
function dead(w) { if (w.dead) return; w.dead = true; pool = pool.filter((q) => q !== w); w.terminate(); for (const id of w.jobs) local(id); }
const later = []; let lt = 0; function local(id) { later.push(id); if (!lt) lt = setTimeout(function go() { const i = later.shift(); if (i) { const N = cache.get(i).N; fill({ id: i, N, ...compute(i, N) }); } lt = later.length ? setTimeout(go, 8) : 0; }, 0); }
const cv = (px, N) => { const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d').putImageData(new ImageData(px, N, N), 0, 0); return c; };
const flat = (rgb) => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.fillStyle = `rgb(${rgb})`; x.fillRect(0, 0, 4, 4); return c; };
function fill({ id, N, C, D, O }) { const o = cache.get(id); if (o.ready) return; o.canvas = cv(C, N); o.normal = cv(D, N); o.orm = cv(O, N); o.ready = true; for (const [t, k] of o.tex) { t.dispose(); t.image = o[k]; t.needsUpdate = true; } pending--; subs.forEach((f) => f(id)); if (!pending) while (waits.length) waits.pop()(); }
export function maps(id) {
  if (cache.has(id)) return cache.get(id); const N = Math.max(256, Math.round(RESOF(id) * RES)), o = { canvas: flat(avg(id)), normal: flat([128, 128, 255]), orm: flat([255, 235, 255]), size: sizeOf(id), N, tex: [], ready: false }; cache.set(id, o); pending++;
  const p = workers(); if (p.length) { const w = p[next++ % p.length]; w.jobs.add(id); w.postMessage({ id, N }); } else local(id); return o;
}
export function swatch(id, px = 96) { // 材質預覽：實際紋理裁切
  const s = MATS[id], m = maps(id), c = document.createElement('canvas'); c.width = c.height = px; const show = { floor: 1.2, wall: 1.2, wood: .5, fabric: .09, leather: .3, stone: .7, rug: .3, metal: .3 }[s.cat], q = Math.min(1, show / m.size) * m.canvas.width; c.getContext('2d').drawImage(m.canvas, 0, 0, q, q, 0, 0, px, px); return c;
}
