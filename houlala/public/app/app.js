/* Houlala 剪輯器：全部在瀏覽器內處理（Canvas 繪製＋MediaRecorder 錄製＋Whisper 語音辨識），影片不上傳 */
'use strict';
(() => {
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FONT = '"Noto Sans TC","PingFang TC","Heiti TC","Microsoft JhengHei",sans-serif';
const SERIF = '"Noto Serif TC","Songti TC","PMingLiU",serif';
const uid = () => Math.random().toString(36).slice(2, 9);

const cv = $('#cv'), ctx = cv.getContext('2d');
const work = document.createElement('canvas'), wctx = work.getContext('2d', { willReadFrequently: true });
const tiny = document.createElement('canvas'), tctx = tiny.getContext('2d');
const bgc = document.createElement('canvas'), bgctx = bgc.getContext('2d');
const soft = document.createElement('canvas'), sctx = soft.getContext('2d');
const vids = [...document.querySelectorAll('#vids video')];

const FILTER_OK = (() => {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    const x = c.getContext('2d'); x.filter = 'grayscale(1)'; x.fillStyle = '#f00'; x.fillRect(0, 0, 2, 2);
    const d = x.getImageData(0, 0, 1, 1).data; return Math.abs(d[0] - d[1]) < 12;
  } catch (e) { return false; }
})();

// ---------- 預設資料 ----------
const FILTERS = {
  none: { n: '原圖' }, bright: { n: '明亮', b: 1.07, c: 1.04, s: 1.1 },
  warm: { n: '暖陽', b: 1.04, c: 1.05, s: 1.15, tint: 'rgba(255,140,40,.35)' }, cool: { n: '冷調', b: 1.02, c: 1.06, s: .95, tint: 'rgba(40,130,255,.35)' },
  bw: { n: '黑白', b: 1.03, c: 1.25, s: 0 }, vivid: { n: '鮮豔', b: 1.03, c: 1.12, s: 1.45 },
  jp: { n: '日系', b: 1.12, c: .86, s: .82, tint: 'rgba(150,210,255,.3)', pro: 1 }, film: { n: '電影', b: .98, c: 1.14, s: .88, tint: 'rgba(0,130,150,.35)', pro: 1 },
  retro: { n: '復古', b: 1.02, c: .94, s: .8, sep: .35, tint: 'rgba(255,170,90,.3)', pro: 1 }, cream: { n: '奶油', b: 1.08, c: .9, s: .88, tint: 'rgba(255,210,160,.4)', pro: 1 },
  food: { n: '美食', b: 1.06, c: 1.08, s: 1.32, tint: 'rgba(255,110,30,.22)', pro: 1 }, night: { n: '夜景', b: .96, c: 1.2, s: 1.2, tint: 'rgba(120,50,255,.35)', pro: 1 },
};
const SUBSTYLES = {
  classic: { n: '經典白字', fill: '#fff', stroke: '#000', sw: .16, w: 700 }, yellow: { n: '綜藝黃字', fill: '#FFE100', stroke: '#000', sw: .22, w: 900, hl: '#fff' },
  box: { n: '黑底白字', fill: '#fff', box: 'rgba(0,0,0,.66)', w: 700 }, bubble: { n: '黃底黑字', fill: '#111', box: '#FFD400', w: 900, hl: '#E8322C' },
  pop: { n: '跳動大字', fill: '#fff', stroke: '#000', sw: .22, w: 900, pop: 1 }, kara: { n: '逐字亮起', fill: '#fff', stroke: '#000', sw: .18, w: 900, kara: 1 },
  neon: { n: '霓虹發光', fill: '#fff', glow: '#ff3df2', w: 700 }, clean: { n: '清新細字', fill: '#fff', shadow: 'rgba(0,0,0,.75)', w: 500 },
};
const TITLESTYLES = { box: '色塊大字', yellow: '黃字黑框', outline: '白字色框', cinema: '電影字卡', hand: '生活手記', neon: '霓虹' };
const ACCENTS = ['#FFD400', '#FF4D4F', '#D4A04B', '#2EE59D', '#3AA0FF', '#FF5FC8', '#FFFFFF'];
const STICKERS = ['', '🔥', '⭐', '👉', '❗', '💰', '🏠', '😱', '👍', '❤️', '✨', '🎉'];
const FX = { progress: '進度條', intro: '開場放大', pulse: '卡點縮放', flash: '卡點閃白', grain: '底片顆粒', vignette: '暗角', letterbox: '電影黑邊', date: '日期戳記', frame: '白色相框' };
const fxOf = (...k) => Object.fromEntries(Object.keys(FX).map((x) => [x, k.includes(x)]));
const TEMPLATES = [
  { id: 'none', n: '原片', d: '不套任何效果', e: '🎬', bg: '#2E323A', set: { filter: 'none', fx: fxOf(), sub: 'classic', title: 'box', accent: '#FFD400' } },
  { id: 'talk', n: '知識口播', d: '大標題＋黃字幕＋進度條', e: '🎤', bg: 'linear-gradient(135deg,#1b2a6b,#3a7bd5)', sample: '3 個*一定要知道*的重點', set: { filter: 'bright', fx: fxOf('progress', 'intro'), sub: 'yellow', title: 'box', accent: '#FFD400' } },
  { id: 'vlog', n: 'Vlog 日常', d: '奶油色調＋日期戳記', e: '☕', bg: 'linear-gradient(135deg,#d7b08a,#f6e6cf)', sample: '週末的*小日子*', set: { filter: 'cream', fx: fxOf('date'), sub: 'clean', title: 'hand', accent: '#FFFFFF' } },
  { id: 'jp', n: '清新日系', d: '低對比淡藍調', e: '🌿', bg: 'linear-gradient(135deg,#a1c4fd,#c2e9fb)', sample: '慢慢生活', set: { filter: 'jp', fx: fxOf(), sub: 'clean', title: 'hand', accent: '#FFFFFF' } },
  { id: 'retro', n: '復古底片', d: '顆粒＋暗角＋相框', e: '📼', bg: 'linear-gradient(135deg,#8e5b2f,#e8c39e)', sample: '那年夏天', set: { filter: 'retro', fx: fxOf('grain', 'vignette', 'date', 'frame'), sub: 'classic', title: 'hand', accent: '#FF8A2A' } },
  { id: 'bw', n: '黑白質感', d: '高反差黑白＋顆粒', e: '🖤', bg: 'linear-gradient(135deg,#000,#777)', sample: '回憶', set: { filter: 'bw', fx: fxOf('grain', 'vignette'), sub: 'classic', title: 'cinema', titleDur: 3, accent: '#FFFFFF' } },
  { id: 'house', pro: 1, n: '房產開箱', d: '金色標題＋黑底字幕', e: '🏠', bg: 'linear-gradient(135deg,#122B40,#D4A04B)', sample: '新竹三房*開箱*', set: { filter: 'bright', fx: fxOf('progress', 'intro'), sub: 'box', title: 'box', accent: '#D4A04B', label: '開箱' } },
  { id: 'kara', pro: 1, n: '逐字字幕', d: '字幕跟著講話亮起', e: '💬', bg: 'linear-gradient(135deg,#232526,#5b5f66)', sample: '一分鐘*看懂*', set: { filter: 'bright', fx: fxOf('progress'), sub: 'kara', title: 'yellow', accent: '#FFE100' } },
  { id: 'beat', pro: 1, n: '快節奏卡點', d: '跟拍縮放＋閃白＋跳字', e: '⚡', bg: 'linear-gradient(135deg,#ff0844,#ffb199)', sample: '*30 秒*看完', set: { filter: 'vivid', fx: fxOf('pulse', 'flash', 'progress'), sub: 'pop', title: 'yellow', accent: '#FFE100', trans: 'white' } },
  { id: 'cinema', pro: 1, n: '電影感', d: '黑邊＋青橙調＋字卡', e: '🎞️', bg: 'linear-gradient(135deg,#0f3443,#d98c3a)', sample: '這一天', set: { filter: 'film', fx: fxOf('letterbox', 'vignette', 'intro'), sub: 'clean', title: 'cinema', titleDur: 3, accent: '#FFFFFF', trans: 'fade' } },
  { id: 'food', pro: 1, n: '美食探店', d: '暖色＋黃底字幕＋貼圖', e: '🍜', bg: 'linear-gradient(135deg,#f12711,#f5af19)', sample: '這家*必吃*', set: { filter: 'food', fx: fxOf('intro', 'progress'), sub: 'bubble', title: 'yellow', accent: '#FF4D4F', sticker: '🔥', trans: 'zoom' } },
  { id: 'neon', pro: 1, n: '霓虹夜景', d: '紫調＋發光字', e: '🌃', bg: 'linear-gradient(135deg,#200122,#6f0000 60%,#ff3df2)', sample: 'CITY *NIGHT*', set: { filter: 'night', fx: fxOf('vignette', 'pulse'), sub: 'neon', title: 'neon', accent: '#FF5FC8' } },
];
const ASPECT_N = { '9:16': '9:16 直式', '1:1': '1:1 方形', '4:5': '4:5 IG', '16:9': '16:9 橫式', orig: '原始比例' };
const ASPECTS = { '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '16:9': [16, 9], orig: null };
const FITS = { cover: '填滿裁切', blur: '完整＋模糊背景', black: '完整＋黑邊' };
const WMMODES = { fill: '智慧填補', blur: '模糊', mosaic: '馬賽克' };
const TRANS = { none: '無', fade: '黑場淡入淡出', white: '閃白', zoom: '縮放衝擊' };
const MODELS = { base: { n: '標準（約 80 MB）', id: 'Xenova/whisper-base' }, small: { n: '高精準（約 250 MB）', id: 'Xenova/whisper-small', pro: 1 } };

// ---------- 方案 ----------
function plan() {
  const pro = window.HL ? HL.isPro() : false;
  return { pro, user: !!(window.HL && HL.user), maxClips: pro ? 20 : 3, maxTotal: pro ? 1200 : 180, asrLimit: pro ? Infinity : 60 };
}
const tplPro = (id) => !!TEMPLATES.find((t) => t.id === id)?.pro;
function filterAllowed(k) {
  if (!FILTERS[k]?.pro || plan().pro) return true;
  const t = TEMPLATES.find((x) => x.id === S.tpl); return t && !t.pro && t.set.filter === k;
}
function proUsed() {
  if (plan().pro) return [];
  const u = [];
  if (clips.length > 3 || clips.reduce((s, c) => s + c.out - c.in, 0) > 180.5) u.push('合併超過 3 段或 3 分鐘');
  if (clips.some((c) => c.cuts.length) || S.subs.some((x) => x.del)) u.push('文字快剪／刪除停頓');
  if (S.q === 1080) u.push('1080p 畫質');
  if (tplPro(S.tpl)) u.push('付費模板');
  if (!filterAllowed(S.filter)) u.push('付費濾鏡');
  if (S.beauty.smooth > 0 || S.beauty.white > 0) u.push('美顏修片');
  if (S.wms.length > 1 || S.wms.some((b) => b.mode === 'fill')) u.push('多個浮水印框／智慧填補');
  return u;
}
const lockTag = '<span class="lock">PRO</span>';
function needPro(why) { HL.upgrade(why); }

// ---------- 狀態 ----------
const DEF = () => ({
  aspect: '9:16', fit: 'blur', posX: 0, posY: 0, q: 720, speed: 1, mute: false, trans: 'none',
  tpl: 'none', filter: 'none', adj: { b: 1, c: 1, s: 1, t: 0 }, beauty: { smooth: 0, white: 0 }, fx: fxOf(), accent: '#FFD400', label: '',
  title: { text: '', style: 'box', dur: 0, y: .14, size: 1, sticker: '' },
  sub: { style: 'classic', y: .76, size: 1 }, subs: [], wms: [], gapMin: .6, model: 'base',
});
let S = DEF();
let clips = []; // {id,file,url,key,name,dur,vw,vh,in,out,cuts:[{s,e}],thumbs:[{t,c}]}
let segs = [], total = 0, bounds = [];
let dirty = true, tab = 'clips', exporting = false, compareRaw = false, selWm = -1;
let active = vids[0], pos = 0, playing = false, curSeg = 0, switching = false, seekTok = 0;
let actx = null, spk = null, adest = null;

// ---------- 小工具 ----------
const fmt = (t) => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0'); };
let toastT = 0;
function toast(msg, ms = 2400) { if (window.HL?.toast) return HL.toast(msg, ms); const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), ms); }
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114; };
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const projKey = () => 'hl:p:' + clips.map((c) => c.key).join('|');
let saveT = 0;
function save() {
  dirty = true; lastWorkKey = '';
  clearTimeout(saveT); saveT = setTimeout(() => {
    try {
      const st = { ...S, subs: undefined, wms: undefined };
      localStorage.setItem('hl:style', JSON.stringify(st));
      if (clips.length) localStorage.setItem(projKey(), JSON.stringify({ S, clips: clips.map((c) => ({ id: c.id, key: c.key, in: c.in, out: c.out, cuts: c.cuts })) }));
    } catch (e) {}
  }, 400);
}
function ensureFont(text) { if (!document.fonts || !text) return; Promise.all([document.fonts.load('900 40px "Noto Sans TC"', text), document.fonts.load('700 40px "Noto Serif TC"', text)]).then(() => (dirty = true)).catch(() => {}); }
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// ---------- 時間軸（多段＋剪掉的部分）----------
function kept(c) {
  const cuts = [...c.cuts, ...S.subs.filter((x) => x.clip === c.id && x.del)].map((x) => [Math.max(c.in, x.s), Math.min(c.out, x.e)]).filter(([a, b]) => b - a > .02).sort((a, b) => a[0] - b[0]);
  const out = []; let cur = c.in;
  for (const [a, b] of cuts) { if (a > cur + .05) out.push([cur, a]); cur = Math.max(cur, b); }
  if (c.out > cur + .05) out.push([cur, c.out]);
  return out;
}
function rebuild() {
  segs = []; bounds = []; let t = 0, prev = null;
  for (const c of clips) for (const [s, e] of kept(c)) { if (prev && prev !== c) bounds.push(t); segs.push({ c, s, e, t0: t }); t += e - s; prev = c; }
  total = t; pos = clamp(pos, 0, Math.max(0, total - .01));
  drawStrip(); updateMarks(); updateTimeline(); dirty = true;
}
function segIndex(T) { if (!segs.length) return -1; for (let i = 0; i < segs.length; i++) if (T < segs[i].t0 + (segs[i].e - segs[i].s)) return i; return segs.length - 1; }
function toSrc(T) { const i = segIndex(T); if (i < 0) return null; const sg = segs[i]; return { i, sg, c: sg.c, st: clamp(sg.s + (T - sg.t0), sg.s, sg.e) }; }
function toTL(clipId, st) { for (const sg of segs) if (sg.c.id === clipId && st >= sg.s - .001 && st <= sg.e + .001) return sg.t0 + (st - sg.s); return null; }
const curClip = () => segs[curSeg]?.c || null;
const srcTime = () => { const sg = segs[curSeg]; return sg ? clamp(active.currentTime, sg.s, sg.e) : 0; };

// ---------- 播放器（兩個 video 輪流，切換片段時預先載入下一段）----------
vids.forEach((v) => { v._cid = null; v.addEventListener('seeked', () => (dirty = true)); v.addEventListener('loadeddata', () => (dirty = true)); });
function loadInto(v, c) { if (v._cid === c.id && v.src) return; v._cid = c.id; v._url = c.url; if (v.src !== c.url) { v.src = c.url; v.load(); } }
function vidFor(c, avoid) {
  const has = vids.find((v) => v._cid === c.id); if (has) return has;
  const same = vids.find((v) => v._url === c.url && v !== avoid); if (same) { same._cid = c.id; return same; }
  const v = vids.find((x) => x !== avoid) || vids[0]; loadInto(v, c); return v;
}
function waitSeek(v, t) {
  return new Promise((res) => {
    let done = false; const fin = () => { if (done) return; done = true; v.removeEventListener('seeked', fin); clearTimeout(to); res(); };
    const to = setTimeout(fin, 4000);
    const go = () => { if (Math.abs(v.currentTime - t) < .005 && v.readyState >= 2) { fin(); return; } v.addEventListener('seeked', fin); v.currentTime = t; };
    if (v.readyState >= 1) go(); else v.addEventListener('loadedmetadata', go, { once: true });
  });
}
function setWork() {
  const c = curClip(); if (!c) return;
  const cap = FILTER_OK ? 1280 : 960, sc = Math.min(1, cap / Math.max(c.vw, c.vh));
  const w = Math.round(c.vw * sc) & ~1, h = Math.round(c.vh * sc) & ~1;
  if (work.width !== w || work.height !== h) { work.width = w; work.height = h; if (tab === 'wm') setCanvasSize(); }
}
async function seek(T) {
  if (!segs.length) return;
  T = clamp(T, 0, Math.max(0, total - .01)); pos = T;
  const r = toSrc(T); curSeg = r.i;
  const v = vidFor(r.c, null);
  vids.forEach((x) => x !== v && x.pause());
  if (playing) v.pause();
  active = v; setWork();
  const tok = ++seekTok; switching = true;
  await waitSeek(v, r.st);
  if (tok !== seekTok) return;
  switching = false; dirty = true; lastWorkKey = '';
  if (playing) { v.playbackRate = S.speed; try { await v.play(); } catch (e) {} preloadNext(); }
}
function preloadNext() {
  const cur = curClip(); if (!cur) return;
  const nx = segs.slice(curSeg + 1).find((s) => s.c !== cur); if (!nx) return;
  const other = vids.find((v) => v !== active); if (!other || other._cid === nx.c.id) return;
  if (other._url === active._url) return; // 同一個檔案（分割出來的片段）共用元素
  loadInto(other, nx.c);
  const go = () => { try { other.currentTime = nx.s; } catch (e) {} };
  if (other.readyState >= 1) go(); else other.addEventListener('loadedmetadata', go, { once: true });
}
async function advance() {
  const nx = curSeg + 1;
  if (nx >= segs.length) {
    if (exporting) { stopExport(false); return; }
    playing = false; vids.forEach((v) => v.pause()); setPlayIco(false); seek(0); return;
  }
  const a = segs[curSeg], b = segs[nx];
  if (b.c === a.c && Math.abs(b.s - a.e) < .06) { curSeg = nx; return; }
  switching = true;
  if (exporting && rec && rec.state === 'recording' && rec.pause) rec.pause();
  active.pause();
  const v = vidFor(b.c, b.c.url === active._url ? null : active);
  await waitSeek(v, b.s);
  if (!playing) { switching = false; return; }
  active = v; curSeg = nx; pos = b.t0; setWork(); lastWorkKey = '';
  v.playbackRate = S.speed;
  try { await v.play(); } catch (e) {}
  render();
  if (exporting && rec && rec.state === 'paused') rec.resume();
  switching = false; preloadNext();
}
function unlock() { vids.forEach((v) => { if (v.src && v.paused) { const p = v.play(); if (p && p.then) p.then(() => { if (!playing || v !== active) v.pause(); }).catch(() => {}); } }); }
function togglePlay() {
  if (!segs.length || exporting) return;
  ensureAudio();
  if (!playing) { unlock(); playing = true; setPlayIco(true); if (pos >= total - .05) pos = 0; seek(pos); }
  else { playing = false; setPlayIco(false); vids.forEach((v) => v.pause()); }
}
function setPlayIco(on) { $('#playIco').innerHTML = on ? '<rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>'; }

// ---------- 音訊 ----------
function ensureAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC(); spk = actx.createGain(); spk.connect(actx.destination); adest = actx.createMediaStreamDestination();
    vids.forEach((v) => { const src = actx.createMediaElementSource(v); src.connect(spk); src.connect(adest); });
    applyMute();
  } catch (e) { console.warn('audio', e); actx = null; }
}
function applyMute() { if (spk) { spk.gain.value = S.mute || exporting ? 0 : 1; vids.forEach((v) => (v.muted = false)); } else vids.forEach((v) => (v.muted = S.mute)); $('#muteBtn').textContent = S.mute ? '原聲 關' : '原聲 開'; }

// ---------- 顏色 ----------
function cssFilter(f, a) {
  const b = (f.b || 1) * a.b, c = (f.c || 1) * a.c, s = (f.s ?? 1) * a.s; let out = '';
  if (b !== 1) out += `brightness(${b.toFixed(3)}) `; if (c !== 1) out += `contrast(${c.toFixed(3)}) `; if (s !== 1) out += `saturate(${s.toFixed(3)}) `; if (f.sep) out += `sepia(${f.sep}) `;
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
function colorDraw(tc, source, w, h, f, a, raw) {
  const plain = f === FILTERS.none && a.b === 1 && a.c === 1 && a.s === 1;
  if (raw || plain) tc.drawImage(source, 0, 0, w, h);
  else if (FILTER_OK) { tc.filter = cssFilter(f, a); tc.drawImage(source, 0, 0, w, h); tc.filter = 'none'; }
  else { tc.drawImage(source, 0, 0, w, h); const img = tc.getImageData(0, 0, w, h); if (pixelColor(img, f, a)) tc.putImageData(img, 0, 0); }
  if (raw) return;
  tc.globalCompositeOperation = 'soft-light';
  if (f.tint) { tc.fillStyle = f.tint; tc.fillRect(0, 0, w, h); }
  if (a.t) { tc.fillStyle = a.t > 0 ? `rgba(255,140,40,${a.t * .45})` : `rgba(50,130,255,${-a.t * .45})`; tc.fillRect(0, 0, w, h); }
  tc.globalCompositeOperation = 'source-over';
}
function beauty(W, H) {
  const { smooth, white } = S.beauty;
  if (smooth > 0) {
    soft.width = Math.max(2, Math.round(W / 5)); soft.height = Math.max(2, Math.round(H / 5));
    sctx.imageSmoothingEnabled = true; sctx.drawImage(work, 0, 0, soft.width, soft.height);
    wctx.save(); wctx.globalAlpha = smooth * .6; wctx.imageSmoothingEnabled = true; wctx.imageSmoothingQuality = 'high'; wctx.drawImage(soft, 0, 0, W, H); wctx.restore();
  }
  if (white > 0) { wctx.save(); wctx.globalCompositeOperation = 'screen'; wctx.fillStyle = `rgba(255,244,238,${white * .22})`; wctx.fillRect(0, 0, W, H); wctx.restore(); }
}

// ---------- 去浮水印 ----------
function blurRegion(x, y, w, h, k, smooth) {
  const tw = Math.max(1, Math.round(w / k)), th = Math.max(1, Math.round(h / k));
  tiny.width = tw; tiny.height = th; tctx.imageSmoothingEnabled = true; tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(work, x, y, w, h, 0, 0, tw, th);
  wctx.imageSmoothingEnabled = smooth; wctx.drawImage(tiny, 0, 0, tw, th, x, y, w, h); wctx.imageSmoothingEnabled = true;
}
function fillRegion(x, y, w, h) {
  const W = work.width, H = work.height, m = 3;
  const hasL = x - m >= 0, hasR = x + w + m <= W, hasT = y - m >= 0, hasB = y + h + m <= H;
  if (!hasL && !hasR && !hasT && !hasB) return blurRegion(x, y, w, h, 12, true);
  const x0 = Math.max(0, x - m), y0 = Math.max(0, y - m), x1 = Math.min(W, x + w + m), y1 = Math.min(H, y + h + m);
  const rw = x1 - x0, rh = y1 - y0; if (rw < 3 || rh < 3) return;
  const img = wctx.getImageData(x0, y0, rw, rh), d = img.data;
  const ix0 = x - x0, iy0 = y - y0, ix1 = ix0 + w, iy1 = iy0 + h;
  const band = (px, py, dx, dy) => { let r = 0, g = 0, b = 0, n = 0; for (let k = 1; k <= m; k++) { const xx = px + dx * k, yy = py + dy * k; if (xx < 0 || yy < 0 || xx >= rw || yy >= rh) continue; const o = (yy * rw + xx) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; n++; } return n ? [r / n, g / n, b / n] : null; };
  const L = [], R = [], T = [], B = [];
  for (let j = iy0; j < iy1; j++) { L[j] = hasL ? band(ix0, j, -1, 0) : null; R[j] = hasR ? band(ix1 - 1, j, 1, 0) : null; }
  for (let i = ix0; i < ix1; i++) { T[i] = hasT ? band(i, iy0, 0, -1) : null; B[i] = hasB ? band(i, iy1 - 1, 0, 1) : null; }
  for (let j = iy0; j < iy1; j++) for (let i = ix0; i < ix1; i++) {
    let r = 0, g = 0, b = 0, ws = 0;
    const add = (c, dist) => { if (!c) return; const wt = 1 / (dist * dist); r += c[0] * wt; g += c[1] * wt; b += c[2] * wt; ws += wt; };
    add(L[j], i - ix0 + 1); add(R[j], ix1 - i); add(T[i], j - iy0 + 1); add(B[i], iy1 - j);
    if (!ws) continue; const o = (j * rw + i) * 4; d[o] = r / ws; d[o + 1] = g / ws; d[o + 2] = b / ws;
  }
  wctx.putImageData(img, x0, y0);
  const k = Math.max(3, Math.min(w, h) / 6); blurRegion(x, y, w, h, k, true); blurRegion(x, y, w, h, Math.max(2, k / 2), true);
}
function applyWm(T) {
  const W = work.width, H = work.height;
  for (const b of S.wms) {
    if (T < b.s - .001 || (b.e != null && T > b.e + .001)) continue;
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
function wrap(c, str, maxW, ls) {
  const out = []; let hl = false;
  for (const para of String(str).split('\n')) {
    let line = [], w = 0;
    for (const ch of para) {
      if (ch === '*') { hl = !hl; continue; }
      const cwid = cw(c, ch) + ls;
      if (w + cwid > maxW && line.length) {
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
function drawText(c, str, o) {
  if (!str || !String(str).replace(/\*/g, '').trim()) return null;
  const size = o.size, ls = o.ls || 0;
  c.save(); c.font = `${o.weight || 700} ${size}px ${o.family || FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round'; c.miterLimit = 2;
  let lines = wrap(c, str, o.maxW, ls);
  // 避免最後一行只剩一兩個字：把每行寬度平均分配後重排
  if (lines.length > 1 && !String(str).includes('\n') && lines[lines.length - 1].length <= 3) {
    const tw = lines.reduce((s, l) => s + l.reduce((a, x) => a + cw(c, x.ch) + ls, 0), 0);
    const re = wrap(c, str, Math.min(o.maxW, tw / lines.length * 1.12), ls); if (re.length === lines.length) lines = re;
  }
  const lh = size * (o.lh || 1.3), totalH = lines.length * lh;
  const widths = lines.map((l) => l.reduce((s, x) => s + cw(c, x.ch) + ls, 0) - ls), maxw = Math.max(...widths, 0);
  c.globalAlpha = o.alpha ?? 1;
  if (o.scale && o.scale !== 1) { c.translate(o.cx, o.cy); c.scale(o.scale, o.scale); c.translate(-o.cx, -o.cy); }
  const top = o.cy - totalH / 2, nChars = lines.reduce((s, l) => s + l.length, 0); let gi = 0;
  const karaN = o.kara != null ? o.kara * nChars : Infinity;
  lines.forEach((line, li) => {
    const w = widths[li], y = top + lh * li + lh / 2, x0 = o.cx - w / 2;
    if (o.box && line.length) { const px = size * .32, py = size * .14; c.fillStyle = o.box; rr(c, x0 - px, y - lh / 2 + py * .4, w + px * 2, lh - py * .8, size * .22); c.fill(); }
    const xs = []; let x = x0; for (const it of line) { xs.push(x); x += cw(c, it.ch) + ls; }
    if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = size * (o.sw || .16); line.forEach((it, i) => c.strokeText(it.ch, xs[i], y)); }
    if (o.shadow) { c.shadowColor = o.shadow; c.shadowBlur = size * .25; c.shadowOffsetY = size * .06; }
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = size * .55; }
    line.forEach((it, i) => { c.fillStyle = o.kara != null ? (gi + i < karaN ? o.karaFill : o.fill) : (it.hl ? (o.hl || o.fill) : o.fill); c.fillText(it.ch, xs[i], y); if (o.glow) c.fillText(it.ch, xs[i], y); });
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; gi += line.length;
  });
  c.restore();
  return { w: maxw, h: totalH, top };
}

// ---------- 版面 ----------
function outSize() {
  const c0 = clips[0], q = S.q, a = ASPECTS[S.aspect] || [c0?.vw || 9, c0?.vh || 16];
  let w, h; if (a[0] <= a[1]) { w = q; h = Math.round(q * a[1] / a[0]); } else { h = q; w = Math.round(q * a[0] / a[1]); }
  return [w & ~1, h & ~1];
}
function setCanvasSize() {
  let w, h;
  if (tab === 'wm' && !exporting && segs.length) { w = work.width || 720; h = work.height || 1280; } else [w, h] = outSize();
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  fitCanvasCss(); dirty = true;
}
function fitCanvasCss() {
  const st = $('#stage'), aw = st.clientWidth - 24, ah = st.clientHeight - 8, s = Math.min(aw / cv.width, ah / cv.height);
  cv.style.width = Math.max(10, cv.width * s) + 'px'; cv.style.height = Math.max(10, cv.height * s) + 'px';
}

// ---------- 特效 ----------
let grainC = null;
function grain() { if (grainC) return grainC; grainC = document.createElement('canvas'); grainC.width = grainC.height = 256; const g = grainC.getContext('2d'), im = g.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return grainC; }
const beatPhase = (ot) => (ot * 120 / 60) % 1;
function transAmt(T) { if (S.trans === 'none') return 0; let m = 0; for (const b of bounds) { const d = Math.abs(T - b); if (d < .3) m = Math.max(m, 1 - d / .3); } return m; }
function zoomFx(ot, T) {
  let z = 1;
  if (S.fx.intro && ot < .8) z *= 1 + .18 * Math.pow(1 - ot / .8, 3);
  if (S.fx.pulse) z *= 1 + .06 * Math.max(0, 1 - beatPhase(ot) * 4);
  if (S.trans === 'zoom') z *= 1 + .16 * transAmt(T);
  return z;
}
const today = (() => { const d = new Date(); return `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${d.getDate()}`; })();

// ---------- 繪製 ----------
let lastWorkKey = '', lastWorkT = -1, lastWorkV = null;
function drawWork() {
  const v = active; if (!v || v.readyState < 2 || !work.width) return;
  const t = v.currentTime, key = JSON.stringify([S.filter, S.adj, S.beauty, S.wms, compareRaw, work.width]);
  if (t === lastWorkT && v === lastWorkV && key === lastWorkKey) return;
  lastWorkT = t; lastWorkV = v; lastWorkKey = key;
  const W = work.width, H = work.height;
  colorDraw(wctx, v, W, H, FILTERS[S.filter] || FILTERS.none, S.adj, compareRaw);
  if (!compareRaw) { beauty(W, H); applyWm(pos); }
}
function render() {
  if (!segs.length) return;
  drawWork();
  const W = cv.width, H = cv.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (tab === 'wm' && !exporting) { ctx.drawImage(work, 0, 0, W, H); drawWmBoxes(); return; }
  const T = pos, ot = T / S.speed, sw = work.width, sh = work.height, u = Math.min(W, H);
  if (S.fit === 'blur') {
    bgc.width = Math.max(4, Math.round(sw / 24)); bgc.height = Math.max(4, Math.round(sh / 24)); bgctx.drawImage(work, 0, 0, bgc.width, bgc.height);
    const s = Math.max(W / sw, H / sh) * 1.1; ctx.imageSmoothingEnabled = true; ctx.drawImage(bgc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(0, 0, W, H);
  } else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
  const cover = S.fit === 'cover', z = zoomFx(ot, T), sc = (cover ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) * z;
  const dw = sw * sc, dh = sh * sc; let dx = (W - dw) / 2, dy = (H - dh) / 2;
  if (cover) { if (dw > W) dx = (W - dw) / 2 * (1 + S.posX); if (dh > H) dy = (H - dh) / 2 * (1 + S.posY); }
  ctx.drawImage(work, dx, dy, dw, dh);
  if (S.fx.flash) { const ph = beatPhase(ot); if (ph < .12) { ctx.fillStyle = `rgba(255,255,255,${(.12 - ph) / .12 * .35})`; ctx.fillRect(0, 0, W, H); } }
  const ta = transAmt(T);
  if (ta > 0 && (S.trans === 'fade' || S.trans === 'white')) { ctx.fillStyle = S.trans === 'fade' ? `rgba(0,0,0,${ta})` : `rgba(255,255,255,${ta * .85})`; ctx.fillRect(0, 0, W, H); }
  if (S.fx.vignette) { const g = ctx.createRadialGradient(W / 2, H / 2, u * .35, W / 2, H / 2, Math.hypot(W, H) / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (S.fx.grain) { ctx.save(); ctx.globalAlpha = .13; ctx.globalCompositeOperation = 'overlay'; const p = ctx.createPattern(grain(), 'repeat'); ctx.translate(Math.random() * 256, Math.random() * 256); ctx.fillStyle = p; ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore(); }
  if (S.fx.frame) { const b = u * .035; ctx.fillStyle = '#F7F3EA'; ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.fillRect(0, 0, b, H); ctx.fillRect(W - b, 0, b, H); }
  if (S.fx.letterbox) { const bh = W < H ? H * .085 : Math.max(0, (H - W / 2.39) / 2); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
  drawTitle(ot, u, W, H);
  // 字幕（原始時間＝目前片段＋影片時間）
  const c = curClip(), st = srcTime();
  const cur = c && S.subs.find((x) => x.clip === c.id && !x.del && st >= x.s && st < x.e);
  if (cur) {
    const sty = SUBSTYLES[S.sub.style] || SUBSTYLES.classic; let scale = 1;
    if (sty.pop) { const p = clamp((st - cur.s) / S.speed / .18, 0, 1); scale = .6 + .4 * (1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)); }
    drawText(ctx, cur.text, { cx: W / 2, cy: H * S.sub.y, size: u * .064 * S.sub.size * (sty.pop ? 1.12 : 1), weight: sty.w, fill: sty.fill, hl: sty.hl || S.accent, stroke: sty.stroke, sw: sty.sw, box: sty.box, glow: sty.glow, shadow: sty.shadow, maxW: W * .86, scale, kara: sty.kara ? clamp((st - cur.s) / Math.max(.2, (cur.e - cur.s) * .9), 0, 1) : null, karaFill: S.accent === '#FFFFFF' ? '#FFE100' : S.accent });
  }
  if (S.label) {
    ctx.save(); const fs = u * .044; ctx.font = `900 ${fs}px ${FONT}`; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(S.label).width, x = u * .05 + (S.fx.frame ? u * .035 : 0), y = (S.fx.letterbox && W < H ? H * .085 : 0) + u * .05 + (S.fx.frame ? u * .035 : 0);
    ctx.fillStyle = S.accent; rr(ctx, x, y, tw + fs * 1.1, fs * 1.7, fs * .35); ctx.fill();
    ctx.fillStyle = lum(S.accent) > 150 ? '#111' : '#fff'; ctx.fillText(S.label, x + fs * .55, y + fs * .87); ctx.restore();
  }
  if (S.fx.date) { ctx.save(); const fs = u * .045; ctx.font = `700 ${fs}px "Courier New",ui-monospace,monospace`; ctx.textAlign = 'right'; ctx.fillStyle = '#FF9A3C'; ctx.shadowColor = 'rgba(255,90,20,.9)'; ctx.shadowBlur = fs * .4; const off = S.fx.frame ? u * .035 : 0; ctx.fillText(today, W - u * .06 - off, H - u * .07 - off - (S.fx.progress ? u * .02 : 0)); ctx.restore(); }
  if (S.fx.progress) { const bh = Math.max(5, u * .009), p = clamp(T / Math.max(.01, total), 0, 1); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, H - bh, W, bh); ctx.fillStyle = S.accent; ctx.fillRect(0, H - bh, W * p, bh); }
  if (!plan().pro) { ctx.save(); const fs = u * .03; ctx.font = `900 ${fs}px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = fs * .3; ctx.fillText('houlala.win', W - u * .035, H - u * .035 - (S.fx.progress ? u * .015 : 0)); ctx.restore(); }
}
function drawTitle(ot, u, W, H) {
  const Tt = S.title; if (!Tt.text.trim()) return;
  let alpha = 1;
  if (Tt.dur) { if (ot > Tt.dur) return; alpha = clamp(Math.min(ot / .4, (Tt.dur - ot) / .5), 0, 1); } else alpha = clamp(ot / .3, 0, 1);
  if (!exporting && !playing) alpha = 1;
  const size = u * .095 * Tt.size, cy = H * Tt.y, maxW = W * .84, acc = S.accent, darkTxt = lum(acc) > 150;
  let r;
  switch (Tt.style) {
    case 'yellow': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: '#FFE100', hl: acc === '#FFE100' || acc === '#FFD400' ? '#fff' : acc, stroke: '#000', sw: .24, maxW, alpha, lh: 1.22 }); break;
    case 'outline': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: '#fff', hl: acc, stroke: acc === '#FFFFFF' ? '#000' : acc, sw: .22, maxW, alpha, lh: 1.22 }); break;
    case 'cinema': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size: size * .8, weight: 700, family: SERIF, fill: '#fff', hl: acc, ls: size * .25, maxW, alpha, shadow: 'rgba(0,0,0,.6)' }); break;
    case 'hand': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size: size * .85, weight: 900, family: SERIF, fill: '#fff', hl: acc === '#FFFFFF' ? '#FFE9A8' : acc, maxW, alpha, shadow: 'rgba(0,0,0,.7)', ls: size * .04 }); break;
    case 'neon': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: '#fff', hl: '#fff', glow: acc === '#FFFFFF' ? '#3df2ff' : acc, maxW, alpha }); break;
    default: r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: darkTxt ? '#111' : '#fff', hl: darkTxt ? '#E8322C' : '#FFE100', box: acc, maxW, alpha, lh: 1.36 });
  }
  if (Tt.sticker && r) {
    const bob = Math.sin(ot * 6) * u * .01, s = size * 1.05;
    ctx.save(); ctx.globalAlpha = alpha; ctx.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.translate(Math.min(W - s * .6, W / 2 + r.w / 2 + s * .45), r.top + s * .1 + bob); ctx.rotate(.18); ctx.fillText(Tt.sticker, 0, 0); ctx.restore();
  }
}
function drawWmBoxes() {
  const W = cv.width, H = cv.height, hs = Math.max(8, W / 70);
  ctx.save(); ctx.lineWidth = Math.max(2, W / 360);
  S.wms.forEach((b, i) => {
    const x = b.x * W, y = b.y * H, w = b.w * W, h = b.h * H, on = i === selWm, act = !(pos < b.s - .001 || (b.e != null && pos > b.e + .001));
    ctx.setLineDash(on ? [] : [W / 80, W / 120]); ctx.strokeStyle = on ? '#FFC93C' : act ? '#fff' : 'rgba(255,255,255,.4)';
    ctx.fillStyle = on ? 'rgba(255,201,60,.12)' : 'rgba(255,255,255,.06)'; ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
    ctx.fillStyle = on ? '#FFC93C' : '#fff'; ctx.font = `700 ${Math.max(12, W / 40)}px ${FONT}`; ctx.textBaseline = 'bottom';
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
  if (tab !== 'wm' || !segs.length || exporting) return;
  e.preventDefault(); cv.setPointerCapture(e.pointerId);
  const p = ptr(e), tolX = 22 / p.sx, tolY = 22 / p.sy;
  const order = selWm >= 0 ? [selWm, ...S.wms.map((_, i) => i).filter((i) => i !== selWm)] : S.wms.map((_, i) => i);
  if (selWm >= 0) { const b = S.wms[selWm]; for (const [cx, cy, c] of [[b.x, b.y, 'tl'], [b.x + b.w, b.y, 'tr'], [b.x, b.y + b.h, 'bl'], [b.x + b.w, b.y + b.h, 'br']]) if (Math.abs(p.x - cx) < tolX && Math.abs(p.y - cy) < tolY) { drag = { kind: 'resize', i: selWm, c, b0: { ...b } }; return; } }
  for (const i of order) { const b = S.wms[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { selWm = i; drag = { kind: 'move', i, px: p.x, py: p.y, b0: { ...b } }; renderWmList(); dirty = true; return; } }
  if (!plan().pro && S.wms.length >= 1) { needPro('免費會員可以框 1 個浮水印；付費會員不限框數，還能用智慧填補。'); return; }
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
  if (drag.kind === 'new') { const r = normRect(drag.x0, drag.y0, drag.x1, drag.y1); if (r.w > .015 && r.h > .01) { S.wms.push({ ...r, mode: plan().pro ? 'fill' : 'blur', s: 0, e: null }); selWm = S.wms.length - 1; } }
  drag = null; renderWmList(); save();
};
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);

// ---------- 加入影片 ----------
function probe(file) {
  return new Promise((res) => {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true;
    const url = URL.createObjectURL(file); let done = false;
    const fin = (ok) => { if (done) return; done = true; const r = ok && isFinite(v.duration) && v.videoWidth ? { url, dur: v.duration, vw: v.videoWidth, vh: v.videoHeight } : null; if (!r) URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); res(r); };
    v.onloadedmetadata = () => fin(true); v.onerror = () => fin(false); setTimeout(() => fin(true), 12000);
    v.src = url;
  });
}
async function addFiles(list) {
  const files = [...list].filter((f) => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|3gp|mkv)$/i.test(f.name));
  if (!files.length) { toast('請選擇影片檔'); return; }
  const P = plan(); const first = !clips.length;
  $('#empty').hidden = true; $('#hint').hidden = false;
  let skipped = 0, trimmed = false, failed = 0;
  for (const [i, f] of files.entries()) {
    $('#hint').textContent = `讀取影片 ${i + 1}/${files.length}…`;
    if (clips.length >= P.maxClips) { skipped++; continue; }
    const used = clips.reduce((s, c) => s + c.out - c.in, 0), room = P.maxTotal - used;
    if (room < 1) { skipped++; continue; }
    const m = await probe(f); if (!m) { failed++; continue; }
    const c = { id: uid(), file: f, url: m.url, key: f.name + ':' + f.size, name: f.name, dur: m.dur, vw: m.vw, vh: m.vh, in: 0, out: m.dur, cuts: [], thumbs: [] };
    if (c.out > room) { c.out = room; trimmed = true; }
    clips.push(c); makeThumbs(c);
  }
  $('#hint').hidden = tab !== 'wm';
  if (!clips.length) { $('#empty').hidden = false; toast(failed ? '這個影片格式在此瀏覽器無法播放（部分 Android 不支援 iPhone 的 HEVC），請先轉成 MP4' : '沒有加入影片', 5000); return; }
  if (first) restoreProject();
  if (failed) toast(`有 ${failed} 支影片無法讀取（格式不支援）`, 4000);
  if (skipped || trimmed) {
    const lim = P.pro ? '付費會員最多合併 20 段、總長 20 分鐘' : '免費會員最多合併 3 段、總長 3 分鐘';
    if (P.pro) toast(`${lim}，超過的部分已${trimmed ? '自動修剪' : '略過'}`, 4500);
    else setTimeout(() => needPro(`${lim}，超過的部分已${trimmed ? '自動修剪' : '略過'}。升級付費會員可合併 20 段、總長 20 分鐘。`), 300);
  }
  if (!vids[0].src) loadInto(vids[0], clips[0]);
  if (!vids[1].src) loadInto(vids[1], clips[1] || clips[0]);
  if (first && S.fit === 'blur' && clips[0].vw < clips[0].vh) S.fit = 'cover';
  $('#exportBtn').disabled = false;
  rebuild(); renderClips(); syncUI(); setCanvasSize(); seek(first ? 0 : pos);
}
function restoreProject() {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(projKey()) || 'null'); } catch (e) {}
  if (saved && saved.clips?.length === clips.length) {
    S = Object.assign(DEF(), saved.S); S.fx = Object.assign(fxOf(), saved.S.fx); S.adj = Object.assign(DEF().adj, saved.S.adj); S.beauty = Object.assign(DEF().beauty, saved.S.beauty);
    saved.clips.forEach((m, i) => { const c = clips[i]; c.id = m.id; c.in = clamp(m.in, 0, c.dur); c.out = clamp(m.out, c.in + .3, c.dur); c.cuts = m.cuts || []; });
    if (!plan().pro) { const room = 180; let used = 0; clips.forEach((c) => { if (used + c.out - c.in > room) c.out = Math.max(c.in + .3, c.in + room - used); used += c.out - c.in; }); }
    toast('已還原這組影片上次的編輯');
  }
}
['#file', '#file2'].forEach((s) => $(s).addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; }));
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

// 縮圖（每段影片各自產生，時間軸依剪接後的時間取最近的縮圖）
const thumbQ = []; let thumbBusy = false;
function makeThumbs(c) { thumbQ.push(c); if (!thumbBusy) thumbWork(); }
async function thumbWork() {
  thumbBusy = true;
  while (thumbQ.length) {
    const c = thumbQ.shift(); if (c.thumbs.length) continue;
    const tv = document.createElement('video'); tv.muted = true; tv.playsInline = true; tv.preload = 'auto'; tv.src = c.url;
    const once = (ev, ms) => new Promise((res) => { const to = setTimeout(res, ms); tv.addEventListener(ev, () => { clearTimeout(to); res(); }, { once: true }); });
    await once('loadeddata', 5000);
    const n = clamp(Math.ceil(c.dur / 4), 4, 24), th = 48, tw = Math.round(th * c.vw / c.vh);
    for (let i = 0; i < n; i++) {
      const t = Math.min(c.dur - .05, (i + .5) * c.dur / n); tv.currentTime = t; await once('seeked', 2500);
      const cc = document.createElement('canvas'); cc.width = tw; cc.height = th; try { cc.getContext('2d').drawImage(tv, 0, 0, tw, th); } catch (e) {}
      c.thumbs.push({ t, c: cc });
      if (i === 0 || i === n - 1) { drawStrip(); renderClips(); }
    }
    tv.removeAttribute('src'); tv.load();
    clips.filter((x) => x.url === c.url && x !== c).forEach((x) => (x.thumbs = c.thumbs));
    drawStrip(); renderClips();
  }
  thumbBusy = false;
}
function drawStrip() {
  const strip = $('#strip'), dpr = Math.min(2, devicePixelRatio || 1);
  strip.width = Math.round(strip.clientWidth * dpr) || 300; strip.height = Math.round(strip.clientHeight * dpr) || 50;
  const sc = strip.getContext('2d'); sc.fillStyle = '#22252C'; sc.fillRect(0, 0, strip.width, strip.height);
  if (!total) return;
  const H = strip.height, slot = Math.max(16, H * .7), n = Math.ceil(strip.width / slot);
  for (let i = 0; i < n; i++) {
    const r = toSrc((i + .5) / n * total); if (!r || !r.c.thumbs.length) continue;
    let best = r.c.thumbs[0]; for (const t of r.c.thumbs) if (Math.abs(t.t - r.st) < Math.abs(best.t - r.st)) best = t;
    const iw = best.c.width, ih = best.c.height, s = Math.max(slot / iw, H / ih), cw2 = slot / s, ch2 = H / s;
    sc.drawImage(best.c, (iw - cw2) / 2, (ih - ch2) / 2, cw2, ch2, i * slot, 0, slot, H);
  }
}

// ---------- 片段列表 ----------
function renderClips() {
  const el = $('#clipList'), P = plan(), used = clips.reduce((s, c) => s + c.out - c.in, 0);
  $('#clipInfo').textContent = clips.length ? `${clips.length}/${P.maxClips} 段・${fmt(used)}／上限 ${P.maxTotal / 60} 分鐘` : '';
  const cc = curClip();
  el.innerHTML = clips.length ? clips.map((c, i) => `<div class="ci${c === cc ? ' cur' : ''}" data-i="${i}"><canvas width="64" height="40"></canvas><div class="nm"><b>${i + 1}. ${escH(c.name)}</b><span>${fmt(c.in)} → ${fmt(c.out)}（${(c.out - c.in).toFixed(1)} 秒）${c.cuts.length ? `・已刪 ${c.cuts.length} 處停頓` : ''}</span></div><button data-a="up" aria-label="上移">↑</button><button data-a="down" aria-label="下移">↓</button><button class="x" data-a="del" aria-label="刪除">✕</button></div>`).join('') : '<p class="note">還沒有影片。</p>';
  el.querySelectorAll('.ci').forEach((row) => { const c = clips[+row.dataset.i], t = c.thumbs[0]; if (t) { const k = row.querySelector('canvas').getContext('2d'), s = Math.max(64 / t.c.width, 40 / t.c.height); k.drawImage(t.c, (64 - t.c.width * s) / 2, (40 - t.c.height * s) / 2, t.c.width * s, t.c.height * s); } });
}
$('#clipList').addEventListener('click', (e) => {
  const row = e.target.closest('.ci'); if (!row) return; const i = +row.dataset.i, a = e.target.dataset.a;
  if (a === 'up' && i > 0) [clips[i - 1], clips[i]] = [clips[i], clips[i - 1]];
  else if (a === 'down' && i < clips.length - 1) [clips[i + 1], clips[i]] = [clips[i], clips[i + 1]];
  else if (a === 'del') { if (!confirm('刪除這段影片？')) return; const c = clips[i]; clips.splice(i, 1); S.subs = S.subs.filter((x) => x.clip !== c.id); if (!clips.some((x) => x.url === c.url)) URL.revokeObjectURL(c.url); if (!clips.length) { location.reload(); return; } }
  else { const t = toTL(clips[i].id, kept(clips[i])[0]?.[0] ?? clips[i].in); if (t != null) seek(t); renderClips(); return; }
  rebuild(); renderClips(); save(); seek(Math.min(pos, total));
});
$('#splitBtn').addEventListener('click', () => {
  const r = toSrc(pos); if (!r) return; const c = r.c, st = r.st, P = plan();
  if (clips.length >= P.maxClips) { if (P.pro) toast('最多 20 段'); else needPro('免費會員最多 3 段影片。'); return; }
  if (st - c.in < .3 || c.out - st < .3) { toast('太靠近開頭或結尾，無法分割'); return; }
  const n = { ...c, id: uid(), in: st, cuts: c.cuts.filter((x) => x.s >= st) }; c.cuts = c.cuts.filter((x) => x.s < st); n.out = c.out; c.out = st;
  S.subs.forEach((x) => { if (x.clip === c.id && x.s >= st) x.clip = n.id; });
  clips.splice(clips.indexOf(c) + 1, 0, n); rebuild(); renderClips(); save(); toast('已分割成兩段');
});
$('#setIn').addEventListener('click', () => { const r = toSrc(pos); if (!r) return; r.c.in = clamp(r.st, 0, r.c.out - .3); rebuild(); renderClips(); save(); seek(toTL(r.c.id, kept(r.c)[0]?.[0] ?? r.c.in) ?? 0); });
$('#setOut').addEventListener('click', () => { const r = toSrc(pos); if (!r) return; r.c.out = clamp(r.st, r.c.in + .3, r.c.dur); rebuild(); renderClips(); save(); });

// ---------- 時間軸 ----------
const tl = $('#tl'); let tlDrag = false;
const tlT = (e) => { const r = tl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * total; };
tl.addEventListener('pointerdown', (e) => { if (!segs.length || exporting) return; e.preventDefault(); tl.setPointerCapture(e.pointerId); tlDrag = true; if (playing) togglePlay(); pos = tlT(e); updateTimeline(); seek(pos); });
tl.addEventListener('pointermove', (e) => { if (!tlDrag) return; pos = tlT(e); updateTimeline(); seek(pos); });
const tlEnd = () => { tlDrag = false; }; tl.addEventListener('pointerup', tlEnd); tl.addEventListener('pointercancel', tlEnd);
function updateTimeline() {
  $('#ph').style.left = (total ? pos / total * 100 : 0) + '%';
  $('#time').innerHTML = `<b>${fmt(pos / S.speed)}</b> / ${fmt(total / S.speed)}${S.speed !== 1 ? ` <small>(${S.speed}x)</small>` : ''}`;
}
function updateMarks() {
  $('#bounds').innerHTML = total ? clips.slice(1).map((c) => { const k = kept(c)[0]; const t = k ? toTL(c.id, k[0]) : null; return t != null && t > 0 ? `<i style="left:${t / total * 100}%"></i>` : ''; }).join('') : '';
  $('#marks').innerHTML = total ? S.subs.filter((x) => !x.del).map((x) => { const a = toTL(x.clip, x.s), b = toTL(x.clip, Math.min(x.e, x.s + 30)); return a == null ? '' : `<i style="left:${a / total * 100}%;width:${Math.max(.4, ((b ?? a + .5) - a) / total * 100)}%"></i>`; }).join('') : '';
}

// ---------- 主迴圈 ----------
let lastCur = null, lastClip = null;
function loop() {
  requestAnimationFrame(loop);
  if (!segs.length) return;
  if (playing && !switching) {
    const sg = segs[curSeg];
    if (sg) { const st = active.currentTime; pos = sg.t0 + clamp(st - sg.s, 0, sg.e - sg.s); if (st >= sg.e - .04 || active.ended) advance(); }
  }
  if (exporting) exportTick();
  if (playing || dirty) {
    dirty = false; render(); updateTimeline();
    const c = curClip(); if (c !== lastClip) { lastClip = c; if (tab === 'clips') renderClips(); }
    if (tab === 'sub' || tab === 'cut') {
      const st = srcTime(), k = c && S.subs.findIndex((x) => x.clip === c.id && st >= x.s && st < x.e);
      if (k !== lastCur) { lastCur = k; document.querySelectorAll('[data-sid]').forEach((el) => el.classList.toggle(tab === 'cut' ? 'now' : 'cur', k >= 0 && el.dataset.sid === S.subs[k]?.id)); }
    }
  }
}
requestAnimationFrame(loop);
window.addEventListener('resize', () => { fitCanvasCss(); drawStrip(); updateTimeline(); });

// ---------- 分頁 ----------
function setTab(t) {
  tab = t;
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  document.querySelectorAll('[data-p]').forEach((p) => (p.hidden = p.dataset.p !== t));
  $('#stage').classList.toggle('wm', t === 'wm');
  $('#cmpBtn').hidden = !(t === 'wm' || t === 'filter');
  $('#hint').hidden = !(t === 'wm' && segs.length); if (t === 'wm' && segs.length) $('#hint').textContent = '在畫面上拖曳框出浮水印';
  if (t === 'filter') buildFilterThumbs();
  if (t === 'sub') renderSubList();
  if (t === 'cut') renderCut();
  if (t === 'wm') renderWmList();
  if (t === 'clips') renderClips();
  lastCur = null; $('#panel').scrollTop = 0; setCanvasSize(); lastWorkKey = '';
}
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) setTab(b.dataset.t); });
function chips(el, items, cur, on) {
  el.innerHTML = items.map(([v, n, lock]) => `<button class="chip${String(v) === String(cur) ? ' on' : ''}" data-v="${v}">${n}${lock ? lockTag : ''}</button>`).join('');
  el.onclick = (e) => { const b = e.target.closest('.chip'); if (b) on(b.dataset.v); };
}
function range(id, get, set, f = (v) => v) {
  const el = $('#' + id), o = $('#' + id + 'O'); el.value = get(); if (o) o.textContent = f(+el.value);
  el.oninput = () => { if (set(+el.value) === false) { el.value = get(); return; } if (o) o.textContent = f(+el.value); save(); };
}
const pct = (v) => Math.round(v * 100) + '%';

// ---------- 模板 ----------
function applyTemplate(id, silent) {
  const tp = TEMPLATES.find((x) => x.id === id) || TEMPLATES[0];
  if (tp.pro && !plan().pro && !silent) { needPro(`「${tp.n}」是付費模板。免費會員可用 6 套基本模板。`); return; }
  const st = tp.set;
  S.tpl = tp.id; S.filter = st.filter; S.fx = { ...st.fx }; S.sub.style = st.sub; S.title.style = st.title; S.accent = st.accent;
  S.title.dur = st.titleDur || 0; S.title.sticker = st.sticker || ''; S.label = st.label || ''; S.trans = st.trans || 'none';
  if (tp.sample && (!S.title.text.trim() || TEMPLATES.some((x) => x.sample === S.title.text))) S.title.text = tp.sample;
  if (tp.id === 'none' && TEMPLATES.some((x) => x.sample === S.title.text)) S.title.text = '';
  S.adj = DEF().adj; ensureFont(S.title.text + S.label);
  if (!silent) { syncUI(); save(); toast(`已套用「${tp.n}」`); }
}
function renderTpls() {
  const pro = plan().pro;
  $('#tpls').innerHTML = TEMPLATES.map((t) => `<button class="tpl${S.tpl === t.id ? ' on' : ''}" data-id="${t.id}">${t.pro && !pro ? lockTag : ''}<div class="th" style="background:${t.bg}">${t.e}<em>${escH((t.sample || '').replace(/\*/g, ''))}</em></div><b>${t.n}</b><span>${t.d}</span></button>`).join('');
}
$('#tpls').addEventListener('click', (e) => { const b = e.target.closest('.tpl'); if (b) applyTemplate(b.dataset.id); });

// ---------- 字幕 ----------
function subsSorted() { return S.subs.map((x) => ({ x, t: toTL(x.clip, x.s) })).sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || a.x.s - b.x.s); }
function renderSubList() {
  const el = $('#subList'), live = S.subs.filter((x) => !x.del).length;
  $('#subCount').textContent = S.subs.length ? `共 ${live} 句${S.subs.length > live ? `（另有 ${S.subs.length - live} 句已在快剪刪除）` : ''}` : '';
  const list = subsSorted().filter((o) => !o.x.del);
  el.innerHTML = list.length ? list.map(({ x, t }) => `<div class="si" data-sid="${x.id}"><div class="tm"><button data-a="go">${t == null ? '（已剪掉）' : fmt(t / S.speed)}</button><button data-a="in">起點</button><button data-a="out">終點</button><button class="x" data-a="del" aria-label="刪除">✕</button></div><input data-a="txt" value="${escH(x.text)}"></div>`).join('') : '<p class="note">還沒有字幕。按「開始辨識」自動產生，或貼上講稿、在目前時間加一句。</p>';
  updateMarks(); lastCur = null;
}
const subById = (id) => S.subs.find((x) => x.id === id);
$('#subList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const x = subById(b.closest('.si').dataset.sid); if (!x) return;
  const r = toSrc(pos);
  if (b.dataset.a === 'go') { const t = toTL(x.clip, x.s); if (t != null) { if (playing) togglePlay(); seek(t + .01); } }
  else if (b.dataset.a === 'in' || b.dataset.a === 'out') {
    if (!r || r.c.id !== x.clip) { toast('播放位置不在這句所屬的片段'); return; }
    if (b.dataset.a === 'in') x.s = Math.min(r.st, x.e - .1); else x.e = Math.max(r.st, x.s + .1);
    renderSubList();
  } else if (b.dataset.a === 'del') { S.subs.splice(S.subs.indexOf(x), 1); renderSubList(); }
  save();
});
$('#subList').addEventListener('input', (e) => { if (e.target.dataset.a !== 'txt') return; const x = subById(e.target.closest('.si').dataset.sid); if (x) { x.text = e.target.value; ensureFont(x.text); save(); } });
// 依時間軸位置建立字幕（可能跨片段：截在片段結尾）
function subAtTL(T0, T1, text, extra = {}) {
  const r = toSrc(T0); if (!r) return null;
  return { id: uid(), clip: r.c.id, s: +r.st.toFixed(2), e: +Math.min(r.sg.e, r.st + (T1 - T0)).toFixed(2), text, del: false, ...extra };
}
function splitScript(txt) {
  const out = [];
  for (const raw of txt.split(/\n+/)) {
    const parts = raw.split(/(?<=[。！？!?；;…])|[，,、]\s*/).map((x) => x.replace(/[。；;]$/, '').trim()).filter(Boolean);
    for (let p of parts) { while ([...p.replace(/\*/g, '')].length > 18) { const arr = [...p]; out.push(arr.slice(0, 16).join('')); p = arr.slice(16).join(''); } if (p) out.push(p); }
  }
  return out.map((s) => ((s.match(/\*/g) || []).length % 2 ? s.replace(/\*/g, '') : s));
}
$('#genSub').addEventListener('click', () => {
  const txt = $('#script').value.trim(); if (!txt) { toast('先把講稿貼進上面的框'); return; }
  if (!segs.length) { toast('請先加入影片'); return; }
  const parts = splitScript(txt); if (!parts.length) return;
  const w = parts.map((p) => Math.max(3, [...p.replace(/\*/g, '')].length) + 1.5), sum = w.reduce((a, b) => a + b, 0);
  let t = 0; S.subs = S.subs.filter((x) => x.del); // 快剪刪掉的保留
  parts.forEach((p, i) => { const d = total * w[i] / sum; const x = subAtTL(t, t + d, p); if (x) S.subs.push(x); t += d; });
  ensureFont(txt); renderSubList(); save(); toast(`已產生 ${parts.length} 句字幕，可再微調時間`);
});
$('#addSub').addEventListener('click', () => {
  if (!segs.length) { toast('請先加入影片'); return; }
  const x = subAtTL(pos, pos + 2, '輸入字幕'); if (!x) return;
  const nx = S.subs.filter((y) => y.clip === x.clip && y.s > x.s && !y.del).sort((a, b) => a.s - b.s)[0]; if (nx) x.e = Math.min(x.e, nx.s);
  S.subs.push(x); renderSubList(); save();
  const inp = document.querySelector(`[data-sid="${x.id}"] input`); if (inp) { inp.focus(); inp.select(); }
});
$('#clrSub').addEventListener('click', () => { if (S.subs.length && !confirm('清空所有字幕（包含快剪的句子）？')) return; S.subs = []; rebuild(); renderSubList(); save(); });
const srtT = (s) => { const m = s.trim().match(/(?:(\d+):)?(\d+):(\d+)[,.](\d+)/); return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : 0; };
$('#srtIn').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !segs.length) return;
  const txt = (await f.text()).replace(/\r/g, ''); const items = [];
  for (const blk of txt.split(/\n\s*\n/)) { const m = blk.match(/([\d:.,]+)\s*-->\s*([\d:.,]+)[^\n]*\n([\s\S]+)/); if (m) items.push([srtT(m[1]), srtT(m[2]), m[3].replace(/<[^>]+>/g, '').trim().replace(/\n+/g, ' ')]); }
  if (!items.length) { toast('讀不到字幕內容，請確認是 SRT 或 VTT 檔'); return; }
  S.subs = S.subs.filter((x) => x.del); items.forEach(([a, b, t]) => { if (a < total) { const x = subAtTL(a, b, t); if (x) S.subs.push(x); } });
  ensureFont(items.map((x) => x[2]).join('')); renderSubList(); save(); toast(`已匯入 ${items.length} 句（時間以剪好的影片為準）`);
});
$('#srtOut').addEventListener('click', () => {
  const list = subsSorted().filter((o) => !o.x.del && o.t != null); if (!list.length) { toast('目前沒有字幕'); return; }
  const ts = (t) => { t /= S.speed; const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = Math.floor(t) % 60, ms = Math.round((t % 1) * 1000) % 1000; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`; };
  const body = list.map(({ x, t }, i) => `${i + 1}\n${ts(t)} --> ${ts(toTL(x.clip, x.e) ?? t + (x.e - x.s))}\n${x.text.replace(/\*/g, '')}\n`).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/plain' })); a.download = 'subtitles.srt'; a.click();
});

// ---------- 自動辨識字幕 ----------
const audioCache = new Map();
async function decode16k(c) {
  if (audioCache.has(c.url)) return audioCache.get(c.url);
  const buf = await c.file.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
  let ab; try { ab = await new Promise((res, rej) => { const p = ac.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); } finally { try { ac.close(); } catch (e) {} }
  const sr = 16000, len = Math.ceil(ab.duration * sr); let out;
  try { const oc = new OfflineAudioContext(1, len, sr), s = oc.createBufferSource(); s.buffer = ab; s.connect(oc.destination); s.start(); out = (await oc.startRendering()).getChannelData(0); }
  catch (e) { const d0 = ab.getChannelData(0), d1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null, ratio = ab.sampleRate / sr, n = ab.length; out = new Float32Array(len); for (let i = 0; i < len; i++) { const j = Math.min(n - 1, Math.floor(i * ratio)); out[i] = d1 ? (d0[j] + d1[j]) / 2 : d0[j]; } }
  audioCache.set(c.url, out); return out;
}
let asrW = null, asrBusy = false, cc2t = null;
function loadOpenCC() {
  if (cc2t) return Promise.resolve(cc2t);
  return new Promise((res) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/opencc-js@1.4.2/dist/umd/cn2t.js';
    s.onload = () => { try { cc2t = window.OpenCC.Converter({ from: 'cn', to: 'twp' }); } catch (e) { cc2t = (x) => x; } res(cc2t); };
    s.onerror = () => { cc2t = (x) => x; res(cc2t); }; document.head.appendChild(s);
  });
}
const HALLU = /amara|字幕由|字幕提供|字幕志願|請不吝|點贊|訂閱|打賞|明鏡|欄目|谢谢观看|謝謝觀看|多謝收看|字幕組|by\s|www\.|\.com/i;
function splitChunk(text, s, e) {
  text = text.trim(); const chars = [...text]; if (chars.length <= 16) return [[text, s, e]];
  const parts = text.split(/(?<=[，。！？,.!?；;、\s])/).map((x) => x.trim()).filter(Boolean); const out = []; let buf = '';
  for (const p of parts) { if ([...buf + p].length > 16 && buf) { out.push(buf); buf = ''; } buf += p; while ([...buf].length > 18) { out.push([...buf].slice(0, 15).join('')); buf = [...buf].slice(15).join(''); } }
  if (buf) out.push(buf);
  const tot = out.reduce((a, x) => a + [...x].length, 0); let t = s;
  return out.map((x) => { const d = (e - s) * [...x].length / tot; const r = [x.replace(/[，,、]$/, ''), t, t + d]; t += d; return r; });
}
function asrRun(c, audio, offset, model) {
  return new Promise((res, rej) => {
    if (!asrW) asrW = new Worker('asr-worker.js', { type: 'module' });
    const id = uid();
    asrW.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'load') { const p = m.total ? m.loaded / m.total : 0; $('#asrBarW').hidden = false; $('#asrBar').style.width = (p * 100).toFixed(1) + '%'; $('#asrStat').textContent = `下載語音模型 ${Math.round(p * 100)}%（只有第一次需要，之後會快取）`; }
      else if (m.type === 'ready') $('#asrStat').textContent = `模型就緒（${m.device === 'webgpu' ? 'GPU 加速' : '一般模式'}），辨識中…`;
      else if (m.type === 'done' && m.id === id) res(m.chunks.map((x) => ({ s: offset + (x.s ?? 0), e: offset + (x.e ?? audio.length / 16000), text: x.text })));
      else if (m.type === 'error' && m.id === id) rej(new Error(m.message));
    };
    asrW.onerror = (e) => rej(new Error(e.message || '語音辨識程式載入失敗（請確認網路可以連到 cdn.jsdelivr.net 與 huggingface.co）'));
    asrW.postMessage({ id, audio, model: MODELS[model].id }, [audio.buffer]);
  });
}
$('#asrBtn').addEventListener('click', async () => {
  if (asrBusy) return;
  if (!segs.length) { toast('請先加入影片'); return; }
  if (!HL.user) { HL.openAuth('register', '免費註冊就能使用自動辨識字幕。'); return; }
  const P = plan();
  if (MODELS[S.model].pro && !P.pro) { needPro('高精準模式是付費功能。'); return; }
  asrBusy = true; $('#asrBtn').disabled = true; $('#asrNote').textContent = '';
  if (playing) togglePlay();
  let added = 0, limited = false;
  try {
    const conv = await loadOpenCC();
    for (const [i, c] of clips.entries()) {
      $('#asrStat').textContent = `讀取第 ${i + 1}/${clips.length} 段的聲音…`;
      let a; try { a = await decode16k(c); } catch (e) { $('#asrNote').textContent = `第 ${i + 1} 段讀不到聲音（可能沒有聲音軌），已略過。`; continue; }
      let s0 = c.in, s1 = c.out; if (s1 - s0 > P.asrLimit) { s1 = s0 + P.asrLimit; limited = true; }
      const slice = a.slice(Math.floor(s0 * 16000), Math.floor(s1 * 16000));
      if (slice.length < 8000) continue;
      $('#asrStat').textContent = `辨識第 ${i + 1}/${clips.length} 段（${Math.round(s1 - s0)} 秒），請保持畫面開啟…`;
      const chunks = await asrRun(c, slice, s0, S.model);
      S.subs = S.subs.filter((x) => !(x.clip === c.id && x.auto && x.s >= s0 - .01 && x.s < s1));
      for (const ch of chunks) {
        const text = conv(ch.text || '').trim(); if (!text || HALLU.test(text) || !/[\p{L}\p{N}]/u.test(text)) continue;
        for (const [t, a2, b2] of splitChunk(text, ch.s, Math.max(ch.e, ch.s + .3))) { S.subs.push({ id: uid(), clip: c.id, s: +a2.toFixed(2), e: +Math.min(b2, c.out).toFixed(2), text: t, del: false, auto: true }); added++; }
      }
      rebuild();
    }
    $('#asrBarW').hidden = true;
    $('#asrStat').textContent = added ? `完成！產生 ${added} 句字幕，可在下方逐句修改，或到「快剪」刪掉不要的句子。` : '沒有辨識到說話內容。';
    if (limited) $('#asrNote').innerHTML = `免費會員每段影片只辨識前 1 分鐘。<a href="#" id="asrUp">升級付費會員</a>可辨識完整長度。`;
    ensureFont(S.subs.map((x) => x.text).join('')); renderSubList(); save();
  } catch (e) {
    console.error(e); $('#asrBarW').hidden = true;
    $('#asrStat').textContent = '辨識失敗：' + e.message + '。手機記憶體不足時，可以先分割成較短的片段再試，或改用貼上講稿。';
  }
  asrBusy = false; $('#asrBtn').disabled = false;
});
$('#asrNote').addEventListener('click', (e) => { if (e.target.id === 'asrUp') { e.preventDefault(); needPro('自動字幕不限長度。'); } });

// ---------- 快剪 ----------
function renderCut() {
  const P = plan(), el = $('#cutText'), hasCuts = clips.some((c) => c.cuts.length) || S.subs.some((x) => x.del);
  $('#cutPro').hidden = P.pro || !hasCuts;
  const groups = clips.map((c, i) => ({ c, i, items: S.subs.filter((x) => x.clip === c.id).sort((a, b) => a.s - b.s) })).filter((g) => g.items.length);
  $('#cutHelp').hidden = !!groups.length;
  el.innerHTML = groups.map((g) => `${clips.length > 1 ? `<h4>第 ${g.i + 1} 段</h4>` : ''}${g.items.map((x) => `<span class="s${x.del ? ' del' : ''}" data-sid="${x.id}">${escH(x.text.replace(/\*/g, ''))}</span>`).join('')}`).join('');
  const sum = clips.reduce((s, c) => s + c.out - c.in, 0); $('#silStat').textContent = clips.some((c) => c.cuts.length) ? `已刪除 ${clips.reduce((s, c) => s + c.cuts.length, 0)} 處停頓；剪後長度 ${fmt(total)}（原本 ${fmt(sum)}）` : '';
  range('gapMin', () => S.gapMin, (v) => (S.gapMin = v), (v) => v.toFixed(2) + ' 秒');
  lastCur = null;
}
$('#cutText').addEventListener('click', (e) => {
  const s = e.target.closest('[data-sid]'); if (!s) return; const x = subById(s.dataset.sid); if (!x) return;
  const keepT = pos; x.del = !x.del; rebuild(); renderCut(); save();
  if (!x.del) { const t = toTL(x.clip, x.s); if (t != null) seek(t); } else seek(Math.min(keepT, total));
  if (!plan().pro && x.del) toast('已刪除（預覽）。匯出剪好的版本需要付費會員');
});
const FILLER = /^(嗯+|恩+|啊+|阿+|呃+|欸+|誒+|那個+|就是+|然後+|對+|喔+|哦+|噢+|額+|ㄜ+|唉+|好+|那+|這個+)$/;
$('#fillerBtn').addEventListener('click', () => {
  let n = 0; S.subs.forEach((x) => { const t = x.text.replace(/[\s，。！？,.!?、…~～*]/g, ''); if (t && FILLER.test(t) && !x.del) { x.del = true; n++; } });
  rebuild(); renderCut(); save(); toast(n ? `刪除 ${n} 句語助詞` : '沒有找到只有語助詞的句子');
});
$('#cutReset').addEventListener('click', () => { S.subs.forEach((x) => (x.del = false)); rebuild(); renderCut(); save(); });
function findSilence(a, from, to, minGap) {
  const sr = 16000, fr = 320, i0 = Math.floor(from * sr / fr), i1 = Math.floor(to * sr / fr), rms = new Float32Array(Math.max(0, i1 - i0));
  for (let k = 0; k < rms.length; k++) { let s = 0; const o = (i0 + k) * fr; for (let j = 0; j < fr; j++) { const v = a[o + j] || 0; s += v * v; } rms[k] = Math.sqrt(s / fr); }
  if (!rms.length) return [];
  const sorted = Float32Array.from(rms).sort(), q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const noise = q(.1), speech = q(.9), thr = Math.max(.004, noise + (speech - noise) * .12);
  const out = [], pad = .15; let st = -1;
  for (let k = 0; k <= rms.length; k++) {
    const quiet = k < rms.length && rms[k] < thr;
    if (quiet && st < 0) st = k;
    if (!quiet && st >= 0) { const s = from + st * fr / sr, e = from + k * fr / sr; if (e - s >= minGap) { const cs = st === 0 ? s : s + pad, ce = k === rms.length ? e : e - pad; if (ce - cs > .1) out.push({ s: +cs.toFixed(2), e: +ce.toFixed(2) }); } st = -1; }
  }
  return out;
}
$('#silBtn').addEventListener('click', async () => {
  if (!segs.length) { toast('請先加入影片'); return; }
  const btn = $('#silBtn'); btn.disabled = true; let n = 0, sec = 0;
  try {
    for (const [i, c] of clips.entries()) {
      $('#silStat').textContent = `分析第 ${i + 1}/${clips.length} 段的聲音…`;
      let a; try { a = await decode16k(c); } catch (e) { continue; }
      c.cuts = findSilence(a, c.in, c.out, S.gapMin); n += c.cuts.length; sec += c.cuts.reduce((s, x) => s + x.e - x.s, 0);
    }
    rebuild(); renderCut(); renderClips(); save(); seek(0);
    toast(n ? `刪除 ${n} 處停頓，共 ${sec.toFixed(1)} 秒` : '沒有找到超過設定長度的停頓');
    if (!plan().pro && n) toast('已刪除停頓（預覽）。匯出剪好的版本需要付費會員', 3500);
  } catch (e) { $('#silStat').textContent = '分析失敗：' + e.message; }
  btn.disabled = false;
});
$('#silReset').addEventListener('click', () => { clips.forEach((c) => (c.cuts = [])); rebuild(); renderCut(); renderClips(); save(); });

// ---------- 去浮水印列表 ----------
function renderWmList() {
  const pro = plan().pro;
  $('#wmCount').textContent = S.wms.length ? `共 ${S.wms.length} 個${pro ? '' : '（免費會員 1 個）'}` : '';
  chips($('#wmModes'), Object.entries(WMMODES).map(([k, n]) => [k, n, k === 'fill' && !pro]), selWm >= 0 ? S.wms[selWm]?.mode : '', (v) => {
    if (selWm < 0) { toast('先在畫面上框選一個浮水印'); return; }
    if (v === 'fill' && !pro) { needPro('智慧填補是付費功能，免費會員可用模糊或馬賽克。'); return; }
    S.wms[selWm].mode = v; renderWmList(); save();
  });
  $('#wmList').innerHTML = S.wms.length ? S.wms.map((b, i) => `<div class="wmi${i === selWm ? ' on' : ''}" data-i="${i}"><b>框 ${i + 1}</b><span class="note">${WMMODES[b.mode]}</span><span class="rng">出現時間：${b.s <= 0 && b.e == null ? '全片' : `${fmt(b.s)} → ${b.e == null ? '結尾' : fmt(b.e)}`}</span><button class="btn sm" data-a="s">從這裡開始</button><button class="btn sm" data-a="e">到這裡結束</button><button class="btn sm ghost" data-a="all">全片</button><button class="btn sm ghost" data-a="del" style="color:var(--a2)">刪除</button></div>`).join('') : '<p class="note">尚未框選。</p>';
}
$('#wmList').addEventListener('click', (e) => {
  const row = e.target.closest('.wmi'); if (!row) return; const i = +row.dataset.i, b = S.wms[i], a = e.target.dataset.a; selWm = i;
  if (a === 's') b.s = b.e != null ? Math.min(pos, b.e - .1) : pos; else if (a === 'e') b.e = Math.max(pos, b.s + .1); else if (a === 'all') { b.s = 0; b.e = null; } else if (a === 'del') { S.wms.splice(i, 1); selWm = -1; }
  renderWmList(); save();
});
$('#wmClear').addEventListener('click', () => { if (S.wms.length && !confirm('清除所有浮水印框？')) return; S.wms = []; selWm = -1; renderWmList(); save(); });

// ---------- 濾鏡 ----------
function buildFilterThumbs() {
  const el = $('#filters');
  el.innerHTML = Object.entries(FILTERS).map(([k, f]) => `<button class="fi${S.filter === k ? ' on' : ''}" data-k="${k}">${!filterAllowed(k) ? lockTag : ''}<canvas width="96" height="96"></canvas>${f.n}</button>`).join('');
  const v = active; if (!segs.length || v.readyState < 2) return;
  const src = document.createElement('canvas'); src.width = src.height = 96; const sx = src.getContext('2d'), vw = v.videoWidth, vh = v.videoHeight, m = Math.min(vw, vh);
  try { sx.drawImage(v, (vw - m) / 2, (vh - m) / 2, m, m, 0, 0, 96, 96); } catch (e) { return; }
  el.querySelectorAll('.fi').forEach((b) => { const c = b.querySelector('canvas').getContext('2d', { willReadFrequently: true }); colorDraw(c, src, 96, 96, FILTERS[b.dataset.k], DEF().adj); });
}
$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('.fi'); if (!b) return;
  if (!filterAllowed(b.dataset.k)) { needPro(`「${FILTERS[b.dataset.k].n}」是付費濾鏡。`); return; }
  S.filter = b.dataset.k; document.querySelectorAll('.fi').forEach((x) => x.classList.toggle('on', x === b)); save();
});
$('#adjReset').addEventListener('click', () => { S.adj = DEF().adj; syncFilter(); save(); });
function syncFilter() {
  const pro = plan().pro;
  $('#beautyTag').innerHTML = pro ? '' : '付費功能' + lockTag;
  const bGate = (k) => (v) => { if (!pro && v > 0) { needPro('美顏修片（磨皮、美白）是付費功能。'); return false; } S.beauty[k] = v; };
  range('bSmooth', () => S.beauty.smooth, bGate('smooth'), pct); range('bWhite', () => S.beauty.white, bGate('white'), pct);
  range('adjB', () => S.adj.b, (v) => (S.adj.b = v), pct); range('adjC', () => S.adj.c, (v) => (S.adj.c = v), pct); range('adjS', () => S.adj.s, (v) => (S.adj.s = v), pct);
  range('adjT', () => S.adj.t, (v) => (S.adj.t = v), (v) => (Math.abs(v) < .02 ? '中性' : v > 0 ? '暖' : '冷'));
  if (tab === 'filter') buildFilterThumbs();
}

// ---------- 同步介面 ----------
function syncEdit() {
  const pro = plan().pro;
  chips($('#trans'), Object.entries(TRANS), S.trans, (v) => { S.trans = v; syncEdit(); save(); });
  chips($('#aspects'), Object.entries(ASPECT_N), S.aspect, (v) => { S.aspect = v; syncEdit(); setCanvasSize(); save(); });
  chips($('#fits'), Object.entries(FITS), S.fit, (v) => { S.fit = v; syncEdit(); save(); });
  $('#posRow').hidden = $('#posRowY').hidden = S.fit !== 'cover';
  range('posX', () => S.posX, (v) => (S.posX = v), (v) => (v === 0 ? '置中' : v < 0 ? '偏左' : '偏右'));
  range('posY', () => S.posY, (v) => (S.posY = v), (v) => (v === 0 ? '置中' : v < 0 ? '偏上' : '偏下'));
  chips($('#speeds'), [[.5, '0.5x'], [.75, '0.75x'], [1, '1x'], [1.25, '1.25x'], [1.5, '1.5x'], [2, '2x']], S.speed, (v) => { S.speed = +v; active.playbackRate = S.speed; syncEdit(); save(); updateTimeline(); });
  $('#fxs').innerHTML = Object.entries(FX).map(([k, n]) => `<label><input type="checkbox" data-k="${k}"${S.fx[k] ? ' checked' : ''}>${n}</label>`).join('');
  chips($('#quals'), [[720, '720p'], [1080, '1080p', !pro]], S.q, (v) => { if (+v === 1080 && !pro) { needPro('1080p 匯出是付費功能。'); return; } S.q = +v; syncEdit(); setCanvasSize(); save(); });
}
$('#fxs').addEventListener('change', (e) => { const k = e.target.dataset.k; if (k) { S.fx[k] = e.target.checked; save(); } });
function syncTitle() {
  $('#titleText').value = S.title.text;
  chips($('#titleStyles'), Object.entries(TITLESTYLES), S.title.style, (v) => { S.title.style = v; syncTitle(); save(); });
  chips($('#titleDur'), [[0, '全程顯示'], [3, '前 3 秒'], [5, '前 5 秒'], [8, '前 8 秒']], S.title.dur, (v) => { S.title.dur = +v; syncTitle(); save(); });
  chips($('#stickers'), STICKERS.map((s) => [s, s || '無']), S.title.sticker, (v) => { S.title.sticker = v; syncTitle(); save(); });
  $('#accents').innerHTML = ACCENTS.map((c) => `<button class="chip${S.accent === c ? ' on' : ''}" data-v="${c}" style="width:40px;padding:0"><span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${c};vertical-align:middle;box-shadow:0 0 0 1px rgba(255,255,255,.3)"></span></button>`).join('');
  $('#accents').onclick = (e) => { const b = e.target.closest('.chip'); if (b) { S.accent = b.dataset.v; syncTitle(); save(); } };
  range('titleSize', () => S.title.size, (v) => (S.title.size = v), pct); range('titleY', () => S.title.y, (v) => (S.title.y = v), pct);
  $('#labelText').value = S.label;
}
$('#titleText').addEventListener('input', (e) => { S.title.text = e.target.value; ensureFont(e.target.value); save(); });
$('#labelText').addEventListener('input', (e) => { S.label = e.target.value.trim(); ensureFont(S.label); save(); });
function syncSub() {
  const pro = plan().pro;
  chips($('#subStyles'), Object.entries(SUBSTYLES).map(([k, v]) => [k, v.n]), S.sub.style, (v) => { S.sub.style = v; syncSub(); save(); });
  range('subSize', () => S.sub.size, (v) => (S.sub.size = v), pct); range('subY', () => S.sub.y, (v) => (S.sub.y = v), pct);
  chips($('#asrModels'), Object.entries(MODELS).map(([k, m]) => [k, m.n, m.pro && !pro]), S.model, (v) => { if (MODELS[v].pro && !pro) { needPro('高精準辨識模式是付費功能。'); return; } S.model = v; syncSub(); save(); });
  if (!$('#asrStat').textContent) $('#asrStat').textContent = pro ? '辨識完整長度。第一次使用要下載模型，請在 Wi-Fi 下使用。' : '免費會員每段影片辨識前 1 分鐘。第一次使用要下載模型，請在 Wi-Fi 下使用。';
  renderSubList();
}
function syncUI() { renderTpls(); syncSub(); syncTitle(); syncFilter(); syncEdit(); renderWmList(); renderClips(); if (tab === 'cut') renderCut(); applyMute(); updateTimeline(); dirty = true; lastWorkKey = ''; }
$('#playBtn').addEventListener('click', togglePlay);
cv.addEventListener('click', () => { if (tab !== 'wm') togglePlay(); });
$('#muteBtn').addEventListener('click', () => { S.mute = !S.mute; applyMute(); save(); });
const cmp = $('#cmpBtn');
cmp.addEventListener('pointerdown', (e) => { e.preventDefault(); compareRaw = true; dirty = true; });
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => cmp.addEventListener(ev, () => { compareRaw = false; dirty = true; }));
cmp.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- 會員狀態 ----------
HL.onChange((u) => {
  const P = plan();
  $('#acctBtn').textContent = u ? (P.pro ? '付費會員' : '升級') : '登入';
  $('#planTag').textContent = !u ? '未登入・可先試剪，匯出前免費註冊' : P.pro ? '付費會員・影片不上傳' : '免費會員・影片不上傳';
  if (!P.pro) { if (S.q === 1080) S.q = 720; }
  syncUI();
});
$('#acctBtn').addEventListener('click', () => { if (!HL.user) HL.openAuth('login'); else if (!HL.isPro()) HL.upgrade(); else location.href = HL.url('/account/'); });

// ---------- 匯出 ----------
let rec = null, sink = null, writeChain = Promise.resolve(), expCancel = false, outUrl = '', expMime = '';
function pickMime() {
  if (!window.MediaRecorder) return null;
  const list = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return list.find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
}
// 長影片的錄製資料先寫進瀏覽器的私有檔案空間（OPFS），避免手機記憶體不足；不支援時放記憶體
async function makeSink() {
  try {
    if (!navigator.storage?.getDirectory || !('createWritable' in FileSystemFileHandle.prototype)) throw 0;
    const root = await navigator.storage.getDirectory(), fh = await root.getFileHandle('houlala-export.tmp', { create: true }), w = await fh.createWritable();
    return { write: (d) => w.write(d), close: async () => { await w.close(); return fh.getFile(); }, abort: () => w.abort?.() };
  } catch (e) { const parts = []; return { write: (d) => { parts.push(d); }, close: async () => new Blob(parts), abort: () => (parts.length = 0) }; }
}
$('#exportBtn').addEventListener('click', async () => {
  if (!segs.length || exporting) return;
  if (!HL.user) { HL.openAuth('register', '免費註冊就能匯出影片，只要 10 秒。'); return; }
  const used = proUsed(); if (used.length) { needPro(`這支影片用到付費功能：${used.join('、')}。升級後即可匯出，或先移除這些設定。`); return; }
  const mime = pickMime();
  if (mime === null || !cv.captureStream) { toast('這個瀏覽器不支援匯出，請用最新版 Chrome 或 Safari', 4000); return; }
  ensureAudio(); unlock();
  playing = false; vids.forEach((v) => v.pause()); setPlayIco(false); selWm = -1;
  exporting = true; expCancel = false; setCanvasSize(); applyMute();
  $('#exp').hidden = false; $('#expRun').hidden = false; $('#expDone').hidden = true; $('#expBar').style.width = '0%'; $('#expTxt').textContent = '準備中';
  const stream = cv.captureStream(30);
  if (!S.mute && adest) adest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
  expMime = mime;
  try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: S.q >= 1080 ? 8e6 : 4e6 } : { videoBitsPerSecond: 4e6 }); }
  catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { exporting = false; $('#exp').hidden = true; toast('無法開始錄製：' + e2.message, 4000); return; } }
  sink = await makeSink(); writeChain = Promise.resolve();
  rec.ondataavailable = (e) => { if (e.data && e.data.size) { const d = e.data; writeChain = writeChain.then(() => sink.write(d)); } };
  rec.onstop = onRecStop;
  // 從頭開始播放並錄製
  pos = 0; curSeg = 0; playing = true; switching = true;
  const sg = segs[0], v = vidFor(sg.c, null); vids.forEach((x) => x !== v && x.pause()); active = v; setWork();
  await waitSeek(v, sg.s); if (expCancel) return;
  v.playbackRate = S.speed; lastWorkKey = ''; render();
  try { await v.play(); } catch (e) { stopExport(true); toast('無法播放影片：' + e.message, 4000); return; }
  try { rec.start(1000); } catch (e) { rec.start(); }
  switching = false; preloadNext();
});
function exportTick() {
  const pc = clamp(pos / Math.max(.01, total), 0, 1);
  $('#expBar').style.width = (pc * 100).toFixed(1) + '%';
  $('#expTxt').textContent = `${Math.round(pc * 100)}%・剩約 ${Math.max(0, Math.ceil((total - pos) / S.speed))} 秒`;
}
function stopExport(cancel) {
  expCancel = expCancel || cancel; playing = false; vids.forEach((v) => v.pause()); setPlayIco(false);
  if (rec && rec.state !== 'inactive') { if (rec.state === 'paused') rec.resume(); render(); rec.stop(); } else finishUI();
}
function finishUI() { exporting = false; switching = false; applyMute(); setCanvasSize(); }
async function onRecStop() {
  finishUI();
  await writeChain.catch(() => {});
  if (expCancel) { try { sink.abort(); } catch (e) {} $('#exp').hidden = true; toast('已取消匯出'); seek(0); return; }
  const type = (expMime || rec.mimeType || 'video/webm').split(';')[0];
  let file; try { file = await sink.close(); } catch (e) { file = null; }
  const blob = file ? new Blob([file], { type }) : null;
  if (!blob || !blob.size) { $('#exp').hidden = true; toast('匯出失敗：沒有錄到畫面，請保持畫面開啟再試一次', 4000); return; }
  if (outUrl) URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(blob);
  const ext = type.includes('mp4') ? 'mp4' : 'webm', name = `houlala_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.${ext}`;
  $('#outv').src = outUrl; $('#dlBtn').href = outUrl; $('#dlBtn').download = name;
  const f = new File([blob], name, { type }), canShare = navigator.canShare && navigator.canShare({ files: [f] });
  $('#shareBtn').hidden = !canShare; $('#shareBtn').onclick = () => navigator.share({ files: [f], title: 'Houlala 剪輯' }).catch(() => {});
  $('#expInfo').textContent = `${ext.toUpperCase()}・${(blob.size / 1048576).toFixed(1)} MB・${cv.width}×${cv.height}・${fmt(total / S.speed)}` + (ext === 'webm' ? '。WebM 可直接上傳 YouTube；其他平台若不支援，可再轉成 MP4。' : '') + (/iPhone|iPad/.test(navigator.userAgent) ? '。iPhone 請按「分享／存到相簿」→「儲存影片」。' : '');
  $('#expRun').hidden = true; $('#expDone').hidden = false; seek(0);
}
$('#expCancel').addEventListener('click', () => stopExport(true));
$('#expClose').addEventListener('click', () => { $('#exp').hidden = true; $('#outv').pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && exporting) toast('匯出中請不要離開畫面，否則影片會中斷', 4000); });

// ---------- 啟動 ----------
try { const st = JSON.parse(localStorage.getItem('hl:style') || 'null'); if (st) { S = Object.assign(DEF(), st, { subs: [], wms: [] }); S.fx = Object.assign(fxOf(), st.fx); S.adj = Object.assign(DEF().adj, st.adj); S.beauty = Object.assign(DEF().beauty, st.beauty); } } catch (e) {}
setTab('clips'); syncUI(); setCanvasSize();
ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
window.__hl = { get S() { return S; }, get clips() { return clips; }, get segs() { return segs; }, get total() { return total; }, get pos() { return pos; }, seek, findSilence, splitChunk, rebuild };
})();
