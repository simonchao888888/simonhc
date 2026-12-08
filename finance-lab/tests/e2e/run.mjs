// 瀏覽器端測試：桌面與手機截圖、可及性基本檢查、試算工具互動、主控台錯誤、內部連結
// 用法：先 `npx serve`/python 啟動 dist 於 BASE，然後 node tests/e2e/run.mjs
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:4399';
const OUT = new URL('../screenshots/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const PAGES = ['/', '/learn/', '/learn/mortgage/', '/articles/mortgage-basics/', '/policy/fed/', '/policy/cbc/', '/policy/fsc/', '/daily/', '/data/', '/calendar/', '/glossary/', '/tools/', '/tools/mortgage/', '/tools/loan-cost/', '/tools/pledge/', '/tools/cashflow/', '/tools/grace/', '/tools/compound/', '/tools/inflation/', '/tools/rate-stress/', '/newsletter/', '/newsletter/archive/', '/newsletter/preferences/', '/newsletter/unsubscribe/', '/guides/', '/about/', '/sources/', '/editorial/', '/privacy/', '/disclaimer/', '/report/', '/admin/', '/admin/setup/', '/search/'];
const SHOTS = new Set(['/', '/articles/mortgage-basics/', '/data/', '/tools/mortgage/', '/newsletter/', '/policy/cbc/', '/admin/', '/learn/']);
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const res = []; let fail = 0;
const check = (name, ok, info = '') => { res.push({ name, ok, info }); if (!ok) { fail++; console.log('FAIL', name, info); } };
for (const [vp, size] of [['desktop', { width: 1366, height: 900 }], ['mobile', { width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 }]]) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: !!size.isMobile, deviceScaleFactor: size.deviceScaleFactor || 1, locale: 'zh-TW' });
  // 外部字型與 API 在測試環境不可用：攔截後回空，避免誤判
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  for (const p of PAGES) {
    const page = await ctx.newPage(); const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|api\//.test(m.text())) errors.push(m.text()); });
    const r = await page.goto(BASE + p, { waitUntil: 'load' });
    await page.waitForTimeout(150); // 讓延遲載入的元件（Pagefind）完成初始化
    check(`${vp} ${p} 200`, r.status() === 200, String(r.status()));
    check(`${vp} ${p} 無 JS 錯誤`, errors.length === 0, errors.join(' | ').slice(0, 200));
    const a11y = await page.evaluate(() => {
      const imgs = [...document.images].filter((i) => !i.alt).length;
      const h1 = document.querySelectorAll('h1').length;
      const lang = document.documentElement.lang;
      const unlabeled = [...document.querySelectorAll('input:not([type=hidden]):not(.hp),select,textarea')].filter((el) => !(el.id && document.querySelector(`label[for="${el.id}"]`)) && !el.getAttribute('aria-label') && !el.closest('label')).length;
      const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
      const canonical = !!document.querySelector('link[rel=canonical]');
      return { imgs, h1, lang, unlabeled, overflow, canonical };
    });
    check(`${vp} ${p} 圖片皆有 alt`, a11y.imgs === 0);
    check(`${vp} ${p} 單一 h1`, a11y.h1 === 1, String(a11y.h1));
    check(`${vp} ${p} 表單欄位皆有標籤`, a11y.unlabeled === 0, String(a11y.unlabeled));
    check(`${vp} ${p} 無水平捲動`, !a11y.overflow);
    check(`${vp} ${p} canonical`, a11y.canonical);
    if (SHOTS.has(p)) await page.screenshot({ path: `${OUT}${vp}${p.replace(/\//g, '_') || '_home'}.png`, fullPage: vp === 'mobile' ? false : true });
    await page.close();
  }
  // 試算工具互動：改輸入後結果更新
  const page = await ctx.newPage();
  await page.goto(BASE + '/tools/mortgage/');
  const before = await page.textContent('.result .big');
  await page.fill('#rate', '3'); await page.waitForTimeout(100);
  const after = await page.textContent('.result .big');
  check(`${vp} 房貸試算器即時更新`, before !== after && /元/.test(after), `${before} → ${after}`);
  check(`${vp} 房貸試算 1000 萬 3% 30 年 ≈ 42,160`, /42,160/.test(after), after);
  await page.fill('#years', '0'); await page.waitForTimeout(100);
  check(`${vp} 試算器邊界值顯示錯誤訊息`, /年限/.test(await page.textContent('.result')));
  // 財務資料不得送出網路請求
  let leaked = false; page.on('request', (r) => { if (!r.url().startsWith(BASE)) leaked = true; });
  await page.fill('#years', '20'); await page.waitForTimeout(200);
  check(`${vp} 試算器不發送任何外部請求`, !leaked);
  // 文章閱讀模式
  await page.goto(BASE + '/articles/mortgage-basics/');
  await page.click('button[data-m=m30]');
  check(`${vp} 30 秒模式隱藏正文`, await page.isHidden('.prose .body'));
  await page.click('button[data-m=adv]');
  check(`${vp} 進階模式顯示進階學習`, await page.isVisible('.prose .adv'));
  await page.click('button[data-m=m3]');
  check(`${vp} 3 分鐘模式隱藏進階學習`, await page.isHidden('.prose .adv'));
  if (vp === 'mobile') { await page.goto(BASE + '/'); await page.click('.menu-btn'); check('mobile 選單可展開', await page.isVisible('#nav a[href="/learn/"]')); await page.screenshot({ path: `${OUT}mobile_menu.png` }); }
  await ctx.close();
}
// 訂閱表單：寄信服務尚未開放時顯示「即將開放」並停用；開放時維持可填寫
for (const open of [false, true]) {
  const c = await browser.newContext(); const pg = await c.newPage();
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  await c.route('**/api/health', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, features: { subscribe: open, report: open } }) }));
  await pg.goto(BASE + '/'); await pg.waitForTimeout(300);
  const f = 'form[data-source=home-hero]';
  const disabled = await pg.isDisabled(`${f} input[name=email]`), btn = (await pg.textContent(`${f} button`)).trim();
  if (open) check('寄信服務開放時：訂閱表單可填寫', !disabled && btn !== '即將開放', btn);
  else check('寄信服務未開放時：訂閱表單顯示即將開放並停用', disabled && btn === '即將開放' && /即將開放/.test(await pg.textContent(`${f} .msg`)), btn);
  await c.close();
}
// 內部連結檢查
const ctx = await browser.newContext(); const page = await ctx.newPage();
const seen = new Set(), broken = [];
for (const p of PAGES) {
  await page.goto(BASE + p);
  for (const h of await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href').split('#')[0].split('?')[0]))) {
    if (seen.has(h) || h.startsWith('/api/')) continue; seen.add(h);
    const r = await page.request.get(BASE + h); if (r.status() >= 400) broken.push(`${p} → ${h} (${r.status()})`);
  }
}
check(`內部連結（${seen.size} 個）全部有效`, broken.length === 0, broken.join(', '));
await browser.close();
writeFileSync(new URL('../e2e-result.json', import.meta.url), JSON.stringify({ at: new Date().toISOString(), total: res.length, failed: fail, results: res }, null, 1));
console.log(`\n${res.length - fail}/${res.length} passed`);
process.exit(fail ? 1 : 0);
