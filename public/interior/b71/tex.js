// 程序材質：定義與像素計算（不依賴 three.js，可放進 Worker）


// kind 決定紋理；size = 貼圖涵蓋的實際公尺數
export const MATS = {
  'white-paint': { cat: '_', name: '白色塗裝', kind: 'plaster', c: ['#f0ece4', '#f5f1ea'], r: .6 }, // 天花與門窗框專用，不出現在材質選單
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
  'marble-dark-tile': { cat: 'floor', name: '深灰大理石磚', kind: 'marble', c: ['#5d5954', '#35322f'], r: .16, tile: .8 },
  'cement-floor': { cat: 'floor', name: '磐多魔水泥地坪', kind: 'lime', c: ['#77756f', '#96938b'], r: .5 },
  'white-oak-plank': { cat: 'floor', name: '白橡木地板', kind: 'plank', c: ['#b9a88d', '#d6c8ae'], r: .52 },
  'walnut-herring': { cat: 'floor', name: '胡桃人字拼', kind: 'herring', c: ['#553a28', '#815d45'], r: .42 },
  'microcement-floor': { cat: 'floor', name: '微水泥地坪', kind: 'lime', c: ['#a59c8f', '#beb5a8'], r: .42 },
  'spc-plank':   { cat: 'floor', name: '淺灰木紋超耐磨', kind: 'plank', c: ['#9b8f80', '#b7ab9b'], r: .55 },
  'old-terrazzo': { cat: 'floor', name: '磨石子（舊屋常見）', kind: 'terrazzo', c: ['#8f8b80', '#b3ac9c'], r: .48 },
  'old-tile-floor': { cat: 'floor', name: '舊式小方磚地坪', kind: 'mosaic', c: ['#8d9a94', '#b4bdb6'], r: .5, tile: .1 },
  // 牆面
  'microcement': { cat: 'wall', name: '微水泥牆面', kind: 'lime', c: ['#b3a999', '#cbc2b3'], r: .7 },
  'aged-wall':   { cat: 'wall', name: '泛黃舊漆面', kind: 'aged', c: ['#a99f86', '#d3cab2'], r: .95 },
  'old-tile-wall': { cat: 'wall', name: '舊式小方壁磚', kind: 'mosaic', c: ['#b4bcae', '#d5d8c9'], r: .35, tile: .1 },
  'warm-white':  { cat: 'wall', name: '暖白乳膠漆', kind: 'plaster', c: ['#ebe6dc', '#f1ece3'], r: .9 },
  'greige-wall': { cat: 'wall', name: '灰米色塗料', kind: 'plaster', c: ['#cabfae', '#d6ccbc'], r: .9 },
  'limewash':    { cat: 'wall', name: '礦物石灰塗料', kind: 'lime', c: ['#c3b5a1', '#dfd4c3'], r: .95 },
  'cream-wall':  { cat: 'wall', name: '奶油白', kind: 'plaster', c: ['#e9e0cf', '#f0e8d9'], r: .9 },
  'sage-wall':   { cat: 'wall', name: '鼠尾草綠', kind: 'plaster', c: ['#a3aa8f', '#b1b79d'], r: .9 },
  'navy-wall':   { cat: 'wall', name: '深藍霧面', kind: 'plaster', c: ['#26394a', '#2d4254'], r: .85 },
  'concrete':    { cat: 'wall', name: '清水模', kind: 'lime', c: ['#8b8881', '#aba79f'], r: .85 },
  'brick':       { cat: 'wall', name: '紅磚牆', kind: 'brick', c: ['#6f4030', '#a2664c'], r: .92 },
  'travertine-wall': { cat: 'wall', name: '洞石牆磚', kind: 'slab', c: ['#c3b8a6', '#dbd2c3'], r: .4, tile: .9 },
  'marble-wall': { cat: 'wall', name: '白大理石牆磚', kind: 'marble', c: ['#b1aca4', '#efebe4'], r: .2, tile: .6 },
  'stone-wall':  { cat: 'wall', name: '灰石牆磚', kind: 'slab', c: ['#a9a49a', '#c4beb3'], r: .45, tile: .6 },
  'white-tile':  { cat: 'wall', name: '手工白磚', kind: 'zellige', c: ['#dcd5c7', '#f0ebe0'], r: .22 },
  'mocha-wall':  { cat: 'wall', name: '摩卡色塗料', kind: 'plaster', c: ['#8d7a68', '#99866f'], r: .9 },
  // 木作
  'walnut':      { cat: 'wood', name: '胡桃木', kind: 'wood', c: ['#4b3728', '#7b6049'], r: .48 },
  'oak':         { cat: 'wood', name: '白橡木', kind: 'wood', c: ['#a48a68', '#c9b392'], r: .55 },
  'smoked-oak':  { cat: 'wood', name: '煙燻橡木', kind: 'wood', c: ['#2f2621', '#4c3f36'], r: .5 },
  'pine':        { cat: 'wood', name: '蜜色松木', kind: 'wood', c: ['#7d6146', '#a5876a'], r: .58 },
  'rustic-w':    { cat: 'wood', name: '舊木', kind: 'wood', c: ['#55402f', '#84664c'], r: .62 },
  'white-wood':  { cat: 'wood', name: '象牙白木作', kind: 'plaster', c: ['#e9e1d2', '#efe8da'], r: .45 },
  'white-lacquer': { cat: 'wood', name: '白色烤漆', kind: 'plaster', c: ['#ecebe6', '#f4f3ef'], r: .16, bump: .15 },
  'teak-old':    { cat: 'wood', name: '老柚木', kind: 'wood', c: ['#5f3d22', '#8a5f3a'], r: .4 },
  // 金屬與玻璃、陶瓷（五金與器具）
  'champagne':   { cat: 'metal', name: '香檳金屬', kind: 'brushed', c: ['#a88f6c', '#c2aa86'], r: .34, metal: 1 },
  'brass-soft':  { cat: 'metal', name: '霧面黃銅', kind: 'brushed', c: ['#94703f', '#b58e58'], r: .36, metal: 1 },
  'black-metal': { cat: 'metal', name: '霧黑金屬', kind: 'brushed', c: ['#201f1e', '#2d2b2a'], r: .55, metal: .7 },
  'brushed-steel': { cat: 'metal', name: '霧面不鏽鋼', kind: 'brushed', c: ['#8f9294', '#b4b7b8'], r: .38, metal: 1 },
  // 布料
  'boucle':      { cat: 'fabric', name: '米白圈絨', kind: 'boucle', c: ['#b3a48e', '#d8ccb9'], r: 1, sheen: '#fff4e2' },
  'linen-sand':  { cat: 'fabric', name: '沙色亞麻', kind: 'weave', c: ['#a8957a', '#cbbba2'], r: .95 },
  'linen-white': { cat: 'fabric', name: '棉麻白', kind: 'weave', c: ['#cfc8bb', '#e6e0d5'], r: .95 },
  'grey-weave':  { cat: 'fabric', name: '石墨灰織紋', kind: 'weave', c: ['#54565a', '#7b7d80'], r: .95 },
  'velvet-rose': { cat: 'fabric', name: '乾燥玫瑰絲絨', kind: 'velvet', c: ['#80564e', '#9f756b'], r: .8, sheen: '#ffc9b8' },
  'velvet-navy': { cat: 'fabric', name: '深海藍絲絨', kind: 'velvet', c: ['#1d3047', '#2a415c'], r: .8, sheen: '#a9c4e8' },
  'sage-cotton': { cat: 'fabric', name: '鼠尾草棉布', kind: 'weave', c: ['#747a65', '#979c85'], r: .95 },
  'moss':        { cat: 'fabric', name: '苔綠棉布', kind: 'weave', c: ['#59603f', '#7a8159'], r: .95 },
  'cocoa':       { cat: 'fabric', name: '可可棕絨布', kind: 'velvet', c: ['#5b4333', '#735742'], r: .85, sheen: '#e8c9ab' },
  'rust':        { cat: 'fabric', name: '磚紅棉布', kind: 'weave', c: ['#844d39', '#a56d55'], r: .95 },
  'plaid':       { cat: 'fabric', name: '紅格紋', kind: 'plaid', c: ['#85503d', '#ddd2bf'], r: .95 },
  'knit':        { cat: 'fabric', name: '粗針織毯', kind: 'knit', c: ['#8f7a60', '#c2ad90'], r: 1 },
  // 皮革
  'leather-tan':   { cat: 'leather', name: '焦糖棕皮', kind: 'leather', c: ['#7a4a2a', '#9c6640'], r: .46 },
  'leather-dark':  { cat: 'leather', name: '深咖啡皮', kind: 'leather', c: ['#33241c', '#4d382c'], r: .44 },
  'leather-black': { cat: 'leather', name: '石墨黑皮', kind: 'leather', c: ['#1f1f20', '#333232'], r: .42 },
  'leather-cream': { cat: 'leather', name: '米白皮', kind: 'leather', c: ['#c4b59d', '#ddd1bc'], r: .48 },
  // 石材
  'travertine':  { cat: 'stone', name: '羅馬洞石', kind: 'traver', c: ['#aca08c', '#d2c8b6'], r: .42 },
  'marble':      { cat: 'stone', name: '卡拉拉白', kind: 'marble', c: ['#a9a49c', '#f0ece6'], r: .16 },
  'slate':       { cat: 'stone', name: '深灰板岩', kind: 'lime', c: ['#34373a', '#4d5053'], r: .55 },
  'nero':        { cat: 'stone', name: '黑金石', kind: 'marble', c: ['#79684f', '#221f1d'], r: .14 },
  'cement':      { cat: 'stone', name: '水泥檯面', kind: 'lime', c: ['#7d7a74', '#9a968f'], r: .55 },
  // 地毯
  'rug-ivory':   { cat: 'rug', name: '米色手織', kind: 'rug', c: ['#a8967b', '#d9ccb6'], r: 1 },
  'rug-grey':    { cat: 'rug', name: '灰階手織', kind: 'rug', c: ['#74716c', '#aeaaa3'], r: 1 },
  'rug-plaid':   { cat: 'rug', name: '鄉村格紋', kind: 'plaid', c: ['#85594a', '#d2c5ae'], r: 1, size: .9 },
  'rug-jute':    { cat: 'rug', name: '黃麻編織', kind: 'rug', c: ['#8a7048', '#c0a677'], r: 1 },
  'rug-dark':    { cat: 'rug', name: '炭褐手織', kind: 'rug', c: ['#3b3531', '#6a605a'], r: 1 },
  'rug-rose':    { cat: 'rug', name: '霧玫瑰', kind: 'rug', c: ['#96796f', '#cbb4a9'], r: 1 },
};
export const CATS = { floor: '地板', wall: '牆面', wood: '木作', fabric: '布料', stone: '石材', rug: '地毯', leather: '皮革', metal: '五金' };


// ── 週期性雜訊 ──
export function rng(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TAB = new Float32Array(65536); { const r = rng(42); for (let i = 0; i < 65536; i++) TAB[i] = r(); }
function vn(x, y, px, py, sd = 0) {
  let xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => TAB[((((a % px) + px) % px) * 131 + (((b % py) + py) % py) * 7919 + sd * 5147) & 65535];
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1); return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
}
const fbm = (x, y, px, py, sd, o = 3) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x, y, px, py, sd + i); n += a; a *= .5; x *= 2; y *= 2; px *= 2; py *= 2; } return s / n; };
const frac = (v) => v - Math.floor(v), cl = (v) => Math.max(0, Math.min(1, v));
// 回傳 [顏色混合 0-1, 高度 0-1, 明暗乘數]；u,v ∈ 0..1
function woodAt(u, v, sd) { const w = fbm(u * 2, v * 5, 2, 5, sd, 3), g = Math.pow(Math.sin((v * 17 + w * 2.6) * 6.283) * .5 + .5, 1.5), f = vn(u * 5, v * 210, 5, 210, sd + 9) * .6 + vn(u * 9, v * 420, 9, 420, sd + 3) * .4, p = cl((vn(u * 26, v * 380, 26, 380, sd + 4) - .82) / .18); return [cl(.24 + .42 * w + .13 * g + .2 * f - p * .1), .5 + .16 * f - .06 * g - p * .1, 1]; }
const K = {
  wood: { size: 1.4, f: (u, v) => woodAt(u, v, 1) },
  plank: { size: 2.4, res: 1024, f: (u, v, s) => { const rows = 15, r = Math.floor(v * rows), off = TAB[r * 97 + 3], uu = frac(u + off) * 2, n = Math.floor(uu), id = r * 31 + n * 7; let [m, h] = woodAt(frac(u + TAB[id]), frac(v * .8 + TAB[id + 50]), 1); const ev = Math.abs(frac(v * rows) - .5) * 2, eu = Math.abs(frac(uu) - .5) * 2; if (s.knots) { const kx = frac(uu) - .2 - TAB[id + 9] * .6, ky = (frac(v * rows) - .5) * .13, q = Math.hypot(kx, ky); if (TAB[id + 11] > .55 && q < .03) m *= q / .03; } const px = 1 / 1024, gv = cl((ev - .984) / (rows * px * 1.6)), gu = cl((eu - .9975) / (px * 3)), gap = Math.max(gv, gu); return [m, .7 + h * .12 - gap * .3, (1 - .26 * gap) * (.88 + .22 * TAB[id + 77])]; } },
  herring: { size: 1.44, res: 1024, f: (u, v) => { const n = 6, i = u * 2 * n, j = v * 2 * n, ci = Math.floor(i), cj = Math.floor(j), k = ((ci - cj) % (2 * n) + 2 * n) % (2 * n); let a, b, id; if (k < n) { a = (k + i - ci) / n; b = j - cj; id = (((ci - k) % 12 + 12) % 12) * 13 + cj; } else { const q = 2 * n - 1 - k; a = (q + j - cj) / n; b = i - ci; id = ci * 17 + (((cj - q) % 12 + 12) % 12) + 400; } const [m, h] = woodAt(frac(a * .45 + TAB[id]), frac(b * .1 + TAB[id + 60]), 1), gap = b < .02 || b > .98 || a < .004 || a > .996; return [m, gap ? .4 : .7 + h * .1, (gap ? .74 : 1) * (.87 + .24 * TAB[id + 7])]; } },
  slab: { size: 1.8, res: 1024, f: (u, v, s) => tile(u, v, s, 1.8, (a, b) => { const n = fbm(a * 5, b * 9, 5, 9, 3, 4); return [cl(n * 1.5 - .25), .6 + n * .1]; }) },
  marble: { size: 1.2, res: 1024, f: (u, v, s) => tile(u, v, s, 1.2, (a, b) => { const w = fbm(a * 3, b * 3, 3, 3, 5, 4), t = Math.abs(fbm(a * 4 + w * 2, b * 4 + w * 2.4, 64, 64, 8, 4) - .5) * 2; return [cl(.45 + Math.pow(t, .45) * .85), .6]; }) },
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
  brick: { size: 1.32, res: 1024, f: (u, v) => { const R = 20, C = 6, y = v * R, r = Math.floor(y), x = u * C + (r & 1) * .5, c = ((Math.floor(x) % C) + C) % C, fx = frac(x), fy = frac(y), n = fbm(u * 22, v * 22, 22, 22, 4, 4), id = TAB[r * 31 + c * 7 + 9], e = .03 + n * .03, g = fx < e || fx > 1 - e || fy < e * 3.2 || fy > 1 - e * 3.2; return g ? [.95, .1 + n * .1, .92 + n * .25] : [cl(n * .75 + id * .35), .6 + n * .4, .72 + .5 * id]; } },
  zellige: { size: 1.2, res: 768, f: (u, v) => { const N = 12, c = Math.floor(u * N), r = Math.floor(v * N), a = frac(u * N), b = frac(v * N), id = TAB[r * 53 + c * 17 + 3], g = a < .02 || a > .98 || b < .02 || b > .98, n = fbm(u * 18, v * 18, 18, 18, 5, 2); return g ? [.2, .1, .8] : [cl(.4 + n * .5), .5 + n * .35, .9 + .13 * id]; } },
  terrazzo: { size: 1.2, res: 768, f: (u, v) => { const N = 64, x = u * N, y = v * N, i = Math.floor(x), j = Math.floor(y); let d = 9, q = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = (i + a + N) % N, o = (j + b + N) % N, k = p * 131 + o * 57, e = Math.hypot(i + a + TAB[k] - x, (j + b + TAB[k + 9] - y) * 1.3) / (.45 + TAB[k + 5] * .55); if (e < d) { d = e; q = TAB[k + 3]; } } const g = Math.min(frac(u), frac(v)) < .004; return g ? [.9, .5, 1.05] : d < .62 ? [q, .6, .62 + q * .62] : [.45 + fbm(u * 6, v * 6, 6, 6, 3, 3) * .3, .55, .92]; } },
  mosaic: { size: 1.2, res: 768, f: (u, v, s) => { const N = 12, a = frac(u * N), b = frac(v * N), id = TAB[Math.floor(u * N) * 57 + Math.floor(v * N) * 13 + 5], g = a < .035 || a > .965 || b < .035 || b > .965, st = fbm(u * 4, v * 4, 4, 4, 6, 3); return g ? [.2, .15, .55 + st * .25] : [cl(.35 + id * .5), .6, .84 + .2 * st]; } },
  aged: { size: 2.4, res: 768, f: (u, v) => { const n = fbm(u * 3, v * 2, 3, 2, 6, 5), m = fbm(u * 24, v * 24, 24, 24, 2, 3), c = Math.abs(fbm(u * 5 + n, v * 5, 64, 64, 9, 4) - .5), k = c < .0016 && n > .62; return [cl(n * 1.6 - .3), k ? 0 : m * .4, k ? .72 : 1]; } },
  brushed: { size: .4, res: 256, f: (u, v) => { const n = vn(u * 6, v * 256, 6, 256, 3), m = vn(u * 3, v * 90, 3, 90, 5); return [cl(.3 + .5 * n + .2 * m), n * .15]; } },
  leather: { size: .3, f: (u, v) => { const n = vn(u * 70, v * 70, 70, 70, 3), m = vn(u * 38, v * 38, 38, 38, 8), w = fbm(u * 3, v * 3, 3, 3, 6, 3), cr = Math.abs(m - .5) * 2; return [cl(.2 + w * .7 + n * .2 - (cr < .12 ? .2 : 0)), cl(.4 + cr * .5 + n * .15)]; } },
  traver: { size: 1.3, res: 1024, f: (u, v) => { const w = fbm(u * 2, v * 3, 2, 3, 4, 3), b = fbm(u * 3 + w, v * 26 + w * 5, 64, 64, 2, 3), p = vn(u * 70, v * 170, 70, 170, 6), q = vn(u * 9, v * 30, 9, 30, 3), hole = p > .8 && q > .56; return [cl(.2 + b * .95 - (hole ? .11 : 0)), hole ? .48 : .65 + b * .1, hole ? .94 : 1]; } },
};
function tile(u, v, s, size, f, vary = .1) { const n = s.tile ? Math.round(size / s.tile) : 0; let r = f(u, v); if (!n) return [r[0], r[1], 1]; const i = Math.floor(u * n), j = Math.floor(v * n), g = .0012 / s.tile * (s.kind === 'cotta' ? 2.2 : 1), a = frac(u * n), b = frac(v * n), gap = a < g || a > 1 - g || b < g || b > 1 - g; return [r[0], gap ? .4 : r[1], (gap ? .84 : 1) * (1 - vary / 2 + vary * TAB[i * 57 + j * 13 + 5])]; }


export const RESOF = (id) => K[MATS[id].kind].res || 512, sizeOf = (id) => MATS[id].size || K[MATS[id].kind].size;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const avg = (id) => { const s = MATS[id], a = rgb(s.c[0]), b = rgb(s.c[1]), k = s.kind === 'marble' ? .85 : .55; return a.map((v, i) => Math.round(v + (b[i] - v) * k)); };
const ST = { boucle: 3.2, weave: 2, knit: 4, rug: 3.5, plaster: .8, lime: 1.2, velvet: .8, plank: 2.6, herring: 2.6, wood: .7, traver: 2.2, slab: 2, cotta: 3, tatami: 1.2, marble: 2, brick: 5, leather: 1.5, zellige: 2.4, terrazzo: .5, mosaic: 2.2, aged: 1.6, brushed: .5 };
/** 計算一張材質的顏色與法線像素（可在 Worker 執行） */
export function compute(id, N) {
  const s = MATS[id], k = K[s.kind], H = new Float32Array(N * N), a = rgb(s.c[0]), b = rgb(s.c[1]), C = new Uint8ClampedArray(N * N * 4), D = new Uint8ClampedArray(N * N * 4), O = new Uint8ClampedArray(N * N * 4), st = (ST[s.kind] || 1.5) * (s.bump ?? 1), R = Math.max(2, Math.round(N / 170));
  for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p++) { const [m, h, l = 1] = k.f((i + .5) / N, (j + .5) / N, s); H[p] = h; O[p * 4 + 1] = 255 * cl(.78 + .22 * (1 - m) + (l < .8 ? .2 : 0)); for (let q = 0; q < 3; q++) C[p * 4 + q] = (a[q] + (b[q] - a[q]) * m) * l; C[p * 4 + 3] = 255; }
  for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p++) { const dx = (H[j * N + (i + 1) % N] - H[j * N + (i + N - 1) % N]) * st, dy = (H[((j + 1) % N) * N + i] - H[((j + N - 1) % N) * N + i]) * st, l = 1 / Math.hypot(dx, dy, 1); D[p * 4] = (-dx * l * .5 + .5) * 255; D[p * 4 + 1] = (dy * l * .5 + .5) * 255; D[p * 4 + 2] = (l * .5 + .5) * 255; D[p * 4 + 3] = 255; }
  // R＝凹縫環境遮蔽（鄰域平均高度減去本點），G＝粗糙度變化
  for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p++) { let q = 0; for (const [a, b] of [[R, 0], [-R, 0], [0, R], [0, -R], [R, R], [-R, R], [R, -R], [-R, -R]]) q += H[((j + b + N) % N) * N + (i + a + N) % N]; O[p * 4] = 255 * (1 - Math.min(.55, Math.max(0, q / 8 - H[p]) * 1.1)); O[p * 4 + 2] = 255; O[p * 4 + 3] = 255; }
  return { C, D, O };
}
