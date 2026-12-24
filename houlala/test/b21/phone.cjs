// 手機版面：預覽夠大、模板一打開就看得到、面板可收合／拉高、放大預覽、沒有跑版。SHOT=資料夾 時順便截圖
const { ok, main, open, speechVideo } = require('./lib.cjs'), sh = process.env.SHOT;
main(async () => {
  const v = speechVideo('house60');
  for (const [w, h] of [[390, 664], [375, 553], [360, 640], [390, 844], [768, 1024]]) {
    const { b, p, errs } = await open({ w, h }), n = `${w}×${h} `, shot = (x) => sh && p.screenshot({ path: `${sh}/${w}x${h}-${x}.png` });
    const g = () => p.evaluate(() => { const r = (s) => { const q = document.querySelector(s).getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height, b: q.bottom }; }; return { cv: r('#cv'), st: r('#stage'), pa: r('#panel'), tb: r('#tabs'), tp: r('#tpls .tpl b'), al: r('#tplAll'), app: document.querySelector('.app').scrollHeight, sw: document.documentElement.scrollWidth }; });
    const fits = (r) => r.cv.y >= r.st.y - 1 && r.cv.b <= r.st.b + 1 && r.sw <= w;
    await p.setInputFiles('#file', v); await p.waitForFunction(() => HLApp.vtotal > 1, null, { timeout: 20000 }); await p.click('.tab[data-t="tpl"]'); await p.waitForTimeout(400);
    let r = await g(); const mid = r.cv.h; await shot('tpl');
    ok(mid >= h * (h < 600 ? .3 : .36) && fits(r), n + `預覽高 ${mid.toFixed(0)}（佔 ${(mid / h * 100).toFixed(0)}%）`); ok(r.tb.b <= h + .5 && r.tb.h >= 44, n + `底部選單完整（到 ${r.tb.b.toFixed(0)}）`);
    ok(r.tp.b - 6 <= r.tb.y, n + '一打開模板分頁就看得到模板和名稱');
    await p.click('#tpls .tpl >> nth=1'); ok(await p.evaluate(() => !!document.querySelectorAll('#tpls .tpl')[1].classList.contains('on')), n + '點模板會套用'); await p.evaluate(() => { document.querySelector('#panel').scrollTop = 0; }); r = await g(); ok(r.tp.b - 6 <= r.tb.y, n + '套用後模板還在畫面上');
    await p.evaluate(() => document.querySelector('#tplAll').click()); await p.waitForTimeout(400); r = await g(); await shot('tall'); ok(r.pa.h > h * .4 && r.tb.b <= h + .5 && fits(r), n + `展開後面板高 ${r.pa.h.toFixed(0)}，預覽高 ${r.cv.h.toFixed(0)}`); await p.click('#tplAll'); await p.waitForTimeout(300);
    const drag = async (dy) => { const q = await p.locator('#panelHandle').boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x, y + dy, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400); return (await g()).pa.h; };
    const a = await drag(-60), c = await drag(60), d = await drag(60); ok(a > c && c > 100 && d < 30, n + `拖把手換高度 ${a.toFixed(0)}→${c.toFixed(0)}→${d.toFixed(0)}`);
    await p.click('.tab[data-t="tpl"]'); await p.waitForTimeout(400); ok((await g()).pa.h > 100, n + '收合後點分頁會打開');
    await p.click('#sizeBtn'); await p.waitForTimeout(300); r = await g(); await shot('big'); ok(r.cv.h > mid * 1.5 && fits(r) && await p.isVisible('#playBtn'), n + `放大後預覽高 ${r.cv.h.toFixed(0)}`); await p.click('#sizeBtn'); await p.waitForTimeout(300); ok(Math.abs((await g()).cv.h - mid) < 3, n + '可以縮回');
    for (const t of ['clips', 'wm']) { await p.evaluate((t) => HLApp.setTab(t), t); ok(await p.evaluate(() => { const c = document.querySelector('.ctl'); return c.offsetHeight < 60 && c.scrollWidth <= innerWidth; }), n + `播放列一行（${t}）`); }
    ok(await p.evaluate(() => ['auto', 'sub', 'clips'].every((t) => { HLApp.setTab(t); const h = document.querySelector('#panelHandle').getBoundingClientRect(), q = [...document.querySelectorAll(`[data-p="${t}"] button`)].find((x) => x.offsetParent); return !q || q.getBoundingClientRect().top >= h.bottom - 10; })), n + '把手不會蓋到按鈕');
    for (const t of ['auto', 'sub', 'wm']) { await p.evaluate((t) => HLApp.setTab(t), t); await p.waitForTimeout(200); await shot(t); }
    ok(!errs.length, n + '沒有程式錯誤 ' + errs.join('|')); await b.close();
  }
  const { b, p } = await open({ w: 1440, h: 900 }); await p.setInputFiles('#file', v); await p.waitForFunction(() => HLApp.vtotal > 1); await p.evaluate(() => HLApp.setTab('tpl')); ok(!await p.isVisible('#sizeBtn') && !await p.isVisible('#tplAll') && await p.evaluate(() => getComputedStyle(document.querySelector('#tpls')).display === 'grid'), '電腦版不變'); if (sh) await p.screenshot({ path: sh + '/desk.png' }); await b.close();
});
