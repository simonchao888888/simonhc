// B2 A04（介面操作）／A07 專案：區間刪除 → 匯出驗證 → 復原回 30 秒 → 重新整理後從「最近的專案」開啟 → 刪除專案
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8791', FIX = path.join(__dirname, 'fixtures', 't30.mp4');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const boot = async () => { await p.evaluate(() => HL.ready); await p.evaluate(() => { HL.cfg.openAccess = true; HL.isPro = () => true; HLAuto.imported = ({ later }) => later(); }); }; // 這裡測手動剪輯：不讓一鍵成片自動開始
  await p.goto(BASE + '/app/'); await boot();
  await p.setInputFiles('#file', FIX); await p.waitForFunction(() => window.__hl.total > 29, null, { timeout: 30000 });
  // 用時間軸工具刪除 5–10 秒與 20–23 秒（先刪後面那段，前段的時間才不會位移）
  const cut = async (a, b) => { await p.evaluate((a) => window.__hl.seek(a), a); await p.waitForTimeout(150); await p.click('#tlIn'); await p.evaluate((b) => window.__hl.seek(b), b); await p.waitForTimeout(150); await p.click('#tlOut'); await p.click('#tlDel'); await p.waitForTimeout(200); };
  await cut(20, 23); await cut(5, 10);
  const t1 = await p.evaluate(() => window.__hl.total); ok(Math.abs(t1 - 22) < .05, `區間刪除後 ${t1.toFixed(2)} 秒（應 22）`);
  // 復原兩次回到 30 秒，再重做兩次
  await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); await p.waitForTimeout(200);
  const t2 = await p.evaluate(() => window.__hl.total); ok(Math.abs(t2 - 30) < .05, `復原後 ${t2.toFixed(2)} 秒（應 30）`);
  await p.keyboard.press('Control+Shift+z'); await p.keyboard.press('Control+Shift+z'); await p.waitForTimeout(200);
  const t3 = await p.evaluate(() => window.__hl.total); ok(Math.abs(t3 - 22) < .05, `重做後 ${t3.toFixed(2)} 秒（應 22）`);
  await p.fill('#projName', 'B2 測試專案');
  // 等影片備份與專案儲存
  await p.waitForFunction(() => /已自動儲存/.test(document.querySelector('#saveStat').textContent), null, { timeout: 30000 }); await p.waitForTimeout(1500);
  // 重新整理：從最近的專案開啟
  await p.reload(); await boot(); await p.waitForSelector('#recent .rc', { timeout: 10000 });
  const name = await p.textContent('#recent .rc b'); ok(name === 'B2 測試專案', `最近的專案列出「${name}」`);
  await p.click('#recent .rc [data-a=open]'); await p.waitForFunction(() => window.__hl.total > 1, null, { timeout: 30000 });
  const t4 = await p.evaluate(() => window.__hl.total); ok(Math.abs(t4 - 22) < .05, `重新開啟後 ${t4.toFixed(2)} 秒（剪輯保留）`);
  // 刪除專案
  p.once('dialog', (d) => d.accept()); await p.click('#newBtn'); await p.waitForSelector('#recent .rc');
  p.once('dialog', (d) => d.accept()); await p.click('#recent .rc [data-a=del]'); await p.waitForTimeout(800);
  const left = await p.evaluate(async () => (await HLP.list()).length); ok(left === 0, `刪除專案後剩 ${left} 個`);
  const files = await p.evaluate(async () => { try { const r = await navigator.storage.getDirectory(); const d = await r.getDirectoryHandle('projects'); let n = 0; for await (const _ of d.entries()) n++; return n; } catch (e) { return 0; } });
  ok(files === 0, `影片複本已清除（剩 ${files} 個資料夾）`);
  ok(!errs.length, '沒有頁面錯誤 ' + JSON.stringify(errs));
  await b.close();
})();
