// B2.1 瀏覽器測試共用：開頁面、做測試影片、用存好的辨識結果代替雲端（不用網路、不花額度）
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawnSync } = require('child_process');
const BASE = process.env.BASE || 'http://localhost:8791', T = fs.mkdtempSync(path.join(os.tmpdir(), 'hlb21-')), ff = (...a) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...a], { maxBuffer: 1 << 28 });
const t0 = Date.now(), ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m + `  @${((Date.now() - t0) / 1000).toFixed(0)}s`); if (!c) process.exitCode = 1; return c; };
const main = (f) => f().catch((e) => { console.log('FAIL', String(e.message).slice(0, 1800)); process.exitCode = 1; }).finally(() => { fs.rmSync(T, { recursive: true, force: true }); process.exit(); });
const fixture = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures', n + '.json'), 'utf8'));
// 依照音量曲線做出「像在說話」的聲音（只有大小聲、沒有內容），配上純色畫面
function speechVideo(n, { w = 360, h = 640, color = '0x46607a' } = {}) {
  const e = Buffer.from(fixture(n).env, 'base64'), a = Buffer.alloc(e.length * 320 * 2); let s = 7; for (let i = 0; i < e.length; i++) { const v = Math.min(1, 10 ** (e[i] / 42 - 6) * 1.2); for (let k = 0; k < 320; k++) { s = (s * 16807) % 2147483647; a.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((s / 1073741823 - 1) * v * 1.45 * 32767))), (i * 320 + k) * 2); } }
  const raw = path.join(T, n + '.pcm'), out = path.join(T, n + '.mp4'); fs.writeFileSync(raw, a); ff('-f', 'lavfi', '-i', `color=c=${color}:s=${w}x${h}:r=30`, '-f', 's16le', '-ar', '16000', '-ac', '1', '-i', raw, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-g', '60', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-shortest', out); return out;
}
const flat = (sec, name = 'flat', color = 'gray') => { const out = path.join(T, name + '.mp4'); ff('-f', 'lavfi', '-i', `color=c=${color}:s=360x640:r=30:d=${sec}`, '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo:d=${sec}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-g', '60', '-c:a', 'aac', '-shortest', out); return out; };
/* auto：是否讓一鍵成片自動開始；fix：用哪一份存好的辨識結果；init：頁面程式執行之前先跑的東西（例如假裝成別的瀏覽器） */
async function open({ w = 1280, h = 860, auto = false, fix = null, url = '', phone = false, init = null } = {}) {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ acceptDownloads: true, viewport: phone ? { width: 390, height: 844 } : { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load|ERR_/.test(m.text())) errs.push(m.text().slice(0, 300)); }); p.on('dialog', (d) => d.accept());
  await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com|cdn\.jsdelivr\.net|huggingface\.co/, (r) => r.abort()); if (init) await ctx.addInitScript(init);
  await p.goto(BASE + '/app/' + url); await p.evaluate(() => HL.ready);
  await p.evaluate(([auto, lines]) => {
    HL.cfg.openAccess = true; HL.isPro = () => true; if (!auto) HLAuto.imported = ({ later }) => later();
    if (lines) HLE.run = async (a, o) => { const cs = HLT.charsOf(lines.map((x, i) => ({ ...x, id: 'r' + i }))), part = { s: 0, e: a.length / 16000, cs }; o.onSpan?.(0, part); o.onState?.({ done: part.e, how: 'cloud' }); return { parts: [part], failed: [], fell: [], cloudSec: part.e, localSec: 0, holes: 0 }; };
  }, [auto, fix && fixture(fix).lines]);
  return { b, ctx, p, errs };
}
const save = async (p, name) => { const f = path.join(T, name + '.mp4'), buf = await p.evaluate(async () => { const a = new Uint8Array(await HLApp.job.blob.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }); fs.writeFileSync(f, Buffer.from(buf, 'base64')); return f; };
const exportNow = async (p, q, name) => { const r = await p.evaluate(async (q) => { const j = await HLApp.exportJob(q); return { s: j.state, why: j.why, W: j.W, H: j.H, dur: j.dur }; }, q); if (r.s !== 'done') throw new Error('匯出失敗：' + r.why); return save(p, name); };
const pcm = (f, sr = 8000, ...pre) => { const b = ff(...pre, '-i', f, '-ac', '1', '-ar', '' + sr, '-f', 'f32le', '-'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length >> 2 << 2))); };
// 每格的平均亮度
const luma = (f) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-an', '-vf', 'signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-', '-f', 'null', '-'], { maxBuffer: 1 << 28 }); return [...r.stdout.toString().matchAll(/pts_time:([\d.]+)[\s\S]*?YAVG=([\d.]+)/g)].map((m) => [+m[1], +m[2]]); };
// 假的「瀏覽器內建編碼器」：聲音資料是對的，但設定資料照 Safari 的方式給錯（外面多包一層 ES 描述）
const SAFARI = () => {
  window.AudioEncoder = class {
    static async isConfigSupported(c) { return { supported: true, config: c }; }
    constructor(o) { this.o = o; this.state = 'unconfigured'; this.n = this.id = this.pend = 0; }
    configure() { this.state = 'configured'; window.__native = 1; const w = this.w = new Worker('/app/aac-enc.js?real', { type: 'module' }); this.up = new Promise((r) => { w.onmessage = (e) => { const m = e.data; if (m.type === 'loaded') { w.postMessage({ type: 'init', rate: 48000, bitrate: 128000 }); return r(); } let o = 0; for (const s of m.sizes) { this.o.output(new EncodedAudioChunk({ type: 'key', timestamp: Math.round(this.n * 1024 / 48000 * 1e6), duration: 21333, data: m.data.slice(o, o + s) }), this.n ? {} : { decoderConfig: { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, description: new Uint8Array([3, 128, 128, 128, 34, 0, 0, 0, 4, 128, 128, 128, 20, 64, 20, 0, 24, 0, 0, 1, 244, 0, 0, 1, 244, 0, 5, 128, 128, 128, 2, 17, 144, 6, 128, 128, 128, 1, 2]) } }); o += s; this.n++; } this.pend--; this.done?.(); }; }); w.postMessage({ type: 'load' }); }
    encode(a) { const n = a.numberOfFrames, l = new Float32Array(n), r = new Float32Array(n); a.copyTo(l, { planeIndex: 0 }); a.copyTo(r, { planeIndex: 1 }); this.pend++; this.up.then(() => this.w.postMessage({ type: 'pcm', id: ++this.id, l, r }, [l.buffer, r.buffer])); }
    async flush() { this.pend++; await this.up; this.w.postMessage({ type: 'end', id: ++this.id }); await new Promise((r) => { this.done = () => { if (!this.pend) r(); }; this.done(); }); }
    close() { this.state = 'closed'; this.w?.terminate(); }
  };
};
module.exports = { SAFARI, open, ok, main, fixture, speechVideo, flat, save, exportNow, pcm, luma, ff, fs, path, T, BASE };
