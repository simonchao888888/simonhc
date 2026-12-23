/* 影片逐格解碼：MP4／MOV 用 mp4box 讀取樣本、WebCodecs VideoDecoder 解碼（不依賴 <video>，可精準取得每一格、比即時快）
   用法：const v = await HLVD.open(file); for await (const f of HLVD.frames(v, [[起, 訖], …])) { ...; f.close(); } */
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
/* 依序產生保留區間 ranges=[[起,訖],…]（來源秒數、由小到大）裡的畫面（VideoFrame，timestamp 為微秒）。呼叫端負責 close()。
   剪掉的部分若包含完整的關鍵格區段就直接跳過不解碼；短的空隙一路解碼過去比重新定位快 */
function plan(S, ranges) {
  const keys = []; for (let i = 0; i < S.length; i++) if (S[i].key) keys.push(i); if (!keys.length) return [];
  const out = [];
  for (const [from, to] of ranges) {
    let k = 0; while (k + 1 < keys.length && S[keys[k + 1]].cts <= from + 1e-4) k++;
    const first = keys[k]; let last = S.length - 1; for (let i = first; i < S.length; i++) if (S[i].cts > to + .5) { last = i; break; }
    const l = out[out.length - 1];
    if (l && first <= l[1] + 40) l[1] = Math.max(l[1], last); else out.push([first, last]);
  }
  return out;
}
/* 這個關鍵格能不能直接從它開始解碼。H.264 要真的是 IDR 才行：有些相機、剪輯軟體輸出的關鍵格只是 I 格（開放式 GOP），後面會用到更前面的畫面，從它開始會解碼失敗 */
async function canStart(v, i) {
  if (!i || !/^avc/.test(v.codec) || !v.config.description) return true; const m = v.idr ||= new Map(); if (m.has(i)) return m.get(i);
  const s = v.samples[i], nl = (new Uint8Array(v.config.description)[4] & 3) + 1; let r = true;
  for (const n of [Math.min(s.size, 4096), s.size]) {
    const b = new Uint8Array(await v.file.slice(s.off, s.off + n).arrayBuffer()); let p = 0, t = 0;
    while (p + nl < b.length) { let len = 0; for (let k = 0; k < nl; k++) len = len * 256 + b[p + k]; t = b[p + nl] & 31; if (t === 5 || t === 1) break; t = 0; p += nl + len; }
    if (t) { r = t === 5; break; }
  }
  m.set(i, r); return r;
}
async function* frames(v, ranges, to0) {
  const S = v.samples; if (!S.length) return; if (typeof ranges === 'number') ranges = [[ranges, to0]];
  const runs = []; for (const [a, b] of plan(S, ranges)) { // 不能從這個關鍵格開始就往前找；找回上一段裡面，就接著解下去、不跳
    let i = a; const l = runs[runs.length - 1]; while (i > 0 && (!l || i > l[1] + 1) && !(S[i].key && await canStart(v, i))) i--; if (l && i <= l[1] + 1) l[1] = Math.max(l[1], b); else runs.push([i, b]);
  }
  const end = ranges[ranges.length - 1][1], AHEAD = v.ahead || 6, hevc = /^(hvc1|hev1)/.test(v.codec);
  const queue = []; let done = false, error = null, ended = false, wake = null, gate = null;
  const notify = () => { if (wake) { const w = wake; wake = null; w(); } }, open = () => { if (gate) { const g = gate; gate = null; g(); } };
  // Safari 的解碼器有時照「解碼順序」吐畫面，有 B 格的影片（iPhone、很多手機拍的）會前後顛倒。所以先留在 held 排好：收到比手上都晚的一格，就代表前面的都到齊了
  const held = [], release = () => { if (held.length) { queue.push(...held.splice(0)); notify(); } };
  const take = (f) => { if (done) { f.close(); return; } if (held.length && f.timestamp >= held[held.length - 1].timestamp) release(); let i = held.length; while (i && held[i - 1].timestamp > f.timestamp) i--; held.splice(i, 0, f); };
  const dec = new VideoDecoder({ output: take, error: (e) => { error = e; notify(); open(); } });
  const evt = 'ondequeue' in dec; if (evt) dec.addEventListener('dequeue', open);
  dec.configure(v.config);
  const full = () => !done && !error && (dec.decodeQueueSize > 12 || queue.length > AHEAD);
  const room = () => new Promise((r) => { gate = r; if (!evt) setTimeout(open, 4); });
  const feeder = (async () => {
    try {
      for (const [n, [first, last]] of runs.entries()) {
        if (n) { await dec.flush(); release(); } // 跳過一大段：先把前面的畫面收完，再從關鍵格開始
        for (let i = first; i <= last && !done && !error;) {
          // 一次讀一批連續樣本，減少讀檔次數
          let j = i, lo = S[i].off, hi = S[i].off + S[i].size;
          while (j + 1 <= last && j - i < 90 && S[j + 1].off >= lo && S[j + 1].off + S[j + 1].size - lo < 12 << 20) { j++; hi = Math.max(hi, S[j].off + S[j].size); }
          const buf = new Uint8Array(await v.file.slice(lo, hi).arrayBuffer());
          for (let k = i; k <= j; k++) {
            while (full()) await room();
            if (error || done) return;
            // HEVC 從中間的關鍵格開始時，緊接著、時間卻更早的幾格（開放式 GOP，iPhone 常見）要靠前一段才解得開，Safari 會直接報錯。它們在要用的範圍之前，HEVC 規格也保證後面的不會用到，跳過
            const s = S[k]; if (hevc && s.cts < S[first].cts - 1e-6) continue;
            dec.decode(new EncodedVideoChunk({ type: s.key ? 'key' : 'delta', timestamp: Math.round(s.cts * 1e6), duration: Math.round(s.dur * 1e6), data: buf.subarray(s.off - lo, s.off - lo + s.size) }));
          }
          i = j + 1;
        }
      }
      if (!done && !error) { await dec.flush(); release(); }
    } catch (e) { error = error || e; }
    ended = true; notify();
  })();
  try {
    while (true) {
      if (!queue.length) { if (error) throw error; if (ended) break; await new Promise((r) => { wake = r; }); continue; }
      const f = queue.shift(); if (queue.length <= AHEAD >> 1) open();
      if (f.timestamp / 1e6 > end + .25) { f.close(); break; }
      yield f;
    }
  } finally {
    done = true; open(); for (const f of [...queue.splice(0), ...held.splice(0)]) f.close();
    try { if (dec.state !== 'closed') dec.close(); } catch (e) {}
    await feeder.catch(() => {});
  }
}
/* 抽幾張畫面來看（找臉用）：每個時間取最接近的關鍵格，只解碼那幾格，很快。產生 { t, frame }，呼叫端負責 frame.close() */
async function* stills(v, times) {
  // 每個時間找最近、又能獨立解碼的關鍵格；只檢查用得到的（長片的關鍵格有上千個）
  const S = v.samples, ks = []; S.forEach((s, i) => { if (s.key) ks.push(i); }); const pick = [];
  for (const t of times) for (const i of [...ks].sort((a, b) => Math.abs(S[a].cts - t) - Math.abs(S[b].cts - t))) if (await canStart(v, i)) { if (!pick.includes(S[i])) pick.push(S[i]); break; }
  if (!pick.length) return;
  const got = []; let err = null; const dec = new VideoDecoder({ output: (f) => got.push(f), error: (e) => { err = e; } }); dec.configure(v.config);
  try {
    for (const s of pick) {
      dec.decode(new EncodedVideoChunk({ type: 'key', timestamp: Math.round(s.cts * 1e6), data: new Uint8Array(await v.file.slice(s.off, s.off + s.size).arrayBuffer()) })); await dec.flush(); if (err) throw err;
      while (got.length) yield { t: s.cts, frame: got.shift() };
    }
  } finally { got.forEach((f) => f.close()); try { if (dec.state !== 'closed') dec.close(); } catch (e) {} }
}
// 把（可能需旋轉的）畫面畫到 canvas，回傳可直接 drawImage 的來源
function oriented(v, frame, canvas) {
  if (!v.rot) return frame;
  const w = v.displayW, h = v.displayH; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0);
  c.translate(w / 2, h / 2); c.rotate(v.rot * Math.PI / 180); c.drawImage(frame, -v.width / 2, -v.height / 2, v.width, v.height); c.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}
G.HLVD = { open, frames, stills, plan, oriented, parse, editShift };
})();
