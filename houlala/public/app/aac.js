/* 從 MP4／MOV 只抽出 AAC 聲音軌（分塊讀檔，不把整支影片讀進記憶體），轉成 ADTS 小檔給瀏覽器解碼 */
'use strict';
(() => {
const FREQ = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
function aacCfg(track) {
  const m = /^mp4a\.40\.(\d+)/.exec(track.codec || ''); if (!m) return null;
  let obj = +m[1], rate = track.audio?.sample_rate || track.timescale, ch = track.audio?.channel_count || 2;
  if (obj === 5 || obj === 29) { obj = 2; rate = rate / 2; } // HE-AAC：以 LC 核心取樣率包裝，解碼器會自動還原
  const fi = FREQ.indexOf(rate); if (fi < 0 || obj < 1 || obj > 4) return null;
  return { prof: obj - 1, fi, rate, ch: Math.min(7, Math.max(1, ch)) };
}
function adts(len, c) {
  const L = len + 7, h = new Uint8Array(7);
  h[0] = 0xFF; h[1] = 0xF1; h[2] = (c.prof << 6) | (c.fi << 2) | (c.ch >> 2); h[3] = ((c.ch & 3) << 6) | (L >> 11);
  h[4] = (L >> 3) & 0xFF; h[5] = ((L & 7) << 5) | 0x1F; h[6] = 0xFC; return h;
}
/* 分成每塊約 chunkSec 秒。t0：這塊聲音的起點；pre：解碼後開頭要丟掉的秒數（前六格是暖身用，避免塊與塊之間有缺口；Safari 會自己丟掉前面兩格多，留多一點才夠） */
const pack = (frames, cfg, chunkSec) => {
  const out = [], FD = 1024 / cfg.rate; let i = 0;
  while (i < frames.length) {
    const t0 = frames[i].t, parts = [], n = Math.min(i, 6); let k = i;
    for (let j = i - n; j < i; j++) parts.push(adts(frames[j].d.length, cfg), frames[j].d);
    while (k < frames.length && frames[k].t - t0 < chunkSec) { parts.push(adts(frames[k].d.length, cfg), frames[k].d); k++; }
    out.push({ t0, pre: n * FD, dur: (k - i) * FD, blob: new Blob(parts, { type: 'audio/aac' }) }); i = k;
  }
  return out;
};
/* 快速版：先讀索引，再只讀聲音所在的那幾小塊（3 分鐘影片約 3 MB，不必掃過整個幾百 MB 的檔案）
   回傳 null＝沒有聲音軌；undefined＝不適用（改走完整讀取） */
async function extractFast(file, { chunkSec = 60, onProgress } = {}) {
  const G = typeof window !== 'undefined' ? window : globalThis; if (!G.HLVD?.parse) return undefined;
  const p = await G.HLVD.parse(file); if (!p) return undefined;
  if (p.info.isFragmented) return undefined;
  const tr = (p.info.audioTracks || []); if (!tr.length) return null;
  const track = tr.find((t) => aacCfg(t)), cfg = track && aacCfg(track); if (!cfg) return undefined;
  const sm = p.mp4.getTrackSamplesInfo(track.id); if (!sm || !sm.length) return undefined;
  const shift = G.HLVD.editShift(p.mp4, track), rs = [];
  for (const s of sm) { const l = rs[rs.length - 1]; if (l && s.offset >= l.a && s.offset - l.b <= 32768 && s.offset + s.size - l.a <= 4 << 20) { l.b = Math.max(l.b, s.offset + s.size); l.s.push(s); } else rs.push({ a: s.offset, b: s.offset + s.size, s: [s] }); }
  const frames = new Array(sm.length); let k = 0, done = 0; rs.forEach((r) => { r.k = k; k += r.s.length; });
  let next = 0; const worker = async () => {
    while (next < rs.length) {
      const r = rs[next++], u = new Uint8Array(await file.slice(r.a, r.b).arrayBuffer());
      r.s.forEach((s, j) => { frames[r.k + j] = { t: s.cts / s.timescale - shift, d: u.subarray(s.offset - r.a, s.offset - r.a + s.size) }; });
      done++; if (onProgress && done % 16 === 0) onProgress(done / rs.length);
    }
  };
  await Promise.all(Array.from({ length: 12 }, worker));
  frames.sort((a, b) => a.t - b.t); return pack(frames, cfg, chunkSec);
}
/* 回傳 [{ t0: 秒, blob: ADTS 音訊 }]，每塊約 chunkSec 秒；不是 MP4/AAC 時回傳 null */
async function extractAdts(file, opt = {}) {
  try { const r = await extractFast(file, opt); if (r !== undefined) return r; } catch (e) { console.warn('快速抽取聲音失敗，改用完整讀取', e); }
  return extractFull(file, opt);
}
async function extractFull(file, { chunkSec = 60, onProgress } = {}) {
  const MP4Box = (typeof window !== 'undefined' ? window : globalThis).MP4Box; if (!MP4Box) throw new Error('mp4box 未載入');
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (String.fromCharCode(...head.slice(4, 8)) !== 'ftyp' && String.fromCharCode(...head.slice(4, 8)) !== 'moov' && String.fromCharCode(...head.slice(4, 8)) !== 'wide' && String.fromCharCode(...head.slice(4, 8)) !== 'mdat') return null;
  const mp4 = MP4Box.createFile(); let track = null, cfg = null, ready = false, err = null, rewind = false, total = 0, nextNum = 0; const frames = [];
  mp4.onError = (e) => { err = e; };
  let shift = 0;
  mp4.onReady = (info) => {
    ready = true; track = (info.audioTracks || []).find((t) => aacCfg(t)) || null; cfg = track && aacCfg(track); // iPhone 的空間音訊有兩條聲音軌，只有 AAC 那條讀得了
    // 編輯清單：AAC 開頭的「預熱」樣本要扣掉，否則聲音會比畫面晚 20～40 毫秒
    try { const trak = mp4.getTrackById(track.id), el = trak.edts?.elst?.entries; if (el && el.length) { const mts = trak.mdia.mdhd.timescale, mv = mp4.moov?.mvhd?.timescale || mts; let d = 0, i = 0; if (el[0].media_time === -1) { d = el[0].segment_duration / mv; i = 1; } shift = (el[i] && el[i].media_time > 0 ? el[i].media_time / mts : 0) - d; } } catch (e) {}
    if (cfg) { total = track.nb_samples || 0; mp4.setExtractionOptions(track.id, null, { nbSamples: 1000 }); mp4.start(); rewind = true; }
  };
  mp4.onSamples = (id, user, samples) => {
    for (const s of samples) { if (s.number < nextNum) continue; nextNum = s.number + 1; frames.push({ t: s.cts / s.timescale - shift, d: new Uint8Array(s.data) }); }
    if (samples.length) mp4.releaseUsedSamples(id, samples[samples.length - 1].number + 1);
  };
  const CH = 4 << 20; let off = 0, guard = 0;
  while (off < file.size && guard++ < 200000) {
    const ab = await file.slice(off, Math.min(file.size, off + CH)).arrayBuffer();
    const next = mp4.appendBuffer(MP4Box.MP4BoxBuffer.fromArrayBuffer(ab, off), off + ab.byteLength >= file.size);
    if (err) throw new Error(String(err));
    if (ready && !cfg) return null; // 沒有聲音軌或不是 AAC
    // 索引（moov）在檔尾時（iPhone 常見），讀到索引後要回頭讀聲音資料
    if (rewind && !(total && frames.length >= total)) { rewind = false; const sk = mp4.seek(0, true); if (sk && sk.offset >= 0 && sk.offset < file.size) { off = sk.offset; continue; } }
    off = next > off ? next : off + ab.byteLength;
    if (onProgress) onProgress(Math.min(1, off / file.size));
    rewind = false;
    if (total && frames.length >= total) break;
  }
  mp4.flush();
  if (!cfg || !frames.length) return null;
  frames.sort((a, b) => a.t - b.t);
  return pack(frames, cfg, chunkSec);
}
/* 這個瀏覽器解碼 ADTS 時會不會自己丟掉開頭（蘋果的解碼器會假設有 2112 個前導取樣，直接丟掉，聲音就早了 44 毫秒）。
   用一小段 0.45 秒的聲音量：只有一聲「嗒」，解碼後應該在 0.2714 秒，提早多少就是丟掉多少 */
const CLICK = '//FMQAOf/N4CAExhdmM2MC4zMS4xMDIAAjBADv/xTEABf/wBGCAH//FMQAF//AEYIAf/8UxAAX/8ARggB//xTEABf/wBGCAH//FMQAF//AEYIAf/8UxAAX/8ARggB//xTEABf/wBGCAH//FMQAF//AEYIAf/8UxAAX/8ARggB//xTEABf/wBGCAH//FMQAF//AEYQAf/8UxAKN/8ARiYbD2/b9D0B90T9AfcT8AnSWQVWIWYZM2KJ8D50T6t0QnwesQfPIRi1ucmoFQBswPgf4vMnYFek4a5SMQaeoRE1F+eIGH4yTILpIgQfcJMYuNiAAbNzuDW3/DVP9PQ3/DYP+vTX6Tdv1f8chXTWFS6kEoUYAtdBPHYklHlTPFACeP8GEPDfXSN3MWbiAAnbvkz2SVjAkpggAnGNQ8GS8qjABrMMQCPvzHo/iYJsYAALdbb84nEXU8olBhEmjy/k0oAAeL4A0gx+VEkUGIjBqD7EAAHGs6nJiDRafF/ZCQA2cC9uZf1v2UAAAAgEd0Cq31H6/QYrxw71rvKyo5AAAA8P1J/wtwOEcy+s+u45hXG3dQAAABNs8ngmk6jrtIQnzSEK8QWwiyESeSfwkWQiMWIReXxAkd5KFCAAAAAOP/xTEABf/wBGOAH//FMQAF//AEYIAf/8UxAAX/8ARggB//xTEABf/wBGCAH//FMQAF//AEYIAf/8UxAAX/8ARggB//xTEABf/wBGCAH//FMQAF//AEYIAf/8UxAAX/8ARggB//xTEABf/wBGCAH', leads = new Map();
function lead(rate, decode) {
  if (!leads.has(rate)) leads.set(rate, (async () => {
    const b = await decode(Uint8Array.from(atob(CLICK), (c) => c.charCodeAt(0)).buffer), x = b.getChannelData(0); let m = 0, i = 0; for (const v of x) m = Math.max(m, Math.abs(v)); if (m < .1) return 0; while (Math.abs(x[i]) < m / 2) i++;
    const d = .271375 - i / b.sampleRate; return Math.abs(d) < .002 || d < 0 || d > .13 ? 0 : d; // 差不到 2 毫秒當成沒有；超出合理範圍就不補
  })().catch(() => 0));
  return leads.get(rate);
}
(typeof window !== 'undefined' ? window : globalThis).HLAAC = { extractAdts, extractFull, aacCfg, lead };
})();
