/* 停止匯出：按下去馬上有反應；還在試跑、還沒建立的匯出也要停住，不可以停了又自己開始；停止後可以馬上重新匯出；等待期間換畫質要用新的 */
const { open, ok, main, flat, speechVideo } = require('./lib.cjs');
main(async () => {
  const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(20)); await p.waitForFunction(() => HLApp.vtotal > 19);
  const r = await p.evaluate(async () => {
    const A = HLApp, wait = (ms) => new Promise((x) => setTimeout(x, ms)), out = {}; A.S.outro.on = false; A.rebuild(); await A.fastSupport(360);
    let bench = A.benchExport(360), d = A.exportJob(360, { bg: true }); await wait(50); out.pend = A.job?.state || null; A.stopJob(); const a = await d; await bench; await wait(300); out.halt = [a.state, A.job?.state || null]; // 試跑中按停止
    A.S.q = 720; bench = A.benchExport(720); d = A.exportJob(720, { bg: true }); await wait(50); A.S.q = 360; const c = await d; await bench; out.q = [c.state, c.H, c.W]; // 等待期間從 720p 改成 360p
    A.S.title.text = '改一下'; const e = A.exportJob(360); await wait(300); A.stopJob(); const f = await A.exportJob(360), g = await e; out.again = [g.state, f.state, f !== g]; return out; // 停止後馬上再匯出
  });
  ok(r.pend === null && r.halt[0] === 'cancel' && r.halt[1] === null, '試跑還沒結束時按停止：之後沒有自己開始匯出 ' + JSON.stringify(r.halt)); ok(r.q[0] === 'done' && Math.max(r.q[1], r.q[2]) === 640, '等待期間改了畫質：照新的畫質匯出 ' + JSON.stringify(r.q)); ok(r.again[0] === 'cancel' && r.again[1] === 'done' && r.again[2], '停止後馬上再匯出：重新做完 ' + JSON.stringify(r.again)); ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();

  // 一鍵成片的停止按鈕：每一格都很慢（0.6 秒）時，也要馬上有反應
  const o = await open({ auto: true, fix: 'house60', init: () => { window.__slow = 0; const V = window.VideoFrame; window.VideoFrame = new Proxy(V, { construct(T, a) { if (window.__slow) { const e = performance.now() + window.__slow; while (performance.now() < e); } return new T(...a); } }); } }), q = o.p;
  await o.ctx.route('**/api/analyze', (x) => x.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' })); await q.evaluate(() => { HLApp.S.q = 360; HLApp.S.qPicked = true; }); await q.setInputFiles('#file', speechVideo('house60'));
  await q.waitForFunction(() => HLApp.job?.state === 'run' && HLApp.job.p > .02, null, { timeout: 40000 });
  const s = await q.evaluate(async () => { window.__slow = 600; await new Promise((x) => setTimeout(x, 700)); document.querySelector('#auStop').click(); const st = HLApp.job.state, a = document.querySelector('#auProg').hidden, t = document.querySelector('#auGetInfo').textContent, g = document.querySelector('#auGet').textContent; window.__slow = 0; await HLApp.job.done; await new Promise((x) => setTimeout(x, 2600)); return { st, a, t, g, end: HLApp.job.state, run: !!HLAuto.run, busy: HLApp.asrBusy }; });
  ok(s.st === 'run' && s.a && /已停止匯出/.test(s.t) && s.g === '匯出成片', `最後一格還在收尾，畫面已經馬上改成「${s.t}」`); ok(s.end === 'cancel' && !s.run && !s.busy, '確實停住，沒有自己再開始'); await q.click('#auGet'); await q.waitForFunction(() => HLApp.jobFresh(), null, { timeout: 60000 }); ok(1, '再按「匯出成片」就重新做完');
  // 辨識到一半按停止
  await q.evaluate(() => { document.querySelector('#exp').hidden = true; window.confirm = () => true; HLE.run = (a, x) => new Promise((_, no) => { x.signal?.addEventListener('abort', () => setTimeout(() => no(Object.assign(new Error('已停止'), { kind: 'cancel' })), 700)); }); HLAuto.start(); }); await q.waitForFunction(() => HLAuto.run?.step === 'asr', null, { timeout: 15000 });
  const u = await q.evaluate(async () => { document.querySelector('#auStop').click(); const t = document.querySelector('#auStep').textContent, d = document.querySelector('#auStop').disabled; await new Promise((x) => setTimeout(x, 400)); const m = document.querySelector('#auStep').textContent; await new Promise((x) => setTimeout(x, 900)); return { t, d, m, hid: document.querySelector('#auProg').hidden, note: document.querySelector('#auIdleNote').textContent, en: !document.querySelector('#auStop').disabled }; });
  ok(u.t === '正在停止…' && u.d && u.m === '正在停止…', '辨識中按停止：馬上顯示「正在停止…」'); ok(u.hid && /已停止/.test(u.note) && u.en, '停好之後說明：' + u.note); ok(!o.errs.length, '沒有程式錯誤 ' + o.errs.join('｜')); await o.b.close();
});
