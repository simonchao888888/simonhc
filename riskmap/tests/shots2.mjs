import { chromium } from 'playwright-core';
const BASE = process.argv[2] || 'http://localhost:8766/risk-map/';
const list = (process.argv[3] || 'home:|map:map/|stats:statistics/|events:events/|city:city/hsinchu-city/').split('|').map(x => x.split(':'));
const sizes = (process.argv[4] || '1440x900,390x844').split(',').map(s => s.split('x').map(Number));
const full = process.argv[5] === 'full';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, p] of list) for (const [w, h] of sizes) {
  const pg = await b.newPage({ viewport: { width: w, height: h } });
  await pg.goto(BASE + p, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1500);
  if (full) { await pg.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, 0); }); await pg.waitForTimeout(800); }
  await pg.screenshot({ path: `screenshots/${process.env.SHOT_DIR||"v2"}/${name}-${w}.png`, fullPage: full });
  const sw = await pg.evaluate(() => document.documentElement.scrollWidth); if (sw > w) console.log('OVERFLOW', name, w, sw);
  await pg.close();
}
await b.close(); console.log('ok');
