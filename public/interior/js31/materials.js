// PBR 材質：程序產生的可無縫貼圖，尺寸以公尺計（模型 UV 1 = 1 m）。
import * as T from '../vendor/three.bundle.js';

// kind 決定紋理；size = 貼圖涵蓋的實際公尺數
export const MATS = {
  // 地板
  'oak-plank':   { cat: 'floor', name: '淺橡木地板', kind: 'plank', c: ['#a8906f', '#c6b08e'], r: .5 },
  'walnut-plank':{ cat: 'floor', name: '胡桃木地板', kind: 'plank', c: ['#5b3f2c', '#86624a'], r: .45 },
  'greige-plank':{ cat: 'floor', name: '灰橡木地板', kind: 'plank', c: ['#86735f', '#ab9780'], r: .5 },
  'rustic-plank':{ cat: 'floor', name: '仿舊實木地板', kind: 'plank', c: ['#6b4d37', '#967355'], r: .62, knots: 1 },
  'oak-herring': { cat: 'floor', name: '橡木人字拼', kind: 'herring', c: ['#8f7558', '#b39a78'], r: .45 },
  'travertine-tile': { cat: 'floor', name: '洞石大板磚', kind: 'slab', c: ['#cbbba3', '#e0d4c0'], r: .32, tile: .9 },
  'stone-tile':  { cat: 'floor', name: '灰石紋磚', kind: 'slab', c: ['#a3a19c', '#bcbab4'], r: .4, tile: .6 },
  'marble-tile': { cat: 'floor', name: '白大理石磚', kind: 'marble', c: ['#a9a49c', '#efebe4'], r: .18, tile: .6 },
  'terracotta':  { cat: 'floor', name: '手工陶磚', kind: 'cotta', c: ['#96644a', '#ba8a6b'], r: .7, tile: .3 },
  'tatami':      { cat: 'floor', name: '榻榻米', kind: 'tatami', c: ['#b1a76d', '#cbc18a'], r: .85 },
  // 牆面
  'warm-white':  { cat: 'wall', name: '暖白乳膠漆', kind: 'plaster', c: ['#ebe6dc', '#f1ece3'], r: .9 },
  'greige-wall': { cat: 'wall', name: '灰米色塗料', kind: 'plaster', c: ['#cabfae', '#d6ccbc'], r: .9 },
  'limewash':    { cat: 'wall', name: '礦物石灰塗料', kind: 'lime', c: ['#c3b5a1', '#dfd4c3'], r: .95 },
  'cream-wall':  { cat: 'wall', name: '奶油白', kind: 'plaster', c: ['#e9e0cf', '#f0e8d9'], r: .9 },
  'sage-wall':   { cat: 'wall', name: '鼠尾草綠', kind: 'plaster', c: ['#a3aa8f', '#b1b79d'], r: .9 },
  'navy-wall':   { cat: 'wall', name: '深藍霧面', kind: 'plaster', c: ['#26394a', '#2d4254'], r: .85 },
  // 木作
  'walnut':      { cat: 'wood', name: '胡桃木', kind: 'wood', c: ['#4b3728', '#7b6049'], r: .48 },
  'oak':         { cat: 'wood', name: '白橡木', kind: 'wood', c: ['#a48a68', '#c9b392'], r: .55 },
  'smoked-oak':  { cat: 'wood', name: '煙燻橡木', kind: 'wood', c: ['#2f2621', '#4c3f36'], r: .5 },
  'pine':        { cat: 'wood', name: '蜜色松木', kind: 'wood', c: ['#7d6146', '#a5876a'], r: .58 },
  'white-wood':  { cat: 'wood', name: '象牙白木作', kind: 'plaster', c: ['#e9e1d2', '#efe8da'], r: .45 },
  // 布料
  'boucle':      { cat: 'fabric', name: '米白圈絨', kind: 'boucle', c: ['#b3a48e', '#d8ccb9'], r: 1, sheen: '#fff4e2' },
  'linen-sand':  { cat: 'fabric', name: '沙色亞麻', kind: 'weave', c: ['#a8957a', '#cbbba2'], r: .95 },
  'linen-white': { cat: 'fabric', name: '棉麻白', kind: 'weave', c: ['#ddd5c7', '#f3eee4'], r: .95 },
  'grey-weave':  { cat: 'fabric', name: '石墨灰織紋', kind: 'weave', c: ['#54565a', '#7b7d80'], r: .95 },
  'velvet-rose': { cat: 'fabric', name: '乾燥玫瑰絲絨', kind: 'velvet', c: ['#80564e', '#9f756b'], r: .8, sheen: '#ffc9b8' },
  'velvet-navy': { cat: 'fabric', name: '深海藍絲絨', kind: 'velvet', c: ['#1d3047', '#2a415c'], r: .8, sheen: '#a9c4e8' },
  'sage-cotton': { cat: 'fabric', name: '鼠尾草棉布', kind: 'weave', c: ['#747a65', '#979c85'], r: .95 },
  'moss':        { cat: 'fabric', name: '苔綠棉布', kind: 'weave', c: ['#59603f', '#7a8159'], r: .95 },
  'cocoa':       { cat: 'fabric', name: '可可棕絨布', kind: 'velvet', c: ['#5b4333', '#735742'], r: .85, sheen: '#e8c9ab' },
  'rust':        { cat: 'fabric', name: '磚紅棉布', kind: 'weave', c: ['#844d39', '#a56d55'], r: .95 },
  'plaid':       { cat: 'fabric', name: '紅格紋', kind: 'plaid', c: ['#85503d', '#ddd2bf'], r: .95 },
  'knit':        { cat: 'fabric', name: '粗針織毯', kind: 'knit', c: ['#8f7a60', '#c2ad90'], r: 1 },
  // 石材
  'travertine':  { cat: 'stone', name: '羅馬洞石', kind: 'traver', c: ['#ac9a7f', '#d0c2ab'], r: .42 },
  'marble':      { cat: 'stone', name: '卡拉拉白', kind: 'marble', c: ['#a9a49c', '#f0ece6'], r: .16 },
  'slate':       { cat: 'stone', name: '深灰板岩', kind: 'lime', c: ['#34373a', '#4d5053'], r: .55 },
  // 地毯
  'rug-ivory':   { cat: 'rug', name: '米色手織', kind: 'rug', c: ['#a8967b', '#d9ccb6'], r: 1 },
  'rug-grey':    { cat: 'rug', name: '灰階手織', kind: 'rug', c: ['#74716c', '#aeaaa3'], r: 1 },
  'rug-plaid':   { cat: 'rug', name: '鄉村格紋', kind: 'plaid', c: ['#85594a', '#d2c5ae'], r: 1, size: .9 },
  'rug-rose':    { cat: 'rug', name: '霧玫瑰', kind: 'rug', c: ['#96796f', '#cbb4a9'], r: 1 },
};
export const CATS = { floor: '地板', wall: '牆面', wood: '木作', fabric: '布料', stone: '石材', rug: '地毯' };

// ── 週期性雜訊 ──
function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TAB = new Float32Array(65536); { const r = rng(42); for (let i = 0; i < 65536; i++) TAB[i] = r(); }
function vn(x, y, px, py, sd = 0) {
  let xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => TAB[((((a % px) + px) % px) * 131 + (((b % py) + py) % py) * 7919 + sd * 5147) & 65535];
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
}
const fbm = (x, y, px, py, sd, o = 3) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, px, py, sd + i); n += a; a *= .5; x *= 2; y *= 2; px *= 2; py *= 2; } return s / n; };
const frac = (v) => v - Math.floor(v), cl = (v) => Math.max(0, Math.min(1, v));
// 回傳 [顏色混合 0-1, 高度 0-1, 明暗乘數]；u,v ∈ 0..1
function woodAt(u, v, sd) { const w = fbm(u * 3, v * 7, 3, 7, sd, 2), g = Math.sin((v * 22 + w * 6) * 6.283) * .5 + .5, f = vn(u * 14, v * 260, 14, 260, sd + 9), p = vn(u * 40, v * 330, 40, 330, sd + 4); return [cl(.18 + .42 * w + .22 * g * w + .3 * f - (p > .86 ? .28 : 0)), .5 + .25 * f - (p > .86 ? .35 : 0), 1]; }
const K = {
  wood: { size: 1.4, f: (u, v) => woodAt(u, v, 1) },
  plank: { size: 2.4, res: 1024, f: (u, v, s) => { const rows = 15, r = Math.floor(v * rows), off = TAB[r * 97 + 3], uu = frac(u + off) * 2, n = Math.floor(uu), id = r * 31 + n * 7; let [m, h] = woodAt(frac(u + TAB[id]), frac(v * .8 + TAB[id + 50]), 1); const ev = Math.abs(frac(v * rows) - .5) * 2, eu = Math.abs(frac(uu) - .5) * 2; if (s.knots) { const kx = frac(uu) - .2 - TAB[id + 9] * .6, ky = (frac(v * rows) - .5) * .13, q = Math.hypot(kx, ky); if (TAB[id + 11] > .55 && q < .03) m *= q / .03; } const gap = ev > .975 || eu > .9965; return [m, gap ? 0 : .7 + h * .12, (gap ? .66 : 1) * (.91 + .18 * TAB[id + 77])]; } },
  herring: { size: 1.44, res: 1024, f: (u, v) => { const n = 6, i = u * 2 * n, j = v * 2 * n, ci = Math.floor(i), cj = Math.floor(j), k = ((ci - cj) % (2 * n) + 2 * n) % (2 * n); let a, b, id; if (k < n) { a = (k + i - ci) / n; b = j - cj; id = (((ci - k) % 12 + 12) % 12) * 13 + cj; } else { const q = 2 * n - 1 - k; a = (q + j - cj) / n; b = i - ci; id = ci * 17 + (((cj - q) % 12 + 12) % 12) + 400; } const [m, h] = woodAt(frac(a * .45 + TAB[id]), frac(b * .1 + TAB[id + 60]), 1), gap = b < .02 || b > .98 || a < .004 || a > .996; return [m, gap ? 0 : .7 + h * .1, (gap ? .5 : 1) * (.86 + .28 * TAB[id + 7])]; } },
  slab: { size: 1.8, f: (u, v, s) => tile(u, v, s, 1.8, (a, b) => { const n = fbm(a * 5, b * 9, 5, 9, 3, 4); return [cl(n * 1.5 - .25), .6 + n * .1]; }) },
  marble: { size: 1.2, res: 768, f: (u, v, s) => tile(u, v, s, 1.2, (a, b) => { const w = fbm(a * 3, b * 3, 3, 3, 5, 4), t = Math.abs(fbm(a * 4 + w * 2, b * 4 + w * 2.4, 64, 64, 8, 4) - .5) * 2; return [cl(.45 + Math.pow(t, .45) * .85), .6]; }) },
  cotta: { size: 1.2, f: (u, v, s) => tile(u, v, s, 1.2, (a, b) => { const n = fbm(a * 9, b * 9, 9, 9, 3, 4); return [n, .6 + n * .3]; }, .35) },
  tatami: { size: 1.8, f: (u, v) => { const y = frac(v * 2), id = Math.floor(v * 2), e = y < .035 || y > .965; return e ? [0, .8, .28] : [cl(vn(u * 60, v * 420, 60, 420, id) * .8 + .1), .5 + .4 * Math.sin(v * 420 * 3.14), .96 + .06 * id]; } },
  plaster: { size: 1.2, res: 256, f: (u, v) => { const n = fbm(u * 24, v * 24, 24, 24, 2, 3); return [n, n * .35]; } },
  lime: { size: 2.4, f: (u, v) => { const n = fbm(u * 3, v * 3, 3, 3, 6, 5), m = fbm(u * 16, v * 9, 16, 9, 2, 3); return [cl(n * 1.3 - .25 + m * .25), m * .4]; } },
  boucle: { size: .22, f: (u, v) => { const n = vn(u * 34, v * 34, 34, 34, 1), m = vn(u * 60, v * 60, 60, 60, 2), l = Math.abs(n - .5) * 2; return [cl(.25 + .5 * m + .35 * l), cl(m * .7 + l * .5)]; } },
  weave: { size: .16, f: (u, v) => { const n = 40, a = Math.sin(u * n * 6.283), b = Math.sin(v * n * 6.283), o = (Math.floor(u * n) + Math.floor(v * n)) & 1, h = o ? Math.abs(b) : Math.abs(a), t = o ? vn(u * 12, v * 40, 12, 40, 3) : vn(u * 40, v * 12, 40, 12, 4); return [cl(.15 + .4 * h + .5 * t), h * .8]; } },
  velvet: { size: .5, res: 256, f: (u, v) => { const n = fbm(u * 6, v * 6, 6, 6, 3, 4); return [n, vn(u * 128, v * 128, 128, 128, 1) * .35]; } },
  knit: { size: .14, f: (u, v) => { const c = 8, x = frac(u * c) - .5, y = frac(v * 16 + Math.abs(x) * 1.4), h = Math.sin(y * 3.14) * (1 - Math.abs(Math.abs(x) - .25) * 2.4); return [cl(.1 + h * .9), cl(h)]; } },
  plaid: { size: .32, f: (u, v) => { const s = (t) => { t = frac(t * 2); return t < .32 ? 1 : t > .62 && t < .68 ? .7 : 0; }, a = s(u), b = s(v), w = K.weave.f(u * 2, v * 2); return [cl(1 - (a + b) * .42 - w[1] * .1), w[1]]; } },
  rug: { size: .6, f: (u, v) => { const row = Math.floor(v * 60), x = u * 40 + (row & 1) * .5, h = Math.sin(frac(v * 60) * 3.14) * (.5 + .5 * Math.sin(x * 6.283)), t = vn(u * 20, row, 20, 60, 5), n = fbm(u * 3, v * 3, 3, 3, 7, 3); return [cl(.12 + .4 * t + .35 * h + (n - .5) * .5), cl(h * .8 + t * .2)]; } },
  traver: { size: 1.3, res: 1024, f: (u, v) => { const w = fbm(u * 2, v * 3, 2, 3, 4, 3), b = fbm(u * 3 + w, v * 26 + w * 5, 64, 64, 2, 3), p = vn(u * 70, v * 170, 70, 170, 6), q = vn(u * 9, v * 30, 9, 30, 3), hole = p > .8 && q > .56; return [cl(.12 + b * 1.05 - (hole ? .4 : 0)), hole ? .1 : .65 + b * .1, hole ? .78 : 1]; } },
};
function tile(u, v, s, size, f, vary = .1) { const n = s.tile ? Math.round(size / s.tile) : 0; let r = f(u, v); if (!n) return [r[0], r[1], 1]; const i = Math.floor(u * n), j = Math.floor(v * n), g = .0022 / s.tile * (s.kind === 'cotta' ? 2.2 : 1), a = frac(u * n), b = frac(v * n), gap = a < g || a > 1 - g || b < g || b > 1 - g; return [r[0], gap ? .2 : r[1], (gap ? .78 : 1) * (1 - vary / 2 + vary * TAB[i * 57 + j * 13 + 5])]; }

const cache = new Map(); let RES = 1;
export const setTexScale = (s) => { RES = s; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function maps(id) {
  if (cache.has(id)) return cache.get(id);
  const s = MATS[id], k = K[s.kind], N = Math.max(256, Math.round((k.res || 512) * RES)), size = s.size || k.size, C = document.createElement('canvas'); C.width = C.height = N;
  const x = C.getContext('2d'), im = x.createImageData(N, N), H = new Float32Array(N * N), a = rgb(s.c[0]), b = rgb(s.c[1]);
  for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p++) { const [m, h, l = 1] = k.f((i + .5) / N, (j + .5) / N, s); H[p] = h; for (let q = 0; q < 3; q++) im.data[p * 4 + q] = (a[q] + (b[q] - a[q]) * m) * l; im.data[p * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
  const D = document.createElement('canvas'); D.width = D.height = N; const y = D.getContext('2d'), nm = y.createImageData(N, N), st = { boucle: 3.2, weave: 2, knit: 4, rug: 3.5, plaster: .8, lime: 1.2, velvet: .8, plank: 2.6, herring: 2.6, wood: .7, traver: 2.2, slab: 2, cotta: 3, tatami: 1.2, marble: 2 }[s.kind] || 1.5;
  for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p++) { const dx = (H[j * N + (i + 1) % N] - H[j * N + (i + N - 1) % N]) * st, dy = (H[((j + 1) % N) * N + i] - H[((j + N - 1) % N) * N + i]) * st, l = 1 / Math.hypot(dx, dy, 1); nm.data[p * 4] = (-dx * l * .5 + .5) * 255; nm.data[p * 4 + 1] = (dy * l * .5 + .5) * 255; nm.data[p * 4 + 2] = (l * .5 + .5) * 255; nm.data[p * 4 + 3] = 255; }
  y.putImageData(nm, 0, 0);
  const o = { canvas: C, normal: D, size }; cache.set(id, o); return o;
}
export function swatch(id, px = 96) { // 材質預覽：實際紋理裁切
  const s = MATS[id], m = maps(id), c = document.createElement('canvas'); c.width = c.height = px; const show = { floor: 1.2, wall: 1.2, wood: .5, fabric: .09, stone: .7, rug: .3 }[s.cat], q = Math.min(1, show / m.size) * m.canvas.width; c.getContext('2d').drawImage(m.canvas, 0, 0, q, q, 0, 0, px, px); return c;
}
const texOf = (cv, size, srgb, an) => { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / size, 1 / size); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = an; return t; };
const mcache = new Map();
export function pbr(id) {
  if (mcache.has(id)) return mcache.get(id);
  const s = MATS[id], m = maps(id), p = { map: texOf(m.canvas, m.size, true, 8), normalMap: texOf(m.normal, m.size, false, 8), roughness: s.r, metalness: 0 };
  let o; if (s.sheen) o = new T.MeshPhysicalMaterial({ ...p, sheen: s.kind === 'velvet' ? .9 : .35, sheenRoughness: s.kind === 'velvet' ? .35 : .7, sheenColor: new T.Color(s.sheen).multiplyScalar(.6) }); else o = new T.MeshStandardMaterial(p);
  o.name = id; mcache.set(id, o); return o;
}
// 固定材質（不供選擇的零件）
const FIX = {
  dark: { color: '#2a2623', roughness: .6 }, metal: { color: '#8f9294', roughness: .28, metalness: 1 }, steel: { color: '#a9acae', roughness: .34, metalness: .9 }, brass: { color: '#b08a55', roughness: .32, metalness: 1 }, iron: { color: '#2b2a29', roughness: .5, metalness: .7 },
  paper: { color: '#efe9dd', roughness: .9 }, linen: { color: '#cfc4b2', roughness: .95 }, accent: { color: '#7a4b36', roughness: .8 }, ceramic: { color: '#d8cbb8', roughness: .62 }, porcelain: { color: '#f3f2ee', roughness: .14 }, bark: { color: '#5d4a38', roughness: .95 }, soil: { color: '#33271e', roughness: 1 },
  leaf: { color: '#66734a', roughness: .62, side: T.DoubleSide }, screen: { color: '#0b0d0f', roughness: .12 }, mirror: { color: '#dfe4e6', roughness: .03, metalness: 1 }, lacquer: { color: '#ddd5c8', roughness: .42 }, frame: { color: '#2f2c2a', roughness: .42, metalness: .5 },
  light: { color: '#fff3dc', emissive: '#ffe3bb', emissiveIntensity: 2, roughness: .6 }, paperlight: { color: '#f8efdd', emissive: '#ffe6c2', emissiveIntensity: .5, roughness: .95, side: T.DoubleSide }, shade: { color: '#efe4d0', emissive: '#ffe6c2', emissiveIntensity: .3, roughness: .95, side: T.DoubleSide },
  sheer: { color: '#fbf6ec', roughness: 1, transparent: true, opacity: .62, side: T.DoubleSide, depthWrite: false }, glass: { color: '#e6f0f2', roughness: .03, metalness: 0, transparent: true, opacity: .13, depthWrite: false },
};
export const LIT = ['light', 'paperlight', 'shade'];
export function fixed(n) { const k = 'fix:' + n; if (mcache.has(k)) return mcache.get(k); let o; if (n === 'canvas') o = new T.MeshStandardMaterial({ map: artTex(), roughness: .95 }); else o = new T.MeshStandardMaterial(FIX[n] || FIX.linen); o.name = n; mcache.set(k, o); return o; }
export function litLevel(on) { for (const n of LIT) fixed(n).emissiveIntensity = on ? { light: 9, paperlight: 1.6, shade: 1.5 }[n] : { light: 1, paperlight: .12, shade: .08 }[n]; }
function artTex() { // 原創抽象色塊畫作
  const c = document.createElement('canvas'); c.width = 380; c.height = 500; const x = c.getContext('2d'), r = rng(11); x.fillStyle = '#d9cdb9'; x.fillRect(0, 0, 380, 500);
  for (const [a, b, w, h, f] of [[0, 0, 190, 150, '#c4b49c'], [190, 30, 190, 190, '#b09a7f'], [40, 150, 210, 170, '#e7ddcc'], [250, 220, 130, 170, '#8b7058'], [0, 320, 170, 180, '#a48d73'], [170, 330, 120, 170, '#cdbfa9'], [290, 390, 90, 110, '#e2d6c2']]) { x.fillStyle = f; x.beginPath(); x.moveTo(a + r() * 9, b + r() * 9); x.lineTo(a + w + r() * 9, b + r() * 9); x.lineTo(a + w + r() * 9, b + h + r() * 9); x.lineTo(a + r() * 9, b + h + r() * 9); x.fill(); }
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${r() > .5 ? '255,250,240' : '60,45,30'},.07)`; x.fillRect(r() * 380, r() * 500, 1 + r() * 14, 1); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / .95, 1 / 1.25); return t;
}
export function disposeAll() { for (const m of mcache.values()) { for (const k of ['map', 'normalMap']) m[k]?.dispose(); m.dispose(); } mcache.clear(); }
