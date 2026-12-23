/* 挑 H.264 設定：瀏覽器說支援，不代表真的能用。有些 Safari（iPhone）用 High 規格送幾格就卡住不動，有些裝置一編就出錯；
   要能自己發現、換一種設定照樣做完，並且記住（下次不用再試），不可以退回「影片多長等多久」 */
const { open, ok, main, save, flat } = require('./lib.cjs'), { execFileSync } = require('child_process');
const profile = (f) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-count_frames', '-show_entries', 'stream=profile,nb_read_frames', '-of', 'csv=p=0', f]).toString().trim();
/* how：hang＝High 一格都不吐、佇列一直滿；err＝High 一編就出錯；late＝先測的時候正常，正式匯出才完全沒有回應；cold＝正常，但每次啟動都要 4 秒才吐第一格 */
const PATCH = (how) => {
  const V = window.VideoEncoder; window.__n = { try: 0, high: 0 };
  window.VideoEncoder = class extends EventTarget {
    static isConfigSupported(c) { return V.isConfigSupported(c); }
    constructor(o) { super(); this.o = o; this.q = 0; this.r = new V(o); this.r.addEventListener('dequeue', () => { this.dispatchEvent(new Event('dequeue')); this.ondequeue?.(); }); window.__n.try++; }
    configure(c) { this.high = /avc1\.64/.test(c.codec); if (this.high) window.__n.high++; this.r.configure(c); if (how === 'cold') { this.buf = []; this.warm = new Promise((r) => { this.t = setTimeout(() => { for (const [f, x] of this.buf) { this.r.encode(f, x); f.close(); this.q--; } this.buf = null; r(); }, 4000); }); } }
    encode(f, x) { if (this.buf) { this.buf.push([f.clone(), x]); this.q++; return; } if (this.high && how === 'err') { this.dead = 1; return setTimeout(() => this.o.error(new DOMException('Encoding error', 'EncodingError'))); } if (this.high && (how === 'hang' || (how === 'late' && f.format !== 'RGBA'))) { this.dead = 1; this.q++; return; } this.r.encode(f, x); }
    flush() { return this.dead ? new Promise(() => {}) : this.warm ? this.warm.then(() => this.r.flush()) : this.r.flush(); } close() { clearTimeout(this.t); this.buf?.forEach(([f]) => f.close()); this.buf = null; this.r.close(); } get state() { return this.r.state; } get encodeQueueSize() { return this.q + this.r.encodeQueueSize; } ondequeue = null;
  };
};
main(async () => {
  const run = async (how, name) => {
    const { b, ctx, p, errs } = await open(); await p.evaluate(PATCH, how); await p.setInputFiles('#file', flat(10, 'e' + how)); await p.waitForFunction(() => HLApp.vtotal > 9);
    const go = () => p.evaluate(async () => { HLApp.S.outro.on = false; HLApp.rebuild(); const t = performance.now(), j = await HLApp.exportJob(360, {}); return { st: j.state, why: j.why || '', ms: Math.round(performance.now() - t), enc: localStorage['hl:enc'] || '', ...window.__n }; });
    const r = await go(), f = profile(await save(p, 'x' + how)); ok(r.st === 'done' && /Baseline,300/.test(f) && /42E028/.test(r.enc), `${name}：自動換一種設定做完（${f}），共 ${(r.ms / 1000).toFixed(1)} 秒 ${r.why}`);
    const e = errs.filter((x) => !/匯出失敗/.test(x)); ok(!e.length, `${name}：沒有其他程式錯誤 ${e.join('｜')}`); if (how !== 'hang') return b.close();
    // 重新整理後直接用記住的設定，不再試 High
    await p.reload(); await p.evaluate(() => HL.ready); await p.evaluate(() => { HL.cfg.openAccess = true; HL.isPro = () => true; HLAuto.imported = ({ later }) => later(); }); await p.evaluate(PATCH, how); await p.setInputFiles('#file', flat(10, 'again')); await p.waitForFunction(() => HLApp.vtotal > 9); const r2 = await go();
    ok(r2.st === 'done' && !r2.high && r2.try === 1, `下次開啟直接用記住的設定，不用再試（建立編碼器 ${r2.try} 次、High ${r2.high} 次）`); await b.close();
  };
  await Promise.all([run('hang', 'High 規格送幾格就卡住').then(() => run('err', 'High 規格一編就出錯')), run('late', '先測正常、正式匯出才沒有回應')]);
  // iPhone、Mac 的 Safari：完全不碰 High（在 iPhone 上一碰就卡住，還會拖累後面的編碼器），直接用 Baseline
  { const { b, p } = await open({ init: () => Object.defineProperty(Navigator.prototype, 'vendor', { get: () => 'Apple Computer, Inc.' }) }); await p.evaluate(PATCH, 'hang'); await p.setInputFiles('#file', flat(8, 'wk')); await p.waitForFunction(() => HLApp.vtotal > 7);
    const r = await p.evaluate(async () => { const t = performance.now(), j = await HLApp.exportJob(360, {}); return { st: j.state, ms: Math.round(performance.now() - t), high: window.__n.high, try: window.__n.try, enc: localStorage['hl:enc'] }; }); const f = profile(await save(p, 'wk')); ok(r.st === 'done' && !r.high && r.try === 2 && /Baseline/.test(f), `Safari 核心：直接用 Baseline，High 試了 ${r.high} 次，${(r.ms / 1000).toFixed(1)} 秒做完（${f}）`); await b.close(); }
  // 編碼器剛啟動、裝置又很忙：第一格要等 4 秒（iPhone 模擬器實測超過 2 秒）。只是慢，不可以當成壞掉而退回即時錄製
  const cold = async (wk) => {
    const { b, p } = await open(wk ? { init: () => Object.defineProperty(Navigator.prototype, 'vendor', { get: () => 'Apple Computer, Inc.' }) } : {}); await p.evaluate(PATCH, 'cold'); await p.setInputFiles('#file', flat(8, 'cold' + wk)); await p.waitForFunction(() => HLApp.vtotal > 7);
    const r = await p.evaluate(async () => { const t = performance.now(), s = await HLApp.fastSupport(360), a = performance.now() - t, j = await HLApp.exportJob(360, {}); return { a, ok: s.ok, st: j.state, why: j.why || s.why || '', enc: localStorage['hl:enc'] || '', n: window.__n.try }; });
    ok(r.ok && r.st === 'done' && (wk ? /42E028/ : /640028/).test(r.enc), `${wk ? 'Safari 核心' : '一般裝置'}，編碼器 4 秒才有反應：照樣逐格匯出（挑設定 ${(r.a / 1000).toFixed(1)} 秒） ${r.why}`); await b.close();
  };
  await Promise.all([cold(false), cold(true)]);
  const { b, p } = await open(); await p.setInputFiles('#file', flat(8, 'ok')); await p.waitForFunction(() => HLApp.vtotal > 7); const r = await p.evaluate(async () => { const t = performance.now(); await HLApp.fastSupport(360); const a = performance.now() - t; await HLApp.exportJob(360, {}); return { a: Math.round(a), enc: localStorage['hl:enc'] }; }); ok(/640028/.test(r.enc) && /High/.test(profile(await save(p, 'ok'))), `一般裝置照樣用 High（畫質較好），多花 ${(r.a / 1000).toFixed(1)} 秒檢查`); await b.close();
});
