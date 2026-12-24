// 讀取圖上標示的尺寸（1100 cm、3.5m、350、4500…），推回比例尺。只提出建議，一律由使用者確認後才套用。
// 每個數字先找它的標註線：左右兩個端點之間就是它量的那一段；沒有標註線才改用牆的間距。多個數字互相吻合時才算可靠。
import { findLines, lum, engine, crop } from './ocr.js';
import { CS, fromSrc } from './detect.js';
const PING = 3.305785;
/** 文字 → 可能的長度（公尺）與可能性 */
export function parseLen(raw) {
  const s = String(raw).replace(/[,，\s]/g, '').replace(/[Oo○〇]/g, '0').replace(/公分|㎝/g, 'cm').replace(/公釐|㎜/g, 'mm').replace(/公尺|米/g, 'm').toLowerCase(), q = s.match(/^[^\d]{0,2}(\d{1,5}(?:\.\d{1,3})?)(mm|cm|m)?[^\d]{0,2}$/); if (!q) return [];
  const v = +q[1], ok = (m, w) => (m >= .6 && m <= 45 ? [{ m, w }] : []); if (!v) return [];
  if (q[2]) return ok(v * { mm: .001, cm: .01, m: 1 }[q[2]], 1.3);
  if (q[1].includes('.')) return ok(v, 1); if (v >= 1000) return [...ok(v / 1000, v % 10 ? .7 : .9), ...ok(v / 100, v <= 3000 ? .8 : .2)]; return v >= 60 ? ok(v / 100, .9) : [];
}
/** 標註線與兩端刻度：回傳該數字所量的線段（L 的像素座標，橫向），找不到回傳 null */
function span(ink, W, H, q) {
  const h = q.y1 - q.y0 + 1, cx = (q.x0 + q.x1) / 2, d = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x], near = (x, y) => d(x, y) || d(x, y - 1) || d(x, y + 1); let best = null;
  const mid = Math.round((q.y0 + q.y1) / 2), ys = []; for (let k = 0; k <= h * 2.4; k++) ys.push([q.y1 + 1 + k, 0], [q.y0 - 1 - k, 0]); for (let k = -3; k <= 3; k++) ys.push([mid + k, 1]);
  for (const [y, cut] of ys) { // cut：線在數字處中斷
    const a0 = cut ? q.x0 - 2 : Math.round(cx), b0 = cut ? q.x1 + 2 : Math.round(cx), walk = (x, s) => { let gap = 0, e = x; for (let i = x; i >= 0 && i < W; i += s) { if (near(i, y)) { gap = 0; e = i; } else if (++gap > (cut && Math.abs(i - x) < h ? h : 3)) break; } return e; }; const a = walk(a0, -1), b = walk(b0, 1); if (b - a < Math.max(h * 1.6, (q.x1 - q.x0) * 1.1) || (!cut && !near(Math.round(cx), y))) continue;
    const t = Math.max(3, Math.round(h * .28)), tick = (x) => { let u = 0, v = 0; for (let e = -2; e <= 2; e++) { let i = 1; while (i <= t + 1 && (d(x + e, y - i) || d(x + e - 1, y - i) || d(x + e + 1, y - i))) i++; u = Math.max(u, i - 1); i = 1; while (i <= t + 1 && (d(x + e, y + i) || d(x + e - 1, y + i) || d(x + e + 1, y + i))) i++; v = Math.max(v, i - 1); } return u + v >= t; };
    const find = (x, s, lim) => { for (let i = x; s < 0 ? i >= lim - 2 : i <= lim + 2; i += s) if (tick(i)) { let j = i; while (tick(j + s) && Math.abs(j - i) < 14) j += s; return (i + j) / 2; } return null; }; const off = cut ? 0 : Math.round(h * .5), L = find(Math.round(cut ? a0 - 1 : cx - off), -1, a), R = find(Math.round(cut ? b0 + 1 : cx + off), 1, b); if (L === null || R === null) continue;
    const len = R - L, skew = Math.abs((L + R) / 2 - cx) / len; if (len < h * 1.4 || skew > .16) continue; const sc = 1 - skew * 3 - Math.min(Math.abs(y - q.y0), Math.abs(y - q.y1)) / h * .08; if (!best || sc > best.sc) best = { a: L, b: R, y, sc };
  }
  return best;
}
/** 牆的間距：橫向為直牆中心線 */
function lines(plan, vert) { const { gw, gh, walls, m } = plan, n = vert ? gh : gw, o = vert ? gw : gh, at = (i, j) => walls[vert ? i * gw + j : j * gw + i], need = Math.max(6, 1 / m), hit = []; for (let i = 0; i < n; i++) { let r = 0, mx = 0; for (let j = 0; j < o; j++) { r = at(i, j) ? r + 1 : 0; if (r > mx) mx = r; } hit.push(mx >= need); } const out = []; for (let i = 0; i < n; i++) if (hit[i]) { let j = i; while (hit[j + 1]) j++; out.push((i + j + 1) / 2 * CS); i = j; } return out; }
/** 小字在縮圖上會糊掉：依原圖解析度重畫一張灰階（最多 2.4 倍） */
function sharp(src, plan) {
  const S = Math.min(2.4, Math.max(src.width, src.height) / Math.max(plan.W, plan.H)); if (S < 1.25) return { S: 1, W: plan.W, H: plan.H, L: lum(plan) }; const W = Math.round(plan.W * S), H = Math.round(plan.H * S), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = plan.inv ? '#000' : '#fff'; x.fillRect(0, 0, W, H);
  const f = (a, b) => { const [u, v] = fromSrc(plan, a / src.width, b / src.height); return [u * W, v * H]; }, o = f(0, 0), a = f(1, 0), b = f(0, 1); x.setTransform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0); const d = x.getImageData(0, 0, W, H).data, L = new Uint8Array(W * H); for (let i = 0; i < L.length; i++) { const v = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8; L[i] = plan.inv ? 255 - v : v; } return { S, W, H, L };
}
/** 回傳 { read:[文字…], best:{ text, len, a:[u,v], b:[u,v], width, ping, agree } | null }；座標為處理後圖片比例，width＝整體外寬（公尺） */
export async function readDims(src, plan, onProgress, log) {
  try {
    const { S, W, H, L } = sharp(src, plan), cs = CS * S, Rt = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) Rt[x * H + (H - 1 - y)] = L[y * W + x]; // 順時針轉 90 度：由下往上寫的數字會變正
    const lim = Math.max(24, Math.round(Math.max(W, H) * .032)), w = await engine({}), jobs = [];
    for (const v of [0, 1]) { const w1 = v ? H : W, h1 = v ? W : H, { list, ink } = findLines(v ? Rt : L, w1, h1, lim, null, .8), raw = Uint8Array.from(ink); for (const q of list) { const bw = q.x1 - q.x0 + 1, bh = q.y1 - q.y0 + 1; if (bh < 6 || bh > lim || bw / bh < 1.05 || bw / bh > 8 || q.k < 2 || q.k > 12) continue; const s = span(raw, w1, h1, q); jobs.push({ q, v, s, pr: (s ? 1.2 + s.sc : 0) - Math.abs(bw / bh - q.k * .62) * .5 - (q.k > 6 ? .5 : 0) - Math.abs(q.n / (bw * bh) - .42) }); } }
    jobs.sort((a, b) => b.pr - a.pr); const got = [], back = (v, x, y) => (v ? [y, H - 1 - x] : [x, y]), Xs = [lines(plan, 0), lines(plan, 1)].map((a) => a.map((t) => t * S)); let n = 0; const todo = jobs.slice(0, 70), t0 = performance.now(); await w.setParameters({ tessedit_char_whitelist: '0123456789.,cmCM' });
    for (const { q, v, s } of todo) {
      if (n > 24 && performance.now() - t0 > 6000) break;
      onProgress?.(++n / todo.length); const [ax, ay] = back(v, q.x0, q.y0), [bx, by] = back(v, q.x1, q.y1), box = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), y0: Math.min(ay, by), y1: Math.max(ay, by), v }; let c = crop(src, plan, { x0: box.x0 / S, x1: box.x1 / S, y0: box.y0 / S, y1: box.y1 / S, v }); const turn = (g, d) => { const r = document.createElement('canvas'), x = r.getContext('2d'); r.width = g.height; r.height = g.width; d > 0 ? x.translate(r.width, 0) : x.translate(0, r.height); x.rotate(d * Math.PI / 2); x.drawImage(g, 0, 0); return r; }, raw = c; if (v) c = turn(raw, 1);
      let { data } = await w.recognize(c); if (v && data.confidence < 45) { const r = await w.recognize(turn(raw, -1)); if (r.data.confidence > data.confidence) data = r.data; } const text = (data.text || '').trim(), cand = parseLen(text); log?.push([box.x0, box.y0, v, !!s, text, Math.round(data.confidence), c]); if (!cand.length || data.confidence < 45) continue; const cx = (q.x0 + q.x1) / 2, spans = [];
      if (s) spans.push({ a: s.a, b: s.b, y: s.y, w: 1 }); else { const y = (q.y0 + q.y1) / 2, X = (v ? Xs[1].map((t) => H - t).reverse() : Xs[0]); for (let i = 0; i < X.length; i++) for (let j = i + 1; j < X.length; j++) { const e = Math.abs((X[i] + X[j]) / 2 - cx) / (X[j] - X[i]); if (e < .07) spans.push({ a: X[i], b: X[j], y, w: (i === 0 && j === X.length - 1 ? .5 : .3) * (1 - e * 6) }); } }
      got.push({ text: text.replace(/\s+/g, ' '), conf: data.confidence / 100, v, cand, spans });
    }
    await w.setParameters({ tessedit_char_whitelist: '' }); const hint = plan.scaleHint?.m, V = []; // 每個可能：每像素幾公尺
    got.forEach((g, i) => { for (const c of g.cand) for (const s of g.spans) { const k = c.m / (s.b - s.a), ping = (plan.area.gross / plan.m ** 2) * (k * cs) ** 2 / PING; if (ping < 4 || ping > 160) continue; V.push({ i, g, c, s, k, ping, w: c.w * s.w * g.conf }); } });
    let best = null; for (const p of V) { const by = new Map(); for (const q of V) if (Math.abs(Math.log(q.k / p.k)) < .035 && q.w > (by.get(q.i)?.w || 0)) by.set(q.i, q); const all = [...by.values()], sum = all.reduce((a, q) => a + q.w, 0) * (1 + .15 * (all.length - 1)), z = hint ? Math.exp(-(Math.log(p.k * cs / hint) ** 2) / .12) : .6, sc = sum * (.35 + .65 * z); if (!best || sc > best.sc) best = { sc, all, z }; }
    const read = [...new Set(got.map((g) => g.text))]; if (!best || best.sc < .3) return { read, best: null };
    const firm = best.all.filter((q) => q.s.w === 1), use = (firm.length ? firm : best.all).sort((a, b) => a.k - b.k), k = use[use.length >> 1].k, rep = [...use].sort((a, b) => (b.s.b - b.s.a) - (a.s.b - a.s.a))[0], uv = (x, y) => { const [a, b] = back(rep.g.v, x, y); return [a / W, b / H]; }, gross = plan.area.gross / plan.m ** 2;
    return { read, best: { text: rep.g.text, len: rep.c.m, a: uv(rep.s.a, rep.s.y), b: uv(rep.s.b, rep.s.y), width: (plan.box.x1 - plan.box.x0) / plan.m * cs * k, ping: +(gross * (k * cs) ** 2 / PING).toFixed(1), agree: best.all.length, line: rep.s.w === 1, all: best.all.map((q) => q.g.text) } };
  } catch (e) { console.warn('尺寸辨識', e); return { read: [], best: null }; }
}
