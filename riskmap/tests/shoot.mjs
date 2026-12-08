// 用法：node tests/shoot.mjs <url> <輸出資料夾> [label]
import { chromium } from 'playwright-core';
const [url, out, label='page'] = process.argv.slice(2);
const CH = process.env.CH || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const sizes = [[1440,900],[1920,1080],[768,1024],[390,844],[360,780]];
const b = await chromium.launch({ executablePath: CH });
const res = [];
for (const [w,h] of sizes) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text().slice(0,140)));
  const t0 = Date.now(); await p.goto(url, { waitUntil: 'networkidle' }); const load = Date.now()-t0;
  await p.waitForTimeout(600);
  const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, nodes: document.getElementsByTagName('*').length, h: document.documentElement.scrollHeight }));
  await p.screenshot({ path: `${out}/${label}-${w}.png` });
  res.push({ w, h, load, ...m, overflow: m.sw > w, errs });
  await p.close();
}
await b.close();
console.log(JSON.stringify(res));
