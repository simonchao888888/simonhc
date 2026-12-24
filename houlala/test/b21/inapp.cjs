/* 在 LINE、Instagram、Facebook 裡面打開網頁：成片可能存不到手機，要在選影片之前就先提醒，並給一個能按的做法；一般瀏覽器不可以出現這個提醒 */
const { open, ok, main, flat } = require('./lib.cjs');
const UA = {
  LINE: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/15.2.0',
  Instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 390.0.0.0',
  Facebook: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/500.0.0.0;]',
  '其他 App': 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36',
};
const PLAIN = { 'iPhone Safari': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1', 'iPhone Chrome': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1', 'Android Chrome': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', '三星瀏覽器': 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36' };
const go = (ua, url = '') => open({ phone: true, url, init: `Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => ${JSON.stringify(ua)} });` });
main(async () => {
  for (const [n, ua] of Object.entries(PLAIN)) { const { b, p, errs } = await go(ua); ok(!(await p.isVisible('#inApp')) && !errs.length, `${n} 不出現提醒 ${errs.join('｜')}`); await b.close(); }
  for (const [n, ua] of Object.entries(UA)) {
    const { b, ctx, p, errs } = await go(ua, '?perf=1'); let chooser = 0; p.on('filechooser', () => chooser++); await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {}); await p.setViewportSize({ width: 390, height: 664 }); // App 裡面的瀏覽器上下都有工具列，畫面比較矮
    const t = await p.textContent('#inApp p'), box = await p.evaluate(() => [...document.querySelectorAll('#inAppBtn, #empty > .btn')].map((e) => { const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [Math.round(r.top), Math.round(r.bottom), r.height >= 44, !!hit && (e.contains(hit) || !!hit.closest('#empty'))]; }));
    ok(await p.isVisible('#inApp') && t.includes(n) && box.length === 2 && box.every((x) => x[0] >= 0 && x[1] <= 664 && x[2] && x[3]), `${n}：先提醒「${t}」，兩個按鈕都看得到、按得到 ${JSON.stringify(box)}`);
    if (n === 'LINE') { const [req] = await Promise.all([p.waitForRequest((r) => r.isNavigationRequest()), p.click('#inAppBtn')]), u = new URL(req.url()); ok(u.searchParams.get('openExternalBrowser') === '1' && u.searchParams.get('perf') === '1' && u.pathname === '/app/' && !chooser, `按一下就改用手機瀏覽器開同一頁 ${u.search}`); }
    else { await p.click('#inAppBtn'); await p.waitForTimeout(300); const c = await p.evaluate(() => navigator.clipboard.readText()), want = /iPhone/.test(ua) ? 'Safari' : 'Chrome'; ok(c === p.url() && t.includes(want) && !chooser, `按一下就複製網址（貼到 ${want}），不會跳出選影片 ${c.replace(/^https?:\/\/[^/]+/, '')}`); }
    if (n === 'Facebook') { // 還是照做：能剪、能匯出；按下載時再提醒一次
      await p.setInputFiles('#file', flat(4)); await p.waitForFunction(() => HLApp.vtotal > 3.5); await p.evaluate(async () => { HLApp.S.auto = { done: 1 }; HLApp.setTab('auto'); HLAuto.refresh(); await HLApp.exportJob(240); HLAuto.refresh(); }); await p.waitForFunction(() => HLApp.jobFresh() && document.querySelector('#auGet').offsetParent); await p.evaluate(() => { navigator.canShare = undefined; document.querySelector('#auGet').click(); }); await p.waitForTimeout(400);
      const m = await p.evaluate(() => [...document.querySelectorAll('.toast, #toast, [role=status], [role=alert]')].map((e) => e.textContent).join('｜')); ok(/如果沒有開始下載.*Facebook/.test(m), `按下載時再提醒 ${m.slice(0, 120)}`);
    }
    ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
  }
});
