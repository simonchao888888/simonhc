/* 很慢的裝置：開始匯出前要先說要多久，並一路提供更快的選項（1080p → 720p → 540p），最後真的匯出選到的尺寸 */
const { open, ok, main, speechVideo, flat, save, fixture } = require('./lib.cjs'), { execFileSync } = require('child_process');
const size = (f) => execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f]).toString().trim();
main(async () => {
  const name = 'fin180', sec = Buffer.from(fixture(name).env, 'base64').length / 50, { b, p, errs } = await open({ auto: true, fix: name });
  await p.evaluate((sec) => { localStorage.setItem('hl:fps2_1080', String(sec * 30 / 240)); localStorage.setItem('hl:path', 'w'); localStorage.setItem('hl:benchn', 2); const o = HLE.run; HLE.run = async (...a) => { await new Promise((r) => setTimeout(r, 6000)); return o(...a); }; }, sec); // 假裝量過：1080p 要 240 秒
  const tip = async (re) => { await p.waitForFunction((s) => !document.querySelector('#auTip').hidden && new RegExp(s).test(document.querySelector('#auTipBtns').textContent), re, { timeout: 8000 }); return p.evaluate(() => [document.querySelector('#auTipTxt').textContent, HLApp.job?.state || '']); };
  await p.setInputFiles('#file', speechVideo(name)); const [t1, s1] = await tip('改用 720p'); ok(/匯出 1080p 大約要 4 分.*全部完成大約 4 分.*改用 720p 匯出大約 2 分/.test(t1) && s1 !== 'run', '匯出還沒開始就先說：' + t1);
  await p.click('#auTipBtns button >> text=改用 720p'); const [t2, s2] = await tip('改用 540p'); ok(/匯出 720p 大約要 2 分.*改用 540p 匯出大約 1 分/.test(t2) && s2 !== 'run', '720p 還是太久，再說一次：' + t2);
  await p.click('#auTipBtns button >> text=改用 540p'); await p.waitForTimeout(700); ok(await p.evaluate(() => document.querySelector('#auTip').hidden && HLApp.S.q === 540 && /540p/.test(document.querySelector('#quals .on').textContent)), '選 540p 後提示收起來，匯出畫質也是 540p');
  await p.waitForFunction(() => HLApp.jobFresh(), null, { timeout: 170000 }); const f = await save(p, 'q540'); ok(size(f) === '540,960', '成片尺寸 ' + size(f)); ok(await p.evaluate(() => !!HLApp.S.title.text && HLApp.S.subs.length > 20), '標題和字幕都有'); ok(!errs.length, '沒有錯誤 ' + errs.join('｜')); await b.close();
  // 手動按「匯出」時也一樣
  const o = await open(); await o.p.setInputFiles('#file', flat(60)); await o.p.waitForFunction(() => HLApp.vtotal > 59); await o.p.evaluate(() => { HLApp.S.q = 720; HLApp.S.qPicked = true; const V = window.VideoFrame; window.VideoFrame = new Proxy(V, { construct(t, a) { const e = performance.now() + 110; while (performance.now() < e); return new t(...a); } }); });
  await o.p.click('#exportBtn'); await o.p.waitForSelector('#expSlow:not([hidden])', { timeout: 60000 }); const t3 = await o.p.textContent('#expSlow'); ok(/匯出 720p 大約要 \d 分.*改用 540p 大約/.test(t3.replace(/\s+/g, ' ')), '匯出視窗：' + t3.trim().replace(/\s+/g, ' '));
  await o.p.click('#exp720'); await o.p.waitForFunction(() => HLApp.job?.state === 'run' && HLApp.job.W === 540, null, { timeout: 20000 }); ok(true, '按下去改用 540p 重新匯出'); await o.p.evaluate(() => HLApp.job.cancel()); ok(!o.errs.length, '沒有錯誤 ' + o.errs.join('｜')); await o.b.close();
});
