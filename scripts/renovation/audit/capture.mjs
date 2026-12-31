// B6.0 驗收：同尺寸擷取畫面。node capture.mjs <輸出資料夾> 名稱=網址 [名稱=網址…]
import { chromium } from 'playwright'; import { mkdirSync, writeFileSync } from 'node:fs';
const [, , O, ...L] = process.argv; mkdirSync(O, { recursive: true }); const b = await chromium.launch(), R = [];
for (const x of L) { const i = x.indexOf('='), n = x.slice(0, i), u = x.slice(i + 1);
  for (const w of [390, 768, 1440, 1920]) { const m = w < 800, h = { 390: 844, 768: 1024, 1440: 900, 1920: 1080 }[w], c = await b.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m, deviceScaleFactor: 1, locale: 'zh-TW' }), p = await c.newPage(); let q = 0, by = 0;
    p.on('response', async (r) => { q++; by += Number(r.headers()['content-length'] || 0); });
    try { await p.goto(u, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(2500); await p.screenshot({ path: `${O}/${n}-${w}-top.jpg`, type: 'jpeg', quality: 80 });
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); }); await p.waitForTimeout(800); await p.screenshot({ path: `${O}/${n}-${w}-full.jpg`, type: 'jpeg', quality: 55, fullPage: true });
      R.push({ n, w, ...(await p.evaluate(() => ({ 高: document.documentElement.scrollHeight, 溢出: document.documentElement.scrollWidth > innerWidth, 圖: document.images.length, 破圖: [...document.images].filter((i) => i.complete && !i.naturalWidth && i.src).length, 段落: [...document.querySelectorAll('h1,h2')].filter((e) => e.offsetParent).map((e) => e.innerText.trim().slice(0, 40)) }))), 請求: q, KB: Math.round(by / 1024) });
    } catch (e) { R.push({ n, w, 錯誤: String(e).slice(0, 200) }); } await c.close(); } }
writeFileSync(`${O}/capture.json`, JSON.stringify(R, null, 1)); await b.close();
