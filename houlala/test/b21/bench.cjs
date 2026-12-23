/* 選畫法：第一次使用時編碼器和顯示卡都還在暖機，量到的速度偏低，不可以因此選到慢的畫法、還一直記著 */
const { open, ok, main, flat } = require('./lib.cjs');
main(async () => {
  const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(20)); await p.waitForFunction(() => HLApp.vtotal > 19);
  const r = await p.evaluate(async () => {
    await HLApp.loadMedia(); localStorage.clear(); const S = HLApp.S; HLApp.applyTemplate('house', true); S.outro.on = false; HLApp.rebuild();
    // 一般畫布每格固定多花 30 毫秒；顯示卡穩定後只多花 1 毫秒，但前 25 格要 150 毫秒（暖機，大約 4 秒）
    const V = window.VideoFrame, G = HLGL.mix().canvas; let gn = 0; const busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms); }; window.VideoFrame = new Proxy(V, { construct(T, [src, o]) { if (src === G) busy(++gn < 25 ? 150 : 1); else if (src?.getContext) busy(30); return new T(src, o); } });
    const t = performance.now(), f1 = await HLApp.benchExport(360), one = { ms: Math.round(performance.now() - t), paths: HLApp.paths, path: localStorage['hl:path'], n: localStorage['hl:benchn'], done: HLApp.benchDone() };
    const j = await HLApp.exportJob(360, {}), real = +localStorage['hl:fps2_360'], f2 = await HLApp.benchExport(360), two = { path: localStorage['hl:path'], n: localStorage['hl:benchn'], done: HLApp.benchDone(), kept: +localStorage['hl:fps2_360'] === real && f2 === real };
    return { f1, one, st: j.state, used: j.path, real, two };
  });
  const s = (x) => Object.entries(x).map(([k, v]) => `${k} ${v.toFixed(0)}`).join('、');
  ok(r.one.path === 'g', `暖機時量到很慢的顯示卡畫法，暖機後再量一輪就選對了：${r.one.path}（每秒格數 ${s(r.one.paths)}），花 ${(r.one.ms / 1000).toFixed(1)} 秒`);
  ok(r.st === 'done' && r.used === 'g', `正式匯出用選到的畫法，每秒 ${r.real} 格`); ok(!r.one.done && r.two.done && r.two.n === '2' && r.two.path === 'g', '第二支影片會再量一次，之後才固定'); ok(r.two.kept, '有實際匯出的速度之後，預估時間不會被試跑的數字蓋掉'); ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
});
