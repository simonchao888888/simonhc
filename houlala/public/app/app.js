/* Houlala 剪輯器：畫面全部在瀏覽器內處理（Canvas 繪製＋WebCodecs 匯出），影片不上傳；字幕辨識預設只把聲音送雲端，也可選本機模式 */
'use strict';
(() => {
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FONT = '"Noto Sans TC","PingFang TC","Heiti TC","Microsoft JhengHei",sans-serif';
const SERIF = '"Noto Serif TC","Songti TC","PMingLiU",serif';
const uid = () => Math.random().toString(36).slice(2, 9);

// 畫布與下面的播放狀態用 let：匯出工作有自己的一份，畫每一格時才暫時對調（見 swap），所以可以一邊預覽一邊匯出
let cv = $('#cv'), ctx = cv.getContext('2d');
let work = null, wctx = null;
const tiny = document.createElement('canvas'), tctx = tiny.getContext('2d');
const bgc = document.createElement('canvas'), bgctx = bgc.getContext('2d');
const soft = document.createElement('canvas'), sctx = soft.getContext('2d');
const vids = [...document.querySelectorAll('#vids video')];

const FILTER_OK = (() => {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 2;
    const x = c.getContext('2d'); x.filter = 'grayscale(1)'; x.fillStyle = '#f00'; x.fillRect(0, 0, 2, 2);
    const d = x.getImageData(0, 0, 1, 1).data; return Math.abs(d[0] - d[1]) < 12 && !/[?&]nofilter=1/.test(location.search);
  } catch (e) { return false; }
})();

// 影片畫面的工作畫布：需要逐點讀回像素（智慧填補浮水印、沒有顯示卡濾鏡）時用 CPU 畫布，其他時候用 GPU 畫布，快很多
const useGL = () => !FILTER_OK && !!window.HLGL && HLGL.ok();
const needRead = (o) => o.wms.some((b) => b.mode === 'fill') || (!FILTER_OK && !useGL());
function newWork(read) { work = document.createElement('canvas'); work._read = read; wctx = work.getContext('2d', read ? { willReadFrequently: true } : undefined); }
newWork(false);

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
const TITLESTYLES = { box: '色塊大字', yellow: '黃字黑框', outline: '白字色框', cinema: '電影字卡', hand: '生活手記', neon: '霓虹', news: '新聞下標', tag: '斜角標籤', typing: '打字機', bubble: '對話泡泡', gradient: '漸層大字' };
const ACCENTS = ['#FFD400', '#FF4D4F', '#D4A04B', '#2EE59D', '#3AA0FF', '#FF5FC8', '#FFFFFF'];
const STICKERS = ['', '🔥', '⭐', '👉', '❗', '💰', '🏠', '😱', '👍', '❤️', '✨', '🎉'];
const FX = { progress: '進度條', intro: '開場放大', pulse: '卡點縮放', flash: '卡點閃白', grain: '底片顆粒', vignette: '暗角', letterbox: '電影黑邊', date: '日期戳記', frame: '白色相框' , kenburns: '緩慢推近', shake: '手持晃動', rgb: '故障分色', sparkle: '閃亮光點', hearts: '飄愛心', rec: 'DV 錄影框', bars: '新聞色條' };
const fxOf = (...k) => Object.fromEntries(Object.keys(FX).map((x) => [x, k.includes(x)]));
/* 自動包裝：畫面與聲音跟著說話內容變化。on 為 0 是沒有套用（舊專案、原片），成片外觀和以前完全一樣
   lv 效果強度；key 重點詞、zoom 推近、sfx 自動音效、duck 人聲優先、hook 開場 3 秒、safe 避開各平台介面；
   anim 字幕動畫、ks 重點字樣式、rh 推近節奏、ss 音效組合（由模板決定，可以改）；m 內容分析的結果（字幕 id） */
const PK = () => ({ on: 1, lv: 'mid', key: true, zoom: true, sfx: true, duck: true, hook: true, safe: true, anim: 'pop', ks: 'color', rh: 'talk', ss: 'clean', m: { hook: '', turn: [], end: '' } });
const LEVELS = { low: '低', mid: '中', high: '高' }, ANIMS = { pop: '彈出', rise: '上滑', fade: '淡入', type: '跟著說話打字', kara: '逐字亮起', none: '直接出現' };
const KEYSTYLES = { color: '變色', box: '色塊', line: '底線', glow: '發光' }, RHYTHMS = { talk: '一般', fast: '快', slow: '緩慢', cut: '只在剪接點', none: '不推近' };
const SFXSETS = { clean: { n: '清爽', hook: 'whoosh', turn: 'whoosh', num: 'ding', key: 'pop' }, punch: { n: '有力', hook: 'boom', turn: 'boom', num: 'ding', key: 'pop' }, news: { n: '新聞', hook: 'boom', turn: 'whoosh', num: 'type' }, shop: { n: '開箱', hook: 'whoosh', turn: 'shutter', num: 'coin', key: 'pop' }, soft: { n: '輕柔', hook: 'whoosh', turn: 'pop', num: 'pop' }, film: { n: '電影', hook: 'boom', turn: 'whoosh' }, none: { n: '不加' } };
// 模板定義在 templates.js（可版本化 JSON）；這裡轉成剪輯器內部格式，未知的代號會被忽略
const TEMPLATES = ((window.HL_TEMPLATES && window.HL_TEMPLATES.templates) || [{ id: 'none', v: 1, name: '原片', category: '全部', desc: '不套任何效果', thumb: { emoji: '🎬', bg: '#2E323A' }, style: { filter: 'none', fx: [], subtitle: 'classic', title: 'box', accent: '#FFD400' } }]).map((t) => ({
  id: t.id, v: t.v || 1, cat: t.category, n: t.name, d: t.desc, e: t.thumb?.emoji || '🎬', bg: t.thumb?.bg || '#2E323A', sample: t.sample || '', pro: t.pro ? 1 : 0,
  set: { filter: t.style.filter, fx: fxOf(...(t.style.fx || [])), sub: t.style.subtitle, title: t.style.title, titleDur: t.style.titleDur || 0, accent: t.style.accent || '#FFD400', sticker: t.style.sticker || '', label: t.style.label || '', trans: t.style.transition || 'none' },
  pk: { anim: ANIMS[t.style.pack?.subAnim] ? t.style.pack.subAnim : 'pop', ks: KEYSTYLES[t.style.pack?.keyStyle] ? t.style.pack.keyStyle : 'color', rh: RHYTHMS[t.style.pack?.zoom] ? t.style.pack.zoom : 'talk', ss: SFXSETS[t.style.pack?.sfx] ? t.style.pack.sfx : 'clean' }, mood: t.style.pack?.mood || 'Lo-fi', outro: t.style.pack?.outro || 'yt',
}));
const ASPECT_N = { '9:16': '9:16 直式', '1:1': '1:1 方形', '4:5': '4:5 IG', '16:9': '16:9 橫式', orig: '原始比例' };
const ASPECTS = { '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '16:9': [16, 9], orig: null };
const FITS = { cover: '填滿裁切', blur: '完整＋模糊背景', black: '完整＋黑邊' };
const WMMODES = { fill: '智慧填補', blur: '模糊', mosaic: '馬賽克' };
const { TRANS, OUTROS, SFX, MUSIC, RANDOM: TRANS_RANDOM } = window.HLM;
const MODELS = { base: { n: '標準（約 80 MB，建議）', id: 'Xenova/whisper-base' }, tiny: { n: '輕量（約 40 MB，錯字較多）', id: 'Xenova/whisper-tiny' }, small: { n: '高精準（約 250 MB）', id: 'Xenova/whisper-small', pro: 1 } };
const IS_MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// 在 LINE、Instagram、Facebook 這類 App 裡面打開時，成片可能存不到手機（那個小瀏覽器不一定支援下載），一開始就先提醒
const IN_APP = ((u) => (/\bLine\/\d/.test(u) ? 'LINE' : /Instagram/.test(u) ? 'Instagram' : /FBA[NV]\/|FB_IAB/.test(u) ? 'Facebook' : /Barcelona/.test(u) ? 'Threads' : /musical_ly|BytedanceWebview|TikTok/i.test(u) ? 'TikTok' : /MicroMessenger/.test(u) ? '微信' : /Android.*; wv\)/.test(u) ? '其他 App' : ''))(navigator.userAgent);
if (IN_APP) {
  const line = IN_APP === 'LINE', bt = $('#inAppBtn'), br = /iPhone|iPad|iPod/.test(navigator.userAgent) ? 'Safari' : 'Chrome'; $('#inApp').hidden = false;
  $('#inApp p').textContent = `你正在 ${IN_APP} 裡面開啟這個網頁，做好的影片可能存不到手機。${line ? '請先改用手機的瀏覽器。' : `請複製網址，貼到 ${br} 開啟。`}`; bt.textContent = line ? '用手機瀏覽器開啟' : '複製網址';
  bt.addEventListener('click', async () => {
    const u = new URL(location.href); if (line) { u.searchParams.set('openExternalBrowser', '1'); location.href = u.href; return; } // LINE 看到這個參數會改用手機預設的瀏覽器開啟
    try { await navigator.clipboard.writeText(u.href); toast(`已複製網址，請打開 ${br} 貼上`, 4000); } catch (e) { prompt(`請長按複製這個網址，貼到 ${br} 開啟：`, u.href); }
  });
}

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
  if (clips.some((c) => c.cuts.some((x) => !x.man)) || S.subs.some((x) => x.del)) u.push('文字快剪／刪除停頓');
  if (S.q === 1080) u.push('1080p 畫質');
  if (tplPro(S.tpl)) u.push('付費模板');
  if (!filterAllowed(S.filter)) u.push('付費濾鏡');
  if (S.beauty.smooth > 0 || S.beauty.white > 0) u.push('美顏修片');
  if (S.wms.length > 1 || S.wms.some((b) => b.mode === 'fill')) u.push('多個浮水印框／智慧填補');
  if (TRANS[S.trans]?.pro && bounds.length) u.push('付費轉場');
  if (S.outro.on && OUTROS[S.outro.tpl]?.pro) u.push('付費片尾模板');
  return u;
}
const lockTag = '<span class="lock">PRO</span>';
function needPro(why) { if (HL.needActive()) return; HL.toast(why); }
function needProOld(why) { HL.upgrade(HL.payOff() ? String(why).replace(/升級付費會員可[^。]*。|升級後即可匯出，或先移除這些設定。|；?付費會員不限框數[^。]*。/g, (m) => (m.startsWith('升級後') ? '請先移除這些設定再匯出。' : m[0] === '；' ? '。' : '')).replace(/付費/g, '進階') : why); }

// ---------- 狀態 ----------
const DEF = () => ({
  aspect: '9:16', fit: 'blur', posX: 0, posY: 0, q: 1080, speed: 1, mute: false, trans: 'none',
  tpl: 'none', qPicked: false, filter: 'none', adj: { b: 1, c: 1, s: 1, t: 0 }, beauty: { smooth: 0, white: 0 }, fx: fxOf(), accent: '#FFD400', label: '',
  title: { text: '', style: 'box', dur: 0, y: .14, size: 1, sticker: '' },
  sub: { style: 'classic', y: .76, size: 1 }, subs: [], wms: [], gapMin: .6, model: 'base', modelPicked: false, asrWords: '',
  transSfx: true, orig: 1, sfxVol: .9, sfx: [],
  music: { id: '', name: '', vol: .45, offset: 0, loop: true, fade: true },
  outro: { on: false, tpl: 'yt', dur: 5, name: '', sub: '', photo: '', sfx: true }, auto: null, pk: { ...PK(), on: 0 }, br: [],
});
function normS(o, keepFiles) { // 讀回儲存的設定時補齊欄位、轉換舊版設定
  const d = DEF(), r = Object.assign(d, o);
  r.fx = Object.assign(fxOf(), o.fx); r.adj = Object.assign(DEF().adj, o.adj); r.beauty = Object.assign(DEF().beauty, o.beauty);
  r.music = Object.assign(DEF().music, o.music); r.outro = Object.assign(DEF().outro, o.outro); r.sub = Object.assign(DEF().sub, o.sub); r.title = Object.assign(DEF().title, o.title);
  r.pk = Object.assign(PK(), o.pk || { on: 0 }); r.pk.m = Object.assign(PK().m, r.pk.m); if (!HLK.LV[r.pk.lv]) r.pk.lv = 'mid'; if (!ANIMS[r.pk.anim]) r.pk.anim = 'pop'; if (!KEYSTYLES[r.pk.ks]) r.pk.ks = 'color'; if (!RHYTHMS[r.pk.rh]) r.pk.rh = 'talk'; if (!SFXSETS[r.pk.ss]) r.pk.ss = 'clean'; r.br = Array.isArray(o.br) && keepFiles ? o.br : [];
  if (!TRANS[r.trans]) r.trans = r.trans === 'fade' ? 'black' : 'none';
  if (TEMPLATES.some((t) => t.sample && t.sample === r.title.text)) r.title.text = ''; // 舊專案裡的模板範例標題不能出現在成片
  if (r.music.id === 'file' && !keepFiles) r.music.id = '';
  if (!MODELS[r.model] || !r.modelPicked) r.model = 'base'; // 匯入的音樂重新整理後要重新匯入
  if (!r.qPicked) r.q = 1080; // 沒有自己選過畫質就用 1080p（這台裝置太慢時會建議 720p）
  if (!keepFiles) r.sfx = (r.sfx || []).filter((x) => !String(x.k).startsWith('file:'));
  return r;
}
let S = DEF();
let clips = []; // {id,file,url,key,name,dur,vw,vh,in,out,cuts:[{s,e}],thumbs:[{t,c}]}
let segs = [], total = 0, bounds = [];
let dirty = true, tab = 'clips', exporting = false, compareRaw = false, selWm = -1;
let active = vids[0], pos = 0, playing = false, curSeg = 0, switching = false, seekTok = 0;
let actx = null, spk = null, adest = null, vidGain = null, musicGain = null, sfxGain = null;
let vtotal = 0, inOutro = false, outroClock = 0, outroPos0 = 0, outroBg = null, outroImg = null, stopAt = null, sfxLast = 0;
let musicBuf = null, musicSrc = null, musicT0 = 0, musicOff0 = 0;
let transCache = new Map(); const sfxBufs = new Map();
let baseC = document.createElement('canvas'), bctx = baseC.getContext('2d');
function copyCanvas(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }

// ---------- 小工具 ----------
const fmt = (t) => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0'); };
let toastT = 0;
function toast(msg, ms = 2400) { if (window.HL?.toast) return HL.toast(msg, ms); const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), ms); }
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114; };
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const projKey = () => 'hl:p:' + clips.map((c) => c.key).join('|');
let saveT = 0, edRev = 0;
function save(noHist) {
  edRev++; dirty = true; lastWorkKey = '';
  if (!noHist) histPush(); persistSoon(); bgSoon(); jobEvt(null);
  clearTimeout(saveT); saveT = setTimeout(() => {
    try {
      const st = { ...S, subs: undefined, wms: undefined, title: { ...S.title, text: '' }, label: '', auto: undefined, br: undefined, pk: { ...S.pk, m: undefined }, asrWords: S.asrWords };
      localStorage.setItem('hl:style', JSON.stringify(st));
      if (clips.length) localStorage.setItem(projKey(), JSON.stringify({ S, clips: clips.map((c) => ({ id: c.id, key: c.key, in: c.in, out: c.out, sp: c.sp, cuts: c.cuts, vg: c.vg, face: c.face })) }));
    } catch (e) {}
  }, 400);
}
function ensureFont(text) { if (!document.fonts || !text) return Promise.resolve(); return Promise.all([document.fonts.load('900 40px "Noto Sans TC"', text), document.fonts.load('700 40px "Noto Serif TC"', text)]).then(() => { mcache.clear(); wcache.clear(); dirty = true; }).catch(() => {}); }
let fontRev = 0;
document.fonts?.addEventListener?.('loadingdone', () => { mcache.clear(); wcache.clear(); fontRev++; dirty = true; });
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// ---------- 時間軸（多段＋剪掉的部分）----------
// 每段影片可以有自己的速度（c.sp，預設 1）：時間軸上的長度＝來源長度 ÷ sg.r；整支影片的速度 S.speed 最後才除
const segLen = (sg) => (sg.e - sg.s) / sg.r, rateOf = (sg) => S.speed * (sg?.r || 1);
function kept(c, o = S) {
  const cuts = [...c.cuts.filter((x) => !x.off), ...o.subs.filter((x) => x.clip === c.id && x.del)].map((x) => [Math.max(c.in, x.s), Math.min(c.out, x.e)]).filter(([a, b]) => b - a > .02).sort((a, b) => a[0] - b[0]);
  const out = []; let cur = c.in;
  for (const [a, b] of cuts) { if (a > cur + .05) out.push([cur, a]); cur = Math.max(cur, b); }
  if (c.out > cur + .05) out.push([cur, c.out]);
  return out;
}
function timeline(cl, o) {
  const segs = [], bounds = []; let t = 0, prev = null;
  for (const c of cl) for (const [s, e] of kept(c, o)) { const r = c.sp || 1; if (prev && prev !== c && !(prev.url === c.url && Math.abs(prev.out - s) < .01 && (prev.sp || 1) !== r)) bounds.push(t); /* 只是為了調速度而切開的地方不放轉場 */ segs.push({ c, s, e, t0: t, r }); t += (e - s) / r; prev = c; }
  if (o.outro.on && t > 0) bounds.push(t);
  return { segs, bounds, vtotal: t, total: t + (t > 0 && o.outro.on ? o.outro.dur * o.speed : 0) };
}
function rebuild() {
  ({ segs, bounds, vtotal, total } = timeline(clips, S)); cutRev++;
  for (const k of [...transCache.keys()]) if (!bounds.some((b) => b.toFixed(2) === k)) transCache.delete(k);
  outroBg = null; pos = clamp(pos, 0, Math.max(0, total - .01));
  $('.app').classList.toggle('noclip', !clips.length);
  drawStrip(); updateMarks(); updateTimeline(); dirty = true;
}
function segIndex(T) { if (!segs.length) return -1; for (let i = 0; i < segs.length; i++) if (T < segs[i].t0 + segLen(segs[i])) return i; return segs.length - 1; }
function toSrc(T) { const i = segIndex(T); if (i < 0) return null; const sg = segs[i]; return { i, sg, c: sg.c, st: clamp(sg.s + (T - sg.t0) * sg.r, sg.s, sg.e) }; }
function toTL(clipId, st) { for (const sg of segs) if (sg.c.id === clipId && st >= sg.s - .001 && st <= sg.e + .001) return sg.t0 + (st - sg.s) / sg.r; return null; }
// 字幕在時間軸上的 [起, 訖]：頭尾剛好落在剪掉的地方時取留下來的部分；整句都剪掉才是 null
function subTL(x) { let a = null, b = null; for (const sg of segs) { if (sg.c.id !== x.clip) continue; const s = Math.max(sg.s, x.s), e = Math.min(sg.e, x.e); if (e - s <= .02) continue; a ??= sg.t0 + (s - sg.s) / sg.r; b = sg.t0 + (e - sg.s) / sg.r; } return a == null ? null : [a, b]; }
/* 字幕實際顯示的字：剪掉的地方（重講、語助詞、手動剪）不顯示，把剪輯還原就會回來。g 是每個字的時間
   停頓不算：那裡沒有人說話，字落在裡面只是辨識的時間不準（最常見的是整段的第一個字從 0 秒開始算） */
let cutRev = 0; const subVC = new WeakMap();
function subView(x) {
  const k = subVC.get(x); if (k && k.rev === cutRev && k.text === x.text && k.s === x.s && k.e === x.e) return k;
  const c = clips.find((y) => y.id === x.clip), cs = c ? c.cuts.filter((y) => !y.off && y.k !== 'sil' && y.s < x.e && y.e > x.s) : [], w = x.w?.length && x.w[0][1] > x.s - .5 && x.w[x.w.length - 1][2] < x.e + .5 ? x.w : null; // 起訖點被大幅改過就不用原本的逐字時間
  const g = HLT.align(x.text, w, x.s, x.e), v = cs.length ? HLT.visible(g, (t) => cs.some((y) => t >= y.s && t <= y.e)) : null, r = { rev: cutRev, text: x.text, s: x.s, e: x.e, all: g, g: v || g, t: v ? HLT.join(v) : x.text, cut: !!v };
  subVC.set(x, r); return r;
}
const subText = (x) => subView(x).t;
const curClip = () => segs[curSeg]?.c || null;
const srcTime = () => { const sg = segs[curSeg]; return sg ? clamp(exportSt != null ? exportSt : active.currentTime, sg.s, sg.e) : 0; };

// ---------- 播放器（兩個 video 輪流，切換片段時預先載入下一段；最後接片尾動畫）----------
vids.forEach((v) => {
  v._cid = null; v.addEventListener('seeked', () => (dirty = true));
  v.addEventListener('loadeddata', () => { dirty = true; if (v.videoWidth) clips.filter((c) => c.url === v._url && (c.vw !== v.videoWidth || c.vh !== v.videoHeight)).forEach((c) => { c.vw = v.videoWidth; c.vh = v.videoHeight; if (curClip() === c) { setWork(); lastWorkKey = ''; } }); });
});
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
  // 預覽最多 1280；匯出時先把來源縮到輸出尺寸再加效果（4K 不會整張處理）
  const cap = exporting ? Math.max(cv.width, cv.height) : jobBusy() ? 960 : FILTER_OK || useGL() ? 1280 : 960, sc = Math.min(1, cap / Math.max(c.vw, c.vh));
  const w = Math.round(c.vw * sc) & ~1, h = Math.round(c.vh * sc) & ~1, rd = needRead(S);
  if (work._read !== rd) { newWork(rd); lastWorkKey = ''; }
  if (work.width !== w || work.height !== h) { work.width = w; work.height = h; if (tab === 'wm' && !exporting) setCanvasSize(); }
}
const isOutroAt = (T) => S.outro.on && vtotal > 0 && T >= vtotal - .001;
async function seek(T) {
  if (!segs.length) return;
  T = clamp(T, 0, Math.max(0, total - .01)); pos = T; sfxLast = T;
  if (!exporting) musicStop();
  const tok = ++seekTok;
  if (isOutroAt(T)) {
    vids.forEach((v) => v.pause()); switching = true;
    if (!outroBg) { const sg = segs[segs.length - 1], v = vidFor(sg.c, null); active = v; curSeg = segs.length - 1; setWork(); await waitSeek(v, Math.max(sg.s, sg.e - .05)); if (tok !== seekTok) return; lastWorkKey = ''; drawWork(); outroBg = copyCanvas(work); }
    if (tok !== seekTok) return;
    inOutro = true; switching = false; outroPos0 = T; outroClock = performance.now(); dirty = true;
    if (playing) musicStart();
    return;
  }
  inOutro = false;
  const r = toSrc(T); curSeg = r.i;
  const v = vidFor(r.c, null);
  vids.forEach((x) => x !== v && x.pause());
  if (playing) v.pause();
  active = v; setWork(); switching = true;
  await waitSeek(v, r.st);
  if (tok !== seekTok) return;
  switching = false; dirty = true; lastWorkKey = '';
  if (!playing && v.readyState < 2) primeFrame(v);
  if (playing) { v.playbackRate = rateOf(r.sg); try { await v.play(); } catch (e) {} if (tok !== seekTok) return; vidFade(1); musicStart(); preloadNext(); }
}
function primeFrame(v) {
  const m = v.muted, t = v.currentTime; v.muted = true;
  const p = v.play(); const back = () => { if (!playing) { v.pause(); try { v.currentTime = t; } catch (e) {} } v.muted = m; dirty = true; lastWorkKey = ''; };
  if (p && p.then) p.then(() => setTimeout(back, 120)).catch(() => { v.muted = m; }); else setTimeout(back, 200);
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
function enterOutro() {
  if (bounds.length) transCache.set(vtotal.toFixed(2), copyCanvas(baseC));
  drawWork(); outroBg = copyCanvas(work);
  vids.forEach((v) => v.pause());
  inOutro = true; outroPos0 = vtotal; outroClock = performance.now(); pos = vtotal;
}
async function advance() {
  const nx = curSeg + 1;
  if (nx >= segs.length) {
    if (S.outro.on) { enterOutro(); return; }
    if (exporting) { stopExport(false); return; }
    stopPlay(); seek(0); return;
  }
  const a = segs[curSeg], b = segs[nx];
  if (b.c.url === a.c.url && Math.abs(b.s - a.e) < .06 && !bounds.some((x) => Math.abs(x - b.t0) < .01)) { curSeg = nx; active._cid = b.c.id; if (b.r !== a.r) active.playbackRate = rateOf(b); return; }
  // 轉場要用到「上一段的最後畫面」
  const bk = bounds.find((x) => Math.abs(x - b.t0) < .01); if (bk != null) transCache.set(bk.toFixed(2), copyCanvas(baseC));
  switching = true; vidFade(0); if (vidGain) await new Promise((r) => setTimeout(r, 10));
  if (exporting) { if (rec && rec.state === 'recording' && rec.pause) rec.pause(); musicStop(); }
  active.pause();
  const v = vidFor(b.c, b.c.url === active._url ? null : active);
  await waitSeek(v, b.s);
  if (!playing) { switching = false; vidFade(1); return; }
  active = v; curSeg = nx; pos = b.t0; setWork(); lastWorkKey = '';
  v.playbackRate = rateOf(b);
  try { await v.play(); } catch (e) {}
  render();
  if (exporting) { musicStart(); if (rec && rec.state === 'paused') rec.resume(); } else musicSync();
  vidFade(1); switching = false; preloadNext();
}
function unlock() { vids.forEach((v) => { if (v.src && v.paused) { const p = v.play(); if (p && p.then) p.then(() => { if (!playing || v !== active || inOutro) v.pause(); }).catch(() => {}); } }); }
function stopPlay() { playing = false; stopAt = null; setPlayIco(false); vids.forEach((v) => v.pause()); musicStop(); }
function togglePlay() {
  if (!segs.length || exporting) return;
  ensureAudio();
  if (!playing) { unlock(); playing = true; setPlayIco(true); if (pos >= total - .05) pos = 0; seek(pos); }
  else stopPlay();
}
async function startPreview() {
  if (!segs.length || exporting) return; ensureAudio(); playing = true; setPlayIco(true); pos = 0; await seek(0); await new Promise((r) => setTimeout(r, 350));
  const mute = (on) => { vids.forEach((v) => (v.muted = on)); $('#sndBtn').hidden = !on; };
  if (playing && active.paused && !inOutro) { mute(true); try { await active.play(); } catch (e) { stopPlay(); mute(false); return; } }
  else if (actx && actx.state === 'suspended') $('#sndBtn').hidden = false;
}
$('#sndBtn').addEventListener('click', (e) => { e.stopPropagation(); $('#sndBtn').hidden = true; vids.forEach((v) => (v.muted = false)); ensureAudio(); if (playing) { active.play().catch(() => {}); musicStart(); } else togglePlay(); });
function playRange(from, to) { if (!segs.length || exporting) return; ensureAudio(); unlock(); playing = true; setPlayIco(true); stopAt = to; seek(Math.max(0, from)); }
function setPlayIco(on) { $('#playIco').innerHTML = on ? '<rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>'; }

// ---------- 音訊：原聲、背景音樂、音效混在一起（匯出時一起錄進影片）----------
function ensureAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC(); spk = actx.createGain(); spk.connect(actx.destination); adest = actx.createMediaStreamDestination();
    // 最後加一個限制器，人聲、音樂、音效疊在一起也不會爆音（匯出檔用 HLK.limiter）；DynamicsCompressor 會自動補音量，所以再調回來
    const mix = actx.createGain(), lim = actx.createDynamicsCompressor(), trim = actx.createGain(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .12; trim.gain.value = Math.pow(10, -(2 - 2 / 20) * .6 / 20);
    mix.connect(lim); lim.connect(trim); trim.connect(spk); trim.connect(adest);
    vidGain = actx.createGain(); musicGain = actx.createGain(); sfxGain = actx.createGain();
    [vidGain, musicGain, sfxGain].forEach((g) => g.connect(mix));
    vids.forEach((v) => actx.createMediaElementSource(v).connect(vidGain));
    applyMute(); Object.keys(SFX).forEach((k) => loadSfx(k));
  } catch (e) { console.warn('audio', e); actx = null; }
}
// 人聲音量：開了「人聲優先」時，每段影片的人聲調到一樣大聲（c.vg）
const voiceVol = (c = curClip()) => (S.mute ? 0 : S.orig * (S.pk.on && S.pk.duck && c?.vg || 1));
// 播放到剪接處：原聲先淡出再跳、跳完再淡入，才不會有「噠」的爆音（匯出檔的淡入淡出在 mixBlock）
function vidFade(on) { if (!vidGain) return; const g = vidGain.gain, t = actx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(on ? 0 : g.value, t); g.linearRampToValueAtTime(on ? voiceVol() : 0, t + (on ? .014 : .008)); }
function applyMute() {
  if (spk) { spk.gain.value = exporting ? 0 : 1; vidGain.gain.value = voiceVol(); sfxGain.gain.value = S.sfxVol; if (!musicSrc) musicGain.gain.value = S.music.vol; vids.forEach((v) => (v.muted = false)); }
  else vids.forEach((v) => (v.muted = S.mute));
  $('#muteBtn').textContent = S.mute ? '原聲 關' : '原聲 開';
}
function musicStart() {
  musicStop(); if (!actx || !musicBuf || !S.music.id) return;
  const ot = pos / S.speed, d = musLen(S.music, musicBuf); let off = S.music.offset + ot;
  if (!S.music.loop && off >= d) return;
  const src = actx.createBufferSource(); src.buffer = musicBuf; src.loop = S.music.loop; src.loopEnd = d; src.connect(musicGain);
  const now = actx.currentTime; src.start(now, S.music.loop ? off % d : off);
  musicSrc = src; musicT0 = now; musicOff0 = ot;
  const g = musicGain.gain, pts = musicPts(S, total / S.speed, S.pk.on && S.pk.duck ? pkPlan().duck : null);
  g.cancelScheduledValues(now); g.setValueAtTime(HLK.curve(pts, ot), now); for (const [t, v] of pts) if (t > ot + .01) g.linearRampToValueAtTime(v, now + t - ot);
}
/* 配樂的音量曲線 [[成片秒數, 音量], …]：基本音量 × 結尾淡出 × 有人說話時降低 */
function musicPts(st, end, duck) { const v = st.music.vol, fs = Math.min(2, end), base = st.music.fade ? [[0, v], [Math.max(0, end - fs), v], [end, 0]] : [[0, v]]; return duck ? HLK.mulCurve(duck, base) : base; }
function musicStop() { if (musicSrc) { try { musicSrc.stop(); } catch (e) {} try { musicSrc.disconnect(); } catch (e) {} musicSrc = null; } if (musicGain) { musicGain.gain.cancelScheduledValues(0); musicGain.gain.value = S.music.vol; } }
function musicSync() { if (!playing) return; if (!musicSrc) { musicStart(); return; } const exp = pos / S.speed, act = musicOff0 + (actx.currentTime - musicT0); if (Math.abs(exp - act) > .15) musicStart(); }
async function loadSfx(k) { if (sfxBufs.has(k)) return sfxBufs.get(k); try { const b = await HLM.genSfx(k); if (b) sfxBufs.set(k, b); return b; } catch (e) { return null; } }
// 音效本身多大聲（最響的 60 毫秒，dB），用來把自動加的音效壓在人聲之下
const sfxDbC = new WeakMap(), SFX_DB = { low: -31, mid: -28, high: -25 }; // 人聲調到 −18 dB，音效再低 7～13 dB
function sfxDb(b) { let v = sfxDbC.get(b); if (v != null) return v; const a = b.getChannelData(0), n = Math.round(b.sampleRate * .06); let s = 0, m = 0; for (let i = 0; i < a.length; i++) { s += a[i] * a[i]; if (i >= n) s -= a[i - n] * a[i - n]; if (s > m) m = s; } v = 10 * Math.log10(m / n + 1e-9); sfxDbC.set(b, v); return v; }
const sfxAuto = (b, lv) => Math.min(1.1, Math.pow(10, ((SFX_DB[lv] ?? -28) - sfxDb(b)) / 20) / .9);
function playSfx(k, lv) {
  if (!actx) return; const b = sfxBufs.get(k); if (b && lv) { const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = b; g.gain.value = sfxAuto(b, lv); s.connect(g); g.connect(sfxGain); s.start(); return; }
  if (!b) { loadSfx(k).then((b2) => { if (b2 && !playing) { const s2 = actx.createBufferSource(); s2.buffer = b2; s2.connect(sfxGain); s2.start(); } }); return; }
  const s = actx.createBufferSource(); s.buffer = b; s.connect(sfxGain); s.start();
}
// 時間軸上所有音效事件 [時間, 代號, 自動加的才有強度]：手動加的＋轉場咻聲＋片尾點擊聲＋跟著內容自動加的
function sfxEvents() {
  const ev = [];
  for (const x of S.sfx) { const T = x.outro ? (S.outro.on ? vtotal + x.t : null) : toTL(x.clip, x.st); if (T != null) ev.push([T, x.k]); }
  if (S.transSfx && S.trans !== 'none') bounds.forEach((b) => ev.push([Math.max(0, b - .12), 'whoosh']));
  if (S.outro.on && S.outro.sfx && vtotal > 0) { HLM.TAPS.forEach((t, i) => ev.push([vtotal + t * S.speed, 'pop'])); ev.push([vtotal + (HLM.TAPS[2] + .05) * S.speed, 'ding']); }
  if (S.pk.on && S.pk.sfx) for (const [t, k] of pkPlan().sfx) ev.push([t * S.speed, k, S.pk.lv]);
  return ev;
}
function sfxTick() { const p = pos; if (p > sfxLast) for (const [T, k, lv] of sfxEvents()) if (T > sfxLast && T <= p && p - T < .3) playSfx(k, lv); sfxLast = p; }

// ---------- 顏色 ----------
/* HDR 影片（iPhone 預設就是這種，HLG）：有的瀏覽器畫到畫布時會整個變暗，Chrome 剛好只剩一半亮度，成片就會比原片暗。
   做法：自己做一格「中間灰」的 HDR 畫面，看這個瀏覽器畫出來是多少，就知道要補多少。每種曲線只量一次，回傳 [一般畫布, 顯示卡貼圖] 各要乘的亮度 */
const hdrK = {}, NO_HDR = [1, 1];
function hdrFix(tr) {
  if (!tr) return NO_HDR; if (hdrK[tr]) return hdrK[tr]; const k = hdrK[tr] = [1, 1], el = tr.endsWith('*'); let f = null; // 星號：Safari 的影片元素。它的解碼器已經用蘋果的方式轉好顏色（成片不用補），只有預覽偏暗，補到和成片接近就好
  try {
    const n = 32, d = new Uint8Array(n * n * 1.5).fill(128), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); d.fill(tr.startsWith('pq') ? 110 : 119, 0, n * n); c.width = c.height = 8; // 43.8 尼特，等於一般畫面的 128
    f = new VideoFrame(d, { format: 'I420', codedWidth: n, codedHeight: n, timestamp: 0, colorSpace: { primaries: 'bt2020', transfer: tr.replace('*', ''), matrix: 'bt2020-ncl', fullRange: false } });
    const rd = (s) => { x.drawImage(s, 0, 0, 8, 8); const v = x.getImageData(4, 4, 1, 1).data[1], q = v > 20 ? clamp(128 / v, .5, 2) : 1; return el ? (q > 1.2 ? 1.2 : 1) : Math.abs(q - 1) < .05 ? 1 : q; };
    k[0] = rd(f); const g = window.HLGL?.ok() && HLGL.draw(f, 8, 8, { b: 1, c: 1, s: 1, sep: 0 }, 0); k[1] = g ? rd(g) : k[0];
  } catch (e) { console.warn('量不到 HDR 的亮度，照瀏覽器給的顏色', e); } finally { f?.close(); }
  return k;
}
const hdrT = new Map(); // 影片網址 → 曲線（hlg、pq，一般影片是空的）
function hdrOf(v) {
  if (v.colorSpace) { const t = v.colorSpace.transfer; return t === 'hlg' || t === 'pq' ? t : ''; }
  const u = v.currentSrc; if (!u || typeof VideoFrame === 'undefined') return ''; if (hdrT.has(u)) return hdrT.get(u);
  let t = ''; try { const f = new VideoFrame(v); t = hdrOf(f); f.close(); if (t && WK) t += '*'; } catch (e) { return ''; } hdrT.set(u, t); return t; // 還沒有畫面時先不記
}
function cssFilter(f, a, k = 1) {
  const b = (f.b || 1) * a.b * k, c = (f.c || 1) * a.c, s = (f.s ?? 1) * a.s; let out = '';
  if (b !== 1) out += `brightness(${b.toFixed(3)}) `; if (c !== 1) out += `contrast(${c.toFixed(3)}) `; if (s !== 1) out += `saturate(${s.toFixed(3)}) `; if (f.sep) out += `sepia(${f.sep}) `;
  return out.trim() || 'none';
}
function pixelColor(img, f, a, k = 1) {
  const b = (f.b || 1) * a.b * k, c = (f.c || 1) * a.c, s = (f.s ?? 1) * a.s, sep = f.sep || 0;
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
// 讀畫布的內容；記憶體不足時 Safari 會丟例外，這時回傳 null，由呼叫的地方略過這個效果，畫面其他部分照樣畫
let readWarn = 0; function readPx(c, x, y, w, h) { try { return c.getImageData(x, y, w, h); } catch (e) { if (!readWarn++) console.warn('讀不到畫布內容，略過這個效果', e); return null; } }
// rot：匯出時直接拿解碼後的畫面，iPhone 直式影片的原始資料是橫的，要轉正
function blit(tc, src, w, h, rot) {
  if (!rot) { tc.drawImage(src, 0, 0, w, h); return; }
  tc.save(); tc.translate(w / 2, h / 2); tc.rotate(rot * Math.PI / 180); if (rot % 180) tc.drawImage(src, -h / 2, -w / 2, h, w); else tc.drawImage(src, -w / 2, -h / 2, w, h); tc.restore();
}
const tempTint = (t) => (t > 0 ? `rgba(255,140,40,${t * .45})` : `rgba(50,130,255,${-t * .45})`);
function star(c, x, y, r) { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - r * 3); c.quadraticCurveTo(x, y, x + r * 3, y); c.quadraticCurveTo(x, y, x, y + r * 3); c.quadraticCurveTo(x, y, x - r * 3, y); c.quadraticCurveTo(x, y, x, y - r * 3); c.fill(); }
function colorDraw(tc, source, w, h, f, a, raw, rot = 0, gw = w, gh = h) {
  const [kd, kg] = hdrFix(hdrOf(source)); if (raw) { f = FILTERS.none; a = { b: 1, c: 1, s: 1 }; } // 看原片時也要是正常的亮度
  const plain = f === FILTERS.none && a.b === 1 && a.c === 1 && a.s === 1 && kd === 1; let g;
  if (plain) blit(tc, source, w, h, rot);
  else if (FILTER_OK) { tc.filter = cssFilter(f, a, kd); blit(tc, source, w, h, rot); tc.filter = 'none'; }
  else if (useGL() && (g = HLGL.draw(source, gw, gh, { b: (f.b || 1) * a.b * kg, c: (f.c || 1) * a.c, s: (f.s ?? 1) * a.s, sep: f.sep || 0 }, rot))) tc.drawImage(g, 0, 0, w, h);
  else { blit(tc, source, w, h, rot); const img = readPx(tc, 0, 0, w, h); if (img && pixelColor(img, f, a, kd)) tc.putImageData(img, 0, 0); }
  if (raw) return;
  tc.globalCompositeOperation = 'soft-light';
  if (f.tint) { tc.fillStyle = f.tint; tc.fillRect(0, 0, w, h); }
  if (a.t) { tc.fillStyle = tempTint(a.t); tc.fillRect(0, 0, w, h); }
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
  const img = readPx(wctx, x0, y0, rw, rh); if (!img) return blurRegion(x, y, w, h, 12, true); const d = img.data; // 讀不到周圍的顏色時至少模糊掉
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
/* 斷行：行數最少、每行長度平均；優先在標點後面、其次在詞與詞之間斷；行首不放標點，數字與英文不拆開，斷在逗號時逗號不顯示
   回傳每一行的字 [{ ch, hl:是不是重點色, i:原文第幾個字 }] */
const NOHEAD = /[，。、；：？！…）」』》〉】,.;:?!)%％]/, NOTAIL = /[（「『《〈【(]/, ALNUM = /[A-Za-z0-9]/, MUTE = /[，、；：]/, wcache = new Map();
function wrap(c, str, maxW, ls, kz = 1) { // kz：重點詞放大的倍數，斷行時一起算進寬度
  const key = `${c.font}|${maxW.toFixed(1)}|${ls}|${kz}|${str}`; let r = wcache.get(key); if (r) return r;
  const out = []; let hl = false, gi = 0;
  for (const para of String(str).split('\n')) {
    const g = []; for (const ch of para) { if (ch === '*') { hl = !hl; continue; } g.push({ ch, hl, i: gi++, w: cw(c, ch) * (hl ? kz : 1) + ls }); }
    if (kz > 1) { const pad = cw(c, '國') * .09; g.forEach((x, i) => { if (!x.hl) return; if (i && !g[i - 1].hl) { x.pl = pad; x.w += pad; } if (i < g.length - 1 && !g[i + 1].hl) { x.pr = pad; x.w += pad; } }); } // 重點詞放大後和前後的字留一點空隙
    const n = g.length, pre = [0]; for (const x of g) pre.push(pre[pre.length - 1] + x.w);
    if (n < 2 || pre[n] <= maxW) { out.push(g); continue; }
    const ends = HLT.wordEnds(g.map((x) => ({ c: x.ch, s: 0, e: 0 }))), ideal = pre[n] / Math.ceil(pre[n] / maxW), best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(-1); best[0] = 0;
    for (let j = 1; j <= n; j++) for (let i = j - 1; i >= 0; i--) {
      const mute = j < n && MUTE.test(g[j - 1].ch) ? g[j - 1].w : 0, w = pre[j] - pre[i] - mute; if (w > maxW && i < j - 1) break; if (best[i] === Infinity) continue;
      let v = Math.pow((w - ideal) / ideal, 2) * 6 + 3;
      if (j < n) { if (NOHEAD.test(g[j].ch)) v += 60; if (NOTAIL.test(g[j - 1].ch)) v += 40; if (ALNUM.test(g[j - 1].ch) && ALNUM.test(g[j].ch)) v += 30; if (!ends[j - 1]) v += 6; if (/[，。？！；：、]/.test(g[j - 1].ch)) v -= 2.5; }
      if (best[i] + v < best[j]) { best[j] = best[i] + v; from[j] = i; }
    }
    const cut = []; for (let j = n; j > 0; j = from[j]) cut.unshift([from[j], j]);
    for (const [i, j] of cut) out.push(j < n && MUTE.test(g[j - 1].ch) ? g.slice(i, j - 1) : g.slice(i, j));
  }
  r = out.filter((l, i, a) => l.length || a.length === 1); if (wcache.size > 300) wcache.clear(); wcache.set(key, r); return r;
}
const fontOf = (o) => `${o.weight || 700} ${o.size}px ${o.family || FONT}`;
// 只算文字方塊的高度與每一行，不畫出來
function textBox(c, str, o) { c.save(); c.font = fontOf(o); const lines = wrap(c, str, o.maxW, o.ls || 0, o.key?.z || 1); c.restore(); return { lines, h: lines.length * o.size * (o.lh || 1.3) }; }
/* 重點詞：放大，說到的那一刻彈出並變色。run 是同一行裡連在一起的重點字，cx 是中心；K.at(i) 回傳第 i 個字說出來多久了（還沒說到是負數） */
function keyRun(c, run, cx, y, w, o, size) {
  const K = o.key, t = K.at(run[0].i), on = t >= 0, e = on ? Math.min(1, t / .24) : 0, z = K.z * (on && e < 1 ? 1 + K.amp * Math.sin(Math.PI * e) * (1 - e * .35) : 1), w1 = w / K.z, acc = K.color, box = on && K.style === 'box';
  c.save(); c.translate(cx, y); c.scale(z, z); const xs = []; let x = -w1 / 2; for (const it of run) { xs.push(x); x += cw(c, it.ch) + (o.ls || 0) / K.z; }
  if (box) { c.fillStyle = acc; rr(c, -w1 / 2 - size * .12, -size * .58, w1 + size * .24, size * 1.16, size * .18); c.fill(); }
  if (on && K.style === 'line') { const p = 1 - Math.pow(1 - Math.min(1, t / .28), 2); c.fillStyle = '#000'; rr(c, -w1 / 2 - size * .05, size * .45, (w1 + size * .1) * p, size * .2, size * .1); c.fill(); c.fillStyle = acc; rr(c, -w1 / 2, size * .49, w1 * p, size * .12, size * .06); c.fill(); }
  if (o.stroke && !box) { c.strokeStyle = o.stroke; c.lineWidth = size * (o.sw || .16); run.forEach((it, i) => c.strokeText(it.ch, xs[i], 0)); }
  if (o.shadow && !box) { c.shadowColor = o.shadow; c.shadowBlur = size * .25; c.shadowOffsetY = size * .06; }
  const glow = on && K.style === 'glow' ? acc : o.glow; if (glow) { c.shadowColor = glow; c.shadowBlur = size * .6; c.shadowOffsetY = 0; }
  c.fillStyle = !on ? o.fill : box ? (lum(acc) > 150 ? '#111' : '#fff') : K.style === 'glow' ? '#fff' : acc; run.forEach((it, i) => { c.fillText(it.ch, xs[i], 0); if (glow) c.fillText(it.ch, xs[i], 0); });
  c.restore();
}
function drawText(c, str, o) {
  if (!str || !String(str).replace(/\*/g, '').trim()) return null;
  const size = o.size, ls = o.ls || 0, K = o.key || null, kz = K?.z || 1, adv = (it) => it.w;
  c.save(); c.font = fontOf(o); c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round'; c.miterLimit = 2;
  const lines = wrap(c, str, o.maxW, ls, kz);
  const lh = size * (o.lh || 1.3), totalH = lines.length * lh, cy = (o.fit ? o.fit(totalH) : o.cy) + (o.dy || 0);
  const widths = lines.map((l) => l.reduce((s, x) => s + adv(x), 0) - ls), maxw = Math.max(...widths, 0);
  c.globalAlpha = o.alpha ?? 1;
  if (o.scale && o.scale !== 1) { c.translate(o.cx, cy); c.scale(o.scale, o.scale); c.translate(-o.cx, -cy); }
  const top = cy - totalH / 2, nChars = lines.reduce((s, l) => s + l.length, 0); let gi = 0;
  const karaN = o.kara != null ? o.kara * nChars : Infinity;
  lines.forEach((line, li) => {
    const w = widths[li], y = top + lh * li + lh / 2, x0 = o.cx - w / 2, show = (it) => !o.vis || o.vis(it.i);
    if (o.box && line.length && line.some(show)) { const px = size * .32, py = size * .14, n = o.vis ? line.filter(show).reduce((s, x) => s + adv(x), 0) - ls : w; c.fillStyle = o.box; rr(c, x0 - px, y - lh / 2 + py * .4, n + px * 2, lh - py * .8, size * .22); c.fill(); }
    const xs = []; let x = x0; for (const it of line) { xs.push(x); x += adv(it); }
    const plain = (it) => show(it) && !(K && it.hl);
    if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = size * (o.sw || .16); line.forEach((it, i) => plain(it) && c.strokeText(it.ch, xs[i], y)); }
    if (o.shadow) { c.shadowColor = o.shadow; c.shadowBlur = size * .25; c.shadowOffsetY = size * .06; }
    if (o.glow) { c.shadowColor = o.glow; c.shadowBlur = size * .55; }
    line.forEach((it, i) => { if (!plain(it)) return; c.fillStyle = o.kara != null ? (gi + i < karaN ? o.karaFill : o.fill) : (it.hl ? (o.hl || o.fill) : o.fill); c.fillText(it.ch, xs[i], y); if (o.glow) c.fillText(it.ch, xs[i], y); });
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; gi += line.length;
    if (K) for (let i = 0; i < line.length;) { if (!line[i].hl) { i++; continue; } let j = i; while (j < line.length && line[j].hl) j++; const run = line.slice(i, j).filter(show); if (run.length) { const pl = run[0].pl || 0, rw = run.reduce((s, it) => s + adv(it), 0) - ls - pl - (run[run.length - 1].pr || 0); keyRun(c, run, xs[i] + pl + rw / 2, y, rw, o, size); } i = j; }
  });
  c.restore();
  return { w: maxw * (o.scale || 1), h: totalH * (o.scale || 1), top: cy - totalH / 2 * (o.scale || 1), cy };
}

// ---------- 版面 ----------
function outSize(q = S.q) {
  const c0 = clips[0], a = ASPECTS[S.aspect] || [c0?.vw || 9, c0?.vh || 16];
  let w, h; if (a[0] <= a[1]) { w = q; h = Math.round(q * a[1] / a[0]); } else { h = q; w = Math.round(q * a[0] / a[1]); }
  return [w & ~1, h & ~1];
}
// 預覽只畫到螢幕看得出來的大小；背景正在匯出時再小一點，把處理器讓給匯出
const jobBusy = () => !exporting && job?.state === 'run';
function prevQ() { const st = $('#stage'), [a, b] = outSize(720), s = Math.min((st.clientWidth - 24) / a, (st.clientHeight - 8) / b) * Math.min(3, devicePixelRatio || 1) * 720; return Math.min(S.q, jobBusy() ? 540 : IS_MOBILE ? 720 : 1080, s > 760 ? 1080 : s > 560 ? 720 : 540); }
function setCanvasSize() {
  let w, h;
  if (tab === 'wm' && !exporting && segs.length) { w = work.width || 720; h = work.height || 1280; } else [w, h] = outSize(exporting ? S.q : prevQ());
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  fitCanvasCss(); dirty = true;
}
function fitCanvasCss() {
  const st = $('#stage'), aw = st.clientWidth - 24, ah = st.clientHeight - 8, s = Math.min(aw / cv.width, ah / cv.height);
  cv.style.width = Math.max(10, cv.width * s) + 'px'; cv.style.height = Math.max(10, cv.height * s) + 'px'; drawSafe();
}

// ---------- 特效 ----------
let grainC = null;
function grain() { if (grainC) return grainC; grainC = document.createElement('canvas'); grainC.width = grainC.height = 256; const g = grainC.getContext('2d', FILTER_OK ? undefined : { willReadFrequently: true }), im = g.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); return grainC; }
/* 卡點：成片第 ot 秒時，配樂走到第幾拍（整數＝正好在拍點上）。內建配樂照樂譜的速度，自己匯入的音樂照偵測到的拍點，都從「從第幾秒」開始算；
   沒有音樂、或音樂的節奏不明顯時，才用固定每分鐘 120 拍；音樂已經播完就沒有拍點 */
const beatOf = new WeakMap(); // 匯入的音樂 → 偵測到的拍點
const musLen = (m, b) => Math.min(b.duration, MUSIC[m.id] ? HLM.musicSec(m.id) : Infinity);
function beatPos(ot) {
  const m = S.music, b = musicBuf; if (!m.id || !b) return ot * 2; const L = musLen(m, b); let t = m.offset + ot; if (m.loop) t %= L; else if (t >= L) return .999;
  if (MUSIC[m.id]) return t * MUSIC[m.id].bpm / 60; const k = beatOf.get(b); return k ? HLB.beatAt(k, t) + (m.half ? .5 : 0) : ot * 2;
}
const beatPhase = (ot) => { const p = beatPos(ot) + 1e-6; return p - Math.floor(p); };
// 偵測匯入音樂的拍點（在背景執行緒算，不卡畫面）
async function findBeat(buf) {
  const m = HLB.mono(buf);
  const r = await new Promise((res) => { let w; try { w = new Worker('beat.js?v=2'); } catch (e) { return res(HLB.detect(m.x, m.sr)); } const end = (v) => { clearTimeout(t); w.terminate(); res(v); }, t = setTimeout(() => end(null), 20000); w.onmessage = (e) => end(e.data); w.onerror = () => end(null); w.postMessage({ x: m.x, sr: m.sr }, [m.x.buffer]); });
  if (r) beatOf.set(buf, r); return r;
}
/* 自動包裝的時間表（成片秒數）：推近、自動音效、音樂降低。剪接、字幕、設定沒變就沿用上次算好的 */
const plans = new WeakMap(), isJump = (a, b) => a.c !== b.c || Math.abs(b.s - a.e) > .06;
function liveSubs() { const sp = S.speed, out = []; for (const x of S.subs) { if (x.del) continue; const t = subTL(x), v = t && subView(x); if (v && v.t.trim()) out.push({ x, v, id: x.id, clip: x.clip, text: v.t.replace(/\*/g, ''), p: x.p || '', s: t[0] / sp, e: t[1] / sp }); } return out.sort((a, b) => a.s - b.s); }
function pkPlan() {
  const k = `${cutRev}|${edRev}|${total.toFixed(3)}`, old = plans.get(S); if (old?.k === k) return old; const P = S.pk, sp = S.speed, dur = vtotal / sp, live = liveSubs(), r = { k, zoom: [], sfx: [], duck: null };
  const jump = segs.slice(1).filter((g, i) => isJump(segs[i], g)).map((g) => g.t0 / sp), say = live.filter((l) => l.id === P.m.end || P.m.turn.includes(l.id)).map((l) => l.s).filter((t) => !jump.some((x) => Math.abs(x - t) < 2.05));
  if (P.zoom) r.zoom = HLK.zoomPlan({ cuts: [...jump, ...say], sents: HLT.sentences(live).map((x) => x.s), dur, mode: P.rh, lv: P.lv, hook: P.hook });
  const set = SFXSETS[P.ss] || SFXSETS.clean, ev = []; const add = (t, k) => { if (set[k] && t != null) ev.push([t, k]); };
  if (P.hook) add(.04, 'hook'); const turn = new Set(P.m.turn);
  for (const l of live) { if (turn.has(l.id)) add(l.s, 'turn'); if (!P.key) continue; const i = l.v.g.findIndex((q) => q.hl); if (i < 0) continue; let w = ''; for (let j = i; j < l.v.g.length && l.v.g[j].hl; j++) w += l.v.g[j].ch; const T = toTL(l.clip, l.v.g[i].s); add(T == null ? l.s : Math.max(l.s, T / sp), HLK.hasNum(w) ? 'num' : 'key'); }
  r.sfx = HLK.sfxPlan(ev, { lv: P.lv, dur, busy: [...S.sfx.map((x) => (x.outro ? null : toTL(x.clip, x.st))).filter((T) => T != null).map((T) => T / sp), ...(S.transSfx && S.trans !== 'none' ? bounds.map((b) => b / sp) : [])] }).map(([t, k]) => [t, set[k]]);
  r.duck = live.length ? HLK.duckPlan(live.map((l) => [l.s, l.e])) : null; plans.set(S, r); return r;
}
const pkZoom = () => S.pk.on && S.pk.zoom;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// 直式 9:16 才需要避開各平台的介面
const safeOn = (W, H) => S.pk.on && S.pk.safe && H / W > 1.6;
function zoomFx(ot, T) {
  let z = 1; const own = pkZoom();
  if (S.fx.intro && ot < .8 && !(own && S.pk.hook)) z *= 1 + .18 * Math.pow(1 - ot / .8, 3);
  if (S.fx.pulse) z *= 1 + .06 * Math.max(0, 1 - beatPhase(ot) * 4);
  if (S.fx.kenburns && !(own && S.pk.rh === 'slow')) z *= 1 + .1 * clamp(T / Math.max(1, vtotal), 0, 1);
  return z;
}
const today = (() => { const d = new Date(); return `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${d.getDate()}`; })();

// ---------- 繪製 ----------
let lastWorkKey = '', lastWorkT = -1, lastWorkV = null;
function drawWork() {
  const v = frameOverride ? frameOverride.img : active; if (!v || (!frameOverride && v.readyState < 2) || !work.width) return;
  const t = frameOverride ? -1 : v.currentTime, key = JSON.stringify([S.filter, S.adj, S.beauty, S.wms, compareRaw, work.width]);
  if (t === lastWorkT && v === lastWorkV && key === lastWorkKey) return;
  lastWorkT = t; lastWorkV = v; lastWorkKey = key; work._skip = false;
  const W = work.width, H = work.height;
  colorDraw(wctx, v, W, H, FILTERS[S.filter] || FILTERS.none, S.adj, compareRaw, frameOverride ? frameOverride.rot : 0);
  if (!compareRaw) { beauty(W, H); applyWm(pos); }
  if (!frameOverride) thumbFromWork(curClip());
}
// 推近時的中心：這一段開始時最接近的臉部位置；同一段裡固定不動，畫面才不會晃
function faceFor(plan, ot) {
  const c = curClip(), f = c?.face; if (!f?.length) return null; let p = null; for (const x of plan) { if (x.t > ot + 1e-6) break; p = x; } if (p?.f && p.fc === c.id) return p.f;
  const r = p && toSrc(p.t * S.speed + .01), t = r && r.c === c ? r.st : segs[curSeg].s; let b = f[0]; for (const x of f) if (Math.abs(x.t - t) < Math.abs(b.t - t)) b = x; if (p) { p.f = b; p.fc = c.id; } return b;
}
// 背景＋影片畫面（含縮放特效）畫在 baseC，轉場時兩張 baseC 疊在一起
// 匯出時的捷徑：不需要中間畫布的影片（沒有美顏、去浮水印、轉場、分色），濾鏡和推近一次畫到成片上，少搬兩次整張畫面
// 哪一種快要看裝置（有沒有顯示卡），由 benchExport 試跑後決定；靠近轉場或片尾時照原本的流程，因為轉場要用到前一段的最後一格
const canDirect = (T) => cv._direct && !!frameOverride && !compareRaw && !S.fx.rgb && !S.wms.length && !(S.beauty.smooth > 0) && !(S.beauty.white > 0) && (S.trans === 'none' || !bounds.some((b) => T > b - .25 * S.speed && T < b + TRANS_D * S.speed));
function drawBase(T, ot, direct, gx) {
  const W = cv.width, H = cv.height, sw = work.width, sh = work.height;
  const cover = S.fit === 'cover', own = pkZoom() && pkPlan().zoom, z = zoomFx(ot, T), z1 = own ? 1 : z, sc = (cover ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) * z1;
  let dw = sw * sc, dh = sh * sc, dx = (W - dw) / 2, dy = (H - dh) / 2; const cov = dw >= W - .5 && dh >= H - .5;
  if (cover) { if (dw > W) dx = (W - dw) / 2 * (1 + S.posX); if (dh > H) dy = (H - dh) / 2 * (1 + S.posY); }
  if (own) { const r = HLK.zoomRect({ x: dx, y: dy, w: dw, h: dh }, z * HLK.zoomAt(own, ot), faceFor(own, ot), W, H); dx = r.x; dy = r.y; dw = r.w; dh = r.h; }
  if (S.fx.shake) {
    const k = Math.min(W, H) * .006; if (cov) { dx = W / 2 - (W / 2 - dx) * 1.02; dy = H / 2 - (H / 2 - dy) * 1.02; dw *= 1.02; dh *= 1.02; } // 放大一點，晃動時才不會露出黑邊
    dx += Math.sin(ot * 13.1) * k + Math.sin(ot * 5.3) * k * .6; dy += Math.cos(ot * 11.7) * k + Math.sin(ot * 3.1) * k * .5;
  }
  const full = dx <= .5 && dy <= .5 && dx + dw >= W - .5 && dy + dh >= H - .5; // 影片已經蓋滿整個畫面，不用畫背景
  if (gx) { if (!full) return false; work._skip = true; gxVideo(gx, ot, dx, dy, dw, dh); return true; }
  if (direct && !full) { drawWork(); direct = false; }
  const c = direct ? ctx : bctx; if (!direct && (baseC.width !== W || baseC.height !== H)) { baseC.width = W; baseC.height = H; }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  if (full) { /* 不用背景 */ }
  else if (S.fit === 'blur') {
    bgc.width = Math.max(4, Math.round(sw / 24)); bgc.height = Math.max(4, Math.round(sh / 24)); bgctx.drawImage(work, 0, 0, bgc.width, bgc.height);
    const s = Math.max(W / sw, H / sh) * 1.1; c.imageSmoothingEnabled = true; c.drawImage(bgc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 0, W, H);
  } else { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }
  if (direct) { work._skip = true; c.save(); c.translate(dx, dy); colorDraw(c, frameOverride.img, dw, dh, FILTERS[S.filter] || FILTERS.none, S.adj, false, frameOverride.rot, sw, sh); c.restore(); } else c.drawImage(work, dx, dy, dw, dh);
  if (S.br.length) window.HLBr?.draw(c, W, H, T, brFrames);
}
let brFrames = null; // 匯出時影片素材的這一格
function drawOutroBase(t) {
  const W = cv.width, H = cv.height; if (baseC.width !== W || baseC.height !== H) { baseC.width = W; baseC.height = H; }
  HLM.drawOutro(bctx, W, H, t, { tpl: S.outro.tpl, name: S.outro.name, sub: S.outro.sub, img: outroImg, bg: outroBg, accent: S.accent });
}
const TRANS_D = .6;
function transAt(T) {
  if (S.trans === 'none') return null; const D = TRANS_D * S.speed;
  for (let i = 0; i < bounds.length; i++) {
    const d = T - bounds[i]; if (d < 0 || d >= D) continue;
    const prev = transCache.get(bounds[i].toFixed(2)); if (!prev || prev.width !== cv.width || prev.height !== cv.height) return null;
    return { prev, p: d / D, type: S.trans === 'random' ? TRANS_RANDOM[i % TRANS_RANDOM.length] : S.trans, seed: i + 1 };
  }
  return null;
}
/* 顯示卡合成（匯出用，見 glfx.js 的 mix）：GX 有值時，下面每一層各自一張貼圖交給它，內容沒變就不重畫；沒有值時照常畫在 ctx
   影片素材、轉場、片尾、美顏、去浮水印、分色照原本的流程，整張貼上去 */
let GX = null;
const onCtx = (c, fn) => { const o = ctx; ctx = c; try { return fn(); } finally { ctx = o; } };
const paint = (name, key, y0, y1, fn) => (GX ? GX.layer(name, key, y0, y1, (c) => onCtx(c, fn)) : fn());
const boxes = (col, list) => { if (GX) for (const r of list) GX.box(...r, col); else { ctx.fillStyle = col; for (const r of list) ctx.fillRect(...r); } };
const canGX = (T) => !!cv._gx && !S.fx.rgb && !((S.fx.sparkle || S.fx.hearts) && (S.fx.grain || S.fx.vignette)) && !(S.br.length && window.HLBr?.busy(T));
function gxVideo(gx, ot, x, y, w, h) {
  const f = FILTERS[S.filter] || FILTERS.none, a = S.adj, c = { k: [(f.b || 1) * a.b * hdrFix(hdrOf(frameOverride.img))[1], (f.c || 1) * a.c, (f.s ?? 1) * a.s, f.sep || 0], css: FILTER_OK, u: Math.min(cv.width, cv.height), vig: S.fx.vignette, flash: S.fx.flash ? flashA(ot) : 0 };
  if (f.tint) c.a = HLGL.rgba(f.tint); if (a.t) c.b = HLGL.rgba(tempTint(a.t)); if (S.fx.grain) { c.grain = grain(); c.gx = Math.random() * 256; c.gy = Math.random() * 256; }
  const im = frameOverride.img; c.sw = im.displayWidth || im.width; c.sh = im.displayHeight || im.height; gx.video(im, frameOverride.rot, x, y, w, h, c);
}
const flashA = (ot) => { const ph = beatPhase(ot); return ph < .12 ? (.12 - ph) / .12 * .35 : 0; };
function render() {
  if (!segs.length) return;
  const W = cv.width, H = cv.height, T = pos, ot = T / S.speed, u = Math.min(W, H), outro = isOutroAt(T); let direct = false; GX = null; if (cv._gx) cv._gx.hit = false;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (tab === 'wm' && !exporting && !outro) { drawWork(); ctx.drawImage(work, 0, 0, W, H); drawWmBoxes(); return; }
  if (outro) drawOutroBase(Math.max(0, (T - vtotal) / S.speed)); else if (canDirect(T)) direct = true; else { drawWork(); drawBase(T, ot); }
  const tr = direct ? null : transAt(T);
  if (direct && canGX(T) && drawBase(T, ot, true, cv._gx)) { GX = cv._gx; GX.hit = true; } else if (direct) drawBase(T, ot, true); else if (tr) HLM.composeTrans(ctx, tr.type, tr.prev, baseC, tr.p, W, H, tr.seed); else ctx.drawImage(baseC, 0, 0);
  if (outro) { drawMark(W, H, u); return; }
  if (S.fx.flash && !GX) { const a = flashA(ot); if (a) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(0, 0, W, H); } }
  if (S.fx.rgb) { const ph = beatPhase(ot); if (ph < .16) { const k = u * .014 * (1 - ph / .16); ctx.save(); ctx.globalAlpha = .45; ctx.globalCompositeOperation = 'screen'; ctx.drawImage(baseC, k, 0); ctx.drawImage(baseC, -k, k * .4); ctx.restore(); } }
  if (S.fx.sparkle) { ctx.save(); for (let i = 0; i < 16; i++) { const x = ((i * 137.5) % 100) / 100 * W, y = ((i * 71.3 + 13) % 100) / 100 * H, a = Math.max(0, Math.sin(ot * 2.2 + i * 1.7)); if (a < .2) continue; const r = u * (.008 + (i % 3) * .004) * a; if (GX) { const R = u * .016, q = Math.ceil(R * 6) + 4; GX.sprite('star', q, q, q, (c) => star(c, 0, 0, R), x, y, a * .9, r / R); continue; } ctx.globalAlpha = a * .9; star(ctx, x, y, r); } ctx.restore(); }
  if (S.fx.hearts) { ctx.save(); ctx.font = `${u * .06}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; for (let i = 0; i < 7; i++) { const p = ((ot * .25 + i / 7) % 1), x = W * (.78 + Math.sin(ot * 1.5 + i) * .06 + (i % 3) * .05), y = H * (.95 - p * .75); ctx.globalAlpha = Math.sin(p * Math.PI) * .9; const e = ['❤️', '💕', '💖'][i % 3], a = ctx.globalAlpha; if (GX) { const q = Math.ceil(u * .12), f = ctx.font; GX.sprite('heart' + i % 3, q, q, q, (c) => { c.font = f; c.textAlign = 'center'; c.fillText(e, 0, 0); }, x, y, a); } else ctx.fillText(e, x, y); } ctx.restore(); }
  if (S.fx.vignette && !GX) { const g = ctx.createRadialGradient(W / 2, H / 2, u * .35, W / 2, H / 2, Math.hypot(W, H) / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (S.fx.grain && !GX) { ctx.save(); ctx.globalAlpha = .13; ctx.globalCompositeOperation = 'overlay'; const p = ctx.createPattern(grain(), 'repeat'); ctx.translate(Math.random() * 256, Math.random() * 256); ctx.fillStyle = p; ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore(); }
  if (S.fx.frame) { const b = u * .035; boxes('#F7F3EA', [[0, 0, W, b], [0, H - b, W, b], [0, 0, b, H], [W - b, 0, b, H]]); }
  if (S.fx.letterbox) { const bh = W < H ? H * .085 : Math.max(0, (H - W / 2.39) / 2); boxes('#000', [[0, 0, W, bh], [0, H - bh, W, bh]]); }
  if (S.fx.rec) { const tc = (x) => String(Math.floor(x)).padStart(2, '0'), rec = () => { ctx.save(); const m = u * .05, L = u * .07, lw = Math.max(2, u * .005); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = lw; [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x, y + L * sy); ctx.lineTo(x, y); ctx.lineTo(x + L * sx, y); ctx.stroke(); });
    const fs = u * .04; ctx.font = `700 ${fs}px "Courier New",ui-monospace,monospace`; ctx.textBaseline = 'middle'; if (Math.floor(ot * 2) % 2 === 0) { ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.arc(m * 1.6, m * 1.9, fs * .3, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#fff'; ctx.fillText('REC', m * 1.6 + fs * .55, m * 1.9);
    ctx.textAlign = 'right'; ctx.fillText(`${tc(ot / 3600)}:${tc(ot / 60 % 60)}:${tc(ot % 60)}`, W - m * 1.6, H - m * 1.9); ctx.restore(); };
    if (GX) { const q = u * .16, k = W + 'x' + H; paint('rec1', k + Math.floor(ot * 2) % 2, 0, q, rec); paint('rec2', k + Math.floor(ot), H - q, H, rec); } else rec(); }
  if (S.fx.bars) { const bh = u * .022; boxes(S.accent, [[0, 0, W, bh], [0, H - bh, W, bh]]); }
  drawTitle(ot, u, W, H);
  // 字幕（原始時間＝目前片段＋影片時間）
  const c = curClip(), st = srcTime();
  const cur = c && S.subs.find((x) => x.clip === c.id && !x.del && st >= x.s && st < x.e);
  const view = cur && subView(cur);
  if (cur && view.t.trim()) {
    const sty = SUBSTYLES[S.sub.style] || SUBSTYLES.classic, P = S.pk, on = P.on, L = HLK.LV[P.lv], age = (st - cur.s) / rateOf(segs[curSeg]), size = u * .064 * S.sub.size * (sty.pop ? 1.12 : 1), safe = safeOn(W, H), acc = S.accent === '#FFFFFF' ? (on && S.sub.style === 'clean' ? '#FFD38B' : '#FFE100') : S.accent;
    const back = (p, a) => a + (1 - a) * (1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2)), o = { cx: W / 2, cy: H * S.sub.y, size, weight: sty.w, fill: sty.fill, hl: sty.hl || S.accent, stroke: sty.stroke, sw: sty.sw, box: sty.box, glow: sty.glow, shadow: sty.shadow, maxW: W * (safe ? HLK.AVOID.sub : .86), scale: 1, kara: null, karaFill: acc };
    if (safe) o.fit = (h) => HLK.fitY(H * S.sub.y, h, H);
    if (sty.pop && (!on || P.anim === 'pop')) o.scale = back(clamp(age / .18, 0, 1), .6);
    else if (on && P.anim === 'pop') o.scale = back(clamp(age / .16, 0, 1), 1 - .2 * L);
    else if (on && P.anim === 'rise') { const p = clamp(age / .16, 0, 1); o.dy = Math.pow(1 - p, 2) * size * .6 * L; o.alpha = .4 + .6 * p; }
    else if (on && P.anim === 'fade') o.alpha = .35 + .65 * clamp(age / .16, 0, 1);
    else if (on && P.anim === 'type') o.vis = (i) => i === 0 || (view.g[i]?.s ?? 0) <= st + .04;
    if (sty.kara || (on && P.anim === 'kara')) o.kara = (view.g.filter((q) => q.s <= st).length + .001) / Math.max(1, view.g.length);
    if (on && P.key) { const cl = P.ks === 'color' && o.kara == null ? sty.hl || (S.accent === '#FFFFFF' ? '#FFD38B' : S.accent) : acc; o.key = { z: 1 + .2 * (L < 1 ? .6 : L > 1 ? 1.3 : 1), amp: .2 * L, style: o.kara != null && P.ks === 'color' ? 'box' : P.ks, color: cl, at: (i) => { let k = i; while (k > 0 && view.g[k - 1]?.hl) k--; return (st - (view.g[k]?.s ?? cur.s)) / S.speed + .03; } }; }
    const kst = o.key ? view.g.map((q, i) => (q.hl && !view.g[i - 1]?.hl ? clamp(o.key.at(i), -.001, .5).toFixed(3) : '')).filter(Boolean).join() : '';
    layer('sub', JSON.stringify([W, H, view.t, S.sub, S.accent, on && [P.key, P.ks, P.anim, P.lv, P.safe], fontRev, o.scale.toFixed(4), (o.dy || 0).toFixed(2), (o.alpha ?? 1).toFixed(3), (o.kara ?? -1).toFixed(4), o.vis ? view.g.filter((_, i) => o.vis(i)).length : -1, kst]), H, W, size * 1.1, () => drawText(ctx, view.t, o));
  }
  if (S.label) paint('label', JSON.stringify([W, H, S.label, S.accent, S.fx.frame, S.fx.letterbox, fontRev]), 0, H * .085 + u * .2, () => {
    ctx.save(); const fs = u * .044; ctx.font = `900 ${fs}px ${FONT}`; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(S.label).width, x = u * .05 + (S.fx.frame ? u * .035 : 0), y = (S.fx.letterbox && W < H ? H * .085 : 0) + u * .05 + (S.fx.frame ? u * .035 : 0);
    ctx.fillStyle = S.accent; rr(ctx, x, y, tw + fs * 1.1, fs * 1.7, fs * .35); ctx.fill();
    ctx.fillStyle = lum(S.accent) > 150 ? '#111' : '#fff'; ctx.fillText(S.label, x + fs * .55, y + fs * .87); ctx.restore();
  });
  if (S.fx.date) paint('date', JSON.stringify([W, H, S.fx.frame, S.fx.progress]), H - u * .24, H, () => { ctx.save(); const fs = u * .045; ctx.font = `700 ${fs}px "Courier New",ui-monospace,monospace`; ctx.textAlign = 'right'; ctx.fillStyle = '#FF9A3C'; ctx.shadowColor = 'rgba(255,90,20,.9)'; ctx.shadowBlur = fs * .4; const off = S.fx.frame ? u * .035 : 0; ctx.fillText(today, W - u * .06 - off, H - u * .07 - off - (S.fx.progress ? u * .02 : 0)); ctx.restore(); });
  if (S.fx.progress) { const bh = Math.max(5, u * .009), p = clamp(T / Math.max(.01, vtotal), 0, 1); boxes('rgba(255,255,255,.25)', [[0, H - bh, W, bh]]); boxes(S.accent, [[0, H - bh, W * p, bh]]); }
  drawMark(W, H, u);
}
/* 圖層：標題、字幕停下來不動的時候，只畫一次存成一張圖，之後直接貼上（描邊、陰影每格重畫很花時間）
   key 是影響長相的所有設定；第一次照常畫，第二次還一樣才存。fn 要回傳 { top, h }（畫到哪裡） */
function layer(name, key, H, W, pad, fn) {
  if (GX) return GX.text(name, key, pad, (c) => onCtx(c, fn)); const L = (cv._ly ||= {}), o = (L[name] ||= { k: null }); if (o.k !== key) { o.k = key; o.y = null; return (o.r = fn()); } if (!o.r) return o.r;
  if (o.y == null) {
    const y0 = Math.max(0, Math.floor(o.r.top - pad)), y1 = Math.min(H, Math.ceil((o.r.bot ?? o.r.top + o.r.h) + pad)); if (y1 - y0 < 2) return (o.r = fn()); o.c ||= document.createElement('canvas'); o.c.width = W; o.c.height = y1 - y0; const x = o.c.getContext('2d'), keep = ctx; x.translate(0, -y0); ctx = x; try { fn(); } finally { ctx = keep; } o.y = y0;
  }
  ctx.drawImage(o.c, 0, o.y); return o.r;
}
function drawMark(W, H, u) { if (!plan().pro) paint('mark', W + 'x' + H + S.fx.progress, H - u * .12, H, () => { ctx.save(); const fs = u * .03; ctx.font = `900 ${fs}px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = fs * .3; ctx.fillText('houlala.win', W - u * .035, H - u * .035 - (S.fx.progress ? u * .015 : 0)); ctx.restore(); }); }
function drawTitle(ot, u, W, H) {
  const Tt = S.title; if (!Tt.text.trim()) return;
  let alpha = 1;
  if (Tt.dur) { if (ot > Tt.dur) return; alpha = clamp((Tt.dur - ot) / .5, 0, 1); } // 第一格就完整顯示，可以直接當封面
  if (!exporting && !playing) alpha = 1;
  // 開場 3 秒標題放大一點再縮回去；換行一直照放大時的寬度算，縮回去時字才不會跳行。直式會避開各平台的介面
  const P = S.pk, safe = safeOn(W, H), hook = P.on && P.hook, big = 1 + .16 * HLK.LV[P.lv], hz = hook ? 1 + (big - 1) * (1 - smooth((ot - 2.6) / .4)) : 1;
  const size = u * .095 * Tt.size, maxW = W * (safe ? HLK.AVOID.title : .84) / (hook ? big : 1), acc = S.accent, darkTxt = lum(acc) > 150, cyOf = (h) => (safe ? HLK.fitY(H * Tt.y, h * hz, H) : H * Tt.y);
  const put = (txt, o) => { o = { cx: W / 2, size, weight: 900, maxW, alpha, scale: hz, ...o }; return drawText(ctx, txt, { ...o, cy: cyOf(textBox(ctx, txt, o).h) }); };
  const live = Tt.style === 'typing' ? (ot < 9 ? ot : Math.floor(ot * 2) % 2) : Tt.style === 'news' ? Math.min(ot, .36) : 0, key = JSON.stringify([W, H, Tt, acc, P.on, P.hook, P.safe, P.lv, fontRev, hz.toFixed(4), alpha.toFixed(3), live, exporting || playing]);
  const r = layer('title', key, H, W, u * .13, () => {
  let r;
  switch (Tt.style) {
    case 'yellow': r = put(Tt.text, { fill: '#FFE100', hl: acc === '#FFE100' || acc === '#FFD400' ? '#fff' : acc, stroke: '#000', sw: .24, lh: 1.22 }); break;
    case 'outline': r = put(Tt.text, { fill: '#fff', hl: lum(acc) > 150 && acc !== '#FFFFFF' ? '#111' : '#FFE100', stroke: acc === '#FFFFFF' ? '#000' : acc, sw: .22, lh: 1.22 }); break;
    case 'cinema': r = put(Tt.text, { size: size * .8, weight: 700, family: SERIF, fill: '#fff', hl: acc, ls: size * .25, shadow: 'rgba(0,0,0,.6)' }); break;
    case 'hand': r = put(Tt.text, { size: size * .85, family: SERIF, fill: '#fff', hl: acc === '#FFFFFF' ? '#FFE9A8' : acc, shadow: 'rgba(0,0,0,.7)', ls: size * .04 }); break;
    case 'neon': r = put(Tt.text, { fill: '#fff', hl: '#fff', glow: acc === '#FFFFFF' ? '#3df2ff' : acc }); break;
    case 'news': {
      ctx.save(); ctx.globalAlpha = alpha; let fs = size * .62; ctx.font = `900 ${fs}px ${FONT}`; const bx = W * (safe ? .115 : .06), right = safe ? W * .885 : W, txt = Tt.text.replace(/\*/g, '').split('\n').map((x) => x.trim()).filter(Boolean).join(' '), mw = ctx.measureText(txt).width; if (mw > W * .78) { fs *= Math.max(.6, W * .78 / mw); ctx.font = `900 ${fs}px ${FONT}`; } const tw = Math.min(W * .78, ctx.measureText(txt).width), bw = tw + fs * 1.4, bh = fs * 1.7, cy = cyOf(bh + fs * 1.1), x0 = bx, zp = (exporting || playing ? 1 + .1 * Math.pow(1 - clamp(ot / .35, 0, 1), 2) : 1) * hz, z = Math.min(zp, (right - bx) / bw);
      ctx.translate(bx, cy); ctx.scale(z, z); ctx.translate(-bx, -cy); // 第一格就在定位，只用一點放大當進場
      ctx.fillStyle = acc; ctx.fillRect(x0, cy - bh / 2 - fs * .55, fs * 3.2, fs * .55); ctx.fillStyle = darkTxt ? '#111' : '#fff'; ctx.font = `900 ${fs * .4}px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText('焦點', x0 + fs * .3, cy - bh / 2 - fs * .27);
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(x0, cy - bh / 2, bw, bh); ctx.fillStyle = acc; ctx.fillRect(x0, cy - bh / 2, fs * .22, bh);
      ctx.fillStyle = '#111'; ctx.font = `900 ${fs}px ${FONT}`; ctx.fillText(txt, x0 + fs * .6, cy, tw); ctx.restore(); r = { w: bw * z, h: bh * z, top: cy - bh / 2 * z }; break;
    }
    case 'tag': { const o = { size, weight: 900, maxW, lh: 1.36 }, cy = cyOf(textBox(ctx, Tt.text, o).h); ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-.06); ctx.translate(-W / 2, -cy); r = put(Tt.text, { fill: darkTxt ? '#111' : '#fff', hl: darkTxt ? '#E8322C' : '#FFE100', box: acc, lh: 1.36, shadow: 'rgba(0,0,0,.45)' }); ctx.restore(); if (r) r.bot = r.top + r.h + r.w * .03; break; }
    case 'typing': { // 整句一開始就看得到，游標走過的字依序亮起
      const n = [...Tt.text.replace(/[*\n]/g, '')].length, k = clamp((exporting || playing ? ot : 99) / Math.max(.6, n * .09), 0, 1);
      r = put(Tt.text + (k < 1 || Math.floor(ot * 2) % 2 === 0 ? '▍' : ' '), { size: size * .8, weight: 700, family: '"Courier New",ui-monospace,' + FONT, fill: '#fff', hl: acc === '#FFFFFF' ? '#FFE100' : acc, kara: k < 1 ? k * n / (n + 1) + .001 : null, shadow: 'rgba(0,0,0,.7)' }); break; }
    case 'bubble': { const fs = size * .8, mw = P.on ? maxW - size * 1.1 : maxW, lines = textBox(ctx, Tt.text, { size: fs, weight: 900, maxW: mw, lh: 1.3 }).lines; ctx.save(); ctx.globalAlpha = alpha; ctx.font = `900 ${fs}px ${FONT}`; const tw = Math.max(...lines.map((l) => l.reduce((n, x) => n + cw(ctx, x.ch), 0))), bw = tw + size * 1.1, bh = lines.length * size * 1.05 + size * .7, cy = cyOf(bh + size * .5), bx = W / 2 - bw / 2, by = cy - bh / 2;
      ctx.translate(W / 2, cy); ctx.scale(hz, hz); ctx.translate(-W / 2, -cy); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = size * .4; ctx.fillStyle = '#fff'; rr(ctx, bx, by, bw, bh, size * .45); ctx.fill(); ctx.beginPath(); ctx.moveTo(bx + bw * .22, by + bh - 2); ctx.lineTo(bx + bw * .16, by + bh + size * .55); ctx.lineTo(bx + bw * .36, by + bh - 2); ctx.fill(); ctx.restore();
      r = drawText(ctx, Tt.text, { cx: W / 2, cy, size: fs, weight: 900, fill: '#111', hl: acc === '#FFFFFF' || acc === '#FFD400' ? '#E8322C' : acc, maxW: mw, alpha, lh: 1.3, scale: hz }); if (r) r.bot = cy + (bh / 2 + size * .55) * hz; break; }
    case 'gradient': { const h = textBox(ctx, Tt.text, { size: size * 1.05, weight: 900, maxW, lh: 1.2 }).h, cy = cyOf(h), g = ctx.createLinearGradient(0, cy - size, 0, cy + size); g.addColorStop(0, '#fff'); g.addColorStop(1, acc === '#FFFFFF' ? '#FFD400' : acc); r = put(Tt.text, { size: size * 1.05, fill: g, hl: '#fff', stroke: 'rgba(0,0,0,.85)', sw: .2, lh: 1.2 }); break; }
    default: r = put(Tt.text, { fill: darkTxt ? '#111' : '#fff', hl: darkTxt ? '#E8322C' : '#FFE100', box: acc, lh: 1.36 });
  }
  return r; });
  if (Tt.sticker && r) {
    const bob = Math.sin(ot * 6) * u * .01, s = size * 1.05;
    const x = Math.min(W - s * .6, W / 2 + r.w / 2 + s * .45), y = r.top + s * .1 + bob, emo = (c) => { c.font = `${s}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.rotate(.18); c.fillText(Tt.sticker, 0, 0); };
    if (GX) { const q = Math.ceil(s * 2); GX.sprite('sticker', Tt.sticker + q, q, q, emo, x, y, alpha); } else { ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); emo(ctx); ctx.restore(); }
  }
  return r;
}
// 標題最低到哪裡（開場放大時最大）：素材放在標題下面，不蓋住字。畫在一張小畫布上量，結果記起來
let ttlX = null, ttlMemo = { k: '' };
function titleBottom(W, H) {
  if (!S.title.text.trim() || S.title.y > .45) return 0; const k = JSON.stringify([W, H, S.title, S.accent, S.pk.on, S.pk.hook, S.pk.safe, S.pk.lv, fontRev]); if (ttlMemo.k === k) return ttlMemo.y;
  ttlX ||= Object.assign(document.createElement('canvas'), { width: 2, height: 2 }).getContext('2d'); const o = ctx; let r = null; ctx = ttlX; try { r = drawTitle(0, Math.min(W, H), W, H); } finally { ctx = o; } ttlMemo = { k, y: r ? r.bot ?? r.top + r.h : 0 }; return ttlMemo.y;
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
  if (drag.kind === 'new') { const r = normRect(drag.x0, drag.y0, drag.x1, drag.y1); if (r.w > .015 && r.h > .01) { S.wms.push({ ...r, mode: plan().pro ? 'fill' : 'blur', s: 0, e: null }); selWm = S.wms.length - 1; setWork(); } }
  drag = null; renderWmList(); save();
};
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);

// ---------- 加入影片 ----------
// 讀影片長度與尺寸。iPhone/iPad 的 Safari 有時要放進頁面、等到 loadeddata 才拿得到尺寸
function probeVideo(file, el) {
  return new Promise((res) => {
    const v = el || document.createElement('video');
    if (!el) { v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0'; document.body.appendChild(v); }
    const url = URL.createObjectURL(file); let done = false, t2 = 0; const evs = ['loadedmetadata', 'loadeddata', 'durationchange', 'resize'];
    const ok = () => isFinite(v.duration) && v.duration > 0;
    const fin = () => {
      if (done) return; done = true; clearTimeout(t1); clearTimeout(t2); evs.forEach((ev) => v.removeEventListener(ev, check)); v.removeEventListener('error', fin);
      const r = ok() ? { url, dur: v.duration, vw: v.videoWidth || 1080, vh: v.videoHeight || 1920 } : null;
      if (!r) URL.revokeObjectURL(url); if (el && r) v._url = url; else { v.removeAttribute('src'); v._url = null; v.load(); if (!el) v.remove(); } res(r);
    };
    const check = () => { if (!ok()) return; if (v.videoWidth) fin(); else if (!t2) t2 = setTimeout(fin, 1200); };
    evs.forEach((ev) => v.addEventListener(ev, check)); v.addEventListener('error', fin);
    const t1 = setTimeout(fin, 8000);
    v.src = url; if (el) v.load();
  });
}
// <video> 讀不到時（某些格式只能解碼、不能直接播放），改用 mp4box 讀長度與尺寸
async function probe(file, el) {
  const r = await probeVideo(file, el); if (r) return r;
  try {
    await loadMedia();
    const v = await HLVD.open(file); if (!v || !v.samples.length) return null;
    const last = v.samples.reduce((m, x) => Math.max(m, x.cts + x.dur), 0);
    return { url: URL.createObjectURL(file), dur: last, vw: v.displayW, vh: v.displayH, vd: v };
  } catch (e) { return null; }
}
let adding = false;
async function addFiles(list, { manual } = {}) {
  const t0 = performance.now(); let restored = false;
  const files = [...list].filter((f) => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm|3gp|mkv|hevc)$/i.test(f.name));
  if (!files.length) { toast('請選擇影片檔'); return; }
  const P = plan(); const first = !clips.length; let shown = !first;
  $('#empty').hidden = true; $('#hint').hidden = false; adding = true;
  let skipped = 0, trimmed = false, failed = 0;
  for (const [i, f] of files.entries()) {
    $('#hint').hidden = false; $('#hint').textContent = files.length > 1 ? `讀取影片 ${i + 1}/${files.length}…` : '讀取影片中…';
    if (clips.length >= P.maxClips) { skipped++; continue; }
    const used = clips.reduce((s, c) => s + c.out - c.in, 0), room = P.maxTotal - used;
    if (room < 1) { skipped++; continue; }
    const m = await probe(f, !clips.length && !vids[0].src ? vids[0] : null); if (!m) { failed++; continue; }
    const c = { id: uid(), file: f, url: m.url, key: f.name + ':' + f.size, name: f.name, dur: m.dur, vw: m.vw, vh: m.vh, in: 0, out: m.dur, cuts: [], thumbs: [], vd: m.vd || null };
    if (c.out > room) { c.out = room; trimmed = true; }
    if (!pid) newProjectId(files);
    if (vids[0]._url === c.url) vids[0]._cid = c.id;
    clips.push(c); clipReg.set(c.id, c); const single = first && files.length === 1; if (!single) { makeThumbs(c); backupClip(c); }
    if (!shown) { shown = true; restored = showClips(true, files.length === 1); if (single) { await frameUp(); perfMark('import', performance.now() - t0); } } else { rebuild(); renderClips(); }
  }
  adding = false; $('#hint').hidden = tab !== 'wm'; if (tab === 'wm') $('#hint').textContent = '在畫面上拖曳框出浮水印';
  if (!clips.length) { $('#empty').hidden = false; toast(failed ? '讀不到這支影片：檔案可能損壞，或此瀏覽器不支援它的格式（例如部分 Android 不支援 iPhone 的 HEVC）。請換一支，或先轉成 MP4' : '沒有加入影片', 5000); return; }
  if (first && files.length > 1) restoreProject();
  if (failed) toast(`有 ${failed} 支影片無法讀取（格式不支援）`, 4000);
  if (skipped || trimmed) {
    const lim = P.pro ? '付費會員最多合併 20 段、總長 20 分鐘' : '免費會員最多合併 3 段、總長 3 分鐘';
    if (P.pro) toast(`${lim}，超過的部分已${trimmed ? '自動修剪' : '略過'}`, 4500);
    else setTimeout(() => needPro(`${lim}，超過的部分已${trimmed ? '自動修剪' : '略過'}。升級付費會員可合併 20 段、總長 20 分鐘。`), 300);
  }
  if (!vids[1].src || vids[1]._url === vids[0]._url) loadInto(vids[1], clips[1] || clips[0]);
  rebuild(); renderClips(); syncUI(); if (!first) seek(pos);
  histPush(true); persistSoon(); $('#projName').value = projName;
  const later = () => { if (first && files.length === 1) clips.forEach((c) => { makeThumbs(c); backupClip(c); }); loadWaves(); };
  // 選好一支影片就直接開始一鍵成片；縮圖、備份影片這些不急的工作等成片完成後再做
  if (first && files.length === 1 && !manual && window.HLAuto && (HL.user || HL.open())) HLAuto.imported({ t0, restored, later }); else later();
}
// 等第一個畫面出來（最多 3 秒）
const frameUp = () => new Promise((r) => { const t = performance.now(), f = () => (active.readyState >= 2 || performance.now() - t > 3000 ? r() : setTimeout(f, 20)); f(); });
const perfMark = (k, ms) => window.HLAuto?.perf(k, ms);
function showClips(first, restore) {
  const restored = first && restore ? restoreProject() : false;
  if (!vids[0].src) loadInto(vids[0], clips[0]);
  if (first && S.fit === 'blur' && clips[0].vw < clips[0].vh) S.fit = 'cover';
  $('#exportBtn').disabled = false;
  rebuild(); renderClips(); syncUI(); setCanvasSize(); seek(0); return restored;
}
function restoreProject() {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(projKey()) || 'null'); } catch (e) {}
  if (saved && saved.clips?.length === clips.length) {
    S = normS(saved.S); loadOutroImg(); if (MUSIC[S.music.id]) musicBufFor(S.music.id).then((b) => { musicBuf = b; renderAudio(); }).catch(() => {});
    saved.clips.forEach((m, i) => { const c = clips[i]; vids.forEach((v) => { if (v._cid === c.id) v._cid = m.id; }); c.id = m.id; clipReg.set(c.id, c); c.in = clamp(m.in, 0, c.dur); c.out = clamp(m.out, c.in + .3, c.dur); c.sp = m.sp; c.cuts = m.cuts || []; c.vg = m.vg; c.face = m.face; });
    if (!plan().pro) { const room = 180; let used = 0; clips.forEach((c) => { if (used + c.out - c.in > room) c.out = Math.max(c.in + .3, c.in + room - used); used += c.out - c.in; }); }
    toast('已還原這組影片上次的編輯'); return true;
  }
  return false;
}
['#file', '#file2'].forEach((s) => $(s).addEventListener('change', (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) { toast(`已選 ${fs.length} 支影片，讀取中…`); addFiles(fs); } }));
// 整塊上傳區都能點（用程式開啟選檔，iPhone/iPad 也有反應）
$('#empty').addEventListener('click', (e) => { if (e.target.closest('.asrpick,.inapp')) return; warmUp(); if (e.target.id !== 'file') $('#file').click(); });
let warmed = false;
function warmUp() { if (warmed) return; warmed = true; ensureAudio(); vids.forEach((v) => { if (!v.src) try { v.load(); } catch (e) {} }); }
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

// 縮圖（每段影片各自產生，時間軸依剪接後的時間取最近的縮圖）
const thumbQ = []; let thumbBusy = false;
function makeThumbs(c) { thumbQ.push(c); if (!thumbBusy) thumbWork(); }
const idle = () => new Promise((res) => { const f = () => (playing || exporting || adding || switching || job?.state === 'run' || window.HLAuto?.running || (active && active.readyState < 2) ? setTimeout(f, 400) : res()); f(); });
async function thumbWork() {
  thumbBusy = true;
  await new Promise((r) => setTimeout(r, 800));
  while (thumbQ.length) {
    const c = thumbQ.shift(); if (c.thumbDone || !clips.includes(c)) continue;
    await idle();
    const tv = document.createElement('video'); tv.muted = true; tv.playsInline = true; tv.setAttribute('playsinline', ''); tv.preload = 'auto';
    tv.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0'; document.body.appendChild(tv); tv.src = c.url;
    const once = (ev, ms) => new Promise((res) => { let ok = false; const to = setTimeout(() => res(ok), ms); tv.addEventListener(ev, () => { ok = true; clearTimeout(to); res(true); }, { once: true }); });
    await once('loadeddata', 4000);
    const n = clamp(Math.ceil(c.dur / 8), 3, 10), th = 48, tw = Math.max(8, Math.round(th * c.vw / c.vh)), got = [];
    for (let i = 0; i < n; i++) {
      await idle();
      const t = Math.min(c.dur - .05, (i + .5) * c.dur / n); tv.currentTime = t;
      if (!(await once('seeked', 1500)) && i === 0) { c.thumbFail = true; break; } // 這台裝置背景截圖太慢，改用播放時的畫面
      const cc = document.createElement('canvas'); cc.width = tw; cc.height = th; try { const x = cc.getContext('2d'), kd = hdrFix(hdrOf(tv))[0]; if (kd !== 1) x.filter = `brightness(${kd.toFixed(3)})`; x.drawImage(tv, 0, 0, tw, th); } catch (e) {}
      got.push({ t, c: cc }); c.thumbs = got.slice();
      if (i === 0 || i === n - 1) { drawStrip(); renderClips(); }
    }
    tv.removeAttribute('src'); tv.load(); tv.remove(); if (got.length) c.thumbDone = true;
    clips.filter((x) => x.url === c.url && x !== c && !x.thumbDone).forEach((x) => { x.thumbs = c.thumbs; x.thumbDone = c.thumbDone; });
    drawStrip(); renderClips();
  }
  thumbBusy = false;
}
// 背景截不到縮圖時，用目前播放畫面補一張
function thumbFromWork(c) {
  if (!c || (c.thumbDone && !c.thumbFail) || (!c.thumbFail && c.thumbs.length) || c.thumbs.some((x) => Math.abs(x.t - active.currentTime) < c.dur / 12) || c.thumbs.length >= 10 || !work.width) return;
  const th = 48, tw = Math.max(8, Math.round(th * work.width / work.height)), cc = document.createElement('canvas'); cc.width = tw; cc.height = th;
  cc.getContext('2d').drawImage(work, 0, 0, tw, th); c.thumbs.push({ t: active.currentTime, c: cc }); c.thumbs.sort((a, b) => a.t - b.t);
  if (c.thumbs.length === 1) renderClips(); drawStripSoon();
}
let stripT = 0; const drawStripSoon = () => { clearTimeout(stripT); stripT = setTimeout(drawStrip, 500); };
function drawStrip() {
  const strip = $('#strip'), dpr = Math.min(2, devicePixelRatio || 1);
  strip.width = Math.round(strip.clientWidth * dpr) || 300; strip.height = Math.round(strip.clientHeight * dpr) || 50;
  const sc = strip.getContext('2d'); sc.fillStyle = '#22252C'; sc.fillRect(0, 0, strip.width, strip.height);
  if (!total) return;
  const H = strip.height, slot = Math.max(16, H * .7), n = Math.ceil(strip.width / slot);
  for (let i = 0; i < n; i++) {
    const T = (i + .5) / n * total;
    if (isOutroAt(T)) { sc.fillStyle = '#4a3a12'; sc.fillRect(i * slot, 0, slot + 1, H); continue; }
    const r = toSrc(T); if (!r || !r.c.thumbs.length) continue;
    let best = r.c.thumbs[0]; for (const t of r.c.thumbs) if (Math.abs(t.t - r.st) < Math.abs(best.t - r.st)) best = t;
    const iw = best.c.width, ih = best.c.height, s = Math.max(slot / iw, H / ih), cw2 = slot / s, ch2 = H / s;
    sc.drawImage(best.c, (iw - cw2) / 2, (ih - ch2) / 2, cw2, ch2, i * slot, 0, slot, H);
  }
  if (S.outro.on && vtotal > 0) { const x = vtotal / total * strip.width; sc.fillStyle = '#FFC93C'; sc.font = `900 ${Math.round(H * .3)}px ${FONT}`; sc.textBaseline = 'middle'; sc.fillText('片尾', x + H * .2, H / 2); }
}

// ---------- 片段列表 ----------
function renderClips() {
  const el = $('#clipList'), P = plan(), used = clips.reduce((s, c) => s + c.out - c.in, 0);
  $('#clipInfo').textContent = clips.length ? `${clips.length}/${P.maxClips} 段・${fmt(used)}／上限 ${P.maxTotal / 60} 分鐘` : '';
  const cc = curClip();
  el.innerHTML = clips.length ? clips.map((c, i) => `<div class="ci${c === cc ? ' cur' : ''}" data-i="${i}"><canvas width="64" height="40"></canvas><div class="nm"><b>${i + 1}. ${escH(c.name)}</b><span>${fmt(c.in)} → ${fmt(c.out)}（${(c.out - c.in).toFixed(1)} 秒）${c.cuts.some((x) => !x.off) ? `・已剪掉 ${c.cuts.filter((x) => !x.off).length} 處` : ''}${(c.sp || 1) !== 1 ? `・速度 ${+c.sp.toFixed(2)}x` : ''}</span></div><button data-a="up" aria-label="上移">↑</button><button data-a="down" aria-label="下移">↓</button><button class="x" data-a="del" aria-label="刪除">✕</button></div>`).join('') : '<p class="note">還沒有影片。</p>';
  el.querySelectorAll('.ci').forEach((row) => { const c = clips[+row.dataset.i], t = c.thumbs[0]; if (t) { const k = row.querySelector('canvas').getContext('2d'), s = Math.max(64 / t.c.width, 40 / t.c.height); k.drawImage(t.c, (64 - t.c.width * s) / 2, (40 - t.c.height * s) / 2, t.c.width * s, t.c.height * s); } });
}
$('#clipList').addEventListener('click', (e) => {
  const row = e.target.closest('.ci'); if (!row) return; const i = +row.dataset.i, a = e.target.dataset.a;
  if (a === 'up' && i > 0) [clips[i - 1], clips[i]] = [clips[i], clips[i - 1]];
  else if (a === 'down' && i < clips.length - 1) [clips[i + 1], clips[i]] = [clips[i], clips[i + 1]];
  else if (a === 'del') { if (!confirm('刪除這段影片？')) return; const c = clips[i]; clips.splice(i, 1); S.subs = S.subs.filter((x) => x.clip !== c.id); if (!clips.length) { clips.push(c); toast('至少要保留一段影片；要換影片請按「新專案」'); return; } }
  else { const t = toTL(clips[i].id, kept(clips[i])[0]?.[0] ?? clips[i].in); if (t != null) seek(t); renderClips(); return; }
  rebuild(); renderClips(); save(); seek(Math.min(pos, total));
});
// 在時間軸的 T 切成兩段；跨在切點上的字幕照逐字時間分成兩句，音效與素材跟著換到後面那一段
function splitAt(T, quiet) {
  const r = toSrc(T); if (!r) return false; const c = r.c, st = r.st, P = plan();
  if (clips.length >= P.maxClips) { if (P.pro) toast(`最多 ${P.maxClips} 段`); else needPro('免費會員最多 3 段影片。'); return false; }
  if (st - c.in < .3 || c.out - st < .3) { if (!quiet) toast('太靠近開頭或結尾，無法分割'); return false; }
  const n = { ...c, id: uid(), in: st, cuts: c.cuts.filter((x) => x.e > st).map((x) => ({ ...x, s: Math.max(x.s, st) })) }, add = []; clipReg.set(n.id, n);
  for (const x of S.subs) {
    if (x.clip !== c.id || x.e <= st) continue; if (x.s >= st - .05) { x.clip = n.id; continue; }
    if (x.e - st < .1) continue; const g = subView(x).all, a = g.filter((q) => (q.s + q.e) / 2 < st), b = g.filter((q) => (q.s + q.e) / 2 >= st); if (!b.length) continue; if (!a.length) { x.clip = n.id; continue; }
    add.push({ ...x, id: uid(), clip: n.id, s: st, text: HLT.join(b), w: x.w?.filter((q) => (q[1] + q[2]) / 2 >= st) }); Object.assign(x, { e: st, text: HLT.join(a), w: x.w?.filter((q) => (q[1] + q[2]) / 2 < st) });
  }
  S.subs.push(...add);
  S.sfx.forEach((x) => { if (x.clip === c.id && x.st >= st) x.clip = n.id; });
  S.br.forEach((x) => { if (x.clip === c.id && x.s >= st - .05) x.clip = n.id; }); S.br.push(...S.br.filter((x) => x.clip === c.id && x.k === 'img' && x.e > st + .1).map((x) => ({ ...x, id: uid(), clip: n.id, s: st })));
  c.cuts = c.cuts.filter((x) => x.s < st).map((x) => ({ ...x, e: Math.min(x.e, st) })); n.out = c.out; c.out = st; clips.splice(clips.indexOf(c) + 1, 0, n); S.subs.sort((a, b) => clips.findIndex((q) => q.id === a.clip) - clips.findIndex((q) => q.id === b.clip) || a.s - b.s); rebuild(); return true;
}
$('#splitBtn').addEventListener('click', () => { if (!splitAt(pos)) return; renderClips(); syncUI(); save(); toast('已分割成兩段'); });
// ---------- 速度：整支影片／目前這一段／時間軸上標記的區間 ----------
let spScope = 'all'; const spTxt = (v) => `${+(+v).toFixed(2)}x`, spOf = () => (spScope === 'clip' ? curClip()?.sp || 1 : spScope === 'all' ? S.speed : 1);
function setSpeed(v) {
  v = clamp(+v || 1, spScope === 'all' ? .5 : .25, spScope === 'all' ? 3 : 4); if (!segs.length && spScope !== 'all') return; const at = toSrc(pos), id = at?.c.id;
  if (spScope === 'all') S.speed = v;
  else if (spScope === 'clip') { const c = at?.c; if (!c) return; c.sp = v; }
  else {
    if (!rng || rng.b == null || Math.abs(rng.b - rng.a) < .3) { toast('先在時間軸用 [ 和 ] 標出要調的範圍（至少 0.3 秒）'); return; }
    const a = Math.min(rng.a, rng.b), b = Math.max(rng.a, rng.b); if (clips.length + 2 > plan().maxClips) { toast(`片段最多 ${plan().maxClips} 段，沒辦法再切出這一段`); return; }
    splitAt(b, 1); splitAt(a, 1); const m = [...new Set(segs.filter((sg) => { const x = sg.t0 + segLen(sg) / 2; return x > a && x < b; }).map((sg) => sg.c))]; if (!m.length) return; m.forEach((c) => (c.sp = v)); rng = null; drawRange(); spScope = 'clip'; rebuild(); seek(toTL(m[0].id, kept(m[0])[0]?.[0] ?? m[0].in) ?? 0); renderClips(); syncUI(); save(); toast(`這一段改成 ${spTxt(v)}`); return;
  }
  rebuild(); if (at) { const t = toTL(id, at.st); if (t != null && !inOutro) pos = t; } if (!inOutro) active.playbackRate = rateOf(segs[curSeg]); if (playing) musicSync(); updateTimeline(); renderClips(); syncSpeed(); if (tab === 'sub') renderSubList(); save();
}
function syncSpeed() {
  if (spScope === 'clip' && clips.length < 2) spScope = 'all'; const all = spScope === 'all', v = spOf();
  chips($('#spScope'), [['all', '整支影片'], ...(clips.length > 1 ? [['clip', '目前這一段']] : []), ['rng', '標記的區間']], spScope, (x) => { spScope = x; syncSpeed(); });
  chips($('#speeds'), (all ? [.5, .75, 1, 1.25, 1.5, 2, 3] : [.25, .5, .75, 1, 1.5, 2, 3, 4]).map((x) => [x, x === 1 ? '正常' : spTxt(x)]), spScope === 'rng' ? null : v, setSpeed);
  const R = $('#spR'); $('#spRow').hidden = spScope === 'rng'; R.min = all ? .5 : .25; R.max = all ? 3 : 4; R.value = v; $('#spRO').textContent = spTxt(v);
  $('#spNote').textContent = spScope === 'rng' ? '在時間軸移到開始的地方按 [，移到結束的地方按 ]，再選速度，只有這一段會變。' : `${spScope === 'clip' ? '播放位置所在的那一段。' : ''}聲音會跟著變快或變慢，音調不變；背景音樂不受影響。`;
  if ($('#auSpeed')) chips($('#auSpeed'), [.75, 1, 1.1, 1.25, 1.5, 2].concat([.75, 1, 1.1, 1.25, 1.5, 2].includes(S.speed) ? [] : [S.speed]).map((x) => [x, x === 1 ? '正常' : spTxt(x)]), S.speed, (x) => { spScope = 'all'; setSpeed(x); });
}
$('#spR').addEventListener('input', (e) => { $('#spRO').textContent = spTxt(e.target.value); }); $('#spR').addEventListener('change', (e) => setSpeed(e.target.value));
$('#auSpOne').addEventListener('click', () => { spScope = clips.length > 1 ? 'clip' : 'rng'; setTab('clips'); syncSpeed(); const P = $('#panel'); P.scrollTop += $('#spSec').getBoundingClientRect().top - P.getBoundingClientRect().top - 12; });
$('#setIn').addEventListener('click', () => { const r = toSrc(pos); if (!r) return; r.c.in = clamp(r.st, 0, r.c.out - .3); rebuild(); renderClips(); save(); seek(toTL(r.c.id, kept(r.c)[0]?.[0] ?? r.c.in) ?? 0); });
$('#setOut').addEventListener('click', () => { const r = toSrc(pos); if (!r) return; r.c.out = clamp(r.st, r.c.in + .3, r.c.dur); rebuild(); renderClips(); save(); });

// ---------- 專案：自動儲存（IndexedDB＋影片複本）、復原／重做、區間刪除、鍵盤 ----------
let pid = null, projName = '', applyingHist = false;
const clipReg = new Map(); // 所有出現過的片段（刪除後仍保留，供復原）
const hist = [], fut = []; let histT = 0;
const snap = () => JSON.stringify({ S, clips: clips.map((c) => ({ id: c.id, in: c.in, out: c.out, sp: c.sp, cuts: c.cuts })) });
function updUndo() { const u = $('#undoBtn'), r = $('#redoBtn'); if (u) u.disabled = hist.length < 2; if (r) r.disabled = !fut.length; }
function histPush(now) {
  if (applyingHist || !clips.length) return;
  clearTimeout(histT);
  const go = () => { const s = snap(); if (hist[hist.length - 1] !== s) { hist.push(s); if (hist.length > 100) hist.shift(); fut.length = 0; updUndo(); } };
  if (now) go(); else histT = setTimeout(go, 350);
}
function applySnap(str) {
  const o = JSON.parse(str); applyingHist = true;
  const keepMusic = S.music.id; S = normS(o.S, true);
  clips = o.clips.map((m) => { const c = clipReg.get(m.id); if (!c) return null; c.in = m.in; c.out = m.out; c.sp = m.sp; c.cuts = m.cuts || []; return c; }).filter(Boolean);
  if (S.outro.photo) loadOutroImg(); if (S.music.id !== keepMusic) { if (MUSIC[S.music.id]) musicBufFor(S.music.id).then((b) => { musicBuf = b; renderAudio(); }); else if (!S.music.id) musicBuf = null; }
  rebuild(); syncUI(); renderClips(); seek(Math.min(pos, Math.max(0, total - .01)));
  applyingHist = false; save(true); updUndo();
}
function undo() { flushHist(); if (hist.length < 2) { toast('沒有可以復原的動作'); return; } fut.push(hist.pop()); applySnap(hist[hist.length - 1]); toast('已復原'); }
function redo() { if (!fut.length) { toast('沒有可以重做的動作'); return; } const s = fut.pop(); hist.push(s); applySnap(s); toast('已重做'); }
function flushHist() { if (histT) { clearTimeout(histT); histT = 0; const s = snap(); if (clips.length && hist[hist.length - 1] !== s) { hist.push(s); fut.length = 0; } } }
// 專案自動儲存（設定＋影片複本）
let persistT = 0;
function persistSoon() {
  if (!pid || !self.HLP) return; clearTimeout(persistT);
  persistT = setTimeout(async () => {
    try {
      const th = document.createElement('canvas'), k = 160 / Math.max(cv.width, cv.height); th.width = Math.round(cv.width * k); th.height = Math.round(cv.height * k);
      try { th.getContext('2d').drawImage(cv, 0, 0, th.width, th.height); } catch (e) {}
      await HLP.put({ id: pid, name: projName || '未命名專案', updatedAt: Date.now(), duration: total / S.speed, clipCount: clips.length, thumb: th.toDataURL('image/jpeg', .7),
        backed: clips.every((c) => c.stored), state: { S, clips: clips.map((c) => ({ id: c.id, key: c.key, name: c.name, type: c.file?.type || '', size: c.file?.size || 0, dur: c.dur, vw: c.vw, vh: c.vh, in: c.in, out: c.out, sp: c.sp, cuts: c.cuts, store: c.store || '', stored: !!c.stored, vg: c.vg, face: c.face })) } });
      const st = $('#saveStat'); if (st) st.textContent = clips.every((c) => c.stored) ? '已自動儲存' : '已儲存設定';
    } catch (e) { console.warn('專案儲存失敗', e); toast('專案儲存失敗：' + (/quota/i.test(e.message) ? '裝置空間不足' : e.message), 4000); }
  }, 900);
}
async function backupClip(c) {
  if (!pid || !self.HLP || c.stored || !c.file) return;
  c.store = `${Date.now().toString(36)}_${c.name.replace(/[^\w.\-\u4e00-\u9fff]/g, '_').slice(0, 60)}`;
  const st = $('#saveStat'); if (st) st.textContent = '備份影片到這台裝置…';
  const r = await HLP.saveFile(pid, c.store, c.file, (p) => { if (st) st.textContent = `備份影片 ${Math.round(p * 100)}%`; });
  c.stored = r.ok;
  if (!r.ok && r.why === 'quota') toast('裝置空間不足：專案設定會保存，但影片沒有備份，重新開啟時要再選一次影片', 5000);
  if (st) st.textContent = r.ok ? '已自動儲存' : '已儲存設定（影片未備份）';
  persistSoon();
}
function newProjectId(files) { pid = 'p' + Date.now().toString(36) + uid().slice(0, 4); projName = (files[0]?.name || '新專案').replace(/\.[^.]+$/, '').slice(0, 30); }
async function renderRecent() {
  const el = $('#recent'); if (!el || !self.HLP) return;
  let list = []; try { list = await HLP.list(); } catch (e) { el.innerHTML = ''; return; }
  el.innerHTML = list.length ? `<span class="rc-h">最近的專案</span>${list.slice(0, 8).map((p) => `<div class="rc" data-id="${p.id}"><img src="${p.thumb || ''}" alt=""><span><b>${escH(p.name)}</b><small>${new Date(p.updatedAt).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}・${fmt(p.duration || 0)}${p.backed ? '' : '・需重新選影片'}</small></span><button class="btn sm" data-a="open">開啟</button><button class="btn sm ghost" data-a="del" aria-label="刪除專案">刪除</button></div>`).join('')}<small class="rc-n">專案只存在這台裝置的瀏覽器；清除瀏覽器網站資料會一併刪除。</small>` : '';
}
async function openProject(id) {
  const rec = await HLP.get(id); if (!rec) { toast('找不到這個專案'); return; }
  $('#empty').hidden = true; $('#hint').hidden = false; $('#hint').textContent = '開啟專案中…';
  const metas = rec.state.clips, files = []; let missing = [];
  for (const m of metas) { const f = m.stored ? await HLP.loadFile(id, m.store, m.type) : null; files.push(f); if (!f) missing.push(m); }
  if (missing.length) {
    $('#hint').textContent = `請重新選擇原始影片：${missing.map((m) => m.name).join('、')}`;
    const picked = await new Promise((res) => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'video/*'; inp.multiple = true; inp.onchange = () => res([...inp.files]); inp.oncancel = () => res([]); inp.click(); setTimeout(() => res(null), 120000); });
    if (picked) metas.forEach((m, i) => { if (!files[i]) files[i] = picked.find((f) => f.name === m.name && (!m.size || f.size === m.size)) || picked.find((f) => f.name === m.name) || null; });
    if (files.some((f) => !f)) { $('#hint').hidden = true; $('#empty').hidden = false; toast('有影片沒有找到，無法開啟這個專案', 4000); return; }
  }
  pid = id; projName = rec.name; clips = []; hist.length = 0; fut.length = 0;
  metas.forEach((m, i) => { const f = files[i]; const c = { id: m.id, file: f, url: URL.createObjectURL(f), key: m.key, name: m.name, dur: m.dur, vw: m.vw, vh: m.vh, in: m.in, out: m.out, sp: m.sp, cuts: m.cuts || [], thumbs: [], vd: null, store: m.store, stored: m.stored, vg: m.vg, face: m.face }; clips.push(c); clipReg.set(c.id, c); makeThumbs(c); });
  S = normS(rec.state.S, true); loadOutroImg(); if (MUSIC[S.music.id]) musicBufFor(S.music.id).then((b) => { musicBuf = b; renderAudio(); }).catch(() => {});
  loadInto(vids[0], clips[0]); loadInto(vids[1], clips[1] || clips[0]);
  $('#exportBtn').disabled = false; $('#hint').hidden = true;
  rebuild(); renderClips(); syncUI(); setCanvasSize(); seek(0); histPush(true);
  clips.forEach((c) => { if (!c.stored) backupClip(c); }); HLBr.clear(); if (S.br.length) HLBr.restore(id);
  toast(`已開啟「${projName}」`); $('#projName').value = projName; loadWaves(); updUndo();
}
// 區間刪除：在時間軸標記起點／終點後刪除（以原素材時間記錄，可復原）
let rng = null;
function drawRange() { const el = $('#rng'); if (!el) return; if (!rng || !total) { el.hidden = true; return; } const a = Math.min(rng.a, rng.b ?? rng.a), b = Math.max(rng.a, rng.b ?? rng.a); el.hidden = false; el.style.left = a / total * 100 + '%'; el.style.width = Math.max(.3, (b - a) / total * 100) + '%'; const lab = $('#rngLab'); if (lab) lab.textContent = rng.b == null ? `起點 ${fmt(a / S.speed)}` : `${fmt(a / S.speed)}–${fmt(b / S.speed)}（${((b - a) / S.speed).toFixed(1)} 秒）`; }
function markIn() { if (!segs.length) return; rng = { a: pos, b: rng && rng.b != null && rng.b > pos ? rng.b : null }; drawRange(); toast('已標記起點，移到結束位置按「標記終點」'); }
function markOut() { if (!segs.length) return; if (!rng) rng = { a: 0, b: pos }; else rng.b = pos; drawRange(); }
function deleteRange() {
  if (!rng || rng.b == null) { toast('先標記起點和終點'); return; }
  const a = Math.min(rng.a, rng.b), b = Math.max(rng.a, rng.b); if (b - a < .05) { toast('區間太短'); return; }
  let removed = 0;
  for (const sg of segs) {
    const x = Math.max(a, sg.t0), y = Math.min(b, sg.t0 + segLen(sg)); if (y <= x) continue;
    sg.c.cuts.push({ s: +(sg.s + (x - sg.t0) * sg.r).toFixed(3), e: +(sg.s + (y - sg.t0) * sg.r).toFixed(3), man: 1 }); removed += y - x;
  }
  rng = null; drawRange(); rebuild(); renderClips(); save(); seek(Math.min(a, Math.max(0, total - .01)));
  toast(`已刪除 ${(removed / S.speed).toFixed(1)} 秒（可按復原）`);
}
// 鍵盤操作
document.addEventListener('keydown', (e) => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 's') { e.preventDefault(); persistSoon(); toast(pid ? '已儲存' : '加入影片後會自動儲存'); return; }
  if (mod || e.altKey || !segs.length) return;
  const step = e.shiftKey ? 1 : 1 / 30;
  if (k === ' ') { e.preventDefault(); togglePlay(); }
  else if (k === 'arrowleft') { e.preventDefault(); if (playing) togglePlay(); seek(Math.max(0, pos - step * S.speed)); }
  else if (k === 'arrowright') { e.preventDefault(); if (playing) togglePlay(); seek(Math.min(total - .01, pos + step * S.speed)); }
  else if (k === 'i') markIn();
  else if (k === 'o') markOut();
  else if (k === 'delete' || k === 'backspace') { if (rng && rng.b != null) { e.preventDefault(); deleteRange(); } }
  else if (k === 's') $('#splitBtn')?.click();
  else if (k === 'escape') { rng = null; drawRange(); }
});

// ---------- 時間軸 ----------
const tl = $('#tl'); let tlDrag = false;
const tlT = (e) => { const r = tl.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * total; };
tl.addEventListener('pointerdown', (e) => { if (!segs.length || exporting) return; e.preventDefault(); tl.setPointerCapture(e.pointerId); tlDrag = e.shiftKey ? 'rng' : true; if (playing) togglePlay(); pos = tlT(e); if (tlDrag === 'rng') { rng = { a: pos, b: pos }; drawRange(); } updateTimeline(); seek(pos); });
tl.addEventListener('pointermove', (e) => { if (!tlDrag) return; pos = tlT(e); if (tlDrag === 'rng' && rng) { rng.b = pos; drawRange(); } updateTimeline(); seek(pos); });
const tlEnd = () => { tlDrag = false; }; tl.addEventListener('pointerup', tlEnd); tl.addEventListener('pointercancel', tlEnd);
function updateTimeline() {
  drawRange(); if (playing) keepPlayheadVisible();
  $('#ph').style.left = (total ? pos / total * 100 : 0) + '%';
  $('#time').innerHTML = `<b>${fmt(pos / S.speed)}</b> / ${fmt(total / S.speed)}${S.speed !== 1 ? ` <small>(${S.speed}x)</small>` : ''}`;
}
function updateMarks() {
  renderTracks(); drawWave();
  $('#bounds').innerHTML = total ? bounds.map((t) => `<i style="left:${t / total * 100}%"></i>`).join('') : '';
  $('#marks').innerHTML = total ? S.subs.filter((x) => !x.del).map((x) => { const r = subTL(x); return r ? `<i style="left:${r[0] / total * 100}%;width:${Math.max(.4, (r[1] - r[0]) / total * 100)}%"></i>` : ''; }).join('') + S.sfx.map((x) => { const T = x.outro ? (S.outro.on ? vtotal + x.t : null) : toTL(x.clip, x.st); return T == null ? '' : `<b style="left:${T / total * 100}%"></b>`; }).join('') : '';
}

// ---------- 主迴圈 ----------
let lastCur = null, lastClip = null;
let drawAt = 0, drawMs = 0;
function loop() {
  requestAnimationFrame(loop);
  if (!segs.length) return;
  if (playing && !switching) {
    if (inOutro) {
      pos = Math.min(total, outroPos0 + (performance.now() - outroClock) / 1000 * S.speed);
      if (pos >= total - .001) { sfxTick(); if (exporting) stopExport(false); else { stopPlay(); seek(0); } }
    } else {
      const sg = segs[curSeg];
      if (sg) { const st = active.currentTime; pos = sg.t0 + clamp(st - sg.s, 0, sg.e - sg.s) / sg.r; if (st >= sg.e - .04 || active.ended) advance(); }
    }
    if (playing) { sfxTick(); if (stopAt != null && pos >= stopAt) stopPlay(); }
  }
  if (exporting) exportTick();
  if (S.br.length) window.HLBr?.sync(pos, playing && !switching && !inOutro);
  // 播放預覽每秒最多畫 30 格（來源多半就是 30 格）；畫一格就要很久的裝置，背景匯出時改成每秒 15 格，把時間讓給匯出
  const now = performance.now(), gap = drawMs > 7 && jobBusy() ? 62 : 29;
  if (dirty || (playing && (exporting || now - drawAt > gap))) {
    dirty = false; drawAt = now; render(); drawMs += (performance.now() - now - drawMs) * .15; updateTimeline();
    const c = curClip(); if (c !== lastClip) { lastClip = c; if (tab === 'clips') renderClips(); }
    if (tab === 'sub' || tab === 'cut') {
      const st = srcTime(), k = c && S.subs.findIndex((x) => x.clip === c.id && st >= x.s && st < x.e);
      if (k !== lastCur) { lastCur = k; document.querySelectorAll('[data-sid]').forEach((el) => el.classList.toggle(tab === 'cut' ? 'now' : 'cur', k >= 0 && el.dataset.sid === S.subs[k]?.id)); }
    }
  }
}
requestAnimationFrame(loop);
if (self.ResizeObserver) new ResizeObserver(() => fitCanvasCss()).observe($('#stage')); // 時間軸多一列時預覽跟著縮
window.addEventListener('resize', () => { if (exporting) fitCanvasCss(); else setCanvasSize(); drawStrip(); updateTimeline(); });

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
  if (t === 'br') window.HLBr?.ui();
  if (t === 'wm') renderWmList();
  if (t === 'clips') renderClips();
  if (t === 'trans') renderTrans();
  if (t === 'audio') renderAudio();
  if (t === 'outro') renderOutro();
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
  const st = { ...tp.set }; if (!FILTERS[st.filter]) st.filter = 'none'; if (!SUBSTYLES[st.sub]) st.sub = 'classic'; if (!TITLESTYLES[st.title]) st.title = 'box'; if (!TRANS[st.trans]) st.trans = 'none';
  tplUndo = { id: tp.id, prev: hist.length ? hist[hist.length - 1] : null };
  S.tpl = tp.id; S.filter = st.filter; S.fx = { ...st.fx }; S.sub.style = st.sub; S.title.style = st.title; S.accent = st.accent;
  S.title.dur = st.titleDur || 0; S.title.sticker = st.sticker || ''; S.label = st.label || ''; S.trans = st.trans || 'none';
  const duck0 = ducking(); if (tp.id === 'none') S.pk.on = 0; else { Object.assign(S.pk, tp.pk, { on: 1 }); if (!S.outro.on) S.outro.tpl = tp.outro; } duckVol(duck0);
  if (!S.title.text.trim() && tp.id !== 'none' && window.HLAuto) S.title.text = HLAuto.titles()[0] || '';
  S.adj = DEF().adj; ensureFont(S.title.text + S.label);
  if (silent) return; syncUI(); save(); toast(`已套用「${tp.n}」`); facesSoon();
  // 配樂是自動選的，就跟著模板換成合適的情緒；自己選的音樂不動
  if (S.music.id && S.music.auto && tp.id !== 'none' && MUSIC[S.music.id]?.cat !== tp.mood) { const k = moodMusic(tp.mood), st0 = S; musicBufFor(k).then((b) => { if (S === st0 && S.tpl === tp.id && S.music.auto) { setMusic(k, b, MUSIC[k].n, 1); window.HLAuto?.refresh(); } }).catch(() => {}); }
}
// 同一種情緒有好幾首，依影片固定挑一首（同一支影片每次都一樣）
function moodMusic(mood) { const ks = Object.keys(MUSIC).filter((k) => MUSIC[k].cat === mood), l = ks.length ? ks : Object.keys(MUSIC); let h = 0; for (const c of clips[0]?.key || '') h = (h * 31 + c.charCodeAt(0)) >>> 0; return l[h % l.length]; }
// 人聲優先：開著的時候音樂音量是「沒人說話時」的音量，說話時再降 12 dB，所以開關時要換算，聽起來才不會忽大忽小
const ducking = () => !!(S.pk.on && S.pk.duck);
function duckVol(was) { if (was === ducking() || !S.music.id) return; S.music.vol = +(ducking() ? clamp(S.music.vol * 3, .3, .8) : clamp(S.music.vol / 3, .05, .3)).toFixed(2); }
let faceT = 0; function facesSoon() { clearTimeout(faceT); faceT = setTimeout(async () => { if (!pkZoom()) return; await idle(); for (const c of [...clips]) if (!c.face) { await findFaces(c); if (c.face?.length) { edRev++; dirty = true; } } }, 1500); }
/* 自動包裝的操作：強度、開關、各項樣式（「成片」和「模板」分頁共用） */
const PKT = { key: '重點字放大', zoom: '自動推近', sfx: '自動音效', duck: '說話時音樂變小', hook: '開場大標題', safe: '避開平台按鈕' };
function syncPack() {
  const P = S.pk, go = (f) => { const d = ducking(); f(); duckVol(d); syncPack(); renderAudio(); applyMute(); if (musicSrc) musicStart(); save(); window.HLAuto?.refresh(); facesSoon(); };
  document.querySelectorAll('[data-pkbox]').forEach((b) => {
    const q = (c, f) => { const e = b.querySelector(c); if (e) f(e); };
    q('.pklv', (e) => chips(e, [...Object.entries(LEVELS), ['off', '關閉']], P.on ? P.lv : 'off', (v) => go(() => { if (v === 'off') P.on = 0; else { P.on = 1; P.lv = v; } })));
    q('.pktog', (e) => { e.innerHTML = Object.entries(PKT).map(([k, n]) => `<button class="chip${P.on && P[k] ? ' on' : ''}" data-v="${k}" aria-pressed="${!!(P.on && P[k])}">${P.on && P[k] ? '✓ ' : ''}${n}</button>`).join(''); e.onclick = (x) => { const c = x.target.closest('.chip'); if (c) go(() => { if (!P.on) { for (const k in PKT) P[k] = false; P.on = 1; } P[c.dataset.v] = !P[c.dataset.v]; }); }; });
    for (const [c, k, o] of [['.pkanim', 'anim', ANIMS], ['.pkks', 'ks', KEYSTYLES], ['.pkrh', 'rh', RHYTHMS], ['.pkss', 'ss', Object.fromEntries(Object.entries(SFXSETS).map(([i, x]) => [i, x.n]))]]) q(c, (e) => chips(e, Object.entries(o), P[k], (v) => go(() => { P[k] = v; P.on = 1; })));
  });
}
/* 安全區：顯示 IG Reels、TikTok、YouTube Shorts 的介面大概會蓋住哪裡。只畫在預覽上面，不會匯出 */
let safeV = ''; const SAFES = ['', 'ig', 'tt', 'yt'];
function drawSafe() {
  const b = $('#safeBox'), A = HLK.SAFE[safeV], ok = segs.length > 0 && cv.height / cv.width > 1.6, t = $('#safeBtn'); t.hidden = !ok; t.textContent = A ? A.n : '安全區'; t.classList.toggle('on', !!A); t.setAttribute('aria-pressed', !!A); b.hidden = !ok || !A; if (b.hidden) return;
  b.style.cssText = `left:${cv.offsetLeft}px;top:${cv.offsetTop}px;width:${cv.offsetWidth}px;height:${cv.offsetHeight}px`; const p = (x) => (x * 100).toFixed(1) + '%';
  b.innerHTML = `<i style="left:0;right:0;top:0;height:${p(A.top)}"></i><i style="left:0;right:0;bottom:0;height:${p(A.bottom)}"><b>${A.n} 的文字和按鈕大概會蓋住這裡</b></i><i style="right:0;top:${p(A.from)};bottom:${p(A.bottom)};width:${p(A.col)}"></i>`;
}
let tplCat = '全部', tplQ = '', tplUndo = null;
const TPL_CATS = ['全部', '收藏', '房產', '知識', '企業', '生活', '動感', '電影'];
const favs = new Set(JSON.parse(localStorage.getItem('hl:fav') || '[]'));
function renderTpls() {
  const pro = plan().pro;
  if ($('#tplCats')) chips($('#tplCats'), TPL_CATS.map((c) => [c, c === '全部' ? `全部 ${TEMPLATES.length}` : c === '收藏' ? `★ 收藏 ${favs.size}` : c]), tplCat, (v) => { tplCat = v; renderTpls(); });
  const q = tplQ.trim().toLowerCase();
  const list = TEMPLATES.filter((t) => (tplCat === '全部' || (tplCat === '收藏' ? favs.has(t.id) : t.cat === tplCat)) && (!q || (t.n + t.d + t.cat).toLowerCase().includes(q)));
  if ($('#tplUndo')) { $('#tplUndo').hidden = !tplUndo; if (tplUndo) $('#tplUndoName').textContent = TEMPLATES.find((t) => t.id === tplUndo.id)?.n || ''; }
  $('#tpls').innerHTML = (list.length ? '' : `<p class="note">${tplCat === '收藏' ? '還沒有收藏的模板，點模板右上角的 ☆ 收藏。' : '找不到符合的模板。'}</p>`) + list.map((t) => `<button class="tpl${S.tpl === t.id ? ' on' : ''}" data-id="${t.id}" aria-label="套用模板：${escH(t.n)}">${t.pro && !pro ? lockTag : ''}<span class="fav${favs.has(t.id) ? ' on' : ''}" data-fav="${t.id}" role="button" aria-label="${favs.has(t.id) ? '取消收藏' : '收藏'}">${favs.has(t.id) ? '★' : '☆'}</span><div class="th" style="background:${t.bg}">${t.e}<em>${escH((t.sample || '').replace(/\*/g, ''))}</em></div><b>${t.n}</b><span>${t.d}</span></button>`).join('');
}
$('#tpls').addEventListener('click', (e) => {
  const f = e.target.closest('[data-fav]'); if (f) { e.stopPropagation(); const id = f.dataset.fav; favs.has(id) ? favs.delete(id) : favs.add(id); localStorage.setItem('hl:fav', JSON.stringify([...favs])); renderTpls(); return; }
  const b = e.target.closest('.tpl'); if (b) applyTemplate(b.dataset.id);
});
$('#tplSearch')?.addEventListener('input', (e) => { tplQ = e.target.value; renderTpls(); });
$('#tplUndoBtn')?.addEventListener('click', () => { if (!tplUndo) return; if (tplUndo.prev) { flushHist(); while (hist.length > 1 && hist[hist.length - 1] !== tplUndo.prev) fut.push(hist.pop()); applySnap(hist[hist.length - 1]); } tplUndo = null; renderTpls(); toast('已復原模板套用'); });

// ---------- 字幕 ----------
function subsSorted() { return S.subs.map((x) => { const r = subTL(x); return { x, t: r?.[0] ?? null, e: r?.[1] ?? null }; }).sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || a.x.s - b.x.s); }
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
  if (b.dataset.a === 'go') { const t = subTL(x)?.[0]; if (t != null) { if (playing) togglePlay(); seek(t + .01); } }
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
  return { id: uid(), clip: r.c.id, s: +r.st.toFixed(2), e: +Math.min(r.sg.e, r.st + (T1 - T0) * r.sg.r).toFixed(2), text, del: false, ...extra };
}
function splitScript(txt) {
  const out = [];
  for (const raw of txt.split(/\n+/)) {
    const parts = raw.replace(/([。！？!?；;…])/g, '$1\n').split(/\n|[，,、]\s*/).map((x) => x.replace(/[。；;]$/, '').trim()).filter(Boolean);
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
function subFile(kind) {
  const list = subsSorted().filter((o) => !o.x.del && o.t != null && subText(o.x).trim()); if (!list.length) { toast('目前沒有字幕'); return; }
  const vtt = kind === 'vtt';
  const ts = (t) => { const v = Math.max(0, Math.round(t / S.speed * 1000)), p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(v / 3600000))}:${p(Math.floor(v / 60000) % 60)}:${p(Math.floor(v / 1000) % 60)}${vtt ? '.' : ','}${p(v % 1000, 3)}`; };
  const body = (vtt ? 'WEBVTT\n\n' : '') + list.map(({ x, t, e }, i) => `${i + 1}\n${ts(t)} --> ${ts(e)}\n${subText(x).replace(/\*/g, '')}\n`).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: vtt ? 'text/vtt' : 'text/plain' })); a.download = 'subtitles.' + kind; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$('#srtOut').addEventListener('click', () => subFile('srt'));
$('#vttOut').addEventListener('click', () => subFile('vtt'));

// ---------- 自動辨識字幕 ----------
// 預設雲端快速辨識：只把聲音（16 kHz 單聲道、壓縮後）切段送出，影片不上傳；也可以選「本機隱私模式」，全部在這台裝置執行
const audioCache = new Map(), aacCache = new Map();
const OACx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const scripts = new Map();
const loadScript = (src) => { if (!scripts.has(src)) scripts.set(src, new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = src; sc.onload = () => res(); sc.onerror = () => { scripts.delete(src); sc.remove(); rej(new Error('載入失敗：' + src)); }; document.head.appendChild(sc); })); return scripts.get(src); };
// 讀影片索引、抽聲音、逐格解碼用的程式（第一次用到才載入）
const loadMedia = () => loadScript('vendor/mp4box.min.js').then(() => Promise.all([loadScript('vdec.js?v=7'), loadScript('aac.js?v=6')]));
const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
const decCtx = new Map();
function decodeAB(buf, rate = 48000) { let oc = decCtx.get(rate); if (!oc) decCtx.set(rate, oc = new OACx(1, 1, rate)); return new Promise((res, rej) => { const p = oc.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); }
async function to16k(ab) {
  const sr = 16000, len = Math.max(1, Math.ceil(ab.duration * sr));
  try { const oc = new OACx(1, len, sr), src = oc.createBufferSource(); src.buffer = ab; src.connect(oc.destination); src.start(); return (await oc.startRendering()).getChannelData(0); }
  catch (e) { const d0 = ab.getChannelData(0), d1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null, ratio = ab.sampleRate / sr, n = ab.length, out = new Float32Array(len); for (let i = 0; i < len; i++) { const j = Math.min(n - 1, Math.floor(i * ratio)); out[i] = d1 ? (d0[j] + d1[j]) / 2 : d0[j]; } return out; }
}
const mono = (b) => { const x = b.getChannelData(0); if (b.numberOfChannels < 2) return x; const y = b.getChannelData(1), o = new Float32Array(x.length); for (let i = 0; i < o.length; i++) o[i] = (x[i] + y[i]) / 2; return o; };
const OK16 = (() => { try { new OACx(1, 1, 16000); return true; } catch (e) { return false; } })();
const pcm16 = async (get) => (OK16 ? mono(await decodeAB(await get(), 16000)) : to16k(await decodeAB(await get(), 44100)));
// MP4／MOV 的聲音軌切成 20 秒一塊（AAC 原始資料，還沒解碼）；null＝沒有可以直接抽的聲音軌
function aacChunks(c, onProgress) {
  if (!aacCache.has(c.url)) { const p = loadMedia().then(() => HLAAC.extractAdts(c.file, { chunkSec: 20, onProgress })); aacCache.set(c.url, p); p.catch(() => aacCache.delete(c.url)); if (aacCache.size > 24) aacCache.delete(aacCache.keys().next().value); }
  return aacCache.get(c.url);
}
async function noAudioTrack(c) { try { await loadMedia(); const p = await HLVD.parse(c.file); return !!p && !(p.info.audioTracks || []).length; } catch (e) { return false; } }
// 取得 16 kHz 單聲道聲音。MP4／MOV 只讀聲音所在的位置，分塊同時解碼（不會把整支影片讀進記憶體）；其他格式才整檔解碼
function decode16k(c, onProgress = () => {}) {
  if (audioCache.has(c.url)) return Promise.resolve(audioCache.get(c.url));
  const p = decode16k0(c, onProgress); audioCache.set(c.url, p);
  return p.then((a) => { audioCache.set(c.url, a); return a; }, (e) => { audioCache.delete(c.url); throw e; });
}
/* 找出影片裡臉的位置（推近時以臉為中心、不切到頭）：每隔一段時間看一張關鍵格，只在這台裝置上算 */
async function findFaces(c, signal) {
  if (c.face) return c.face; const out = []; let n = 0;
  try {
    await Promise.all([loadMedia(), loadScript('face.js?v=1')]); await HLF.ready(); const v = c.vd || (c.vd = await HLVD.open(c.file)); if (!v) return (c.face = []);
    const L = c.out - c.in, k = clamp(Math.round(L / 12) + 2, 3, 12);
    for await (const { t, frame } of HLVD.stills(v, Array.from({ length: k }, (_, i) => c.in + L * (i + .5) / k))) { let f = null; try { f = await HLF.find(frame, frame.displayWidth, frame.displayHeight, v.rot); } finally { frame.close(); } n++; if (f) out.push({ t: +t.toFixed(2), ...f }); if (signal?.aborted) return null; await tick(); }
  } catch (e) { console.warn('找臉', e.message || e); return (c.face = []); }
  return (c.face = out.length * 3 >= n ? out : []); // 大部分畫面都沒有臉，就不要跟著零星的誤判移動
}
// 這個瀏覽器解碼 AAC 時會自己丟掉開頭多少（Safari 約 44 毫秒，其他瀏覽器 0）：不補回來，字幕、剪接點、成片聲音全部會偏早
const adtsLead = (rate) => HLAAC.lead(rate, (b) => decodeAB(b, rate));
async function decode16k0(c, onProgress) {
  let out = null;
  if (await noAudioTrack(c)) throw Object.assign(new Error('這支影片沒有聲音'), { silent: true });
  try {
    const chunks = await aacChunks(c, (p) => onProgress(p * .4));
    if (chunks && chunks.length) {
      out = new Float32Array(Math.ceil((c.dur + 1) * 16000)); let next = 0, n = 0; const lead = await adtsLead(OK16 ? 16000 : 44100);
      const run = async () => { while (next < chunks.length) {
        const ch = chunks[next++], pcm = await pcm16(() => ch.blob.arrayBuffer()); let at = Math.round(ch.t0 * 16000), from = Math.round((ch.pre - lead) * 16000); if (from < 0) { at -= from; from = 0; } if (at < 0) { from -= at; at = 0; }
        if (at < out.length && from < pcm.length) out.set(pcm.subarray(from, from + out.length - at), at); onProgress(.4 + .6 * ++n / chunks.length);
      } };
      await Promise.all(Array.from({ length: Math.min(4, chunks.length) }, run));
    }
  } catch (e) { console.warn('抽取聲音軌失敗，改用整檔解碼', e); out = null; }
  if (!out) {
    if (c.file.size > 600 * 1048576) throw new Error('影片太大，無法讀取聲音（建議先分割或壓縮）');
    onProgress(.1); out = await pcm16(() => c.file.arrayBuffer()); onProgress(1);
  }
  return out;
}
let asrW = null, asrBusy = false, asrCtl = null, cc2t = null;
function loadOpenCC() {
  return cc2t ||= loadScript('vendor/opencc-cn2t.min.js').then(() => window.OpenCC.Converter({ from: 'cn', to: 'twp' })).catch(() => { cc2t = null; return (x) => x; });
}
// 音量正規化：小聲的錄音放大到接近滿格（最多放大 30 倍）
function normalizeAudio(a) { let m = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } const g = m > 0 ? Math.min(30, .9 / m) : 1; if (Math.abs(g - 1) < .05) return a; const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * g; return o; }
// ---- 詞庫：這支影片的常用詞＋房產／財經詞庫（可編輯，存在這台裝置） ----
const asrWordList = () => HLT.parseWords(S.asrWords).slice(0, 40);
const lexGet = () => { try { return JSON.parse(lsGet('hl:lex') || '{}') || {}; } catch (e) { return {}; } };
const lexWords = (k) => { const t = lexGet()[k]; return t == null ? HLT.LEX[k] : HLT.parseWords(t); };
// 辨識提示最多 40 個詞：常用詞 → 自己加進詞庫的詞 → 內建詞庫前面幾個
function promptWords() {
  const H = lexWords('house'), F = lexWords('finance'), own = [...H, ...F].filter((w) => !HLT.LEX.house.includes(w) && !HLT.LEX.finance.includes(w));
  return [...new Set([...asrWordList(), ...own, ...F.slice(0, 12), ...H.slice(0, 14)])].slice(0, 40);
}
let fixC = null;
async function textFixer() { // 同音錯字換回詞庫的寫法、數字後面的「平」改成「坪」
  const u = asrWordList(), l = [...lexWords('house'), ...lexWords('finance')], key = JSON.stringify([u, l]); if (fixC?.key === key) return fixC.f;
  try { await loadScript('vendor/pinyin-pro.min.js'); } catch (e) { return HLT.fixPing; }
  const g = HLT.fixer(window.pinyinPro, u, l); fixC = { key, f: (t) => HLT.fixPing(g(t)) }; return fixC.f;
}
const asrMode = () => (lsGet('hl:asr') === 'local' ? 'local' : 'cloud');
function setAsrMode(m) { lsSet('hl:asr', m === 'local' ? 'local' : 'cloud'); document.querySelectorAll('[data-asrmode]').forEach((b) => { const on = b.dataset.asrmode === asrMode(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); syncAsrUI(); }
// ---- 本機辨識（背景執行緒） ----
const asrWait = new Map(); let asrHello = null, asrHook = () => {};
const STAGE_MSG = {
  import: '語音辨識程式下載失敗（需要能連到 cdn.jsdelivr.net）。請換個網路（例如 Wi-Fi）再試。',
  model: '語音模型下載或載入失敗（需要能連到 huggingface.co）。可能是網路中斷，或手機記憶體不足：請關掉其他 App、改用「輕量」模式再試。',
  run: '辨識時出錯，通常是手機記憶體不足：請關掉其他分頁與 App、改用「輕量」模式，或把影片分割成較短的片段。',
  killed: '手機把語音辨識程式關掉了（記憶體不足）。請關掉其他分頁與 App、改用「輕量」模式，或把影片分割成較短的片段。',
  timeout: '辨識太久沒有回應（手機效能或記憶體不足）。請改用「輕量」模式，或把影片分割成較短的片段。',
};
function asrFail(stage, detail) { const e = new Error(STAGE_MSG[stage] || '辨識失敗'); e.stage = stage; e.detail = detail || ''; return e; }
function asrReset(err) { if (asrW) { try { asrW.terminate(); } catch (e) {} } asrW = null; asrHello = null; asrWait.forEach((w) => { clearTimeout(w.to); w.rej(err); }); asrWait.clear(); }
// 用顯示卡辨識：電腦預設開；手機要支援 WebGPU 而且記憶體夠。上次失敗或整頁被系統關掉過，就不再用
const wantGpu = () => !!navigator.gpu && !/bad|try/.test(lsGet('hl:gpu') || '') && (!IS_MOBILE || (navigator.deviceMemory ?? 6) >= 4);
addEventListener('pagehide', () => { if (lsGet('hl:gpu') === 'try') lsSet('hl:gpu', null); });
function asrWorker() {
  if (asrW) return asrHello;
  asrW = new Worker('asr-worker.js?v=3', { type: 'module' });
  asrHello = new Promise((res, rej) => {
    const to = setTimeout(() => { rej(asrFail('import', '逾時')); asrReset(asrFail('import', '逾時')); }, 60000);
    asrW.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'hello') { clearTimeout(to); res(); }
      else if (m.type === 'fatal') { clearTimeout(to); const err = asrFail(m.stage, m.message); rej(err); asrReset(err); }
      else if (m.type === 'load') { asrHook({ k: 'model', p: m.total ? m.loaded / m.total : 0 }); asrPing(); }
      else if (m.type === 'gpu') { lsSet('hl:gpu', m.on ? 'try' : 'bad'); asrPing(); }
      else if (m.type === 'ready') { asrHook({ k: 'ready', device: m.device }); asrPing(); }
      else if (asrWait.has(m.id)) { const w = asrWait.get(m.id); asrWait.delete(m.id); clearTimeout(w.to); if (m.type === 'done') { if (m.device === 'webgpu') lsSet('hl:gpu', 'ok'); w.res(m.segs || []); } else w.rej(asrFail(m.stage || 'run', m.message)); }
    };
    asrW.onerror = (e) => { clearTimeout(to); e.preventDefault?.(); const err = asrFail(asrHello && asrW ? 'killed' : 'import', e.message); rej(err); asrReset(err); };
  });
  asrHello.catch(() => {});
  return asrHello;
}
// 下載模型時有進度就重設逾時計時
let asrPing = () => {};
async function asrRun(audio, model, prompt, speech) {
  await asrWorker();
  return new Promise((res, rej) => {
    const id = uid(), lim = 90000 + audio.length / 16000 * 5000, w = { res, rej, to: 0 };
    const arm = () => { clearTimeout(w.to); w.to = setTimeout(() => { asrWait.delete(id); const err = asrFail('timeout'); rej(err); asrReset(err); }, lim); };
    asrPing = arm; arm(); asrWait.set(id, w);
    asrW.postMessage({ id, audio, model: MODELS[model].id, lite: IS_MOBILE || model === 'tiny', gpu: wantGpu(), prompt: prompt || '', words: asrWordList(), speech }, [audio.buffer]);
  });
}
// 給辨識流程用的本機版本：一次一段（接近 30 秒），標準模型撐不住時自動改用輕量模型
function localAsr(notes) {
  const w = asrWordList(), prompt = w.length ? `以下是繁體中文的影片字幕，內容有標點符號。關鍵字：${w.join('、')}。` : ''; let model = S.model;
  return async (f) => {
    const q = HLA.quietLevel(HLA.energy(f)), sp = HLA.energy(f).reduce((n, x) => n + (x >= q.thr ? .02 : 0), 0), go = () => asrRun(normalizeAudio(f).slice(), model, prompt, sp); let r;
    try { r = await go(); }
    catch (e) { if (e.kind || model === 'tiny' || !['killed', 'timeout', 'run', 'model'].includes(e.stage)) throw e; model = 'tiny'; notes.push('記憶體不足，已自動改用「輕量」模型'); r = await go(); }
    return r.map((x) => [x.t, x.s, x.e]);
  };
}
let subRenderT = 0;
const liveRender = () => { clearTimeout(subRenderT); subRenderT = setTimeout(() => { rebuild(); if (tab === 'sub') renderSubList(); }, 250); };
const r2 = (x) => Math.round(x * 100) / 100;
const mkSub = (l, c, x = {}) => ({ id: uid(), clip: c.id, s: r2(l.s), e: Math.min(r2(l.e), c.out), text: l.text, p: l.p || '', w: HLT.pack(l.cs), del: false, auto: true, ...x });
const quotaMsg = (q, at) => `${q === 'ip' ? '這個網路今天的雲端辨識額度用完了' : q === 'job' ? '超過單支影片 20 分鐘的雲端辨識上限' : '今天全站的雲端辨識額度用完了'}，其餘段落改用本機辨識${at && q !== 'job' ? `（額度 ${new Date(at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })} 恢復）` : ''}`;
/* 辨識時間軸上每一段影片。onStat({k:'audio'|'model'|'ready'|'asr', p, how, quota})；字幕好一段就先顯示一段
   signal：整個停止；skip：只略過本機辨識，保留已經辨識好的字幕 */
async function transcribe({ mode = asrMode(), signal, skip, onStat = () => {} } = {}) {
  const P = plan(), words = promptWords(), pre = Promise.all([loadOpenCC(), textFixer()]), jobs = []; let all = 0, base = 0;
  const out = { chars: new Map(), mode, cloudSec: 0, localSec: 0, quota: '', resetAt: 0, off: '', failed: [], fell: [], notes: [], added: 0, limited: false, silent: 0, sec: 0 };
  const lab = (i) => (clips.length > 1 ? `第 ${i + 1} 段影片` : '這支影片');
  for (const [i, c] of clips.entries()) {
    let a; try { a = await decode16k(c, (p) => onStat({ k: 'audio', p: (i + p) / clips.length })); }
    catch (e) { console.warn(e); out.silent++; out.notes.push(`${lab(i)}${e.silent ? '沒有聲音' : `讀不到聲音（${e.message || '格式不支援'}）`}，沒有字幕`); continue; }
    if (signal?.aborted) throw Object.assign(new Error('已停止'), { kind: 'cancel' });
    const s0 = c.in; let s1 = Math.min(c.out, a.length / 16000); if (s1 - s0 > P.asrLimit) { s1 = s0 + P.asrLimit; out.limited = true; }
    const spans = HLA.cutSpans(a, { from: s0, to: s1 }); if (!spans.length) { out.silent++; out.notes.push(`${lab(i)}沒有偵測到說話聲`); continue; }
    const sec = spans.reduce((n, [x, y]) => n + y - x, 0); jobs.push({ c, a, s0, s1, spans, sec }); all += sec;
  }
  out.sec = all; const [conv, fix] = await pre;
  for (const j of jobs) S.subs = S.subs.filter((x) => !(x.clip === j.c.id && x.auto && x.s >= j.s0 - .1 && x.s < j.s1));
  if (jobs.length) { rebuild(); if (tab === 'sub') renderSubList(); }
  const loc = localAsr(out.notes), stop = () => asrReset(Object.assign(new Error('已停止'), { kind: 'cancel' }));
  signal?.addEventListener('abort', stop); const skipped = () => Object.assign(new Error('已略過本機辨識'), { kind: 'skip' }), onSkip = () => asrReset(skipped()); skip?.addEventListener('abort', onSkip);
  asrHook = onStat;
  try {
    for (const j of jobs) {
      const r = await HLE.run(j.a, { spans: j.spans, words, conv, fix, signal, cloud: mode === 'cloud' && !out.quota && !out.off,
        local: async (f, at) => { if (skip?.aborted) throw skipped(); return loc(f, at); },
        onSpan: (k, part) => { const ls = HLT.pad(HLT.lines(part.cs)); for (const l of ls) S.subs.push(mkSub(l, j.c, { live: 1 })); ensureFont(ls.map((l) => l.text).join('')); onStat({ k: 'sub', lines: ls, clip: j.c.id, s: part.s }); liveRender(); },
        onState: (x) => onStat({ k: 'asr', p: (base + x.done) / all, how: x.how, quota: x.quota, kind: x.kind }) });
      base += j.sec; out.cloudSec += r.cloudSec; out.localSec += r.localSec; out.failed.push(...r.failed.map((x) => ({ ...x, clip: j.c.id }))); out.fell.push(...r.fell); if (r.quota) { out.quota = r.quota; out.resetAt = r.resetAt; } if (r.off === 'off') out.off = 'off';
      // 全部到齊後整段重新斷行，句子不會被分段點切開
      const cs = HLT.refine(r.parts.flatMap((x) => x.cs), j.a); out.chars.set(j.c.id, cs);
      S.subs = S.subs.filter((x) => !(x.live && x.clip === j.c.id)); const ls = HLT.pad(HLT.lines(cs)); for (const l of ls) S.subs.push(mkSub(l, j.c)); out.added += ls.length; if (ls.length) j.c.vg = HLK.loud(j.a, ls.map((l) => [l.s, l.e])).gain; // 每段影片的人聲調到一樣大聲
    }
  } finally { asrHook = () => {}; signal?.removeEventListener('abort', stop); skip?.removeEventListener('abort', onSkip); clearTimeout(subRenderT); S.subs.forEach((x) => delete x.live); rebuild(); }
  if (out.quota) out.notes.push(quotaMsg(out.quota, out.resetAt)); if (out.off) out.notes.push('雲端辨識目前沒有開啟，改用本機辨識');
  if (out.fell.length) out.notes.push(`${out.fell[0].kind === 'network' ? '辨識途中網路中斷' : '有幾段雲端辨識失敗'}，其中 ${Math.round(out.fell.reduce((n, x) => n + x.e - x.s, 0))} 秒改用本機辨識，這部分錯字可能比較多`);
  if (out.failed.length) {
    const n = out.failed.reduce((x, y) => x + y.e - y.s, 0), f = out.failed[0], why = f.kind === 'network' ? '網路中斷' : f.kind === 'timeout' ? '雲端太久沒有回應' : f.kind === 'quota' ? '雲端額度用完' : f.kind === 'local' ? '本機辨識失敗' : '雲端辨識失敗';
    out.notes.push(`有 ${Math.round(n)} 秒沒有辨識到（${why}${skip?.aborted ? '，已略過本機辨識' : f.local && f.kind !== 'local' ? '，改用本機也沒有成功' : ''}）`); out.detail = [f.stage, f.detail || f.local || f.why].filter(Boolean).join(' ');
  }
  return out;
}
const asrOk = () => { // 網站沒有開放時，沿用原本的會員檢查
  if (!HL.user && !HL.open()) { HL.needActive('自動辨識字幕'); return false; }
  return !HL.needActive('自動辨識字幕');
};
$('#asrBtn').addEventListener('click', async () => {
  if (asrBusy) { asrCtl?.abort(); $('#asrBtn').textContent = '停止中…'; return; }
  if (!segs.length) { toast('請先加入影片'); return; }
  if (!asrOk()) return;
  if (asrMode() === 'local' && MODELS[S.model].pro && !plan().pro) { needPro('高精準模式是付費功能。'); return; }
  asrBusy = true; asrCtl = new AbortController(); $('#asrBtn').textContent = '停止辨識'; $('#asrNote').textContent = ''; if (playing) togglePlay();
  const t0 = performance.now(), st = $('#asrStat'), bar = (p) => { $('#asrBarW').hidden = p == null; if (p != null) $('#asrBar').style.width = (p * 100).toFixed(1) + '%'; }; let pc = 0; bar(0);
  try {
    const r = await transcribe({ signal: asrCtl.signal, onStat: (x) => {
      if (x.k === 'audio') { st.textContent = `讀取影片的聲音 ${Math.round(x.p * 100)}%…`; bar(x.p * .05); }
      else if (x.k === 'model') st.textContent = `下載語音模型 ${Math.round(x.p * 100)}%（只有第一次需要，之後會快取）`;
      else if (x.k === 'ready') st.textContent = `模型就緒（${x.device === 'webgpu' ? 'GPU 加速' : '一般模式'}），本機辨識中…`;
      else if (x.k === 'asr') { pc = x.p; const el = (performance.now() - t0) / 1000, eta = pc > .05 ? Math.max(0, Math.round(el / pc - el)) : null; bar(.05 + pc * .95); st.textContent = `${x.how === 'local' ? '本機' : '雲端'}辨識中 ${Math.round(pc * 100)}%${eta != null && pc < 1 ? `，約剩 ${eta >= 60 ? Math.ceil(eta / 60) + ' 分鐘' : eta + ' 秒'}` : ''}，字幕會一段段出現在下方`; }
    } });
    st.textContent = (r.added ? `完成！產生 ${r.added} 句字幕（${r.localSec ? (r.cloudSec ? '雲端＋本機' : '本機') : '雲端'}辨識，花了 ${Math.round((performance.now() - t0) / 1000)} 秒）。可在下方逐句修改，或到「快剪」刪掉不要的句子。` : '沒有辨識到說話內容。');
    $('#asrNote').textContent = [...r.notes, r.limited ? '免費會員每段影片只辨識前 1 分鐘。' : '', r.detail ? `（技術資訊：${String(r.detail).slice(0, 160)}）` : ''].filter(Boolean).join('；');
  } catch (e) {
    if (e.kind === 'cancel') st.textContent = '已停止，已經辨識好的字幕會保留。';
    else { console.error(e); st.textContent = '辨識失敗：' + e.message; $('#asrNote').textContent = e.detail ? `（技術資訊：${e.stage || ''} ${String(e.detail).slice(0, 160)}）` : ''; }
  }
  bar(null); renderSubList(); save(); asrBusy = false; asrCtl = null; $('#asrBtn').textContent = '開始辨識';
});
$('#asrWords').addEventListener('input', (e) => { S.asrWords = e.target.value; save(); });
$('#repBtn').addEventListener('click', () => {
  const a = $('#repFrom').value, b = $('#repTo').value; if (!a) { toast('請輸入要找的字'); return; }
  let n = 0; S.subs.forEach((x) => { if (x.text.includes(a)) { x.text = x.text.split(a).join(b); n++; } });
  if (b && b.length >= 2 && !asrWordList().includes(b)) { S.asrWords = (S.asrWords ? S.asrWords + '、' : '') + b; $('#asrWords').value = S.asrWords; }
  renderSubList(); save(); toast(n ? `已取代 ${n} 句；「${b}」也加進常用詞，下次辨識會更準` : '沒有找到');
});
// 房產／財經詞庫：可以增刪，存在這台裝置
for (const k of ['house', 'finance']) $(`#lex_${k}`)?.addEventListener('change', (e) => { const o = lexGet(), t = e.target.value.trim(); if (t === HLT.LEX[k].join('、')) delete o[k]; else o[k] = t; lsSet('hl:lex', JSON.stringify(o)); syncAsrUI(); toast('詞庫已儲存，下次辨識會使用'); });
$('#lexReset')?.addEventListener('click', () => { lsSet('hl:lex', null); syncAsrUI(); toast('已還原內建詞庫'); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-asrmode]'); if (!b) return; e.stopPropagation(); setAsrMode(b.dataset.asrmode); });
function syncAsrUI() {
  const loc = asrMode() === 'local'; $('#asrModels').hidden = !loc;
  document.querySelectorAll('.asrnote').forEach((el) => (el.textContent = loc ? '聲音和字幕都不離開這台裝置。第一次要下載約 80 MB 的語音模型；在手機上會慢很多，錯字也比較多。' : '影片不上傳；只傳送聲音和字幕文字做辨識與分析，我們不保存。'));
  for (const k of ['house', 'finance']) { const el = $(`#lex_${k}`); if (el && document.activeElement !== el) el.value = lexWords(k).join('、'); }
}

// ---------- 快剪 ----------
const KN = { sil: '停頓', fil: '語助詞', stu: '口吃', rep: '重講', man: '手動' }, cutName = (x) => (x.maybe && x.off ? '可能是' : '') + (KN[x.k] || '手動'); // maybe：不確定的，先不剪、讓人決定
// 整句落在剪掉的範圍裡時，回傳是哪一處剪的
function lineCut(x) { const c = clips.find((y) => y.id === x.clip); if (!c || x.del || subTL(x)) return null; const ov = (y) => Math.min(y.e, x.e) - Math.max(y.s, x.s); return c.cuts.filter((y) => !y.off && ov(y) > 0).sort((p, q) => ov(q) - ov(p))[0] || null; }
function cutHtml(x) { const t = x.text.replace(/\*/g, ''), v = subView(x); if (!v.cut || x.del || lineCut(x)) return escH(t); const keep = new Set(v.g); let o = ''; for (const g of v.all) o += keep.has(g) ? escH(g.ch) : `<s>${escH(g.ch)}</s>`; return o.replace(/<\/s><s>/g, ''); }
/* 找重講、口吃、語助詞。cs 是剛辨識好的逐字稿；沒有就用字幕還原 */
async function takeCuts(c, cs) {
  let a = null; try { a = await decode16k(c); } catch (e) {} await textFixer(); const P = window.pinyinPro, py = P ? (t) => P.pinyin(t, { toneType: 'none', type: 'array' }) : null;
  cs = cs || HLT.charsOf(S.subs.filter((x) => x.clip === c.id && !x.del).sort((p, q) => p.s - q.s)); return { a, cs, cuts: HLT.takes(cs, { a, py, from: c.in, to: c.out }) };
}
const asCut = (x) => ({ s: x.s, e: x.e, k: x.k, txt: x.txt, ...(x.keep && x.k === 'rep' ? { keep: x.keep } : {}), ...(x.off ? { off: 1, maybe: 1 } : {}) });
const cutKnown = (c, x) => c.cuts.some((y) => Math.min(y.e, x.e) - Math.max(y.s, x.s) > (x.e - x.s) * .7);
async function cutBy(btn, kinds, name) {
  if (!segs.length) { toast('請先加入影片'); return; } if (!S.subs.length) { toast('要先有字幕才找得到。請到「字幕」分頁按「開始辨識」'); return; }
  btn.disabled = true; let n = 0, m = 0;
  try {
    for (const c of clips) for (const x of c.cuts) if (kinds.includes(x.k) && x.off && !x.maybe) { delete x.off; n++; } // 之前還原過的，再按一次就剪回去
    for (const c of clips) for (const x of (await takeCuts(c)).cuts) { if (!kinds.includes(x.k) || cutKnown(c, x)) continue; c.cuts.push(asCut(x)); if (x.off) m++; else n++; }
    if (kinds.includes('fil')) S.subs.forEach((x) => { const t = x.text.replace(/[\s，。！？,.!?、…~～*]/g, ''); if (t && FILLER.test(t) && !x.del && subTL(x)) { x.del = true; n++; } });
  } finally { btn.disabled = false; }
  rebuild(); renderCut(); renderClips(); save(); toast((n ? `剪掉 ${n} 處${name}，點有刪除線的句子可以還原` : `沒有找到${name}`) + (m ? `；另外 ${m} 處不確定，列在「成片」分頁讓你決定` : ''), 3800);
}
$('#takeBtn').addEventListener('click', (e) => cutBy(e.currentTarget, ['rep'], '重講的句子'));
function renderCut() {
  const P = plan(), el = $('#cutText'), hasCuts = clips.some((c) => c.cuts.length) || S.subs.some((x) => x.del);
  $('#cutPro').hidden = P.pro || !hasCuts;
  const groups = clips.map((c, i) => ({ c, i, items: S.subs.filter((x) => x.clip === c.id).sort((a, b) => a.s - b.s) })).filter((g) => g.items.length);
  $('#cutHelp').hidden = !!groups.length;
  el.innerHTML = groups.map((g) => `${clips.length > 1 ? `<h4>第 ${g.i + 1} 段</h4>` : ''}${g.items.map((x) => `<span class="s${x.del || lineCut(x) ? ' del' : ''}" data-sid="${x.id}"${lineCut(x) ? ` title="自動剪掉：${KN[lineCut(x).k] || '手動'}，點一下還原"` : ''}>${cutHtml(x)}</span>`).join('')}`).join('');
  const sum = clips.reduce((s, c) => s + c.out - c.in, 0); $('#silStat').textContent = clips.some((c) => c.cuts.some((x) => !x.off)) ? `已剪掉 ${clips.reduce((s, c) => s + c.cuts.filter((x) => !x.off).length, 0)} 處（停頓與手動刪除的區間）；剪後長度 ${fmt(total)}（原本 ${fmt(sum)}）` : '';
  range('gapMin', () => S.gapMin, (v) => (S.gapMin = v), (v) => v.toFixed(2) + ' 秒');
  lastCur = null;
}
$('#cutText').addEventListener('click', (e) => {
  const s = e.target.closest('[data-sid]'); if (!s) return; const x = subById(s.dataset.sid); if (!x) return;
  const keepT = pos, lc = lineCut(x); if (lc) { lc.off = 1; rebuild(); renderCut(); renderClips(); save(); const t = subTL(x)?.[0]; if (t != null) seek(t); toast(`已還原這一處（${KN[lc.k] || '手動'}）`); return; }
  x.del = !x.del; rebuild(); renderCut(); save();
  if (!x.del) { const t = subTL(x)?.[0]; if (t != null) seek(t); } else seek(Math.min(keepT, total));
  if (!plan().pro && x.del) toast(HL.payOff() ? '已刪除（預覽）。匯出剪好的版本屬進階功能，尚未開放' : '已刪除（預覽）。匯出剪好的版本需要付費會員');
});
const FILLER = /^(嗯+|恩+|啊+|阿+|呃+|欸+|誒+|那個+|就是+|然後+|對+|喔+|哦+|噢+|額+|ㄜ+|唉+|好+|那+|這個+)$/;
$('#fillerBtn').addEventListener('click', (e) => cutBy(e.currentTarget, ['fil', 'stu'], '語助詞與口吃'));
$('#cutReset').addEventListener('click', () => { S.subs.forEach((x) => (x.del = false)); clips.forEach((c) => c.cuts.forEach((x) => { if (['rep', 'fil', 'stu'].includes(x.k)) x.off = 1; })); rebuild(); renderCut(); renderClips(); save(); });
function findSilence(a, from, to, minGap) {
  const sr = 16000, fr = 320, i0 = Math.floor(from * sr / fr), i1 = Math.floor(to * sr / fr), rms = new Float32Array(Math.max(0, i1 - i0));
  for (let k = 0; k < rms.length; k++) { let s = 0; const o = (i0 + k) * fr; for (let j = 0; j < fr; j++) { const v = a[o + j] || 0; s += v * v; } rms[k] = Math.sqrt(s / fr); }
  if (!rms.length) return [];
  const sorted = Float32Array.from(rms).sort(), q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  const noise = q(.1), speech = q(.9), thr = Math.max(.004, noise + (speech - noise) * .12);
  const out = [], pad = .1; let st = -1; // 剪接處前後各留 0.1 秒，合計 0.2 秒的自然呼吸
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
      const sil = findSilence(a, c.in, c.out, S.gapMin).map((x) => ({ ...x, k: 'sil' })); c.cuts = [...c.cuts.filter((x) => x.k !== 'sil' && (x.man || x.k)), ...sil]; n += sil.length; sec += sil.reduce((s, x) => s + x.e - x.s, 0);
    }
    rebuild(); renderCut(); renderClips(); save(); seek(0);
    toast(n ? `刪除 ${n} 處停頓，共 ${sec.toFixed(1)} 秒` : '沒有找到超過設定長度的停頓');
    if (!plan().pro && n) toast(HL.payOff() ? '已刪除停頓（預覽）。匯出剪好的版本屬進階功能，尚未開放' : '已刪除停頓（預覽）。匯出剪好的版本需要付費會員', 3500);
  } catch (e) { $('#silStat').textContent = '分析失敗：' + e.message; }
  btn.disabled = false;
});
$('#silReset').addEventListener('click', () => { clips.forEach((c) => (c.cuts = c.cuts.filter((x) => x.man || (x.k && x.k !== 'sil')))); rebuild(); renderCut(); renderClips(); save(); });

// ---------- 去浮水印列表 ----------
function renderWmList() {
  const pro = plan().pro;
  $('#wmCount').textContent = S.wms.length ? `共 ${S.wms.length} 個${pro ? '' : '（免費會員 1 個）'}` : '';
  chips($('#wmModes'), Object.entries(WMMODES).map(([k, n]) => [k, n, k === 'fill' && !pro]), selWm >= 0 ? S.wms[selWm]?.mode : '', (v) => {
    if (selWm < 0) { toast('先在畫面上框選一個浮水印'); return; }
    if (v === 'fill' && !pro) { needPro('智慧填補是付費功能，免費會員可用模糊或馬賽克。'); return; }
    S.wms[selWm].mode = v; setWork(); renderWmList(); save();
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
  const kd = hdrFix(hdrOf(v))[0]; if (FILTER_OK && kd !== 1) sx.filter = `brightness(${kd.toFixed(3)})`;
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
  $('#beautyTag').innerHTML = pro ? '' : (HL.payOff() ? '進階功能（尚未開放）' : '付費功能') + lockTag;
  const bGate = (k) => (v) => { if (!pro && v > 0) { needPro('美顏修片（磨皮、美白）是付費功能。'); return false; } S.beauty[k] = v; };
  range('bSmooth', () => S.beauty.smooth, bGate('smooth'), pct); range('bWhite', () => S.beauty.white, bGate('white'), pct);
  range('adjB', () => S.adj.b, (v) => (S.adj.b = v), pct); range('adjC', () => S.adj.c, (v) => (S.adj.c = v), pct); range('adjS', () => S.adj.s, (v) => (S.adj.s = v), pct);
  range('adjT', () => S.adj.t, (v) => (S.adj.t = v), (v) => (Math.abs(v) < .02 ? '中性' : v > 0 ? '暖' : '冷'));
  if (tab === 'filter') buildFilterThumbs();
}

// ---------- 轉場 ----------
function renderTrans() {
  const pro = plan().pro;
  $('#transGrid').innerHTML = Object.entries(TRANS).map(([k, t]) => `<button class="tc${S.trans === k ? ' on' : ''}" data-k="${k}">${t.pro && !pro ? lockTag : ''}<i>${t.i}</i>${t.n}</button>`).join('');
  $('#transNote').textContent = bounds.length ? `目前有 ${bounds.length} 個轉場點，點選效果會自動播放預覽。` : '加入 2 段以上的影片，或開啟片尾，才會有轉場。';
  $('#transSfx').checked = S.transSfx;
}
$('#transGrid').addEventListener('click', (e) => {
  const b = e.target.closest('.tc'); if (!b) return; const k = b.dataset.k;
  if (TRANS[k].pro && !plan().pro) { needPro(`「${TRANS[k].n}」是付費轉場。免費會員可用溶接、黑場、閃白、左推。`); return; }
  S.trans = k; renderTrans(); save();
  if (k !== 'none' && bounds.length) { const b0 = bounds.find((x) => x > pos + .05) ?? bounds[0]; playRange(b0 - 1, Math.min(total - .01, b0 + TRANS_D * S.speed + .5)); }
});
$('#transSfx').addEventListener('change', (e) => { S.transSfx = e.target.checked; save(); });

// ---------- 音樂與音效 ----------
const sfxFiles = new Map(); // 匯入的音效：'file:xxx' → 名稱
const sfxName = (k) => SFX[k]?.n || sfxFiles.get(k) || '音效';
function setMusic(id, buf, name, auto) { musicStop(); S.music.id = id; S.music.auto = auto ? 1 : 0; S.music.name = name || ''; S.music.offset = 0; S.music.half = false; S.music.bpm = (buf && beatOf.get(buf)?.bpm) || 0; musicBuf = buf; renderAudio(); save(); if (playing) musicStart(); }
function renderAudio() {
  // 配樂庫：分類＋每首可試聽、按「使用」才套用
  chips($('#musicCats'), ['全部', ...HLM.MUSIC_CATS].map((c) => [c, c === '全部' ? `全部 ${Object.keys(MUSIC).length}` : c]), musicCat, (v) => { musicCat = v; renderAudio(); });
  const rows = Object.entries(MUSIC).filter(([, m]) => musicCat === '全部' || m.cat === musicCat);
  if (S.music.id === 'file') rows.unshift(['file', { n: S.music.name || '我的音樂', cat: '匯入' }]);
  $('#musicList').innerHTML = rows.map(([k, m]) => `<div class="mrow${S.music.id === k ? ' on' : ''}" data-k="${k}"><button class="pv" data-a="pv" aria-label="試聽">${previewId === k ? '■' : '▶'}</button><div class="mn"><b>${escH(m.n)}</b><span>${escH(m.cat)}${m.bpm ? `・${m.bpm} BPM` : ''}</span></div>${k === 'file' ? '<span class="note">使用中</span>' : `<button class="btn sm${S.music.id === k ? ' pri' : ''}" data-a="use">${S.music.id === k ? '使用中' : '使用'}</button>`}</div>`).join('');
  const has = !!S.music.id && !!musicBuf;
  $('#musicCtl').hidden = !has;
  $('#musicInfo').textContent = has ? `目前：${S.music.name}（${Math.round(musicBuf.duration)} 秒${S.music.loop ? '，影片比較長時會循環' : ''}）` : S.music.id ? '音樂載入中…' : '目前沒有背景音樂。';
  const restart = () => { if (musicSrc) musicStart(); };
  range('musVol', () => S.music.vol, (v) => { S.music.vol = v; if (musicGain && !musicSrc) musicGain.gain.value = v; restart(); }, pct);
  if (has) $('#musOff').max = Math.max(1, Math.floor(musicBuf.duration - 1));
  range('musOff', () => S.music.offset, (v) => { S.music.offset = v; restart(); }, (v) => v.toFixed(1) + ' 秒');
  $('#musLoop').checked = S.music.loop; $('#musFade').checked = S.music.fade;
  const bi = MUSIC[S.music.id], bk = has && !bi && beatOf.get(musicBuf); $('#musHalf').hidden = !bk; $('#musHalf').classList.toggle('pri', !!S.music.half);
  $('#musBeatT').textContent = !has ? '' : bi ? `卡點特效照這首歌的速度：每分鐘 ${bi.bpm} 拍。` : bk ? `偵測到每分鐘約 ${Math.round(bk.bpm)} 拍，卡點特效會跟著拍子。` : '這首歌的節奏不明顯，卡點特效改用固定每分鐘 120 拍。';
  range('origVol', () => S.orig, (v) => { S.orig = v; applyMute(); }, pct);
  range('sfxVol', () => S.sfxVol, (v) => { S.sfxVol = v; applyMute(); }, pct);
  $('#sfxGrid').innerHTML = [...Object.keys(SFX), ...sfxFiles.keys()].map((k) => `<div class="sx"><button class="pl" data-k="${k}">🔊 ${escH(sfxName(k))}</button><button class="ad" data-k="${k}" aria-label="加在播放位置">＋</button></div>`).join('');
  const list = S.sfx.map((x) => ({ x, T: x.outro ? (S.outro.on ? vtotal + x.t : null) : toTL(x.clip, x.st) })).sort((a, b) => (a.T ?? 1e9) - (b.T ?? 1e9));
  $('#sfxList').innerHTML = list.length ? list.map(({ x, T }) => `<div class="si" data-id="${x.id}"><div class="tm"><button data-a="go">${T == null ? '（已剪掉）' : fmt(T / S.speed)}</button><span>🔊 ${escH(sfxName(x.k))}</span><button class="x" data-a="del" aria-label="刪除">✕</button></div></div>`).join('') : '<p class="note">還沒加音效。播放到想要的位置，再按音效旁邊的 ＋。</p>';
}
let musicCat = '全部', previewId = '', previewSrc = null;
const musicCache = new Map();
async function musicBufFor(k) { if (musicCache.has(k)) return musicCache.get(k);
  // 先讀預先做好的音檔（秒開）；讀不到才在手機上即時作曲
  const p = fetch(`music/${k}.m4a?v=2`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then(decodeAB).catch(() => HLM.genMusic(k)); musicCache.set(k, p); if (musicCache.size > 6) musicCache.delete(musicCache.keys().next().value); return p; }
function stopPreview() { if (previewSrc) { try { previewSrc.stop(); } catch (e) {} previewSrc = null; } previewId = ''; }
$('#musicList').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const k = b.closest('.mrow').dataset.k; ensureAudio();
  if (b.dataset.a === 'pv') {
    if (previewId === k) { stopPreview(); renderAudio(); return; }
    stopPreview(); previewId = k; b.textContent = '…';
    try { const buf = k === 'file' ? musicBuf : await musicBufFor(k); if (previewId !== k || !buf) return; const src = actx.createBufferSource(); src.buffer = buf; const g = actx.createGain(); g.gain.value = .8; src.connect(g); g.connect(spk); src.start(0, 0, Math.min(12, buf.duration)); previewSrc = src; src.onended = () => { if (previewSrc === src) { previewId = ''; previewSrc = null; renderAudio(); } }; }
    catch (err) { previewId = ''; toast('產生音樂失敗：' + err.message); }
    renderAudio(); return;
  }
  if (b.dataset.a === 'use') {
    stopPreview(); $('#musicInfo').textContent = '產生音樂中…';
    try { setMusic(k, await musicBufFor(k), MUSIC[k].n); toast(`已套用「${MUSIC[k].n}」`); } catch (err) { $('#musicInfo').textContent = '產生失敗：' + err.message; }
  }
});
$('#musLoop').addEventListener('change', (e) => { S.music.loop = e.target.checked; if (musicSrc) musicStart(); renderAudio(); save(); });
$('#musFade').addEventListener('change', (e) => { S.music.fade = e.target.checked; if (musicSrc) musicStart(); save(); });
$('#musHalf').addEventListener('click', () => { S.music.half = !S.music.half; renderAudio(); dirty = true; save(); });
$('#musicOff').addEventListener('click', () => setMusic('', null, ''));
$('#musicIn').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  ensureAudio(); $('#musicInfo').textContent = '讀取音樂中…';
  try {
    const b = await HLM.decodeFile(f); setMusic('file', b, f.name.replace(/\.[^.]+$/, '').slice(0, 30)); toast('已加入音樂'); $('#musBeatT').textContent = '正在找這首歌的拍點…';
    const r = await findBeat(b).catch(() => null); if (musicBuf === b) { S.music.bpm = r?.bpm || 0; renderAudio(); dirty = true; save(); }
  }
  catch (err) { $('#musicInfo').textContent = '這個音樂檔讀不出來，請換成 MP3、M4A 或 WAV。'; }
});
$('#sfxIn').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return; ensureAudio();
  try { const b = await HLM.decodeFile(f); if (b.duration > 30) { toast('音效請用 30 秒以內的檔案，長的請用「背景音樂」'); return; } const k = 'file:' + uid(); sfxBufs.set(k, b); sfxFiles.set(k, f.name.replace(/\.[^.]+$/, '').slice(0, 12)); renderAudio(); toast('已加入音效，按 ＋ 放到影片裡'); }
  catch (err) { toast('這個音效檔讀不出來'); }
});
$('#sfxGrid').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; ensureAudio();
  if (b.classList.contains('pl')) { await loadSfx(k); playSfx(k); return; }
  if (!segs.length) { toast('請先加入影片'); return; }
  const x = { id: uid(), k };
  if (isOutroAt(pos)) Object.assign(x, { outro: true, t: +(pos - vtotal).toFixed(2) }); else { const r = toSrc(pos); Object.assign(x, { clip: r.c.id, st: +r.st.toFixed(2) }); }
  S.sfx.push(x); await loadSfx(k); playSfx(k); renderAudio(); updateMarks(); save(); toast(`已在 ${fmt(pos / S.speed)} 加上「${sfxName(k)}」`);
});
$('#sfxList').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const id = b.closest('.si').dataset.id, i = S.sfx.findIndex((x) => x.id === id); if (i < 0) return; const x = S.sfx[i];
  if (b.dataset.a === 'del') { S.sfx.splice(i, 1); renderAudio(); updateMarks(); save(); }
  else { const T = x.outro ? vtotal + x.t : toTL(x.clip, x.st); if (T != null) playRange(Math.max(0, T - 1), Math.min(total - .01, T + 1.5)); }
});

// ---------- 片尾 ----------
function loadOutroImg() { if (!S.outro.photo) { outroImg = null; drawPh(); return; } const im = new Image(); im.onload = () => { outroImg = im; dirty = true; drawPh(); }; im.src = S.outro.photo; }
function drawPh() {
  const c = $('#outroPh').getContext('2d'); c.clearRect(0, 0, 120, 120); c.save(); c.beginPath(); c.arc(60, 60, 60, 0, Math.PI * 2); c.clip();
  if (outroImg) { const s = Math.max(120 / outroImg.naturalWidth, 120 / outroImg.naturalHeight); c.drawImage(outroImg, 60 - outroImg.naturalWidth * s / 2, 60 - outroImg.naturalHeight * s / 2, outroImg.naturalWidth * s, outroImg.naturalHeight * s); }
  else { c.fillStyle = '#2E323A'; c.fillRect(0, 0, 120, 120); c.fillStyle = '#9AA1AC'; c.font = `700 22px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('照片', 60, 62); }
  c.restore();
}
function renderOutro() {
  const pro = plan().pro;
  $('#outroOn').checked = S.outro.on;
  $('#outroTpls').innerHTML = Object.entries(OUTROS).map(([k, o]) => `<button class="tpl${S.outro.tpl === k ? ' on' : ''}" data-k="${k}">${o.pro && !pro ? lockTag : ''}<div class="th" style="background:${o.bg}">${o.e}<em>點讚・訂閱・🔔</em></div><b>${o.n}</b><span>${o.d}</span></button>`).join('');
  $('#outroName').value = S.outro.name; $('#outroSub').value = S.outro.sub; $('#outroSfx').checked = S.outro.sfx;
  chips($('#outroDur'), [[3, '3 秒'], [5, '5 秒'], [7, '7 秒']], S.outro.dur, (v) => { S.outro.dur = +v; rebuild(); renderOutro(); save(); });
  drawPh();
}
const showOutro = () => { if (segs.length && S.outro.on) seek(Math.min(total - .01, vtotal + 3.2 * S.speed)); };
$('#outroOn').addEventListener('change', (e) => { S.outro.on = e.target.checked; rebuild(); save(); renderOutro(); if (S.outro.on) showOutro(); else seek(Math.min(pos, total)); });
$('#outroTpls').addEventListener('click', (e) => {
  const b = e.target.closest('.tpl'); if (!b) return; const k = b.dataset.k;
  if (OUTROS[k].pro && !plan().pro) { needPro(`「${OUTROS[k].n}」是付費片尾模板。免費會員可用經典三連、簡約白。`); return; }
  S.outro.tpl = k; if (!S.outro.on) { S.outro.on = true; rebuild(); } renderOutro(); save(); showOutro();
});
$('#photoIn').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const im = new Image(), url = URL.createObjectURL(f);
  im.onload = () => {
    const c = document.createElement('canvas'), n = 360; c.width = c.height = n; const m = Math.min(im.naturalWidth, im.naturalHeight);
    // 直式照片通常臉在上半部，裁切時稍微偏上
    const sy = im.naturalHeight > im.naturalWidth ? (im.naturalHeight - m) * .3 : (im.naturalHeight - m) / 2;
    c.getContext('2d').drawImage(im, (im.naturalWidth - m) / 2, sy, m, m, 0, 0, n, n); URL.revokeObjectURL(url);
    S.outro.photo = c.toDataURL('image/jpeg', .86); loadOutroImg(); save(); toast('已更新大頭貼');
  };
  im.onerror = () => toast('這張照片讀不出來'); im.src = url;
});
$('#photoDel').addEventListener('click', () => { S.outro.photo = ''; loadOutroImg(); save(); });
$('#outroName').addEventListener('input', (e) => { S.outro.name = e.target.value; ensureFont(S.outro.name); save(); });
$('#outroSub').addEventListener('input', (e) => { S.outro.sub = e.target.value; ensureFont(S.outro.sub); save(); });
$('#outroSfx').addEventListener('change', (e) => { S.outro.sfx = e.target.checked; save(); });
$('#outroPrev').addEventListener('click', () => {
  if (!segs.length) { toast('請先加入影片'); return; }
  if (!S.outro.on) { S.outro.on = true; rebuild(); renderOutro(); save(); }
  playRange(Math.max(0, vtotal - 1.2), total - .01);
});

// ---------- 同步介面 ----------
function syncEdit() {
  const pro = plan().pro;
  chips($('#aspects'), Object.entries(ASPECT_N), S.aspect, (v) => { S.aspect = v; syncEdit(); setCanvasSize(); save(); });
  chips($('#fits'), Object.entries(FITS), S.fit, (v) => { S.fit = v; syncEdit(); save(); });
  $('#posRow').hidden = $('#posRowY').hidden = S.fit !== 'cover';
  range('posX', () => S.posX, (v) => (S.posX = v), (v) => (v === 0 ? '置中' : v < 0 ? '偏左' : '偏右'));
  range('posY', () => S.posY, (v) => (S.posY = v), (v) => (v === 0 ? '置中' : v < 0 ? '偏上' : '偏下'));
  syncSpeed();
  $('#fxs').innerHTML = Object.entries(FX).map(([k, n]) => `<label><input type="checkbox" data-k="${k}"${S.fx[k] ? ' checked' : ''}>${n}</label>`).join('');
  chips($('#quals'), [[540, '540p 最快'], [720, '720p'], [1080, '1080p', !pro]], S.q, (v) => { if (+v === 1080 && !pro) { needPro('1080p 匯出是付費功能。'); return; } S.q = +v; S.qPicked = true; syncEdit(); setCanvasSize(); save(); });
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
  if ($('#asrWords') && document.activeElement !== $('#asrWords')) $('#asrWords').value = S.asrWords || '';
  const pro = plan().pro;
  chips($('#subStyles'), Object.entries(SUBSTYLES).map(([k, v]) => [k, v.n]), S.sub.style, (v) => { S.sub.style = v; syncSub(); save(); });
  range('subSize', () => S.sub.size, (v) => (S.sub.size = v), pct); range('subY', () => S.sub.y, (v) => (S.sub.y = v), pct);
  chips($('#asrModels'), Object.entries(MODELS).map(([k, m]) => [k, m.n, m.pro && !pro]), S.model, (v) => { if (MODELS[v].pro && !pro) { needPro('高精準辨識模式是付費功能。'); return; } S.model = v; S.modelPicked = true; syncSub(); save(); });
  if (!$('#asrStat').textContent && !pro) $('#asrStat').textContent = '免費會員每段影片辨識前 1 分鐘。';
  document.querySelectorAll('[data-asrmode]').forEach((b) => { const on = b.dataset.asrmode === asrMode(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); syncAsrUI();
  renderSubList();
}
function syncUI() { syncPack(); window.HLBr?.ui(); renderTrans(); renderAudio(); renderOutro(); renderTpls(); syncSub(); syncTitle(); syncFilter(); syncEdit(); renderWmList(); renderClips(); if (tab === 'cut') renderCut(); applyMute(); updateTimeline(); dirty = true; lastWorkKey = ''; }
$('#playBtn').addEventListener('click', togglePlay);
$('#safeBtn').addEventListener('click', () => { safeV = SAFES[(SAFES.indexOf(safeV) + 1) % SAFES.length]; drawSafe(); });
cv.addEventListener('click', () => { if (tab !== 'wm') togglePlay(); });
$('#muteBtn').addEventListener('click', () => { S.mute = !S.mute; applyMute(); save(); });
const cmp = $('#cmpBtn');
cmp.addEventListener('pointerdown', (e) => { e.preventDefault(); compareRaw = true; dirty = true; });
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => cmp.addEventListener(ev, () => { compareRaw = false; dirty = true; }));
cmp.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------- 會員狀態 ----------
HL.onChange((u) => {
  const P = plan();
  $('#acctBtn').textContent = u ? '會員' : '登入'; $('#acctBtn').hidden = !u && HL.open(); // 免登入開放時不顯示登入
  $('#planTag').textContent = HL.open() ? '開放體驗中・免登入・影片不上傳' : !u ? '學員專屬・登入後使用' : u.active ? (u.is_admin && !(u.expires > Date.now()) ? '管理員' : `學員・使用到 ${HL.fmtDate(u.expires)}`) : u.expires ? '使用期限已到・輸入開通碼續用' : '尚未開通・輸入開通碼即可使用';
  if (!P.pro) { if (S.q === 1080) S.q = 720; }
  syncUI();
});
$('#acctBtn').addEventListener('click', () => { if (!HL.user) HL.openAuth('login'); else location.href = HL.url('/account/'); });

// ---------- 匯出 ----------
/* 精準匯出（WebCodecs）：逐格解碼原始影片 → 套用與預覽相同的畫面處理 → H.264 編碼 → MP4；聲音離線混音，以時間戳對齊畫面。
   匯出工作有自己的一份設定、時間軸與畫布，畫每一格之前換進來、畫完換回去（中間不會讓出），所以可以一邊預覽、一邊在背景匯出 */
const FPS = 30, ablob = (o) => new Blob([o], { type: 'video/mp4' });
const chan = new MessageChannel(), chanQ = []; chan.port1.onmessage = () => chanQ.shift()?.();
const tick = () => new Promise((r) => { chanQ.push(r); chan.port2.postMessage(0); }); // 讓出一下主執行緒（分頁在背景時也不會被拖慢）
const nextFrame = () => (document.hidden ? tick() : new Promise((r) => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); }));
let frameOverride = null, exportSt = null;
const grabCtx = () => [S, clips, segs, bounds, vtotal, total, pos, curSeg, inOutro, outroBg, transCache, exporting, playing, tab, frameOverride, exportSt, lastWorkKey, lastWorkT, lastWorkV, selWm, compareRaw, cv, ctx, work, wctx, baseC, bctx, outroImg, musicBuf];
const putCtx = (a) => { [S, clips, segs, bounds, vtotal, total, pos, curSeg, inOutro, outroBg, transCache, exporting, playing, tab, frameOverride, exportSt, lastWorkKey, lastWorkT, lastWorkV, selWm, compareRaw, cv, ctx, work, wctx, baseC, bctx, outroImg, musicBuf] = a; };
function inside(j, fn) { const o = grabCtx(); putCtx(j.v); try { return fn(); } finally { j.v = grabCtx(); putCtx(o); } }
// 匯出用的畫布：Chrome 用 OffscreenCanvas（分頁切到背景時仍用顯示卡），其他瀏覽器用一般畫布
const mkCanvas = () => (self.OffscreenCanvas && /Chrom(e|ium)\//.test(navigator.userAgent) ? new OffscreenCanvas(2, 2) : document.createElement('canvas'));
// 和成片內容有關的設定；沒有變就不用重新匯出
function exportSig() {
  const { gapMin, model, modelPicked, asrWords, qPicked, auto, ...o } = S;
  return JSON.stringify([o, plan().pro, clips.map((c) => [c.key, c.in, c.out, c.sp || 1, c.cuts.filter((x) => !x.off).map((x) => [x.s, x.e]), ...(S.pk.on ? [c.vg || 1, c.face || 0] : [])])]);
}
/* 挑 H.264 設定。不能只問瀏覽器「支不支援」：iPhone 的 Safari 說支援 High、Main，實際上一格都不吐、永遠卡住（iOS 26.2、26.5 模擬器實測），成片會退回「影片多長等多久」。
   所以 Safari 核心（iPhone 上所有瀏覽器都是）直接從 Baseline 開始；而且不管哪一種，都先用幾格真的編一次，順利吐出資料才用。每種尺寸測一次就記在這台裝置 */
const WK = /apple/i.test(navigator.vendor || '');
const encCaps = new Map(), encBad = new Set(), encWhy = new Map(), encKey = (c) => `${c.codec} ${c.hardwareAcceleration} ${c.latencyMode || ''}`, encMem = () => { try { return JSON.parse(lsGet('hl:enc')) || {}; } catch (e) { return {}; } };
async function encTry(c, lim = 2500, N = 24) {
  let out = 0, err = null, base = null, e = null, act = performance.now(), naps = 0;
  // 主執行緒忙的時候不算：時間到了、而且真的讓出去等過很多次都沒有動靜，才算卡住
  const wait = async (ok) => { naps = 0; act = performance.now(); let n = out; while (!ok() && !err) { await new Promise((r) => setTimeout(r, 3)); if (out !== n) { n = out; naps = 0; act = performance.now(); } if (++naps > 80 && performance.now() - act > lim) return false; } return !err; };
  try { base = new VideoFrame(new Uint8Array(c.width * c.height * 4).fill(128), { format: 'RGBA', codedWidth: c.width, codedHeight: c.height, timestamp: 0 }); } catch (x) { return 'skip'; } // 這個瀏覽器不能這樣測，就照它說的
  try {
    e = new VideoEncoder({ output: () => out++, error: (x) => { err = x; } }); e.configure(c);
    for (let i = 0; i < N && !err; i++) { const f = new VideoFrame(base, { timestamp: Math.round(i * 1e6 / FPS) }); e.encode(f, { keyFrame: !i }); f.close(); if (e.encodeQueueSize > 8 && !await wait(() => e.encodeQueueSize <= 8)) return err ? 'err' : 'hang'; }
    let end = 0; e.flush().then(() => { end = 1; }, (x) => { err = err || x; }); return await wait(() => end) ? (out === N ? 'ok' : 'err') : err ? 'err' : 'hang';
  } catch (x) { return 'err'; } finally { base.close(); try { if (e && e.state !== 'closed') e.close(); } catch (x) {} }
}
async function pickEnc(W, H, q, k) {
  const mem = encMem(), old = mem[k], all = [], keep = (c) => { encBad.delete(k + encKey(c)); if (!c.latencyMode) lsSet('hl:enc', JSON.stringify({ ...encMem(), [k]: encKey(c) })); return c; }; let bad = 0, hung = null; // 即時模式在 Safari 會漏格（300 格少 33 格），只當次使用，下次重新挑
  const HW = ['prefer-hardware', 'no-preference'], add = (codec, hw, latencyMode) => { const base = /^avc1\.42/.test(codec); all.push({ codec, width: W, height: H, bitrate: Math.round((q >= 1080 ? 8e6 : q >= 720 ? 5e6 : 3.2e6) * (base ? 1.15 : 1)), framerate: FPS, hardwareAcceleration: hw, ...(latencyMode ? { latencyMode } : {}), avc: { format: 'avc' } }); };
  if (WK) { HW.forEach((h) => add('avc1.42E028', h)); add('avc1.42E028', HW[0], 'realtime'); } // Baseline 壓縮效率差一點，位元率多給 15%
  for (const h of HW) for (const c of ['avc1.640028', ...(WK ? [] : ['avc1.42E028']), 'avc1.4d0028', 'avc1.640033']) add(c, h);
  for (const c of old ? [...all.filter((x) => encKey(x) === old), ...all] : all) {
    if (encBad.has(k + encKey(c))) { bad ||= 1; continue; } let sup = false; try { sup = (await VideoEncoder.isConfigSupported(c)).supported; } catch (e) {} if (!sup) continue;
    if (encKey(c) === old) return c; const r = await encTry(c, WK && /^avc1\.42/.test(c.codec) ? 6000 : 2500); if (r === 'skip') return c; // 編碼器剛啟動時第一格可能要好幾秒（iPhone 模擬器實測超過 2 秒）
    if (r === 'ok') return keep(c); if (r === 'hang') hung ||= c; encBad.add(k + encKey(c)); console.warn('H.264 設定不能用，換下一種', encKey(c), k, r); if (++bad > 3) break;
  }
  if (hung && await encTry(hung, 9000) === 'ok') return keep(hung); // 也可能只是裝置太忙：放棄之前，第一種設定再多等一會兒
  if (bad) encWhy.set(k, '這台裝置的影片編碼器沒有回應'); return null;
}
function encConfig(W, H, q) { const k = W + 'x' + H; if (!encCaps.has(k)) encCaps.set(k, pickEnc(W, H, q, k)); return encCaps.get(k); }
// 正式匯出時還是卡住：這個設定之後不再用，重新挑一種
function encDrop(c) { const k = c.width + 'x' + c.height, m = encMem(); encBad.add(k + encKey(c)); encCaps.delete(k); delete m[k]; lsSet('hl:enc', JSON.stringify(m)); }
// 這組影片能不能逐格處理；不行時說明原因（只有這種情況才用即時錄製）
let deadWhy = '', stall = 0; // 這次開啟頁面後，影片編碼器或解碼器曾經完全沒有回應（stall：試跑時就沒有回應，正式匯出時少等一點）
async function fastSupport(q = S.q) {
  if (/[?&]realtime=1/.test(location.search)) return { ok: false, why: '測試：強制即時錄製' };
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined' || typeof VideoDecoder === 'undefined' || !OACx) return { ok: false, why: '這個瀏覽器版本不支援逐格匯出' };
  try { await Promise.all([loadMedia(), loadScript('vendor/mp4-muxer.min.js?v=2')]); } catch (e) { return { ok: false, why: e.message }; } warmAac();
  if (deadWhy) return { ok: false, why: deadWhy };
  const [W, H] = outSize(q), vcfg = await encConfig(W, H, q); if (!vcfg) return { ok: false, why: encWhy.get(W + 'x' + H) || '這台裝置沒有 H.264 編碼器' };
  for (const c of clips) {
    if (!c.vd) { try { c.vd = await HLVD.open(c.file); } catch (e) { c.vd = null; } }
    if (!c.vd) return { ok: false, why: `「${c.name}」的格式無法逐格解碼` };
  }
  return { ok: true, vcfg };
}
// 原聲：20 秒一塊，用到才解碼（48 kHz），只留最近幾塊
const pcmCache = new Map();
async function voiceChunks(c) {
  let ch = null; try { ch = await aacChunks(c); } catch (e) { console.warn('抽取聲音軌失敗，改用整檔解碼', e); }
  const lead = ch && ch.length ? await adtsLead(48000) : 0;
  if (ch && ch.length) return ch.map((x, i) => ({ key: c.url + '#' + i, t0: x.t0, pre: x.pre - lead, dur: x.dur, get: async () => decodeAB(await x.blob.arrayBuffer(), 48000) }));
  if (await noAudioTrack(c)) return [];
  return [{ key: c.url, t0: 0, pre: 0, dur: Infinity, get: async () => { try { return await decodeAB(await c.file.arrayBuffer(), 48000); } catch (e) { return null; } } }]; // 沒有聲音軌時就是靜音
}
function pcmOf(ch) {
  let p = pcmCache.get(ch.key); if (p) { pcmCache.delete(ch.key); pcmCache.set(ch.key, p); return p; }
  p = ch.get(); p.catch(() => pcmCache.delete(ch.key)); pcmCache.set(ch.key, p); while (pcmCache.size > 6) pcmCache.delete(pcmCache.keys().next().value); return p;
}
// 音量曲線：pts=[[秒, 音量], …] 之間直線變化，截取從 b0 開始的這一塊
function gainCurve(g, pts, b0, b1) {
  const at = (t) => { let i = 0; while (i < pts.length && pts[i][0] <= t) i++; if (!i) return pts[0][1]; if (i >= pts.length) return pts[pts.length - 1][1]; const [t0, v0] = pts[i - 1], [t1, v1] = pts[i]; return t1 > t0 ? v0 + (v1 - v0) * (t - t0) / (t1 - t0) : v1; };
  g.setValueAtTime(at(b0), 0); for (const [t, v] of pts) if (t > b0 && t < b1) g.linearRampToValueAtTime(v, t - b0); g.linearRampToValueAtTime(at(b1), b1 - b0);
}
const CUT_FADE = .01; // 剪接處聲音淡入淡出 10 毫秒，避免爆音
// 加快或放慢的那一段：聲音變長變短，但音調不變（和預覽時瀏覽器的做法一樣）。x0～x1：這一段在成片的秒數；rt：總共幾倍速
async function stretched(j, sg, i, x0, x1, B0, B1, rt, oc) {
  const R = 48000, g0 = Math.round(x0 * R), b0 = Math.round(B0 * R), lo = Math.max(g0, b0), n = Math.min(Math.round(x1 * R), Math.round(B1 * R)) - lo; if (n <= 0) return null;
  const chs = await (j.voice[sg.c.url] ||= voiceChunks(sg.c)); if (!chs.length) return null; const base = Math.round(sg.s * R);
  const read = async (from, len) => {
    const L = new Float32Array(len), Q = new Float32Array(len), f = base + from, z = f + len;
    for (const ch of chs) { const o = Math.round((ch.t0 - ch.pre) * R), st = Math.round(ch.t0 * R); if (st >= z || (ch.t0 + ch.dur) * R <= f) continue; const buf = await pcmOf(ch); if (!buf) continue; const x = Math.max(f, st, o), y = Math.min(z, o + buf.length); if (y <= x) continue; L.set(buf.getChannelData(0).subarray(x - o, y - o), x - f); Q.set(buf.getChannelData(buf.numberOfChannels > 1 ? 1 : 0).subarray(x - o, y - o), x - f); }
    return [L, Q];
  };
  const m = j.ws ||= new Map(); let w = m.get(i); if (!w || w.pos !== lo - g0) { w = new HLStretch(read, (sg.e - sg.s) * R, rt); while (w.pos < lo - g0) await w.gen(Math.min(480000, lo - g0 - w.pos)); m.set(i, w); }
  w.read = read; const d = await w.gen(n), ab = oc.createBuffer(2, n, R); ab.copyToChannel(d[0], 0); ab.copyToChannel(d[1], 1); const nd = oc.createBufferSource(); nd.buffer = ab; nd.start((lo - b0) / R); return nd;
}
async function mixBlock(j, B0, B1) {
  const { st, sg: sgs, len: totalTL } = j, SRm = 48000, oc = new OACx(2, Math.max(1, Math.round((B1 - B0) * SRm)), SRm), sp = st.speed, T0 = B0 * sp, T1 = B1 * sp;
  const vg = oc.createGain(), lvl = st.pk?.on && st.pk.duck; vg.gain.value = st.mute ? 0 : st.orig; vg.connect(oc.destination);
  if (!st.mute && st.orig > 0) for (const [i, sg] of sgs.entries()) {
    const a = Math.max(T0, sg.t0), b = Math.min(T1, sg.t0 + segLen(sg)), rt = sp * sg.r, flat = Math.abs(rt - 1) < .001; if (b <= a) continue;
    const ss = sg.s + (a - sg.t0) * sg.r, se = sg.s + (b - sg.t0) * sg.r, when = (a - T0) / sp, p = sgs[i - 1], n = sgs[i + 1];
    const eg = oc.createGain(), x0 = sg.t0 / sp, x1 = (sg.t0 + segLen(sg)) / sp, f = Math.min(CUT_FADE, (x1 - x0) / 3);
    const jin = !flat || !(p && p.r === sg.r && p.c.url === sg.c.url && Math.abs(p.e - sg.s) < .02), jout = !flat || !(n && n.r === sg.r && n.c.url === sg.c.url && Math.abs(n.s - sg.e) < .02);
    const l = lvl && sg.c.vg || 1; gainCurve(eg.gain, [[x0, jin ? 0 : l], [x0 + f, l], [x1 - f, l], [x1, jout ? 0 : l]], B0, B1); eg.connect(vg);
    if (!flat) { const nd = await stretched(j, sg, i, x0, x1, B0, B1, rt, oc); if (nd) nd.connect(eg); continue; }
    for (const ch of await (j.voice[sg.c.url] ||= voiceChunks(sg.c))) {
      if (ch.t0 >= se || ch.t0 + ch.dur <= ss) continue; const buf = await pcmOf(ch); if (!buf) continue;
      const x = Math.max(ss, ch.t0, ch.t0 - ch.pre), y = Math.min(se, ch.t0 + buf.duration - ch.pre); if (y <= x) continue;
      const nd = oc.createBufferSource(); nd.buffer = buf; nd.connect(eg); nd.start(when + (x - ss), x - ch.t0 + ch.pre, y - x);
    }
  }
  const mb = j.music, end = totalTL / sp;
  if (mb && st.music.id) {
    const mg = oc.createGain(), d = musLen(st.music, mb); mg.connect(oc.destination);
    gainCurve(mg.gain, musicPts(st, end, j.duck), B0, B1);
    const off = st.music.offset + B0; if (st.music.loop || off < d) { const n = oc.createBufferSource(); n.buffer = mb; n.loop = st.music.loop; n.loopEnd = d; n.connect(mg); n.start(0, st.music.loop ? off % d : off); }
  }
  const sg2 = oc.createGain(); sg2.gain.value = st.sfxVol; sg2.connect(oc.destination);
  for (const [T, k, lv] of j.ev) { if (T < T0 - 3 || T >= T1) continue; const buf = sfxBufs.get(k) || await loadSfx(k); if (!buf) continue; const n = oc.createBufferSource(); n.buffer = buf; if (lv) { const g = oc.createGain(); g.gain.value = sfxAuto(buf, lv); n.connect(g); g.connect(sg2); } else n.connect(sg2); const w = (T - T0) / sp; if (w >= 0) n.start(w); else if (-w < buf.duration) n.start(0, -w); }
  const out = await oc.startRendering(); HLK.limiter(j.lim ||= {}, [out.getChannelData(0), out.getChannelData(1)], SRm); return out;
}
/* 聲音編碼：每台裝置都先用自己的 AAC 編碼器（背景執行緒，和畫面同時進行），聲音和畫面才會對齊、格式也一定正確。
   不優先用瀏覽器內建的：Safari 內建的會給錯誤的聲音設定（WebKit 302253），照著寫進 MP4 成片就沒有聲音；各系統內建的開頭延遲也不一樣。內建的只在自己的載不進來時當備援 */
const aacCfg = () => ({ decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: 48000, description: new Uint8Array([0x11, 0x90]) } }); // AAC-LC、48 kHz、雙聲道
let aacIdle = null, aacId = 0;
function aacWorker() {
  const w = new Worker('aac-enc.js?v=3', { type: 'module' }); w.up = new Promise((r, x) => { w.onmessage = (e) => (e.data.type === 'loaded' ? r() : x(new Error(e.data.message))); w.onerror = (e) => x(new Error(e.message || '無法載入')); });
  w.up.catch(() => { w.dead = true; if (aacIdle === w) aacIdle = null; w.terminate(); }); w.postMessage({ type: 'load' }); return w;
}
// 影片一選好就先準備好一個，之後斷網也能匯出
const warmAac = () => { if (lsGet('hl:aenc') === 'native') return; aacIdle ||= aacWorker(); return aacIdle.up.catch(() => {}); };
async function audioEnc(j, muxer) {
  const cfg = { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }; let ok = false; if (typeof AudioEncoder !== 'undefined') try { ok = (await AudioEncoder.isConfigSupported(cfg)).supported; } catch (e) {} j.aenc = ok;
  if (!ok || lsGet('hl:aenc') !== 'native') try { return await ownAac(j, muxer); } catch (e) { if (!ok) throw e; console.warn('聲音編碼器載入失敗，改用瀏覽器內建的', e); }
  const enc = new AudioEncoder({ output: (ch, meta) => { try { if (meta?.decoderConfig && WK) muxer.setAudioPriming(2112, j.dur); muxer.addAudioChunk(ch, meta?.decoderConfig ? aacCfg() : undefined); } catch (e) { j.err = j.err || e; } }, error: (e) => { lsSet('hl:aenc', null); j.err = j.err || Object.assign(e, { retry: 1 }); } }); enc.configure(cfg);
  return { label: 'AAC', native: 1, push(b, t) { const n = b.length, data = new Float32Array(n * 2); data.set(b.getChannelData(0), 0); data.set(b.getChannelData(1), n); const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(t * 1e6), data }); enc.encode(ad); ad.close(); }, end: () => enc.flush(), close: () => { try { if (enc.state !== 'closed') enc.close(); } catch (e) {} } };
}
async function ownAac(j, muxer) {
  const w = aacIdle || aacWorker(), wait = new Map(); aacIdle = null; await w.up; let n = 0;
  const fail = (m) => { const e = Object.assign(new Error('聲音編碼失敗：' + m), { retry: 1 }); w.dead = true; if (j.aenc) lsSet('hl:aenc', 'native'); wait.forEach((p) => p.rej(e)); wait.clear(); j.err = j.err || e; };
  w.onerror = (e) => fail(e.message || '中斷'); w.onmessage = (e) => {
    const m = e.data; if (m.type === 'error') return fail(m.message); const p = wait.get(m.id); if (!p) return; wait.delete(m.id); if (!n) muxer.setAudioPriming(m.delay, j.dur); // 對不上的是上一次取消的匯出留下的
    let o = 0; try { for (const s of m.sizes) { muxer.addAudioChunkRaw(m.data.subarray(o, o + s), 'key', n * 1024 / 48000 * 1e6, 1024 / 48000 * 1e6, n ? undefined : aacCfg()); o += s; n++; } p.res(); } catch (x) { p.rej(x); }
  };
  const ask = (m, t) => new Promise((res, rej) => { m.id = ++aacId; wait.set(m.id, { res, rej }); w.postMessage(m, t || []); });
  w.postMessage({ type: 'init', rate: 48000, bitrate: 128000 });
  return { label: 'AAC', push(b) { const l = b.getChannelData(0).slice(), r = b.getChannelData(1).slice(); return ask({ type: 'pcm', l, r }, [l.buffer, r.buffer]); }, end: () => ask({ type: 'end' }), close: () => { wait.clear(); if (w.dead || j.hungAud || aacIdle) w.terminate(); else { w.postMessage({ type: 'stop' }); aacIdle = w; } } };
}
// 匯出檔放哪裡：優先寫進瀏覽器的私有檔案空間（背景執行緒寫入，長影片不佔記憶體）；不支援或空間不足就放記憶體
async function makeFile(size, mem) {
  if (!mem) try {
    const e = await navigator.storage.estimate(); if (e.quota && e.quota - e.usage < size * 1.3) throw new Error('空間不足');
    const name = Date.now().toString(36) + uid() + '.mp4', w = new Worker('opfs.js?v=1'); let up, down, bad; const ready = new Promise((r, x) => { up = r; bad = x; }), closed = new Promise((r) => { down = r; }); const f = { err: null };
    w.onmessage = (e) => { const m = e.data; if (m.type === 'ready') up(); else if (m.type === 'closed') down(); else { f.err = new Error(m.message); bad(f.err); down(); } }; w.onerror = (e) => { f.err = new Error(e.message || '無法寫入'); bad(f.err); down(); };
    w.postMessage({ type: 'open', name }); await Promise.race([ready, new Promise((_, x) => setTimeout(() => x(new Error('逾時')), 4000))]).catch((e) => { w.terminate(); throw e; });
    f.write = (data, at) => { if (f.err) throw f.err; w.postMessage({ type: 'write', data, at }, [data.buffer]); };
    f.close = async () => { w.postMessage({ type: 'close' }); await closed; w.terminate(); if (f.err) throw f.err; const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('exports'); return ablob(await (await d.getFileHandle(name)).getFile()); };
    f.abort = () => { w.postMessage({ type: 'abort' }); setTimeout(() => w.terminate(), 1500); }; f.name = name; return f;
  } catch (e) { console.info('匯出檔改放記憶體：', e.message || e); }
  const head = new Uint8Array(FCH), parts = []; let hn = 0;
  return { err: null, name: '', write(data, at) { if (at < FCH) { head.set(data, at); hn = Math.max(hn, at + data.length); } else parts.push([at, new Blob([data])]); }, close: async () => new Blob([head.slice(0, hn), ...parts.sort((a, b) => a[0] - b[0]).map((x) => x[1])], { type: 'video/mp4' }), abort() { parts.length = 0; } };
}
const FCH = 8 << 20;
let job = null, bgT = 0; const jobHooks = [];
const jobEvt = (j) => jobHooks.forEach((f) => { try { f(j); } catch (e) { console.error(e); } });
const fpsKey = (q) => 'hl:fps2_' + q; // 畫法改版時換名稱，讓每台裝置重新量一次
/* 匯出途中整頁被系統關掉（多半是手機記憶體不足）：開始時記下來、做完清掉，下次開啟還留著就是上次沒做完 → 一天內不在背景匯出；
   當時是用顯示卡合成的，也先改用原本的畫法，發生兩次就一直用原本的。用瀏覽器的鎖分辨「另一個分頁正在匯出」和「上次沒做完」 */
const LOCK = 'hl:exp:' + uid(), held = new Set(), in24h = (k) => Date.now() - (+lsGet(k) || 0) < 864e5;
const others = async () => { try { return (await navigator.locks.query()).held.some((x) => x.name.startsWith('hl:exp:') && x.name !== LOCK); } catch (e) { return false; } };
function guard(k) {
  let free; const p = new Promise((r) => { free = r; }); try { navigator.locks.request(LOCK, { mode: 'shared' }, () => p).catch(() => {}); } catch (e) {}
  held.add(k); lsSet(k, 'run'); return () => { free(); held.delete(k); lsSet(k, null); };
}
const gxLost = () => { const n = (+lsGet('hl:gxlost') || 0) + 1; lsSet('hl:gxlost', n); if (n > 1) { lsSet('hl:gx', 'no'); lsSet('hl:path', 'd'); } };
const crashed = (async () => {
  const bg = lsGet('hl:bgexp'), gx = lsGet('hl:gxrun'); if (bg === 'bad') lsSet('hl:bgexp', null); if ((bg !== 'run' && gx !== 'run') || await others()) return;
  if (bg === 'run') { lsSet('hl:bgexp', null); lsSet('hl:bgoff', Date.now()); }
  if (gx === 'run') { lsSet('hl:gxrun', null); lsSet('hl:gxoff', Date.now()); lsSet('hl:path', null); for (const q of [1080, 720, 540, 360]) lsSet(fpsKey(q), null); gxLost(); }
})();
addEventListener('pagehide', () => { for (const k of held) lsSet(k, null); });
if (lsGet('hl:ua') !== navigator.userAgent) { for (const k of ['path', 'gx', 'gxok', 'gxlost', 'gxoff', 'aenc', 'enc', 'benchn', 'benchv']) lsSet('hl:' + k, null); lsSet('hl:ua', navigator.userAgent); } // 瀏覽器更新後重新挑一次最快的畫法
// 匯出中的剩餘秒數：剛開始只做了幾格，碰到第一次載入的停頓會差十倍；所以先以這台裝置量過的速度（prior）為底，做得越多越照實際速度。沒量過就等 2.5 秒再說
const etaSec = (done, left, el, prior) => (prior > 0 ? left * (el + 120 / prior) / (done + 120) + .5 : el > 2.5 || done > 120 ? left * el / done + .5 : null);
// 預估匯出要幾秒：用這台裝置上次的實際速度；沒有紀錄回傳 null
// 比目前快一級的畫質，和大約剩下幾成時間（實測：1080p → 720p 約 0.6，720p → 540p 約 0.67）
const FASTER = { 1080: [720, .6, '在手機上看差別不大'], 720: [540, .67, '畫質會差一點，適合先看效果或傳訊息'] };
const exportEta = (q = S.q, sec = total / S.speed) => { const f = +lsGet(fpsKey(q)); return f > 0 ? sec * FPS / f + 1 : null; };
/* 建立並執行一個匯出工作。opt.bg：背景先做；opt.bench：只試跑幾格量速度。
   j：{ state:'run'|'done'|'fail'|'cancel', p, eta, fps, blob, W, H, dur, took, label, why } */
const clipKey = () => clips.map((c) => c.key || c.url).join('|'); let ownPath = { key: '', path: '' }; // 這組影片專用的畫法（例如 HDR 影片在顯示卡合成後顏色不同），不影響之後的影片
const pathFor = () => { const p = (ownPath.key === clipKey() ? ownPath.path : lsGet('hl:path')) || 'w'; return p === 'g' && in24h('hl:gxoff') ? 'd' : p; };
function startJob(q = S.q, opt = {}) {
  const st = JSON.parse(JSON.stringify({ ...S, q })), map = new Map(), cl = clips.map((c) => { const x = { ...c, cuts: c.cuts.map((y) => ({ ...y })), thumbs: [] }; map.set(c, x); return x; }), t = timeline(cl, st), [W, H] = outSize(q);
  if (opt.bench) { if (st.filter === 'none') st.filter = 'bright'; st.fx.kenburns = true; } // 試跑時加上常見的濾鏡和推近，估的時間才準
  const cv2 = mkCanvas(), ba2 = mkCanvas(), wk2 = mkCanvas(), rd = needRead(st); const path = opt.path || pathFor(); cv2._direct = path !== 'w'; cv2._gx = path === 'g' ? window.HLGL?.mix()?.start(W, H) : null; cv2.width = W; cv2.height = H; wk2._read = rd;
  const j = { id: uid(), sig: exportSig(), q, W, H, path, st, sg: t.segs, len: t.total, dur: t.total / st.speed, music: musicBuf, voice: {}, state: 'run', p: 0, eta: null, fps: 0, bg: !!opt.bg, bench: opt.bench || 0, from: opt.from || 0, gx: cv2._gx, nochk: opt.nochk, t0: performance.now(), mem: !!opt.mem, reaud: opt.reaud, reenc: opt.reenc, again: opt.again, blob: null, err: null, stop: false };
  j.v = [st, cl, t.segs, t.bounds, t.vtotal, t.total, 0, 0, false, null, new Map(), true, false, 'clips', null, null, '', -1, null, -1, false, cv2, cv2.getContext('2d', cv2._gx && !FILTER_OK ? { willReadFrequently: true } : undefined), wk2, wk2.getContext('2d', rd ? { willReadFrequently: true } : undefined), ba2, ba2.getContext('2d'), outroImg, musicBuf];
  j.ev = inside(j, () => sfxEvents()); j.duck = st.pk.on && st.pk.duck ? inside(j, () => pkPlan().duck) : null; j.cancel = () => { if (j.state === 'run') { j.stop = true; j.wake?.(); setTimeout(() => j.kill?.(new Error('cancel')), 2500); } };
  const rel = cv2._gx ? guard('hl:gxrun') : null; j.done = runJob(j).then((r) => { j.state = 'done'; j.p = 1; j.eta = 0; Object.assign(j, r); }, (e) => { j.state = e?.message === 'cancel' ? 'cancel' : 'fail'; j.why = e?.message || String(e); j.error = e; if (j.state === 'fail' && !e?.unsupported) console.error('匯出失敗', e, e?.cause || ''); }).then(() => { rel?.(); j.took = (performance.now() - j.t0) / 1000; if (!j.bench) jobEvt(j); return j; });
  return j;
}
async function runJob(j) {
  const { W, H, st, dur } = j, prior = +lsGet(fpsKey(j.q)) || 0, sup = await Promise.race([fastSupport(j.q), new Promise((_, x) => { j.kill = x; })]); if (j.stop) throw new Error('cancel'); if (!sup.ok) throw Object.assign(new Error(sup.why), { unsupported: 1 });
  inside(j, () => clips.forEach((c) => { c.vd = c.vd || HLVD_OF(c); }));
  const N = j.bench ? Math.min(j.bench, Math.round((dur - j.from) * FPS)) : Math.max(1, Math.round(dur * FPS)), sp = st.speed, stopped = () => { if (j.stop) throw new Error('cancel'); if (j.err) throw j.err; if (file?.err) throw Object.assign(file.err, { retry: 'mem' }); if (j.gx?.lost()) throw Object.assign(new Error('顯示卡中途停止'), { retry: 'gl' }); };
  let file = null, muxer = null, aud = null, vt = 0, idle = 0, got = 0;
  // 編碼器或解碼器沒有任何回應時不能一直等：連續 20 秒（試跑 8 秒）沒有進展就停下來，改用其他方式。頁面在背景時不計時
  // tm：等解碼、畫面、等編碼、等聲音各花了幾毫秒（?perf=1 會顯示）
  let hang = null, at0 = 'enc'; const alive = () => { idle = 0; }, tm = j.tm = { dec: 0, draw: 0, enc: 0, aud: 0 }, live = (p, w) => new Promise((res, rej) => { const t = performance.now(), end = (f) => (x) => { tm[w] += performance.now() - t; f(x); }; at0 = w; hang = rej; p.then(end(res), end(rej)); }); j.kill = (e) => { j.err = j.err || e; hang?.(e); j.wake(); }; j.wake = () => {};
  const watch = setInterval(() => {
    if (document.hidden || ++idle < (j.bench ? 8 : stall ? 10 : 20)) return; const w = { dec: '影片解碼器', enc: '影片編碼器', aud: '聲音編碼器' }[at0], e = new Error(got ? `匯出到一半，${w}沒有回應` : `這台裝置的${w}沒有回應`);
    if (at0 === 'aud' && !j.reaud) { j.hungAud = 1; lsSet('hl:aenc', j.aenc && !aud?.native ? 'native' : null); e.retry = 'aud'; } else if (at0 === 'enc' && !got && !j.bench && !j.reenc) { encDrop(sup.vcfg); e.retry = 'enc'; } else if (got && at0 !== 'aud' && !j.bench && !j.again) e.retry = 'again'; else { e.unsupported = 1; if (at0 === 'enc' && (j.bench || !got)) encDrop(sup.vcfg); if (j.bench) stall = 1; else if (!got) deadWhy = e.message; }
    j.kill(e);
  }, 1000);
  if (!j.bench) {
    file = await makeFile(dur * (sup.vcfg.bitrate + 128000) / 8, j.mem);
    muxer = new Mp4Muxer.Muxer({ target: new Mp4Muxer.StreamTarget({ onData: (d, at) => file.write(d.slice(), at), chunked: true, chunkSize: FCH }), video: { codec: 'avc', width: W, height: H, frameRate: FPS }, audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 }, fastStart: { expectedVideoChunks: N, expectedAudioChunks: Math.ceil(dur * 48000 / 1024) + 12 }, firstTimestampBehavior: 'offset' });
  }
  const venc = new VideoEncoder({ output: (ch, meta) => { got++; alive(); try { muxer?.addVideoChunk(ch, meta); } catch (e) { j.err = j.err || e; } }, error: (e) => { j.err = j.err || Object.assign(new Error('影片編碼器中途出錯'), { cause: e }); } }); venc.configure(sup.vcfg);
  const vq = 'ondequeue' in venc, vroom = () => new Promise((r) => { if (vq) venc.addEventListener('dequeue', r, { once: true }); else setTimeout(r, 3); });
  let gen = null, genClip = null, cur = null, nxt = null, last = -1, outro = false; const wakes = []; j.wake = () => { while (wakes.length) wakes.shift()(); }; await HLBr.ready(st.br); const br = st.br.length ? inside(j, () => HLBr.jobStart()) : null;
  const closeGen = async () => { if (cur) { cur.close(); cur = null; } if (nxt) { nxt.close(); nxt = null; } if (gen) { const g = gen; gen = null; try { await Promise.race([g.return(), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {} } genClip = null; };
  // 聲音：10 秒一塊，和畫面同時進行，最多超前 20 秒
  const audio = j.bench ? null : (async () => {
    aud = await audioEnc(j, muxer); for (let b0 = 0; b0 < dur - 1e-6; b0 += 10) { while (!j.stop && !j.err && b0 > vt + 20) await new Promise((r) => wakes.push(r)); if (j.stop || j.err) return; const b1 = Math.min(dur, b0 + 10); await aud.push(await mixBlock(j, b0, b1), b0); alive(); }
    await aud.end(); alive();
  })(); audio?.catch((e) => { j.err = j.err || e; });
  let t0 = 0, slice = performance.now(), hook = 0, used = N;
  try {
    for (let k = 0; k < N; k++) {
      // 前幾格要暖機，不列入速度計算；試跑時還要等前幾格真的編完，剛開始的準備時間（建立編碼器、顯示卡編譯程式）才不會算進去
      stopped(); if (k === 10) { if (j.bench) { await live(venc.flush(), 'enc'); stopped(); } t0 = performance.now(); }
      const outT = j.from + k / FPS, T = Math.min(j.len - 1e-4, outT * sp); vt = outT;
      const at = inside(j, () => { pos = T; return isOutroAt(T) ? null : toSrc(T); });
      if (!at) {
        if (!outro) { outro = true; inside(j, () => { if (work._skip && cur) { frameOverride = { img: cur, rot: genClip.vd.rot }; lastWorkKey = ''; drawWork(); } if (bounds.length && last >= 0) transCache.set(vtotal.toFixed(2), copyCanvas(baseC)); outroBg = copyCanvas(work); frameOverride = null; exportSt = null; inOutro = true; }); await closeGen(); }
      } else {
        if (at.i !== last) {
          const prev = j.sg[last]; inside(j, () => { const b = bounds.find((x) => Math.abs(x - at.sg.t0) < .01); if (last >= 0 && b != null) transCache.set(b.toFixed(2), copyCanvas(baseC)); curSeg = at.i; setWork(); });
          // 同一支影片往後的區間用同一個解碼器往下讀；換影片或往回跳才重開
          if (!gen || genClip.url !== at.c.url || (prev && at.sg.s < prev.e - .01)) {
            await closeGen(); genClip = at.c; const rs = [[at.sg.s, at.sg.e]]; for (let i = at.i + 1; i < j.sg.length && j.sg[i].c.url === at.c.url && j.sg[i].s >= rs[rs.length - 1][1] - .01; i++) rs.push([j.sg[i].s, j.sg[i].e]);
            gen = HLVD.frames(at.c.vd, rs);
          }
          last = at.i;
        }
        const s0 = at.st + .5 / FPS * sp * at.sg.r; // 取「時間不晚於目前來源時間」的最新一格
        if (!cur) { const x = await live(gen.next(), 'dec'); cur = x.done ? null : x.value; }
        while (true) { if (!nxt) { const x = await live(gen.next(), 'dec'); nxt = x.done ? null : x.value; } if (nxt && nxt.timestamp / 1e6 <= s0) { if (cur) cur.close(); cur = nxt; nxt = null; } else break; }
        stopped();
      }
      const bf = br?.list.length && at ? await HLBr.jobStep(br, T, .5 / FPS) : null;
      const td = performance.now(), vf = inside(j, () => {
        brFrames = bf || new Map(); if (at && cur) { frameOverride = { img: cur, rot: at.c.vd.rot }; exportSt = at.st; }
        const g = cv._gx; lastWorkKey = ''; try { render(); if (g) { if (!g.hit) g.full(cv); else if (!j.nochk && (j.bench ? k === 3 : k === 0 || k === 45 || k % 900 === 150)) sameGX(g); } } finally { brFrames = null; GX = null; }
        try { return new VideoFrame(g ? g.canvas : cv, { timestamp: Math.round(outT * 1e6), duration: Math.round(1e6 / FPS) }); } catch (e) { throw Object.assign(new Error('瀏覽器讀不到畫面內容，可能是記憶體不足'), { cause: e, unsupported: 1, retry: 'gl', cant: 1 }); }
      });
      venc.encode(vf, { keyFrame: k % (FPS * 2) === 0 }); vf.close(); alive(); tm.draw += performance.now() - td;
      while (venc.encodeQueueSize > 8 && !j.err && !j.stop) await live(vroom(), 'enc');
      if (k % 30 === 0) j.wake();
      const n = performance.now();
      if (n - slice > (playing ? 14 : 25)) { await tick(); slice = performance.now(); } // 邊播預覽邊匯出：每 14 毫秒讓一次，預覽照樣會動
      if (n - hook > 200 && k > 12) { hook = n; j.p = (k + 1) / N; j.fps = (k - 10) / Math.max(.001, (n - t0) / 1000); j.eta = etaSec(k - 10, N - k, (n - t0) / 1000, prior); if (!j.bench) jobEvt(j); }
      if (j.bench && k > 15 && n - t0 > 800) { used = k + 1; break; } // 試跑最多不到 1 秒
    }
    vt = Infinity; j.wake(); await live(venc.flush(), 'enc'); stopped(); j.fps = Math.max(1, used - 10) / Math.max(.001, (performance.now() - (t0 || j.t0)) / 1000);
    if (j.bench) return {};
    await live(audio, 'aud'); stopped(); muxer.finalize(); const blob = await file.close(); if (!blob.size) throw new Error('匯出的檔案是空的');
    if (N > 60) { lsSet(fpsKey(j.q), j.fps.toFixed(1)); lsSet('hl:real_' + j.q, 1); }
    return { blob, label: `MP4（H.264＋${aud.label}）`, file: file.name };
  } catch (x) {
    file?.abort(); if (j.stop) throw new Error('cancel'); let e = j.err && !x.retry && !x.unsupported ? j.err : x; // 編碼器出錯後會自己關掉，接著的「已經關閉」不是真正的原因
    if (e instanceof DOMException) e = Object.assign(new Error(venc.state !== 'closed' && at0 === 'dec' ? '影片解碼器中途出錯' : '影片編碼器中途出錯'), { cause: e });
    // 編碼器或解碼器回報錯誤（例如匯出途中切到別的 App，系統把它收走）：從頭再做一次；還是不行、而且一格都沒有編出來，就換編碼設定
    if (!j.bench && !e.retry && !e.unsupported) { if (!j.again) e.retry = 'again'; else if (!got && !j.reenc) { encDrop(sup.vcfg); e.retry = 'enc'; } }
    throw e;
  }
  finally {
    clearInterval(watch); j.kill = null; vt = Infinity; j.wake(); cv2Rest(j); await closeGen(); if (br) await HLBr.jobEnd(br); try { if (venc.state !== 'closed') venc.close(); } catch (e) {} if (j.stop || j.err) await Promise.race([audio?.catch(() => {}), new Promise((r) => setTimeout(r, 3000))]); aud?.close(); j.v = null; j.voice = null; j.music = null;
  }
}
// 顯示卡合成做完一次就把大張貼圖放掉
function cv2Rest(j) { try { inside(j, () => cv._gx?.rest()); } catch (e) {} }
/* 核對顯示卡合成：同一格再用原本的畫法畫一次，兩張都縮成 36×64 格的平均顏色來比。差太多（顯示卡或驅動程式有問題、HDR 影片顏色不同）就改用原本的畫法重做
   顯示卡那張直接從顯示卡讀回來，不經過一般畫布；原本的畫法在這台裝置讀不到時（記憶體不足）沒辦法比，就看 gxProof 有沒有過。只多畫這幾格，不影響速度 */
function cells(d, W, H, flip) {
  const o = new Float32Array(36 * 64 * 3), n = new Uint16Array(36 * 64), st = Math.max(2, Math.round(W / 216));
  for (let y = st >> 1; y < H; y += st) { const r = (flip ? H - 1 - y : y) * W * 4, cy = (y * 64 / H | 0) * 36; for (let x = st >> 1; x < W; x += st) { const i = r + x * 4, c = cy + (x * 36 / W | 0); o[c * 3] += d[i]; o[c * 3 + 1] += d[i + 1]; o[c * 3 + 2] += d[i + 2]; n[c]++; } }
  for (let c = 0; c < n.length; c++) for (let k = 0; k < 3; k++) o[c * 3 + k] /= n[c] || 1; return o;
}
function sameGX(g) {
  const W = cv.width, H = cv.height, a = cells(g.read(), W, H, true); let b = null, d = 0;
  cv._gx = null; GX = null; try { lastWorkKey = ''; render(); b = cells(ctx.getImageData(0, 0, W, H).data, W, H); } catch (e) { if (!g.unsure++) console.warn('原本的畫法讀不到，沒辦法比對', e); } finally { cv._gx = g; }
  if (g.lost()) throw Object.assign(new Error('顯示卡中途停止'), { retry: 'gl' });
  if (!b) { if (a.every((v) => v < 2)) throw Object.assign(new Error('顯示卡合成的畫面是黑的'), { retry: 'gl', bad: 1 }); return; }
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); d /= a.length; g.diff = Math.max(g.diff, d);
  if (d > 6) throw Object.assign(new Error(`顯示卡合成的畫面和原本不一致（差 ${d.toFixed(1)}）`), { retry: 'gl', bad: 1 });
}
const HLVD_OF = (c) => clipReg.get(c.id)?.vd || clips.find((x) => x.url === c.url && x.vd)?.vd || null;
// 執行到成功為止：內建聲音編碼器失敗 → 換備援編碼器；做到一半突然沒有回應（手機記憶體不足時系統會重開圖形程序）→ 從頭再做；檔案空間不足 → 改放記憶體；顯示卡合成出問題 → 改用一般畫布（畫面不對：這支影片都改用；中斷過兩次：這台裝置之後都改用）。各重試一次
let expSeq = 0, expHalt = 0; // 按停止時，「還在等試跑、還沒建立」的匯出也要一起停，不然停了之後又自己開始
function stopJob() { expHalt = expSeq; if (job?.state === 'run') job.cancel(); }
async function exportJob(q, opt = {}) {
  const my = ++expSeq, halted = () => my <= expHalt, none = { state: 'cancel', why: 'cancel' };
  if (benching) await benching; if (halted()) return none; if (opt.bg) q = S.q; // 量速度的試跑還沒結束（最多幾秒），等它做完；期間可能換了畫質
  if (job && job.state === 'run') { if (!job.stop && job.sig === exportSig() && job.q === q) { job.bg = job.bg && !!opt.bg; return job.done; } job.cancel(); await job.done; if (halted()) return none; }
  const rel = guard('hl:bgexp'), tried = new Set(); let j;
  try {
    for (let k = 0; k < 5; k++) {
      j = job = startJob(q, opt); jobEvt(j); await j.done; if (j.state !== 'fail' || !j.error?.retry) break; tried.add(j.path); if (j.error.retry === 'mem') opt = { ...opt, mem: true }; if (j.error.retry === 'aud') opt = { ...opt, reaud: 1 }; if (j.error.retry === 'enc') opt = { ...opt, reenc: 1 }; if (j.error.retry === 'again') { opt = { ...opt, again: 1 }; while (IS_MOBILE && document.hidden && !halted()) await new Promise((r) => { document.addEventListener('visibilitychange', r, { once: true }); setTimeout(r, 1000); }); } // 手機在背景重做也會失敗，等頁面回到前景
      if (j.error.retry === 'gl') {
        if (j.error.bad) ownPath = { key: clipKey(), path: 'd' }; else if (j.path === 'g') gxLost();
        const next = !tried.has('d') ? 'd' : !tried.has('g') && j.error.cant && lsGet('hl:gx') !== 'no' && await gxProof(q) ? 'g' : ''; if (!next) { if (tried.size > 1) { j.error.unsupported = 1; j.why = '瀏覽器讀不到畫面內容，可能是記憶體不足'; jobEvt(j); } break; } opt = { ...opt, path: next }; // 每一種畫法都不行：說明原因，改提供即時錄製
      }
      if (halted()) { j.state = 'cancel'; jobEvt(j); break; } // 重試之前剛好按了停止
    }
  } finally { rel(); }
  if (j.state === 'done') { sweepExports(j.file); if (j.path === 'g' && tried.has('d')) lsSet('hl:path', 'g'); } return j;
}
// 只留最近兩個匯出檔，其他的清掉
async function sweepExports(keep) {
  try { const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('exports'), names = []; for await (const [n] of d.entries()) names.push(n); names.sort(); for (const n of names.slice(0, -2)) if (n !== keep) await d.removeEntry(n).catch(() => {}); } catch (e) {}
}
// 量一下這台裝置的匯出速度（試跑 45 格，不存檔），用來在開始前告訴使用者大約要多久
// 幾種畫法各試跑一次（中間畫布、直接畫到成片、全部在顯示卡合成），之後用比較快的那一種
let benching = null;
function benchExport(q = S.q) { return benching || (benching = benchRun(q).finally(() => { benching = null; })); }
async function benchRun(q) {
  if (job?.state === 'run') return job.fps || null; await crashed; const off = in24h('hl:gxoff'), n = +lsGet('hl:benchn') || 0, top = { w: 0, d: 0, g: 0 }, now = {}; let bad = false; // top：這台裝置量過最快的；now：這支影片這次真的跑得完的
  try { const o = JSON.parse(lsGet('hl:benchv') || '{}'); if (o.q === q) for (const x in top) top[x] = +o[x] || 0; } catch (e) {}
  const run = async (path) => { if (stall) return; const j = startJob(q, { bench: 45, path }); await j.done; if (j.error?.bad) bad = true; if (j.state === 'done') { now[path] = 1; top[path] = Math.max(top[path], j.fps); } }, canG = () => lsGet('hl:gx') !== 'no' && !off && !bad && !!window.HLGL?.mix();
  // 這台裝置第一次使用：編碼器、顯示卡和程式都還在暖機，第一次量到的會偏低、選錯畫法（實測過 135 秒和 64 秒的差別）。沒有明顯分出快慢（差兩倍）就趁暖機後再量，取快的
  // 後面找臉和匯出都在等，所以顯示卡合成沒有輸的話，先不量「直接畫」，留到第二支影片再量
  const unsure = () => canG() && top.g < top.w * 2;
  if (!n && canG()) { await run('g'); await run('w'); if (unsure()) { await run('g'); if (unsure()) await run('w'); } if (!canG() || top.g <= top.w * .9) await run('d'); } else { await run('w'); await run('d'); if (canG()) await run('g'); }
  for (const x in top) if (!now[x]) top[x] = 0;
  // 差不多快就選顯示卡合成：試跑很短、誤差大，而且正式匯出時還要同時播預覽，一般畫法吃處理器會變慢（實測試跑都是 67～68 格，正式匯出 52 格和 84 格）
  const old = Math.max(top.w, top.d), gx = off || bad || lsGet('hl:gx') === 'no' ? 0 : top.g, g = gx > old * .9 && await gxProof(q); HLApp.paths = { ...top }; if (g === false && gx > old * .9) lsSet('hl:gx', 'no'); // 真的畫得不一樣才記住；逾時或出錯可能只是一時忙不過來
  const best = g ? gx : old, pick = g ? 'g' : top.d > top.w * 1.05 ? 'd' : 'w'; if (!best) return null; if (bad || off) ownPath = { key: clipKey(), path: pick }; // 只有這支影片不適合時不記下來，下一支重新挑
  const was = lsGet('hl:path'); if (lsGet('hl:gx') !== 'no' || !off) lsSet('hl:path', bad || off ? null : pick); if (!bad && !off) { lsSet('hl:benchn', n + 1); lsSet('hl:benchv', JSON.stringify({ q, ...top })); }
  if (was !== pick || !lsGet('hl:real_' + q)) lsSet(fpsKey(q), best.toFixed(1)); return +lsGet(fpsKey(q)); // 已經有實際匯出的速度就不用試跑的數字蓋掉
}
/* 用顯示卡合成之前的最後一關：同一組色塊分別用一般畫布和顯示卡畫布編碼，再解碼回來，逐格比對方向、順序和顏色
   （畫布上看起來對，不代表編碼器拿到的是對的，例如上下顛倒或慢了一格）。每種瀏覽器版本測一次就好 */
async function gxProof(q) {
  if (lsGet('hl:gxok')) return true; const [W, H] = outSize(q), N = 6, col = ['#c83c3c', '#3caa50', '#4664c8', '#e6e6e6', '#303030', '#808080'], sup = await fastSupport(q), g = window.HLGL?.mix()?.start(W, H); if (!sup.ok || !g) return null;
  const lay = (i, box) => col.forEach((_, k) => box(k % 2 * W / 2, (k >> 1) * H / 3, W / 2, H / 3, col[(k + i) % N])), lim = (p) => Promise.race([p, new Promise((_, x) => setTimeout(x, 5000, new Error('逾時')))]);
  const pass = async (cnv, draw) => {
    const out = [], part = [], s = Object.assign(document.createElement('canvas'), { width: 20, height: 30 }).getContext('2d', { willReadFrequently: true }); let dc = null, bad = null;
    const enc = new VideoEncoder({ output: (c, m) => { dc ||= m?.decoderConfig; part.push(c); }, error: (e) => { bad = e; } }), dec = new VideoDecoder({ output: (f) => { s.drawImage(f, 0, 0, 20, 30); f.close(); const d = s.getImageData(0, 0, 20, 30).data; out.push(col.flatMap((_, k) => { const o = ((5 + (k >> 1) * 10) * 20 + 5 + k % 2 * 10) * 4; return [d[o], d[o + 1], d[o + 2]]; })); }, error: (e) => { bad = e; } });
    try {
      enc.configure(sup.vcfg); for (let i = 0; i < N; i++) { draw(i); const f = new VideoFrame(cnv, { timestamp: i * 33333, duration: 33333 }); enc.encode(f, { keyFrame: !i }); f.close(); }
      await lim(enc.flush()); if (bad) throw bad; dec.configure(dc); part.forEach((c) => dec.decode(c)); await lim(dec.flush()); if (bad) throw bad; return out;
    } finally { for (const c of [enc, dec]) try { if (c.state !== 'closed') c.close(); } catch (e) {} }
  };
  const rel = guard('hl:gxrun');
  try {
    const c2 = mkCanvas(); c2.width = W; c2.height = H; const x = c2.getContext('2d', { willReadFrequently: true });
    const a = await pass(c2, (i) => lay(i, (l, t, w, h, c) => { x.fillStyle = c; x.fillRect(l, t, w, h); })), b = await pass(g.canvas, (i) => lay(i, (l, t, w, h, c) => g.box(l, t, w, h, c)));
    const d = a.length === N && b.length === N ? Math.max(...a.flatMap((r, i) => r.map((v, k) => Math.abs(v - b[i][k])))) : 999; HLApp.gxDiff = d; if (d > 12) { console.warn('顯示卡合成編碼後和原本不一致', d); return false; } lsSet('hl:gxok', 1); return true;
  } catch (e) { console.warn('顯示卡合成核對失敗', e); HLApp.gxDiff = String(e.message || e); return null; } finally { rel(); g.rest(); }
}
// ---- 背景先匯出：停下操作 2 秒後開始；設定改了就取消重做 ----
let bgWhy = '';
async function bgAllowed() {
  if (!clips.length || proUsed().length) { bgWhy = ''; return false; }
  await crashed; if (in24h('hl:bgoff')) { bgWhy = '上次匯出途中頁面被系統關閉，一天內先改成按「匯出」才開始；如果又發生，請改選 720p'; return false; }
  if (await others()) { bgWhy = '另一個分頁正在匯出，這裡按「匯出」才開始'; return false; }
  if (navigator.deviceMemory && navigator.deviceMemory < 4) { bgWhy = '這台裝置記憶體較小，按「匯出」才開始'; return false; }
  try { const b = await navigator.getBattery?.(); if (b && !b.charging && b.level < .2) { bgWhy = '電量低於 20%，先不在背景匯出；按「匯出」才開始'; return false; } } catch (e) {}
  bgWhy = ''; return true;
}
const bgOn = () => !!(S.auto?.done || expOnce); let expOnce = false;
function bgSoon(ms = 2000) {
  clearTimeout(bgT); if (job?.state === 'run' && job.bg && job.sig !== exportSig()) job.cancel();
  if (!bgOn()) return; bgT = setTimeout(async () => { if (exporting || adding || asrBusy || !segs.length || !bgOn()) return; if (job && job.state !== 'fail' && job.state !== 'cancel' && job.sig === exportSig()) return; if (await bgAllowed()) exportJob(S.q, { bg: true }); else jobEvt(null); }, ms);
}
const jobFresh = () => (job && job.state === 'done' && job.sig === exportSig() ? job : null);
let outUrl = '', outJob = null;
function resultFile(blob, type) { const name = `houlala_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.${type.includes('mp4') ? 'mp4' : 'webm'}`; return { name, f: new File([blob], name, { type }) }; }
function showExportResult(blob, type, label, W, H, dur, took) {
  if (outUrl) URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(blob);
  const { name, f } = resultFile(blob, type), ext = name.split('.').pop();
  $('#outv').src = outUrl; $('#dlBtn').href = outUrl; $('#dlBtn').download = name;
  const canShare = navigator.canShare && navigator.canShare({ files: [f] });
  $('#shareBtn').hidden = !canShare; $('#shareBtn').onclick = () => navigator.share({ files: [f], title: 'Houlala 剪輯' }).catch(() => {});
  $('#expInfo').textContent = `${label || ext.toUpperCase()}・${(blob.size / 1048576).toFixed(1)} MB・${W}×${H}・${fmt(dur)}${took ? `・匯出花了 ${Math.round(took)} 秒` : ''}` + (ext === 'webm' ? '。WebM 可直接上傳 YouTube；其他平台若不支援，可再轉成 MP4。' : '') + (/iPhone|iPad/.test(navigator.userAgent) ? '。iPhone 請按「分享／存到相簿」→「儲存影片」。' : '');
  $('#exp').hidden = false; $('#expRun').hidden = true; $('#expAsk').hidden = true; $('#expDone').hidden = false;
}
const showJob = (j) => { outJob = j; showExportResult(j.blob, 'video/mp4', j.label, j.W, j.H, j.dur, j.took); };
const secTxt = (s) => { s = Math.max(1, Math.round(s)); if (s < 60) return `${s} 秒`; s = Math.round(s / 5) * 5; return `${Math.floor(s / 60)} 分${s % 60 ? ` ${s % 60} 秒` : '鐘'}`; };
const NOTE_FAST = () => (IS_MOBILE ? '請把這個頁面留在最前面，先不要切到其他 App 或鎖定螢幕。' : '可以切換到其他分頁，但請不要關閉這一頁。');
let expWatch = false, expNo = 0; // expWatch：使用者正開著匯出視窗等結果；expNo：第幾次開視窗，前一次的收尾不可以動到後一次
function jobUI(j) {
  const b = $('#exportBtn'), run = job?.state === 'run' && !job.stop, fr = jobFresh();
  b.textContent = run && !expWatch ? '匯出中…' : fr ? '下載成片' : '匯出'; b.classList.toggle('ready', !!fr);
  if (!expWatch || !j) return;
  if (j.state === 'run') { $('#expBar').style.width = (j.p * 100).toFixed(1) + '%'; $('#expTxt').textContent = j.eta == null ? '準備中…' : `${Math.round(j.p * 100)}%・約剩 ${secTxt(j.eta)}`; const dn = FASTER[j.q], sec = j.eta == null ? 0 : j.eta / (1 - j.p), slow = dn && j.p < .5 && sec > (j.q >= 1080 && IS_MOBILE ? 60 : 120); $('#expSlow').hidden = !slow; if (slow) { $('#expSlowTxt').textContent = `這台裝置匯出 ${j.q}p 大約要 ${secTxt(sec)}。改用 ${dn[0]}p 大約 ${secTxt(sec * dn[1])}，${dn[2]}。`; $('#exp720').textContent = `改用 ${dn[0]}p`; } }
}
jobHooks.push(jobUI);
let wasBusy = false; // 匯出開始或結束時，換一次預覽的解析度
jobHooks.push(() => { const b = jobBusy(); if (b === wasBusy || exporting || !segs.length) return; wasBusy = b; setCanvasSize(); if (!inOutro) setWork(); lastWorkKey = ''; dirty = true; });
async function openExport() {
  if (!segs.length || exporting) return;
  if (!HL.user && !HL.open()) { HL.needActive('匯出影片'); return; }
  if (HL.needActive('匯出影片')) return;
  const used = proUsed(); if (used.length) { needPro(`這支影片用到付費功能：${used.join('、')}。升級後即可匯出，或先移除這些設定。`); return; }
  if (playing) stopPlay(); clearTimeout(bgT);
  const fr = jobFresh(); if (fr) { showJob(fr); return; }
  $('#exp').hidden = false; $('#expRun').hidden = false; $('#expDone').hidden = true; $('#expAsk').hidden = true; $('#expSlow').hidden = true; $('#expBar').style.width = '0%'; $('#expTxt').textContent = '檢查裝置支援的格式…'; $('#expNote').textContent = NOTE_FAST(); $('#expHide').hidden = false;
  const no = ++expNo; expWatch = true; const sup = await fastSupport(); if (no !== expNo || !expWatch) return;
  if (!sup.ok) { expWatch = false; askRealtime(sup.why); return; }
  const j = await exportJob(S.q); expOnce = true; if (no !== expNo || job !== j) return; // 期間改了設定或換了畫質，由新的一次接手
  if (!expWatch) { if (j.state === 'done') toast('成片已經匯出好了，按右上角「下載成片」'); return; } expWatch = false; jobUI(j);
  if (j.state === 'done') showJob(j); else if (j.state === 'cancel') { $('#exp').hidden = true; toast('已取消匯出'); } else askRealtime(j.why);
}
// 真的無法逐格處理時才用即時錄製，開始前先說要多久
function askRealtime(why) {
  const mime = pickMime(); $('#exp').hidden = false; $('#expRun').hidden = true; $('#expDone').hidden = true; $('#expAsk').hidden = false;
  if (mime === null || !cv.captureStream) { $('#expAskTxt').textContent = `無法匯出：${why || ''}。請用最新版的 Chrome、Edge 或 Safari 再試一次。`; $('#expGo').hidden = true; return; }
  $('#expGo').hidden = false; $('#expAskTxt').textContent = `${why || '這支影片無法逐格處理'}，只能用「即時錄製」：影片多長就要錄多久，這支大約需要 ${secTxt(total / S.speed + 5)}。錄製時請保持這個畫面開著，不要切到其他 App 或鎖定螢幕。`;
}
$('#exportBtn').addEventListener('click', openExport);
$('#expGo').addEventListener('click', realtimeExport);
$('#expAskNo').addEventListener('click', () => { $('#exp').hidden = true; });
$('#expHide').addEventListener('click', () => { expWatch = false; if (job) job.bg = true; expOnce = true; $('#exp').hidden = true; jobUI(job); toast('匯出會繼續在背景進行，完成後按右上角「下載成片」'); });
$('#exp720').addEventListener('click', async () => { S.q = FASTER[S.q]?.[0] || 720; S.qPicked = true; syncEdit(); setCanvasSize(); save(); expWatch = false; stopJob(); await job?.done; openExport(); });
let rec = null, sink = null, writeChain = Promise.resolve(), expCancel = false, expMime = '';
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
async function realtimeExport() {
  const mime = pickMime(); if (mime === null || !segs.length || exporting) return;
  stopJob(); if (job?.state === 'run') await job.done;
  ensureAudio(); unlock();
  playing = false; vids.forEach((v) => v.pause()); setPlayIco(false); selWm = -1;
  exporting = true; expCancel = false; rec = null; setCanvasSize(); applyMute();
  $('#exp').hidden = false; $('#expRun').hidden = false; $('#expDone').hidden = true; $('#expAsk').hidden = true; $('#expSlow').hidden = true; $('#expHide').hidden = true; $('#expBar').style.width = '0%'; $('#expTxt').textContent = '準備中'; $('#expNote').textContent = '即時錄製中：請保持這個畫面開著，不要切到其他 App 或鎖定螢幕。';
  const stream = cv.captureStream(30);
  if (adest) adest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
  expMime = mime;
  try { rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: S.q >= 1080 ? 8e6 : 4e6 } : { videoBitsPerSecond: 4e6 }); }
  catch (e) { try { rec = new MediaRecorder(stream); } catch (e2) { exporting = false; $('#exp').hidden = true; toast('無法開始錄製：' + e2.message, 4000); return; } }
  sink = await makeSink(); writeChain = Promise.resolve();
  rec.ondataavailable = (e) => { if (e.data && e.data.size) { const d = e.data; writeChain = writeChain.then(() => sink.write(d)); } };
  rec.onstop = onRecStop;
  // 從頭開始播放並錄製
  pos = 0; curSeg = 0; playing = true; switching = true; inOutro = false; sfxLast = -1; musicStop();
  const sg = segs[0], v = vidFor(sg.c, null); vids.forEach((x) => x !== v && x.pause()); active = v; setWork();
  await waitSeek(v, sg.s); if (expCancel) return;
  v.playbackRate = rateOf(segs[curSeg]); lastWorkKey = ''; render();
  // 播放一直沒開始（例如瀏覽器擋住）時不要卡在「準備中」
  try { await Promise.race([v.play(), new Promise((_, rej) => setTimeout(() => rej(new Error('影片沒有開始播放，請再按一次匯出')), 8000))]); }
  catch (e) { stopExport(true); toast('無法播放影片：' + e.message, 4000); return; }
  try { rec.start(1000); } catch (e) { rec.start(); }
  musicStart(); switching = false; preloadNext();
}
function exportTick() {
  const pc = clamp(pos / Math.max(.01, total), 0, 1);
  $('#expBar').style.width = (pc * 100).toFixed(1) + '%';
  $('#expTxt').textContent = `${Math.round(pc * 100)}%・剩約 ${Math.max(0, Math.ceil((total - pos) / S.speed))} 秒`;
}
function stopExport(cancel) {
  expCancel = expCancel || cancel; playing = false; vids.forEach((v) => v.pause()); setPlayIco(false); musicStop();
  if (rec && rec.state !== 'inactive') { if (rec.state === 'paused') rec.resume(); render(); rec.stop(); }
  else { finishUI(); if (cancel) { try { sink?.abort(); } catch (e) {} $('#exp').hidden = true; seek(0); } } // 還在「準備中」就取消：直接關閉視窗
}
function finishUI() { exporting = false; switching = false; applyMute(); setCanvasSize(); }
async function onRecStop() {
  const W = cv.width, H = cv.height; finishUI();
  await writeChain.catch(() => {});
  if (expCancel) { try { sink.abort(); } catch (e) {} $('#exp').hidden = true; toast('已取消匯出'); seek(0); return; }
  const type = (expMime || rec.mimeType || 'video/webm').split(';')[0];
  let file; try { file = await sink.close(); } catch (e) { file = null; }
  const blob = file ? new Blob([file], { type }) : null;
  if (!blob || !blob.size) { $('#exp').hidden = true; toast('匯出失敗：沒有錄到畫面，請保持畫面開啟再試一次', 4000); return; }
  showExportResult(blob, type, (type.includes('mp4') ? 'MP4' : 'WebM') + '（即時錄製）', W, H, total / S.speed); seek(0);
}
$('#expCancel').addEventListener('click', () => { if (exporting) { stopExport(true); return; } $('#expTxt').textContent = '取消中…'; expWatch = false; stopJob(); $('#exp').hidden = true; toast('已取消匯出'); });
$('#expClose').addEventListener('click', () => { $('#exp').hidden = true; $('#outv').pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && exporting) toast('錄製中請不要離開畫面，否則影片會中斷', 4000); });
/* 做成片要一兩分鐘，這段時間通常沒有人碰手機：螢幕自動鎖定後網頁會被暫停、匯出會中斷，所以工作中保持螢幕亮著，做完就放掉
   Safari 要在「點一下」的當下先取得同意，之後才能自己要求；切到別的 App 時系統會收回，回來再要一次。低耗電模式會拒絕，畫面上另外有提醒 */
let wake = null, wakeOk = false, wakeBusy = false, wakeNo = 0;
const working = () => asrBusy || exporting || !!benching || (job?.state === 'run' && !job.stop) || !!window.HLAuto?.running;
async function keepAwake(tap) {
  const W = navigator.wakeLock, on = working(); if (!on && wake) { const w = wake; wake = null; w.release().catch(() => {}); }
  if (!W && on) wakeNo = 1; if (!W || wakeBusy || document.hidden || (on ? !!wake || (tap !== 1 && Date.now() - wakeNo < 8000) : tap !== 1 || wakeOk)) return;
  wakeBusy = true; try { const w = await W.request('screen'); wakeOk = true; wakeNo = 0; if (working()) { wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; }); } else await w.release(); } catch (e) { wakeNo = Date.now(); } wakeBusy = false;
}
addEventListener('click', () => keepAwake(1), true); setInterval(keepAwake, 2000); document.addEventListener('visibilitychange', () => { wakeNo = 0; keepAwake(); });

// ---------- B2 工作台互動：頂部列、時間軸工具、多軌、抽屜 ----------
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
$('#projName').addEventListener('input', (e) => { projName = e.target.value.trim(); persistSoon(); });
$('#newBtn').addEventListener('click', () => {
  if (clips.length && !confirm('開始新專案？目前的專案已自動儲存，可以從「最近的專案」再開啟。')) return;
  asrCtl?.abort();
  if (playing) togglePlay(); musicStop();
  window.HLAuto?.reset(); stopJob(); clearTimeout(bgT); expOnce = false; job = null; jobUI(null);
  pid = null; projName = ''; clips = []; hist.length = 0; fut.length = 0; rng = null; S.subs = []; S.wms = []; S.sfx = []; S.title.text = ''; S.label = ''; S.auto = null; S.br = []; S.pk.m = PK().m; HLBr.clear();
  vids.forEach((v) => { v.pause(); v.removeAttribute('src'); v._cid = null; v._url = null; v.load(); });
  rebuild(); renderClips(); syncUI(); updUndo(); $('#projName').value = ''; $('#exportBtn').disabled = true;
  $('#empty').hidden = false; renderRecent(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
});
$('#tlSplit').addEventListener('click', () => $('#splitBtn').click());
$('#tlIn').addEventListener('click', markIn);
$('#tlOut').addEventListener('click', markOut);
$('#tlDel').addEventListener('click', deleteRange);
let tlZoom = 1;
function setZoom(z) { tlZoom = clamp(z, 1, 12); $('#tlInner').style.width = tlZoom * 100 + '%'; drawStrip(); drawWave(); keepPlayheadVisible(true); }
$('#zoomIn').addEventListener('click', () => setZoom(tlZoom * 1.6));
$('#zoomOut').addEventListener('click', () => setZoom(tlZoom / 1.6));
function keepPlayheadVisible(center) {
  const sc = $('#tlScroll'); if (!sc || tlZoom <= 1 || !total) return;
  const x = pos / total * sc.scrollWidth, v = sc.clientWidth;
  if (center || x < sc.scrollLeft + 40 || x > sc.scrollLeft + v - 40) sc.scrollLeft = x - v / 2;
}
// 字幕軌、音訊軌
function renderTracks() {
  const st = $('#subTrk'), at = $('#audTrk'); if (!st || !total) { if (st) st.innerHTML = ''; return; }
  st.innerHTML = S.subs.map((x) => { const r = subTL(x); if (!r) return ''; return `<i data-sid="${x.id}" class="${x.del ? 'del' : ''}" style="left:${r[0] / total * 100}%;width:${Math.max(.3, (r[1] - r[0]) / total * 100)}%" title="${escH(x.text.replace(/\*/g, ''))}">${escH(x.text.replace(/\*/g, ''))}</i>`; }).join('');
  const bt = $('#brTrk'); bt.parentNode.hidden = !S.br.length; bt.innerHTML = S.br.map((x) => { const r = subTL(x); return r ? `<i data-br="${x.id}" style="left:${r[0] / total * 100}%;width:${Math.max(.5, (r[1] - r[0]) / total * 100)}%" title="${escH(x.name)}">${x.k === 'vid' ? '影片' : '圖片'}${x.mode === 'pip' ? '・畫中畫' : ''}</i>` : ''; }).join('');
  [...at.querySelectorAll('.mus,b')].forEach((n) => n.remove());
  if (S.music.id && musicBuf) at.insertAdjacentHTML('beforeend', `<span class="mus" style="left:0;width:100%">♫ ${escH(S.music.name || MUSIC[S.music.id]?.n || '配樂')}</span>`);
  for (const [T] of sfxEvents()) if (T <= total) at.insertAdjacentHTML('beforeend', `<b style="left:${T / total * 100}%"></b>`);
}
$('#brTrk').addEventListener('click', (e) => { const i = e.target.closest('[data-br]'), x = i && S.br.find((y) => y.id === i.dataset.br), t = x && subTL(x)?.[0]; if (t == null) return; setTab('br'); if (playing) togglePlay(); seek(t + .35); });
$('#subTrk').addEventListener('click', (e) => { const i = e.target.closest('[data-sid]'); if (!i) return; const x = subById(i.dataset.sid); const t = x && subTL(x)?.[0]; if (t != null) { if (playing) togglePlay(); seek(t + .01); } });
// 原聲波形（桌機；聲音解碼後才畫）
function drawWave() {
  const c = $('#wave'); if (!c || !total || innerWidth < 1024) return;
  const dpr = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * dpr) || 300; c.height = Math.round(c.clientHeight * dpr) || 30;
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#3f8f73';
  const n = c.width, H = c.height;
  for (let x = 0; x < n; x++) {
    const r = toSrc((x + .5) / n * total); if (!r) continue; const a = audioCache.get(r.c.url); if (!a || a.then) continue;
    const i0 = Math.floor(r.st * 16000), span = Math.max(1, Math.floor(total / n * 16000 / 4)); let m = 0;
    for (let i = i0; i < i0 + span * 4 && i < a.length; i += 4) m = Math.max(m, Math.abs(a[i]));
    const h = Math.max(1, Math.min(1, m * 1.6) * (H - 4)); g.fillRect(x, (H - h) / 2, 1, h);
  }
}
let waveJob = 0;
async function loadWaves() { if (innerWidth < 1024) return; const job = ++waveJob; for (const c of clips) { if (job !== waveJob) return; if (!audioCache.has(c.url)) { try { await decode16k(c); } catch (e) {} } drawWave(); } }
// 手機：點目前分頁或把手可收合工具面板，預覽變大
$('#panel').insertAdjacentHTML('afterbegin', '<button class="panel-handle" id="panelHandle" aria-label="收合或展開工具面板"></button>');
/* 面板三種高度：收合、一般、拉高（tall）；點把手切換收合，上下拖把手換高度。「放大」只留預覽和播放列 */
const setPanel = (m) => { const c = $('.app').classList; c.toggle('collapsed', m === 'min'); c.toggle('tall', m === 'max'); $('#tplAll').textContent = m === 'max' ? '收起' : '展開全部'; setTimeout(fitCanvasCss, 220); };
const panelNow = () => { const c = $('.app').classList; return c.contains('collapsed') ? 'min' : c.contains('tall') ? 'max' : 'mid'; };
{ const h = $('#panelHandle'); let y0 = null, moved = false;
  h.addEventListener('pointerdown', (e) => { y0 = e.clientY; moved = false; try { h.setPointerCapture(e.pointerId); } catch (x) {} });
  h.addEventListener('pointermove', (e) => { if (y0 === null || moved) return; const d = e.clientY - y0; if (Math.abs(d) < 24) return; moved = true; const o = ['min', 'mid', 'max']; setPanel(o[clamp(o.indexOf(panelNow()) + (d < 0 ? 1 : -1), 0, 2)]); });
  for (const n of ['pointerup', 'pointercancel']) h.addEventListener(n, () => { y0 = null; });
  h.addEventListener('click', () => { if (moved) { moved = false; return; } setPanel(panelNow() === 'min' ? 'mid' : 'min'); });
  $('#sizeBtn').addEventListener('click', () => { const on = $('.app').classList.toggle('big'); $('#sizeBtn').textContent = on ? '縮小' : '放大'; $('#sizeBtn').setAttribute('aria-pressed', on); fitCanvasCss(); });
  $('#tplAll').addEventListener('click', () => { setPanel(panelNow() === 'max' ? 'mid' : 'max'); $('#panel').scrollTop = 0; }); }
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b || innerWidth >= 1024) return; if (b.dataset.t === tab && !$('.app').classList.contains('collapsed') && b.dataset.wasOn) { $('.app').classList.add('collapsed'); $('.app').classList.remove('tall'); $('#tplAll').textContent = '展開全部'; setTimeout(fitCanvasCss, 220); } else if ($('.app').classList.contains('collapsed')) { $('.app').classList.remove('collapsed'); setTimeout(fitCanvasCss, 220); } document.querySelectorAll('.tab').forEach((x) => { x.dataset.wasOn = x === b ? '1' : ''; }); }, true);
// 最近的專案
$('#recent').addEventListener('click', async (e) => {
  e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const id = b.closest('.rc').dataset.id;
  if (b.dataset.a === 'open') openProject(id);
  else if (b.dataset.a === 'del' && confirm('刪除這個專案？影片複本與剪輯設定會從這台裝置清除，無法復原。')) { await HLP.del(id); renderRecent(); toast('已刪除專案'); }
});
$('#stage').addEventListener('dragenter', () => $('#stage').classList.add('drop'));
$('#stage').addEventListener('dragleave', () => $('#stage').classList.remove('drop'));
$('#stage').addEventListener('drop', () => $('#stage').classList.remove('drop'));

// ---------- 進階模式（一步一步確認）：匯入 → 自動字幕 → 建議刪剪 → 選模板 → 預覽 → 匯出 ----------
// 不使用生成式 AI：依停頓長度、語助詞與重複句規則提出建議，每一項都可取消，套用後可復原
const WIZ_TPLS = ['talk', 'house', 'finance', 'kara', 'news', 'vlog', 'ecom', 'cinema'];
function wizOpen() {
  if (exporting) return;
  const el = document.createElement('div'); el.className = 'wiz'; el.innerHTML = '<div class="ws" role="dialog" aria-modal="true" aria-label="進階模式"></div>'; document.body.appendChild(el);
  const ws = el.querySelector('.ws'); let step = segs.length ? 1 : 0, sugg = [], marked = false;
  // 選模板的同時分析內容、標出重點詞（本機隱私模式只用規則）；失敗不影響後面的步驟
  const markKeys = async () => { if (marked || !S.subs.length || S.subs.some((x) => /\*/.test(x.text))) return; marked = true; try { await HLAuto.analyze(); rebuild(); save(); histPush(true); } catch (e) { console.warn('標重點詞', e); } };
  const close = () => el.remove();
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  const head = (t, d) => `<h3>${t}</h3><p class="note">${d}</p><div class="wsteps">${[0, 1, 2, 3, 4].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  async function show() {
    if (step === 0) {
      ws.innerHTML = head('① 匯入影片', '選擇一支或多支口播影片（MP4、MOV）。影片不上傳。') + `<div class="wfoot"><button class="btn ghost" data-a="x">取消</button><label class="btn pri upl">選擇影片<input type="file" accept="video/*" multiple data-a="file"></label></div>`;
      ws.querySelector('[data-a=file]').addEventListener('change', async (e) => { const fs = [...e.target.files]; if (!fs.length) return; ws.innerHTML = head('① 匯入影片', '讀取影片中…'); await addFiles(fs, { manual: true }); if (segs.length) { step = 1; show(); } else close(); });
    } else if (step === 1) {
      const has = S.subs.some((x) => x.auto || x.text);
      ws.innerHTML = head('② 自動字幕', has ? '已經有字幕了，可以直接下一步，或重新辨識。' : `產生繁體中文字幕，也用來找出可以刪掉的句子。${asrMode() === 'local' ? '目前是本機隱私模式：聲音不離開這台裝置，第一次要下載約 80 MB 模型。' : '影片不上傳；只傳送聲音和字幕文字做辨識與分析，我們不保存。'}`) +
        `<textarea id="wizWords" rows="2" placeholder="常用詞（建議填）：你的名字、地名、專業術語，用逗號分隔">${escH(S.asrWords || '')}</textarea><p class="note" id="wizStat" style="margin-top:8px"></p>
        <div class="wfoot"><button class="btn ghost" data-a="skip">${has ? '下一步' : '跳過字幕'}</button><button class="btn pri" data-a="asr">${has ? '重新辨識' : '開始辨識'}</button></div>`;
      ws.querySelector('[data-a=skip]').onclick = () => { step = 2; show(); };
      ws.querySelector('[data-a=asr]').onclick = async () => {
        S.asrWords = ws.querySelector('#wizWords').value; save(); const stat = ws.querySelector('#wizStat');
        ws.querySelectorAll('button').forEach((b) => (b.disabled = true));
        $('#asrBtn').click(); await new Promise((r) => setTimeout(r, 300));
        while (asrBusy) { stat.textContent = $('#asrStat').textContent; await new Promise((r) => setTimeout(r, 500)); }
        stat.textContent = $('#asrStat').textContent; ws.querySelectorAll('button').forEach((b) => (b.disabled = false));
        if (!/失敗/.test(stat.textContent)) { step = 2; show(); }
      };
    } else if (step === 2) {
      ws.innerHTML = head('③ 建議刪剪', '分析停頓與字幕中…');
      sugg = [];
      for (const c of clips) { try { const a = await decode16k(c); for (const g of findSilence(a, c.in, c.out, .8)) if (!c.cuts.some((x) => !x.off && Math.min(x.e, g.e) - Math.max(x.s, g.s) > (g.e - g.s) * .7)) sugg.push({ kind: '停頓', c, s: g.s, e: g.e, on: true, txt: `${(g.e - g.s).toFixed(1)} 秒沒有講話` }); } catch (e) {} }
      for (const c of clips) for (const x of (await takeCuts(c)).cuts) if (!cutKnown(c, x)) sugg.push({ kind: (x.off ? '可能是' : '') + KN[x.k], c, cut: x, s: x.s, e: x.e, on: !x.off, txt: x.txt + (x.keep && x.k === 'rep' ? `　→　保留「${x.keep}」` : '') });
      S.subs.forEach((x) => { const t = x.text.replace(/[\s，。！？,.!?、…~～*]/g, ''); if (t && FILLER.test(t) && !x.del && subTL(x) && !sugg.some((g) => g.c.id === x.clip && g.s < x.e && g.e > x.s)) sugg.push({ kind: '語助詞', sub: x, on: /^[嗯啊呃欸]+$/.test(t), txt: x.text }); });
      const at = (g) => (g.sub ? subTL(g.sub)?.[0] : toTL(g.c.id, g.s)) ?? 0; sugg.sort((p, q) => at(p) - at(q));
      const sec = (g) => (g.sub ? g.sub.e - g.sub.s : g.e - g.s);
      ws.innerHTML = head('③ 建議刪剪', sugg.length ? `找到 ${sugg.length} 個可以刪掉的地方。勾選的會被剪掉，套用後隨時可以按「復原」。重講的句子保留最後一次完整的說法；沒有勾選的是不確定的，請自己判斷。` : '沒有找到明顯的停頓或語助詞，可以直接下一步。') +
        `<div class="wsug">${sugg.map((g, i) => `<label><input type="checkbox" data-i="${i}"${g.on ? ' checked' : ''}><span><small>${g.sub ? fmt((subTL(g.sub)?.[0] ?? 0) / S.speed) : fmt((toTL(g.c.id, g.s) ?? 0) / S.speed)}・${sec(g).toFixed(1)} 秒</small><span class="wtag">${g.kind}</span>${escH(g.txt)}</span></label>`).join('')}</div>
        <p class="wnote">規則式建議（不是生成式 AI）：找 0.8 秒以上的停頓、語助詞、口吃，以及講錯重來的句子。請在套用前確認。</p>
        <div class="wfoot"><button class="btn ghost" data-a="back">上一步</button><button class="btn pri" data-a="apply">${sugg.length ? '套用並下一步' : '下一步'}</button></div>`;
      ws.querySelector('.wsug')?.addEventListener('change', (e) => { const i = e.target.dataset.i; if (i != null) sugg[+i].on = e.target.checked; });
      ws.querySelector('[data-a=back]').onclick = () => { step = 1; show(); };
      ws.querySelector('[data-a=apply]').onclick = () => {
        let n = 0, sec2 = 0;
        for (const g of sugg) { if (!g.on) continue; if (g.sub) g.sub.del = true; else g.c.cuts.push(g.cut ? asCut({ ...g.cut, off: 0 }) : { s: g.s, e: g.e, k: 'sil', txt: g.txt }); n++; sec2 += sec(g); }
        if (n) { rebuild(); renderClips(); save(); toast(`已剪掉 ${n} 處、約 ${sec2.toFixed(1)} 秒（可復原）`); }
        step = 3; show();
      };
    } else if (step === 3) {
      markKeys(); ws.innerHTML = head('④ 選擇模板', '套用字幕樣式、標題、濾鏡與特效，之後都能再調整。') + `<div class="wgrid">${WIZ_TPLS.map((id) => TEMPLATES.find((t) => t.id === id)).filter(Boolean).map((t) => `<button class="tpl${S.tpl === t.id ? ' on' : ''}" data-id="${t.id}"><div class="th" style="background:${t.bg};height:64px">${t.e}</div><b>${t.n}</b><span>${t.d}</span></button>`).join('')}</div>
        <div class="wfoot"><button class="btn ghost" data-a="back">上一步</button><button class="btn ghost" data-a="keep">維持目前樣式</button></div>`;
      ws.querySelector('.wgrid').onclick = (e) => { const b = e.target.closest('.tpl'); if (!b) return; applyTemplate(b.dataset.id); if (TEMPLATES.find((t) => t.id === b.dataset.id)?.pro && !plan().pro) return; step = 4; show(); };
      ws.querySelector('[data-a=back]').onclick = () => { step = 2; show(); };
      ws.querySelector('[data-a=keep]').onclick = () => { step = 4; show(); };
    } else {
      ws.innerHTML = head('⑤ 預覽與匯出', `完成！成片長度 ${fmt(total / S.speed)}。先預覽看看，不滿意可以在工作台繼續調整或按「復原」。`) +
        `<div class="wfoot"><button class="btn ghost" data-a="edit">回工作台調整</button><button class="btn" data-a="play">▶ 從頭預覽</button><button class="btn pri" data-a="exp">匯出影片</button></div>`;
      ws.querySelector('[data-a=edit]').onclick = close;
      ws.querySelector('[data-a=play]').onclick = () => { close(); if (playing) togglePlay(); seek(0).then(() => togglePlay()); };
      ws.querySelector('[data-a=exp]').onclick = () => { close(); $('#exportBtn').click(); };
    }
    ws.querySelector('[data-a=x]')?.addEventListener('click', close);
  }
  show();
}
$('#emptyAdv').addEventListener('click', () => { warmUp(); wizOpen(); });
$('#wizBtn').addEventListener('click', () => { if (!clips.length) { warmUp(); $('#file').click(); } else HLAuto.start(); });

// ---------- 給一鍵成片（auto.js）使用 ----------
window.HLApp = {
  get S() { return S; }, get clips() { return clips; }, get segs() { return segs; }, get total() { return total; }, get vtotal() { return vtotal; }, get pos() { return pos; }, get playing() { return playing; }, get job() { return job; }, get asrBusy() { return asrBusy; }, set asrBusy(v) { asrBusy = v; }, get musicBuf() { return musicBuf; }, get bgWhy() { return bgWhy; }, get tab() { return tab; },
  $, clamp, fmt, escH, toast, secTxt, chips, rr, cv, titleBottom, get wakeNo() { return wakeNo; }, IN_APP, hdrFix, hdrOf, touch: () => { dirty = true; }, get pid() { return pid; }, TEMPLATES, MUSIC, IS_MOBILE, WIZ_TPLS, FILLER, jobHooks, lsGet, lsSet, warmUp, rebuild, save, histPush, syncUI, syncTitle, renderClips, renderSubList, renderTpls, setTab, syncPack, moodMusic, facesSoon, seek, toTL, subTL, toSrc, playRange, togglePlay, stopPlay, startPreview, plan, proUsed, needPro,
  subText, mkSub, takeCuts, asCut, KN, cutName, asrMode, setAsrMode, transcribe, decode16k, decodeAB, encConfig, findFaces, liveSubs, findSilence, loadMedia, warmAac, loadScript, loadOpenCC, textFixer, ensureFont, applyTemplate, setMusic, musicBufFor, exportSig, exportJob, stopJob, startJob, gxProof, benchExport, exportEta, benchDone: () => !!lsGet('hl:path') && +lsGet('hl:benchn') > 1, etaSec, FASTER, fastSupport, bgAllowed, bgSoon, jobFresh, openExport, resultFile, wizOpen,
};

// ---------- 啟動 ----------
try { const st = JSON.parse(localStorage.getItem('hl:style') || 'null'); if (st) S = normS({ ...st, subs: [], wms: [], sfx: [] }); } catch (e) {}
loadOutroImg(); if (MUSIC[S.music.id]) musicBufFor(S.music.id).then((b) => { musicBuf = b; renderAudio(); }).catch(() => {});
setTab('clips'); syncUI(); setCanvasSize(); renderRecent(); updUndo();
ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
window.__hl = { wrap, pkPlan, sfxEvents, musicPts, findFaces, liveSubs, decode16k, transcribe, exportJob, benchExport, exportSig, inside, mixBlock, voiceChunks, get job() { return job; }, get playing() { return playing; }, get S() { return S; }, get clips() { return clips; }, get segs() { return segs; }, get total() { return total; }, get pos() { return pos; }, get vtotal() { return vtotal; }, get bounds() { return bounds; }, get transCache() { return transCache; }, playRange, seek, findSilence, rebuild };
})();
