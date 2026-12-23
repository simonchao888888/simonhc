// B6.0 平面圖辨識：背景估計 → 反白/轉正/裁切 → 多組牆體假設（實心、斜線、空心雙線）→ 缺口證據（門弧、窗線）封閉 → 分房 → 內部評分擇優
// 重的影像前處理只跟圖片有關，快取在 WeakMap；改比例、類型、開口、校正線時只重跑分房。本檔的 prepare() 不碰 DOM，可在 Worker 執行。
import { analyze as analyze5, erode, dilate, maxRect, greedy, otsu, toPing, CS } from './detect5.js';
export { erode, dilate, maxRect, greedy, otsu, toPing, CS };
const PING = 3.305785, LONG = 900, RAW = 1600, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hypot = Math.hypot;

// ── 影像前處理 ──
const lumOf = (rgba, n) => { const o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8; return o; };
/** 依仿射 A（輸出像素→輸入像素）雙線性取樣 RGBA；超出範圍補 pad 色 */
function warp(src, w, h, A, W, H, pad) {
  const o = new Uint8ClampedArray(W * H * 4);
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k += 4) {
    const sx = A[0] * x + A[1] * y + A[2], sy = A[3] * x + A[4] * y + A[5]; o[k + 3] = 255;
    if (sx < -.5 || sy < -.5 || sx > w - .5 || sy > h - .5) { o[k] = pad[0]; o[k + 1] = pad[1]; o[k + 2] = pad[2]; continue; }
    const cx = clamp(sx, 0, w - 1.001), cy = clamp(sy, 0, h - 1.001), x0 = cx | 0, y0 = cy | 0, fx = cx - x0, fy = cy - y0, i = (y0 * w + x0) * 4, r = i + (w > 1 ? 4 : 0), d = h > 1 ? w * 4 : 0;
    for (let q = 0; q < 3; q++) o[k + q] = (src[i + q] * (1 - fx) + src[r + q] * fx) * (1 - fy) + (src[i + d + q] * (1 - fx) + src[r + d + q] * fx) * fy;
  }
  return o;
}
function slide(a, w, h, r, max) { // 方形視窗極值（分離式，格網上用）
  const pass = (src, n, lines, at) => { const o = new Uint8Array(src.length); for (let l = 0; l < lines; l++) for (let i = 0; i < n; i++) { let v = max ? 0 : 255; for (let k = Math.max(0, i - r); k <= Math.min(n - 1, i + r); k++) { const q = src[at(l, k)]; if (max ? q > v : q < v) v = q; } o[at(l, i)] = v; } return o; };
  return pass(pass(a, w, h, (l, i) => l * w + i), h, w, (l, i) => i * w + l);
}
/** 相對背景的暗度 0..255：用大視窗閉運算估背景，彩色填色、漸層、陰影都會被當成背景 */
function darkness(L, W, H, r = 8) {
  const S = 3, gw = Math.ceil(W / S), gh = Math.ceil(H / S), g = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let a = 0, m = 0, n = 0; for (let j = y * S; j < Math.min(H, y * S + S); j++) for (let i = x * S; i < Math.min(W, x * S + S); i++) { const v = L[j * W + i]; a += v; if (v > m) m = v; n++; } g[y * gw + x] = (a / n + m) / 2; }
  const bg = slide(slide(g, gw, gh, r, true), gw, gh, r, false), o = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { const fy = clamp((y + .5) / S - .5, 0, gh - 1.001), y0 = fy | 0, b = fy - y0, y1 = Math.min(gh - 1, y0 + 1); for (let x = 0; x < W; x++) { const fx = clamp((x + .5) / S - .5, 0, gw - 1.001), x0 = fx | 0, a = fx - x0, x1 = Math.min(gw - 1, x0 + 1), v = (bg[y0 * gw + x0] * (1 - a) + bg[y0 * gw + x1] * a) * (1 - b) + (bg[y1 * gw + x0] * (1 - a) + bg[y1 * gw + x1] * a) * b, l = L[y * W + x]; o[y * W + x] = l >= v || v < 24 ? 0 : 255 * (1 - l / v); } }
  return o;
}
const quantile = (a, f, q) => { const h = new Uint32Array(256); let n = 0; for (const v of a) if (f(v)) { h[v]++; n++; } let s = 0; for (let i = 0; i < 256; i++) { s += h[i]; if (s >= n * q && n) return i; } return 0; };
/** 小角度轉正：暗像素在兩軸投影的集中度最大者 */
function skewOf(D, W, H) {
  const t = Math.max(30, quantile(D, (v) => v > 24, .5)), P = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (D[y * W + x] > t) P.push(x - W / 2, y - H / 2); if (P.length < 400) return 0;
  const st = Math.max(1, Math.round(P.length / 2 / 24000)) * 2, R = Math.ceil(hypot(W, H) / 2) + 2, score = (deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180), a = new Float32Array(R * 2), b = new Float32Array(R * 2); for (let i = 0; i < P.length; i += st) { a[Math.round(P[i] * c + P[i + 1] * s) + R]++; b[Math.round(-P[i] * s + P[i + 1] * c) + R]++; } let v = 0; for (let i = 1; i < R * 2; i++) v += (a[i] - a[i - 1]) ** 2 + (b[i] - b[i - 1]) ** 2; return v; };
  let best = 0, bv = score(0) * 1.06; for (let d = -5; d <= 5; d += .25) { const v = score(d); if (v > bv) { bv = v; best = d; } } if (best) { const c0 = best; for (let d = c0 - .2; d <= c0 + .21; d += .05) { const v = score(d); if (v > bv) { bv = v; best = d; } } } return Math.abs(best) < .2 ? 0 : best;
}

function comps(mask, w, h) { // 4 連通元件與外框
  const lab = new Int32Array(w * h).fill(-1), st = new Int32Array(w * h), list = [];
  for (let i = 0; i < mask.length; i++) { if (!mask[i] || lab[i] >= 0) continue; const id = list.length, c = { n: 0, x0: w, y0: h, x1: -1, y1: -1 }; let sp = 0; st[sp++] = i; lab[i] = id;
    while (sp) { const j = st[--sp], x = j % w, y = (j / w) | 0; c.n++; if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y; if (x > 0 && mask[j - 1] && lab[j - 1] < 0) { lab[j - 1] = id; st[sp++] = j - 1; } if (x < w - 1 && mask[j + 1] && lab[j + 1] < 0) { lab[j + 1] = id; st[sp++] = j + 1; } if (y > 0 && mask[j - w] && lab[j - w] < 0) { lab[j - w] = id; st[sp++] = j - w; } if (y < h - 1 && mask[j + w] && lab[j + w] < 0) { lab[j + w] = id; st[sp++] = j + w; } }
    list.push(c); }
  return { lab, list };
}

// ── 牆體假設 ──
const opened = (b, W, H, r) => dilate(erode(b, W, H, r), W, H, r), closed = (b, W, H, r) => erode(dilate(b, W, H, r), W, H, r);
/** 空心雙線牆：找距離固定、平行且夠長的線對並填滿；中間還有平行線的是窗，不填 */
function hollowFill(bin, W, H, winOnly) {
  const maxT = 22, minL = 13, cand = []; // [hor, 線起, 線迄, t, 位置]
  for (const hor of [true, false]) { const n = hor ? W : H, len = hor ? H : W, at = hor ? (a, b) => b * W + a : (a, b) => a * W + b; let act = [];
    for (let a = 0; a <= n; a++) { const cur = []; if (a < n) { let s = -1, prev = null; for (let b = 0; b < len; b++) { if (!bin[at(a, b)]) { if (s < 0) s = b; continue; } if (s > 0) { const t = b - s; if (t >= 3 && t <= maxT) { const q = { s, t }; if (prev && s - (prev.s + prev.t) <= 4 && Math.abs(prev.t - t) <= 2) prev.w = q.w = true; prev = q; cur.push(q); } else prev = null; } s = -1; } }
      const next = []; let k = 0; for (const q of cur) { while (k < act.length && act[k].s < q.s - 2) k++; let hit = null; for (let z = k; z < act.length && act[z].s <= q.s + 2; z++) if (!act[z].used && Math.abs(act[z].t - q.t) <= 1) { hit = act[z]; break; } if (hit) { hit.used = true; next.push({ s: q.s, t: q.t, a0: hit.a0, run: hit.run, w: hit.w + (q.w ? 1 : 0) }); next.at(-1).run.push(q.s, q.t); } else next.push({ s: q.s, t: q.t, a0: a, run: [q.s, q.t], w: q.w ? 1 : 0 }); }
      for (const o of act) if (!o.used && o.run.length / 2 >= minL) cand.push({ hor, a0: o.a0, run: o.run, L: o.run.length / 2, w: o.w }); act = next; } }
  if (winOnly) { const o = new Uint8Array(W * H); for (const c of cand) if (c.w >= c.L * .6 && c.L > 24) for (let i = 0; i < c.L; i++) for (let a = c.a0 + i, s = c.run[i * 2], q = c.run[i * 2 + 1], b = s - 3; b < s + q + 3; b++) if (b >= 0 && b < (c.hor ? H : W)) o[c.hor ? b * W + a : a * W + b] = 1; return o; }
  const h = new Float64Array(maxT + 3); for (const c of cand) { let s = 0; for (let i = 1; i < c.run.length; i += 2) s += c.run[i]; c.t = s / c.L; if (c.w < c.L * .4 && c.L > c.t * 2) h[Math.round(c.t)] += c.L; }
  const sm = h.map((v, i) => v + (h[i - 1] || 0) + (h[i + 1] || 0)), top = Math.max(...sm); if (!top) return null; let t0 = 3; while (sm[t0] < top * .3) t0++; // 最薄的主要牆厚；尺寸線、家具的線對通常更寬
  const o = new Uint8Array(W * H); let tm = 0; for (const c of cand) { const t = Math.round(c.t); if (c.w >= c.L * .4 || sm[t] < top * .1 || (t > t0 * 2.6 + 1 && sm[t] < top * .3)) continue; if (t > tm) tm = t; for (let i = 0; i < c.L; i++) { const a = c.a0 + i, s = c.run[i * 2], q = c.run[i * 2 + 1]; for (let b = s - 1; b <= s + q; b++) if (b >= 0 && b < (c.hor ? H : W)) o[c.hor ? b * W + a : a * W + b] = 1; } }
  return { mask: closed(o, W, H, Math.ceil(tm / 2) + 1), t: tm };
}
function toCells(px, W, H, gw, gh, f) { const o = new Uint8Array(gw * gh); for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { let a = 0, n = 0; for (let y = gy * CS; y < Math.min(H, gy * CS + CS); y++) for (let x = gx * CS; x < Math.min(W, gx * CS + CS); x++) { a += px[y * W + x]; n++; } o[gy * gw + gx] = a / n >= f ? 1 : 0; } return o; }
/** 每格牆厚（水平與垂直連續長度取小） */
function thickMap(g, gw, gh) { const o = new Uint16Array(gw * gh).fill(9999), run = (n, l, at) => { for (let a = 0; a < l; a++) for (let b = 0; b < n;) { if (!g[at(a, b)]) { b++; continue; } let e = b; while (e < n && g[at(a, e)]) e++; for (let k = b; k < e; k++) o[at(a, k)] = Math.min(o[at(a, k)], e - b); b = e; } }; run(gw, gh, (a, b) => a * gw + b); run(gh, gw, (a, b) => b * gw + a); return o; }
function cleanWalls(g, gw, gh, cad) { // 去掉小碎塊與孤立實心色塊（家具、圖示、浮水印字）
  const t = thickMap(g, gw, gh), v = []; for (let i = 0; i < g.length; i++) if (g[i]) v.push(t[i]); if (!v.length) return { T: 0, blob: 0 }; v.sort((a, b) => a - b); const T = Math.max(2, v[v.length >> 1]), { lab, list } = comps(g, gw, gh), big = Math.max(...list.map((c) => Math.max(c.x1 - c.x0, c.y1 - c.y0))); let blob = 0;
  const sum = new Float64Array(list.length); for (let i = 0; i < g.length; i++) if (g[i]) sum[lab[i]] += t[i];
  // 小碎塊只有「牆端與大牆的牆端對齊」（或緊貼垂直牆的門洞）才算短牆／轉角，否則是文字、家具
  const good = list.map((c, ci) => { const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1, L = Math.max(w, h), S = Math.min(w, h); return (cad && c.n >= .8 * w * h && S >= T * 1.8) || (cad && L >= big * .07 && c.n >= 30 && sum[ci] / c.n >= T * .55) || L >= big * .2 || (L >= big * .07 && L >= S * 4 && S <= T * 1.6 + 1 && c.n >= .75 * w * h); }), hits = new Map(), link = [], far = big * .4, near = big * .1;
  const aligned = (A, B, hor, th) => { const k = `${A}_${B}_${hor}`, n = (hits.get(k) || 0) + 1; hits.set(k, n); return n >= Math.max(1, th * .8 - 1); }; // 整個厚度都要對齊，偶然對到一兩列的文字不算
  for (const hor of [true, false]) { const len = hor ? gw : gh, lines = hor ? gh : gw, at = (a, b) => (hor ? a * gw + b : b * gw + a), ext = (a, b) => { let p = a, q = a; while (p > 0 && g[at(p - 1, b)]) p--; while (q < lines - 1 && g[at(q + 1, b)]) q++; return [p, q]; };
    for (let a = 0; a < lines; a++) { let pe = -1; for (let b = 0; b < len; b++) { if (!g[at(a, b)]) continue; if (pe >= 0 && b - pe > 1 && b - pe - 1 <= far) { const A = lab[at(a, pe)], B = lab[at(a, b)]; if (A !== B && !(good[A] && good[B])) { const [p0, p1] = ext(a, pe), [q0, q1] = ext(a, b), mx = T * 2.4 + 1, tA = p1 - p0 < mx, tB = q1 - q0 < mx, el = (c, x0, x1) => x1 - x0 <= T * 1.3 && c.n >= .75 * (c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1) && x1 - x0 >= (hor ? c.y1 - c.y0 : c.x1 - c.x0) * .8 && (hor ? c.x1 - c.x0 : c.y1 - c.y0) >= (hor ? c.y1 - c.y0 : c.x1 - c.x0) * 1.5; if ((tA && tB && Math.abs(p0 - q0) <= 1 && Math.abs(p1 - q1) <= 1 && aligned(A, B, hor, Math.max(p1 - p0, q1 - q0) + 1)) || (b - pe - 1 <= near && ((tA && !tB && good[B] && el(list[A], p0, p1)) || (tB && !tA && good[A] && el(list[B], q0, q1))))) link.push([A, B]); } } pe = b; } } }
  for (let z = 0; z < 4; z++) for (const [A, B] of link) if (good[A] !== good[B] && list[A].n >= 8 && list[B].n >= 8) good[A] = good[B] = true;
  const bad = list.map((c, i) => { const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1, L = Math.max(w, h), av = sum[i] / c.n; if (c.n < 8) return true; if (!good[i]) { blob += c.n; return true; } if (!cad && L < big * .4 && av > Math.max(T * 2.1, 6)) { blob += c.n; return true; } return false; });
  for (let i = 0; i < g.length; i++) if (g[i] && bad[lab[i]]) g[i] = 0; return { T, blob };
}

/** 施工圖牆體：帶狀區域內的斜線紋理（方向集中在 30～60 度、墨量夠密）、磚紋，加上實心或極密斜線。地板的稀疏長線、家具輪廓不會被選到 */
const boxBlur = (a, W, H, r) => { const o = new Float32Array(W * H), t = new Float32Array(W * H), k = 2 * r + 1; for (let y = 0; y < H; y++) { let s = 0; const q = y * W; for (let x = -r; x <= r; x++) s += a[q + clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { t[q + x] = s / k; s += a[q + Math.min(W - 1, x + r + 1)] - a[q + Math.max(0, x - r)]; } } for (let x = 0; x < W; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { o[y * W + x] = s / k; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; } } return o; };
const CAD = { w: 10, h: 3, run: 12, cov: .82, weak: .6, max: 22, min: 24, coh: .45, bw: 44 };
function cadMask(D, W, H, ref, c, arcL) {
  const n = W * H, v = new Float32Array(n), xx = new Float32Array(n), yy = new Float32Array(n), xy = new Float32Array(n), ink = new Uint8Array(n); for (let i = 0; i < n; i++) { v[i] = Math.min(1, D[i] / ref); ink[i] = v[i] > .24 ? 1 : 0; }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = v[i + 1] - v[i - 1], b = v[i + W] - v[i - W]; xx[i] = a * a; yy[i] = b * b; xy[i] = a * b; }
  const r = c.r, d = boxBlur(v, W, H, r - 1), d2 = boxBlur(v, W, H, 2), A = boxBlur(xx, W, H, r), B = boxBlur(yy, W, H, r), C = boxBlur(xy, W, H, r), o = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const e = A[i] + B[i]; o[i] = (d[i] > .26 && d2[i] > .12 && 2 * Math.abs(C[i]) > .5 * e && e > .04) || (d[i] > .52 && d2[i] > .5) || d2[i] > .58 ? 1 : 0; }
  o.set(opened(closed(o, W, H, 1), W, H, c.sr)); let solidN = 0; for (const x of o) solidN += x;
  const keep = Uint8Array.from(ink), bars = [new Uint8Array(n), new Uint8Array(n)]; for (const hor of [true, false]) { const len = hor ? W : H, lines = hor ? H : W, at = hor ? (a, b) => a * W + b : (a, b) => b * W + a, br = bars[hor ? 0 : 1]; for (let a = 0; a < lines; a++) for (let b = 0; b < len;) { if (!ink[at(a, b)]) { b++; continue; } let e = b; while (e < len && ink[at(a, e)]) e++; if (e - b > c.run) for (let k = b; k < e; k++) { keep[at(a, k)] = 0; if (e - b > c.run * 2) br[at(a, k)] = 1; } b = e; } }
  if (arcL) arcL.set(keep); const gd = new Float32Array(n), ge = new Float32Array(n); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if ((ink[i - 1] && !keep[i - 1]) || (ink[i + 1] && !keep[i + 1]) || (ink[i - W] && !keep[i - W]) || (ink[i + W] && !keep[i + W]) || (ink[i] && !keep[i])) continue; gd[i] = xy[i]; ge[i] = xx[i] + yy[i]; }
  const GD = boxBlur(gd, W, H, 4), GE = boxBlur(ge, W, H, 4);
  for (const hor of [true, false]) { // 窄帶：去掉沿牆方向的長線後，幾乎每一欄都還有墨
    const len = hor ? W : H, lines = hor ? H : W, at = hor ? (a, b) => a * W + b : (a, b) => b * W + a, q = Uint8Array.from(ink), cov = new Uint8Array(n), m = new Uint8Array(n), h = c.h, R = c.w, max = c.max;
    for (let a = 0; a < lines; a++) for (let b = 0; b < len;) { if (!ink[at(a, b)]) { b++; continue; } let e = b; while (e < len && ink[at(a, e)]) e++; if (e - b > c.run) for (let k = b; k < e; k++) q[at(a, k)] = 0; b = e; }
    for (let b = 0; b < len; b++) { let s = 0; for (let a = 0; a <= h && a < lines; a++) s += q[at(a, b)]; for (let a = 0; a < lines; a++) { cov[at(a, b)] = s > 0 ? 1 : 0; if (a + h + 1 < lines) s += q[at(a + h + 1, b)]; if (a - h >= 0) s -= q[at(a - h, b)]; } }
    for (let a = 0; a < lines; a++) { let s = 0; for (let b = 0; b < Math.min(len, R + 1); b++) s += cov[at(a, b)]; for (let b = 0; b < len; b++) { m[at(a, b)] = s >= (2 * R + 1) * c.cov ? 2 : s >= (2 * R + 1) * c.weak ? 1 : 0; if (b + R + 1 < len) s += cov[at(a, b + R + 1)]; if (b - R >= 0) s -= cov[at(a, b - R)]; } }
    const thin = new Uint8Array(n); for (let b = 0; b < len; b++) for (let a = 0; a < lines;) { if (!m[at(a, b)]) { a++; continue; } let e = a; while (e < lines && m[at(e, b)]) e++; if (e - a >= 6 && e - a <= max) for (let k = a; k < e; k++) thin[at(k, b)] = 1; a = e; }
    for (let a = 0; a < lines; a++) for (let b = 0; b < len;) { if (!thin[at(a, b)]) { b++; continue; } let e = b, g = 0; while (e < len && thin[at(a, e)]) { if (m[at(a, e)] === 2) g++; e++; } let dg = 0, en = 0; if (e - b >= c.min && g >= c.min * .6) for (let k = b; k < e; k++) { const i = at(a, k); dg += GD[i]; en += GE[i]; } if (e - b >= c.min && g >= c.min * .6 && 2 * Math.abs(dg) > c.coh * en && en > 0) for (let k = Math.max(0, b - (R >> 2)); k < Math.min(len, e + (R >> 2)); k++) o[at(a, k)] = 1; b = e; }
  }
  for (const hor of [true, false]) { // 磚紋：三條以上等距平行線，相鄰兩排的短豎線交錯
    const len = hor ? W : H, lines = hor ? H : W, at = hor ? (a, b) => a * W + b : (a, b) => b * W + a, br = bars[hor ? 0 : 1], R = c.bw, bk = new Uint8Array(n);
    for (let b0 = 0; b0 + R <= len; b0 += R >> 2) { const ln = []; for (let a = 0; a < lines; a++) { let s = 0; for (let b = b0; b < b0 + R; b++) s += br[at(a, b)]; if (s >= R * .85) { const p = ln[ln.length - 1]; if (p && a - p[1] <= 1) p[1] = a; else ln.push([a, a]); } }
      const tick = (p, q) => { const t = []; let on = false; for (let b = b0; b < b0 + R; b++) { let all = true; for (let a = p[1] + 1; a < q[0]; a++) if (!ink[at(a, b)]) { all = false; break; } if (all && !on) t.push(b); on = all; } if (t.length < 3 || t.length > R / 5) return 0; let mn = 99, mx = 0; for (let i = 1; i < t.length; i++) { mn = Math.min(mn, t[i] - t[i - 1]); mx = Math.max(mx, t[i] - t[i - 1]); } return mx <= mn * 1.35 + 2 ? t.length : 0; };
      for (let k = 0; k + 2 < ln.length; k++) { const g1 = ln[k + 1][0] - ln[k][1], g2 = ln[k + 2][0] - ln[k + 1][1]; if (g1 < 3 || g2 < 3 || g1 > 9 || g2 > 9 || Math.abs(g1 - g2) > 2) continue; const pv = k > 0 ? ln[k][0] - ln[k - 1][1] : 99, nx = k + 3 < ln.length ? ln[k + 3][0] - ln[k + 2][1] : 99, mg = Math.max(g1, g2) + 3; if (pv <= mg && nx <= mg) continue; const t1 = tick(ln[k], ln[k + 1]), t2 = tick(ln[k + 1], ln[k + 2]); if (!t1 || !t2 || Math.abs(t1 - t2) > 1) continue; for (let a = ln[k][0]; a <= ln[k + 2][1]; a++) for (let b = b0; b < b0 + R; b++) bk[at(a, b)] = 1; } }
    for (let a = 0; a < lines; a++) for (let b = 0; b < len;) { if (!bk[at(a, b)]) { b++; continue; } let e = b; while (e < len && bk[at(a, e)]) e++; if (e - b >= R * 1.4) for (let k = b; k < e; k++) o[at(a, k)] = 1; b = e; } }
  let all = 0; for (const x of o) all += x; c.tex = +((all - solidN) / Math.max(1, all)).toFixed(3); if (c.tex < .08) return null; // 沒有斜線或磚紋隔間：交給其他假設
  return o;
}
/** 斜線牆的主要群聚範圍（牆格座標）：手機標題、圖框文字離得遠又小，不算進去 */
function clusterOf(o, W, H) {
  const B = 12, bw = Math.ceil(W / B), bh = Math.ceil(H / B), d = new Uint16Array(bw * bh); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[((y / B) | 0) * bw + ((x / B) | 0)] += o[y * W + x]; const g = Uint8Array.from(d, (v) => (v > 14 ? 1 : 0)), c = comps(dilate(g, bw, bh, 2), bw, bh); if (!c.list.length) return null;
  const n = c.list.map(() => 0); for (let i = 0; i < d.length; i++) if (g[i]) n[c.lab[i]] += d[i]; const k = n.indexOf(Math.max(...n)), q = { x0: bw, y0: bh, x1: 0, y1: 0 }; for (let i = 0; i < d.length; i++) if (g[i] && c.lab[i] === k) { const x = i % bw, y = (i / bw) | 0; q.x0 = Math.min(q.x0, x); q.x1 = Math.max(q.x1, x + 1); q.y0 = Math.min(q.y0, y); q.y1 = Math.max(q.y1, y + 1); } const f = B / CS; return { x0: q.x0 * f, y0: q.y0 * f, x1: q.x1 * f, y1: q.y1 * f };
}
const mergeBox = (a, b) => (a ? { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) } : b);
/** 牆體遮罩：mode solid/hatch/hollow；thr 為暗度門檻 */
function wallMask(D, W, H, gw, gh, c) {
  let arcL = null, box = null, b = new Uint8Array(W * H); for (let i = 0; i < b.length; i++) b[i] = D[i] > c.thr ? 1 : 0;
  if (c.mode === 'cad') { arcL = new Uint8Array(W * H); const k = cadMask(D, W, H, c.ref, c, arcL); if (!k) return null; box = clusterOf(k, W, H); b = opened(closed(k, W, H, 1), W, H, 2); }
  else if (c.mode === 'hollow') { const f = hollowFill(b, W, H); if (!f) return null; b = f.mask; b = opened(b, W, H, 1); } else { if (c.mode === 'hatch') { const o = hollowFill(b, W, H, true); for (let i = 0; i < b.length; i++) if (o[i]) b[i] = 0; } if (c.fill > 0) b = closed(b, W, H, c.fill); b = opened(b, W, H, c.open); }
  const g = toCells(b, W, H, gw, gh, .4), q = cleanWalls(g, gw, gh, c.mode === 'cad'); return { g, ...q, c, arcL, box };
}

// ── 缺口（門、窗、通道） ──
const hor6 = (o, a, b, gw) => (o.hor ? a * gw + b : b * gw + a);
function findGaps(w, line, W, H, gw, gh, m, no, T = 4, arcL = null) {
  const minRun = Math.max(3, Math.round((arcL ? .3 : .2) / m)), out = [], thickMax = Math.round(.62 / m), minGap = Math.max(4, Math.round(.42 / m)), maxGap = Math.round(7.5 / m);
  const lineAt = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && line[b * W + a]) return true; } return false; };
  const aL = arcL || line, arcAt = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && aL[b * W + a]) return true; } return false; };
  // 地板紋理：缺口兩側都還有好幾條同方向的平行長線，線條不能當窗的證據
  const floorish = (hor, p0, p1, q0, q1) => { if (!arcL) return false; const side = (d) => { let k = 0, on = false; const st = d < 0 ? p0 - 4 : p1 + 4; for (let i = 0; i < 40; i++) { const p = st + d * i; if (p < 0 || p >= (hor ? H : W)) break; let h = 0, n = 0; for (let q = q0 + 3; q < q1 - 3; q += 4, n++) { const x = hor ? q : p, y = hor ? p : q; if (x < W && y < H && line[y * W + x]) h++; } const v = n && h / n > .5; if (v && !on) k++; on = v; } return k; }, a = side(-1), b = side(1); return a + b >= 5 && Math.max(a, b) >= 3 && Math.min(a, b) >= 1; };
  // 牆端（tip）＝垂直方向很薄；否則是撞到垂直牆的牆面（face）
  const thin = Math.min(Math.round(.42 / m), Math.max(4, Math.round(T * 2.2))), tip = (hor, a, b) => { let c = 1; for (const d of [-1, 1]) for (let v = a + d; v >= 0 && v < (hor ? gh : gw) && w[hor ? v * gw + b : b * gw + v] && c <= thin; v += d) c++; return c <= thin; };
  const free = (hor, k, a, d) => { for (let v = a + d; v >= 0 && v < (hor ? gh : gw); v += d) if (w2[hor ? v * gw + k : k * gw + v]) return false; return true; };
  for (const hor of [true, false]) {
    const len = hor ? gw : gh, lines = hor ? gh : gw, at = (a, b) => (hor ? a * gw + b : b * gw + a); let act = [];
    const done = (o) => { const th = o.a1 - o.a0 + 1; if (o.e - o.s + 1 < minGap) return; if (th <= thickMax && (o.L || o.R)) out.push(o); else { if (o.e - o.s + 1 >= Math.round(1 / m)) glass(o); } }; // corner：大門夾在兩面垂直牆之間
    const glass = (o) => { // 兩側都是垂直牆、整面落地窗：找貼近的兩條以上平行長線
      const rows = []; let tex = 0, was = false; for (let p = o.a0 * CS; p < (o.a1 + 1) * CS; p++) { let hit = 0, n = 0; for (let q = o.s * CS + 2; q < (o.e + 1) * CS - 2; q += 3, n++) if (lineAt(hor ? q : p, hor ? p : q, 1)) hit++; if (hit / n > .93) rows.push(p); const on = hit / n > .55; if (on && !was) tex++; was = on; } if (tex > 5) return; // 地板紋理
     
      if (rows.length > (o.a1 - o.a0) * CS * .3) return; let i = 0; const g = []; while (i < rows.length) { let j = i; while (j + 1 < rows.length && rows[j + 1] - rows[j] <= 1) j++; g.push([rows[i], rows[j]]); i = j + 1; }
      if (g.length > 7) return; // 地板紋理，不是窗
      for (let k = 0; k + 1 < g.length; k++) { const a = g[k][0], b = g[k + 1][1]; if (b - a <= Math.round(.32 / m) * CS && b - a >= 4) { const a0 = Math.floor((a + 1) / CS), a1 = Math.floor((b - 1) / CS); let nw = 0; for (let q = o.s; q <= o.e; q++) { let z = 0; for (let t = Math.max(0, a0 - 4); t <= Math.min(lines - 1, a1 + 4); t++) z |= w[at(t, q)]; nw += z; } if (nw < (o.e - o.s) * .25) { if (!floorish(hor, a, b, o.s * CS, (o.e + 1) * CS)) out.push({ hor, a0, a1, s: o.s, e: o.e, L: 0, R: 0, glass: true }); k++; } } } };
    for (let a = 0; a <= lines; a++) {
      const cur = []; if (a < lines) { let run = 0, pe = -1, pl = 0; for (let b = 0; b <= len; b++) { if (b < len && w[at(a, b)]) { run++; continue; } if (!run) continue; const s = b - run; if (pe >= 0 && s - pe - 1 <= maxGap) cur.push({ hor, a0: a, a1: a, s: pe + 1, e: s - 1, L: pl >= minRun && tip(hor, a, pe) ? (tip(hor, a, pe - 1) ? 1 : .01) : 0, R: run >= minRun && tip(hor, a, s) ? (tip(hor, a, s + 1) ? 1 : .01) : 0 }); pe = b - 1; pl = run; run = 0; } }
      const next = []; for (const q of cur) { const h = act.find((o) => !o.used && Math.abs(o.s - q.s) <= 2 && Math.abs(o.e - q.e) <= 2 && !!o.L === !!q.L && !!o.R === !!q.R); if (h) { h.used = true; next.push({ ...q, a0: h.a0, s: Math.min(q.s, h.s), e: Math.max(q.e, h.e), L: h.L + q.L, R: h.R + q.R }); } else next.push(q); }
      for (const o of act) if (!o.used) done(o); act = next; } }
  if (arcL) for (const hor of [true, false]) { // 大門夾在兩面垂直牆之間：兩端都不是牆端，改用「同寬缺口」的兩側邊緣當候選
    const len = hor ? gw : gh, lines = hor ? gh : gw, at = (a, b) => (hor ? a * gw + b : b * gw + a), lo = .7 / m, hi = 2.2 / m; let act = [];
    const push = (o) => { const th = o.a1 - o.a0 + 1; if (th < 2) return; const t = Math.min(T, th); for (const [a0, a1, d] of [[o.a0, o.a0 + t - 1, -1], [o.a1 - t + 1, o.a1, 1]]) out.push({ hor, a0, a1, s: o.s, e: o.e, L: 1, R: 1, corner: d }); };
    for (let a = 0; a <= lines; a++) { const next = []; if (a < lines) { let pe = -1; for (let b = 0; b < len; b++) { if (!w[at(a, b)]) continue; const l = b - pe - 1; if (pe >= 0 && l >= lo && l <= hi) { const h = act.find((o) => !o.used && Math.abs(o.s - pe - 1) <= 2 && Math.abs(o.e - b + 1) <= 2); if (h) { h.used = true; next.push({ a0: h.a0, a1: a, s: Math.min(h.s, pe + 1), e: Math.max(h.e, b - 1) }); } else next.push({ a0: a, a1: a, s: pe + 1, e: b - 1 }); } pe = b; } } for (const o of act) if (!o.used) push(o); act = next; } }
  const w2 = Uint8Array.from(w); for (const o of out) if (!o.corner && (o.glass || (o.L && o.R))) for (let b = o.s; b <= o.e; b++) for (let a = o.a0; a <= o.a1; a++) w2[hor6(o, a, b, gw)] = 1; // 對齊的缺口先假設封住，再判斷哪一側是戶外
  for (const o of out) { // 證據
    const { hor } = o, l0 = o.s * CS, l1 = (o.e + 1) * CS, t0 = o.a0 * CS, t1 = (o.a1 + 1) * CS, n = 48, XY = (s, t) => (hor ? [Math.round(s), Math.round(t)] : [Math.round(t), Math.round(s)]); o.len = (o.e - o.s + 1) * m; let cu = new Uint8Array(n), prev = false; o.nl = 0; o.cov = 0;
    for (let t = t0 - 2; t < t1 + 2; t++) { let hit = 0; for (let i = 0; i < n; i++) { const [x, y] = XY(l0 + (l1 - l0) * (.05 + .9 * i / (n - 1)), t); if (x >= 0 && y >= 0 && x < W && y < H && line[y * W + x]) { hit++; cu[i] = 1; } } const c = hit / n, on = c > .4; if (c > o.cov) o.cov = c; if (on && !prev) o.nl++; prev = on; } o.cu = cu.reduce((s, v) => s + v, 0) / n; if (o.nl && !o.glass && floorish(hor, t0, t1, l0, l1)) { o.nl = 0; o.cov = 0; o.cu = 0; }
    let best = { v: 0 }; const L = l1 - l0;
    if (o.len > .45 && o.len < 1.75) for (const hinge of [0, 1]) for (const side of [-1, 1]) for (const e of [0, 3]) for (const g of [0, .06, .12, .18]) { const R = L * (1 + g), f = (t0 + t1) / 2, h0 = hinge ? l1 + e : l0 - e, dir = hinge ? -1 : 1; let arc = 0, c1 = 0, c2 = 0, leaf = 0; for (let i = 1; i < 18; i++) { const a = i / 18 * Math.PI / 2, ca = dir * Math.cos(a), sa = side * Math.sin(a); if (R * Math.sin(a) < (t1 - t0) / 2 + 2) { arc += .5; continue; } if (arcAt(...XY(h0 + ca * R, f + sa * R), 2)) arc++; if (arcAt(...XY(h0 + ca * R * .84, f + sa * R * .84), 1)) c1++; if (arcAt(...XY(h0 + ca * R * 1.16, f + sa * R * 1.16), 1)) c2++; if (lineAt(...XY(h0, f + side * ((t1 - t0) / 2 + 2 + (R - (t1 - t0) / 2 - 2) * i / 18)), 2)) leaf++; } const v = arc / 17 * .7 + leaf / 17 * .3 - Math.max(0, (c1 + c2) / 34 - .3) * .7; if (v > best.v) best = { v, hinge, side }; }
    o.arc = best.v; o.hinge = best.hinge ?? 0; o.side = best.side ?? 1; let fa = 0, fb = 0, k = 0; for (let q = o.s; q <= o.e; q += 2, k++) { if (free(hor, q, o.a0, -1)) fa++; if (free(hor, q, o.a1, 1)) fb++; } o.ext = Math.max(fa, fb) / k; o.both = Math.min(fa, fb) / k > .5; if (o.corner && (o.corner < 0 ? fa : fb) / k < .8) o.drop = true;
    { let nw = 0; for (let q = o.s; q <= o.e; q++) { let z = 0; for (const a of [o.a0 - 2, o.a0 - 1, o.a1 + 1, o.a1 + 2]) if (a >= 0 && a < (hor ? gh : gw)) z |= w[hor ? a * gw + q : q * gw + a]; nw += z; } if (nw > (o.e - o.s + 1) * .6) o.drop = true; } // 整段貼著平行的牆：不是缺口
    if (no) { let e = 0, q = 0; for (let a = o.a0; a <= o.a1; a++) for (let b = o.s; b <= o.e; b++, q++) e += no[hor ? a * gw + b : b * gw + a]; if (e > q * .4) o.drop = true; }
  }
  for (const o of out) if (o.corner && o.both) o.drop = true;
  for (const o of out) if (o.both && ((o.L && o.R && o.len < 3.3) || o.arc > .7)) { o.both = false; o.ext = 0; } // 室內門剛好對齊兩側窗戶
  return out.filter((o) => !o.drop && !o.both);
}
function judge(gaps, gw, gh, cad) { // 決定哪些缺口要封閉、是什麼類型
  const use = [], later = [];
  for (const o of gaps) {
    if (cad && o.arc > .66 && !(o.L && o.R) && (o.len > 1.25 || o.arc < .8)) o.arc = .5; // 線很密的施工圖：單側牆端的門弧要更明確
    const win = o.cov > .82 || (o.cu > .92 && o.nl >= 1 && o.cov > .45), two = o.L && o.R;
    if (o.corner) { o.type = 'open'; o.ev = .5; if (o.arc > .75 && o.len < 1.7) { o.type = 'door'; o.ev = .7; } later.push(o); continue; }
    if (o.arc > .66 && !(o.cov > .9 && o.nl >= 2 && o.ext > .6 && o.arc < .86)) { o.type = 'door'; o.ev = clamp((o.arc - .5) * 2, .3, 1); } else if (o.glass || (win && (o.nl >= 2 || o.ext > .6))) { o.type = 'window'; o.ev = clamp(o.cov * .5 + Math.min(3, o.nl) * .16, .3, .98); } else { o.type = 'open'; o.ev = two && o.len < 1.4 ? .55 : .35; }
    if (o.type === 'door' || o.type === 'window' || (two ? o.len <= (o.ext > .6 ? 1.4 : cad ? 1.15 : 3.4) : o.len <= 1.35 && o.L + o.R >= 1)) use.push(o); else if (o.ext > .6) later.push(o); }
  // 同一處互相重疊或交叉時留證據強的
  const box = (o) => (o.hor ? [o.s, o.a0, o.e, o.a1] : [o.a0, o.s, o.a1, o.e]), rank = (o) => (o.type === 'door' ? 2 : o.type === 'window' ? 1.5 : 0) + o.ev - o.len * .05 - (o.L && o.R || o.glass ? 0 : 1), keep = [];
  for (const o of use.sort((a, b) => rank(b) - rank(a))) { const [x0, y0, x1, y1] = box(o); if (keep.some((q) => { const [a, b, c, d] = box(q); return x0 <= c + 1 && x1 >= a - 1 && y0 <= d + 1 && y1 >= b - 1 && (q.hor !== o.hor || o.type === 'open' || q.type !== 'open'); })) continue; keep.push(o); }
  return { use: keep, later: later.sort((a, b) => a.len - b.len) };
}
const each = (o, gw, f) => { for (let a = o.a0; a <= o.a1; a++) for (let b = o.s; b <= o.e; b++) f(o.hor ? a * gw + b : b * gw + a); };

// ── 分房 ──
const OUT = -1, WALL = -4, BAR = -2, TINY = -3, SHUT = -5;
function flood(w, ops, gw, gh, g, minC, rawOnly) {
  const n = gw * gh, lab = new Int32Array(n), dil = dilate(w, gw, gh, g), st = new Int32Array(n); let id = 0;
  for (let i = 0; i < n; i++) lab[i] = w[i] ? WALL : dil[i] ? BAR : 0; for (const o of ops) each(o, gw, (i) => { if (!w[i]) lab[i] = SHUT; });
  for (let i = 0; i < n; i++) { if (lab[i] !== 0) continue; let sp = 0, c = 0, edge = false; const cells = []; st[sp++] = i; lab[i] = -9; while (sp) { const j = st[--sp], x = j % gw, y = (j / gw) | 0; cells.push(j); c++; if (!x || !y || x === gw - 1 || y === gh - 1) edge = true; if (x > 0 && lab[j - 1] === 0) { lab[j - 1] = -9; st[sp++] = j - 1; } if (x < gw - 1 && lab[j + 1] === 0) { lab[j + 1] = -9; st[sp++] = j + 1; } if (y > 0 && lab[j - gw] === 0) { lab[j - gw] = -9; st[sp++] = j - gw; } if (y < gh - 1 && lab[j + gw] === 0) { lab[j + gw] = -9; st[sp++] = j + gw; } } const v = edge ? OUT : c >= minC ? ++id : TINY; for (const j of cells) lab[j] = v; }
  if (rawOnly) return { lab, count: id }; const spread = (ok) => { let a = 0, b = 0; for (let i = 0; i < n; i++) if (lab[i] >= 1 || lab[i] === OUT) st[b++] = i; while (a < b) { const j = st[a++], x = j % gw, y = (j / gw) | 0, v = lab[j]; const go = (k) => { if (ok(lab[k])) { lab[k] = v; st[b++] = k; } }; if (x > 0) go(j - 1); if (x < gw - 1) go(j + 1); if (y > 0) go(j - gw); if (y < gh - 1) go(j + gw); } };
  spread((v) => v === BAR || v === TINY); return { lab, count: id };
}
const sideOf = (lab, o, gw, gh) => { const pick = (a, d) => { const c = new Map(); for (let q = o.s; q <= o.e; q++) for (const k of [2, 3]) { const t = a + d * k, v = t < 0 || t >= (o.hor ? gh : gw) ? -1 : lab[o.hor ? t * gw + q : q * gw + t]; if (v !== WALL && v !== SHUT) c.set(v < 1 ? -1 : v, (c.get(v < 1 ? -1 : v) || 0) + 1); } let b = -1, bn = 0; for (const [v, n] of c) if (n > bn) { bn = n; b = v; } return b; }; return [pick(o.a0, -1), pick(o.a1, 1)]; };

/** 分房主程序（只跟牆格、線條證據、比例有關；數十毫秒）。forced＝使用者新增的開口，no＝使用者擦掉的牆 */
function rooms6(w, line, W, H, gw, gh, m, o = {}) {
  const n = gw * gh, minC = Math.max(40, Math.round(.7 / m / m)), all = findGaps(w, line, W, H, gw, gh, m, o.no, o.T, o.arcL); let { use, later } = judge(all, gw, gh, !!o.arcL);
  if (o.forced?.length) { const hit = (a, b) => a.hor === b.hor && a.a0 <= b.a1 + 2 && a.a1 >= b.a0 - 2 && Math.min(a.e, b.e) - Math.max(a.s, b.s) > .35 * Math.min(a.e - a.s, b.e - b.s); use = use.filter((q) => !o.forced.some((f) => hit(q, f))).concat(o.forced); }
  // 無證據的缺口若切出過小的碎區，就不封
  for (let z = 0; z < 3; z++) { const t = flood(w, use, gw, gh, o.gap ?? 2, minC, true).lab, bad = use.filter((q) => { if (q.type !== 'open' || q.user) return false; let c = 0; for (let k = q.s; k <= q.e; k++) for (const v of [q.a0 - 3, q.a1 + 3]) if (v >= 0 && v < (q.hor ? gh : gw) && t[q.hor ? v * gw + k : k * gw + v] === TINY) c++; return c > (q.e - q.s) * .4; }); if (!bad.length) break; const one = bad.filter((q) => !(q.L && q.R)), out = one.length ? one : bad; use = use.filter((q) => !out.includes(q)); }
  let r = flood(w, use, gw, gh, o.gap ?? 2, minC); const wb = boxOf(w, gw, gh); if (!wb) return null;
  if (later.length) { // 沒畫窗線的外牆缺口：封起來後確實多出一間「有內容」的房間才採用
    const r2 = flood(w, [...use, ...later], gw, gh, o.gap ?? 2, minC), sz = new Float64Array(r2.count + 1), was = new Float64Array(r2.count + 1), ink = new Float64Array(r2.count + 1); for (let i = 0; i < n; i++) { const v = r2.lab[i]; if (v < 1) continue; sz[v]++; if (r.lab[i] < 1) was[v]++; const y = (i / gw) | 0, x = i % gw; if (line[Math.min(H - 1, y * CS + 1) * W + Math.min(W - 1, x * CS + 1)]) ink[v]++; }
    let inn = 0; for (let i = 0; i < n; i++) if (r.lab[i] >= 1) inn++; const low = inn < .45 * (wb.x1 - wb.x0) * (wb.y1 - wb.y0), good = later.filter((q) => { const [a, b] = sideOf(r2.lab, q, gw, gh); const v = Math.max(a, b); return v >= 1 && Math.min(a, b) < 1 && was[v] > sz[v] * .5 && (low || ink[v] > sz[v] * .004); });
    if (o.arcL) { const cnt = (l) => { let c = 0; for (const v of l) if (v >= 1) c++; return c; }; for (const q of good.filter((v) => !v.corner).sort((a, b) => b.len - a.len)) { const z = good.filter((v) => v !== q); if (cnt(flood(w, [...use, ...z], gw, gh, o.gap ?? 2, minC).lab) >= cnt(flood(w, [...use, ...good], gw, gh, o.gap ?? 2, minC).lab)) good.splice(good.indexOf(q), 1); } } // 只封真的漏到戶外的缺口
    if (good.length) { use = [...use, ...good]; r = flood(w, use, gw, gh, o.gap ?? 2, minC); } }
  let { lab, count } = r; const flags = {};
  // 兩側同一間的缺口不算開口，還給房間
  const ops = []; for (const q of use) { const [a, b] = sideOf(lab, q, gw, gh); q.a = a; q.b = b; if ((a === b && !q.user) || (a < 1 && b < 1)) each(q, gw, (i) => { if (lab[i] === SHUT) lab[i] = a; }); else ops.push(q); }
  // 陽台：貼著門窗開口、由細線（欄杆）圍出來的戶外小區
  { const thin = new Uint8Array(n); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let c = 0; for (let j = y * CS; j < Math.min(H, y * CS + CS); j++) for (let i = x * CS; i < Math.min(W, x * CS + CS); i++) c += line[j * W + i]; if (c >= 2) thin[y * gw + x] = 1; }
    const isOut = (i) => !w[i] && lab[i] < 1 && lab[i] !== SHUT, fr = new Uint8Array(n); for (let i = 0; i < n; i++) fr[i] = isOut(i) && !thin[i] ? 1 : 0; const c1 = comps(fr, gw, gh), big = 28 / m / m, un = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (isOut(i)) { const c = c1.list[c1.lab[i]]; un[i] = !c || !(c.n > big || !c.x0 || !c.y0 || c.x1 === gw - 1 || c.y1 === gh - 1) ? 1 : 0; }
    const u2 = opened(un, gw, gh, 2), c2 = comps(u2, gw, gh); c2.list.forEach((c, k) => { const A = c.n * m * m, bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1; if (A < 1.3 || A > 18 || c.n < .72 * bw * bh || Math.min(bw, bh) * m < .7) return; const link = ops.filter((q) => q.type !== 'open' && (q.a < 1 || q.b < 1) && (() => { const t = q.a < 1 ? q.a0 - 3 : q.a1 + 3, mid = (q.s + q.e) >> 1, i = q.hor ? t * gw + mid : mid * gw + t; return c2.lab[i] === k; })()); if (!link.length) return;
      const id = ++count; flags[id] = 'balcony'; for (let i = 0; i < n; i++) if (c2.lab[i] === k) lab[i] = id; for (const q of link) if (q.a < 1) q.a = id; else q.b = id;
      for (const [hor, a, d] of [[true, c.y0, -1], [true, c.y1, 1], [false, c.x0, -1], [false, c.x1, 1]]) { const s = hor ? c.x0 : c.y0, e = hor ? c.x1 : c.y1; let f = 0, q = 0; for (let z = s; z <= e; z++, q++) { let ok = true; for (let t = 1; t <= 5; t++) { const v = a + d * t; if (v >= 0 && v < (hor ? gh : gw) && (w[hor ? v * gw + z : z * gw + v] || lab[hor ? v * gw + z : z * gw + v] === SHUT)) ok = false; } if (ok) f++; } if (f > q * .6) { const a0 = Math.min(a, a - d), a1 = Math.max(a, a - d); ops.push({ hor, a0, a1, s, e, type: 'rail', ev: .6, a: id, b: -1, rail: true, hinge: 0, side: 1, arc: 0, nl: 1, cov: 1 }); } } }); }
  for (let i = 0; i < n; i++) if (lab[i] === SHUT) lab[i] = OUT; for (const q of ops) each(q, gw, (i) => { if (!w[i]) lab[i] = OUT; });
  return stats(lab, count, w, ops, gw, gh, m, flags, use);
}
function boxOf(a, gw, gh) { let x0 = gw, y0 = gh, x1 = -1, y1 = -1; for (let i = 0; i < a.length; i++) if (a[i]) { const x = i % gw, y = (i / gw) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : { x0, y0, x1, y1 }; }
function stats(lab, count, w, ops, gw, gh, m, flags) {
  const n = gw * gh, wc = comps(w, gw, gh), keep = new Uint8Array(wc.list.length), rooms = []; let wn = 0;
  for (let r = 1; r <= count; r++) rooms.push({ id: r, cells: 0, per: 0, pw: 0, b: { x0: gw, y0: gh, x1: -1, y1: -1 }, flag: flags[r] });
  const oi = new Int16Array(n).fill(-1); ops.forEach((o, k) => each(o, gw, (i) => { oi[i] = k; }));
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x, v = lab[i]; if (v < 1) continue; const R = rooms[v - 1], B = R.b; R.cells++; if (x < B.x0) B.x0 = x; if (x > B.x1) B.x1 = x; if (y < B.y0) B.y0 = y; if (y > B.y1) B.y1 = y; for (const k of [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, y > 0 ? i - gw : -1, y < gh - 1 ? i + gw : -1]) { if (k < 0 || lab[k] === v) continue; R.per++; if (w[k]) { R.pw++; keep[wc.lab[k]] = 1; } else if (oi[k] >= 0) R.pw += ops[oi[k]].user ? 1 : .35 + .65 * ops[oi[k]].ev; } }
  const walls = new Uint8Array(n); let inside = 0; for (let i = 0; i < n; i++) { if (w[i] && keep[wc.lab[i]]) { walls[i] = 1; wn++; } if (walls[i] || lab[i] >= 1 || oi[i] >= 0) inside++; }
  return { lab, walls, rooms: rooms.filter((r) => r.cells), ops, inside, wn, bounds: boxOf(walls, gw, gh), wc, m };
}
/** 內部評分：室內完整度、牆量、牆厚一致、房間封閉度、房間數 */
function scoreOf(r, q, gw, gh) {
  if (!r || !r.rooms.length || !r.bounds) return 0; const b = r.bounds, box = (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1), fill = r.inside / box, wf = r.wn / r.inside, net = r.rooms.reduce((s, v) => s + v.cells, 0), clo = r.rooms.reduce((s, v) => s + (v.pw / Math.max(1, v.per)) * v.cells, 0) / net, big = Math.max(...r.rooms.map((v) => v.cells)) / net;
  const t = thickMap(r.walls, gw, gh); let ok = 0; for (let i = 0; i < t.length; i++) if (r.walls[i] && t[i] <= q.T * 2.2) ok++; const straight = ok / Math.max(1, r.wn);
  const isl = r.wc.list.filter((c) => c.x0 > b.x0 + 3 && c.y0 > b.y0 + 3 && c.x1 < b.x1 - 3 && c.y1 < b.y1 - 3 && Math.max(c.x1 - c.x0, c.y1 - c.y0) * r.m < .9).length;
  const s = { fill: clamp((fill - .35) / .5, 0, 1), wall: wf < .05 ? wf / .05 : wf > .3 ? clamp(1 - (wf - .3) / .2, 0, 1) : 1, clo: clamp((clo - .5) / .42, 0, 1), straight: q.arcL ? .85 : clamp((straight - .5) / .42, 0, 1), n: Math.min(1, .55 + r.rooms.length * .075), size: clamp(box / (gw * gh) / .12, .3, 1), one: big > .9 ? .75 : 1, isl: 1 / (1 + isl * .05) };
  r.sc = s; return s.n * s.size * s.one * s.isl * Math.pow(s.fill * s.wall * s.clo ** 1.5 * s.straight, 1 / 2);
}

/** 螢幕截圖的黑邊、狀態列：只有一側或對側有整條深色帶時裁掉（四邊都深的是外牆貼邊的平面圖，不動） */
function trim(L, w, h, skip, fw, fh) {
  const all = { x0: -fw / 2, y0: -fh / 2, x1: fw / 2, y1: fh / 2 }; if (skip) return all; const dark = (hor, a) => { const len = hor ? w : h; let s = 0, n = 0; for (let b = 0; b < len; b += 2, n++) if (L[hor ? a * w + b : b * w + a] < 110) s++; return s / n; };
  const run = (hor, end) => { const lines = hor ? h : w; let k = 0; while (k < lines * .25 && dark(hor, end ? lines - 1 - k : k) > .6) k++; return k; }, t = [run(false, 0), run(false, 1), run(true, 0), run(true, 1)], big = t.map((v, i) => v > (i < 2 ? w : h) * .012); if ((big[0] || big[1]) && (big[2] || big[3])) return all;
  const e = (i) => (big[i] ? t[i] + 3 : 0); return { x0: all.x0 + e(0), x1: all.x1 - e(1), y0: all.y0 + e(2), y1: all.y1 - e(3) };
}

/** 施工圖候選的比較分數：完整的房間越多越好，室內大開口、碎空間要扣分 */
const cadQ = (q) => { const r = q.r, m2 = r.m * r.m; let v = q.s; for (const R of r.rooms) { const A = R.cells * m2, f = R.cells / ((R.b.x1 - R.b.x0 + 1) * (R.b.y1 - R.b.y0 + 1)); v += A > 2.4 ? .07 : -.04; if (A > 6 && f < .55) v -= .04; } for (const o of r.ops) if (o.type === 'open' && o.a >= 1 && o.b >= 1) v -= .12; return v; };
/** 影像前處理與牆體假設擇優（不碰 DOM）。raw={data,w,h}（RGBA） */
export function prepare(raw) {
  const { w, h } = raw, L0 = lumOf(raw.data, w * h), ring = []; for (let k = 0; k < 400; k++) { const t = k / 400, x = Math.floor(t * w), y = Math.floor(t * h); ring.push(L0[Math.floor(h * .015) * w + x], L0[Math.floor(h * .985) * w + x], L0[y * w + Math.floor(w * .015)], L0[y * w + Math.floor(w * .985)]); } ring.sort((a, b) => a - b);
  const inv = ring[800] < 105 && quantile(L0, () => true, .5) < 115; let src = raw.data; if (inv) { src = new Uint8ClampedArray(raw.data.length); for (let i = 0; i < src.length; i++) src[i] = i % 4 === 3 ? 255 : 255 - raw.data[i]; }
  // 1) 縮圖求歪斜角
  const s1 = 640 / Math.max(w, h), w1 = Math.max(8, Math.round(w * s1)), h1 = Math.max(8, Math.round(h * s1)), pad = [255, 255, 255], sm = warp(src, w, h, [w / w1, 0, .5 * w / w1 - .5, 0, h / h1, .5 * h / h1 - .5], w1, h1, pad), rot = skewOf(darkness(lumOf(sm, w1 * h1), w1, h1, 6), w1, h1);
  const pass = (crop) => { // crop：轉正後座標（原始像素，中心為原點）
    const a = rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), bw = crop.x1 - crop.x0, bh = crop.y1 - crop.y0, k = Math.max(bw, bh) / LONG, W = Math.max(30, Math.round(bw / k)), H = Math.max(30, Math.round(bh / k)), kx = bw / W, ky = bh / H;
    const A = [c * kx, -s * ky, 0, s * kx, c * ky, 0], ox = crop.x0 + .5 * kx, oy = crop.y0 + .5 * ky; A[2] = c * ox - s * oy + w / 2 - .5; A[5] = s * ox + c * oy + h / 2 - .5; const px = [ring[800], ring[800], ring[800]]; let img = warp(src, w, h, A, W, H, inv ? px.map((v) => 255 - v) : px);
    const L = lumOf(img, W * H), D = darkness(L, W, H), DB = darkness(L, W, H, 24), gw = Math.ceil(W / CS), gh = Math.ceil(H / CS); if (inv) for (let i = 0; i < img.length; i++) if (i % 4 !== 3) img[i] = 255 - img[i];
    // 中心差：轉正後 (u,v) → 原圖比例
    const M = [c * bw / w, -s * bh / w, (c * crop.x0 - s * crop.y0) / w + .5, s * bw / h, c * bh / h, (s * crop.x0 + c * crop.y0) / h + .5];
    return { W, H, gw, gh, D, DB, img, srcM: M, rot, inv };
  };
  const a = Math.abs(rot * Math.PI / 180), fw = w * Math.cos(a) + h * Math.sin(a), fh = w * Math.sin(a) + h * Math.cos(a); const all = trim(L0, w, h, inv || rot, fw, fh); let crop = all, P = pass(crop), C = hypotheses(P);
  // 2) 房子只占圖面一小部分時裁切放大重跑
  const b = C[0]?.r.bounds; if (b && C[0].s > .3) { let { x0, y0, x1, y1 } = b; for (const o of C[0].r.ops) { const q = o.hor ? [o.s, o.a0, o.e, o.a1] : [o.a0, o.s, o.a1, o.e]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[2]); y1 = Math.max(y1, q[3]); } const full = Math.max(P.gw, P.gh), L = Math.max(x1 - x0, y1 - y0); if (L < full * .74) { const mg = L * .13, z = crop, k = Math.max(z.x1 - z.x0, z.y1 - z.y0) / full; const cr = { x0: Math.max(z.x0, (x0 - mg) * k + z.x0), y0: Math.max(z.y0, (y0 - mg) * k + z.y0), x1: Math.min(z.x1, (x1 + mg) * k + z.x0), y1: Math.min(z.y1, (y1 + mg) * k + z.y0) }; const P2 = pass(cr), C2 = hypotheses(P2); if (C2[0] && C2[0].s > C[0].s * .85) { P = P2; C = C2; crop = cr; } } }
  if (!C[0] || C[0].s < .72) { const cb = P.cadBox, full = Math.max(P.gw, P.gh), L = cb ? Math.max(cb.x1 - cb.x0, cb.y1 - cb.y0) : 0; if (cb && L < full * .74 && Math.min(cb.x1 - cb.x0, cb.y1 - cb.y0) > full * .12) { const mg = L * .13, z = crop, k = Math.max(z.x1 - z.x0, z.y1 - z.y0) / full, c2 = { x0: Math.max(z.x0, (cb.x0 - mg) * k + z.x0), y0: Math.max(z.y0, (cb.y0 - mg) * k + z.y0), x1: Math.min(z.x1, (cb.x1 + mg) * k + z.x0), y1: Math.min(z.y1, (cb.y1 + mg) * k + z.y0) }, P2 = pass(c2), C2 = hypotheses(P2); if (C2[0] && C2[0].c.mode === 'cad' && C2[0].s > (C[0]?.s || 0)) { P = P2; C = C2; crop = c2; } } }
  // 3) 施工圖的細隔間對取樣位置敏感：換幾種裁切各讀一次，挑隔間最完整、最少可疑開口的
  if (C[0]?.c.mode === 'cad') { const b = C[0].r.bounds, L = Math.max(b.x1 - b.x0, b.y1 - b.y0), z = crop, k = Math.max(z.x1 - z.x0, z.y1 - z.y0) / Math.max(P.gw, P.gh), h0 = { x0: b.x0 * k + z.x0, y0: b.y0 * k + z.y0, x1: b.x1 * k + z.x0, y1: b.y1 * k + z.y0 }; let bq = cadQ(C[0]);
    for (const f of [.1, .165, .21]) { const mg = L * k * f, P3 = pass({ x0: Math.max(all.x0, h0.x0 - mg), y0: Math.max(all.y0, h0.y0 - mg), x1: Math.min(all.x1, h0.x1 + mg), y1: Math.min(all.y1, h0.y1 + mg) }), C3 = hypotheses(P3, 'cad'); C3.sort((p, q) => cadQ(q) - cadQ(p)); if (C3[0] && C3[0].s > C[0].s * .85 && cadQ(C3[0]) > bq + .01) { bq = cadQ(C3[0]); P = P3; C = C3; } } }
  const top = C[0], bin = new Uint8Array(P.W * P.H), lt = P.lt; for (let i = 0; i < bin.length; i++) bin[i] = P.D[i] > lt ? 1 : 0;
  return { W: P.W, H: P.H, gw: P.gw, gh: P.gh, D: P.D, img: P.img, srcM: P.srcM, rot, inv, line: bin, lt, best: top ? { g: top.g, c: top.c, T: top.T, s: top.s, arcL: top.arcL } : null, alts: C.slice(1, 4).filter((q) => q.s > top.s * .6).map((q) => ({ lab: Int16Array.from(q.r.lab), rooms: q.r.rooms.map((r) => ({ id: r.id, cells: r.cells })), walls: q.r.walls, s: q.s })), tried: C.map((q) => [q.c.mode + (q.c.tex != null ? q.c.tex : ''), q.c.thr, q.c.open, +q.s.toFixed(3), q.r.rooms.length, q.r.sc && Object.values(q.r.sc).map((v) => +v.toFixed(2)).join('/')]) };
}
function hypotheses(P, only) {
  const { W, H, gw, gh, D } = P, ref = quantile(D, (v) => v > 26, .95) || 60, er = new Uint8Array(W * H); { const e = slide(D, W, H, 2, false); er.set(e); } let nt = 0; for (const v of er) if (v > 22) nt++;
  const thick = nt > W * H * .002 ? quantile(er, (v) => v > 22, .92) : 0; P.lt = Math.max(15, Math.min(ref, thick || ref) * .22); const line = new Uint8Array(W * H); for (let i = 0; i < line.length; i++) line[i] = D[i] > P.lt ? 1 : 0;
  const set = [], add = (c) => { c.thr = Math.round(clamp(c.thr, 16, 235)); if (!set.some((q) => q.mode === c.mode && q.open === c.open && q.fill === c.fill && Math.abs(q.thr - c.thr) < 7)) set.push(c); };
  if (thick) { for (const f of [.66, .45, .28]) add({ mode: 'solid', thr: thick * f, open: 2, fill: 0 }); add({ mode: 'solid', thr: thick * .55, open: 1, fill: 0 }); }
  add({ mode: 'hatch', thr: ref * .4, open: 2, fill: 3 }); add({ mode: 'hollow', thr: ref * .42, open: 1, fill: 0 }); add({ mode: 'hollow', thr: ref * .25, open: 1, fill: 0 });
  const cref = Math.min(ref, quantile(P.DB || D, (v) => v > 26, .8) * 1.15 || ref);
  for (const sr of [3, 2]) set.push({ mode: 'cad', thr: Math.round(ref * .4), ref: cref, r: 5, sr, ...CAD, open: 2, fill: 0 });
  const out = []; for (const c of set) { if (only && c.mode !== only) continue; if (c.mode !== 'solid' && out.some((o) => o.s > .94)) break; const q = wallMask(c.mode === 'cad' && P.DB || D, W, H, gw, gh, c); if (!q) continue; if (q.box) P.cadBox = mergeBox(P.cadBox, q.box); const b = boxOf(q.g, gw, gh); if (!b) continue; let m = Math.sqrt(30 * PING / (.8 * (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1))), r = rooms6(q.g, line, W, H, gw, gh, m, { T: q.T, arcL: q.arcL }); if (!r) continue; const m2 = segScale(r, m, 30); if (Math.abs(m2 / m - 1) > .12) { m = m2; const r0 = r; r = rooms6(q.g, line, W, H, gw, gh, m, { T: q.T, arcL: q.arcL }) || r; if (c.mode === 'cad' && r.inside < r0.inside * .97) r = r0; } out.push({ ...q, r, s: scoreOf(r, q, gw, gh) }); }
  const key = (q) => q.s + Math.min(15, q.r.rooms.length) * .004; return out.sort((a, b) => key(b) - key(a)); // 分數接近時選分得出較多房間的假設（漏一段牆會讓兩間併成一間）
}
/** 分房用的比例：有兩扇以上門弧時以門寬約 0.86 m 校正，否則用坪數。只影響缺口上限，不影響最終尺寸。 */
const doorM = (ops) => { const d = ops.filter((o) => o.type === 'door' && o.arc > .72 && !o.user).map((o) => o.e - o.s + 1).sort((a, b) => a - b); return d.length > 1 ? .86 / d[d.length >> 1] : 0; };
function segScale(r, m, ping) { const p = r.inside ? Math.sqrt(ping * PING / r.inside) : m, d = doorM(r.ops); return d && (d / p > 1.18 || d / p < .85) ? d : p; }

// ── 主執行緒介面 ──
const cache = new WeakMap(), slot = (src) => { let s = cache.get(src); if (!s) cache.set(src, (s = { seg: new Map() })); return s; };
function rasterOf(src) { const k = Math.min(1, RAW / Math.max(src.width, src.height)), w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k)), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, h); return { data: x.getImageData(0, 0, w, h).data, w, h }; }
const baseOf = (src) => { const s = slot(src); if (!s.base) { s.base = prepare(rasterOf(src)); } return s; };
const procOf = (s) => { if (!s.proc) { const b = s.base, c = document.createElement('canvas'); c.width = b.W; c.height = b.H; c.getContext('2d').putImageData(new ImageData(b.img, b.W, b.H), 0, 0); s.proc = c; } return s.proc; };
/** 在 Worker 內先算好前處理（之後 buildPlan 只需數十毫秒）。Worker 不可用時退回主執行緒。 */
let wk, seq = 0; const wait = new Map();
export async function warmUp(src, onState) {
  const s = slot(src); if (s.base) return true; if (s.job) return s.job; onState?.('analyzing');
  return (s.job = (async () => { try { if (!wk) { wk = new Worker(new URL('./detectw.js', import.meta.url), { type: 'module' }); wk.onmessage = (e) => { const f = wait.get(e.data.id); wait.delete(e.data.id); f?.(e.data); }; wk.onerror = () => { for (const f of wait.values()) f({ err: 'worker' }); wait.clear(); wk = null; }; } const raw = rasterOf(src), id = ++seq, r = await new Promise((ok) => { wait.set(id, ok); wk.postMessage({ id, raw }, [raw.data.buffer]); }); if (r.err) throw new Error(r.err); s.base ||= r.base; return true; } catch { baseOf(src); return false; } finally { s.job = null; } })());
}

const lineCells = (a, b, r, gw, gh, f) => { const L = hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, x0 = Math.floor(Math.min(a[0], b[0]) - r - 1), x1 = Math.ceil(Math.max(a[0], b[0]) + r + 1), y0 = Math.floor(Math.min(a[1], b[1]) - r - 1), y1 = Math.ceil(Math.max(a[1], b[1]) + r + 1); for (let y = Math.max(0, y0); y <= Math.min(gh - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(gw - 1, x1); x++) { const px = x + .5 - a[0], py = y + .5 - a[1], u = (px * (b[0] - a[0]) + py * (b[1] - a[1])) / L, d = Math.abs(px * (b[1] - a[1]) - py * (b[0] - a[0])) / L; if (u >= -r && u <= L + r && d <= r) f(y * gw + x); } };
/** 套用使用者補牆／擦牆；erase 的位置回傳 no 遮罩，避免又被當成缺口封起來 */
export function applyEdits(g, gw, gh, W, H, m, edits) { const no = new Uint8Array(gw * gh); for (const e of edits || []) { if (e?.r) { const c = (v, k, n) => clamp(Math.round(v * k / CS), 0, n), [a, b, x, y] = [c(e.r[0], W, gw), c(e.r[1], H, gh), c(e.r[2], W, gw), c(e.r[3], H, gh)]; for (let j = b; j < Math.max(y, b + 1) && j < gh; j++) for (let i = a; i < Math.max(x, a + 1) && i < gw; i++) { const k = j * gw + i; if (e.op === 'add') { g[k] = 1; no[k] = 0; } else { g[k] = 0; no[k] = 1; } } continue; } if (!e?.a || !e?.b) continue; const P = (q) => [q[0] * W / CS, q[1] * H / CS], r = Math.max(e.op === 'add' ? 1 : 1.5, (e.t || (e.op === 'add' ? .12 : .3)) / m / 2); lineCells(P(e.a), P(e.b), r, gw, gh, (i) => { if (e.op === 'add') { g[i] = 1; no[i] = 0; } else { g[i] = 0; no[i] = 1; } }); } return no; }
/** 使用者新增的開口 → 牆格上的矩形；落在實牆時依當地牆厚挖開。key 只由座標決定，新增/刪除其他開口不會改變 */
export function forcedOps(g, gw, gh, W, H, m, list) {
  const out = []; for (const o of list || []) { if (!o?.a || !o?.b) continue; const A = [o.a[0] * W / CS, o.a[1] * H / CS], B = [o.b[0] * W / CS, o.b[1] * H / CS], hor = Math.abs(A[0] - B[0]) >= Math.abs(A[1] - B[1]), i = hor ? 0 : 1, s = clamp(Math.round(Math.min(A[i], B[i])), 1, (hor ? gw : gh) - 2), e = clamp(Math.round(Math.max(A[i], B[i])) - 1, s, (hor ? gw : gh) - 2), c = (A[1 - i] + B[1 - i]) / 2, R = Math.round(.4 / m), n = hor ? gh : gw, hit = new Float32Array(2 * R + 1), base = Math.round(c - .5); if (e - s < 1) continue;
    for (let k = -R; k <= R; k++) { const a = base + k; if (a < 0 || a >= n) continue; let q = 0, z = 0; for (let b = Math.max(0, s - 6); b <= Math.min((hor ? gw : gh) - 1, e + 6); b++) { z++; q += g[hor ? a * gw + b : b * gw + a]; } hit[k + R] = q / z; }
    let best = -1; const top = Math.max(...hit); for (let k = 0; k < hit.length; k++) if (hit[k] > Math.max(.12, top * .6) && (best < 0 || Math.abs(k - R) < Math.abs(best - R))) best = k; let a0, a1; if (best >= 0) { let p = best, q = best; while (p > 0 && hit[p - 1] > top * .5) p--; while (q < 2 * R && hit[q + 1] > top * .5) q++; a0 = base + p - R; a1 = base + q - R; } else { const t = Math.max(1, Math.round(.06 / m)); a0 = base - t; a1 = base + t; } a0 = clamp(a0, 1, n - 2); a1 = clamp(a1, a0, n - 2);
    const f = { hor, a0, a1, s, e, type: o.type || 'door', user: true, ev: 1, hinge: o.hinge ? 1 : 0, side: o.side < 0 ? -1 : 1, arc: 0, nl: 0, cov: 0, key: `u${hor ? 'h' : 'v'}${Math.round((o.a[0] + o.b[0]) * 500)}_${Math.round((o.a[1] + o.b[1]) * 500)}` }; f.len = (e - s + 1) * m; each(f, gw, (j) => { g[j] = 0; }); out.push(f); } return out; }

/** 手動模式：只有一圈外框，其餘由使用者對照原圖自己框（opt.blank＝[u0,v0,u1,v1]） */
function blankOf(b, W, H, gw, gh, opt) {
  const g = new Uint8Array(gw * gh), X = (u) => clamp(Math.round(u * W / CS), 3, gw - 4), Y = (v) => clamp(Math.round(v * H / CS), 3, gh - 4), x0 = X(b[0]), y0 = Y(b[1]), x1 = X(b[2]), y1 = Y(b[3]), wide = opt.scaleMode === 'width' && opt.widthM > 0, t = clamp(Math.round(.12 / (wide ? opt.widthM / (x1 - x0 + 1) : Math.sqrt(Math.max(1, opt.ping || 30) * PING / ((x1 - x0 + 1) * (y1 - y0 + 1))))), 2, 8);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x < x0 + t || x > x1 - t || y < y0 + t || y > y1 - t) g[y * gw + x] = 1; return { g, T: t, c: { mode: 'solid', thr: 128, open: 0 } };
}
export function analyze(src, opt, over = {}) {
  if (opt.alg !== 6) return analyze5(src, opt);
  const s = baseOf(src), B = s.base, { W, H, gw, gh } = B; if (!opt.blank && (!B.best || B.best.s < .45)) return { rooms: [] };
  const man = !opt.blank && (opt.autoThr === false || opt.open != null || opt.fill > 0); let q = opt.blank ? blankOf(opt.blank, W, H, gw, gh, opt) : B.best;
  if (man) { const c = { mode: opt.open != null || opt.fill > 0 ? (opt.fill > 0 ? 'hatch' : B.best.c.mode === 'hollow' ? 'hollow' : 'solid') : B.best.c.mode, thr: opt.autoThr === false ? clamp(255 - opt.thr, 8, 245) : B.best.c.thr, open: opt.open ?? B.best.c.open, fill: opt.fill || (B.best.c.mode === 'hatch' ? B.best.c.fill : 0) }, k = 'm' + JSON.stringify(c); if (!s.seg.has(k)) s.seg.set(k, wallMask(B.D, W, H, gw, gh, c)); q = s.seg.get(k); if (!q) return { rooms: [] }; }
  const ping = Math.max(1, opt.ping || 30), wide = opt.scaleMode === 'width' && opt.widthM > 0, mk = 's' + JSON.stringify([opt.blank || (man && q.c), wide ? ['w', opt.widthM] : ping, opt.gap]), final = (r) => (wide ? opt.widthM / (r.bounds.x1 - r.bounds.x0 + 1) : Math.sqrt(ping * PING / r.inside));
  let S = s.seg.get(mk); if (!S) { let top = null; const b = boxOf(q.g, gw, gh); if (!b) return { rooms: [] }; let m = wide ? opt.widthM / (b.x1 - b.x0 + 1) : Math.sqrt(ping * PING / (.85 * (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1))), r; for (let i = 0; i < 3; i++) { r = rooms6(q.g, B.line, W, H, gw, gh, m, { gap: opt.gap, T: q.T, arcL: q.arcL }); if (!r?.rooms.length) break; if (q.arcL && (!top || r.inside > top.r.inside * 1.03)) top = { r, m }; const d = doorM(r.ops), f = final(r), m2 = d && (d / f > 1.18 || d / f < .85) ? d : f; if (Math.abs(m2 / m - 1) < .04) break; m = m2; } if (top) { r = top.r; m = top.m; } s.seg.set(mk, (S = { r, m, fm: r?.rooms.length ? final(r) : m })); if (s.seg.size > 24) s.seg.delete(s.seg.keys().next().value); }
  let r = S.r; if (over.edits?.length || over.addOps?.length) { const g = Uint8Array.from(q.g), no = applyEdits(g, gw, gh, W, H, S.fm, over.edits), forced = forcedOps(g, gw, gh, W, H, S.fm, over.addOps); r = rooms6(g, B.line, W, H, gw, gh, S.m, { gap: opt.gap, T: q.T, arcL: q.arcL, no, forced }); }
  if (!r?.rooms.length || !r.bounds) return { rooms: [] };
  const m = final(r), lab = Int32Array.from(r.lab), walls = Uint8Array.from(r.walls), rooms = r.rooms.map((R) => { const b = R.b, q = maxRect(lab, gw, R.id, b), o = { id: R.id, cells: R.cells, b: { ...b }, area: R.cells * m * m, flag: R.flag, pw: R.pw / Math.max(1, R.per) }; o.rect = { x: q.x * m, y: q.y * m, w: q.w * m, h: q.h * m }; o.L = Math.max(o.rect.w, o.rect.h); o.S = Math.min(o.rect.w, o.rect.h); const bw = (b.x1 - b.x0 + 1) * m, bh = (b.y1 - b.y0 + 1) * m; o.bL = Math.max(bw, bh); o.bS = Math.min(bw, bh); return o; });
  r.cad = !!q.arcL; r.gw = gw; r.walls = walls; guess(r, m); const openings = r.ops.map((o) => { const g = o.hor ? { gx0: o.s, gx1: o.e, gy0: o.a0, gy1: o.a1 } : { gx0: o.a0, gx1: o.a1, gy0: o.s, gy1: o.e }, q = { hor: o.hor, ...g, x0: g.gx0 * m, y0: g.gy0 * m, x1: (g.gx1 + 1) * m, y1: (g.gy1 + 1) * m, a: o.a, b: o.b, len: (o.e - o.s + 1) * m, thick: (o.a1 - o.a0 + 1) * m, inner: o.a >= 1 && o.b >= 1, hinge: o.hinge, side: o.user || o.type === 'door' ? o.side : o.guess === 'door' ? o.into : o.b >= 1 ? 1 : -1, type: o.guess || o.type, conf: o.user ? 1 : +(o.guess ? Math.min(.4, o.ev) : o.ev).toFixed(2), key: o.key || `${o.hor ? 'h' : 'v'}${Math.round((g.gx0 + g.gx1) / 4)}_${Math.round((g.gy0 + g.gy1) / 4)}` }; if (o.user) { q.user = true; q.confirmed = true; } else if (o.type === 'open' || o.guess) q.unsure = true; return q; });
  const A = { W, H, gw, gh, m, lab, walls, rooms, bounds: r.bounds, openings, thr: 255 - q.c.thr, gapUsed: opt.gap ?? 2, doors: [], proc: procOf(s), srcM: B.srcM, rot: B.rot, inv: B.inv, alg: 6, dbg: B.tried };
  classify6(A); if (!opt.blank) confidence(A, B, r, opt, wide); return A;
}

/** 沒有畫門弧或窗線的缺口：依位置給預設類型並標示待確認（unsure）。外牆缺口＝窗（最多一處當大門）；死巷房間的窄缺口＝門 */
function guess(r, m) {
  const ctr = (o) => (o.hor ? [(o.s + o.e) / 2, (o.a0 + o.a1) / 2] : [(o.a0 + o.a1) / 2, (o.s + o.e) / 2]);
  const deg = new Map(), add = (k) => deg.set(k, (deg.get(k) || 0) + 1); for (const o of r.ops) { o.guess = null; if (o.type !== 'window' && o.type !== 'rail') { if (o.a >= 1) add(o.a); if (o.b >= 1) add(o.b); } }
  const ex = r.ops.filter((o) => o.type === 'open' && !o.user && (o.a < 1 || o.b < 1)), has = r.ops.some((o) => o.type === 'door' && (o.a < 1 || o.b < 1)); let ent = r.ops.filter((o) => o.corner && (o.a < 1 || o.b < 1) && !r.ops.some((q) => q.type === 'rail' && Math.hypot(ctr(q)[0] - ctr(o)[0], ctr(q)[1] - ctr(o)[1]) * m < 1.7)).sort((p, q) => (q.arc || 0) - (p.arc || 0))[0] || null; if (ent) ent.type = 'open';
  const bay = new Set(r.rooms.filter((q) => q.flag === 'balcony' || (q.cells * m * m < 5 && r.ops.some((o) => (o.a === q.id || o.b === q.id) && (o.a < 1 || o.b < 1) && (o.e - o.s + 1) * m > 1.4))).map((q) => q.id));
  if (r.cad) for (const o of r.ops) if (o.type === 'window' && !o.user && o.a >= 1 && o.b >= 1 && !bay.has(o.a) && !bay.has(o.b)) { const l = (o.e - o.s + 1) * m; if (l > .55 && l < 1.35) { o.type = 'door'; o.ev = .6; o.side = o.side || 1; } else if (l > 1.35) { o.type = 'open'; o.ev = .35;
    const sz = (id) => r.rooms.find((q) => q.id === id)?.cells || 0, A = r.rooms.find((q) => q.id === (sz(o.a) > sz(o.b) ? o.a : o.b)); if (Math.min(sz(o.a), sz(o.b)) * m * m < 7 && l > 1.8) { // 小空間前整段磚紋：是隔間牆，留一扇待確認的門
      const w = Math.round(.8 / m), c = o.hor ? (A.b.x0 + A.b.x1) / 2 : (A.b.y0 + A.b.y1) / 2, end = Math.abs(o.e - c) < Math.abs(o.s - c), s0 = o.s, e0 = o.e, gp = 2; if (end) { o.e = e0 - gp; o.s = o.e - w; } else { o.s = s0 + gp; o.e = o.s + w; } for (let k = s0; k <= e0; k++) if (k < o.s || k > o.e) for (let t = o.a0; t <= o.a1; t++) r.walls[o.hor ? t * r.gw + k : k * r.gw + t] = 1; } } }
  if (!has && !ent) { const q = ex.map((o) => [o, (o.e - o.s + 1) * m]).filter(([, l]) => l >= .8 && l <= 1.25).sort((a, b) => Math.abs(a[1] - 1) - Math.abs(b[1] - 1) + ((deg.get(Math.max(b[0].a, b[0].b)) || 0) - (deg.get(Math.max(a[0].a, a[0].b)) || 0)) * .1); ent = q[0]?.[0]; }
  for (const o of ex) { o.guess = o === ent ? 'door' : 'window'; o.into = o.a >= 1 ? -1 : 1; }
  for (const o of r.ops) if (o.type === 'open' && !o.user && o.a >= 1 && o.b >= 1) { const l = (o.e - o.s + 1) * m, da = deg.get(o.a), db = deg.get(o.b); if (l >= .58 && l <= 1 && (da === 1 || db === 1)) { o.guess = 'door'; o.into = da === 1 ? -1 : 1; } }
}
/** 房型推估：面積、形狀、門窗連通關係 */
function classify6(A) {
  const R = A.rooms, by = new Map(R.map((r) => [r.id, r])); for (const r of R) { r.nb = []; r.type = null; r.win = 0; r.ent = false; }
  for (const o of A.openings) { if (o.type === 'rail') continue; const a = by.get(o.a), b = by.get(o.b); if (a && b) { a.nb.push([b, o]); b.nb.push([a, o]); } else { const r = a || b; if (!r) continue; if (o.type === 'window') { r.win++; r.winL = Math.max(r.winL || 0, o.len); } else if (o.type === 'door') r.ent = true; } }
  const deg = (r) => new Set(r.nb.filter(([, o]) => o.type !== 'window').map(([q]) => q.id)).size, rest = () => R.filter((r) => !r.type), ar = (r) => r.bL / Math.max(.1, r.bS);
  for (const r of R) if (r.flag === 'balcony' || (r.nb.length && r.area < 16 && r.bS < 2.4 && !r.win && !r.ent && r.nb.some(([, o]) => o.type === 'window') && r.nb.every(([, o]) => o.type === 'window'))) r.type = 'balcony';
  for (const r of rest()) if (r.nb.length && r.winL > 1.4 && r.area < 5 && r.bS < 1.3 && r.nb.every(([, o]) => o.type === 'window')) r.type = 'balcony';
  for (const r of rest()) if (r.area < .8) r.type = 'none'; else if ((r.bS < 1.75 && ar(r) > 1.7 && deg(r) >= 3) || (r.bS < 1.5 && ar(r) > 2.2 && !r.win && deg(r) >= 2)) r.type = 'corridor';
  const big = rest().filter((r) => r.area > 7), wide = (r) => r.nb.some(([, o]) => o.type === 'open' && o.len > 1.25), bal = (r) => r.nb.some(([q]) => q.type === 'balcony'), lv = big.map((r) => [r, r.area * (deg(r) <= 1 && big.length > 1 && !r.ent && !wide(r) ? .55 : 1) + Math.min(5, deg(r)) * 2 + (bal(r) ? 9 : 0) + (r.ent ? 3 : 0) + (wide(r) ? 8 : 0) - r.nb.filter(([q]) => q.area < 8 && q.type !== 'balcony' && q.nb.length === 1 && q.nb[0][1].len < 1.2).length * 1.5]).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!lv && R.length <= 3 && rest().length) { const r = rest().sort((a, b) => b.area - a.area)[0]; r.type = 'studio'; }
  if (lv) lv.type = 'living'; const openTo = (r, q) => r.nb.some(([z, o]) => z === q && o.type === 'open' && o.len > 1.15), touch = (r, q) => r.nb.some(([z]) => z === q);
  let din = lv && rest().filter((r) => openTo(r, lv) && r.area > 4.5 && r.area < 22 && (deg(r) >= 2 || r.area > 7)).sort((a, b) => b.area - a.area)[0]; if (din) din.type = 'dining'; else if (lv && lv.area >= 17) lv.type = 'livdin';
  for (const r of rest()) if (r.ent && r.area < 7.5 && deg(r) >= 1) r.type = 'entry'; else if (r.bS < 1.8 && deg(r) >= 3) r.type = 'corridor'; else if (r.area < 5.5 && !r.win && deg(r) >= 2 && r.nb.some(([, o]) => o.type === 'open')) r.type = R.some((q) => q.type === 'entry') ? 'corridor' : 'entry';
  for (const r of rest()) if (r.area >= 9 && r.bS > 2.3 && !openTo(r, lv) && (r.win || r.area > 11) && (r.nb.some(([q]) => q.type === 'corridor') || r.area > 13)) r.type = 'bedroom'; // 臥室先定，主臥附屬的小間才分得出來
  for (const r of rest().sort((a, b) => b.win - a.win || b.area - a.area)) if (r.nb.length && r.area < 9.5 && r.nb.every(([q]) => q.type === 'bedroom')) r.type = R.some((q) => q !== r && q.type === 'bath' && q.nb.every(([z]) => r.nb.some(([y]) => y === z))) ? 'storage' : 'bath';
  const kq = (r) => { let s = r.area > 3.4 && r.area < 15 ? 1 - Math.abs(r.area - 5.5) / 12 : -1; if (openTo(r, lv) || (din && touch(r, din))) s += 1; if (lv && touch(r, lv)) s += .5; if (r.nb.some(([q]) => q.type === 'balcony')) s += .6; if (r.nb.some(([, o]) => o.type === 'open')) s += .4; if (r.nb.length && r.nb.every(([q]) => q.type === 'corridor')) s -= .5; if (r.area > 8.5 && r.win && r.nb.every(([, o]) => o.type === 'door')) s -= .7; return s; }, k = rest().map((r) => [r, kq(r)]).sort((a, b) => b[1] - a[1])[0]; if (k && k[1] > .7) k[0].type = 'kitchen';
  const be = rest().filter((r) => r.area >= 5.2 && r.bS >= 1.9).sort((a, b) => b.area + (deg(b) > 1 ? 4 : 0) - a.area - (deg(a) > 1 ? 4 : 0)), minB = rest().length - be.length > 0 ? 5.2 : 7.4; const bedN = () => R.filter((r) => r.type === 'bedroom').length; be.filter((r) => (r.area >= minB || r.win) && !(r.area < 8.6 && r.bS < 2.5 && deg(r) <= 1 && bedN() + be.filter((q) => q.area >= 8.6).length >= 2)).forEach((r) => { r.type = 'bedroom'; }); { const own = (r) => r.nb.some(([q]) => ['bath', 'storage'].includes(q.type) && q.nb.length === 1) ? 5 : 0, b = R.filter((r) => r.type === 'bedroom').sort((a, b) => b.area + own(b) - a.area - own(a))[0]; if (b) b.type = 'master'; }
  const sm = rest().sort((a, b) => b.win - a.win || b.area - a.area); let bath = R.some((r) => r.type === 'bath'); for (const r of sm) { const inBed = r.nb.some(([q]) => q.type === 'master' || q.type === 'bedroom'); if (r.area < 1.3) r.type = 'storage'; else if (!r.nb.length) r.type = r.area < 6 ? 'storage' : 'bedroom'; else if (r.area <= 9 && (!bath || r.win || (inBed && !sm.some((q) => q !== r && q.type === 'bath' && q.nb.some(([z]) => r.nb.some(([y]) => y === z)))) || r.area < 7.5)) { r.type = 'bath'; bath = true; } else r.type = 'storage'; }
  if (!bath) { const r = R.filter((q) => ['bedroom', 'kitchen'].includes(q.type) && q.area < 7).sort((a, b) => a.area - b.area)[0]; if (r) r.type = 'bath'; }
  for (const r of R) { delete r.nb; delete r.win; delete r.winL; delete r.ent; delete r.flag; }
}
/** 信心：牆線封閉度、開口證據、對參數變動的穩定度、面積合理性、門寬與比例是否吻合 */
function confidence(A, B, r, opt, wide) {
  const { rooms, openings, lab } = A, alt = B.alts, n = lab.length;
  for (const R of rooms) { let st = 1; if (alt.length) { let s = 0, z = 0; for (const q of alt) { const c = new Map(); for (let i = 0; i < n; i++) if (lab[i] === R.id && q.lab[i] >= 1) c.set(q.lab[i], (c.get(q.lab[i]) || 0) + 1); let b = 0; for (const [id, v] of c) { const w = q.rooms.find((t) => t.id === id); b = Math.max(b, v / (R.cells + (w?.cells || 0) - v)); } s += clamp((b - .4) / .5, 0, 1) * q.s; z += q.s; } st = s / z; } const f = R.area < 1.2 ? .5 : R.area > 90 ? .5 : R.area < 2 ? .8 : 1, sh = clamp(R.cells / Math.max(1, (R.b.x1 - R.b.x0 + 1) * (R.b.y1 - R.b.y0 + 1)) / .7, .5, 1); R.conf = +clamp(clamp((R.pw - .45) / .5, 0, 1) * (.55 + .45 * st) * f * sh, .02, .99).toFixed(2); delete R.pw; }
  const net = rooms.reduce((s, q) => s + q.cells, 0), rc = rooms.reduce((s, q) => s + q.conf * q.cells, 0) / net, oc = openings.length ? openings.reduce((s, o) => s + o.conf, 0) / openings.length : .2; let iou = 1; if (alt.length) { iou = 0; for (const q of alt) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const u = A.walls[i], v = q.walls[i]; if (u && v) a++; if (u || v) b++; } iou += a / Math.max(1, b); } iou /= alt.length; }
  const walls = clamp((B.best.s - .15) / .7, 0, 1) * (.7 + .3 * iou), d = doorM(r.ops), sc = d ? .95 * Math.exp(-(Math.log(A.m / d) ** 2) / .06) : wide ? .7 : .5; A.scaleHint = d ? { m: d, ping: +(r.inside * d * d / PING).toFixed(1) } : null;
  const two = (v) => +clamp(v, 0, 1).toFixed(2); const tiny = rooms.filter((q) => q.area < 2.2 && q.type !== 'corridor').length / rooms.length, box = (r.bounds.x1 - r.bounds.x0 + 1) * (r.bounds.y1 - r.bounds.y0 + 1), fill = clamp((r.inside / box - .3) / .4, 0, 1); // 碎房間太多、外框沒填滿都是漏抓或誤切的徵兆
  A.conf = { overall: two((.4 * walls + .4 * rc + .2 * oc) * (.5 + .5 * Math.min(walls, rc)) * (1 - Math.max(0, tiny - .2) * .8) * (.6 + .4 * fill)), walls: two(walls), rooms: two(rc), openings: two(oc), scale: two(sc) };
}

// ── 座標 ──（plan 公尺座標 ↔ 處理後圖片 0～1；srcM 再把 0～1 轉回使用者原圖 0～1）
export const toUV = (p, x, y) => (p.W ? [x / p.m * CS / p.W, y / p.m * CS / p.H] : [x / p.m / p.gw, y / p.m / p.gh]);
export const fromUV = (p, u, v) => (p.W ? [u * p.W / CS * p.m, v * p.H / CS * p.m] : [u * p.gw * p.m, v * p.gh * p.m]);
export const toSrc = (p, u, v) => { const S = p.srcM; return S ? [S[0] * u + S[1] * v + S[2], S[3] * u + S[4] * v + S[5]] : [u, v]; };
export const fromSrc = (p, a, b) => { const S = p.srcM; if (!S) return [a, b]; const d = S[0] * S[4] - S[1] * S[3], x = a - S[2], y = b - S[5]; return [(x * S[4] - y * S[1]) / d, (y * S[0] - x * S[3]) / d]; };
