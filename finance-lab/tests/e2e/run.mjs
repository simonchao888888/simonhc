// 瀏覽器端測試：桌面與手機截圖、可及性基本檢查、試算工具互動、主控台錯誤、內部連結
// 用法：先 `npx serve`/python 啟動 dist 於 BASE，然後 node tests/e2e/run.mjs
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:4399';
const OUT = new URL('../screenshots/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const PAGES = ['/', '/learn/', '/learn/mortgage/', '/articles/mortgage-basics/', '/policy/fed/', '/policy/cbc/', '/policy/fsc/', '/daily/', '/data/', '/calendar/', '/glossary/', '/tools/', '/tools/mortgage/', '/tools/loan-cost/', '/tools/pledge/', '/tools/cashflow/', '/tools/grace/', '/tools/compound/', '/tools/inflation/', '/tools/rate-stress/', '/newsletter/', '/newsletter/archive/', '/newsletter/preferences/', '/newsletter/unsubscribe/', '/guides/', '/about/', '/sources/', '/editorial/', '/privacy/', '/disclaimer/', '/report/', '/admin/', '/admin/setup/', '/search/', '/topics/', '/topics/realestate/', '/topics/bonds/', '/topics/stocks/', '/topics/policy/', '/credits/', '/admin/media/', '/newsletter/2026-12-08/'];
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
  if (vp === 'mobile') { await page.goto(BASE + '/'); await page.click('.menu-btn'); check('mobile 選單可展開', await page.isVisible('#nav a[href="/bank-vip/"]')); await page.screenshot({ path: `${OUT}mobile_menu.png` }); }
  await ctx.close();
}
// 訂閱表單：寄信服務尚未開放時顯示「即將開放」並停用；開放時維持可填寫
for (const open of [false, true]) {
  const c = await browser.newContext(); const pg = await c.newPage();
  await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  await c.route('**/api/health', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, features: { subscribe: open, report: open, crm: open } }) }));
  await pg.goto(BASE + '/'); await pg.waitForTimeout(300);
  const f = 'form[data-source=home-v9]';
  const disabled = await pg.isDisabled(`${f} input[name=email]`), btn = (await pg.textContent(`${f} button`)).trim();
  if (open) check('寄信服務開放時：訂閱表單可填寫', !disabled && btn !== '即將開放', btn);
  else check('名單服務未設定時：訂閱表單顯示即將開放並停用', disabled && btn === '即將開放' && /即將開放/.test(await pg.textContent(`${f} .msg`)), btn);
  await c.close();
}
// V5.1 圖片與首屏：同頁不重複、寬高齊全（不位移）、主視覺優先載入、每張照片都在授權清單、搜尋與訂閱在第一屏
{
  const credits = await (await fetch(BASE + '/credits/')).text();
  for (const [vp, size] of [['desktop', { width: 1440, height: 900 }], ['tablet', { width: 834, height: 1112 }], ['mobile', { width: 390, height: 844 }]]) {
    const c = await browser.newContext({ viewport: size, isMobile: vp === 'mobile' }); const pg = await c.newPage();
    await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, body: '' }));
    for (const path of ['/', '/topics/realestate/', '/articles/mortgage-basics/', '/daily/']) {
      await pg.goto(BASE + path, { waitUntil: 'load' });
      const m = await pg.evaluate(() => {
        const imgs = [...document.querySelectorAll('main img[data-asset]')];
        const ids = imgs.map((i) => i.dataset.asset);
        const hero = document.querySelector('.v9-hero img, .hero2 img');
        const pos = (sel) => { const e = document.querySelector(sel); return e ? e.getBoundingClientRect().bottom + scrollY : null; };
        let gap = Infinity; const last = new Map(); ids.forEach((id, i) => { if (id.startsWith('brand-')) return; if (last.has(id)) gap = Math.min(gap, i - last.get(id)); last.set(id, i); });
        return { n: imgs.length, dup: ids.length - new Set(ids).size, gap, noSize: imgs.filter((i) => !i.getAttribute('width') || !i.getAttribute('height')).length,
          ids: [...new Set(ids)], heroPri: hero ? hero.getAttribute('fetchpriority') === 'high' && hero.getAttribute('loading') === 'eager' : null,
          search: pos('.v9-hero .v9-search, .hero2 .search'), sub: pos('form.subform'), vh: innerHeight };
      });
      if (path === '/') check(`${vp} 首頁有圖片且完全不重複`, m.n > 0 && m.dup === 0, `${m.n} 張、重複 ${m.dup}`);
      else check(`${vp} ${path} 有圖片；圖片只用配對 80 分以上的候選，候選用完才循環且相鄰不重複（V5.3：準確優先於變化，間隔 ≥ 2；品牌分類插圖不計）`, m.n > 0 && (m.dup === 0 || m.gap >= 2), `${m.n} 張、重複 ${m.dup}、最近間隔 ${m.gap}`);
      check(`${vp} ${path} 圖片皆標寬高（不位移）`, m.noSize === 0, String(m.noSize));
      const unlisted = m.ids.filter((id) => !id.startsWith('brand-') && !credits.includes(`id="${id}"`));
      check(`${vp} ${path} 照片皆列於圖片來源與授權頁`, unlisted.length === 0, unlisted.join(','));
      if (path === '/') {
        check(`${vp} 首頁主視覺優先載入`, m.heroPri === true);
        check(`${vp} 首頁搜尋在第一屏、週報訂閱在首頁（V9.2 依 demo.html 母版移至第十二區）`, m.search !== null && m.sub !== null && m.search <= m.vh, `搜尋 ${Math.round(m.search)}、訂閱 ${Math.round(m.sub)}、視窗 ${m.vh}`);
      }
    }
    await c.close();
  }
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
