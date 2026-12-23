/* 匯出剩餘時間：剛開始的停頓不能讓預估跳到十倍（真的 Mac 上遇過：說要 11 分 50 秒，實際 82 秒）；真的變慢時要跟得上 */
const { open, ok, main, flat } = require('./lib.cjs');
main(async () => {
  const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(60)); await p.waitForFunction(() => HLApp.vtotal > 59); await p.evaluate(async () => { HLApp.S.outro.on = false; HLApp.rebuild(); await HLApp.fastSupport(360); }); // 先做完編碼器檢查，下面才算得準是第幾格
  // 停頓：第 stop 格卡 ms 毫秒；每格至少 per 毫秒
  const run = (o) => p.evaluate(async ({ prior, stop, ms, per, sec }) => {
    if (prior) localStorage.setItem('hl:fps2_360', prior); else localStorage.removeItem('hl:fps2_360'); localStorage.setItem('hl:path', 'w'); const V = window.VideoFrame, log = [], t0 = performance.now(); let n = 0; const spin = (t) => { const e = performance.now() + t; while (performance.now() < e); };
    window.VideoFrame = new Proxy(V, { construct(T, a) { n++; if (n === stop) spin(ms); if (per) spin(per); return new T(...a); } }); const hook = (j) => { if (j?.state === 'run' && j.eta != null) log.push([(performance.now() - t0) / 1000, j.eta, j.p, j.fps]); }; HLApp.jobHooks.push(hook);
    const d = HLApp.exportJob(360); await new Promise((r) => setTimeout(r, sec * 1000)); HLApp.job.cancel(); await d; HLApp.jobHooks.splice(HLApp.jobHooks.indexOf(hook), 1); window.VideoFrame = V; return log;
  }, o);
  const a = await run({ prior: 60, stop: 12, ms: 900, sec: 3 }), top = Math.max(...a.map((x) => x[1])), raw = Math.max(...a.map((x) => 1800 * (1 - x[2]) / x[3])); ok(a.length > 3 && top < 45 && raw > 90, `開頭停 0.9 秒：預估最高 ${top.toFixed(0)} 秒（只看開頭會說 ${raw.toFixed(0)} 秒）`);
  const c = await run({ prior: 0, stop: 12, ms: 900, sec: 4 }); ok(c.length && (c[0][0] > 2.4 || c[0][2] * 1800 > 125), `沒量過速度：第 ${c[0]?.[0].toFixed(1)} 秒才開始說剩多久（${c[0]?.[1].toFixed(0)} 秒）`);
  const s = await run({ prior: 60, stop: 0, ms: 0, per: 60, sec: 12 }), l = s[s.length - 1], real = 1800 * (1 - l[2]) / l[3]; ok(l[1] > real * .55 && l[1] <= real * 1.05 && s[2][1] < l[1], `真的變慢（每秒 ${l[3].toFixed(0)} 格）：12 秒內預估從 ${s[2][1].toFixed(0)} 秒調到 ${l[1].toFixed(0)} 秒（照實際速度是 ${real.toFixed(0)} 秒）`);
  ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
});
