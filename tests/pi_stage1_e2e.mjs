// 被動收入研究所：瀏覽器實測（搜尋提示、健檢推薦、內部頁、研究頁與首頁數字）。
// 用法：npm run build 後，python3 -m http.server 8790 -d dist，再 node tests/pi_stage1_e2e.mjs [網址，預設 http://localhost:8790]
// 也可以直接對正式站跑：node tests/pi_stage1_e2e.mjs https://simonhc.com
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); // 全域安裝的 playwright（CommonJS 解析會讀 NODE_PATH）
import { scaleToCapital } from '../src/lib/pi-calc.mjs';
import { limitNet, net } from './e2e-net.mjs';
const BASE = (process.argv[2] || 'http://localhost:8790').replace(/\/$/, '') + '/passive-income/';
const browser = await chromium.launch();
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); else console.log('✓', msg); };
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
// 只放行受測網站：正式站實測時不可把測試點擊送進訪客與轉換統計，也不會送出名單
await limitNet(ctx, new URL(BASE).origin);
const page = await ctx.newPage();

// A. 搜尋提示
await page.goto(BASE + 'library/');
for (const [q, want] of [['定存', false], ['收租', false], ['0050', false], ['股票質押', true]]) {
  await page.fill('#q', q); await page.waitForTimeout(300);
  check((await page.locator('#finbanner').isVisible()) === want, `搜「${q}」${want ? '出現' : '不出現'}融資提示`);
}

// F、P. 健檢：10 組情境，推薦都要符合資金、時間、風險，最多 3 個，資料不足的不推薦
await page.goto(BASE + 'checkup/');
const data = JSON.parse(await page.locator('#ck-data').textContent());
const byId = Object.fromEntries(data.e.map((e) => [e.id, e]));
for (const bad of ['settlement-lending', 'repurchase-agreement', 'power-bank-kiosk-host']) check(!byId[bad], `健檢資料不含資料不足的「${bad}」`);
const HMAX = { 1: 2, 6: 10, 25: 40, 60: Infinity };
const CASES = [['200', '2', '6', 10000], ['200', '2', '1', 5000], ['30', '2', '1', 1000], ['75', '3', '6', 3000], ['600', '3', '25', 20000], ['1500', '5', '60', 50000], ['200', '5', '6', 8000], ['30', '5', '25', 30000], ['600', '2', '1', 15000], ['75', '3', '60', 100000], ['1500', '2', '6', 50000]];
for (const [cap, risk, hours, goal] of CASES) {
  await page.check(`input[name=cap][value="${cap}"]`); await page.check(`input[name=risk][value="${risk}"]`); await page.check(`input[name=hours][value="${hours}"]`);
  await page.fill('input[name=goal]', String(goal)); await page.click('#ck button[type=submit]'); await page.waitForTimeout(200);
  const ids = await page.$$eval('[data-o="ideas"] li a', (as) => as.map((a) => a.getAttribute('href').split('/').filter(Boolean).pop()));
  const reasons = await page.$$eval('[data-o="ideas"] li:not(.ck-high)', (ls) => ls.map((l) => l.textContent));
  const high = await page.locator('[data-o="ideas"] .ck-high').count(), need = goal * 12 / (+cap * 1e4), bestY = Math.max(0, ...ids.map((id) => scaleToCapital(byId[id].pm, +cap * 1e4).year / (+cap * 1e4)));
  const okAll = ids.every((id) => { const e = byId[id]; return e && e.r <= +risk && e.h <= HMAX[hours] && e.m != null && e.m <= +cap * 1e4; });
  check(ids.length <= 3 && okAll && reasons.every((t) => t.includes('為什麼適合你先研究') && t.includes('最壞情況')) && high === (need > bestY + 0.0001 ? 1 : 0),
    `健檢 ${cap} 萬／風險 ${risk}／時間 ${hours}／每月 ${goal}：${ids.length} 個方向${high ? '＋目標偏高說明' : ''}`);
}
check(await page.$eval('[data-o="ideas"] small', (x) => getComputedStyle(x).display) === 'block', '健檢方向的說明分行顯示');
const widths = await page.$$eval('#ck-out .kpis .kpi', (ks) => ks.map((k) => k.getBoundingClientRect().width));
const box = await page.$eval('#ck-out .kpis', (k) => k.getBoundingClientRect().width);
check(widths.length === 3 && widths.reduce((a, b) => a + b, 0) > box * 0.9, '健檢結果三張卡填滿整列，沒有灰色空白');

// 試算器四項卡在各寬度都填滿，沒有灰格
for (const w of [390, 768, 1024, 1280, 1920]) {
  await page.setViewportSize({ width: w, height: 900 }); await page.goto(BASE + 'co-living/');
  const gap = await page.$eval('.std4', (g) => { const a = g.clientWidth * g.clientHeight; return 1 - [...g.children].reduce((s, c) => s + c.offsetWidth * c.offsetHeight, 0) / a; });
  check(gap < 0.03, `試算器卡片寬 ${w} 沒有灰格`);
}
for (const w of [390, 768, 1280, 1440]) {
  await page.setViewportSize({ width: w, height: 900 });
  for (const [u, sel, act] of [['landlord/', '#ll-out .kpis', 'main form.ck button'], ['retirement/', '.corem', null], ['high-dividend-etf/', '.corem', null]]) {
    await page.goto(BASE + u); if (act) { await page.locator(act).first().click(); await page.waitForTimeout(200); }
    const g = await page.locator(sel).first().evaluate((x) => { const r = x.getBoundingClientRect(); return r.right - Math.max(...[...x.children].map((c) => c.getBoundingClientRect().right)) + (r.bottom - x.lastElementChild.getBoundingClientRect().bottom) + (r.right - x.lastElementChild.getBoundingClientRect().right); });
    check(g < 8, `${u} 寬 ${w} 的指標卡沒有空格`);
  }
}
await page.setViewportSize({ width: 1280, height: 900 });

// L. 內部頁
for (const p of ['studio/', 'dashboard/', 'admin/progress/', 'admin/images/']) {
  await page.goto(BASE + p);
  const t = await page.textContent('body');
  check(!/Facebook 貼文|資料不足，暫不發布|第 30 天 目標|圖片審核總覽：/.test(t) && /已移出公開網站/.test(t), `內部頁 ${p} 不公開內容`);
}

// B、C、O. 研究頁與首頁
await page.goto(BASE + 'twd-deposit/');
let t = await page.textContent('body');
check(!t.includes('敏感度矩陣'), '台幣定存沒有成本，不顯示成本敏感度');
await page.goto(BASE + 'high-dividend-etf/');
t = await page.textContent('body');
check(t.includes('另外領到、但不算進上面數字'), '高股息 ETF 價差與平準金另外列出');
for (const id of ['high-dividend-etf', 'government-bond', 'negotiable-cd', 'usd-deposit', 'excavator-rental', 'rooftop-solar', 'whole-unit-rental']) {
  await page.goto(BASE + id + '/');
  check(await page.locator('[data-scchart]').count() === 0 && await page.locator('#scen').count() === 1 && await page.locator('[data-rows] .r').count() > 0, `${id} 只有一套情境，試算器仍可用`);
}
await page.goto(BASE);
t = await page.innerHTML('body');
check(t.includes('1,521 元') && !t.includes('1,338 元'), '首頁定存每 100 萬每月 1,521 元（已扣 27 萬扣除額）');
check(!t.includes('5,202 元') && t.includes('1,984 元'), '首頁高股息 ETF 改用成分股股利（每月 1,984 元）');

check(/42\.02%/.test(t) && /[-−]17\.95%/.test(t) && t.includes('近一年連價格漲跌算進去'), '首頁直接列出近一年含息總報酬與跌價風險');
await page.goto(BASE + 'million/');
check(await page.locator('#mtable tbody tr').count() >= 20 && (await page.textContent('#mtable')).includes('-17.95%'), '百萬本金比較表可用，並列出含息總報酬');
// 全部研究頁：試算器一打開顯示的經濟淨收益，必須等於本頁收益試算（條件式商品除外）
{
  const { metrics, fmtMoney } = await import('../src/lib/pi-calc.mjs'); const fs = await import('node:fs');
  const entries = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/entries.json', import.meta.url)));
  const COND = new Set(['dual-currency-investment', 'principal-protected-note', 'convertible-bond', 'cash-secured-put', 'covered-call', 'fixed-coupon-note', 'equity-linked-note', 'autocallable-note', 'crypto-staking', 'crypto-lending', 'validator-node']);
  const bad = []; let n = 0; const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  for (const e of entries.filter((x) => x.scenario && !COND.has(x.id))) {
    const m = metrics(e); if (m.netPre == null) continue;
    await page.goto(BASE + e.id + '/', { waitUntil: 'domcontentloaded' });
    if (!await page.locator('.calc5').count()) continue; // 明確寫「不提供試算」的頁
    const v = await page.locator('[data-std] div', { hasText: '經濟淨收益（年）' }).locator('b').first().textContent({ timeout: 5000 }).catch(() => null);
    const want = (m.netAfter ?? m.netPre) - (m.depr || 0) - (m.priceLoss || 0); n++;
    const num = (x) => { const k = parseFloat(x.replace('−', '-').replace(/,/g, '')); return /億/.test(x) ? k * 1e8 : /萬/.test(x) ? k * 1e4 : k; };
    if (v == null || Math.abs(num(v) - num(fmtMoney(want))) > Math.max(25, Math.abs(want) * 0.02)) bad.push(`${e.id} 試算器 ${v}／研究頁 ${fmtMoney(want)}`);
  }
  check(bad.length === 0 && n > 150, `${n} 個研究頁的試算器與本頁結論相同${bad.length ? '：' + bad.slice(0, 8).join('、') : ''}`);
  check(errs.length === 0, `沒有 JS 錯誤${errs[0] ? '：' + errs[0] : ''}`);
}
await browser.close();
console.log(`向受測網站發出 ${net.sent} 次請求（省下 ${net.saved} 次重複下載）`);
assert.deepEqual(fails, [], '\n' + fails.join('\n'));
console.log('pi_stage1_e2e：全部通過');
