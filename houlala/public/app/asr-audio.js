/* 送雲端辨識前的聲音處理：壓縮（16 kHz 單聲道 IMA ADPCM，1 秒約 8 KB）、在安靜處切段 */
'use strict';
(() => {
const STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const IDX = [-1, -1, -1, -1, 2, 4, 6, 8];
const SR = 16000, BLOCK = 512, SPB = (BLOCK - 4) * 2 + 1; // 每塊 512 位元組＝1017 個取樣
const clip16 = (x) => (x > 32767 ? 32767 : x < -32768 ? -32768 : x);
const s16 = (f) => clip16(Math.round((f || 0) * 32767));

/* Float32（16 kHz 單聲道）→ IMA ADPCM WAV */
function adpcmWav(a) {
  const blocks = Math.ceil(a.length / SPB), data = blocks * BLOCK, out = new Uint8Array(60 + data), dv = new DataView(out.buffer);
  const tag = (o, s) => { for (let i = 0; i < 4; i++) out[o + i] = s.charCodeAt(i); };
  tag(0, 'RIFF'); dv.setUint32(4, 52 + data, true); tag(8, 'WAVE');
  tag(12, 'fmt '); dv.setUint32(16, 20, true); dv.setUint16(20, 0x11, true); dv.setUint16(22, 1, true); dv.setUint32(24, SR, true);
  dv.setUint32(28, Math.round(SR * BLOCK / SPB), true); dv.setUint16(32, BLOCK, true); dv.setUint16(34, 4, true); dv.setUint16(36, 2, true); dv.setUint16(38, SPB, true);
  tag(40, 'fact'); dv.setUint32(44, 4, true); dv.setUint32(48, a.length, true); tag(52, 'data'); dv.setUint32(56, data, true);
  let p = 60, idx = 0;
  for (let b = 0; b < blocks; b++) {
    const base = b * SPB; let pred = s16(a[base]);
    dv.setInt16(p, pred, true); out[p + 2] = idx; out[p + 3] = 0; p += 4;
    for (let i = 1; i < SPB; i += 2) {
      let byte = 0;
      for (let h = 0; h < 2; h++) {
        const st = STEP[idx]; let diff = s16(a[base + i + h]) - pred, code = 0, d = st >> 3;
        if (diff < 0) { code = 8; diff = -diff; }
        if (diff >= st) { code |= 4; diff -= st; d += st; }
        if (diff >= st >> 1) { code |= 2; diff -= st >> 1; d += st >> 1; }
        if (diff >= st >> 2) { code |= 1; d += st >> 2; }
        pred = clip16(code & 8 ? pred - d : pred + d);
        idx += IDX[code & 7]; if (idx < 0) idx = 0; else if (idx > 88) idx = 88;
        byte |= code << (h * 4);
      }
      out[p++] = byte;
    }
  }
  return out;
}

/* 每 20 毫秒的音量（均方根） */
function energy(a, hop = 320) {
  const n = Math.floor(a.length / hop), e = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * hop, k = j + hop; j < k; j++) s += a[j] * a[j]; e[i] = Math.sqrt(s / hop); }
  return e;
}
/* 安靜門檻：依整支影片的底噪與說話音量自動調整 */
function quietLevel(e) {
  if (!e.length) return 0;
  const s = Float32Array.from(e).sort(), at = (q) => s[Math.min(s.length - 1, Math.floor(s.length * q))], floor = at(.05), loud = at(.92);
  return { floor, loud, thr: Math.min(Math.max(floor * 2.2, loud * .06, 6e-4), Math.max(loud * .35, 6e-4)) };
}
/* 在安靜處切成 min～max 秒的段落；切點取最長的停頓中間，不會落在字中間。整段都沒有聲音的部分略過 */
function cutSpans(a, { from = 0, to = a.length / SR, min = 22, max = 29 } = {}) {
  const hop = 320, HS = hop / SR, e = energy(a, hop), q = quietLevel(e), out = [];
  const N = Math.min(e.length, Math.floor(to / HS)); let i = Math.floor(from / HS);
  while (i < N) {
    const left = (N - i) * HS;
    if (left <= max) { out.push([i * HS, to]); break; }
    // 剩下的不足兩段時平均分，避免最後留一小段
    const lo = i + Math.floor((left < max + min ? Math.max(8, left / 2 - 4) : min) / HS), hi = Math.min(N, i + Math.floor((left < max + min ? Math.min(max, left / 2 + 4) : max) / HS));
    let best = -1, score = -1, run = 0;
    for (let k = lo - 50; k <= hi; k++) {
      if (k < 0) continue;
      if (e[k] < q.thr) { run++; const mid = k - (run >> 1); if (mid >= lo && run > score) { score = run; best = mid; } } else run = 0;
    }
    if (best < 0 || score < 4) { // 找不到停頓：取最小聲的 0.1 秒
      let m = 1e9; for (let k = lo; k < hi - 5; k++) { let s = 0; for (let j = 0; j < 5; j++) s += e[k + j]; if (s < m) { m = s; best = k + 2; } }
    }
    out.push([i * HS, best * HS]); i = best;
  }
  // 沒有人聲的段落不送（省額度），並把頭尾的長靜音切掉
  return out.map(([s, t]) => {
    let x = Math.floor(s / HS), y = Math.min(e.length, Math.ceil(t / HS)); while (x < y && e[x] < q.thr) x++; while (y > x && e[y - 1] < q.thr) y--;
    return x >= y ? null : [Math.max(s, x * HS - .3), Math.min(t, y * HS + .3)];
  }).filter((x) => x && x[1] - x[0] >= .4 && q.loud > 5e-4);
}
const HLA = { SR, adpcmWav, energy, quietLevel, cutSpans };
if (typeof window !== 'undefined') window.HLA = HLA;
if (typeof globalThis !== 'undefined') globalThis.HLA = HLA;
})();
