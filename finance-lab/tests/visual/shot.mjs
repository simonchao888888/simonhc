import { chromium } from 'playwright';
const [,, path, view = 'desktop', out = '/tmp/shot.png', full = ''] = process.argv;
const vp = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 }, tablet: { width: 834, height: 1112 } }[view];
const b = await chromium.launch(); const c = await b.newContext({ viewport: vp, isMobile: view === 'mobile' });
await c.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
const p = await c.newPage(); const errs = [];
p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:4399' + path, { waitUntil: 'load' }); await p.waitForTimeout(500);
if (full) { // 整頁截圖前先捲到底，讓延遲載入的圖片都載入
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
  await p.waitForLoadState('networkidle'); await p.waitForTimeout(400);
}
if (process.env.SCROLL) await p.evaluate((s) => document.querySelector(s)?.scrollIntoView(), process.env.SCROLL);
await p.waitForTimeout(300);
await p.screenshot({ path: out, fullPage: !!full });
console.log(JSON.stringify({ errs: errs.filter((e) => !/404|api\/health/.test(e)).slice(0, 5) }));
await b.close();
