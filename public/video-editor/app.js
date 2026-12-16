/* 網感剪輯：全部在瀏覽器內處理（Canvas 繪製 + MediaRecorder 錄製），影片不上傳 */
'use strict';
(() => {
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FONT = '"Noto Sans TC","PingFang TC","Heiti TC","Microsoft JhengHei",sans-serif';
const SERIF = '"Noto Serif TC","Songti TC","PMingLiU",serif';

const video = $('#src');
const cv = $('#cv');
const ctx = cv.getContext('2d');
const work = document.createElement('canvas');            // 原始畫面（套濾鏡、去浮水印）
const wctx = work.getContext('2d', { willReadFrequently: true });
const tiny = document.createElement('canvas');            // 模糊／馬賽克用
const tctx = tiny.getContext('2d');
const bgc = document.createElement('canvas');             // 模糊背景
const bgctx = bgc.getContext('2d');

// 瀏覽器是否支援 ctx.filter（iOS Safari 部分版本不支援，改用像素運算）
const FILTER_OK = (() => {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    const x = c.getContext('2d'); x.filter = 'grayscale(1)'; x.fillStyle = '#f00'; x.fillRect(0, 0, 2, 2);
    const d = x.getImageData(0, 0, 1, 1).data; return Math.abs(d[0] - d[1]) < 12;
  } catch (e) { return false; }
})();

// ---------- 預設資料 ----------
const FILTERS = {
  none: { n: '原圖' },
  bright: { n: '明亮', b: 1.07, c: 1.04, s: 1.1 },
  warm: { n: '暖陽', b: 1.04, c: 1.05, s: 1.15, tint: 'rgba(255,140,40,.35)' },
  cool: { n: '冷調', b: 1.02, c: 1.06, s: .95, tint: 'rgba(40,130,255,.35)' },
  jp: { n: '日系', b: 1.12, c: .86, s: .82, tint: 'rgba(150,210,255,.3)' },
  film: { n: '電影', b: .98, c: 1.14, s: .88, tint: 'rgba(0,130,150,.35)' },
  retro: { n: '復古', b: 1.02, c: .94, s: .8, sep: .35, tint: 'rgba(255,170,90,.3)' },
  bw: { n: '黑白', b: 1.03, c: 1.25, s: 0 },
  vivid: { n: '鮮豔', b: 1.03, c: 1.12, s: 1.45 },
  cream: { n: '奶油', b: 1.08, c: .9, s: .88, tint: 'rgba(255,210,160,.4)' },
  food: { n: '美食', b: 1.06, c: 1.08, s: 1.32, tint: 'rgba(255,110,30,.22)' },
  night: { n: '夜景', b: .96, c: 1.2, s: 1.2, tint: 'rgba(120,50,255,.35)' },
};
const SUBSTYLES = {
  classic: { n: '經典白字', fill: '#fff', stroke: '#000', sw: .16, w: 700 },
  yellow: { n: '綜藝黃字', fill: '#FFE100', stroke: '#000', sw: .22, w: 900, hl: '#fff' },
  box: { n: '黑底白字', fill: '#fff', box: 'rgba(0,0,0,.66)', w: 700 },
  bubble: { n: '黃底黑字', fill: '#111', box: '#FFD400', w: 900, hl: '#E8322C' },
  pop: { n: '跳動大字', fill: '#fff', stroke: '#000', sw: .22, w: 900, pop: 1 },
  kara: { n: '逐字亮起', fill: '#fff', stroke: '#000', sw: .18, w: 900, kara: 1 },
  neon: { n: '霓虹發光', fill: '#fff', glow: '#ff3df2', w: 700 },
  clean: { n: '清新細字', fill: '#fff', shadow: 'rgba(0,0,0,.75)', w: 500 },
};
const TITLESTYLES = {
  box: { n: '色塊大字' }, yellow: { n: '黃字黑框' }, outline: { n: '白字色框' },
  cinema: { n: '電影字卡' }, hand: { n: '生活手記' }, neon: { n: '霓虹' },
};
const ACCENTS = ['#FFD400', '#FF4D4F', '#D4A04B', '#2EE59D', '#3AA0FF', '#FF5FC8', '#FFFFFF'];
const STICKERS = ['', '🔥', '⭐', '👉', '❗', '💰', '🏠', '😱', '👍', '❤️', '✨', '🎉'];
const FX = { progress: '進度條', intro: '開場放大', pulse: '卡點縮放', flash: '卡點閃白', grain: '底片顆粒', vignette: '暗角', letterbox: '電影黑邊', date: '日期戳記', frame: '白色相框' };
const fxOf = (...k) => Object.fromEntries(Object.keys(FX).map((x) => [x, k.includes(x)]));
const TEMPLATES = [
  { id: 'none', n: '原片', d: '不套任何效果', e: '🎬', bg: '#2E323A', set: { filter: 'none', fx: fxOf(), sub: 'classic', title: 'box', accent: '#FFD400', label: '' } },
  { id: 'talk', n: '知識口播', d: '大標題＋黃字幕＋進度條', e: '🎤', bg: 'linear-gradient(135deg,#1b2a6b,#3a7bd5)', sample: '3 個*一定要知道*的重點', set: { filter: 'bright', fx: fxOf('progress', 'intro'), sub: 'yellow', title: 'box', accent: '#FFD400', label: '' } },
  { id: 'house', n: '房產開箱', d: '金色標題＋黑底字幕', e: '🏠', bg: 'linear-gradient(135deg,#122B40,#D4A04B)', sample: '新竹三房*開箱*', set: { filter: 'bright', fx: fxOf('progress', 'intro'), sub: 'box', title: 'box', accent: '#D4A04B', label: '開箱' } },
  { id: 'kara', n: '逐字字幕', d: '字幕跟著講話亮起', e: '💬', bg: 'linear-gradient(135deg,#232526,#5b5f66)', sample: '一分鐘*看懂*', set: { filter: 'bright', fx: fxOf('progress'), sub: 'kara', title: 'yellow', accent: '#FFE100', label: '' } },
  { id: 'beat', n: '快節奏卡點', d: '跟拍縮放＋閃白＋跳字', e: '⚡', bg: 'linear-gradient(135deg,#ff0844,#ffb199)', sample: '*30 秒*看完', set: { filter: 'vivid', fx: fxOf('pulse', 'flash', 'progress'), sub: 'pop', title: 'yellow', accent: '#FFE100', label: '' } },
  { id: 'vlog', n: 'Vlog 日常', d: '奶油色調＋日期戳記', e: '☕', bg: 'linear-gradient(135deg,#d7b08a,#f6e6cf)', sample: '週末的*小日子*', set: { filter: 'cream', fx: fxOf('date'), sub: 'clean', title: 'hand', accent: '#FFFFFF', label: '' } },
  { id: 'cinema', n: '電影感', d: '黑邊＋青橙調＋字卡', e: '🎞️', bg: 'linear-gradient(135deg,#0f3443,#d98c3a)', sample: '這一天', set: { filter: 'film', fx: fxOf('letterbox', 'vignette', 'intro'), sub: 'clean', title: 'cinema', titleDur: 3, accent: '#FFFFFF', label: '' } },
  { id: 'retro', n: '復古底片', d: '顆粒＋暗角＋相框', e: '📼', bg: 'linear-gradient(135deg,#8e5b2f,#e8c39e)', sample: '那年夏天', set: { filter: 'retro', fx: fxOf('grain', 'vignette', 'date', 'frame'), sub: 'classic', title: 'hand', accent: '#FF8A2A', label: '' } },
  { id: 'food', n: '美食探店', d: '暖色＋黃底字幕＋貼圖', e: '🍜', bg: 'linear-gradient(135deg,#f12711,#f5af19)', sample: '這家*必吃*', set: { filter: 'food', fx: fxOf('intro', 'progress'), sub: 'bubble', title: 'yellow', accent: '#FF4D4F', sticker: '🔥', label: '' } },
  { id: 'jp', n: '清新日系', d: '低對比淡藍調', e: '🌿', bg: 'linear-gradient(135deg,#a1c4fd,#c2e9fb)', sample: '慢慢生活', set: { filter: 'jp', fx: fxOf(), sub: 'clean', title: 'hand', accent: '#FFFFFF', label: '' } },
  { id: 'neon', n: '霓虹夜景', d: '紫調＋發光字', e: '🌃', bg: 'linear-gradient(135deg,#200122,#6f0000 60%,#ff3df2)', sample: 'CITY *NIGHT*', set: { filter: 'night', fx: fxOf('vignette', 'pulse'), sub: 'neon', title: 'neon', accent: '#FF5FC8', label: '' } },
  { id: 'bw', n: '黑白質感', d: '高反差黑白＋顆粒', e: '🖤', bg: 'linear-gradient(135deg,#000,#777)', sample: '回憶', set: { filter: 'bw', fx: fxOf('grain', 'vignette'), sub: 'classic', title: 'cinema', titleDur: 3, accent: '#FFFFFF', label: '' } },
];
const ASPECTS = { '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '16:9': [16, 9], orig: null };
const ASPECT_N = { '9:16': '9:16 直式', '1:1': '1:1 方形', '4:5': '4:5 IG', '16:9': '16:9 橫式', orig: '原始比例' };
const FITS = { cover: '填滿裁切', blur: '完整＋模糊背景', black: '完整＋黑邊' };
const WMMODES = { fill: '智慧填補', blur: '模糊', mosaic: '馬賽克' };

// ---------- 狀態 ----------
const DEF = () => ({
  aspect: '9:16', fit: 'blur', posX: 0, posY: 0, q: 720, speed: 1, mute: false, trim: [0, 0],
  tpl: 'none', filter: 'none', adj: { b: 1, c: 1, s: 1 }, fx: fxOf(), accent: '#FFD400', label: '',
  title: { text: '', style: 'box', dur: 0, y: .14, size: 1, sticker: '' },
  sub: { style: 'classic', y: .76, size: 1, items: [] },
  wms: [],
});
let S = DEF();
let ready = false, dirty = true, tab = 'tpl', exporting = false, compareRaw = false;
let fileKey = '', objUrl = '', dur = 0, selWm = -1;
let actx = null, spk = null, adest = null;

// ---------- 小工具 ----------
const fmt = (t) => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0'); };
let toastT = 0;
function toast(msg, ms = 2200) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), ms); }
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114; };
let saveT = 0;
function save() { dirty = true; if (!fileKey) return; clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(fileKey, JSON.stringify(S)); localStorage.setItem('ve:last', JSON.stringify({ tpl: S.tpl })); } catch (e) {} }, 400); }
function ensureFont(text) { if (!document.fonts || !text) return; Promise.all([document.fonts.load(`900 40px "Noto Sans TC"`, text), document.fonts.load(`700 40px "Noto Serif TC"`, text)]).then(() => (dirty = true)).catch(() => {}); }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// ---------- 顏色處理 ----------
function cssFilter(f, a) {
  const b = (f.b || 1) * a.b, c = (f.c || 1) * a.c, s = (f.s ?? 1) * a.s;
  let out = '';
  if (b !== 1) out += `brightness(${b.toFixed(3)}) `;
  if (c !== 1) out += `contrast(${c.toFixed(3)}) `;
  if (s !== 1) out += `saturate(${s.toFixed(3)}) `;
  if (f.sep) out += `sepia(${f.sep}) `;
  return out.trim() || 'none';
}
function pixelColor(img, f, a) {
  const b = (f.b || 1) * a.b, c = (f.c || 1) * a.c, s = (f.s ?? 1) * a.s, sep = f.sep || 0;
  if (b === 1 && c === 1 && s === 1 && !sep) return false;
  const d = img.data, lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) lut[i] = (i * b - 127.5) * c + 127.5;
  for (let i = 0; i < d.length; i += 4) {
    let r = lut[d[i]], g = lut[d[i + 1]], bl = lut[d[i + 2]];
    if (s !== 1) { const l = .299 * r + .587 * g + .114 * bl; r = l + (r - l) * s; g = l + (g - l) * s; bl = l + (bl - l) * s; }
    if (sep) { const sr = .393 * r + .769 * g + .189 * bl, sg = .349 * r + .686 * g + .168 * bl, sb = .272 * r + .534 * g + .131 * bl; r += (sr - r) * sep; g += (sg - g) * sep; bl += (sb - bl) * sep; }
    d[i] = r; d[i + 1] = g; d[i + 2] = bl;
  }
  return true;
}
// 把 source 畫到 target 並套用濾鏡
function colorDraw(tc, source, w, h, f, a, raw) {
  if (raw || (f === FILTERS.none && a.b === 1 && a.c === 1 && a.s === 1)) { tc.drawImage(source, 0, 0, w, h); return; }
  if (FILTER_OK) { tc.filter = cssFilter(f, a); tc.drawImage(source, 0, 0, w, h); tc.filter = 'none'; }
  else { tc.drawImage(source, 0, 0, w, h); const img = tc.getImageData(0, 0, w, h); if (pixelColor(img, f, a)) tc.putImageData(img, 0, 0); }
  if (f.tint) { tc.globalCompositeOperation = 'soft-light'; tc.fillStyle = f.tint; tc.fillRect(0, 0, w, h); tc.globalCompositeOperation = 'source-over'; }
}

// ---------- 去浮水印 ----------
function blurRegion(x, y, w, h, k, smooth) {
  const tw = Math.max(1, Math.round(w / k)), th = Math.max(1, Math.round(h / k));
  tiny.width = tw; tiny.height = th;
  tctx.imageSmoothingEnabled = true; tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(work, x, y, w, h, 0, 0, tw, th);
  wctx.imageSmoothingEnabled = smooth; wctx.drawImage(tiny, 0, 0, tw, th, x, y, w, h); wctx.imageSmoothingEnabled = true;
}
// 用框外一圈像素往內插補（邊緣貼齊畫面邊界時，忽略那一側）
function fillRegion(x, y, w, h) {
  const W = work.width, H = work.height, m = 3;
  const hasL = x - m >= 0, hasR = x + w + m <= W, hasT = y - m >= 0, hasB = y + h + m <= H;
  if (!hasL && !hasR && !hasT && !hasB) return blurRegion(x, y, w, h, 12, true);
  const x0 = Math.max(0, x - m), y0 = Math.max(0, y - m), x1 = Math.min(W, x + w + m), y1 = Math.min(H, y + h + m);
  const rw = x1 - x0, rh = y1 - y0; if (rw < 3 || rh < 3) return;
  const img = wctx.getImageData(x0, y0, rw, rh), d = img.data;
  const ix0 = x - x0, iy0 = y - y0, ix1 = ix0 + w, iy1 = iy0 + h; // 內框（含）[ix0, ix1)
  const band = (px, py, dx, dy) => { let r = 0, g = 0, b = 0, n = 0; for (let k = 1; k <= m; k++) { const xx = px + dx * k, yy = py + dy * k; if (xx < 0 || yy < 0 || xx >= rw || yy >= rh) continue; const o = (yy * rw + xx) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; n++; } return n ? [r / n, g / n, b / n] : null; };
  const L = [], R = [], T = [], B = [];
  for (let j = iy0; j < iy1; j++) { L[j] = hasL ? band(ix0, j, -1, 0) : null; R[j] = hasR ? band(ix1 - 1, j, 1, 0) : null; }
  for (let i = ix0; i < ix1; i++) { T[i] = hasT ? band(i, iy0, 0, -1) : null; B[i] = hasB ? band(i, iy1 - 1, 0, 1) : null; }
  for (let j = iy0; j < iy1; j++) for (let i = ix0; i < ix1; i++) {
    let r = 0, g = 0, b = 0, ws = 0;
    const add = (c, dist) => { if (!c) return; const wt = 1 / (dist * dist); r += c[0] * wt; g += c[1] * wt; b += c[2] * wt; ws += wt; };
    add(L[j], i - ix0 + 1); add(R[j], ix1 - i); add(T[i], j - iy0 + 1); add(B[i], iy1 - j);
    if (!ws) continue;
    const o = (j * rw + i) * 4; d[o] = r / ws; d[o + 1] = g / ws; d[o + 2] = b / ws;
  }
  wctx.putImageData(img, x0, y0);
  // 柔化補上的區塊，避免條紋
  const k = Math.max(3, Math.min(w, h) / 6);
  blurRegion(x, y, w, h, k, true);
  blurRegion(x, y, w, h, Math.max(2, k / 2), true);
}
function applyWm(t) {
  const W = work.width, H = work.height;
  for (const b of S.wms) {
    if (t < b.s - 0.001 || (b.e != null && t > b.e + 0.001)) continue;
    const x = Math.round(b.x * W), y = Math.round(b.y * H), w = Math.round(b.w * W), h = Math.round(b.h * H);
    if (w < 2 || h < 2) continue;
    if (b.mode === 'mosaic') blurRegion(x, y, w, h, Math.max(6, Math.min(w, h) / 6), false);
    else if (b.mode === 'blur') { blurRegion(x, y, w, h, Math.max(4, Math.min(w, h) / 5), true); blurRegion(x, y, w, h, 3, true); }
    else fillRegion(x, y, w, h);
  }
}

// ---------- 文字 ----------
const mcache = new Map();
function cw(c, ch) { const k = c.font + '|' + ch; let v = mcache.get(k); if (v == null) { v = c.measureText(ch).width; if (mcache.size > 4000) mcache.clear(); mcache.set(k, v); } return v; }
// 斷行：回傳 [[{ch,hl}]]，支援 *重點* 與換行
function wrap(c, str, maxW, ls) {
  const out = []; let hl = false;
  for (const para of String(str).split('\n')) {
    let line = [], w = 0;
    for (const ch of para) {
      if (ch === '*') { hl = !hl; continue; }
      const cwid = cw(c, ch) + ls;
      if (w + cwid > maxW && line.length) {
        // 英數字盡量整個字一起換行
        let cut = line.length;
        if (/[A-Za-z0-9]/.test(ch)) { let k = line.length - 1; while (k > 0 && /[A-Za-z0-9]/.test(line[k].ch)) k--; if (k > 0 && k < line.length - 1) cut = k + 1; }
        const rest = line.slice(cut); out.push(line.slice(0, cut)); line = rest; w = rest.reduce((s, o) => s + cw(c, o.ch) + ls, 0);
      }
      line.push({ ch, hl }); w += cwid;
    }
    out.push(line);
  }
  return out.filter((l, i, a) => l.length || a.length === 1);
}
/* o: {cx, cy, size, weight, family, fill, hl, stroke, sw, box, glow, shadow, kara(0..1), karaFill, ls, maxW, scale, alpha, align, lh} */
function drawText(c, str, o) {
  if (!str || !String(str).replace(/\*/g, '').trim()) return null;
  const size = o.size, ls = o.ls || 0;
  c.save();
  c.font = `${o.weight || 700} ${size}px ${o.family || FONT}`;
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round'; c.miterLimit = 2;
  const lines = wrap(c, str, o.maxW, ls);
  const lh = size * (o.lh || 1.3), total = lines.length * lh;
  const widths = lines.map((l) => l.reduce((s, x) => s + cw(c, x.ch) + ls, 0) - ls);
  const maxw = Math.max(...widths, 0);
  c.globalAlpha = o.alpha ?? 1;
  if (o.scale && o.scale !== 1) { c.translate(o.cx, o.cy); c.scale(o.scale, o.scale); c.translate(-o.cx, -o.cy); }
  let top = o.cy - total / 2;
  const nChars = lines.reduce((s, l) => s + l.length, 0); let gi = 0;
  const karaN = o.kara != null ? o.kara * nChars : Infinity;
  lines.forEach((line, li) => {
    const w = widths[li], y = top + lh * li + lh / 2;
    const x0 = o.align === 'left' ? o.cx - maxw / 2 : o.cx - w / 2;
    if (o.box && line.length) {
      const px = size * .32, py = size * .14;
      c.fillStyle = o.box; rr(c, x0 - px, y - lh / 2 + py * .4, w + px * 2, lh - py * .8, size * .22); c.fill();
    }
    const xs = []; let x = x0; for (const it of line) { xs.push(x); x += cw(c, it.ch) + ls; }
    if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = size * (o.sw || .16); line.forEach((it, i) => c.strokeText(it.ch, xs[i], y)); }
    if (o.shadow) { c.shadowColor = o.shadow; c.shadowBlur = size * .25; c.shadowOffsetY = size * .06; }
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = size * .55; }
    line.forEach((it, i) => {
      const lit = gi + i < karaN;
      c.fillStyle = o.kara != null ? (lit ? o.karaFill : o.fill) : (it.hl ? (o.hl || o.fill) : o.fill);
      c.fillText(it.ch, xs[i], y);
      if (o.glow) c.fillText(it.ch, xs[i], y);
    });
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
    gi += line.length;
  });
  c.restore();
  return { w: maxw, h: total, top };
}

// ---------- 版面 ----------
function outSize() {
  const q = S.q, a = ASPECTS[S.aspect] || [work.width || 9, work.height || 16];
  let w, h; if (a[0] <= a[1]) { w = q; h = Math.round(q * a[1] / a[0]); } else { h = q; w = Math.round(q * a[0] / a[1]); }
  return [w & ~1, h & ~1];
}
function setCanvasSize() {
  let w, h;
  if (tab === 'wm' && !exporting && ready) { w = work.width; h = work.height; } else [w, h] = outSize();
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  fitCanvasCss(); dirty = true;
}
function fitCanvasCss() {
  const st = $('#stage'); const aw = st.clientWidth - 24, ah = st.clientHeight - 8;
  const s = Math.min(aw / cv.width, ah / cv.height);
  cv.style.width = Math.max(10, cv.width * s) + 'px'; cv.style.height = Math.max(10, cv.height * s) + 'px';
}

// ---------- 特效 ----------
let grainC = null;
function grain() { if (grainC) return grainC; grainC = document.createElement('canvas'); grainC.width = grainC.height = 256; const g = grainC.getContext('2d'); const im = g.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return grainC; }
const BPM = 120;
const beatPhase = (ot) => (ot * BPM / 60) % 1;
function zoomFx(ot) {
  let z = 1;
  if (S.fx.intro && ot < .8) { const p = ot / .8; z *= 1 + .18 * Math.pow(1 - p, 3); }
  if (S.fx.pulse) { const ph = beatPhase(ot); z *= 1 + .06 * Math.max(0, 1 - ph * 4); }
  return z;
}
const today = (() => { const d = new Date(); return `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${d.getDate()}`; })();

// ---------- 繪製 ----------
let lastWorkT = -1, lastWorkKey = '';
function drawWork(t) {
  const key = JSON.stringify([S.filter, S.adj, S.wms, compareRaw]);
  if (t === lastWorkT && key === lastWorkKey && video.paused) return;
  lastWorkT = t; lastWorkKey = key;
  const W = work.width, H = work.height;
  colorDraw(wctx, video, W, H, FILTERS[S.filter] || FILTERS.none, S.adj, compareRaw);
  if (!compareRaw) applyWm(t);
}
function render() {
  if (!ready) return;
  const t = video.currentTime;
  drawWork(t);
  const W = cv.width, H = cv.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (tab === 'wm' && !exporting) { ctx.drawImage(work, 0, 0, W, H); drawWmBoxes(); return; }
  const ot = Math.max(0, (t - S.trim[0]) / S.speed);
  const len = Math.max(.01, S.trim[1] - S.trim[0]);
  const sw = work.width, sh = work.height;
  // 背景
  if (S.fit === 'blur') {
    bgc.width = Math.max(4, Math.round(sw / 24)); bgc.height = Math.max(4, Math.round(sh / 24));
    bgctx.drawImage(work, 0, 0, bgc.width, bgc.height);
    const s = Math.max(W / sw, H / sh) * 1.1;
    ctx.imageSmoothingEnabled = true; ctx.drawImage(bgc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, 0, W, H);
  } else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  // 主畫面
  const cover = S.fit === 'cover', z = zoomFx(ot);
  const sc = (cover ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) * z;
  const dw = sw * sc, dh = sh * sc;
  let dx = (W - dw) / 2, dy = (H - dh) / 2;
  if (dw > W) dx = (W - dw) / 2 * (1 + S.posX * (cover ? 1 : 0) ) ;
  if (dh > H) dy = (H - dh) / 2 * (1 + S.posY * (cover ? 1 : 0));
  if (!cover && z > 1) { dx = (W - dw) / 2; dy = (H - dh) / 2; }
  ctx.drawImage(work, dx, dy, dw, dh);
  const u = Math.min(W, H);
  // 卡點閃白
  if (S.fx.flash) { const ph = beatPhase(ot); if (ph < .12) { ctx.fillStyle = `rgba(255,255,255,${(.12 - ph) / .12 * .35})`; ctx.fillRect(0, 0, W, H); } }
  if (S.fx.vignette) { const g = ctx.createRadialGradient(W / 2, H / 2, u * .35, W / 2, H / 2, Math.hypot(W, H) / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (S.fx.grain) { const gc = grain(); ctx.save(); ctx.globalAlpha = .13; ctx.globalCompositeOperation = 'overlay'; const p = ctx.createPattern(gc, 'repeat'); ctx.translate(Math.random() * 256, Math.random() * 256); ctx.fillStyle = p; ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore(); }
  if (S.fx.frame) { const b = u * .035; ctx.fillStyle = '#F7F3EA'; ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.fillRect(0, 0, b, H); ctx.fillRect(W - b, 0, b, H); }
  if (S.fx.letterbox) { const bh = W < H ? H * .085 : Math.max(0, (H - W / 2.39) / 2); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
  // 標題
  drawTitle(ot, u, W, H);
  // 字幕
  const cur = S.sub.items.find((s) => t >= s.s && t < s.e);
  if (cur) {
    const st = SUBSTYLES[S.sub.style] || SUBSTYLES.classic;
    let scale = 1;
    if (st.pop) { const p = clamp((t - cur.s) / S.speed / .18, 0, 1); scale = .6 + .4 * (1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)); }
    drawText(ctx, cur.text, { cx: W / 2, cy: H * S.sub.y, size: u * .064 * S.sub.size * (st.pop ? 1.12 : 1), weight: st.w, fill: st.fill, hl: st.hl || S.accent, stroke: st.stroke, sw: st.sw, box: st.box, glow: st.glow, shadow: st.shadow, maxW: W * .86, scale, kara: st.kara ? clamp((t - cur.s) / Math.max(.2, (cur.e - cur.s) * .9), 0, 1) : null, karaFill: S.accent === '#FFFFFF' ? '#FFE100' : S.accent });
  }
  // 角落標籤
  if (S.label) {
    ctx.save(); const fs = u * .044; ctx.font = `900 ${fs}px ${FONT}`; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(S.label).width, x = u * .05 + (S.fx.frame ? u * .035 : 0), y = (S.fx.letterbox && W < H ? H * .085 : 0) + u * .05 + (S.fx.frame ? u * .035 : 0);
    ctx.fillStyle = S.accent; rr(ctx, x, y, tw + fs * 1.1, fs * 1.7, fs * .35); ctx.fill();
    ctx.fillStyle = lum(S.accent) > 150 ? '#111' : '#fff'; ctx.fillText(S.label, x + fs * .55, y + fs * .87); ctx.restore();
  }
  if (S.fx.date) { ctx.save(); const fs = u * .045; ctx.font = `700 ${fs}px "Courier New",ui-monospace,monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#FF9A3C'; ctx.shadowColor = 'rgba(255,90,20,.9)'; ctx.shadowBlur = fs * .4; const off = S.fx.frame ? u * .035 : 0; ctx.fillText(today, W - u * .06 - off, H - u * .07 - off - (S.fx.progress ? u * .02 : 0)); ctx.restore(); }
  if (S.fx.progress) { const bh = Math.max(5, u * .009), p = clamp((t - S.trim[0]) / len, 0, 1); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, H - bh, W, bh); ctx.fillStyle = S.accent; ctx.fillRect(0, H - bh, W * p, bh); }
}
function drawTitle(ot, u, W, H) {
  const T = S.title; if (!T.text.trim()) return;
  let alpha = 1;
  if (T.dur) { if (ot > T.dur) return; alpha = clamp(Math.min(ot / .4, (T.dur - ot) / .5), 0, 1); }
  else alpha = clamp(ot / .3, 0, 1);
  if (!exporting && video.paused) alpha = 1; // 暫停編輯時完整顯示
  const size = u * .095 * T.size, cy = H * T.y, maxW = W * .84, acc = S.accent;
  const darkTxt = lum(acc) > 150;
  let r;
  switch (T.style) {
    case 'yellow': r = drawText(ctx, T.text, { cx: W / 2, cy, size, weight: 900, fill: '#FFE100', hl: acc === '#FFE100' || acc === '#FFD400' ? '#fff' : acc, stroke: '#000', sw: .24, maxW, alpha, lh: 1.22 }); break;
    case 'outline': r = drawText(ctx, T.text, { cx: W / 2, cy, size, weight: 900, fill: '#fff', hl: acc, stroke: acc === '#FFFFFF' ? '#000' : acc, sw: .22, maxW, alpha, lh: 1.22 }); break;
    case 'cinema': r = drawText(ctx, T.text, { cx: W / 2, cy, size: size * .8, weight: 700, family: SERIF, fill: '#fff', hl: acc, ls: size * .25, maxW, alpha, shadow: 'rgba(0,0,0,.6)' }); break;
    case 'hand': r = drawText(ctx, T.text, { cx: W / 2, cy, size: size * .85, weight: 900, family: SERIF, fill: '#fff', hl: acc === '#FFFFFF' ? '#FFE9A8' : acc, maxW, alpha, shadow: 'rgba(0,0,0,.7)', ls: size * .04 }); break;
    case 'neon': r = drawText(ctx, T.text, { cx: W / 2, cy, size, weight: 900, fill: '#fff', hl: '#fff', glow: acc === '#FFFFFF' ? '#3df2ff' : acc, maxW, alpha }); break;
    default: r = drawText(ctx, T.text, { cx: W / 2, cy, size, weight: 900, fill: darkTxt ? '#111' : '#fff', hl: darkTxt ? '#E8322C' : '#FFE100', box: acc, maxW, alpha, lh: 1.36 });
  }
  if (T.sticker && r) {
    const bob = Math.sin(ot * 6) * u * .01, s = size * 1.05;
    ctx.save(); ctx.globalAlpha = alpha; ctx.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.translate(Math.min(W - s * .6, W / 2 + r.w / 2 + s * .45), r.top + s * .1 + bob); ctx.rotate(.18); ctx.fillText(T.sticker, 0, 0); ctx.restore();
  }
}
function drawWmBoxes() {
  const W = cv.width, H = cv.height, hs = Math.max(8, W / 70);
  ctx.save(); ctx.lineWidth = Math.max(2, W / 360);
  S.wms.forEach((b, i) => {
    const x = b.x * W, y = b.y * H, w = b.w * W, h = b.h * H, on = i === selWm;
    const t = video.currentTime, active = !(t < b.s - .001 || (b.e != null && t > b.e + .001));
    ctx.setLineDash(on ? [] : [W / 80, W / 120]);
    ctx.strokeStyle = on ? '#FFC93C' : active ? '#fff' : 'rgba(255,255,255,.4)';
    ctx.fillStyle = on ? 'rgba(255,201,60,.12)' : 'rgba(255,255,255,.06)';
    ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);
    ctx.fillStyle = on ? '#FFC93C' : '#fff';
    ctx.font = `700 ${Math.max(12, W / 40)}px ${FONT}`; ctx.textBaseline = 'bottom';
    ctx.fillText(String(i + 1), x + 3, y - 3 < 14 ? y + h + Math.max(14, W / 40) : y - 3);
    if (on) for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { ctx.beginPath(); ctx.arc(cx, cy, hs, 0, Math.PI * 2); ctx.fill(); }
  });
  if (drag && drag.kind === 'new') { ctx.setLineDash([6, 4]); ctx.strokeStyle = '#FFC93C'; const r = normRect(drag.x0, drag.y0, drag.x1, drag.y1); ctx.strokeRect(r.x * W, r.y * H, r.w * W, r.h * H); }
  ctx.restore();
}

// ---------- 浮水印框操作 ----------
let drag = null;
const normRect = (x0, y0, x1, y1) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) });
function ptr(e) { const r = cv.getBoundingClientRect(); return { x: clamp((e.clientX - r.left) / r.width, 0, 1), y: clamp((e.clientY - r.top) / r.height, 0, 1), sx: r.width, sy: r.height }; }
cv.addEventListener('pointerdown', (e) => {
  if (tab !== 'wm' || !ready || exporting) return;
  e.preventDefault(); cv.setPointerCapture(e.pointerId);
  const p = ptr(e), tolX = 22 / p.sx, tolY = 22 / p.sy;
  const order = selWm >= 0 ? [selWm, ...S.wms.map((_, i) => i).filter((i) => i !== selWm)] : S.wms.map((_, i) => i);
  for (const i of order) {
    const b = S.wms[i];
    const corners = [[b.x, b.y, 'tl'], [b.x + b.w, b.y, 'tr'], [b.x, b.y + b.h, 'bl'], [b.x + b.w, b.y + b.h, 'br']];
    if (i === selWm) for (const [cx, cy, c] of corners) if (Math.abs(p.x - cx) < tolX && Math.abs(p.y - cy) < tolY) { drag = { kind: 'resize', i, c, b0: { ...b } }; return; }
  }
  for (const i of order) { const b = S.wms[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { selWm = i; drag = { kind: 'move', i, px: p.x, py: p.y, b0: { ...b } }; renderWmList(); dirty = true; return; } }
  drag = { kind: 'new', x0: p.x, y0: p.y, x1: p.x, y1: p.y };
});
cv.addEventListener('pointermove', (e) => {
  if (!drag) return; const p = ptr(e);
  if (drag.kind === 'new') { drag.x1 = p.x; drag.y1 = p.y; }
  else if (drag.kind === 'move') { const b = S.wms[drag.i], b0 = drag.b0; b.x = clamp(b0.x + p.x - drag.px, 0, 1 - b.w); b.y = clamp(b0.y + p.y - drag.py, 0, 1 - b.h); }
  else { const b = S.wms[drag.i], b0 = drag.b0; let x0 = b0.x, y0 = b0.y, x1 = b0.x + b0.w, y1 = b0.y + b0.h; if (drag.c[1] === 'l') x0 = p.x; else x1 = p.x; if (drag.c[0] === 't') y0 = p.y; else y1 = p.y; const r = normRect(x0, y0, x1, y1); r.w = Math.max(.01, r.w); r.h = Math.max(.01, r.h); Object.assign(b, r); }
  lastWorkKey = ''; dirty = true;
});
const endDrag = () => {
  if (!drag) return;
  if (drag.kind === 'new') { const r = normRect(drag.x0, drag.y0, drag.x1, drag.y1); if (r.w > .015 && r.h > .01) { S.wms.push({ ...r, mode: 'fill', s: 0, e: null }); selWm = S.wms.length - 1; } }
  drag = null; renderWmList(); save(); lastWorkKey = '';
};
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);

// ---------- 音訊（匯出要把原聲錄進去） ----------
function ensureAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC(); const src = actx.createMediaElementSource(video);
    spk = actx.createGain(); src.connect(spk); spk.connect(actx.destination);
    adest = actx.createMediaStreamDestination(); src.connect(adest);
    applyMute();
  } catch (e) { console.warn('audio', e); actx = null; }
}
function applyMute() { if (spk) { spk.gain.value = S.mute || exporting ? 0 : 1; video.muted = false; } else video.muted = S.mute; $('#muteBtn').textContent = S.mute ? '原聲 關' : '原聲 開'; }

// ---------- 載入影片 ----------
function loadFile(f) {
  if (!f) return;
  if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v|webm|3gp|mkv)$/i.test(f.name)) { toast('請選擇影片檔'); return; }
  ready = false; video.pause();
  if (objUrl) URL.revokeObjectURL(objUrl);
  objUrl = URL.createObjectURL(f); fileKey = 've:' + f.name + ':' + f.size;
  video.src = objUrl; video.load();
  $('#empty').hidden = true; $('#hint').hidden = false; $('#hint').textContent = '讀取影片中…';
}
['#file', '#file2'].forEach((s) => $(s).addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; }));
video.addEventListener('loadedmetadata', () => {
  dur = isFinite(video.duration) ? video.duration : 0;
  if (!dur || !video.videoWidth) return;
  const cap = FILTER_OK ? 1280 : 960, sc = Math.min(1, cap / Math.max(video.videoWidth, video.videoHeight));
  work.width = Math.round(video.videoWidth * sc) & ~1; work.height = Math.round(video.videoHeight * sc) & ~1;
  let saved = null; try { saved = JSON.parse(localStorage.getItem(fileKey) || 'null'); } catch (e) {}
  if (saved) { S = Object.assign(DEF(), saved); S.fx = Object.assign(fxOf(), saved.fx); toast('已還原這支影片上次的編輯'); }
  else {
    const keep = { aspect: S.aspect, q: S.q }; S = DEF(); Object.assign(S, keep);
    S.fit = video.videoWidth >= video.videoHeight ? 'blur' : 'cover';
    let last = null; try { last = JSON.parse(localStorage.getItem('ve:last') || 'null'); } catch (e) {}
    applyTemplate(last?.tpl && last.tpl !== 'none' ? last.tpl : 'none', true);
  }
  S.trim = [clamp(S.trim[0] || 0, 0, dur), S.trim[1] > 0 ? clamp(S.trim[1], 0, dur) : dur];
  if (S.trim[1] - S.trim[0] < .3) S.trim = [0, dur];
  ready = true; $('#hint').hidden = true; $('#exportBtn').disabled = false; $('#reupl').hidden = false;
  video.currentTime = Math.max(S.trim[0], .01);
  syncUI(); setCanvasSize(); buildThumbs(); lastWorkKey = '';
  ensureFont(S.title.text + S.sub.items.map((s) => s.text).join('') + S.label);
});
video.addEventListener('seeked', () => { dirty = true; lastWorkKey = ''; });
video.addEventListener('loadeddata', () => { dirty = true; lastWorkKey = ''; });
video.addEventListener('play', () => setPlayIco(true));
video.addEventListener('pause', () => setPlayIco(false));
video.addEventListener('error', () => { if (!video.src) return; $('#hint').hidden = true; $('#empty').hidden = false; toast('這個影片格式在此瀏覽器無法播放（部分 Android 不支援 iPhone 的 HEVC），請換一支或先轉成 MP4', 5000); });
function setPlayIco(on) { $('#playIco').innerHTML = on ? '<rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>'; }

// 時間軸縮圖
let thumbJob = 0;
async function buildThumbs() {
  const job = ++thumbJob, strip = $('#strip'), dpr = Math.min(2, devicePixelRatio || 1);
  strip.width = Math.round(strip.clientWidth * dpr); strip.height = Math.round(strip.clientHeight * dpr);
  const sc = strip.getContext('2d'); sc.fillStyle = '#22252C'; sc.fillRect(0, 0, strip.width, strip.height);
  const tv = document.createElement('video'); tv.muted = true; tv.playsInline = true; tv.preload = 'auto'; tv.src = objUrl;
  const once = (ev, ms) => new Promise((res) => { const to = setTimeout(res, ms); tv.addEventListener(ev, () => { clearTimeout(to); res(); }, { once: true }); });
  await once('loadeddata', 4000);
  if (job !== thumbJob || !tv.videoWidth) return;
  const th = strip.height, tw = th * tv.videoWidth / tv.videoHeight, n = Math.max(1, Math.ceil(strip.width / tw));
  for (let i = 0; i < n; i++) {
    if (job !== thumbJob) return;
    tv.currentTime = Math.min(dur - .05, (i + .5) * dur / n); await once('seeked', 2500);
    try { sc.drawImage(tv, i * tw, 0, tw, th); } catch (e) {}
  }
  tv.removeAttribute('src'); tv.load();
}

// ---------- 播放與時間軸 ----------
function togglePlay() {
  if (!ready || exporting) return; ensureAudio();
  if (video.paused) { if (video.currentTime >= S.trim[1] - .05 || video.currentTime < S.trim[0]) video.currentTime = S.trim[0]; video.playbackRate = S.speed; video.play().catch(() => toast('無法播放，請再點一次')); }
  else video.pause();
}
$('#playBtn').addEventListener('click', togglePlay);
cv.addEventListener('click', () => { if (tab !== 'wm') togglePlay(); });
$('#muteBtn').addEventListener('click', () => { S.mute = !S.mute; applyMute(); save(); });
const cmp = $('#cmpBtn');
const cmpOn = (e) => { e.preventDefault(); compareRaw = true; lastWorkKey = ''; dirty = true; }, cmpOff = () => { compareRaw = false; lastWorkKey = ''; dirty = true; };
cmp.addEventListener('pointerdown', cmpOn); ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => cmp.addEventListener(ev, cmpOff));
cmp.addEventListener('contextmenu', (e) => e.preventDefault());

const tl = $('#tl');
let tlDrag = null;
const tlT = (e) => { const r = tl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * dur; };
tl.addEventListener('pointerdown', (e) => {
  if (!ready || exporting) return; e.preventDefault(); tl.setPointerCapture(e.pointerId);
  const h = e.target.dataset.h; video.pause();
  tlDrag = h != null ? { h: +h } : { h: -1 };
  tlMove(e);
});
function tlMove(e) {
  if (!tlDrag) return; const t = tlT(e);
  if (tlDrag.h === 0) { S.trim[0] = clamp(t, 0, S.trim[1] - .3); video.currentTime = S.trim[0]; }
  else if (tlDrag.h === 1) { S.trim[1] = clamp(t, S.trim[0] + .3, dur); video.currentTime = S.trim[1] - .02; }
  else video.currentTime = t;
  updateTimeline();
}
tl.addEventListener('pointermove', tlMove);
const tlEnd = () => { if (tlDrag && tlDrag.h >= 0) { save(); syncEdit(); } tlDrag = null; };
tl.addEventListener('pointerup', tlEnd); tl.addEventListener('pointercancel', tlEnd);
function updateTimeline() {
  if (!dur) return;
  const a = S.trim[0] / dur * 100, b = S.trim[1] / dur * 100, p = video.currentTime / dur * 100;
  $('#shL').style.width = a + '%'; $('#shR').style.width = (100 - b) + '%';
  $('#hdL').style.left = a + '%'; $('#hdR').style.left = b + '%';
  $('#win').style.left = a + '%'; $('#win').style.width = (b - a) + '%';
  $('#ph').style.left = p + '%';
  $('#time').innerHTML = `<b>${fmt(video.currentTime - S.trim[0])}</b> / ${fmt((S.trim[1] - S.trim[0]) / S.speed)}${S.speed !== 1 ? ` <small>(${S.speed}x)</small>` : ''}`;
}
function updateMarks() { $('#marks').innerHTML = dur ? S.sub.items.map((s) => `<i style="left:${s.s / dur * 100}%;width:${Math.max(.4, (s.e - s.s) / dur * 100)}%"></i>`).join('') : ''; }

// ---------- 主迴圈 ----------
let lastCur = null;
function loop() {
  requestAnimationFrame(loop);
  if (!ready) return;
  if (exporting) { exportTick(); }
  else if (!video.paused && video.currentTime >= S.trim[1]) { video.currentTime = S.trim[0]; }
  if (!video.paused || dirty) {
    dirty = false; render(); updateTimeline();
    if (tab === 'sub') { const c = S.sub.items.findIndex((s) => video.currentTime >= s.s && video.currentTime < s.e); if (c !== lastCur) { lastCur = c; document.querySelectorAll('.si').forEach((el, i) => el.classList.toggle('cur', i === c)); } }
  }
}
requestAnimationFrame(loop);
window.addEventListener('resize', () => { fitCanvasCss(); updateTimeline(); });

// ---------- 分頁 ----------
function setTab(t) {
  tab = t;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  document.querySelectorAll('[data-p]').forEach((p) => (p.hidden = p.dataset.p !== t));
  $('#stage').classList.toggle('wm', t === 'wm');
  $('#cmpBtn').hidden = !(t === 'wm' || t === 'filter');
  $('#hint').hidden = !(t === 'wm' && ready); if (t === 'wm' && ready) $('#hint').textContent = '在畫面上拖曳框出浮水印';
  if (t === 'filter') buildFilterThumbs();
  if (t === 'sub') renderSubList();
  if (t === 'wm') renderWmList();
  $('#panel').scrollTop = 0;
  setCanvasSize(); lastWorkKey = '';
}
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) setTab(b.dataset.t); });

// chips 產生器
function chips(el, items, cur, on) {
  el.innerHTML = items.map(([v, n]) => `<button class="chip${String(v) === String(cur) ? ' on' : ''}" data-v="${v}">${n}</button>`).join('');
  el.onclick = (e) => { const b = e.target.closest('.chip'); if (!b) return; on(b.dataset.v); };
}
function range(id, get, set, f = (v) => v) {
  const el = $('#' + id), o = $('#' + id + 'O'); el.value = get(); if (o) o.textContent = f(+el.value);
  el.oninput = () => { set(+el.value); if (o) o.textContent = f(+el.value); lastWorkKey = ''; save(); };
}
const pct = (v) => Math.round(v * 100) + '%';

// ---------- 模板 ----------
function applyTemplate(id, silent) {
  const tp = TEMPLATES.find((x) => x.id === id) || TEMPLATES[0], st = tp.set;
  S.tpl = tp.id; S.filter = st.filter; S.fx = { ...st.fx }; S.sub.style = st.sub; S.title.style = st.title; S.accent = st.accent;
  S.title.dur = st.titleDur || 0; S.title.sticker = st.sticker || ''; S.label = st.label || '';
  if (tp.sample && (!S.title.text.trim() || TEMPLATES.some((x) => x.sample === S.title.text))) S.title.text = tp.sample;
  if (tp.id === 'none' && TEMPLATES.some((x) => x.sample === S.title.text)) S.title.text = '';
  S.adj = { b: 1, c: 1, s: 1 };
  ensureFont(S.title.text + S.label);
  if (!silent) { syncUI(); save(); toast(`已套用「${tp.n}」`); }
}
function renderTpls() {
  $('#tpls').innerHTML = TEMPLATES.map((t) => `<button class="tpl${S.tpl === t.id ? ' on' : ''}" data-id="${t.id}"><div class="th" style="background:${t.bg}">${t.e}<em>${(t.sample || '').replace(/\*/g, '')}</em></div><b>${t.n}</b><span>${t.d}</span></button>`).join('');
}
$('#tpls').addEventListener('click', (e) => { const b = e.target.closest('.tpl'); if (b) applyTemplate(b.dataset.id); });

// ---------- 字幕 ----------
function renderSubList() {
  const el = $('#subList'); $('#subCount').textContent = S.sub.items.length ? `共 ${S.sub.items.length} 句` : '';
  if (!S.sub.items.length) { el.innerHTML = '<p class="note">還沒有字幕。貼上講稿按「產生字幕」，或在目前時間加一句。</p>'; updateMarks(); return; }
  el.innerHTML = S.sub.items.map((s, i) => `<div class="si" data-i="${i}"><div class="tm"><button data-a="go">${fmt(s.s)} → ${fmt(s.e)}</button><button data-a="in">起點</button><button data-a="out">終點</button><button class="x" data-a="del" aria-label="刪除">✕</button></div><input data-a="txt" value="${s.text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"></div>`).join('');
  updateMarks(); lastCur = null;
}
$('#subList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const i = +b.closest('.si').dataset.i, s = S.sub.items[i], t = video.currentTime;
  if (b.dataset.a === 'go') { video.pause(); video.currentTime = s.s + .01; }
  else if (b.dataset.a === 'in') { s.s = Math.min(t, s.e - .1); sortSubs(); }
  else if (b.dataset.a === 'out') { s.e = Math.max(t, s.s + .1); sortSubs(); }
  else if (b.dataset.a === 'del') { S.sub.items.splice(i, 1); renderSubList(); }
  save();
});
$('#subList').addEventListener('input', (e) => { if (e.target.dataset.a !== 'txt') return; const i = +e.target.closest('.si').dataset.i; S.sub.items[i].text = e.target.value; ensureFont(e.target.value); save(); });
function sortSubs() { S.sub.items.sort((a, b) => a.s - b.s); renderSubList(); }
function splitScript(txt) {
  const out = [];
  for (const raw of txt.split(/\n+/)) {
    const parts = raw.split(/(?<=[。！？!?；;…])|[，,、]\s*/).map((x) => x.replace(/[。；;]$/, '').trim()).filter(Boolean);
    for (let p of parts) { while ([...p.replace(/\*/g, '')].length > 18) { const arr = [...p]; let cut = 16; out.push(arr.slice(0, cut).join('')); p = arr.slice(cut).join(''); } if (p) out.push(p); }
  }
  // 修正被切斷的 *重點*
  return out.map((s) => ((s.match(/\*/g) || []).length % 2 ? s.replace(/\*/g, '') : s));
}
$('#genSub').addEventListener('click', () => {
  const txt = $('#script').value.trim(); if (!txt) { toast('先把講稿貼進上面的框'); return; }
  if (!ready) { toast('請先上傳影片'); return; }
  const parts = splitScript(txt); if (!parts.length) return;
  const a = S.trim[0], b = S.trim[1], len = b - a, weights = parts.map((p) => Math.max(3, [...p.replace(/\*/g, '')].length) + 1.5), sum = weights.reduce((x, y) => x + y, 0);
  let t = a; S.sub.items = parts.map((p, i) => { const d = len * weights[i] / sum; const it = { s: +t.toFixed(2), e: +(t + d).toFixed(2), text: p }; t += d; return it; });
  ensureFont(txt); renderSubList(); save(); toast(`已產生 ${parts.length} 句字幕，可再微調時間`);
});
$('#addSub').addEventListener('click', () => {
  if (!ready) { toast('請先上傳影片'); return; }
  const t = video.currentTime, next = S.sub.items.find((s) => s.s > t);
  S.sub.items.push({ s: +t.toFixed(2), e: +Math.min(next ? next.s : S.trim[1], t + 2).toFixed(2), text: '輸入字幕' });
  sortSubs(); save();
  const idx = S.sub.items.findIndex((s) => Math.abs(s.s - t) < .01); const inp = document.querySelectorAll('.si input')[idx]; if (inp) { inp.focus(); inp.select(); }
});
$('#clrSub').addEventListener('click', () => { if (S.sub.items.length && !confirm('清空所有字幕？')) return; S.sub.items = []; renderSubList(); save(); });
const srtT = (s) => { const m = s.trim().match(/(?:(\d+):)?(\d+):(\d+)[,.](\d+)/); return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : 0; };
$('#srtIn').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const txt = (await f.text()).replace(/\r/g, ''); const items = [];
  for (const blk of txt.split(/\n\s*\n/)) { const m = blk.match(/([\d:.,]+)\s*-->\s*([\d:.,]+)[^\n]*\n([\s\S]+)/); if (m) items.push({ s: srtT(m[1]), e: srtT(m[2]), text: m[3].replace(/<[^>]+>/g, '').trim().replace(/\n+/g, ' ') }); }
  if (!items.length) { toast('讀不到字幕內容，請確認是 SRT 或 VTT 檔'); return; }
  S.sub.items = items.sort((a, b) => a.s - b.s); ensureFont(items.map((x) => x.text).join('')); renderSubList(); save(); toast(`已匯入 ${items.length} 句`);
});
$('#srtOut').addEventListener('click', () => {
  if (!S.sub.items.length) { toast('目前沒有字幕'); return; }
  const ts = (t) => { const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t) % 60, ms = Math.round((t % 1) * 1000) % 1000; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`; };
  const body = S.sub.items.map((s, i) => `${i + 1}\n${ts(s.s)} --> ${ts(s.e)}\n${s.text.replace(/\*/g, '')}\n`).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' })); a.download = 'subtitles.srt'; a.click();
});

// ---------- 去浮水印列表 ----------
function renderWmList() {
  $('#wmCount').textContent = S.wms.length ? `共 ${S.wms.length} 個` : '';
  chips($('#wmModes'), Object.entries(WMMODES), selWm >= 0 ? S.wms[selWm]?.mode : '', (v) => { if (selWm < 0) { toast('先在畫面上框選一個浮水印'); return; } S.wms[selWm].mode = v; renderWmList(); save(); lastWorkKey = ''; });
  $('#wmList').innerHTML = S.wms.length ? S.wms.map((b, i) => `<div class="wmi${i === selWm ? ' on' : ''}" data-i="${i}"><b>框 ${i + 1}</b><span class="note">${WMMODES[b.mode]}</span><span class="rng">出現時間：${b.s <= 0 && b.e == null ? '全片' : `${fmt(b.s)} → ${b.e == null ? '結尾' : fmt(b.e)}`}</span><button class="btn sm" data-a="s">從這裡開始</button><button class="btn sm" data-a="e">到這裡結束</button><button class="btn sm ghost" data-a="all">全片</button><button class="btn sm ghost" data-a="del" style="color:var(--a2)">刪除</button></div>`).join('') : '<p class="note">尚未框選。</p>';
}
$('#wmList').addEventListener('click', (e) => {
  const row = e.target.closest('.wmi'); if (!row) return; const i = +row.dataset.i, b = S.wms[i], a = e.target.dataset.a, t = video.currentTime;
  selWm = i;
  if (a === 's') b.s = b.e != null ? Math.min(t, b.e - .1) : t;
  else if (a === 'e') b.e = Math.max(t, b.s + .1);
  else if (a === 'all') { b.s = 0; b.e = null; }
  else if (a === 'del') { S.wms.splice(i, 1); selWm = -1; }
  renderWmList(); save(); lastWorkKey = '';
});
$('#wmClear').addEventListener('click', () => { if (S.wms.length && !confirm('清除所有浮水印框？')) return; S.wms = []; selWm = -1; renderWmList(); save(); lastWorkKey = ''; });

// ---------- 濾鏡縮圖 ----------
function buildFilterThumbs() {
  const el = $('#filters');
  el.innerHTML = Object.entries(FILTERS).map(([k, f]) => `<button class="fi${S.filter === k ? ' on' : ''}" data-k="${k}"><canvas width="96" height="96"></canvas>${f.n}</button>`).join('');
  if (!ready) return;
  const src = document.createElement('canvas'); src.width = src.height = 96; const sx = src.getContext('2d');
  const vw = video.videoWidth, vh = video.videoHeight, m = Math.min(vw, vh);
  try { sx.drawImage(video, (vw - m) / 2, (vh - m) / 2, m, m, 0, 0, 96, 96); } catch (e) { return; }
  el.querySelectorAll('.fi').forEach((b) => { const c = b.querySelector('canvas').getContext('2d', { willReadFrequently: true }); colorDraw(c, src, 96, 96, FILTERS[b.dataset.k], { b: 1, c: 1, s: 1 }); });
}
$('#filters').addEventListener('click', (e) => { const b = e.target.closest('.fi'); if (!b) return; S.filter = b.dataset.k; document.querySelectorAll('.fi').forEach((x) => x.classList.toggle('on', x === b)); lastWorkKey = ''; save(); });
$('#adjReset').addEventListener('click', () => { S.adj = { b: 1, c: 1, s: 1 }; syncFilter(); lastWorkKey = ''; save(); });

// ---------- 同步介面 ----------
function syncFilter() {
  range('adjB', () => S.adj.b, (v) => (S.adj.b = v), pct); range('adjC', () => S.adj.c, (v) => (S.adj.c = v), pct); range('adjS', () => S.adj.s, (v) => (S.adj.s = v), pct);
  if (tab === 'filter') buildFilterThumbs();
}
function syncEdit() {
  $('#trimInfo').textContent = dur ? `${fmt(S.trim[0])} → ${fmt(S.trim[1])}（${(S.trim[1] - S.trim[0]).toFixed(1)} 秒）` : '';
  chips($('#aspects'), Object.entries(ASPECT_N), S.aspect, (v) => { S.aspect = v; syncEdit(); setCanvasSize(); save(); });
  chips($('#fits'), Object.entries(FITS), S.fit, (v) => { S.fit = v; syncEdit(); save(); });
  $('#posRow').hidden = $('#posRowY').hidden = S.fit !== 'cover';
  range('posX', () => S.posX, (v) => (S.posX = v), (v) => (v === 0 ? '置中' : v < 0 ? '偏左' : '偏右'));
  range('posY', () => S.posY, (v) => (S.posY = v), (v) => (v === 0 ? '置中' : v < 0 ? '偏上' : '偏下'));
  chips($('#speeds'), [[.5, '0.5x'], [.75, '0.75x'], [1, '1x'], [1.25, '1.25x'], [1.5, '1.5x'], [2, '2x']], S.speed, (v) => { S.speed = +v; video.playbackRate = S.speed; syncEdit(); save(); updateTimeline(); });
  $('#fxs').innerHTML = Object.entries(FX).map(([k, n]) => `<label><input type="checkbox" data-k="${k}"${S.fx[k] ? ' checked' : ''}>${n}</label>`).join('');
  chips($('#quals'), [[720, '720p（建議）'], [1080, '1080p']], S.q, (v) => { S.q = +v; syncEdit(); setCanvasSize(); save(); });
}
$('#fxs').addEventListener('change', (e) => { const k = e.target.dataset.k; if (k) { S.fx[k] = e.target.checked; save(); } });
$('#setIn').addEventListener('click', () => { S.trim[0] = clamp(video.currentTime, 0, S.trim[1] - .3); syncEdit(); updateTimeline(); save(); });
$('#setOut').addEventListener('click', () => { S.trim[1] = clamp(video.currentTime, S.trim[0] + .3, dur); syncEdit(); updateTimeline(); save(); });
$('#trimReset').addEventListener('click', () => { S.trim = [0, dur]; syncEdit(); updateTimeline(); save(); });
function syncTitle() {
  $('#titleText').value = S.title.text;
  chips($('#titleStyles'), Object.entries(TITLESTYLES).map(([k, v]) => [k, v.n]), S.title.style, (v) => { S.title.style = v; syncTitle(); save(); });
  chips($('#titleDur'), [[0, '全程顯示'], [3, '前 3 秒'], [5, '前 5 秒'], [8, '前 8 秒']], S.title.dur, (v) => { S.title.dur = +v; syncTitle(); save(); });
  chips($('#stickers'), STICKERS.map((s) => [s, s || '無']), S.title.sticker, (v) => { S.title.sticker = v; syncTitle(); save(); });
  $('#accents').innerHTML = ACCENTS.map((c) => `<button class="chip${S.accent === c ? ' on' : ''}" data-v="${c}" style="width:40px;padding:0"><span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${c};vertical-align:middle;box-shadow:0 0 0 1px rgba(255,255,255,.3)"></span></button>`).join('');
  $('#accents').onclick = (e) => { const b = e.target.closest('.chip'); if (b) { S.accent = b.dataset.v; syncTitle(); save(); } };
  range('titleSize', () => S.title.size, (v) => (S.title.size = v), pct);
  range('titleY', () => S.title.y, (v) => (S.title.y = v), pct);
  $('#labelText').value = S.label;
}
$('#titleText').addEventListener('input', (e) => { S.title.text = e.target.value; ensureFont(e.target.value); save(); });
$('#labelText').addEventListener('input', (e) => { S.label = e.target.value.trim(); ensureFont(S.label); save(); });
function syncSub() {
  chips($('#subStyles'), Object.entries(SUBSTYLES).map(([k, v]) => [k, v.n]), S.sub.style, (v) => { S.sub.style = v; syncSub(); save(); });
  range('subSize', () => S.sub.size, (v) => (S.sub.size = v), pct);
  range('subY', () => S.sub.y, (v) => (S.sub.y = v), pct);
  renderSubList();
}
function syncUI() { renderTpls(); syncSub(); syncTitle(); syncFilter(); syncEdit(); renderWmList(); applyMute(); updateTimeline(); dirty = true; lastWorkKey = ''; }

// ---------- 匯出 ----------
let rec = null, chunks = [], expCancel = false, outUrl = '', expMime = '';
function pickMime() {
  if (!window.MediaRecorder) return null;
  const list = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return list.find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
}
$('#exportBtn').addEventListener('click', () => {
  if (!ready || exporting) return;
  const mime = pickMime();
  if (mime === null || !cv.captureStream) { toast('這個瀏覽器不支援匯出，請用最新版 Chrome 或 Safari', 4000); return; }
  ensureAudio();
  video.pause(); selWm = -1;
  exporting = true; expCancel = false; setCanvasSize(); applyMute();
  $('#exp').hidden = false; $('#expRun').hidden = false; $('#expDone').hidden = true; $('#expBar').style.width = '0%'; $('#expTxt').textContent = '準備中';
  const stream = cv.captureStream(30);
  if (!S.mute && adest) adest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
  expMime = mime;
  try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: S.q >= 1080 ? 10e6 : 6e6 } : { videoBitsPerSecond: 6e6 }); }
  catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { exporting = false; $('#exp').hidden = true; toast('無法開始錄製：' + e2.message, 4000); return; } }
  chunks = [];
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = onRecStop;
  video.loop = false; video.playbackRate = S.speed;
  video.currentTime = S.trim[0];
  const p = video.play(); // 在使用者點擊內呼叫，iOS 才允許有聲播放
  let started = false;
  const start = () => { if (started || expCancel) return; started = true; try { rec.start(250); } catch (e) { rec.start(); } };
  video.addEventListener('playing', start, { once: true });
  if (p && p.catch) p.catch((e) => { stopExport(true); toast('無法播放影片：' + e.message, 4000); });
});
function exportTick() {
  const t = video.currentTime, len = S.trim[1] - S.trim[0];
  const pc = clamp((t - S.trim[0]) / len, 0, 1);
  $('#expBar').style.width = (pc * 100).toFixed(1) + '%';
  $('#expTxt').textContent = `${Math.round(pc * 100)}%・剩約 ${Math.max(0, Math.ceil((S.trim[1] - t) / S.speed))} 秒`;
  if (rec && rec.state === 'recording' && (t >= S.trim[1] - .01 || video.ended)) stopExport(false);
}
function stopExport(cancel) {
  expCancel = cancel; video.pause();
  if (rec && rec.state !== 'inactive') { render(); rec.stop(); } else finishExportUI();
}
function finishExportUI() { exporting = false; video.playbackRate = S.speed; applyMute(); setCanvasSize(); }
function onRecStop() {
  finishExportUI();
  if (expCancel) { $('#exp').hidden = true; toast('已取消匯出'); return; }
  const type = (expMime || rec.mimeType || 'video/webm').split(';')[0];
  const blob = new Blob(chunks, { type });
  if (!blob.size) { $('#exp').hidden = true; toast('匯出失敗：沒有錄到畫面，請保持畫面開啟再試一次', 4000); return; }
  if (outUrl) URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(blob);
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  const name = `網感剪輯_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.${ext}`;
  $('#outv').src = outUrl; $('#dlBtn').href = outUrl; $('#dlBtn').download = name;
  const file = new File([blob], name, { type });
  const canShare = navigator.canShare && navigator.canShare({ files: [file] });
  $('#shareBtn').hidden = !canShare;
  $('#shareBtn').onclick = () => navigator.share({ files: [file], title: '網感剪輯' }).catch(() => {});
  $('#expInfo').textContent = `${ext.toUpperCase()}・${(blob.size / 1048576).toFixed(1)} MB・${cv.width}×${cv.height}` + (ext === 'webm' ? '。WebM 格式可直接上傳 YouTube；若要傳到不支援的平台，可再用其他工具轉成 MP4。' : '') + (/iPhone|iPad/.test(navigator.userAgent) ? '。iPhone 請按「分享／存到相簿」→「儲存影片」。' : '');
  $('#expRun').hidden = true; $('#expDone').hidden = false;
}
$('#expCancel').addEventListener('click', () => stopExport(true));
$('#expClose').addEventListener('click', () => { $('#exp').hidden = true; $('#outv').pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && exporting) toast('匯出中請不要離開畫面，否則影片會中斷', 4000); });

// 拖放上傳（桌機）
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loadFile(f); });

syncUI(); setCanvasSize();
// 未上傳時畫一張說明底圖
ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
window.__ve = { get S() { return S; }, render, applyTemplate, setTab };
})();
