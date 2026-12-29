// 把 render_shots.cjs 的輸出轉成網站用的檔案：node scripts/renovation/pack_shots.mjs <來源資料夾>  → public/renovation/3d/
import { mkdirSync } from 'node:fs'; import sharp from 'sharp';
const S = process.argv[2], O = new URL('../../public/renovation/3d/', import.meta.url).pathname; mkdirSync(O, { recursive: true });
const NAME = { 'living-a': 'hsinchu-living0-A', 'living-w': 'hsinchu-living0-W', 'living-d': 'hsinchu-living0-D', 'living-night': 'hsinchu-living0-D-night', 'kitchen-a': 'hsinchu-kitchen0-A', 'kitchen-w': 'hsinchu-kitchen0-W', 'kitchen-d': 'hsinchu-kitchen0-D', 'bath-a': 'hsinchu-bath0-A', 'bath-w': 'hsinchu-bath0-W', 'bath-d': 'hsinchu-bath0-D', 'hall-a': 'classic-living0-A', 'hall-b': 'classic-living0-B', 'hall-w': 'classic-living0-W', 'hall-d': 'classic-living0-D', suite: 'solo-living0-D', 'iso-a': 'iso-hsinchu-A', 'iso-w': 'iso-hsinchu-W', 'iso-c': 'iso-hsinchu-C', 'iso-d': 'iso-hsinchu-D', 'iso-s': 'iso-hsinchu-S', 'iso-n': 'iso-hsinchu-N' };
/** 立體剖視圖：從四邊往內找底色，去掉背景，邊緣留半透明 */
async function cut(f) {
  const { data: d, info: { width: w, height: h } } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }), bg = [d[0], d[1], d[2]], N = w * h, m = new Uint8Array(N), q = []; const near = (i) => Math.abs(d[i * 3] - bg[0]) + Math.abs(d[i * 3 + 1] - bg[1]) + Math.abs(d[i * 3 + 2] - bg[2]) < 16;
  for (let x = 0; x < w; x++) q.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) q.push(y * w, y * w + w - 1);
  while (q.length) { const i = q.pop(); if (m[i] || !near(i)) continue; m[i] = 1; const x = i % w; if (x) q.push(i - 1); if (x < w - 1) q.push(i + 1); if (i >= w) q.push(i - w); if (i < N - w) q.push(i + w); }
  const a = Buffer.alloc(N); for (let i = 0; i < N; i++) { let c = 0, x = i % w, y = (i / w) | 0; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h || m[Y * w + X]) c++; } a[i] = m[i] ? 0 : Math.round(255 * Math.min(1, (9 - c) / 6)); }
  const o = Buffer.alloc(N * 4); for (let i = 0; i < N; i++) { o[i * 4] = d[i * 3]; o[i * 4 + 1] = d[i * 3 + 1]; o[i * 4 + 2] = d[i * 3 + 2]; o[i * 4 + 3] = a[i]; } return sharp(o, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
}
let sum = 0; const box = {};
const iso = {}; for (const [n, f] of Object.entries(NAME)) if (n.startsWith('iso')) iso[n] = await cut(`${S}/${f}.jpg`);
for (const [n, f] of Object.entries(NAME)) {
  if (iso[n]) { // 同一間房子的五張要對齊：都放到一樣大的透明畫布，底邊置中
    const W = 1400, H = 1090, { data, info } = iso[n], k = Math.min(W * 0.98 / info.width, H * 0.98 / info.height), b = await sharp(data).resize(Math.round(info.width * k), Math.round(info.height * k)).toBuffer(), c = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: b, gravity: 'center' }]).png().toBuffer();
    for (const w of [700, 1400]) sum += (await sharp(c).resize(w).webp({ quality: 78, alphaQuality: 80 }).toFile(`${O}${n}-${w}.webp`)).size; continue; }
  for (const w of /^living/.test(n) ? [640, 960, 1280, 1600] : [640, 1280]) sum += (await sharp(`${S}/${f}.jpg`).resize(w).webp({ quality: w > 1300 ? 70 : 74 }).toFile(`${O}${n}-${w}.webp`)).size;
}
console.log('ok', Object.keys(NAME).length, Math.round(sum / 1024) + ' KB');
