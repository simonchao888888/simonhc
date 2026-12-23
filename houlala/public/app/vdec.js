/* 影片逐格解碼：MP4／MOV 用 mp4box 讀取樣本、WebCodecs VideoDecoder 解碼（不依賴 <video>，可精準取得每一格、比即時快）
   用法：const v = await HLVD.open(file); for await (const f of HLVD.frames(v, from, to)) { ...; f.close(); } */
'use strict';
(() => {
const G = typeof window !== 'undefined' ? window : globalThis;

const parsed = new WeakMap(); // 同一個檔案只解析一次索引
function parse(file) { if (!parsed.has(file)) { const p = parse0(file); parsed.set(file, p); p.catch(() => parsed.delete(file)); } return parsed.get(file); }
async function parse0(file) {
  const MP4Box = G.MP4Box; if (!MP4Box) throw new Error('mp4box 未載入');
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer()), box = String.fromCharCode(...head.slice(4, 8));
  if (!['ftyp', 'moov', 'wide', 'mdat', 'free', 'skip'].includes(box)) return null;
  const mp4 = MP4Box.createFile(); let info = null, err = null;
  mp4.onError = (e) => { err = e; };
  mp4.onReady = (i) => { info = i; };
  const CH = 4 << 20; let off = 0, guard = 0;
  while (!info && off < file.size && guard++ < 100000) {
    const ab = await file.slice(off, Math.min(file.size, off + CH)).arrayBuffer();
    const next = mp4.appendBuffer(MP4Box.MP4BoxBuffer.fromArrayBuffer(ab, off), off + ab.byteLength >= file.size);
    if (err) throw new Error(String(err));
    off = next > off ? next : off + ab.byteLength;
  }
  if (!info) return null;
  return { mp4, info };
}
function description(mp4, track) {
  const trak = mp4.getTrackById(track.id), entry = trak.mdia.minf.stbl.stsd.entries[0];
  const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C; if (!box) return undefined;
  const s = new G.MP4Box.DataStream(undefined, 0, G.MP4Box.DataStream.BIG_ENDIAN); box.write(s);
  return new Uint8Array(s.buffer, 8); // 去掉 box 標頭
}
// 編輯清單（edts/elst）：B-frame 影片的時間要往前移，播放器都會套用；空白編輯則表示延後開始
function editShift(mp4, track) {
  try {
    const trak = mp4.getTrackById(track.id), el = trak.edts?.elst?.entries; if (!el || !el.length) return 0;
    const mts = trak.mdia.mdhd.timescale, movTs = mp4.moov?.mvhd?.timescale || mts;
    let delay = 0, i = 0;
    if (el[0].media_time === -1) { delay = el[0].segment_duration / movTs; i = 1; }
    const mt = el[i] ? el[i].media_time : 0;
    return (mt > 0 ? mt / mts : 0) - delay;
  } catch (e) { return 0; }
}
// 依 track 的轉換矩陣算旋轉角度（iPhone 直式影片常存成橫的＋旋轉 90 度）
function rotationOf(track) {
  const m = track.matrix; if (!m || m.length < 5) return 0;
  const a = m[0], b = m[1], deg = Math.round(Math.atan2(b, a) * 180 / Math.PI);
  return ((deg % 360) + 360) % 360;
}
async function open(file) {
  if (typeof VideoDecoder === 'undefined') return null;
  const p = await parse(file); if (!p) return null;
  const track = (p.info.videoTracks || [])[0]; if (!track) return null;
  const desc = description(p.mp4, track);
  const config = { codec: track.codec.startsWith('vp08') ? 'vp8' : track.codec, codedWidth: track.video?.width || track.track_width, codedHeight: track.video?.height || track.track_height, description: desc, hardwareAcceleration: 'no-preference' };
  let sup = false; try { sup = (await VideoDecoder.isConfigSupported(config)).supported; } catch (e) {}
  if (!sup) { delete config.hardwareAcceleration; try { sup = (await VideoDecoder.isConfigSupported(config)).supported; } catch (e) {} }
  if (!sup) return null;
  const shift = editShift(p.mp4, track);
  const samples = p.mp4.getTrackSamplesInfo(track.id).map((s) => ({ off: s.offset, size: s.size, cts: s.cts / s.timescale - shift, dts: s.dts / s.timescale, dur: s.duration / s.timescale, key: !!s.is_sync }));
  const rot = rotationOf(track);
  return { file, config, samples, rot, shift, codec: track.codec, width: config.codedWidth, height: config.codedHeight, displayW: rot % 180 ? config.codedHeight : config.codedWidth, displayH: rot % 180 ? config.codedWidth : config.codedHeight };
}
/* 依序產生來源時間 from～to 之間的畫面（VideoFrame，timestamp 為微秒）。呼叫端負責 close()。 */
async function* frames(v, from, to) {
  const S = v.samples; if (!S.length) return;
  // 從 from 之前最近的關鍵格開始解碼（依解碼順序）
  let first = 0; for (let i = 0; i < S.length; i++) { if (S[i].key && S[i].cts <= from + 1e-4) first = i; if (S[i].cts > from) break; }
  let last = S.length - 1; for (let i = first; i < S.length; i++) { if (S[i].cts > to + .5) { last = i; break; } }
  const queue = [], waiters = []; let done = false, error = null;
  const push = (f) => { if (waiters.length) waiters.shift()(f); else queue.push(f); };
  const dec = new VideoDecoder({ output: (f) => push(f), error: (e) => { error = e; push(null); } });
  dec.configure(v.config);
  const feeder = (async () => {
    try {
      for (let i = first; i <= last; ) {
        // 一次讀一批連續樣本，減少讀檔次數
        let j = i, lo = S[i].off, hi = S[i].off + S[i].size;
        while (j + 1 <= last && j - i < 60 && S[j + 1].off >= lo && S[j + 1].off + S[j + 1].size - lo < 16 << 20) { j++; hi = Math.max(hi, S[j].off + S[j].size); lo = Math.min(lo, S[j].off); }
        const buf = new Uint8Array(await v.file.slice(lo, hi).arrayBuffer());
        for (let k = i; k <= j; k++) {
          while (dec.decodeQueueSize > 12 || queue.length > 6) await new Promise((r) => setTimeout(r, 4));
          if (error || done) return;
          const s = S[k];
          dec.decode(new EncodedVideoChunk({ type: s.key ? 'key' : 'delta', timestamp: Math.round(s.cts * 1e6), duration: Math.round(s.dur * 1e6), data: buf.subarray(s.off - lo, s.off - lo + s.size) }));
        }
        i = j + 1;
      }
      await dec.flush();
    } catch (e) { error = error || e; }
    push(null);
  })();
  try {
    while (true) {
      const f = queue.length ? queue.shift() : await new Promise((r) => waiters.push(r));
      if (!f) { if (error) throw error; break; }
      const t = f.timestamp / 1e6;
      if (t > to + .25) { f.close(); break; }
      yield f;
    }
  } finally {
    done = true;
    while (queue.length) { const f = queue.shift(); if (f) f.close(); }
    try { if (dec.state !== 'closed') dec.close(); } catch (e) {}
    await feeder.catch(() => {});
  }
}
// 把（可能需旋轉的）畫面畫到 canvas，回傳可直接 drawImage 的來源
function oriented(v, frame, canvas) {
  if (!v.rot) return frame;
  const w = v.displayW, h = v.displayH; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
  c.translate(w / 2, h / 2); c.rotate(v.rot * Math.PI / 180); c.drawImage(frame, -v.width / 2, -v.height / 2, v.width, v.height); c.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}
G.HLVD = { open, frames, oriented, parse, editShift };
})();
