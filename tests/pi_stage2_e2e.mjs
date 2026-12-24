// 被動收入研究所：首頁、導覽與四個入口的瀏覽器實測。用法同 pi_stage1_e2e.mjs（可加網址測正式站）。
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { limitNet, net } from './e2e-net.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const ORIGIN = (process.argv[2] || 'http://localhost:8790').replace(/\/$/, ''), BASE = ORIGIN + '/passive-income/';
const br = await chromium.launch(), fails = [], errs = [];
const check = (ok, msg) => { if (ok) console.log('✓', msg); else fails.push(msg); };
const b = { newPage: async (o) => { const ctx = await br.newContext(o);
  await limitNet(ctx, ORIGIN); // 不把測試點擊送進正式統計或名單
  return ctx.newPage(); } };
const m = await b.newPage({ viewport: { width: 390, height: 844 } }); m.on('pageerror', (e) => errs.push(e.message));
await m.goto(BASE); await m.waitForTimeout(500);
const H = await m.evaluate(() => document.documentElement.scrollHeight / innerHeight);
check(H <= 8, `手機首頁 ${H.toFixed(1)} 個螢幕（上限 8）`);
check(await m.$eval('.hero .btn', (e) => e.getBoundingClientRect().bottom < innerHeight && e.textContent.includes('60 秒算我的現金流')), '健檢按鈕在手機第 1 個螢幕');
check(await m.locator('main > section').count() === 6, '首頁只有 6 個區塊');
check(await m.locator('.hero .btn').count() === 1, '主視覺只有一個按鈕');
check(!/0\s*篇經 Simon/.test(await m.textContent('main')), '首頁不再用大字顯示 0 篇審核');
check(await m.locator('#lead-newsletter .chip:visible').count() === 4, '訂閱興趣只問 4 個');
check(await m.locator('#lead-newsletter input[name=marketing]').isChecked() === false, '訂閱同意沒有預先勾選');
await m.click('[data-open-menu]'); check(await m.locator('#pi-drawer nav').first().locator('a').count() === 5, '手機選單主導覽 5 項');
const s = m.locator('.pfg').first(); await m.keyboard.press('Escape'); await s.locator('summary').click(); check(await s.locator('a').first().isVisible(), '手機頁尾可以展開');
for (const w of [390, 768, 1024, 1280, 1920]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } }); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(BASE);
  check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `首頁寬 ${w} 沒有橫向溢出`);
  if (w >= 1280) { const t = await p.locator('.ph-nav a').allInnerTexts(); check(t.join('｜') === '收入比較｜我的資產｜試算工具｜研究案例｜週報', '導覽 5 項：' + t.join('｜')); }
  await p.close();
}
const p = await b.newPage({ viewport: { width: 1280, height: 900 } }); p.on('pageerror', (e) => errs.push(e.message));
// 資料另外載入的頁面，網路慢時也要等得到（最多 20 秒）；等不到就讓後面的檢查失敗
const until = (fn) => p.waitForFunction(fn, null, { timeout: 20000 }).catch(() => {});
await p.goto(BASE);
const rows = await p.$$eval('.c5r', (r) => r.map((x) => x.textContent.replace(/\s+/g, ' ')));
check(rows.length === 5 && rows.every((r) => /[\d,]+ 元/.test(r) && r.includes('最壞') && r.includes('時間')), '比較區 5 項都有現金流、最壞情況與時間');
// 四個入口：第 1 次點擊到頁面，第 2 次以內看到答案
const go = async (t, url, act, sel) => { await p.goto(BASE); await p.locator('.door', { hasText: t }).click(); await p.waitForURL('**' + url); if (act) await p.locator(act).first().click(); await p.waitForTimeout(400); check(await p.locator(sel).first().isVisible(), `入口「${t}」2 次點擊內有答案`); };
await go('我有一筆錢', '/checkup/', '#ck button[type=submit]', '#ck-out');
await go('我有房子', '/landlord/', '#ll button[type=submit]', '#ll-out');
await go('我在比較', '/million/', null, '#mtable tbody tr');
await go('銀行推薦', '/fcn/', null, 'main h1');
check(await p.evaluate(() => document.querySelector('main').innerText.includes('虧')), 'FCN 頁說明什麼時候會虧');
// 訂閱：沒勾同意不能送出（不會真的送出名單）
await p.goto(BASE + 'newsletter/'); await p.fill('#lead-newsletter input[name=email]', 'test@example.com'); await p.click('#lead-newsletter button[type=submit]'); await p.waitForTimeout(300);
check((await p.textContent('#lead-newsletter .msg')).includes('請勾選訂閱同意'), '訂閱：沒勾同意不會送出');
if (!/localhost/.test(ORIGIN)) { // 正式站：名單服務要活著、能收名單（只讀狀態，不送資料）
  const j = await fetch('https://finance.simonhc.com/api/crm/status').then((r) => r.json()).catch((e) => ({ err: String(e) }));
  check(j.ok === true && j.lead_capture === true, `名單服務正常（寄信服務${j.email_ready ? '已開通' : '未開通'}，週報狀態 ${j.weekly ?? j.err}）`);
}
await p.goto(BASE + 'sources/'); await p.fill('#sq', '國稅局'); await until(() => /符合 \d+ 筆/.test(document.querySelector('#sc').textContent)); check(await p.locator('#st tbody tr').count() > 0, '來源頁可以搜尋');
await p.goto(BASE + 'global/'); await p.selectOption('[data-f=country]', { index: 1 }); await until(() => /符合 \d+ 筆/.test(document.querySelector('[data-count]').textContent)); check(/符合 \d+ 筆/.test(await p.textContent('[data-count]')) && await p.locator('.gcase:visible').count() > 0, '國際案例可以篩選');
await p.selectOption('[data-f=country]', ''); await until(() => /顯示 20／/.test(document.querySelector('[data-count]').textContent)); check(await p.locator('.gcase:visible').count() === 20, '取消篩選後回到 20 筆');
await p.locator('.gfold summary').first().click(); await until(() => document.querySelector('.gfold table')); check(await p.locator('.gfold table').first().isVisible(), '國際比較表可以展開');
await p.goto(BASE + 'sources/'); await p.click('#sm'); await until(() => document.querySelectorAll('#st tbody tr').length > 40); check(await p.locator('#st tbody tr').count() === 140, '來源頁可以顯示更多');
await p.goto(BASE + 'simulator/?id=twd-deposit'); await until(() => document.querySelector('#out').textContent.trim()); check((await p.textContent('#out')).includes('1.8 萬'), '模擬器載入研究情境');
await m.goto(BASE + 'guide/full/'); check(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '手冊完整版手機沒有橫向溢出');
await m.goto(BASE + 'million/'); await m.waitForTimeout(300); check(await m.$eval('#mchart svg', (x) => 12.5 * x.getBoundingClientRect().width / x.viewBox.baseVal.width >= 11), '百萬本金圖在手機上字夠大');
for (const u of ['fcn/', 'simulator/', 'insights/', 'landlord/', 'fire/', 'goal/', 'scale/', 'high-dividend-etf/']) for (const w of [390, 768, 1024, 1280, 1600]) {
  await p.setViewportSize({ width: w, height: 900 }); await p.goto(BASE + u); await p.waitForTimeout(120);
  const bad = await p.$$eval('.kpis,.corem,.std4,.stats', (gs) => gs.filter((g) => g.offsetHeight && getComputedStyle(g).backgroundColor !== 'rgba(0, 0, 0, 0)' && getComputedStyle(g).backgroundColor !== 'rgb(255, 255, 255)').filter((g) => { const a = g.clientWidth * g.clientHeight, c = [...g.children].reduce((s, x) => s + x.offsetWidth * x.offsetHeight, 0); return 1 - c / a > 0.05; }).length);
  if (bad) fails.push(`${u} 寬 ${w} 有 ${bad} 組指標卡留灰格`);
}
console.log('✓ 指標卡灰格掃描 8 頁 × 5 種寬度');
{ // 手機圖標籤不能被切到（切掉「非」字會把高收益債看成投資等級債）；表格第一欄不能一字一行
  await m.goto(BASE + 'million/'); await m.waitForSelector('#mchart svg');
  check(await m.$eval('#mchart svg', (x) => { const l = x.getBoundingClientRect().left; return [...x.querySelectorAll('text')].every((t) => t.getBoundingClientRect().left >= l - 0.5); }), '百萬本金圖在手機上標籤沒有被切字');
  for (const u of ['guide/', 'guide/full/', 'market/', 'high-dividend-etf/']) { await m.goto(BASE + u); check(await m.$$eval('.pi-tw table.t tr > :first-child', (c) => c.filter((x) => x.offsetWidth && x.colSpan === 1).every((x) => x.offsetWidth >= 60)), `${u} 手機表格第一欄夠寬`); }
  await p.goto(BASE + 'compare/?ids=twd-deposit,reits'); await until(() => document.querySelector('main').textContent.includes('稅後淨現金流')); check((await p.textContent('main')).includes('稅後淨現金流'), '比較頁載入資料');
}
check(!errs.length, '沒有 JS 錯誤' + (errs[0] ? '：' + errs[0] : ''));
await br.close();
console.log(`向受測網站發出 ${net.sent} 次請求（省下 ${net.saved} 次重複下載）`);
assert.deepEqual(fails, [], '\n' + fails.join('\n')); console.log('pi_stage2_e2e：全部通過');
