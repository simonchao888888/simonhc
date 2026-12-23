/* 匯出途中整頁被系統關掉（手機記憶體不足時會這樣）：下次開啟要能避開，不能一直重複
   crash()：直接讓分頁當掉，不會有正常關閉的通知 */
const { open, ok, main, flat } = require('./lib.cjs'), BASE = process.env.BASE || 'http://localhost:8791';
main(async () => {
  const { b, ctx, p: p0, errs } = await open(), F = flat(8); let p = p0;
  const ls = (q = p) => q.evaluate(() => Object.fromEntries(['bgexp', 'bgoff', 'gxrun', 'gxoff', 'gxlost', 'gx', 'path'].map((k) => [k, localStorage.getItem('hl:' + k)])));
  const ready = async (q) => { await q.waitForFunction(() => window.HLApp && HL.ready); await q.evaluate(async () => { await HL.ready; HL.cfg.openAccess = true; HL.isPro = () => true; HLAuto.imported = ({ later }) => later(); }); await q.waitForTimeout(150); };
  const load = async (q) => { if (await q.evaluate(() => !HLApp.clips.length)) await q.setInputFiles('#file', F); await q.waitForFunction(() => HLApp.vtotal > 7); await q.evaluate(() => { HLApp.S.outro.on = false; HLApp.S.q = 360; HLApp.rebuild(); }); };
  const fresh = async (kill) => { if (kill) { const s = await ctx.newCDPSession(p); s.send('Page.crash').catch(() => {}); await p.waitForEvent('crash', { timeout: 8000 }); await p.close().catch(() => {}); } const q = await ctx.newPage(); q.on('pageerror', (e) => errs.push(e.message)); await q.goto(BASE + '/app/'); await ready(q); return q; };
  const start = (q, bg) => q.evaluate((bg) => { localStorage.setItem('hl:gxok', 1); if (localStorage.getItem('hl:gx') !== 'no') localStorage.setItem('hl:path', 'g'); HLApp.exportJob(360, { bg }); return HLApp.job.path; }, bg);
  await load(p);
  // 正常做完：記號清掉
  const path0 = await start(p, true), mid = await ls(); await p.waitForFunction(() => HLApp.job.state !== 'run', null, { timeout: 30000 }); let s = await ls();
  ok(path0 === 'g' && mid.bgexp === 'run' && mid.gxrun === 'run' && !s.bgexp && !s.gxrun && !s.bgoff && !s.gxoff, `正常匯出：做的時候有記號、做完清掉（畫法 ${path0}）`);
  // 正常關閉或重新整理：不算當掉
  await start(p, true); await p.reload(); await ready(p); s = await ls(); ok(!s.bgexp && !s.gxrun && !s.bgoff && !s.gxoff, '匯出途中重新整理：不算當掉');
  // 另一個分頁正在匯出：不算當掉，也不會搶著在背景匯出
  await load(p); await p.evaluate(() => { HLApp.S.speed = .5; HLApp.rebuild(); }); await start(p, true); const p2 = await fresh(); await load(p2); const w2 = await p2.evaluate(async () => [await HLApp.bgAllowed(), HLApp.bgWhy]), s2 = await ls(p2), run = await p.evaluate(() => HLApp.job.state); await p2.close();
  ok(run === 'run' && !s2.bgoff && !s2.gxoff && s2.gxrun === 'run' && !w2[0] && /另一個分頁/.test(w2[1]), `另一個分頁正在匯出：「${w2[1]}」，沒有被當成當掉`); s = await ls(); ok(s.gxrun === 'run' && s.bgexp === 'run', '關掉沒在匯出的分頁，不會清掉別人的記號');
  // 背景匯出途中當掉
  p = await fresh(true); s = await ls(); await load(p); let w = await p.evaluate(async () => [await HLApp.bgAllowed(), HLApp.bgWhy]);
  ok(+s.bgoff > 0 && +s.gxoff > 0 && !s.bgexp && !s.gxrun && !w[0] && /系統關閉/.test(w[1]), `當掉後重開：「${w[1]}」`);
  const r = await p.evaluate(async () => { localStorage.setItem('hl:path', 'g'); const j = await HLApp.exportJob(360); return [j.path, j.state, j.why || '', j.blob?.size]; }); ok(r[0] === 'd' && r[1] === 'done' && r[3] > 1e4, `按「匯出」用原本的畫法做完（${r.join('／')}）`);
  await p.evaluate(() => localStorage.removeItem('hl:path')); await p.evaluate(() => HLApp.benchExport(360)); s = await ls(); const pt = await p.evaluate(() => HLApp.paths); ok(pt.g === 0 && !s.path, `一天內試跑不碰顯示卡合成，也不記成固定的選擇（中間畫布 ${pt.w.toFixed(0)}、直接畫 ${pt.d.toFixed(0)}）`);
  // 按「匯出」途中當掉（不是背景）：重開一樣有說明
  await p.evaluate(() => { localStorage.removeItem('hl:bgoff'); HLApp.S.speed = .5; HLApp.rebuild(); HLApp.exportJob(360); }); p = await fresh(true); await load(p); w = await p.evaluate(async () => [await HLApp.bgAllowed(), HLApp.bgWhy]); ok(!w[0] && /720p/.test(w[1]), `按「匯出」途中當掉後重開：「${w[1]}」`);
  // 過了一天：恢復
  await p.evaluate(() => { for (const k of ['bgoff', 'gxoff']) localStorage.setItem('hl:' + k, Date.now() - 25 * 36e5); }); await p.reload(); await ready(p); await load(p); w = await p.evaluate(async () => [await HLApp.bgAllowed(), HLApp.bgWhy]); await p.evaluate(() => { HLApp.S.speed = .5; HLApp.rebuild(); }); const p3 = await start(p, true); ok(w[0] && p3 === 'g', '過了一天：背景匯出和顯示卡合成都恢復');
  // 又當一次：這台裝置之後都用原本的畫法
  p = await fresh(true); s = await ls(); ok(s.gx === 'no' && s.path === 'd' && s.gxlost === '2', '第二次當掉：這台裝置之後都用原本的畫法');
  // 舊版留下的永久停用記號要解除
  await p.evaluate(() => { localStorage.removeItem('hl:bgoff'); localStorage.setItem('hl:bgexp', 'bad'); }); await p.reload(); await ready(p); await load(p); w = await p.evaluate(async () => [await HLApp.bgAllowed(), localStorage.getItem('hl:bgexp')]); ok(w[0] && !w[1], '舊版留下的「永久停用」解除');
  ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
});
