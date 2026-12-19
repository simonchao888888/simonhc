import { chromium } from 'playwright';
const B = 'http://localhost:4399';
const pages = ['/', '/rates/', '/rates/treasury/', '/news/', '/data/', '/policy/cbc/', '/tools/mortgage/'];
const sizes = [[390, 844], [768, 1024], [1440, 900]];
const out = process.argv[2];
const browser = await chromium.launch();
const res = [];
for (const [w, h] of sizes) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(e.message));
  pg.on('response', (r) => r.status() >= 400 && !r.url().includes('/api/') && errs.push(`${r.status()} ${r.url()}`));
  for (const p of pages) {
    await pg.goto(B + p, { waitUntil: 'networkidle' });
    const overflow = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const name = `${w}${p.replace(/\//g, '_')}`;
    await pg.screenshot({ path: `${out}/${name}.png`, fullPage: p !== '/' && p !== '/data/' && p !== '/tools/mortgage/' });
    res.push({ w, p, overflow });
  }
  // 互動：歷史圖表滑過、切換期間、曲線比較
  await pg.goto(B + '/rates/treasury/', { waitUntil: 'networkidle' });
  await pg.waitForSelector('[data-ychart="history"] svg');
  const svg = await pg.$('[data-ychart="history"] svg'); await svg.scrollIntoViewIfNeeded(); const bb = await svg.boundingBox();
  await pg.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height * 0.5);
  const tip1 = await pg.textContent('[data-ychart="history"] .ytip');
  await pg.click('[data-ychart="history"] [data-range="10Y"]');
  const tip2 = await pg.textContent('[data-ychart="history"] .ytip');
  await pg.click('[data-ychart="curve"] [data-cmp-preset="30"]');
  const csvg = await pg.$('[data-ychart="curve"] svg'); await csvg.scrollIntoViewIfNeeded(); const cb = await csvg.boundingBox();
  await pg.mouse.move(cb.x + cb.width * 0.4, cb.y + cb.height * 0.5);
  const tip3 = await pg.textContent('[data-ychart="curve"] .ytip');
  const sp = await pg.textContent('[data-ychart="spread"] .ytip');
  await pg.locator('[data-ychart="curve"]').screenshot({ path: `${out}/${w}_curve_interaction.png` });
  await pg.locator('[data-ychart="history"]').screenshot({ path: `${out}/${w}_history_interaction.png` });
  res.push({ w, tip1, tip2, tip3, sp, errs });
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(res, null, 1));
