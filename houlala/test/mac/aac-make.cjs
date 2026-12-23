/* 做聲音對照檔（在一般電腦上跑一次，結果放在 aac/，Mac 上直接用）：每 0.5 秒一聲「嗒」（第 0.25、0.75… 秒），共 6 秒
   old：改之前的做法（丟掉前導、檔案裡不說明）；new：現在的做法（edts＋sgpd＋sbgp）；elst：只寫 edts；ff：ffmpeg 封裝 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), O = path.join(__dirname, 'aac');
(async () => {
  const N = 48000 * 6, a = Buffer.alloc(N * 4); for (let t = .25; t < 6; t += .5) for (let i = 0; i < 144; i++) { const v = Math.round(29000 * Math.sin(2 * Math.PI * 2000 * i / 48000)), k = (Math.round(t * 48000) + i) * 4; a.writeInt16LE(v, k); a.writeInt16LE(v, k + 2); }
  fs.writeFileSync('/tmp/aacmake.pcm', a); execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', '/tmp/aacmake.pcm', '-c:a', 'aac', '-b:a', '96k', path.join(O, 'ff.mp4')]);
  const b = await chromium.launch(), p = await b.newPage(); await p.goto((process.env.BASE || 'http://localhost:8791') + '/app/'); await p.evaluate(() => HL.ready);
  const run = (skip, prime) => p.evaluate(async ([pcm, skip, prime]) => {
    await HLApp.loadScript('vendor/mp4-muxer.min.js?v=2'); const u = Uint8Array.from(atob(pcm), (c) => c.charCodeAt(0)), d = new Int16Array(u.buffer), l = new Float32Array(d.length / 2).map((_, i) => d[i * 2] / 32768);
    const t = new Mp4Muxer.ArrayBufferTarget(), m = new Mp4Muxer.Muxer({ target: t, audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' }), w = new Worker('aac-enc.js?v=3', { type: 'module' }); let n = 0;
    await new Promise((res) => { w.onmessage = (e) => { const x = e.data; if (x.type === 'loaded') { w.postMessage({ type: 'init', rate: 48000, bitrate: 96000 }); const s = l.slice(skip); w.postMessage({ type: 'pcm', id: 1, l: s, r: s.slice() }); w.postMessage({ type: 'end', id: 2 }); return; } let o = 0; for (const k of x.sizes) { m.addAudioChunkRaw(x.data.slice(o, o + k), 'key', n * 1024 / 48000 * 1e6, 1024 / 48000 * 1e6, n ? undefined : { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: 48000, description: new Uint8Array([0x11, 0x90]) } }); o += k; n++; } if (prime && x.id === 1) m.setAudioPriming(x.delay, 6); if (x.id === 2) res(); }; w.postMessage({ type: 'load' }); });
    m.finalize(); let s = ''; for (const c of new Uint8Array(t.buffer)) s += String.fromCharCode(c); return btoa(s);
  }, [a.toString('base64'), skip, prime]).then((s) => Buffer.from(s, 'base64'));
  fs.writeFileSync(path.join(O, 'old.mp4'), await run(1024, false)); const n = await run(0, true); fs.writeFileSync(path.join(O, 'new.mp4'), n); const e = Buffer.from(n); for (const k of ['sgpd', 'sbgp']) e.write('free', e.indexOf(k), 'latin1'); fs.writeFileSync(path.join(O, 'elst.mp4'), e); await b.close();
})();
