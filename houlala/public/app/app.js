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
const TITLESTYLES = { box: '色塊大字', yellow: '黃字黑框', outline: '白字色框', cinema: '電影字卡', hand: '生活手記', neon: '霓虹', news: '新聞下標', tag: '斜角標籤', typing: '打字機', bubble: '對話泡泡', gradient: '漸層大字' };
const ACCENTS = ['#FFD400', '#FF4D4F', '#D4A04B', '#2EE59D', '#3AA0FF', '#FF5FC8', '#FFFFFF'];
const STICKERS = ['', '🔥', '⭐', '👉', '❗', '💰', '🏠', '😱', '👍', '❤️', '✨', '🎉'];
const FX = { progress: '進度條', intro: '開場放大', pulse: '卡點縮放', flash: '卡點閃白', grain: '底片顆粒', vignette: '暗角', letterbox: '電影黑邊', date: '日期戳記', frame: '白色相框' , kenburns: '緩慢推近', shake: '手持晃動', rgb: '故障分色', sparkle: '閃亮光點', hearts: '飄愛心', rec: 'DV 錄影框', bars: '新聞色條' };
const fxOf = (...k) => Object.fromEntries(Object.keys(FX).map((x) => [x, k.includes(x)]));
const TEMPLATES = [
  { id: 'none', cat: '口播', n: '原片', d: '不套任何效果', e: '🎬', bg: '#2E323A', set: { filter: 'none', fx: fxOf(), sub: 'classic', title: 'box', accent: '#FFD400' } },
  { id: 'talk', cat: '口播', n: '知識口播', d: '大標題＋黃字幕＋進度條', e: '🎤', bg: 'linear-gradient(135deg,#1b2a6b,#3a7bd5)', sample: '3 個*一定要知道*的重點', set: { filter: 'bright', fx: fxOf('progress', 'intro'), sub: 'yellow', title: 'box', accent: '#FFD400' } },
  { id: 'vlog', cat: '生活', n: 'Vlog 日常', d: '奶油色調＋日期戳記', e: '☕', bg: 'linear-gradient(135deg,#d7b08a,#f6e6cf)', sample: '週末的*小日子*', set: { filter: 'cream', fx: fxOf('date'), sub: 'clean', title: 'hand', accent: '#FFFFFF' } },
  { id: 'jp', cat: '生活', n: '清新日系', d: '低對比淡藍調', e: '🌿', bg: 'linear-gradient(135deg,#a1c4fd,#c2e9fb)', sample: '慢慢生活', set: { filter: 'jp', fx: fxOf(), sub: 'clean', title: 'hand', accent: '#FFFFFF' } },
  { id: 'retro', cat: '電影', n: '復古底片', d: '顆粒＋暗角＋相框', e: '📼', bg: 'linear-gradient(135deg,#8e5b2f,#e8c39e)', sample: '那年夏天', set: { filter: 'retro', fx: fxOf('grain', 'vignette', 'date', 'frame'), sub: 'classic', title: 'hand', accent: '#FF8A2A' } },
  { id: 'bw', cat: '電影', n: '黑白質感', d: '高反差黑白＋顆粒', e: '🖤', bg: 'linear-gradient(135deg,#000,#777)', sample: '回憶', set: { filter: 'bw', fx: fxOf('grain', 'vignette'), sub: 'classic', title: 'cinema', titleDur: 3, accent: '#FFFFFF' } },
  { id: 'house', cat: '商業', pro: 1, n: '房產開箱', d: '金色標題＋黑底字幕', e: '🏠', bg: 'linear-gradient(135deg,#122B40,#D4A04B)', sample: '新竹三房*開箱*', set: { filter: 'bright', fx: fxOf('progress', 'intro'), sub: 'box', title: 'box', accent: '#D4A04B', label: '開箱' } },
  { id: 'kara', cat: '口播', pro: 1, n: '逐字字幕', d: '字幕跟著講話亮起', e: '💬', bg: 'linear-gradient(135deg,#232526,#5b5f66)', sample: '一分鐘*看懂*', set: { filter: 'bright', fx: fxOf('progress'), sub: 'kara', title: 'yellow', accent: '#FFE100' } },
  { id: 'beat', cat: '動感', pro: 1, n: '快節奏卡點', d: '跟拍縮放＋閃白＋跳字', e: '⚡', bg: 'linear-gradient(135deg,#ff0844,#ffb199)', sample: '*30 秒*看完', set: { filter: 'vivid', fx: fxOf('pulse', 'flash', 'progress'), sub: 'pop', title: 'yellow', accent: '#FFE100', trans: 'white' } },
  { id: 'cinema', cat: '電影', pro: 1, n: '電影感', d: '黑邊＋青橙調＋字卡', e: '🎞️', bg: 'linear-gradient(135deg,#0f3443,#d98c3a)', sample: '這一天', set: { filter: 'film', fx: fxOf('letterbox', 'vignette', 'intro'), sub: 'clean', title: 'cinema', titleDur: 3, accent: '#FFFFFF', trans: 'black' } },
  { id: 'food', cat: '生活', pro: 1, n: '美食探店', d: '暖色＋黃底字幕＋貼圖', e: '🍜', bg: 'linear-gradient(135deg,#f12711,#f5af19)', sample: '這家*必吃*', set: { filter: 'food', fx: fxOf('intro', 'progress'), sub: 'bubble', title: 'yellow', accent: '#FF4D4F', sticker: '🔥', trans: 'zoom' } },
  { id: 'neon', cat: '動感', pro: 1, n: '霓虹夜景', d: '紫調＋發光字', e: '🌃', bg: 'linear-gradient(135deg,#200122,#6f0000 60%,#ff3df2)', sample: 'CITY *NIGHT*', set: { filter: 'night', fx: fxOf('vignette', 'pulse'), sub: 'neon', title: 'neon', accent: '#FF5FC8' } },
  { id: 'news', cat: '口播', pro: 1, n: '新聞快報', d: '新聞下標＋色條＋進度條', e: '📰', bg: 'linear-gradient(135deg,#8E0E00,#1F1C18)', sample: '今日*重點*一次看', set: { filter: 'bright', fx: fxOf('bars', 'progress'), sub: 'box', title: 'news', accent: '#E8322C' } },
  { id: 'finance', cat: '口播', pro: 1, n: '財經觀點', d: '金色下標＋黑底字幕', e: '📈', bg: 'linear-gradient(135deg,#0f2027,#2c5364)', sample: '房價*還會漲*嗎？', set: { filter: 'cool', fx: fxOf('progress', 'intro'), sub: 'box', title: 'news', accent: '#D4A04B' } },
  { id: 'interview', cat: '口播', pro: 1, n: '街頭訪問', d: '黃色下標＋手持晃動', e: '🎙️', bg: 'linear-gradient(135deg,#f7971e,#ffd200)', sample: '你*最想買*哪一區？', set: { filter: 'bright', fx: fxOf('shake', 'progress'), sub: 'yellow', title: 'news', accent: '#FFD400' } },
  { id: 'study', cat: '口播', pro: 1, n: '讀書筆記', d: '打字機標題＋清新色調', e: '📚', bg: 'linear-gradient(135deg,#e0eafc,#cfdef3)', sample: '今天學到的*一件事*', set: { filter: 'jp', fx: fxOf('progress'), sub: 'clean', title: 'typing', accent: '#3AA0FF' } },
  { id: 'tech', cat: '商業', pro: 1, n: '科技評測', d: '冷色調＋藍框大字＋分色', e: '💻', bg: 'linear-gradient(135deg,#000428,#004e92)', sample: '這台*值得買*嗎', set: { filter: 'cool', fx: fxOf('rgb', 'progress', 'intro'), sub: 'classic', title: 'outline', accent: '#3AA0FF' } },
  { id: 'ecom', cat: '商業', pro: 1, n: '好物開箱', d: '斜角標籤＋泡泡字幕＋錢貼圖', e: '🛍️', bg: 'linear-gradient(135deg,#ff416c,#ff4b2b)', sample: '這個*真的好用*', set: { filter: 'bright', fx: fxOf('intro', 'progress', 'sparkle'), sub: 'bubble', title: 'tag', accent: '#FF4D4F', sticker: '💰' } },
  { id: 'recipe', cat: '生活', pro: 1, n: '料理教學', d: '對話泡泡＋暖色緩慢推近', e: '🍳', bg: 'linear-gradient(135deg,#f46b45,#eea849)', sample: '3 步驟*零失敗*', set: { filter: 'food', fx: fxOf('kenburns', 'progress'), sub: 'yellow', title: 'bubble', accent: '#FF8A2A' } },
  { id: 'travel', cat: '生活', pro: 1, n: '旅行紀錄', d: '暖陽＋緩慢推近＋日期', e: '✈️', bg: 'linear-gradient(135deg,#56ccf2,#2f80ed)', sample: '說走*就走*', set: { filter: 'warm', fx: fxOf('kenburns', 'date'), sub: 'clean', title: 'hand', accent: '#FFFFFF', trans: 'cross' } },
  { id: 'pet', cat: '可愛', pro: 1, n: '萌寵萌娃', d: '飄愛心＋對話泡泡', e: '🐶', bg: 'linear-gradient(135deg,#ffecd2,#fcb69f)', sample: '今天也*超可愛*', set: { filter: 'cream', fx: fxOf('hearts'), sub: 'bubble', title: 'bubble', accent: '#FF5FC8', sticker: '❤️' } },
  { id: 'love', cat: '可愛', pro: 1, n: '甜蜜戀愛', d: '粉色重點＋愛心＋光點', e: '💕', bg: 'linear-gradient(135deg,#ff9a9e,#fecfef)', sample: '和你的*每一天*', set: { filter: 'cream', fx: fxOf('hearts', 'sparkle'), sub: 'clean', title: 'hand', accent: '#FF5FC8', trans: 'cross' } },
  { id: 'kstyle', cat: '可愛', pro: 1, n: '韓系質感', d: '奶油色＋漸層字＋光點', e: '🌸', bg: 'linear-gradient(135deg,#fbc2eb,#a6c1ee)', sample: '今日*穿搭*', set: { filter: 'cream', fx: fxOf('sparkle'), sub: 'clean', title: 'gradient', accent: '#FF5FC8' } },
  { id: 'festival', cat: '可愛', pro: 1, n: '節慶祝賀', d: '漸層大字＋閃亮光點＋彩帶貼圖', e: '🎉', bg: 'linear-gradient(135deg,#f83600,#f9d423)', sample: '*新年快樂*', set: { filter: 'vivid', fx: fxOf('sparkle', 'intro'), sub: 'pop', title: 'gradient', accent: '#FFD400', sticker: '🎉' } },
  { id: 'fitness', cat: '動感', pro: 1, n: '健身運動', d: '斜角標籤＋卡點＋晃動', e: '💪', bg: 'linear-gradient(135deg,#11998e,#38ef7d)', sample: '*10 分鐘*燃脂', set: { filter: 'vivid', fx: fxOf('pulse', 'shake', 'progress'), sub: 'pop', title: 'tag', accent: '#2EE59D', trans: 'zoom' } },
  { id: 'glitch', cat: '動感', pro: 1, n: '故障藝術', d: '分色故障＋閃白＋霓虹', e: '📺', bg: 'linear-gradient(135deg,#0f0c29,#302b63,#24243e)', sample: 'ERROR *404*', set: { filter: 'night', fx: fxOf('rgb', 'flash', 'grain'), sub: 'pop', title: 'neon', accent: '#3AA0FF', trans: 'glitch' } },
  { id: 'sport', cat: '動感', pro: 1, n: '運動賽事', d: '黃字大標＋晃動＋縮放轉場', e: '🏀', bg: 'linear-gradient(135deg,#f12711,#2c3e50)', sample: '*絕殺*瞬間', set: { filter: 'vivid', fx: fxOf('shake', 'flash', 'intro'), sub: 'yellow', title: 'yellow', accent: '#FFD400', trans: 'zoom' } },
  { id: 'dv', cat: '電影', pro: 1, n: '復古 DV', d: 'REC 錄影框＋打字機＋顆粒', e: '📹', bg: 'linear-gradient(135deg,#434343,#000)', sample: '2006 年的夏天', set: { filter: 'retro', fx: fxOf('rec', 'grain'), sub: 'classic', title: 'typing', accent: '#FF8A2A' } },
  { id: 'moody', cat: '電影', pro: 1, n: '夜晚心情', d: '電影黑邊＋低調＋顆粒', e: '🌙', bg: 'linear-gradient(135deg,#141e30,#243b55)', sample: '有些話*只想說給自己聽*', set: { filter: 'film', fx: fxOf('letterbox', 'grain', 'vignette'), sub: 'clean', title: 'cinema', titleDur: 4, accent: '#FFFFFF', trans: 'black' } },
  { id: 'drama', cat: '電影', pro: 1, n: '劇情短片', d: '打字機字卡＋黑邊＋暗角', e: '🎭', bg: 'linear-gradient(135deg,#3a1c71,#d76d77,#ffaf7b)', sample: '第一集：*相遇*', set: { filter: 'film', fx: fxOf('letterbox', 'vignette', 'intro'), sub: 'classic', title: 'typing', titleDur: 4, accent: '#FFFFFF', trans: 'black' } },
];
const ASPECT_N = { '9:16': '9:16 直式', '1:1': '1:1 方形', '4:5': '4:5 IG', '16:9': '16:9 橫式', orig: '原始比例' };
const ASPECTS = { '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '16:9': [16, 9], orig: null };
const FITS = { cover: '填滿裁切', blur: '完整＋模糊背景', black: '完整＋黑邊' };
const WMMODES = { fill: '智慧填補', blur: '模糊', mosaic: '馬賽克' };
const { TRANS, OUTROS, SFX, MUSIC, RANDOM: TRANS_RANDOM } = window.HLM;
const MODELS = { base: { n: '標準（約 80 MB，建議）', id: 'Xenova/whisper-base' }, tiny: { n: '輕量（約 40 MB，錯字較多）', id: 'Xenova/whisper-tiny' }, small: { n: '高精準（約 250 MB）', id: 'Xenova/whisper-small', pro: 1 } };
const IS_MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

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
  aspect: '9:16', fit: 'blur', posX: 0, posY: 0, q: 720, speed: 1, mute: false, trans: 'none',
  tpl: 'none', filter: 'none', adj: { b: 1, c: 1, s: 1, t: 0 }, beauty: { smooth: 0, white: 0 }, fx: fxOf(), accent: '#FFD400', label: '',
  title: { text: '', style: 'box', dur: 0, y: .14, size: 1, sticker: '' },
  sub: { style: 'classic', y: .76, size: 1 }, subs: [], wms: [], gapMin: .6, model: 'base', modelPicked: false, asrWords: '',
  transSfx: true, orig: 1, sfxVol: .9, sfx: [],
  music: { id: '', name: '', vol: .45, offset: 0, loop: true, fade: true },
  outro: { on: false, tpl: 'yt', dur: 5, name: '', sub: '', photo: '', sfx: true },
});
function normS(o, keepFiles) { // 讀回儲存的設定時補齊欄位、轉換舊版設定
  const d = DEF(), r = Object.assign(d, o);
  r.fx = Object.assign(fxOf(), o.fx); r.adj = Object.assign(DEF().adj, o.adj); r.beauty = Object.assign(DEF().beauty, o.beauty);
  r.music = Object.assign(DEF().music, o.music); r.outro = Object.assign(DEF().outro, o.outro); r.sub = Object.assign(DEF().sub, o.sub); r.title = Object.assign(DEF().title, o.title);
  if (!TRANS[r.trans]) r.trans = r.trans === 'fade' ? 'black' : 'none';
  if (r.music.id === 'file' && !keepFiles) r.music.id = '';
  if (!MODELS[r.model] || !r.modelPicked) r.model = 'base'; // 匯入的音樂重新整理後要重新匯入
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
const transCache = new Map(), sfxBufs = new Map();
const baseC = document.createElement('canvas'), bctx = baseC.getContext('2d');
function copyCanvas(src) { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return c; }

// ---------- 小工具 ----------
const fmt = (t) => { t = Math.max(0, t || 0); const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0'); };
let toastT = 0;
function toast(msg, ms = 2400) { if (window.HL?.toast) return HL.toast(msg, ms); const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), ms); }
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114; };
const escH = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const projKey = () => 'hl:p:' + clips.map((c) => c.key).join('|');
let saveT = 0;
function save(noHist) {
  dirty = true; lastWorkKey = '';
  if (!noHist) histPush(); persistSoon();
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
const outroLen = () => (S.outro.on ? S.outro.dur * S.speed : 0);
function rebuild() {
  segs = []; bounds = []; let t = 0, prev = null;
  for (const c of clips) for (const [s, e] of kept(c)) { if (prev && prev !== c) bounds.push(t); segs.push({ c, s, e, t0: t }); t += e - s; prev = c; }
  vtotal = t; if (S.outro.on && t > 0) bounds.push(t);
  total = t + (t > 0 ? outroLen() : 0);
  for (const k of [...transCache.keys()]) if (!bounds.some((b) => b.toFixed(2) === k)) transCache.delete(k);
  outroBg = null; pos = clamp(pos, 0, Math.max(0, total - .01));
  drawStrip(); updateMarks(); updateTimeline(); dirty = true;
}
function segIndex(T) { if (!segs.length) return -1; for (let i = 0; i < segs.length; i++) if (T < segs[i].t0 + (segs[i].e - segs[i].s)) return i; return segs.length - 1; }
function toSrc(T) { const i = segIndex(T); if (i < 0) return null; const sg = segs[i]; return { i, sg, c: sg.c, st: clamp(sg.s + (T - sg.t0), sg.s, sg.e) }; }
function toTL(clipId, st) { for (const sg of segs) if (sg.c.id === clipId && st >= sg.s - .001 && st <= sg.e + .001) return sg.t0 + (st - sg.s); return null; }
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
  const cap = FILTER_OK ? 1280 : 960, sc = Math.min(1, cap / Math.max(c.vw, c.vh));
  const w = Math.round(c.vw * sc) & ~1, h = Math.round(c.vh * sc) & ~1;
  if (work.width !== w || work.height !== h) { work.width = w; work.height = h; if (tab === 'wm') setCanvasSize(); }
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
  if (playing) { v.playbackRate = S.speed; try { await v.play(); } catch (e) {} if (tok !== seekTok) return; musicStart(); preloadNext(); }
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
  if (b.c === a.c && Math.abs(b.s - a.e) < .06) { curSeg = nx; return; }
  // 轉場要用到「上一段的最後畫面」
  const bk = bounds.find((x) => Math.abs(x - b.t0) < .01); if (bk != null) transCache.set(bk.toFixed(2), copyCanvas(baseC));
  switching = true;
  if (exporting) { if (rec && rec.state === 'recording' && rec.pause) rec.pause(); musicStop(); }
  active.pause();
  const v = vidFor(b.c, b.c.url === active._url ? null : active);
  await waitSeek(v, b.s);
  if (!playing) { switching = false; return; }
  active = v; curSeg = nx; pos = b.t0; setWork(); lastWorkKey = '';
  v.playbackRate = S.speed;
  try { await v.play(); } catch (e) {}
  render();
  if (exporting) { musicStart(); if (rec && rec.state === 'paused') rec.resume(); } else musicSync();
  switching = false; preloadNext();
}
function unlock() { vids.forEach((v) => { if (v.src && v.paused) { const p = v.play(); if (p && p.then) p.then(() => { if (!playing || v !== active || inOutro) v.pause(); }).catch(() => {}); } }); }
function stopPlay() { playing = false; stopAt = null; setPlayIco(false); vids.forEach((v) => v.pause()); musicStop(); }
function togglePlay() {
  if (!segs.length || exporting) return;
  ensureAudio();
  if (!playing) { unlock(); playing = true; setPlayIco(true); if (pos >= total - .05) pos = 0; seek(pos); }
  else stopPlay();
}
function playRange(from, to) { if (!segs.length || exporting) return; ensureAudio(); unlock(); playing = true; setPlayIco(true); stopAt = to; seek(Math.max(0, from)); }
function setPlayIco(on) { $('#playIco').innerHTML = on ? '<rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>'; }

// ---------- 音訊：原聲、背景音樂、音效混在一起（匯出時一起錄進影片）----------
function ensureAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    actx = new AC(); spk = actx.createGain(); spk.connect(actx.destination); adest = actx.createMediaStreamDestination();
    const mix = actx.createGain(); mix.connect(spk); mix.connect(adest);
    vidGain = actx.createGain(); musicGain = actx.createGain(); sfxGain = actx.createGain();
    [vidGain, musicGain, sfxGain].forEach((g) => g.connect(mix));
    vids.forEach((v) => actx.createMediaElementSource(v).connect(vidGain));
    applyMute(); Object.keys(SFX).forEach((k) => loadSfx(k));
  } catch (e) { console.warn('audio', e); actx = null; }
}
function applyMute() {
  if (spk) { spk.gain.value = exporting ? 0 : 1; vidGain.gain.value = S.mute ? 0 : S.orig; sfxGain.gain.value = S.sfxVol; if (!musicSrc) musicGain.gain.value = S.music.vol; vids.forEach((v) => (v.muted = false)); }
  else vids.forEach((v) => (v.muted = S.mute));
  $('#muteBtn').textContent = S.mute ? '原聲 關' : '原聲 開';
}
function musicStart() {
  musicStop(); if (!actx || !musicBuf || !S.music.id) return;
  const ot = pos / S.speed, d = musicBuf.duration; let off = S.music.offset + ot;
  if (!S.music.loop && off >= d) return;
  const src = actx.createBufferSource(); src.buffer = musicBuf; src.loop = S.music.loop; src.connect(musicGain);
  const now = actx.currentTime; src.start(now, S.music.loop ? off % d : off);
  musicSrc = src; musicT0 = now; musicOff0 = ot;
  const g = musicGain.gain, v = S.music.vol, rem = (total - pos) / S.speed;
  g.cancelScheduledValues(now); g.setValueAtTime(v, now);
  if (S.music.fade && rem > .1) { const fs = Math.min(2, rem); g.setValueAtTime(v, now + rem - fs); g.linearRampToValueAtTime(0, now + rem); }
}
function musicStop() { if (musicSrc) { try { musicSrc.stop(); } catch (e) {} try { musicSrc.disconnect(); } catch (e) {} musicSrc = null; } if (musicGain) { musicGain.gain.cancelScheduledValues(0); musicGain.gain.value = S.music.vol; } }
function musicSync() { if (!playing) return; if (!musicSrc) { musicStart(); return; } const exp = pos / S.speed, act = musicOff0 + (actx.currentTime - musicT0); if (Math.abs(exp - act) > .15) musicStart(); }
async function loadSfx(k) { if (sfxBufs.has(k)) return sfxBufs.get(k); try { const b = await HLM.genSfx(k); if (b) sfxBufs.set(k, b); return b; } catch (e) { return null; } }
function playSfx(k) {
  if (!actx) return; const b = sfxBufs.get(k);
  if (!b) { loadSfx(k).then((b2) => { if (b2 && !playing) { const s2 = actx.createBufferSource(); s2.buffer = b2; s2.connect(sfxGain); s2.start(); } }); return; }
  const s = actx.createBufferSource(); s.buffer = b; s.connect(sfxGain); s.start();
}
// 時間軸上所有音效事件（手動加的＋轉場咻聲＋片尾點擊聲）
function sfxEvents() {
  const ev = [];
  for (const x of S.sfx) { const T = x.outro ? (S.outro.on ? vtotal + x.t : null) : toTL(x.clip, x.st); if (T != null) ev.push([T, x.k]); }
  if (S.transSfx && S.trans !== 'none') bounds.forEach((b) => ev.push([Math.max(0, b - .12), 'whoosh']));
  if (S.outro.on && S.outro.sfx && vtotal > 0) { HLM.TAPS.forEach((t, i) => ev.push([vtotal + t * S.speed, 'pop'])); ev.push([vtotal + (HLM.TAPS[2] + .05) * S.speed, 'ding']); }
  return ev;
}
function sfxTick() { const p = pos; if (p > sfxLast) for (const [T, k] of sfxEvents()) if (T > sfxLast && T <= p && p - T < .3) playSfx(k); sfxLast = p; }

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
function zoomFx(ot, T) {
  let z = 1;
  if (S.fx.intro && ot < .8) z *= 1 + .18 * Math.pow(1 - ot / .8, 3);
  if (S.fx.pulse) z *= 1 + .06 * Math.max(0, 1 - beatPhase(ot) * 4);
  if (S.fx.kenburns) z *= 1 + .1 * clamp(T / Math.max(1, vtotal), 0, 1);
  return z;
}
const today = (() => { const d = new Date(); return `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${d.getDate()}`; })();

// ---------- 繪製 ----------
let lastWorkKey = '', lastWorkT = -1, lastWorkV = null;
function drawWork() {
  const v = frameOverride || active; if (!v || (!frameOverride && v.readyState < 2) || !work.width) return;
  const t = frameOverride ? -1 : v.currentTime, key = JSON.stringify([S.filter, S.adj, S.beauty, S.wms, compareRaw, work.width]);
  if (t === lastWorkT && v === lastWorkV && key === lastWorkKey) return;
  lastWorkT = t; lastWorkV = v; lastWorkKey = key;
  const W = work.width, H = work.height;
  colorDraw(wctx, v, W, H, FILTERS[S.filter] || FILTERS.none, S.adj, compareRaw);
  if (!compareRaw) { beauty(W, H); applyWm(pos); }
  thumbFromWork(curClip());
}
// 背景＋影片畫面（含縮放特效）畫在 baseC，轉場時兩張 baseC 疊在一起
function drawBase(T, ot) {
  const W = cv.width, H = cv.height, c = bctx, sw = work.width, sh = work.height;
  if (baseC.width !== W || baseC.height !== H) { baseC.width = W; baseC.height = H; }
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  if (S.fit === 'blur') {
    bgc.width = Math.max(4, Math.round(sw / 24)); bgc.height = Math.max(4, Math.round(sh / 24)); bgctx.drawImage(work, 0, 0, bgc.width, bgc.height);
    const s = Math.max(W / sw, H / sh) * 1.1; c.imageSmoothingEnabled = true; c.drawImage(bgc, (W - sw * s) / 2, (H - sh * s) / 2, sw * s, sh * s);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, 0, W, H);
  } else { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }
  const cover = S.fit === 'cover', z = zoomFx(ot, T), sc = (cover ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh)) * z;
  const dw = sw * sc, dh = sh * sc; let dx = (W - dw) / 2, dy = (H - dh) / 2;
  if (cover) { if (dw > W) dx = (W - dw) / 2 * (1 + S.posX); if (dh > H) dy = (H - dh) / 2 * (1 + S.posY); }
  if (S.fx.shake) { const k = Math.min(W, H) * .006; dx += Math.sin(ot * 13.1) * k + Math.sin(ot * 5.3) * k * .6; dy += Math.cos(ot * 11.7) * k + Math.sin(ot * 3.1) * k * .5; }
  c.drawImage(work, dx, dy, dw, dh);
}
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
function render() {
  if (!segs.length) return;
  const W = cv.width, H = cv.height, T = pos, ot = T / S.speed, u = Math.min(W, H), outro = isOutroAt(T);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  if (tab === 'wm' && !exporting && !outro) { drawWork(); ctx.drawImage(work, 0, 0, W, H); drawWmBoxes(); return; }
  if (outro) drawOutroBase(Math.max(0, (T - vtotal) / S.speed)); else { drawWork(); drawBase(T, ot); }
  const tr = transAt(T);
  if (tr) HLM.composeTrans(ctx, tr.type, tr.prev, baseC, tr.p, W, H, tr.seed); else ctx.drawImage(baseC, 0, 0);
  if (outro) { drawMark(W, H, u); return; }
  if (S.fx.flash) { const ph = beatPhase(ot); if (ph < .12) { ctx.fillStyle = `rgba(255,255,255,${(.12 - ph) / .12 * .35})`; ctx.fillRect(0, 0, W, H); } }
  if (S.fx.rgb) { const ph = beatPhase(ot); if (ph < .16) { const k = u * .014 * (1 - ph / .16); ctx.save(); ctx.globalAlpha = .45; ctx.globalCompositeOperation = 'screen'; ctx.drawImage(baseC, k, 0); ctx.drawImage(baseC, -k, k * .4); ctx.restore(); } }
  if (S.fx.sparkle) { ctx.save(); for (let i = 0; i < 16; i++) { const x = ((i * 137.5) % 100) / 100 * W, y = ((i * 71.3 + 13) % 100) / 100 * H, a = Math.max(0, Math.sin(ot * 2.2 + i * 1.7)); if (a < .2) continue; const r = u * (.008 + (i % 3) * .004) * a; ctx.globalAlpha = a * .9; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, y - r * 3); ctx.quadraticCurveTo(x, y, x + r * 3, y); ctx.quadraticCurveTo(x, y, x, y + r * 3); ctx.quadraticCurveTo(x, y, x - r * 3, y); ctx.quadraticCurveTo(x, y, x, y - r * 3); ctx.fill(); } ctx.restore(); }
  if (S.fx.hearts) { ctx.save(); ctx.font = `${u * .06}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; for (let i = 0; i < 7; i++) { const p = ((ot * .25 + i / 7) % 1), x = W * (.78 + Math.sin(ot * 1.5 + i) * .06 + (i % 3) * .05), y = H * (.95 - p * .75); ctx.globalAlpha = Math.sin(p * Math.PI) * .9; ctx.fillText(['❤️', '💕', '💖'][i % 3], x, y); } ctx.restore(); }
  if (S.fx.vignette) { const g = ctx.createRadialGradient(W / 2, H / 2, u * .35, W / 2, H / 2, Math.hypot(W, H) / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (S.fx.grain) { ctx.save(); ctx.globalAlpha = .13; ctx.globalCompositeOperation = 'overlay'; const p = ctx.createPattern(grain(), 'repeat'); ctx.translate(Math.random() * 256, Math.random() * 256); ctx.fillStyle = p; ctx.fillRect(-256, -256, W + 512, H + 512); ctx.restore(); }
  if (S.fx.frame) { const b = u * .035; ctx.fillStyle = '#F7F3EA'; ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.fillRect(0, 0, b, H); ctx.fillRect(W - b, 0, b, H); }
  if (S.fx.letterbox) { const bh = W < H ? H * .085 : Math.max(0, (H - W / 2.39) / 2); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
  if (S.fx.rec) { ctx.save(); const m = u * .05, L = u * .07, lw = Math.max(2, u * .005); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = lw; [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]].forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x, y + L * sy); ctx.lineTo(x, y); ctx.lineTo(x + L * sx, y); ctx.stroke(); });
    const fs = u * .04; ctx.font = `700 ${fs}px "Courier New",ui-monospace,monospace`; ctx.textBaseline = 'middle'; if (Math.floor(ot * 2) % 2 === 0) { ctx.fillStyle = '#ff2a2a'; ctx.beginPath(); ctx.arc(m * 1.6, m * 1.9, fs * .3, 0, Math.PI * 2); ctx.fill(); } ctx.fillStyle = '#fff'; ctx.fillText('REC', m * 1.6 + fs * .55, m * 1.9);
    const tc = (x) => String(Math.floor(x)).padStart(2, '0'); ctx.textAlign = 'right'; ctx.fillText(`${tc(ot / 3600)}:${tc(ot / 60 % 60)}:${tc(ot % 60)}`, W - m * 1.6, H - m * 1.9); ctx.restore(); }
  if (S.fx.bars) { const bh = u * .022; ctx.fillStyle = S.accent; ctx.fillRect(0, 0, W, bh); ctx.fillRect(0, H - bh, W, bh); }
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
  if (S.fx.progress) { const bh = Math.max(5, u * .009), p = clamp(T / Math.max(.01, vtotal), 0, 1); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, H - bh, W, bh); ctx.fillStyle = S.accent; ctx.fillRect(0, H - bh, W * p, bh); }
  drawMark(W, H, u);
}
function drawMark(W, H, u) { if (!plan().pro) { ctx.save(); const fs = u * .03; ctx.font = `900 ${fs}px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = fs * .3; ctx.fillText('houlala.win', W - u * .035, H - u * .035 - (S.fx.progress ? u * .015 : 0)); ctx.restore(); } }
function drawTitle(ot, u, W, H) {
  const Tt = S.title; if (!Tt.text.trim()) return;
  let alpha = 1;
  if (Tt.dur) { if (ot > Tt.dur) return; alpha = clamp(Math.min(ot / .4, (Tt.dur - ot) / .5), 0, 1); } else alpha = clamp(ot / .3, 0, 1);
  if (!exporting && !playing) alpha = 1;
  const size = u * .095 * Tt.size, cy = H * Tt.y, maxW = W * .84, acc = S.accent, darkTxt = lum(acc) > 150;
  let r;
  switch (Tt.style) {
    case 'yellow': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: '#FFE100', hl: acc === '#FFE100' || acc === '#FFD400' ? '#fff' : acc, stroke: '#000', sw: .24, maxW, alpha, lh: 1.22 }); break;
    case 'outline': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: '#fff', hl: lum(acc) > 150 && acc !== '#FFFFFF' ? '#111' : '#FFE100', stroke: acc === '#FFFFFF' ? '#000' : acc, sw: .22, maxW, alpha, lh: 1.22 }); break;
    case 'cinema': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size: size * .8, weight: 700, family: SERIF, fill: '#fff', hl: acc, ls: size * .25, maxW, alpha, shadow: 'rgba(0,0,0,.6)' }); break;
    case 'hand': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size: size * .85, weight: 900, family: SERIF, fill: '#fff', hl: acc === '#FFFFFF' ? '#FFE9A8' : acc, maxW, alpha, shadow: 'rgba(0,0,0,.7)', ls: size * .04 }); break;
    case 'neon': r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: '#fff', hl: '#fff', glow: acc === '#FFFFFF' ? '#3df2ff' : acc, maxW, alpha }); break;
    case 'news': {
      ctx.save(); ctx.globalAlpha = alpha; const fs = size * .62; ctx.font = `900 ${fs}px ${FONT}`; const txt = Tt.text.replace(/\*/g, '').split('\n')[0], tw = Math.min(W * .86, ctx.measureText(txt).width), bx = W * .06, bw = tw + fs * 1.4, bh = fs * 1.7, slide = clamp(ot / .35, 0, 1), x0 = bx - (1 - slide) * (bw + bx);
      ctx.fillStyle = acc; ctx.fillRect(x0, cy - bh / 2 - fs * .55, fs * 3.2, fs * .55); ctx.fillStyle = darkTxt ? '#111' : '#fff'; ctx.font = `900 ${fs * .4}px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText('焦點', x0 + fs * .3, cy - bh / 2 - fs * .27);
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fillRect(x0, cy - bh / 2, bw, bh); ctx.fillStyle = acc; ctx.fillRect(x0, cy - bh / 2, fs * .22, bh);
      ctx.fillStyle = '#111'; ctx.font = `900 ${fs}px ${FONT}`; ctx.fillText(txt, x0 + fs * .6, cy, tw); ctx.restore(); r = { w: bw, h: bh, top: cy - bh / 2 }; break;
    }
    case 'tag': ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-.06); ctx.translate(-W / 2, -cy); r = drawText(ctx, Tt.text, { cx: W / 2, cy, size, weight: 900, fill: darkTxt ? '#111' : '#fff', hl: darkTxt ? '#E8322C' : '#FFE100', box: acc, maxW, alpha, lh: 1.36, shadow: 'rgba(0,0,0,.45)' }); ctx.restore(); break;
    case 'typing': { const n = [...Tt.text.replace(/\*/g, '')].length, k = Math.floor(clamp((exporting || playing ? ot : 99) / Math.max(.6, n * .09), 0, 1) * n); let cnt = 0, out = ''; for (const ch of Tt.text) { if (ch !== '*' && ch !== '\n') cnt++; if (cnt > k) break; out += ch; } r = drawText(ctx, out + (k < n && Math.floor(ot * 3) % 2 === 0 ? '▍' : ''), { cx: W / 2, cy, size: size * .8, weight: 700, family: '"Courier New",ui-monospace,' + FONT, fill: '#fff', hl: acc === '#FFFFFF' ? '#FFE100' : acc, maxW, alpha, shadow: 'rgba(0,0,0,.7)' }); break; }
    case 'bubble': { ctx.save(); ctx.globalAlpha = alpha; ctx.font = `900 ${size * .8}px ${FONT}`; const lines = Tt.text.replace(/\*/g, '').split('\n'), tw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width))), bw = tw + size * 1.1, bh = lines.length * size * 1.05 + size * .7, bx = W / 2 - bw / 2, by = cy - bh / 2;
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = size * .4; ctx.fillStyle = '#fff'; rr(ctx, bx, by, bw, bh, size * .45); ctx.fill(); ctx.beginPath(); ctx.moveTo(bx + bw * .22, by + bh - 2); ctx.lineTo(bx + bw * .16, by + bh + size * .55); ctx.lineTo(bx + bw * .36, by + bh - 2); ctx.fill(); ctx.restore();
      r = drawText(ctx, Tt.text, { cx: W / 2, cy, size: size * .8, weight: 900, fill: '#111', hl: acc === '#FFFFFF' || acc === '#FFD400' ? '#E8322C' : acc, maxW, alpha, lh: 1.3 }); break; }
    case 'gradient': { const g = ctx.createLinearGradient(0, cy - size, 0, cy + size); g.addColorStop(0, '#fff'); g.addColorStop(1, acc === '#FFFFFF' ? '#FFD400' : acc); r = drawText(ctx, Tt.text, { cx: W / 2, cy, size: size * 1.05, weight: 900, fill: g, hl: '#fff', stroke: 'rgba(0,0,0,.85)', sw: .2, maxW, alpha, lh: 1.2 }); break; }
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
// 讀影片長度與尺寸。iPhone/iPad 的 Safari 有時要放進頁面、等到 loadeddata 才拿得到尺寸
function probeVideo(file) {
  return new Promise((res) => {
    const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', '');
    v.style.cssText = 'position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;top:0';
    document.body.appendChild(v);
    const url = URL.createObjectURL(file); let done = false, t2 = 0;
    const ok = () => isFinite(v.duration) && v.duration > 0;
    const fin = () => {
      if (done) return; done = true; clearTimeout(t1); clearTimeout(t2);
      const r = ok() ? { url, dur: v.duration, vw: v.videoWidth || 1080, vh: v.videoHeight || 1920 } : null;
      if (!r) URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); v.remove(); res(r);
    };
    const check = () => { if (!ok()) return; if (v.videoWidth) fin(); else if (!t2) t2 = setTimeout(fin, 1200); };
    ['loadedmetadata', 'loadeddata', 'durationchange', 'resize'].forEach((ev) => v.addEventListener(ev, check));
    v.onerror = () => fin();
    const t1 = setTimeout(fin, 8000);
    v.src = url;
  });
}
// <video> 讀不到時（某些格式只能解碼、不能直接播放），改用 mp4box 讀長度與尺寸
async function probe(file) {
  const r = await probeVideo(file); if (r) return r;
  try {
    await loadScript('vendor/mp4box.min.js'); await loadScript('vdec.js?v=1');
    const v = await HLVD.open(file); if (!v || !v.samples.length) return null;
    const last = v.samples.reduce((m, x) => Math.max(m, x.cts + x.dur), 0);
    return { url: URL.createObjectURL(file), dur: last, vw: v.displayW, vh: v.displayH, vd: v };
  } catch (e) { return null; }
}
let adding = false;
async function addFiles(list) {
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
    const m = await probe(f); if (!m) { failed++; continue; }
    const c = { id: uid(), file: f, url: m.url, key: f.name + ':' + f.size, name: f.name, dur: m.dur, vw: m.vw, vh: m.vh, in: 0, out: m.dur, cuts: [], thumbs: [], vd: m.vd || null };
    if (c.out > room) { c.out = room; trimmed = true; }
    if (!pid) newProjectId(files);
    clips.push(c); clipReg.set(c.id, c); makeThumbs(c); backupClip(c);
    if (!shown) { shown = true; showClips(true, files.length === 1); } else { rebuild(); renderClips(); }
  }
  adding = false; $('#hint').hidden = tab !== 'wm'; if (tab === 'wm') $('#hint').textContent = '在畫面上拖曳框出浮水印';
  if (!clips.length) { $('#empty').hidden = false; toast(failed ? '這個影片格式在此瀏覽器無法播放（部分 Android 不支援 iPhone 的 HEVC），請先轉成 MP4' : '沒有加入影片', 5000); return; }
  if (first && files.length > 1) restoreProject();
  if (failed) toast(`有 ${failed} 支影片無法讀取（格式不支援）`, 4000);
  if (skipped || trimmed) {
    const lim = P.pro ? '付費會員最多合併 20 段、總長 20 分鐘' : '免費會員最多合併 3 段、總長 3 分鐘';
    if (P.pro) toast(`${lim}，超過的部分已${trimmed ? '自動修剪' : '略過'}`, 4500);
    else setTimeout(() => needPro(`${lim}，超過的部分已${trimmed ? '自動修剪' : '略過'}。升級付費會員可合併 20 段、總長 20 分鐘。`), 300);
  }
  if (!vids[1].src || vids[1]._url === vids[0]._url) loadInto(vids[1], clips[1] || clips[0]);
  rebuild(); renderClips(); syncUI(); if (!first) seek(pos);
  histPush(true); persistSoon(); $('#projName').value = projName; loadWaves();
}
function showClips(first, restore) {
  if (first && restore) restoreProject();
  if (!vids[0].src) loadInto(vids[0], clips[0]);
  if (first && S.fit === 'blur' && clips[0].vw < clips[0].vh) S.fit = 'cover';
  $('#exportBtn').disabled = false;
  rebuild(); renderClips(); syncUI(); setCanvasSize(); seek(0);
}
function restoreProject() {
  let saved = null; try { saved = JSON.parse(localStorage.getItem(projKey()) || 'null'); } catch (e) {}
  if (saved && saved.clips?.length === clips.length) {
    S = normS(saved.S); loadOutroImg(); if (MUSIC[S.music.id]) musicBufFor(S.music.id).then((b) => { musicBuf = b; renderAudio(); }).catch(() => {});
    saved.clips.forEach((m, i) => { const c = clips[i]; c.id = m.id; c.in = clamp(m.in, 0, c.dur); c.out = clamp(m.out, c.in + .3, c.dur); c.cuts = m.cuts || []; });
    if (!plan().pro) { const room = 180; let used = 0; clips.forEach((c) => { if (used + c.out - c.in > room) c.out = Math.max(c.in + .3, c.in + room - used); used += c.out - c.in; }); }
    toast('已還原這組影片上次的編輯');
  }
}
['#file', '#file2'].forEach((s) => $(s).addEventListener('change', (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) { toast(`已選 ${fs.length} 支影片，讀取中…`); addFiles(fs); } }));
// 整塊上傳區都能點（用程式開啟選檔，iPhone/iPad 也有反應）
$('#empty').addEventListener('click', (e) => { if (e.target.id !== 'file') $('#file').click(); });
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

// 縮圖（每段影片各自產生，時間軸依剪接後的時間取最近的縮圖）
const thumbQ = []; let thumbBusy = false;
function makeThumbs(c) { thumbQ.push(c); if (!thumbBusy) thumbWork(); }
const idle = () => new Promise((res) => { const f = () => (playing || exporting || adding || switching || (active && active.readyState < 2) ? setTimeout(f, 400) : res()); f(); });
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
      const cc = document.createElement('canvas'); cc.width = tw; cc.height = th; try { cc.getContext('2d').drawImage(tv, 0, 0, tw, th); } catch (e) {}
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
  el.innerHTML = clips.length ? clips.map((c, i) => `<div class="ci${c === cc ? ' cur' : ''}" data-i="${i}"><canvas width="64" height="40"></canvas><div class="nm"><b>${i + 1}. ${escH(c.name)}</b><span>${fmt(c.in)} → ${fmt(c.out)}（${(c.out - c.in).toFixed(1)} 秒）${c.cuts.length ? `・已刪 ${c.cuts.length} 處停頓` : ''}</span></div><button data-a="up" aria-label="上移">↑</button><button data-a="down" aria-label="下移">↓</button><button class="x" data-a="del" aria-label="刪除">✕</button></div>`).join('') : '<p class="note">還沒有影片。</p>';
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
$('#splitBtn').addEventListener('click', () => {
  const r = toSrc(pos); if (!r) return; const c = r.c, st = r.st, P = plan();
  if (clips.length >= P.maxClips) { if (P.pro) toast('最多 20 段'); else needPro('免費會員最多 3 段影片。'); return; }
  if (st - c.in < .3 || c.out - st < .3) { toast('太靠近開頭或結尾，無法分割'); return; }
  const n = { ...c, id: uid(), in: st, cuts: c.cuts.filter((x) => x.s >= st) }; clipReg.set(n.id, n); c.cuts = c.cuts.filter((x) => x.s < st); n.out = c.out; c.out = st;
  S.subs.forEach((x) => { if (x.clip === c.id && x.s >= st) x.clip = n.id; });
  clips.splice(clips.indexOf(c) + 1, 0, n); rebuild(); renderClips(); save(); toast('已分割成兩段');
});
$('#setIn').addEventListener('click', () => { const r = toSrc(pos); if (!r) return; r.c.in = clamp(r.st, 0, r.c.out - .3); rebuild(); renderClips(); save(); seek(toTL(r.c.id, kept(r.c)[0]?.[0] ?? r.c.in) ?? 0); });
$('#setOut').addEventListener('click', () => { const r = toSrc(pos); if (!r) return; r.c.out = clamp(r.st, r.c.in + .3, r.c.dur); rebuild(); renderClips(); save(); });

// ---------- 專案：自動儲存（IndexedDB＋影片複本）、復原／重做、區間刪除、鍵盤 ----------
let pid = null, projName = '', applyingHist = false;
const clipReg = new Map(); // 所有出現過的片段（刪除後仍保留，供復原）
const hist = [], fut = []; let histT = 0;
const snap = () => JSON.stringify({ S, clips: clips.map((c) => ({ id: c.id, in: c.in, out: c.out, cuts: c.cuts })) });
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
  clips = o.clips.map((m) => { const c = clipReg.get(m.id); if (!c) return null; c.in = m.in; c.out = m.out; c.cuts = m.cuts || []; return c; }).filter(Boolean);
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
        backed: clips.every((c) => c.stored), state: { S, clips: clips.map((c) => ({ id: c.id, key: c.key, name: c.name, type: c.file?.type || '', size: c.file?.size || 0, dur: c.dur, vw: c.vw, vh: c.vh, in: c.in, out: c.out, cuts: c.cuts, store: c.store || '', stored: !!c.stored })) } });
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
  metas.forEach((m, i) => { const f = files[i]; const c = { id: m.id, file: f, url: URL.createObjectURL(f), key: m.key, name: m.name, dur: m.dur, vw: m.vw, vh: m.vh, in: m.in, out: m.out, cuts: m.cuts || [], thumbs: [], vd: null, store: m.store, stored: m.stored }; clips.push(c); clipReg.set(c.id, c); makeThumbs(c); });
  S = normS(rec.state.S, true); loadOutroImg(); if (MUSIC[S.music.id]) musicBufFor(S.music.id).then((b) => { musicBuf = b; renderAudio(); }).catch(() => {});
  loadInto(vids[0], clips[0]); loadInto(vids[1], clips[1] || clips[0]);
  $('#exportBtn').disabled = false; $('#hint').hidden = true;
  rebuild(); renderClips(); syncUI(); setCanvasSize(); seek(0); histPush(true);
  clips.forEach((c) => { if (!c.stored) backupClip(c); });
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
    const x = Math.max(a, sg.t0), y = Math.min(b, sg.t0 + (sg.e - sg.s)); if (y <= x) continue;
    sg.c.cuts.push({ s: +(sg.s + (x - sg.t0)).toFixed(3), e: +(sg.s + (y - sg.t0)).toFixed(3), man: 1 }); removed += y - x;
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
  $('#marks').innerHTML = total ? S.subs.filter((x) => !x.del).map((x) => { const a = toTL(x.clip, x.s), b = toTL(x.clip, Math.min(x.e, x.s + 30)); return a == null ? '' : `<i style="left:${a / total * 100}%;width:${Math.max(.4, ((b ?? a + .5) - a) / total * 100)}%"></i>`; }).join('') + S.sfx.map((x) => { const T = x.outro ? (S.outro.on ? vtotal + x.t : null) : toTL(x.clip, x.st); return T == null ? '' : `<b style="left:${T / total * 100}%"></b>`; }).join('') : '';
}

// ---------- 主迴圈 ----------
let lastCur = null, lastClip = null;
function loop() {
  requestAnimationFrame(loop);
  if (!segs.length) return;
  if (playing && !switching) {
    if (inOutro) {
      pos = Math.min(total, outroPos0 + (performance.now() - outroClock) / 1000 * S.speed);
      if (pos >= total - .001) { sfxTick(); if (exporting) stopExport(false); else { stopPlay(); seek(0); } }
    } else {
      const sg = segs[curSeg];
      if (sg) { const st = active.currentTime; pos = sg.t0 + clamp(st - sg.s, 0, sg.e - sg.s); if (st >= sg.e - .04 || active.ended) advance(); }
    }
    if (playing) { sfxTick(); if (stopAt != null && pos >= stopAt) stopPlay(); }
  }
  if (fastRunning) return;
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
  const st = tp.set;
  S.tpl = tp.id; S.filter = st.filter; S.fx = { ...st.fx }; S.sub.style = st.sub; S.title.style = st.title; S.accent = st.accent;
  S.title.dur = st.titleDur || 0; S.title.sticker = st.sticker || ''; S.label = st.label || ''; S.trans = st.trans || 'none';
  if (tp.sample && (!S.title.text.trim() || TEMPLATES.some((x) => x.sample === S.title.text))) S.title.text = tp.sample;
  if (tp.id === 'none' && TEMPLATES.some((x) => x.sample === S.title.text)) S.title.text = '';
  S.adj = DEF().adj; ensureFont(S.title.text + S.label);
  if (!silent) { syncUI(); save(); toast(`已套用「${tp.n}」`); }
}
let tplCat = '全部';
const TPL_CATS = ['全部', '口播', '生活', '商業', '動感', '電影', '可愛'];
function renderTpls() {
  const pro = plan().pro;
  if ($('#tplCats')) chips($('#tplCats'), TPL_CATS.map((c) => [c, c === '全部' ? `全部 ${TEMPLATES.length}` : c]), tplCat, (v) => { tplCat = v; renderTpls(); });
  $('#tpls').innerHTML = TEMPLATES.filter((t) => tplCat === '全部' || t.cat === tplCat).map((t) => `<button class="tpl${S.tpl === t.id ? ' on' : ''}" data-id="${t.id}">${t.pro && !pro ? lockTag : ''}<div class="th" style="background:${t.bg}">${t.e}<em>${escH((t.sample || '').replace(/\*/g, ''))}</em></div><b>${t.n}</b><span>${t.d}</span></button>`).join('');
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
const OACx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const loadScript = (src) => new Promise((res, rej) => { if (document.querySelector(`script[data-src="${src}"]`)) return res(); const sc = document.createElement('script'); sc.src = src; sc.dataset.src = src; sc.onload = res; sc.onerror = () => rej(new Error('載入失敗：' + src)); document.head.appendChild(sc); });
function decodeAB(buf) { const oc = new OACx(1, 1, 44100); return new Promise((res, rej) => { const p = oc.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); }); }
async function to16k(ab) {
  const sr = 16000, len = Math.max(1, Math.ceil(ab.duration * sr));
  try { const oc = new OACx(1, len, sr), src = oc.createBufferSource(); src.buffer = ab; src.connect(oc.destination); src.start(); return (await oc.startRendering()).getChannelData(0); }
  catch (e) { const d0 = ab.getChannelData(0), d1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null, ratio = ab.sampleRate / sr, n = ab.length, out = new Float32Array(len); for (let i = 0; i < len; i++) { const j = Math.min(n - 1, Math.floor(i * ratio)); out[i] = d1 ? (d0[j] + d1[j]) / 2 : d0[j]; } return out; }
}
// 取得 16kHz 單聲道聲音。MP4／MOV 只抽聲音軌、每次處理 1 分鐘（不會把整支影片讀進記憶體）；其他格式才整檔解碼
async function decode16k(c, onProgress = () => {}) {
  if (audioCache.has(c.url)) return audioCache.get(c.url);
  let out = null;
  try {
    await loadScript('vendor/mp4box.min.js'); await loadScript('aac.js?v=3');
    const chunks = await HLAAC.extractAdts(c.file, { chunkSec: 60, onProgress: (p) => onProgress(p * .3) });
    if (chunks && chunks.length) {
      out = new Float32Array(Math.ceil((c.dur + 2) * 16000));
      for (const [i, ch] of chunks.entries()) {
        const pcm = await to16k(await decodeAB(await ch.blob.arrayBuffer())), at = Math.round(ch.t0 * 16000);
        if (at < out.length) out.set(pcm.subarray(0, out.length - at), at);
        onProgress(.3 + .7 * (i + 1) / chunks.length);
      }
    } else if (chunks === null && /\.(mov|mp4|m4v)$/i.test(c.name)) {
      // 是 MP4 但找不到 AAC 聲音軌：可能沒有聲音
    }
  } catch (e) { console.warn('抽取聲音軌失敗，改用整檔解碼', e); out = null; }
  if (!out) {
    if (c.file.size > 600 * 1048576) throw new Error('影片太大，無法在手機上讀取聲音（建議先分割或壓縮）');
    onProgress(.1);
    out = await to16k(await decodeAB(await c.file.arrayBuffer()));
    onProgress(1);
  }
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
const HALLU = /amara|字幕由|字幕提供|字幕志願|請不吝點贊|點贊.{0,4}訂閱.{0,4}轉發|訂閱.{0,4}轉發.{0,4}打賞|打賞支持|明鏡與點點|點點欄目|字幕組|^\s*(謝謝|感謝|多謝)(大家)?(觀看|收看|收聽)[。！!]*\s*$|^\s*[(（\[【].*[)）\]】]\s*$|^\s*(www\.|https?:)/i;
// 把重複三次以上的字詞縮成一次（Whisper 在雜音處常會一直重複）
function dedupe(t) { return t.replace(/(.{1,8}?)\1{2,}/gu, '$1').trim(); }
function splitChunk(text, s, e) {
  text = text.trim(); const chars = [...text]; if (chars.length <= 16) return [[text, s, e]];
  const parts = text.split(/(?<=[，。！？,.!?；;、\s])/).map((x) => x.trim()).filter(Boolean); const out = []; let buf = '';
  for (const p of parts) { if ([...buf + p].length > 16 && buf) { out.push(buf); buf = ''; } buf += p; while ([...buf].length > 18) { out.push([...buf].slice(0, 15).join('')); buf = [...buf].slice(15).join(''); } }
  if (buf) out.push(buf);
  const tot = out.reduce((a, x) => a + [...x].length, 0); let t = s;
  return out.map((x) => { const d = (e - s) * [...x].length / tot; const r = [x.replace(/[，,、。]$/, ''), t, t + d]; t += d; return r; });
}
// 找出有講話的段落（依音量），合併成 2～12 秒的小段，太長的在最安靜處切開
function speechWindows(a, from, to) {
  const sr = 16000, fr = 320, fs = fr / sr, i0 = Math.floor(from / fs), i1 = Math.floor(to / fs), n = Math.max(0, i1 - i0), rms = new Float32Array(n);
  for (let k = 0; k < n; k++) { let s = 0; const o = (i0 + k) * fr; for (let j = 0; j < fr; j++) { const v = a[o + j] || 0; s += v * v; } rms[k] = Math.sqrt(s / fr); }
  if (!n) return [];
  const sorted = Float32Array.from(rms).sort(), q = (p) => sorted[Math.min(n - 1, Math.floor(n * p))];
  const noise = q(.1), speech = q(.9), thr = Math.max(.004, noise + (speech - noise) * .1);
  if (speech < .0004) return []; // 幾乎沒有聲音（小聲的錄音也要抓得到）
  let spans = [], st = -1, quiet = 0;
  for (let k = 0; k <= n; k++) {
    const loud = k < n && rms[k] >= thr;
    if (loud) { if (st < 0) st = k; quiet = 0; }
    else if (st >= 0) { quiet++; if (quiet > .35 / fs || k === n) { spans.push([st, k - quiet + 1]); st = -1; quiet = 0; } }
  }
  spans = spans.filter(([x, y]) => (y - x) * fs >= .2).map(([x, y]) => [Math.max(0, x - .15 / fs), Math.min(n, y + .2 / fs)]);
  const win = [];
  for (const [x, y] of spans) {
    const last = win[win.length - 1];
    if (last && (x - last[1]) * fs < .6 && (y - last[0]) * fs <= 12) last[1] = y; else win.push([x, y]);
  }
  const out = [];
  for (let [x, y] of win) {
    while ((y - x) * fs > 25) { let cut = x + Math.floor(15 / fs), m = Infinity; for (let k = cut; k < x + 25 / fs; k++) if (rms[k] < m) { m = rms[k]; cut = k; } out.push([x, cut]); x = cut; }
    out.push([x, y]);
  }
  return out.map(([x, y]) => [from + x * fs, from + y * fs]);
}
// 音量正規化：小聲的錄音放大到接近滿格（最多放大 30 倍）
function normalizeAudio(a) { let m = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } const g = m > 0 ? Math.min(30, .9 / m) : 1; if (Math.abs(g - 1) < .05) return a; const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * g; return o; }
const asrWordList = () => [...new Set(String(S.asrWords || '').split(/[\s,，、;；\n]+/).map((w) => w.trim()).filter((w) => w.length >= 2 && w.length <= 12))].slice(0, 40);
// 同音字校正：辨識結果裡和「常用詞」唸法相同（不分聲調、zh/z、ing/in 等台灣口音常混）的字，換成常用詞
async function wordFixer(words) {
  const han = words.filter((w) => /\p{Script=Han}/u.test(w)); if (!han.length) return (t) => t;
  try { await loadScript('vendor/pinyin-pro.min.js'); } catch (e) { return (t) => t; }
  const P = window.pinyinPro; if (!P) return (t) => t;
  const fz = (y) => y.replace(/^zh/, 'z').replace(/^ch/, 'c').replace(/^sh/, 's').replace(/ing$/, 'in').replace(/eng$/, 'en').replace(/^n(?=[aeiou])/, 'l');
  const py = (s) => P.pinyin(s, { toneType: 'none', type: 'array' }).map(fz);
  const list = han.map((w) => ({ w, chars: [...w], p: py(w) })).filter((x) => x.p.length === x.chars.length).sort((a, b) => b.chars.length - a.chars.length);
  return (text) => {
    const ch = [...text], tp = py(text); if (tp.length !== ch.length) return text;
    for (const k of list) {
      const n = k.chars.length;
      for (let i = 0; i + n <= ch.length; i++) {
        let ok = true; for (let j = 0; j < n; j++) if (tp[i + j] !== k.p[j] || !/\p{Script=Han}/u.test(ch[i + j])) { ok = false; break; }
        if (ok) { for (let j = 0; j < n; j++) { ch[i + j] = k.chars[j]; tp[i + j] = k.p[j]; } i += n - 1; }
      }
    }
    return ch.join('');
  };
}
let asrCancel = false; const asrWait = new Map(); let asrHello = null;
const STAGE_MSG = {
  import: '語音辨識程式下載失敗（需要能連到 cdn.jsdelivr.net）。請換個網路（例如 Wi-Fi）再試。',
  model: '語音模型下載或載入失敗（需要能連到 huggingface.co）。可能是網路中斷，或手機記憶體不足：請關掉其他 App、改用「輕量」模式再試。',
  run: '辨識時出錯，通常是手機記憶體不足：請關掉其他分頁與 App、改用「輕量」模式，或把影片分割成較短的片段。',
  killed: '手機把語音辨識程式關掉了（記憶體不足）。請關掉其他分頁與 App、改用「輕量」模式，或把影片分割成較短的片段。',
  timeout: '辨識太久沒有回應（手機效能或記憶體不足）。請改用「輕量」模式，或把影片分割成較短的片段。',
};
function asrFail(stage, detail) { const e = new Error(STAGE_MSG[stage] || '辨識失敗'); e.stage = stage; e.detail = detail || ''; return e; }
function asrReset(err) { if (asrW) { try { asrW.terminate(); } catch (e) {} } asrW = null; asrHello = null; asrWait.forEach((w) => w.rej(err)); asrWait.clear(); }
function asrWorker() {
  if (asrW) return asrHello;
  asrW = new Worker('asr-worker.js?v=2', { type: 'module' });
  asrHello = new Promise((res, rej) => {
    const to = setTimeout(() => { rej(asrFail('import', '逾時')); asrReset(asrFail('import', '逾時')); }, 60000);
    asrW.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'hello') { clearTimeout(to); res(); }
      else if (m.type === 'fatal') { clearTimeout(to); const err = asrFail(m.stage, m.message); rej(err); asrReset(err); }
      else if (m.type === 'load') { const p = m.total ? m.loaded / m.total : 0; $('#asrBarW').hidden = false; $('#asrBar').style.width = (p * 100).toFixed(1) + '%'; $('#asrStat').textContent = `下載語音模型 ${Math.round(p * 100)}%（只有第一次需要，之後會快取）`; asrPing(); }
      else if (m.type === 'ready') { $('#asrStat').textContent = `模型就緒（${m.device === 'webgpu' ? 'GPU 加速' : '一般模式'}），開始辨識…`; asrPing(); }
      else if (asrWait.has(m.id)) { const w = asrWait.get(m.id); asrWait.delete(m.id); clearTimeout(w.to); if (m.type === 'done') w.res(m.chunks || [{ s: 0, e: null, text: m.text || '' }]); else w.rej(asrFail(m.stage || 'run', m.message)); }
    };
    asrW.onerror = (e) => { clearTimeout(to); e.preventDefault?.(); const err = asrFail(asrHello && asrW ? 'killed' : 'import', e.message); rej(err); asrReset(err); };
  });
  asrHello.catch(() => {});
  return asrHello;
}
// 下載模型時有進度就重設逾時計時
let asrPing = () => {};
async function asrRun(audio, model, prompt) {
  await asrWorker();
  return new Promise((res, rej) => {
    const id = uid(), lim = () => 90000 + audio.length / 16000 * 8000;
    const w = { res, rej, to: 0 };
    const arm = () => { clearTimeout(w.to); w.to = setTimeout(() => { asrWait.delete(id); const err = asrFail('timeout'); rej(err); asrReset(err); }, lim()); };
    asrPing = arm; arm(); asrWait.set(id, w);
    asrW.postMessage({ id, audio, model: MODELS[model].id, lite: IS_MOBILE || model === 'tiny', prompt: prompt || '', words: asrWordList() }, [audio.buffer]);
  });
}
let subRenderT = 0;
const liveRender = () => { clearTimeout(subRenderT); subRenderT = setTimeout(() => { rebuild(); renderSubList(); }, 250); };
$('#asrBtn').addEventListener('click', async () => {
  if (asrBusy) { asrCancel = true; $('#asrBtn').textContent = '停止中…'; return; }
  if (!segs.length) { toast('請先加入影片'); return; }
  if (!HL.user && !HL.open()) { HL.needActive('自動辨識字幕'); return; }
  if (HL.needActive('自動辨識字幕')) return;
  const P = plan();
  if (MODELS[S.model].pro && !P.pro) { needPro('高精準模式是付費功能。'); return; }
  asrBusy = true; asrCancel = false; $('#asrBtn').textContent = '停止辨識'; $('#asrNote').textContent = '';
  if (playing) togglePlay();
  let added = 0, limited = false, done = 0, totalSpeech = 0; const t0 = performance.now(), notes = [];
  try {
    const conv = await loadOpenCC();
    // 1) 先讀聲音、找出有講話的段落
    const jobs = [];
    for (const [i, c] of clips.entries()) {
      const lab = clips.length > 1 ? `第 ${i + 1}/${clips.length} 段` : '影片';
      $('#asrStat').textContent = `讀取${lab}的聲音…`;
      let a; try { a = await decode16k(c, (p) => { $('#asrStat').textContent = `讀取${lab}的聲音 ${Math.round(p * 100)}%…`; }); }
      catch (e) { console.warn(e); notes.push(`第 ${i + 1} 段讀不到聲音（${e.message || '可能沒有聲音軌'}），已略過`); $('#asrNote').textContent = notes.join('；'); continue; }
      let s0 = c.in, s1 = c.out; if (s1 - s0 > P.asrLimit) { s1 = s0 + P.asrLimit; limited = true; }
      let wins = speechWindows(a, s0, s1);
      if (!wins.length) { // 偵測不到講話段落但有聲音：改成每 20 秒一段整段辨識，不漏掉
        let m = 0; for (let x = Math.floor(s0 * 16000), y = Math.min(a.length, Math.floor(s1 * 16000)); x < y; x += 4) m = Math.max(m, Math.abs(a[x]));
        if (m > .002) for (let t = s0; t < s1 - .3; t += 20) wins.push([t, Math.min(s1, t + 20)]);
      }
      if (!wins.length) { notes.push(`第 ${i + 1} 段沒有偵測到說話聲`); $('#asrNote').textContent = notes.join('；'); }
      for (const [ws, we] of wins) { jobs.push({ c, a, ws, we, i }); totalSpeech += we - ws; }
      S.subs = S.subs.filter((x) => !(x.clip === c.id && x.auto && x.s >= s0 - .01 && x.s < s1));
    }
    rebuild(); renderSubList();
    if (!jobs.length) { $('#asrStat').textContent = '沒有偵測到說話的聲音。'; throw null; }
    $('#asrBarW').hidden = false; $('#asrBar').style.width = '0%';
    // 2) 一小段一小段辨識，辨識好就先出字幕
    const words = asrWordList(), prompt = words.length ? `以下是繁體中文的影片字幕，內容有標點符號。關鍵字：${words.join('、')}。` : '';
    const fix = await wordFixer(words);
    let model = S.model;
    for (const [k, j] of jobs.entries()) {
      if (asrCancel) break;
      const audio = normalizeAudio(j.a.slice(Math.floor(j.ws * 16000), Math.floor(j.we * 16000)));
      let chunks;
      try { chunks = await asrRun(audio.slice(), model, prompt); }
      catch (err) {
        // 標準模型在手機上撐不住：自動改用輕量模型，從這一小段重來
        if (model !== 'tiny' && ['killed', 'timeout', 'run', 'model'].includes(err.stage)) { model = 'tiny'; notes.push('手機記憶體不足，已自動改用「輕量」模式'); $('#asrNote').textContent = notes.join('；'); chunks = await asrRun(audio.slice(), model, prompt); }
        else throw err;
      }
      // 常用詞被模型「照念」（同一詞在一小段出現兩次以上）：這段改用不加提示重新辨識
      if (prompt && chunks.length === 1 && words.some((w) => conv(chunks[0].text || '').split(w).length > 2)) { try { const c2 = await asrRun(audio.slice(), model, ''); if (c2[0] && c2[0].text && c2[0].text.trim().length >= 2) chunks = c2; } catch (e) {} }
      const len = j.we - j.ws, list = chunks.filter((x) => x.text && x.text.trim());
      for (const [ci, ch] of list.entries()) {
        const text = fix(dedupe(conv(ch.text))); if (!text || HALLU.test(text) || !/[\p{L}\p{N}]/u.test(text)) continue;
        // 只有一句時直接用講話段落的起訖時間（比模型給的時間準）
        let s = j.ws + (list.length === 1 ? 0 : clamp(ch.s ?? 0, 0, len)), e = j.ws + (list.length === 1 ? len : clamp(ch.e ?? len, 0, len));
        if (ci === list.length - 1) e = j.we; if (e - s < .4) e = Math.min(j.we, s + .4);
        for (const [t, a2, b2] of splitChunk(text, s, e)) { S.subs.push({ id: uid(), clip: j.c.id, s: +a2.toFixed(2), e: +Math.min(b2, j.c.out).toFixed(2), text: t, del: false, auto: true }); added++; }
      }
      done += len;
      const pc = done / totalSpeech, el = (performance.now() - t0) / 1000, eta = pc > .05 ? Math.max(0, Math.round(el / pc - el)) : null;
      $('#asrBar').style.width = (pc * 100).toFixed(1) + '%';
      $('#asrStat').textContent = `辨識中 ${Math.round(pc * 100)}%（${clips.length > 1 ? `影片 ${j.i + 1}，` : ''}第 ${k + 1}/${jobs.length} 小段${eta != null ? `，約剩 ${eta >= 60 ? Math.ceil(eta / 60) + ' 分鐘' : eta + ' 秒'}` : ''}）字幕會一句句出現在下方`;
      ensureFont(S.subs.slice(-6).map((x) => x.text).join('')); liveRender();
    }
    $('#asrBarW').hidden = true;
    $('#asrStat').textContent = (asrCancel ? '已停止。' : '完成！') + (added ? `產生 ${added} 句字幕，可在下方逐句修改，或到「快剪」刪掉不要的句子。` : '沒有辨識到說話內容。');
    if (limited) $('#asrNote').innerHTML = HL.payOff() ? '免費會員每段影片只辨識前 1 分鐘。' : `免費會員每段影片只辨識前 1 分鐘。<a href="#" id="asrUp">升級付費會員</a>可辨識完整長度。`;
  } catch (e) {
    if (e) { console.error(e); $('#asrBarW').hidden = true; $('#asrStat').textContent = '辨識失敗：' + (e.stage ? e.message : e.message + '。手機記憶體不足時，可以改用「輕量」模式、分割成較短的片段，或改用貼上講稿。');
      $('#asrNote').textContent = [notes.join('；'), e.detail ? `（技術資訊：${e.stage || ''} ${String(e.detail).slice(0, 160)}）` : ''].filter(Boolean).join(' '); }
  }
  clearTimeout(subRenderT); rebuild(); renderSubList(); save();
  asrBusy = false; asrCancel = false; $('#asrBtn').textContent = '開始辨識';
});
$('#asrWords').addEventListener('input', (e) => { S.asrWords = e.target.value; save(); });
$('#repBtn').addEventListener('click', () => {
  const a = $('#repFrom').value, b = $('#repTo').value; if (!a) { toast('請輸入要找的字'); return; }
  let n = 0; S.subs.forEach((x) => { if (x.text.includes(a)) { x.text = x.text.split(a).join(b); n++; } });
  if (b && b.length >= 2 && !asrWordList().includes(b)) { S.asrWords = (S.asrWords ? S.asrWords + '、' : '') + b; $('#asrWords').value = S.asrWords; }
  renderSubList(); save(); toast(n ? `已取代 ${n} 句；「${b}」也加進常用詞，下次辨識會更準` : '沒有找到');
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
  if (!plan().pro && x.del) toast(HL.payOff() ? '已刪除（預覽）。匯出剪好的版本屬進階功能，尚未開放' : '已刪除（預覽）。匯出剪好的版本需要付費會員');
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
    if (!plan().pro && n) toast(HL.payOff() ? '已刪除停頓（預覽）。匯出剪好的版本屬進階功能，尚未開放' : '已刪除停頓（預覽）。匯出剪好的版本需要付費會員', 3500);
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
function setMusic(id, buf, name) { musicStop(); S.music.id = id; S.music.name = name || ''; S.music.offset = 0; musicBuf = buf; renderAudio(); save(); if (playing) musicStart(); }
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
  const p = fetch(`music/${k}.m4a?v=1`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then(decodeAB).catch(() => HLM.genMusic(k)); musicCache.set(k, p); if (musicCache.size > 6) musicCache.delete(musicCache.keys().next().value); return p; }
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
$('#musicOff').addEventListener('click', () => setMusic('', null, ''));
$('#musicIn').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  ensureAudio(); $('#musicInfo').textContent = '讀取音樂中…';
  try { const b = await HLM.decodeFile(f); setMusic('file', b, f.name.replace(/\.[^.]+$/, '').slice(0, 30)); toast('已加入音樂'); }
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
  chips($('#speeds'), [[.5, '0.5x'], [.75, '0.75x'], [1, '1x'], [1.25, '1.25x'], [1.5, '1.5x'], [2, '2x']], S.speed, (v) => { S.speed = +v; active.playbackRate = S.speed; rebuild(); syncEdit(); save(); });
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
  if ($('#asrWords') && document.activeElement !== $('#asrWords')) $('#asrWords').value = S.asrWords || '';
  const pro = plan().pro;
  chips($('#subStyles'), Object.entries(SUBSTYLES).map(([k, v]) => [k, v.n]), S.sub.style, (v) => { S.sub.style = v; syncSub(); save(); });
  range('subSize', () => S.sub.size, (v) => (S.sub.size = v), pct); range('subY', () => S.sub.y, (v) => (S.sub.y = v), pct);
  chips($('#asrModels'), Object.entries(MODELS).map(([k, m]) => [k, m.n, m.pro && !pro]), S.model, (v) => { if (MODELS[v].pro && !pro) { needPro('高精準辨識模式是付費功能。'); return; } S.model = v; S.modelPicked = true; syncSub(); save(); });
  if (!$('#asrStat').textContent) $('#asrStat').textContent = pro ? '辨識完整長度。第一次使用要下載模型，請在 Wi-Fi 下使用。' : '免費會員每段影片辨識前 1 分鐘。第一次使用要下載模型，請在 Wi-Fi 下使用。';
  renderSubList();
}
function syncUI() { renderTrans(); renderAudio(); renderOutro(); renderTpls(); syncSub(); syncTitle(); syncFilter(); syncEdit(); renderWmList(); renderClips(); if (tab === 'cut') renderCut(); applyMute(); updateTimeline(); dirty = true; lastWorkKey = ''; }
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
  $('#acctBtn').textContent = u ? '會員' : '登入';
  $('#planTag').textContent = HL.open() ? '開放體驗中・免登入・影片不上傳' : !u ? '學員專屬・登入後使用' : u.active ? (u.is_admin && !(u.expires > Date.now()) ? '管理員' : `學員・使用到 ${HL.fmtDate(u.expires)}`) : u.expires ? '使用期限已到・輸入開通碼續用' : '尚未開通・輸入開通碼即可使用';
  if (!P.pro) { if (S.q === 1080) S.q = 720; }
  syncUI();
});
$('#acctBtn').addEventListener('click', () => { if (!HL.user) HL.openAuth('login'); else location.href = HL.url('/account/'); });

// ---------- 匯出 ----------
// ---------- 精準匯出（WebCodecs）：逐格解碼原始影片 → 套用與預覽相同的畫面處理 → H.264 編碼 → MP4 ----------
// 聲音另外離線混音（原聲＋配樂＋音效），以時間戳對齊畫面，不受手機效能或背景切換影響
let fastLabel = '';
const FPS = 30;
async function fastSupport() {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined' || typeof VideoFrame === 'undefined' || typeof VideoDecoder === 'undefined' || !OACx) return { ok: false, why: '這個瀏覽器不支援 WebCodecs' };
  try { await loadScript('vendor/mp4box.min.js'); await loadScript('aac.js?v=3'); await loadScript('vdec.js?v=1'); await loadScript('vendor/mp4-muxer.min.js'); } catch (e) { return { ok: false, why: e.message }; }
  const [W, H] = outSize(); let vcfg = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42E028', 'avc1.640033']) {
    const c = { codec, width: W, height: H, bitrate: S.q >= 1080 ? 8e6 : 5e6, framerate: FPS, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) { vcfg = c; break; } } catch (e) {}
  }
  if (!vcfg) return { ok: false, why: '這台裝置沒有 H.264 編碼器' };
  let acfg = null;
  for (const codec of ['mp4a.40.2', 'opus']) { const c = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) { acfg = c; break; } } catch (e) {} }
  if (!acfg) return { ok: false, why: '這台裝置沒有聲音編碼器' };
  for (const c of clips) {
    if (!c.vd) { try { c.vd = await HLVD.open(c.file); } catch (e) { c.vd = null; } }
    if (!c.vd) return { ok: false, why: `「${c.name}」無法逐格解碼（格式或編碼不支援）` };
  }
  return { ok: true, vcfg, acfg };
}
// 原聲：依片段解碼成原始取樣率（MP4/MOV 只抽聲音軌、每段 60 秒；其他格式整檔解碼）
const fullAudio = new Map();
async function clipAudioChunks(c) {
  if (fullAudio.has(c.url)) return fullAudio.get(c.url);
  const p = (async () => {
    let out = [];
    try { const ch = await HLAAC.extractAdts(c.file, { chunkSec: 60 }); if (ch && ch.length) for (const x of ch) out.push({ t0: x.t0, buf: await decodeAB(await x.blob.arrayBuffer()) }); } catch (e) { out = []; }
    if (!out.length) { try { out = [{ t0: 0, buf: await decodeAB(await c.file.arrayBuffer()) }]; } catch (e) { out = []; } } // 沒有聲音軌時就是靜音
    return out;
  })();
  fullAudio.set(c.url, p); if (fullAudio.size > 3) fullAudio.delete(fullAudio.keys().next().value);
  return p;
}
async function mixBlock(B0, B1) {
  const SRm = 48000, len = Math.max(1, Math.round((B1 - B0) * SRm)), oc = new OACx(2, len, SRm), sp = S.speed;
  const T0 = B0 * sp, T1 = B1 * sp;
  const vg = oc.createGain(); vg.gain.value = S.mute ? 0 : S.orig; vg.connect(oc.destination);
  for (const sg of segs) {
    const a = Math.max(T0, sg.t0), b = Math.min(T1, sg.t0 + (sg.e - sg.s)); if (b <= a) continue;
    const ss = sg.s + (a - sg.t0), se = sg.s + (b - sg.t0), when = (a - T0) / sp;
    for (const ch of await clipAudioChunks(sg.c)) {
      const x = Math.max(ss, ch.t0), y = Math.min(se, ch.t0 + ch.buf.duration); if (y <= x) continue;
      const n = oc.createBufferSource(); n.buffer = ch.buf; n.playbackRate.value = sp; n.connect(vg);
      n.start(when + (x - ss) / sp, x - ch.t0, y - x);
    }
  }
  if (musicBuf && S.music.id) {
    const mg = oc.createGain(); mg.connect(oc.destination); const d = musicBuf.duration, totalOut = total / sp;
    mg.gain.setValueAtTime(S.music.vol, 0);
    if (S.music.fade) { const fs = Math.min(2, totalOut), st = totalOut - fs - B0; if (st < B1 - B0) { mg.gain.setValueAtTime(S.music.vol * clamp((totalOut - Math.max(B0, st + B0)) / fs, 0, 1), Math.max(0, st)); mg.gain.linearRampToValueAtTime(0, Math.max(0, totalOut - B0)); } }
    const off = S.music.offset + B0;
    if (S.music.loop || off < d) { const n = oc.createBufferSource(); n.buffer = musicBuf; n.loop = S.music.loop; n.connect(mg); n.start(0, S.music.loop ? off % d : off); }
  }
  const sg2 = oc.createGain(); sg2.gain.value = S.sfxVol; sg2.connect(oc.destination);
  for (const [T, k] of sfxEvents()) { if (T < T0 - 3 || T >= T1) continue; const buf = sfxBufs.get(k) || await loadSfx(k); if (!buf) continue; const n = oc.createBufferSource(); n.buffer = buf; n.connect(sg2); const w = (T - T0) / sp; if (w >= 0) n.start(w); else if (-w < buf.duration) n.start(0, -w); }
  return oc.startRendering();
}
let frameOverride = null, exportSt = null, fastRunning = false;
async function runFastExport(sup) {
  fastRunning = true;
  const { vcfg, acfg } = sup, W = vcfg.width, H = vcfg.height, outDur = total / S.speed, N = Math.max(1, Math.round(outDur * FPS));
  let target, fileHandle = null, writable = null;
  try {
    if (!navigator.storage?.getDirectory || !('createWritable' in FileSystemFileHandle.prototype)) throw 0;
    const root = await navigator.storage.getDirectory(); fileHandle = await root.getFileHandle('houlala-export.mp4', { create: true }); writable = await fileHandle.createWritable();
    target = new Mp4Muxer.FileSystemWritableFileStreamTarget(writable);
  } catch (e) { target = new Mp4Muxer.ArrayBufferTarget(); writable = null; }
  const aac = acfg.codec === 'mp4a.40.2';
  const muxer = new Mp4Muxer.Muxer({ target, video: { codec: 'avc', width: W, height: H, frameRate: FPS }, audio: { codec: aac ? 'aac' : 'opus', numberOfChannels: 2, sampleRate: 48000 }, fastStart: writable ? false : 'in-memory', firstTimestampBehavior: 'offset' });
  let encErr = null;
  const venc = new VideoEncoder({ output: (ch, meta) => muxer.addVideoChunk(ch, meta), error: (e) => { encErr = e; } });
  venc.configure(vcfg);
  const aenc = new AudioEncoder({ output: (ch, meta) => muxer.addAudioChunk(ch, meta), error: (e) => { encErr = e; } });
  aenc.configure(acfg);
  fastLabel = `MP4（H.264${aac ? '＋AAC' : '＋Opus'}）`;
  const rc = document.createElement('canvas'), t0w = performance.now();
  let gen = null, genClip = null, cur = null, nxt = null, lastSegIdx = -1, outroEntered = false, audioDone = 0;
  const closeGen = async () => { if (cur) { cur.close(); cur = null; } if (nxt) { nxt.close(); nxt = null; } if (gen) { try { await gen.return(); } catch (e) {} gen = null; } genClip = null; };
  const BLOCK = 10;
  try {
    for (let k = 0; k < N; k++) {
      if (expCancel) throw new Error('cancel'); if (encErr) throw encErr;
      const outT = k / FPS, T = Math.min(total - 1e-4, outT * S.speed);
      // 聲音：每 10 秒一塊，先於畫面送進編碼器
      while (audioDone < Math.min(outDur, outT + BLOCK) - 1e-6) {
        const b0 = audioDone, b1 = Math.min(outDur, b0 + BLOCK), buf = await mixBlock(b0, b1);
        const n = buf.length, data = new Float32Array(n * 2); data.set(buf.getChannelData(0), 0); data.set(buf.getChannelData(1), n);
        const ad = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(b0 * 1e6), data }); aenc.encode(ad); ad.close();
        audioDone = b1;
      }
      pos = T;
      if (isOutroAt(T)) {
        if (!outroEntered) { outroEntered = true; if (bounds.length && lastSegIdx >= 0) transCache.set(vtotal.toFixed(2), copyCanvas(baseC)); outroBg = copyCanvas(work); await closeGen(); }
        frameOverride = null; exportSt = null; inOutro = true;
      } else {
        const r = toSrc(T);
        if (r.i !== lastSegIdx) {
          const b = bounds.find((x) => Math.abs(x - r.sg.t0) < .01);
          if (lastSegIdx >= 0 && b != null) transCache.set(b.toFixed(2), copyCanvas(baseC));
          // 同一段影片的連續區間用同一個解碼器往下讀；換影片或往回跳才重開
          const prev = segs[lastSegIdx];
          if (!gen || genClip !== r.c || (prev && r.sg.s < prev.e - .01) || (prev && r.sg.s - prev.e > 3)) {
            await closeGen(); genClip = r.c;
            let to = r.sg.e; for (let j = r.i + 1; j < segs.length && segs[j].c === r.c; j++) to = segs[j].e;
            gen = HLVD.frames(r.c.vd, r.sg.s, to);
          }
          lastSegIdx = r.i; curSeg = r.i; setWork();
        }
        // 取到「時間 ≤ 目前來源時間」的最新一格
        const st = r.st + .5 / FPS * S.speed;
        if (!cur) { const x = await gen.next(); cur = x.done ? null : x.value; }
        while (true) {
          if (!nxt) { const x = await gen.next(); nxt = x.done ? null : x.value; }
          if (nxt && nxt.timestamp / 1e6 <= st) { if (cur) cur.close(); cur = nxt; nxt = null; } else break;
        }
        if (cur) frameOverride = HLVD.oriented(r.c.vd, cur, rc);
        exportSt = r.st; inOutro = false;
      }
      lastWorkKey = ''; render();
      const vf = new VideoFrame(cv, { timestamp: Math.round(outT * 1e6), duration: Math.round(1e6 / FPS) });
      venc.encode(vf, { keyFrame: k % (FPS * 2) === 0 }); vf.close();
      while (venc.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 2));
      if (k % 6 === 0) {
        const pc = (k + 1) / N, el = (performance.now() - t0w) / 1000;
        $('#expBar').style.width = (pc * 100).toFixed(1) + '%';
        $('#expTxt').textContent = `精準匯出 ${Math.round(pc * 100)}%・約剩 ${Math.max(0, Math.round(el / pc - el))} 秒（不用保持畫面播放，但請不要關閉頁面）`;
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    await venc.flush(); await aenc.flush(); if (encErr) throw encErr;
    muxer.finalize();
    let blob;
    if (writable) { await writable.close(); blob = new Blob([await fileHandle.getFile()], { type: 'video/mp4' }); }
    else blob = new Blob([target.buffer], { type: 'video/mp4' });
    return blob;
  } finally {
    fastRunning = false; await closeGen(); frameOverride = null; exportSt = null; inOutro = false;
    try { if (venc.state !== 'closed') venc.close(); } catch (e) {} try { if (aenc.state !== 'closed') aenc.close(); } catch (e) {}
    if (writable && expCancel) { try { await writable.abort(); } catch (e) {} }
  }
}
function showExportResult(blob, type, label) {
  if (outUrl) URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(blob);
  const ext = type.includes('mp4') ? 'mp4' : 'webm', name = `houlala_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.${ext}`;
  $('#outv').src = outUrl; $('#dlBtn').href = outUrl; $('#dlBtn').download = name;
  const f = new File([blob], name, { type }), canShare = navigator.canShare && navigator.canShare({ files: [f] });
  $('#shareBtn').hidden = !canShare; $('#shareBtn').onclick = () => navigator.share({ files: [f], title: 'Houlala 剪輯' }).catch(() => {});
  $('#expInfo').textContent = `${label || ext.toUpperCase()}・${(blob.size / 1048576).toFixed(1)} MB・${cv.width}×${cv.height}・${fmt(total / S.speed)}` + (ext === 'webm' ? '。WebM 可直接上傳 YouTube；其他平台若不支援，可再轉成 MP4。' : '') + (/iPhone|iPad/.test(navigator.userAgent) ? '。iPhone 請按「分享／存到相簿」→「儲存影片」。' : '');
  $('#expRun').hidden = true; $('#expDone').hidden = false;
}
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
  if (!HL.user && !HL.open()) { HL.needActive('匯出影片'); return; }
  if (HL.needActive('匯出影片')) return;
  const used = proUsed(); if (used.length) { needPro(`這支影片用到付費功能：${used.join('、')}。升級後即可匯出，或先移除這些設定。`); return; }
  // 精準匯出：真正的 MP4（H.264），逐格處理、與預覽一致
  playing = false; vids.forEach((v) => v.pause()); setPlayIco(false); musicStop(); selWm = -1;
  $('#exp').hidden = false; $('#expRun').hidden = false; $('#expDone').hidden = true; $('#expBar').style.width = '0%'; $('#expTxt').textContent = '檢查裝置支援的格式…';
  exporting = true; expCancel = false; setCanvasSize();
  const sup = await fastSupport();
  if (sup.ok && !expCancel) {
    try { const blob = await runFastExport(sup); finishUI(); showExportResult(blob, 'video/mp4', fastLabel); seek(0); return; }
    catch (e) {
      finishUI(); if (expCancel || e.message === 'cancel') { $('#exp').hidden = true; toast('已取消匯出'); seek(0); return; }
      console.error(e); $('#exp').hidden = true; toast('精準匯出失敗（' + (e.message || e) + '），改用即時錄製', 4500);
    }
  } else { finishUI(); if (expCancel) { $('#exp').hidden = true; return; } console.info('精準匯出不可用：', sup.why); }
  if (sup.why) toast(`改用即時錄製（${sup.why}），影片多長大約要等多久`, 4000);
  const mime = pickMime();
  if (mime === null || !cv.captureStream) { toast('這個瀏覽器不支援匯出，請用最新版 Chrome 或 Safari', 4000); return; }
  ensureAudio(); unlock();
  playing = false; vids.forEach((v) => v.pause()); setPlayIco(false); selWm = -1;
  exporting = true; expCancel = false; setCanvasSize(); applyMute();
  $('#exp').hidden = false; $('#expRun').hidden = false; $('#expDone').hidden = true; $('#expBar').style.width = '0%'; $('#expTxt').textContent = '準備中';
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
  v.playbackRate = S.speed; lastWorkKey = ''; render();
  // 播放一直沒開始（例如瀏覽器擋住）時不要卡在「準備中」
  try { await Promise.race([v.play(), new Promise((_, rej) => setTimeout(() => rej(new Error('影片沒有開始播放，請再按一次匯出')), 8000))]); }
  catch (e) { stopExport(true); toast('無法播放影片：' + e.message, 4000); return; }
  try { rec.start(1000); } catch (e) { rec.start(); }
  musicStart(); switching = false; preloadNext();
});
function exportTick() {
  if (fastRunning) return;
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
  finishUI();
  await writeChain.catch(() => {});
  if (expCancel) { try { sink.abort(); } catch (e) {} $('#exp').hidden = true; toast('已取消匯出'); seek(0); return; }
  const type = (expMime || rec.mimeType || 'video/webm').split(';')[0];
  let file; try { file = await sink.close(); } catch (e) { file = null; }
  const blob = file ? new Blob([file], { type }) : null;
  if (!blob || !blob.size) { $('#exp').hidden = true; toast('匯出失敗：沒有錄到畫面，請保持畫面開啟再試一次', 4000); return; }
  showExportResult(blob, type, (type.includes('mp4') ? 'MP4' : 'WebM') + '（即時錄製）'); seek(0);
}
$('#expCancel').addEventListener('click', () => { if (fastRunning || (exporting && !rec)) { expCancel = true; $('#expTxt').textContent = '取消中…'; return; } stopExport(true); });
$('#expClose').addEventListener('click', () => { $('#exp').hidden = true; $('#outv').pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && exporting) toast('匯出中請不要離開畫面，否則影片會中斷', 4000); });

// ---------- B2 工作台互動：頂部列、時間軸工具、多軌、抽屜 ----------
$('#undoBtn').addEventListener('click', undo);
$('#redoBtn').addEventListener('click', redo);
$('#projName').addEventListener('input', (e) => { projName = e.target.value.trim(); persistSoon(); });
$('#newBtn').addEventListener('click', () => {
  if (clips.length && !confirm('開始新專案？目前的專案已自動儲存，可以從「最近的專案」再開啟。')) return;
  if (playing) togglePlay(); musicStop();
  pid = null; projName = ''; clips = []; hist.length = 0; fut.length = 0; rng = null; S.subs = []; S.wms = []; S.sfx = [];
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
  st.innerHTML = S.subs.map((x) => { const a = toTL(x.clip, x.s), b = toTL(x.clip, Math.min(x.e, x.s + 60)); if (a == null) return ''; return `<i data-sid="${x.id}" class="${x.del ? 'del' : ''}" style="left:${a / total * 100}%;width:${Math.max(.3, ((b ?? a + .5) - a) / total * 100)}%" title="${escH(x.text)}">${escH(x.text)}</i>`; }).join('');
  [...at.querySelectorAll('.mus,b')].forEach((n) => n.remove());
  if (S.music.id && musicBuf) at.insertAdjacentHTML('beforeend', `<span class="mus" style="left:0;width:100%">♫ ${escH(S.music.name || MUSIC[S.music.id]?.n || '配樂')}</span>`);
  for (const [T] of sfxEvents()) if (T <= total) at.insertAdjacentHTML('beforeend', `<b style="left:${T / total * 100}%"></b>`);
}
$('#subTrk').addEventListener('click', (e) => { const i = e.target.closest('[data-sid]'); if (!i) return; const x = subById(i.dataset.sid); const t = x && toTL(x.clip, x.s); if (t != null) { if (playing) togglePlay(); seek(t + .01); } });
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
$('#panelHandle').addEventListener('click', () => { $('.app').classList.toggle('collapsed'); setTimeout(fitCanvasCss, 220); });
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b || innerWidth >= 1024) return; if (b.dataset.t === tab && !$('.app').classList.contains('collapsed') && b.dataset.wasOn) { $('.app').classList.add('collapsed'); setTimeout(fitCanvasCss, 220); } else if ($('.app').classList.contains('collapsed')) { $('.app').classList.remove('collapsed'); setTimeout(fitCanvasCss, 220); } document.querySelectorAll('.tab').forEach((x) => { x.dataset.wasOn = x === b ? '1' : ''; }); }, true);
// 最近的專案
$('#recent').addEventListener('click', async (e) => {
  e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const id = b.closest('.rc').dataset.id;
  if (b.dataset.a === 'open') openProject(id);
  else if (b.dataset.a === 'del' && confirm('刪除這個專案？影片複本與剪輯設定會從這台裝置清除，無法復原。')) { await HLP.del(id); renderRecent(); toast('已刪除專案'); }
});
$('#stage').addEventListener('dragenter', () => $('#stage').classList.add('drop'));
$('#stage').addEventListener('dragleave', () => $('#stage').classList.remove('drop'));
$('#stage').addEventListener('drop', () => $('#stage').classList.remove('drop'));

// ---------- AI 一鍵成片（規則式）：匯入 → 自動字幕 → 建議刪剪 → 選模板 → 預覽 → 匯出 ----------
// 不使用生成式 AI：依停頓長度、語助詞與重複句規則提出建議，每一項都可取消，套用後可復原
const WIZ_TPLS = ['talk', 'house', 'finance', 'kara', 'news', 'vlog', 'ecom', 'cinema'];
function sim(a, b) { // 兩句相似度（字元重疊）
  a = a.replace(/[\s，。！？,.!?、*]/g, ''); b = b.replace(/[\s，。！？,.!?、*]/g, ''); if (!a || !b) return 0;
  if (a.includes(b) || b.includes(a)) return Math.min(a.length, b.length) / Math.max(a.length, b.length) + .3;
  const A = new Set(a), B = new Set(b); let n = 0; A.forEach((c) => B.has(c) && n++); return n / Math.max(A.size, B.size);
}
function wizOpen() {
  if (exporting) return;
  const el = document.createElement('div'); el.className = 'wiz'; el.innerHTML = '<div class="ws" role="dialog" aria-modal="true" aria-label="一鍵成片"></div>'; document.body.appendChild(el);
  const ws = el.querySelector('.ws'); let step = segs.length ? 1 : 0, sugg = [];
  const close = () => el.remove();
  el.addEventListener('click', (e) => { if (e.target === el) close(); });
  const head = (t, d) => `<h3>${t}</h3><p class="note">${d}</p><div class="wsteps">${[0, 1, 2, 3, 4].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  async function show() {
    if (step === 0) {
      ws.innerHTML = head('① 匯入影片', '選擇一支或多支口播影片（MP4、MOV）。影片只在這台裝置處理。') + `<div class="wfoot"><button class="btn ghost" data-a="x">取消</button><label class="btn pri upl">選擇影片<input type="file" accept="video/*" multiple data-a="file"></label></div>`;
      ws.querySelector('[data-a=file]').addEventListener('change', async (e) => { const fs = [...e.target.files]; if (!fs.length) return; ws.innerHTML = head('① 匯入影片', '讀取影片中…'); await addFiles(fs); if (segs.length) { step = 1; show(); } else close(); });
    } else if (step === 1) {
      const has = S.subs.some((x) => x.auto || x.text);
      ws.innerHTML = head('② 自動字幕', has ? '已經有字幕了，可以直接下一步，或重新辨識。' : '用 AI 語音辨識產生繁體中文字幕（在這台裝置執行，第一次要下載約 80 MB 模型）。字幕也用來找出可以刪掉的句子。') +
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
      for (const c of clips) { try { const a = await decode16k(c); for (const g of findSilence(a, c.in, c.out, .8)) sugg.push({ kind: '停頓', c, s: g.s, e: g.e, on: true, txt: `${(g.e - g.s).toFixed(1)} 秒沒有講話` }); } catch (e) {} }
      const subs = S.subs.filter((x) => !x.del).sort((a, b) => (toTL(a.clip, a.s) ?? 0) - (toTL(b.clip, b.s) ?? 0));
      subs.forEach((x, i) => {
        const t = x.text.replace(/[\s，。！？,.!?、…~～*]/g, '');
        if (t && FILLER.test(t)) sugg.push({ kind: '語助詞', sub: x, on: true, txt: x.text });
        else if (i + 1 < subs.length && subs[i + 1].clip === x.clip && sim(x.text, subs[i + 1].text) > .75) sugg.push({ kind: '重複句', sub: x, on: false, txt: `${x.text}　→　保留下一句「${subs[i + 1].text}」` });
      });
      const sec = (g) => (g.sub ? g.sub.e - g.sub.s : g.e - g.s);
      ws.innerHTML = head('③ 建議刪剪', sugg.length ? `找到 ${sugg.length} 個可以刪掉的地方。勾選的會被剪掉，套用後隨時可以按「復原」。重複句預設不刪，請自己判斷。` : '沒有找到明顯的停頓或語助詞，可以直接下一步。') +
        `<div class="wsug">${sugg.map((g, i) => `<label><input type="checkbox" data-i="${i}"${g.on ? ' checked' : ''}><span><small>${g.sub ? fmt((toTL(g.sub.clip, g.sub.s) ?? 0) / S.speed) : fmt((toTL(g.c.id, g.s) ?? 0) / S.speed)}・${sec(g).toFixed(1)} 秒</small><span class="wtag">${g.kind}</span>${escH(g.txt)}</span></label>`).join('')}</div>
        <p class="wnote">規則式建議（不是生成式 AI）：只會建議刪除 0.8 秒以上的停頓、只有語助詞的句子，以及相鄰的重複句；有內容的句子不會被選取。請在套用前確認。</p>
        <div class="wfoot"><button class="btn ghost" data-a="back">上一步</button><button class="btn pri" data-a="apply">${sugg.length ? '套用並下一步' : '下一步'}</button></div>`;
      ws.querySelector('.wsug')?.addEventListener('change', (e) => { const i = e.target.dataset.i; if (i != null) sugg[+i].on = e.target.checked; });
      ws.querySelector('[data-a=back]').onclick = () => { step = 1; show(); };
      ws.querySelector('[data-a=apply]').onclick = () => {
        let n = 0, sec2 = 0;
        for (const g of sugg) { if (!g.on) continue; if (g.sub) g.sub.del = true; else g.c.cuts.push({ s: g.s, e: g.e }); n++; sec2 += sec(g); }
        if (n) { rebuild(); renderClips(); save(); toast(`已剪掉 ${n} 處、約 ${sec2.toFixed(1)} 秒（可復原）`); }
        step = 3; show();
      };
    } else if (step === 3) {
      ws.innerHTML = head('④ 選擇模板', '套用字幕樣式、標題、濾鏡與特效，之後都能再調整。') + `<div class="wgrid">${WIZ_TPLS.map((id) => TEMPLATES.find((t) => t.id === id)).filter(Boolean).map((t) => `<button class="tpl${S.tpl === t.id ? ' on' : ''}" data-id="${t.id}"><div class="th" style="background:${t.bg};height:64px">${t.e}</div><b>${t.n}</b><span>${t.d}</span></button>`).join('')}</div>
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
$('#wizBtn').addEventListener('click', wizOpen);

// ---------- 啟動 ----------
try { const st = JSON.parse(localStorage.getItem('hl:style') || 'null'); if (st) S = normS({ ...st, subs: [], wms: [], sfx: [] }); } catch (e) {}
loadOutroImg(); if (MUSIC[S.music.id]) musicBufFor(S.music.id).then((b) => { musicBuf = b; renderAudio(); }).catch(() => {});
setTab('clips'); syncUI(); setCanvasSize(); renderRecent(); updUndo();
ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
window.__hl = { speechWindows, dedupe, decode16k, get S() { return S; }, get clips() { return clips; }, get segs() { return segs; }, get total() { return total; }, get pos() { return pos; }, get vtotal() { return vtotal; }, get bounds() { return bounds; }, get transCache() { return transCache; }, playRange, seek, findSilence, splitChunk, rebuild };
})();
