import { chromium } from 'playwright-core';
const BASE = process.argv[2] || 'http://localhost:8766/risk-map/';
const pages = ['', 'map/', 'statistics/', 'events/', 'events/?city=taipei', 'events/?id=nfa-D18D08H1', 'city/', 'city/hsinchu-city/', 'city/lienchiang/', 'guide/', 'methodology/', 'updates/', 'legal/', 'report/', 'about/'];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const out = [];
for (const p of pages) {
  const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push('PE ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 160)); });
  pg.on('response', r => { if (r.status() >= 400 && !/visits|api\/|fonts/.test(r.url())) errs.push(r.status() + ' ' + r.url()); });
  await pg.goto(BASE + p, { waitUntil: 'networkidle' }); await pg.waitForTimeout(1200);
  const info = await pg.evaluate(() => ({ h1: document.querySelector('h1')?.textContent.trim().slice(0, 30), sw: document.documentElement.scrollWidth, ev: document.querySelectorAll('.ev').length, charts: document.querySelectorAll('.chart svg').length, canvas: !!document.querySelector('canvas.maplibregl-canvas'), stat: (document.getElementById('evStatus') || document.getElementById('mstat'))?.textContent.trim().slice(0, 60) }));
  out.push({ p, ...info, errs: errs.filter(e => !/visits\.js|Failed to load resource/.test(e) || true).slice(0, 4) });
  await pg.close();
}
await b.close(); console.log(JSON.stringify(out, null, 0).replace(/},{/g, '},\n{'));
