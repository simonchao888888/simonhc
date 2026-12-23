// 雲端辨識：聲音格式、長度計算、切段（不需要網路）
import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/app/asr-audio.js';
import { readWav, isQuotaError, limits, NEU_PER_SEC, nextReset } from '../src/asr.js';
const { adpcmWav, cutSpans, SR } = globalThis.HLA;
const tone = (sec, f = 220, g = .3) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => g * Math.sin(2 * Math.PI * f * i / SR));

function decode(wav) { // 參考解碼器（與編碼器分開寫）
  const dv = new DataView(wav.buffer), out = [], B = dv.getUint16(32, true), n = dv.getUint32(56, true);
  const ST = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767], IX = [-1, -1, -1, -1, 2, 4, 6, 8];
  for (let p = 60; p < 60 + n; p += B) {
    let v = dv.getInt16(p, true), x = wav[p + 2]; out.push(v);
    for (let q = p + 4; q < p + B; q++) for (const c of [wav[q] & 15, wav[q] >> 4]) {
      const s = ST[x]; let d = s >> 3; if (c & 4) d += s; if (c & 2) d += s >> 1; if (c & 1) d += s >> 2;
      v = Math.max(-32768, Math.min(32767, c & 8 ? v - d : v + d)); x = Math.max(0, Math.min(88, x + IX[c & 7])); out.push(v);
    }
  }
  return out;
}
test('ADPCM 壓縮後可還原，失真很小', () => {
  const a = tone(1.5), d = decode(adpcmWav(a)); let e = 0, s = 0;
  for (let i = 200; i < a.length; i++) { const x = a[i] * 32767; e += (x - d[i]) ** 2; s += x * x; }
  const snr = 10 * Math.log10(s / e); assert.ok(snr > 25, `SNR ${snr.toFixed(1)} dB`);
});
test('伺服器由資料長度算出秒數，超過 31 秒拒絕', () => {
  const r = readWav(adpcmWav(tone(28))); assert.ok(Math.abs(r.sec - 28) < .1);
  assert.match(readWav(adpcmWav(tone(32))).error, /31/);
  assert.ok(readWav(new Uint8Array(100)).error); assert.ok(readWav(new Uint8Array(10)).error);
  const st = adpcmWav(tone(1)); new DataView(st.buffer).setUint16(22, 2, true); assert.match(readWav(st).error, /單聲道/);
  const lie = adpcmWav(tone(28)); new DataView(lie.buffer).setUint32(48, 100, true); assert.ok(readWav(lie).sec > 27, '改標頭的長度不會少算');
});
test('切段：每段 22～29 秒，切點落在停頓中間', () => {
  const a = new Float32Array(182 * SR), gaps = []; // 每 6 秒講 5.4 秒、停 0.6 秒
  for (let k = 0; k * 6 < 182; k++) { const s = Math.round(k * 6 * SR), n = Math.min(a.length - s, Math.round(5.4 * SR)); for (let i = 0; i < n; i++) a[s + i] = .2 * Math.sin(i / 9) * (.6 + .4 * Math.sin(i / 2500)); gaps.push([k * 6 + 5.4, k * 6 + 6]); }
  const sp = cutSpans(a); assert.ok(sp.length >= 7 && sp.length <= 9, `共 ${sp.length} 段`);
  for (const [s, e] of sp) assert.ok(e - s <= 29.7, `${s}-${e}`);
  for (const [, e] of sp.slice(0, -1)) assert.ok(gaps.some(([g, h]) => e >= g - .02 && e <= h + .32), `切點 ${e} 不在停頓裡`);
});
test('整支沒有聲音：不送任何一段；短影片一段', () => {
  assert.equal(cutSpans(new Float32Array(60 * SR)).length, 0);
  assert.equal(cutSpans(tone(10)).length, 1);
});
test('額度錯誤判斷與重置時間', () => {
  assert.ok(isQuotaError(new Error('AiError: 4006: you have used up your daily free allocation of 10,000 neurons')));
  assert.ok(!isQuotaError(new Error('AiError: 3040: Capacity temporarily exceeded')));
  assert.equal(new Date(nextReset(Date.UTC(2026, 11, 23, 15))).toISOString(), '2026-12-24T00:00:00.000Z');
  const L = limits({}); assert.ok(L.site < 10000 && L.job === 1200); assert.ok(180 * NEU_PER_SEC < 141);
});
