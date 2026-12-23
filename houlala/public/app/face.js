/* 找臉：自動推近時以臉為中心、不切到頭。全部在瀏覽器裡算，畫面不會送出去，也只找位置、不辨識是誰
   演算法與模型檔 vendor/facefinder.bin 來自 pico（MIT 授權，Copyright (c) 2013 Nenad Markus，https://github.com/nenadmarkus/pico），這裡用 JavaScript 重寫執行的部分 */
'use strict';
(() => {
const G = typeof window !== 'undefined' ? window : globalThis;
const HEAD = 24, TAU = 252, LUT = 316, THR = 444, TREE = 448, NONE = -(1 << 30);
function load(ab) {
  const dv = new DataView(ab), n = dv.getInt32(12, true), scale = dv.getInt32(16, true); if (dv.getInt32(0, true) !== 6 || dv.getInt32(8, true) !== 6 || ab.byteLength < HEAD + n * TREE) throw new Error('模型檔格式不符');
  const tc = new Int8Array(n * 256), tau = new Int8Array(n * 64), lut = new Int16Array(n * 64), thr = new Int32Array(n);
  for (let i = 0; i < n; i++) { const o = HEAD + i * TREE; for (let k = 0; k < 252; k++) tc[i * 256 + 4 + k] = dv.getInt8(o + k); for (let k = 0; k < 64; k++) { tau[i * 64 + k] = dv.getInt8(o + TAU + k); lut[i * 64 + k] = dv.getInt16(o + LUT + k * 2, true); } thr[i] = dv.getInt32(o + THR, true); }
  let st = NONE; for (let i = n - 1; i >= 0; i--) { if (thr[i] > NONE / 2) st = thr[i]; if (st > NONE / 2 && st > thr[i]) thr[i] = st; } return { n, scale, tc, tau, lut, thr };
}
/* 灰階畫面裡的臉：[{ x, y, s, q }]，中心、大小（像素）、把握程度，由高到低 */
function detect(m, px, w, h, { min = 48, max = Math.min(w, h), step = .1, grow = 1.12, q0 = 0 } = {}) {
  const { n, tc, tau, lut, thr } = m, off = new Int32Array(n * 128), raw = [];
  for (let s = min; s <= max; s *= grow) {
    const S = Math.round(s), d = Math.max(1, Math.floor(step * S)), r0 = (S >> 1) + 1; for (let i = 0; i < n; i++) for (let k = 1; k < 64; k++) { const a = i * 256 + k * 4; off[i * 128 + k * 2] = ((tc[a] * S) >> 8) * w + ((tc[a + 1] * S) >> 8); off[i * 128 + k * 2 + 1] = ((tc[a + 2] * S) >> 8) * w + ((tc[a + 3] * S) >> 8); }
    for (let y = r0; y <= h - r0 - 1; y += d) for (let x = r0; x <= w - r0 - 1; x += d) {
      const p = y * w + x; let o = 0, i = 0;
      for (; i < n; i++) { let k = 1; const b = i * 128, t = i * 64; for (let j = 0; j < 6; j++) k = 2 * k + (px[p + off[b + k * 2]] - px[p + off[b + k * 2 + 1]] <= tau[t + k] ? 1 : 0); o += lut[t + k - 64]; if (o <= thr[i]) break; }
      if (i === n) raw.push({ x, y, s: S, q: (o - thr[n - 1]) / m.scale });
    }
  }
  raw.sort((a, b) => b.q - a.q); const out = [], used = new Uint8Array(raw.length), iou = (a, b) => { const v = Math.max(0, Math.min(a.y + a.s / 2, b.y + b.s / 2) - Math.max(a.y - a.s / 2, b.y - b.s / 2)) * Math.max(0, Math.min(a.x + a.s / 2, b.x + b.s / 2) - Math.max(a.x - a.s / 2, b.x - b.s / 2)); return v / (a.s * a.s + b.s * b.s - v); };
  raw.forEach((a, i) => { if (used[i]) return; let x = 0, y = 0, s = 0, q = 0; for (let j = i; j < raw.length; j++) if (!used[j] && iou(a, raw[j]) > .3) { used[j] = 1; const b = raw[j], k = b.q; x += b.x * k; y += b.y * k; s += b.s * k; q += k; } if (q > q0) out.push({ x: x / q, y: y / q, s: s / q, q }); });
  return out.sort((a, b) => b.q - a.q);
}
let model = null;
const ready = (url = 'vendor/facefinder.bin?v=1') => (model ||= fetch(url).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(load).catch((e) => { model = null; throw e; }));
/* 一張畫面裡最明顯的臉，回傳占畫面的比例 { x, y, w, h }（臉的中心與大小）；沒有把握就回傳 null */
const W0 = 288, MINQ = 12;
async function find(img, iw, ih, rot = 0) {
  const m = await ready(), side = rot % 180 !== 0, sw = side ? ih : iw, sh = side ? iw : ih, k = Math.min(1, W0 / Math.min(sw, sh)), w = Math.round(sw * k), h = Math.round(sh * k), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
  g.translate(w / 2, h / 2); g.rotate(rot * Math.PI / 180); g.drawImage(img, -(side ? h : w) / 2, -(side ? w : h) / 2, side ? h : w, side ? w : h); const d = g.getImageData(0, 0, w, h).data, px = new Uint8Array(w * h); for (let i = 0, j = 0; j < px.length; i += 4, j++) px[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  const f = detect(m, px, w, h, { min: Math.max(28, Math.min(w, h) * .13), max: Math.min(w, h) * .95 })[0]; return f && f.q >= MINQ ? { x: +(f.x / w).toFixed(4), y: +(f.y / h).toFixed(4), w: +(f.s / w).toFixed(4), h: +(f.s / h).toFixed(4), q: Math.round(f.q) } : null;
}
G.HLF = { load, detect, ready, find, MINQ };
})();
