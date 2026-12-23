// 房間文字辨識（完全在瀏覽器內執行，不連外部網域）。使用自架的 tesseract.js＋chi_tra 資料（Apache-2.0），只在使用者上傳圖後才載入。
// 流程：在每間房內找「像一行字」的暗色元件群 → 從原圖裁切放大 → 單行辨識 → 對照房名字典。失敗一律安靜回傳 []。
import { CS, fromSrc, toSrc } from './detect.js';
const DIR = new URL('../vendor/ocr/', import.meta.url).href;
const NAMES = { livdin: ['客餐廳', '客廳餐廳', '客廳及餐廳', '起居室餐廳'], living: ['客廳', '起居室', '大廳', '客廰'], dining: ['餐廳', '飯廳', '餐室'], kitchen: ['廚房', '中島廚房', '輕食區', '熱炒區', '廚廳'], master: ['主臥室', '主臥', '主臥房', '主人房', '主臥套房', '主卧室'], bedroom: ['臥室', '次臥', '次臥室', '臥房', '客房', '小孩房', '孩房', '孝親房', '長輩房', '兒童房', '女孩房', '男孩房', '臥室一', '臥室二', '房間', '卧室'], study: ['書房', '工作室', '多功能室', '和室', '辦公室'], bath: ['浴室', '衛浴', '廁所', '浴廁', '主浴', '客浴', '衛生間', '公浴', '公用浴室', '主臥浴室', '化妝室', '洗手間', '淋浴間'], entry: ['玄關', '門廳'], balcony: ['陽台', '工作陽台', '前陽台', '後陽台', '露台', '景觀陽台', '陽臺', '雨遮', '花台'], storage: ['儲藏室', '儲藏', '儲物間', '更衣室', '倉庫', '衣帽間', '儲藏間'], corridor: ['走道', '走廊', '內走道', '通道', '過道'], studio: ['套房'] };
const EN = [['livdin', /\bL\.?D\.?K\b|LIVING\W*(?:&|AND)?\W*DINING|^LD$/], ['master', /M\.?\s?B\.?R|MASTER/], ['bath', /BATH|TOILET|\bW\.?C\b|\bENSUITE/], ['bedroom', /\bB\.?R\.?\d?\b|BED/], ['living', /LIVING|LOUNGE/], ['dining', /DINING/], ['kitchen', /KITCH|^KIT\b/], ['study', /STUDY|OFFICE/], ['balcony', /BALCON|TERRACE/], ['entry', /ENTRY|ENTRANCE|FOYER/], ['storage', /STOR|CLOSET|W\.?I\.?C/], ['corridor', /HALL|CORRIDOR/]];
const lcs = (a, b) => { const d = Array(b.length + 1).fill(0); for (const c of a) { let p = 0; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = c === b[j - 1] ? p + 1 : Math.max(d[j], d[j - 1]); p = t; } } return d[b.length]; };
const NOISE = /^(平方公尺|坪|㎡|平面配置圖|結構牆)$/;
/** 文字 → { type, text, sim }；對不到回傳 null */
export function labelType(raw) {
  const up = raw.toUpperCase().replace(/[|_~`'"“”‘’\[\]{}<>]/g, ' ').trim(); for (const [t, re] of EN) if (re.test(up)) return { type: t, text: up.match(/[A-Z.&]+(?:\s[A-Z.&]+)*/)?.[0] || up, sim: .95 };
  const s = raw.replace(/[^\u4e00-\u9fff]/g, '').replace(/[间]/g, '間').replace(/[厅廰]/g, '廳').replace(/[卧]/g, '臥').replace(/[厨]/g, '廚').replace(/[阳]/g, '陽').replace(/臺/g, '台'); if (s.length < 2 || NOISE.test(s)) return null;
  let best = null; for (const [type, list] of Object.entries(NAMES)) for (const n of list) { const k = lcs(s, n), sim = k / Math.max(n.length, Math.min(s.length, n.length + 1)); if (k >= 2 && sim > (best?.sim ?? .6) + 1e-6 || (k >= 2 && best && sim === best.sim && n.length > best.text.length)) best = { type, text: n, sim }; }
  if (!best && s.length <= 4) { // 只認出一個關鍵字也有把握的字
    const one = { 廚: ['kitchen', '廚房'], 浴: ['bath', '浴室'], 廁: ['bath', '浴廁'], 陽: ['balcony', '陽台'], 玄: ['entry', '玄關'], 餐: ['dining', '餐廳'], 書: ['study', '書房'], 臥: ['bedroom', '臥室'], 儲: ['storage', '儲藏室'] }; const h = [...s].filter((c) => one[c]); if (h.length === 1) best = { type: one[h[0]][0], text: one[h[0]][1], sim: .5 }; }
  return best;
}
export const lum = (plan) => { const { W, H, proc } = plan, d = proc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, L = new Uint8Array(W * H); for (let i = 0; i < L.length; i++) { const v = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; L[i] = plan.inv ? 255 - v : v; } return L; };
/** 找出像一行字的暗色元件群。mask(x,y) 決定哪些像素可以算；join＝同一行允許的字距（字高倍數） */
export function findLines(L, W, H, lim, mask, join = .55) {
  // 局部背景：每 24px 一塊的高百分位，暗度明顯者為字
  const B = 24, bw = Math.ceil(W / B), bh = Math.ceil(H / B), bg = new Uint8Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const h = new Uint16Array(256); let n = 0; for (let j = y * B; j < Math.min(H, y * B + B); j += 2) for (let i = x * B; i < Math.min(W, x * B + B); i += 2) { h[L[j * W + i]]++; n++; } let s = 0, k = 0; for (; k < 256; k++) { s += h[k]; if (s >= n * .75) break; } bg[y * bw + x] = k; }
  const ink = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, b = bg[((y / B) | 0) * bw + ((x / B) | 0)]; if (L[i] < b * .66 && (!mask || mask(x, y))) ink[i] = 1; }
  // 去掉長直線（家具、窗、隔線）
  const cut = Uint8Array.from(ink); for (let y = 0; y < H; y++) for (let x = 0; x < W;) { if (!ink[y * W + x]) { x++; continue; } let e = x; while (e < W && ink[y * W + e]) e++; if (e - x > lim) for (let k = x; k < e; k++) cut[y * W + k] = 0; x = e; } for (let x = 0; x < W; x++) for (let y = 0; y < H;) { if (!ink[y * W + x]) { y++; continue; } let e = y; while (e < H && ink[e * W + x]) e++; if (e - y > lim) for (let k = y; k < e; k++) cut[k * W + x] = 0; y = e; }
  const seen = new Uint8Array(W * H), st = new Int32Array(W * H), g = []; for (let i = 0; i < cut.length; i++) { if (!cut[i] || seen[i]) continue; let sp = 0, n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; st[sp++] = i; seen[i] = 1; while (sp) { const j = st[--sp], x = j % W, y = (j / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = x + a, v = y + b, k = v * W + u; if (u >= 0 && v >= 0 && u < W && v < H && cut[k] && !seen[k]) { seen[k] = 1; st[sp++] = k; } } } const w = x1 - x0 + 1, h = y1 - y0 + 1; if (n >= 3 && h <= lim * 1.3 && w <= lim * 5 && n > .1 * w * h) g.push({ x0, y0, x1, y1, n }); }
  // 併成行：垂直重疊且水平間距小於字高
  const big = g.sort((a, b) => a.x0 - b.x0); let list = big.map((q) => ({ ...q, k: 1 })); for (let pass = 0; pass < 4; pass++) { const out = []; for (const q of list) { const h = q.y1 - q.y0 + 1, m = out.find((o) => { const oh = o.y1 - o.y0 + 1, mh = Math.max(h, oh), dx = Math.max(q.x0 - o.x1, o.x0 - q.x1), ov = Math.min(q.y1, o.y1) - Math.max(q.y0, o.y0); return dx < mh * join && ov > Math.min(h, oh) * .5 && Math.max(q.y1, o.y1) - Math.min(q.y0, o.y0) + 1 < lim * 1.35; }); if (m) { m.x0 = Math.min(m.x0, q.x0); m.x1 = Math.max(m.x1, q.x1); m.y0 = Math.min(m.y0, q.y0); m.y1 = Math.max(m.y1, q.y1); m.n += q.n; m.k += q.k; } else out.push({ ...q }); } if (out.length === list.length) break; list = out; }
  return { list, ink };
}
/** 房內的文字行候選（處理後圖片像素座標） */
export function textBoxes(plan, max = 4) {
  const { W, H, gw, lab } = plan, lim = Math.max(26, Math.round(.42 / plan.m * CS)), at = (x, y) => ((y / CS) | 0) * gw + ((x / CS) | 0), { list } = findLines(lum(plan), W, H, lim, (x, y) => lab[at(x, y)] >= 1 || plan.open[at(x, y)] >= 0), L2 = [];
  for (const q of list) { const w = q.x1 - q.x0 + 1, h = q.y1 - q.y0 + 1, r = q.n / (w * h); if (h < 7 || w < 11 || w / h < 1.15 || w / h > 9 || q.k < 2 || r < .12 || r > .7) continue; const cx = ((q.x0 + q.x1) / 2 / CS) | 0, cy = ((q.y0 + q.y1) / 2 / CS) | 0, room = plan.lab[cy * gw + cx]; if (room >= 1) L2.push({ ...q, room, s: r * Math.min(1, q.k / 5) * Math.min(1, w / h / 2) * h }); }
  const by = new Map(); for (const q of L2.sort((a, b) => b.s - a.s)) { const a = by.get(q.room) || []; if (a.length < max) a.push(q); by.set(q.room, a); } return by;
}
let wk; export const engine = (cb) => (wk ||= (async () => { const { createWorker } = (await import(DIR + 'tesseract.esm.min.js')).default, w = await createWorker('chi_tra', 1, { workerPath: DIR + 'worker.min.js', corePath: DIR + 'tesseract-core-simd-lstm.wasm.js', langPath: DIR.replace(/\/$/, ''), gzip: true, workerBlobURL: false, logger: (e) => cb.f?.(e), errorHandler: () => {} }); await w.setParameters({ tessedit_pageseg_mode: '7', preserve_interword_spaces: '0', user_defined_dpi: '200' }); return w; })().catch((e) => { wk = null; throw e; }));
const CB = {};
/** 釋放辨識引擎（換頁或辨識完可呼叫） */
export async function closeOcr() { const w = wk; wk = null; try { (await w)?.terminate(); } catch { /* 忽略 */ } }
/** 讀出每間房的名稱。回傳 [{u,v,text,type,conf,room}]，(u,v) 為處理後圖片比例座標，可直接放進 over.at */
export async function readLabels(canvas, plan, onProgress) {
  try {
    if (!plan?.proc) return []; const by = textBoxes(plan); if (!by.size) return []; const total = by.size; CB.f = (e) => { if (/load/.test(e.status)) onProgress?.({ stage: 'loading', p: e.progress || 0 }); }; onProgress?.({ stage: 'loading', p: 0 }); const w = await engine(CB), out = []; let done = 0;
    for (const [room, list] of by) { let best = null; const big = (plan.rooms.find((r) => r.id === room)?.area || 0) > 14, all = new Set(); for (const q of list) { const c = crop(canvas, plan, q); await w.setParameters({ tessedit_char_whitelist: '' }); const { data } = await w.recognize(c), t = labelType(data.text || ''); if (t) { const conf = +Math.min(.99, t.sim * (.35 + .65 * (data.confidence || 0) / 100)).toFixed(2); if (!best || conf > best.conf) best = { u: (q.x0 + q.x1) / 2 / plan.W, v: (q.y0 + q.y1) / 2 / plan.H, text: t.text, type: t.type, conf, room }; if (conf >= .45) all.add(t.type); if (!big && best.conf > .6) break; } } if (best && all.size > 1) { // 開放空間裡常同時寫客廳、餐廳、玄關：合併成主要用途
      const h = (...k) => k.some((q) => all.has(q)), t = h('livdin') || (h('living') && h('dining', 'kitchen')) ? 'livdin' : ['living', 'dining', 'master', 'bedroom', 'study', 'kitchen'].find((k) => all.has(k)); if (t) best.type = t; }
      if (best && best.conf >= .3) out.push(best); onProgress?.({ stage: 'reading', p: ++done / total }); }
    return out;
  } catch { return []; }
}
/** 從原圖（解析度較高）取該行文字，放大到字高約 44px，並轉正、反相；q.v＝直寫的尺寸數字，以寬度當字高 */
export function crop(src, plan, q) {
  const pad = Math.min(5, Math.max(2, ((q.v ? q.x1 - q.x0 : q.y1 - q.y0) + 1) * .35)), x0 = q.x0 - pad, y0 = q.y0 - pad, w = q.x1 - q.x0 + 1 + pad * 2, h = q.y1 - q.y0 + 1 + pad * 2, k = 44 / ((q.v ? w : h) - pad * 2), c = document.createElement('canvas'); c.width = Math.round(w * k) + 24; c.height = Math.round(h * k) + 24; const x = c.getContext('2d'); x.fillStyle = plan.inv ? '#000' : '#fff'; x.fillRect(0, 0, c.width, c.height);
  const f = (a, b) => { const [u, v] = fromSrc(plan, a / src.width, b / src.height); return [(u * plan.W - x0) * k + 12, (v * plan.H - y0) * k + 12]; }, o = f(0, 0), a = f(1, 0), b = f(0, 1); x.save(); x.beginPath(); x.rect(12, 12, w * k, h * k); x.clip(); x.setTransform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0); x.restore(); x.setTransform(1, 0, 0, 1, 0, 0);
  const I = x.getImageData(0, 0, c.width, c.height), d = I.data, hs = new Uint32Array(256); for (let i = 0; i < d.length; i += 4) { let v = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8; if (plan.inv) v = 255 - v; d[i] = v; hs[v]++; } let s = 0, lo = 0, hi = 255, n = d.length / 4; for (let i = 0; i < 256; i++) { s += hs[i]; if (s < n * .02) lo = i; if (s < n * .6) hi = i; } hi = Math.max(lo + 30, hi); for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(255, (d[i] - lo) / (hi - lo) * 255)); d[i] = d[i + 1] = d[i + 2] = v; } x.putImageData(I, 0, 0); return c;
}
