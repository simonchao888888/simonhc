/* 節拍偵測（給自己匯入的音樂卡點用；純計算、不連網路，可單獨測試）
   detect(單聲道取樣, 取樣率) → { bpm, beats:[每一拍的秒數], conf:0～1 }；節奏不明顯時回傳 null
   做法：頻譜變化量（聲音突然出現的地方）→ 自相關找速度 → 動態規劃找出每一拍的位置（速度略有快慢也跟得上） */
'use strict';
(() => {
function fftMag(N) { // 固定長度的 FFT，回傳函式：輸入 N 個取樣，輸出 N/2 個頻帶的大小
  const cos = new Float32Array(N / 2), sin = new Float32Array(N / 2), rev = new Uint16Array(N), bits = Math.log2(N), re = new Float32Array(N), im = new Float32Array(N), out = new Float32Array(N / 2);
  for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / N); sin[i] = Math.sin(2 * Math.PI * i / N); }
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  return (x, o, win) => {
    for (let i = 0; i < N; i++) { re[rev[i]] = (x[o + i] || 0) * win[i]; } im.fill(0);
    for (let len = 2; len <= N; len <<= 1) { const h = len >> 1, st = N / len; for (let i = 0; i < N; i += len) for (let j = 0, k = 0; j < h; j++, k += st) { const a = i + j, b = a + h, tr = re[b] * cos[k] + im[b] * sin[k], ti = im[b] * cos[k] - re[b] * sin[k]; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
    for (let i = 0; i < N / 2; i++) out[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]); return out;
  };
}
const FPS = 100, N = 512, LATE = -.0035; // LATE：變化量高峰和實際拍點的固定差距（用已知拍點的配樂校正過）
function onset(x, sr) {
  const q = Math.max(1, Math.round(sr / 12000)), r = sr / q, n = Math.floor(x.length / q), y = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < q; k++) s += x[i * q + k]; y[i] = s / q; }
  let pk = 0; for (let i = 0; i < n; i += 3) { const v = Math.abs(y[i]); if (v > pk) pk = v; } if (pk < 1e-4) return null;
  const T = Math.floor(n / r * FPS), mag = fftMag(N), win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), B = 40, edge = []; for (let b = 0; b <= B; b++) edge.push(Math.min(N / 2, Math.max(b + 1, Math.round(2 * Math.pow(N / 4, b / B)))));
  let p1 = new Float32Array(B), p2 = new Float32Array(B); const o = new Float32Array(T), low = new Float32Array(T), g = 60 / pk;
  for (let t = 0; t < T; t++) {
    const m = mag(y, Math.round(t / FPS * r) - N / 2, win), c = new Float32Array(B); let s = 0;
    for (let b = 0; b < B; b++) { let e = 0; for (let k = edge[b]; k < Math.max(edge[b] + 1, edge[b + 1]); k++) e += m[k] || 0; c[b] = Math.log1p(e * g / 20); const d = c[b] - p2[b]; if (d > 0) { s += d * (b < 8 ? 1.6 : 1); if (edge[b] * r / N < 160) low[t] += d; } }
    o[t] = s; p2 = p1; p1 = c;
  }
  // 扣掉附近的平均，留下突出的地方
  const peaks = (o) => {
    const W = 40, out = new Float32Array(T); let sum = 0, cnt = 0; for (let t = -W; t < T; t++) { if (t + W < T) { sum += o[t + W]; cnt++; } if (t - W - 1 >= 0) { sum -= o[t - W - 1]; cnt--; } if (t >= 0) out[t] = Math.max(0, o[t] - sum / cnt); }
    let v = 0; for (const z of out) v += z * z; v = Math.sqrt(v / T) || 1; for (let t = 0; t < T; t++) out[t] /= v; return out;
  };
  return { all: peaks(o), low: peaks(low) };
}
function detect(x, sr, { max = 420, LW = 1, LP = 1, C2 = .6, C4 = .9, HALF = 2, RG = .03, KEEP = .65 } = {}) {
  const on = onset(x.length > sr * max ? x.subarray(0, sr * max) : x, sr); if (!on || on.all.length < FPS * 4) return null; const { all: o, low } = on, T = o.length;
  // 速度：自相關＋兩倍、四倍間隔，偏好每分鐘 80～150 拍
  const L0 = Math.floor(FPS * 60 / 200), L1 = Math.ceil(FPS * 60 / 50), ac = new Float32Array(L1 * 4 + 2), M = Math.min(T, FPS * 120); for (let l = 1; l < ac.length; l++) { let s = 0; for (let t = l; t < M; t++) s += o[t] * o[t - l] + LW * low[t] * low[t - l]; ac[l] = s / Math.max(1, M - l); }
  const at = (l) => { const i = Math.floor(l), f = l - i; return (ac[i] || 0) * (1 - f) + (ac[i + 1] || 0) * f; }; let best = 0, per = 0, mean = 0, cn = 0; for (let l = L0; l < ac.length; l++) { mean += ac[l]; cn++; } mean /= cn;
  for (let l = L0; l <= L1; l += .1) { const bpm = 6000 / l, pr = Math.exp(-.5 * Math.pow(Math.log2(bpm / 112) / .75, 2)), s = (at(l) + C2 * at(l * 2) + C4 * at(l * 4)) * pr; if (s > best) { best = s; per = l; } }
  let a0 = 0; for (let t = 0; t < M; t++) a0 += o[t] * o[t] + LW * low[t] * low[t]; a0 /= M; const conf = Math.max(at(per), at(per * 2), at(per * 4)) > mean ? (Math.max(at(per), at(per * 2), at(per * 4)) - mean) / (a0 - mean) : 0; // 每隔一拍重複的程度：1＝完全一樣，雜音接近 0
  // 每一拍的位置
  const C = new Float32Array(T), from = new Int32Array(T).fill(-1), A = 260; let mx = 0; const lo = Math.round(per * .6), hi = Math.round(per * 1.6), pen = new Float32Array(hi + 1); for (let d = lo; d <= hi; d++) pen[d] = -A * Math.pow(Math.log(d / per), 2);
  const sm = new Float32Array(T); const mixd = (t) => (o[t] || 0) + LP * (low[t] || 0); for (let t = 0; t < T; t++) sm[t] = (mixd(t) * 2 + mixd(t - 1) + mixd(t + 1)) / 4;
  for (let t = 0; t < T; t++) { let b = 0, k = -1; for (let d = lo; d <= hi && d <= t; d++) { const v = C[t - d] + pen[d]; if (v > b) { b = v; k = t - d; } } C[t] = sm[t] + b; from[t] = k; }
  let e = T - 1; for (let t = Math.max(0, T - Math.round(per * 1.2)); t < T; t++) if (C[t] > mx) { mx = C[t]; e = t; } const bt = []; for (let t = e; t >= 0; t = from[t]) { bt.push(t); if (from[t] < 0) break; } bt.reverse(); if (bt.length < 6) return null;
  // 大部分的歌速度固定：找一組等距的拍點，整首都對得上就用它（單拍不會被切分音、旋律帶走）
  let fixed = 0; if (bt.length >= 12) {
    const p0 = (bt[bt.length - 1] - bt[0]) / (bt.length - 1), hit = (p, h) => { let s = 0, n = 0; for (let t = h; t < T - 1; t += p) { const i = t | 0, f = t - i; s += sm[i] * (1 - f) + sm[i + 1] * f; n++; } return s / n; }; let top = 0, P = p0, H = 0;
    const scan = (a, b, dp, h0, h1, dh) => { for (let p = a; p <= b; p += dp) for (let h = h0; h < Math.min(h1, p); h += dh) { const v = hit(p, h); if (v > top) { top = v; P = p; H = h; } } };
    for (const c of new Set([p0, per])) scan(c * (1 - RG), c * (1 + RG), Math.max(.004, c / T), 0, c, 1); top = 0; scan(P - 1.2 * P / T, P + 1.2 * P / T, .1 * P / T, Math.max(0, H - 1.5), H + 1.6, .25);
    let dp = 0; for (const t of bt) dp += sm[t]; dp /= bt.length;
    if (top > dp * KEEP) { fixed = 1; per = P; const lowAt = (h) => { let s = 0, n = 0; for (let t = h; t < T - 1; t += P) { const i = Math.round(t); s += Math.max(low[i] || 0, low[i - 1] || 0, low[i + 1] || 0); n++; } return s / n; }, h2 = H >= P / 2 ? H - P / 2 : H + P / 2; if (lowAt(h2) > lowAt(H) * 1.15 && hit(P, h2) > top * .5) H = h2; bt.length = 0; for (let t = H; t < T - 1; t += P) bt.push(t); }
  }
  // 抓到反拍（拍子中間）時移半拍：大鼓、貝斯落在正拍上的比例比較高
  if (!fixed) { const at3 = (a, t) => Math.max(a[t] || 0, a[t - 1] || 0, a[t + 1] || 0, a[t + 2] || 0, a[t - 2] || 0); let a = 0, b = 0; for (let i = 0; i + 1 < bt.length; i++) { a += at3(low, bt[i]); b += at3(low, Math.round((bt[i] + bt[i + 1]) / 2)); } if (b > a * 1.15) { for (let i = 0; i + 1 < bt.length; i++) bt[i] = Math.round((bt[i] + bt[i + 1]) / 2); bt.pop(); } }
  // 只有每隔一拍比較重（慢歌的八分音符被當成一拍）→ 改用一半的速度
  if (per * 2 <= FPS) { let a = 0, b = 0; bt.forEach((t, i) => { t = Math.round(t); const v = Math.max(sm[t] || 0, sm[t - 1] || 0, sm[t + 1] || 0); if (i % 2) b += v; else a += v; }); if (Math.max(a, b) > Math.min(a, b) * HALF && bt.length >= 14) { const k = b > a ? 1 : 0, y = bt.filter((_, i) => i % 2 === k); bt.length = 0; bt.push(...y); } }
  // 用附近 9 拍的直線修正單拍的抖動
  const sec = fixed ? bt.map((t) => t / FPS + LATE) : bt.map((t, i) => { const a = sm[t - 1] || 0, b = sm[t], c = sm[t + 1] || 0, d = a - 2 * b + c; return (t + (d < 0 ? Math.max(-.5, Math.min(.5, .5 * (a - c) / d)) : 0)) / FPS + LATE; });
  const beats = sec.map((_, i) => { const a = Math.max(0, Math.min(i - 4, sec.length - 9)), b = Math.min(sec.length, a + 9), m = b - a; let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let k = a; k < b; k++) { sx += k; sy += sec[k]; sxy += k * sec[k]; sxx += k * k; } const w = (m * sxy - sx * sy) / (m * sxx - sx * sx); return +((sy - w * sx) / m + w * i).toFixed(3); });
  const bpm = 60 * (beats.length - 1) / (beats[beats.length - 1] - beats[0]); if (!(bpm > 40 && bpm < 240) || conf < .06) return null;
  return { bpm: +bpm.toFixed(1), beats, conf: +conf.toFixed(2) };
}
/* 時間 t（音樂檔裡的秒數）是第幾拍（小數）：在兩拍之間內插，頭尾用平均速度往外推 */
function beatAt(b, t) {
  const B = b.beats, n = B.length, d = 60 / b.bpm; if (t <= B[0]) return (t - B[0]) / d; if (t >= B[n - 1]) return n - 1 + (t - B[n - 1]) / d;
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (B[m] <= t) lo = m; else hi = m; } return lo + (t - B[lo]) / (B[hi] - B[lo]);
}
// AudioBuffer → 約 12 kHz 單聲道
function mono(buf) {
  const q = Math.max(1, Math.round(buf.sampleRate / 12000)), n = Math.floor(buf.length / q), x = new Float32Array(n), C = Math.min(2, buf.numberOfChannels), k = 1 / q / C;
  for (let c = 0; c < C; c++) { const d = buf.getChannelData(c); for (let i = 0, p = 0; i < n; i++) { let s = 0; for (let j = 0; j < q; j++) s += d[p++]; x[i] += s * k; } } return { x, sr: buf.sampleRate / q };
}
const HLB = { detect, beatAt, onset, mono };
if (typeof window !== 'undefined') window.HLB = HLB;
else if (typeof importScripts === 'function') onmessage = (e) => postMessage(detect(e.data.x, e.data.sr)); // 當背景執行緒用
if (typeof globalThis !== 'undefined') globalThis.HLB = HLB;
})();
