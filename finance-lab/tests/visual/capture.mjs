// 視覺驗收：桌面／平板／手機截圖＋頁面指標（圖片覆蓋、傳輸量、LCP、CLS、首屏核心功能位置）
// 用法：node tests/visual/capture.mjs <標籤 before|after> [BASE=http://localhost:4399]
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const label = process.argv[2] || 'after';
const BASE = process.argv[3] || 'http://localhost:4399';
const OUT = `tests/visual/${label}`;
mkdirSync(OUT, { recursive: true });
const PAGES = (process.env.PAGES || '/,/learn/mortgage/,/articles/mortgage-basics/,/daily/,/data/,/newsletter/,/topics/realestate/').split(',');
const VIEWS = { desktop: { width: 1440, height: 900 }, tablet: { width: 834, height: 1112 }, mobile: { width: 390, height: 844 } };

const browser = await chromium.launch();
const metrics = [];
for (const [vname, vp] of Object.entries(VIEWS)) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vname === 'mobile', hasTouch: vname !== 'desktop' });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  for (const path of PAGES) {
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      window.__lcp = 0; window.__cls = 0;
      new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.renderTime || e.loadTime || e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
    });
    const resp = await page.goto(BASE + path, { waitUntil: 'load' }).catch(() => null);
    if (!resp || resp.status() >= 400) { metrics.push({ view: vname, path, status: resp ? resp.status() : 0 }); await page.close(); continue; }
    await page.waitForTimeout(600);
    const name = `${vname}${path.replace(/\/$/, '').replace(/\//g, '_') || '_home'}`;
    await page.screenshot({ path: `${OUT}/${name}.png` });
    if (path === '/') await page.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true });
    const m = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('main img')];
      const shown = imgs.filter((i) => i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width >= 60);
      const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('loading') !== 'lazy').map((i) => i.currentSrc || i.src);
      const res = performance.getEntriesByType('resource');
      const nav = performance.getEntriesByType('navigation')[0];
      const bytes = res.reduce((n, r) => n + (r.transferSize || r.encodedBodySize || 0), 0) + (nav ? nav.transferSize || nav.encodedBodySize || 0 : 0);
      const imgBytes = res.filter((r) => r.initiatorType === 'img' || /\.(avif|webp|jpe?g|png|svg)(\?|$)/.test(r.name)).reduce((n, r) => n + (r.transferSize || r.encodedBodySize || 0), 0);
      const pos = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.bottom + scrollY); };
      const srcs = shown.map((i) => (i.currentSrc || i.src).replace(/-\d+\.(avif|webp|jpg)$/, ''));
      return {
        images: imgs.length, imagesShown: shown.length, svgFigures: document.querySelectorAll('main figure svg, main .viz svg').length,
        missingAlt: imgs.filter((i) => !i.hasAttribute('alt')).length, broken,
        duplicates: srcs.length - new Set(srcs).size,
        bytes, imgBytes, lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(4),
        overflowX: document.documentElement.scrollWidth > innerWidth + 1,
        heroSearchBottom: pos('.hero2 .search, .hero form[role=search], .hero .search'), heroSubscribeBottom: pos('.hero2 form.subform, .hero form.subform'), viewportH: innerHeight,
        h1: document.querySelector('h1')?.textContent.trim().slice(0, 40),
      };
    });
    metrics.push({ view: vname, path, status: resp.status(), ...m });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${OUT}/metrics.json`, JSON.stringify(metrics, null, 1));
const sum = (v) => metrics.filter((m) => m.view === v && m.status === 200);
for (const v of Object.keys(VIEWS)) {
  const ms = sum(v);
  console.log(`${v}: 頁數 ${ms.length}｜有圖片的頁 ${ms.filter((m) => m.imagesShown > 0).length}｜平均圖片 ${(ms.reduce((n, m) => n + m.imagesShown, 0) / ms.length).toFixed(1)}｜平均傳輸 ${(ms.reduce((n, m) => n + m.bytes, 0) / ms.length / 1024).toFixed(0)}KB｜最大 CLS ${Math.max(...ms.map((m) => m.cls))}｜最大 LCP ${Math.max(...ms.map((m) => m.lcp))}ms｜破圖 ${ms.reduce((n, m) => n + m.broken.length, 0)}｜橫向溢出 ${ms.filter((m) => m.overflowX).length}`);
}
