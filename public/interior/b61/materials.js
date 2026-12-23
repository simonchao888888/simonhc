// PBR 材質：先給平均色，紋理在背景 Worker 算好後換上（不擋住操作）
import * as T from '../vendor/three.bundle.js';
import { MATS, CATS, RESOF, sizeOf, avg, compute, rng } from './tex.js';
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
const texOf = (cv, size, srgb, an) => { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / size, 1 / size); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = an; return t; };
const mcache = new Map();
/** 帶頂點色（烘焙 AO）的幾何用這個版本；貼圖共用，建築網格沒有頂點色，仍用原材質 */
const aoVer = (k, base) => { k = 'ao:' + k; if (!mcache.has(k)) { const o = base.clone(); o.name = base.name; o.vertexColors = true; mcache.set(k, o); } return mcache.get(k); };
export function pbr(id, ao) {
  if (ao) return aoVer(id, pbr(id));
  if (mcache.has(id)) return mcache.get(id);
  const s = MATS[id], m = maps(id), p = { map: texOf(m.canvas, m.size, true, 8), normalMap: texOf(m.normal, m.size, false, 8), roughness: Math.min(1, s.r * 1.1), metalness: s.metal || 0, aoMapIntensity: .9 }; p.aoMap = p.roughnessMap = texOf(m.orm, m.size, false, 4); if (!m.ready) m.tex.push([p.map, 'canvas'], [p.normalMap, 'normal'], [p.aoMap, 'orm']);
  let o; if (s.sheen) o = new T.MeshPhysicalMaterial({ ...p, sheen: s.kind === 'velvet' ? .9 : .35, sheenRoughness: s.kind === 'velvet' ? .35 : .7, sheenColor: new T.Color(s.sheen).multiplyScalar(.6) }); else o = new T.MeshStandardMaterial(p);
  o.name = id; mcache.set(id, o); return o;
}
// 固定材質（不供選擇的零件）
const FIX = {
  dark: { color: '#2a2623', roughness: .6 }, metal: { color: '#8f9294', roughness: .28, metalness: 1 }, steel: { color: '#a9acae', roughness: .34, metalness: .9 }, brass: { color: '#b08a55', roughness: .32, metalness: 1 }, iron: { color: '#2b2a29', roughness: .5, metalness: .7 },
  paper: { color: '#efe9dd', roughness: .9 }, linen: { color: '#cfc4b2', roughness: .95 }, accent: { color: '#7a4b36', roughness: .8 }, ceramic: { color: '#d8cbb8', roughness: .62 }, porcelain: { color: '#f3f2ee', roughness: .14 }, bark: { color: '#5d4a38', roughness: .95 }, soil: { color: '#33271e', roughness: 1 },
  leaf: { color: '#66734a', roughness: .62, side: T.DoubleSide }, screen: { color: '#0b0d0f', roughness: .12 }, mirror: { color: '#dfe4e6', roughness: .03, metalness: 1 }, lacquer: { color: '#ddd5c8', roughness: .42 }, frame: { color: '#2f2c2a', roughness: .42, metalness: .5 },
  light: { color: '#fff3dc', emissive: '#ffe3bb', emissiveIntensity: 2, roughness: .6 }, paperlight: { color: '#f8efdd', emissive: '#ffe6c2', emissiveIntensity: .5, roughness: .95, side: T.DoubleSide }, shade: { color: '#efe4d0', emissive: '#ffe6c2', emissiveIntensity: .3, roughness: .95, side: T.DoubleSide },
  leather: { color: '#6b4630', roughness: .45 }, cord: { color: '#bfa67c', roughness: .95 }, glasspot: { color: '#c9d6d2', roughness: .06, transparent: true, opacity: .55 }, basin: { color: '#7c7a75', roughness: .3, metalness: .5 }, tray: { color: '#cfc7ba', roughness: .5 },
  curtain: { color: '#e6dccb', roughness: .97, side: T.DoubleSide }, oldlam: { color: '#a9855c', roughness: .55 }, oldmetal: { color: '#8d8f8c', roughness: .5, metalness: .75 }, oldporc: { color: '#ddd8c4', roughness: .3 }, yellowed: { color: '#d8cba8', roughness: .55 }, cardb: { color: '#a88a62', roughness: .95 },
  sheer: { color: '#fbf6ec', roughness: 1, transparent: true, opacity: .62, side: T.DoubleSide, depthWrite: false }, glass: { color: '#e6f0f2', roughness: .03, metalness: 0, transparent: true, opacity: .13, depthWrite: false },
};
export const LIT = ['light', 'paperlight', 'shade'];
export function fixed(n, ao) { if (ao && !LIT.includes(n)) return aoVer('fix:' + n, fixed(n)); const k = 'fix:' + n; if (mcache.has(k)) return mcache.get(k); let o; if (n.startsWith('canvas')) o = new T.MeshStandardMaterial({ map: artTex(n), roughness: .95 }); else o = new T.MeshStandardMaterial(FIX[n] || FIX.linen); o.name = n; mcache.set(k, o); return o; }
export function litLevel(on) { for (const n of LIT) fixed(n).emissiveIntensity = on ? { light: 9, paperlight: 1.6, shade: 1.5 }[n] : { light: 1, paperlight: .12, shade: .08 }[n]; }
function artTex(n) { // 原創抽象畫：1 色塊、2 弧線、3 枝條
  const W = { canvas: [.95, 1.25], canvas2: [.9, .9], canvas3: [.45, .65] }[n], c = document.createElement('canvas'); c.width = 400; c.height = Math.round(400 * W[1] / W[0]); const h = c.height, x = c.getContext('2d'), r = rng(n === 'canvas' ? 11 : n === 'canvas2' ? 5 : 23); x.fillStyle = '#dcd1be'; x.fillRect(0, 0, 400, h);
  if (n === 'canvas') for (const [a, b, w, k, f] of [[0, 0, 190, 150, '#c4b49c'], [190, 30, 210, 190, '#b09a7f'], [40, 150, 210, 170, '#e7ddcc'], [250, 220, 150, 170, '#8b7058'], [0, 320, 170, 210, '#a48d73'], [170, 330, 120, 200, '#cdbfa9'], [290, 390, 110, 140, '#e2d6c2']]) { x.fillStyle = f; x.beginPath(); x.moveTo(a + r() * 9, b + r() * 9); x.lineTo(a + w + r() * 9, b + r() * 9); x.lineTo(a + w + r() * 9, b + k + r() * 9); x.lineTo(a + r() * 9, b + k + r() * 9); x.fill(); }
  else if (n === 'canvas2') { for (const [a, b, q, f] of [[150, 260, 150, '#b99f7f'], [270, 210, 105, '#8a6f58'], [120, 150, 62, '#c9b79c']]) { x.fillStyle = f; x.beginPath(); x.ellipse(a, b, q, q * .86, .3, 0, 7); x.fill(); } x.strokeStyle = '#4d3f34'; x.lineWidth = 3; x.beginPath(); x.moveTo(40, 330); x.bezierCurveTo(130, 60, 250, 380, 370, 70); x.stroke(); }
  else { x.lineCap = 'round'; const br = (a, b, t, l, w) => { if (l < 12) return; const p = a + Math.cos(t) * l, q = b + Math.sin(t) * l; x.strokeStyle = '#5b4a3b'; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(p, q); x.stroke(); x.fillStyle = r() > .5 ? '#a08a70' : '#c2ad8f'; if (l < 60) { x.beginPath(); x.ellipse(p, q, 9, 4, t, 0, 7); x.fill(); } br(p, q, t - .2 - r() * .35, l * .78, w * .75); br(p, q, t + .2 + r() * .35, l * .7, w * .75); }; br(120, h - 40, -1.25, 130, 6); }
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() > .5 ? '255,250,240' : '60,45,30'},.07)`; x.fillRect(r() * 400, r() * h, 1 + r() * 14, 1); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / W[0], 1 / W[1]); return t;
}
export function disposeAll() { for (const m of mcache.values()) { for (const k of ['map', 'normalMap']) m[k]?.dispose(); m.dispose(); } mcache.clear(); }
