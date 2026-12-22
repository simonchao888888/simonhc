// V9.3 驗收：入口（桌面選單、手機選單、首頁主視覺、六大研究中心、VIP 區塊、頁尾、sitemap、站內搜尋）＋銀行 VIP 功能＋截圖
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2);
import { readFileSync } from 'node:fs';
const EXPECT_LE100 = JSON.parse(readFileSync(new URL('../../src/data/banks.json', import.meta.url))).banks.filter((x) => x.vip.entry_wan != null && x.vip.entry_wan <= 100).length;
const b = await chromium.launch(); const R = []; const ok = (k, v, d = '') => R.push({ k, ok: !!v, d });
const shot = async (pg, name, full = false) => pg.screenshot({ path: `${out}/${name}.png`, fullPage: full });
for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } }); const pg = await ctx.newPage();
  const bad = []; pg.on('response', (r) => r.status() >= 400 && !r.url().includes('/api/') && bad.push(r.url()));
  await pg.goto(base + '/', { waitUntil: 'networkidle' });
  await shot(pg, `${w}_home`, true);
  if (w < 1120) { await pg.click('.menu-btn'); await pg.waitForTimeout(200); await shot(pg, `${w}_menu`); ok(`${w} 手機選單有全台銀行VIP權益百科`, await pg.isVisible('#nav a[href="/bank-vip/"]')); await pg.click('.menu-btn'); }
  else ok(`${w} 桌面主選單有全台銀行VIP權益百科`, await pg.isVisible('#nav a[href="/bank-vip/"]'), await pg.textContent('#nav a[href="/bank-vip/"]'));
  ok(`${w} 首頁主視覺快捷入口`, await pg.locator('.v9-hero a[href="/bank-vip/"]').count() > 0);
  const centers = await pg.locator('.v9-centers .v9-card').evaluateAll((els) => els.map((e) => ({ href: e.getAttribute('href'), img: !!e.querySelector('img'), top: Math.round(e.getBoundingClientRect().top), w: Math.round(e.getBoundingClientRect().width), ratio: (() => { const p = e.querySelector('.v9-photo').getBoundingClientRect(); return +(p.width / p.height).toFixed(2); })() })));
  const cols = new Set(centers.map((c) => c.top)).size;
  ok(`${w} 六大研究中心 6 張且都有照片、16:9`, centers.length === 6 && centers.every((c) => c.img && Math.abs(c.ratio - 1.78) < 0.05), JSON.stringify(centers.map((c) => c.ratio)));
  ok(`${w} 六大研究中心排列（列數）`, w >= 901 ? cols === 2 : w > 360 ? cols === 3 : true, `${cols} 列`);
  ok(`${w} 首頁 VIP 區塊入口`, await pg.locator('#vip-h').count() === 1 && await pg.locator('section a[href="/bank-vip/rankings/"]').count() > 0);
  ok(`${w} 頁尾入口`, await pg.locator('footer a[href="/bank-vip/"]').count() > 0);
  for (const c of centers) { const r = await pg.request.get(base + c.href); ok(`${w} 六大中心連結 ${c.href} 可開啟`, r.status() === 200, String(r.status())); }
  // 銀行 VIP
  await pg.goto(base + '/bank-vip/', { waitUntil: 'networkidle' }); await shot(pg, `${w}_bankvip`, true);
  const total = await pg.locator('#rows tr').count(); ok(`${w} 銀行名錄 69 筆`, total === 69, String(total));
  await pg.fill('#q', '國泰'); ok(`${w} 搜尋國泰`, (await pg.locator('#rows tr').count()) === 1); await pg.fill('#q', '');
  await pg.selectOption('#group', '外銀在臺分行'); ok(`${w} 篩選外銀分行`, (await pg.locator('#rows tr').count()) === 27); await pg.selectOption('#group', '');
  await pg.selectOption('#kind', 'transfer').catch(() => {}); await pg.selectOption('#kind', '');
  await pg.selectOption('#thr', '100'); ok(`${w} 門檻 100 萬以下`, (await pg.locator(`#rows tr`).count()) === EXPECT_LE100, String(await pg.locator('#rows tr').count())); await pg.selectOption('#thr', '');
  for (const id of ['012', '013', '017', '822', '807']) await pg.locator(`#rows input[data-id="${id}"]`).check({ force: true }).catch(() => {});
  ok(`${w} 四家比較上限`, (await pg.locator('.v9-compare-grid article').count()) === 4);
  await pg.locator('#compare').scrollIntoViewIfNeeded(); await pg.locator('#compare').screenshot({ path: `${out}/${w}_compare4.png` });
  await pg.goto(base + '/bank-vip/012/', { waitUntil: 'networkidle' }); await shot(pg, `${w}_bankdetail`, true);
  ok(`${w} 銀行詳細頁 45 個欄位`, (await pg.locator('table tbody tr').count()) >= 45);
  await pg.goto(base + '/bank-vip/rankings/', { waitUntil: 'networkidle' }); await shot(pg, `${w}_rankings`, true);
  for (const [n, p] of [['financing', '/financing/pawn/'], ['article', '/articles/pawnshop-law/'], ['tool', '/tools/mortgage/'], ['treasury', '/rates/treasury/'], ['about', '/about/']]) { await pg.goto(base + p, { waitUntil: 'networkidle' }); await shot(pg, `${w}_${n}`); ok(`${w} ${p} 無水平捲動`, await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); }
  ok(`${w} 無失效資源`, bad.length === 0, bad.slice(0, 3).join(' '));
  await ctx.close();
}
// sitemap 與站內搜尋
const pg = await (await b.newContext()).newPage();
const sm = await (await pg.request.get(base + '/sitemap-0.xml')).text(); ok('sitemap 含 /bank-vip/', sm.includes('/bank-vip/</loc>') && sm.includes('/bank-vip/rankings/'));
await pg.goto(base + '/search/?q=' + encodeURIComponent('國泰世華 VIP'), { waitUntil: 'networkidle' }); await pg.waitForTimeout(2500);
const links = await pg.locator('a[href*="/bank-vip/"]').count(); ok('站內搜尋找得到銀行 VIP 頁', links > 0, String(links));
await b.close();
const fail = R.filter((r) => !r.ok); console.log(JSON.stringify({ total: R.length, fail }, null, 1));
