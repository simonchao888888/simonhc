/* 工作期間保持螢幕亮著（手機自動鎖定會讓匯出中斷）：照 Safari 的規則，要先在「點一下」的當下取得同意；切到背景會被系統收回，回來要再要一次；做完要放掉 */
const { open, ok, main, speechVideo } = require('./lib.cjs');
const LOCK = () => {
  const L = (window.__wl = { held: 0, log: [], ok: false, low: false }); let hid = false; Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid });
  Object.defineProperty(Navigator.prototype, 'wakeLock', { configurable: true, get: () => ({ async request() { L.ok ||= !!navigator.userActivation?.isActive; if (!L.ok || L.low || hid) { L.log.push('拒絕'); throw new DOMException('Permission was denied', 'NotAllowedError'); } const w = new EventTarget(); let on = true; L.held++; L.log.push('要'); w.release = async () => { if (on) { on = false; L.held--; L.log.push('放'); L.cur.delete(w); w.dispatchEvent(new Event('release')); } }; L.cur.add(w); return w; } }) }); L.cur = new Set();
  window.__hide = (v) => { hid = v; if (v) for (const w of [...L.cur]) w.release(); document.dispatchEvent(new Event('visibilitychange')); };
};
main(async () => {
  const file = speechVideo('house60'), go = async (tap) => {
    const o = await open({ auto: true, fix: 'house60', phone: !tap, init: tap ? LOCK : `(${LOCK})(); Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' });` }), p = o.p; await o.ctx.route('**/api/analyze', (x) => x.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false}' })); await p.evaluate(() => { HLApp.S.q = 360; HLApp.S.qPicked = true; });
    if (tap) { const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#empty')]); await p.waitForFunction(() => __wl.ok); ok(await p.evaluate(() => __wl.held === 0 && __wl.log.join() === '要,放'), '點「選擇影片」時先取得同意，還沒開始工作就先放掉'); await p.waitForTimeout(6000); await fc.setFiles(file); } else { await p.evaluate(() => { __wl.low = true; }); await p.setInputFiles('#file', file); } return o;
  };
  const { b, p, errs } = await go(true); await p.waitForFunction(() => HLApp.asrBusy && __wl.held === 1, null, { timeout: 15000 }); ok(1, '選好影片（離剛才點一下超過 5 秒）就開始保持亮著');
  await p.waitForFunction(() => HLApp.job?.state === 'run' && HLApp.job.p > .02, null, { timeout: 40000 }); ok(await p.evaluate(() => __wl.held === 1), '匯出中保持亮著');
  const r = await p.evaluate(async () => { __hide(true); const a = __wl.held; await new Promise((x) => setTimeout(x, 2500)); const a2 = __wl.held; __hide(false); await new Promise((x) => setTimeout(x, 200)); return [a, a2, __wl.held, HLApp.job.state]; }); ok(r[0] === 0 && r[1] === 0 && r[2] === 1, '切到背景被系統收回，回來馬上再要一次 ' + JSON.stringify(r));
  await p.waitForFunction(() => HLApp.jobFresh(), null, { timeout: 60000 }); await p.waitForFunction(() => __wl.held === 0, null, { timeout: 6000 }).catch(() => {}); ok(await p.evaluate(() => __wl.held === 0), '做完就放掉'); ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
  // 低耗電模式會拒絕：照樣做得完，也不會一直重複要求
  const o = await go(false); await o.p.waitForFunction(() => HLApp.job?.state === 'run' && /偶爾點一下螢幕/.test(document.querySelector('#auGetInfo').textContent), null, { timeout: 40000 }); ok(1, '低耗電模式時提醒：' + await o.p.textContent('#auGetInfo')); await o.p.waitForFunction(() => HLApp.jobFresh(), null, { timeout: 90000 }); const l = await o.p.evaluate(() => __wl.log); ok(l.length && l.every((x) => x === '拒絕') && l.length < 9, `低耗電模式拒絕時照樣做完成片（要求 ${l.length} 次都被拒絕）`); ok(!o.errs.length, '沒有程式錯誤 ' + o.errs.join('｜')); await o.b.close();
});
