// V9.2 視覺驗收：4 種尺寸截圖 + 銀行 VIP 搜尋／篩選／四家比較互動測試
import { chromium } from 'playwright';
const [base, out, pagesArg] = process.argv.slice(2);
const pages = (pagesArg || '/,/bank-vip/,/bank-vip/rankings/,/bank-vip/822/,/financing/,/financing/pawn/,/articles/pawnshop-law/,/articles/rotating-savings-hui/,/news/,/rates/treasury/,/tools/mortgage/,/lab/,/about/,/newsletter/').split(',');
const sizes = [[390, 844], [768, 1024], [1440, 900], [1920, 1080]];
const b = await chromium.launch(); const res = { pages: [], broken: new Set(), vip: null };
for (const [w, h] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); const pg = await ctx.newPage();
  pg.on('response', (r) => r.status() >= 400 && !r.url().includes('/api/') && res.broken.add(`${r.status()} ${r.url()}`));
  for (const p of pages) {
    try { await pg.goto(base + p, { waitUntil: 'networkidle', timeout: 30000 }); } catch { res.pages.push({ w, p, err: 'timeout' }); continue; }
    const m = await pg.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth, imgs: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.loading !== 'lazy').length }));
    await pg.screenshot({ path: `${out}/${w}${p.replace(/\//g, '_') || '_'}.png`, fullPage: w === 390 || w === 1440 });
    res.pages.push({ w, p, ...m });
  }
  if ((w === 390 || w === 1440) && process.argv[5] !== 'novip') {
    await pg.goto(base + '/bank-vip/', { waitUntil: 'networkidle' });
    const total = await pg.locator('#rows tr').count();
    await pg.fill('#q', '富邦'); const q1 = await pg.locator('#rows tr').count();
    await pg.fill('#q', ''); await pg.selectOption('#group', '公股'); const g1 = await pg.locator('#rows tr').count();
    await pg.selectOption('#group', ''); await pg.selectOption('#thr', '300'); const t1 = await pg.locator('#rows tr').count();
    await pg.selectOption('#thr', '');
    const boxes = pg.locator('#rows input[type=checkbox]');
    for (let i = 0; i < 5; i++) await boxes.nth(i).check({ force: true }).catch(() => {});
    const chosen = await pg.locator('.v9-compare-grid article').count();
    await pg.locator('#compare').screenshot({ path: `${out}/${w}_vip_compare.png` });
    res.vip = { ...(res.vip || {}), [w]: { total, q1, g1, t1, chosen, msg: await pg.textContent('#count') } };
  }
  await ctx.close();
}
await b.close(); res.broken = [...res.broken]; console.log(JSON.stringify(res, null, 1));
