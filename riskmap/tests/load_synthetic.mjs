// 合成資料壓力測試：只在測試環境用 Playwright 攔截 index.json，換成 1 萬／5 萬／10 萬筆「合成」資料。
// 合成資料是把真實公開列複製後改 id（SYN-前綴），不寫入任何檔案、不發布。
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8766/risk-map/';
const real = JSON.parse(fs.readFileSync(new URL('../../public/risk-map/data/index.json', import.meta.url)));
const ci = real.columns.indexOf('id');
const make = n => { const rows = []; for (let i = 0; i < n; i++) { const r = real.rows[i % real.rows.length].slice(); r[ci] = 'SYN-' + i; rows.push(r); } return JSON.stringify({ columns: real.columns, rows }); };
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const out = [];
for (const n of [1156, 10000, 50000, 100000]) {
  const body = n === 1156 ? JSON.stringify(real) : make(n);
  for (const [name, path, vw, cpu] of [['events-desktop', 'events/', 1440, 1], ['events-mobile4x', 'events/', 390, 4], ['map-desktop', 'map/', 1440, 1]]) {
    const ctx = await b.newContext({ viewport: { width: vw, height: 900 } });
    const pg = await ctx.newPage();
    if (cpu > 1) { const c = await ctx.newCDPSession(pg); await c.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
    await pg.route(/data\/index\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body }));
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    const t0 = Date.now();
    await pg.goto(BASE + path);
    await pg.waitForFunction(() => { const s = document.getElementById('evStatus') || document.getElementById('mstat'); return s && /\d/.test(s.textContent) && !/載入/.test(s.textContent) && document.querySelector('.ev, .mitem[data-id^="SYN"], .mitem'); }, null, { timeout: 120000 });
    if (path === 'map/') await pg.waitForFunction(n => +document.getElementById('mstat').textContent.replace(/[^\d]/g, '').slice(0, 7) >= Math.min(n, 1156) && document.querySelector('#mlist .mitem'), n, { timeout: 120000 });
    const ready = Date.now() - t0;
    let filt = null;
    if (path === 'events/') {
      if (vw <= 900) await pg.click('#evFilters summary');
      const t1 = Date.now(); await pg.selectOption('#f-city', 'taipei');
      await pg.waitForFunction(() => /台北市/.test(document.getElementById('evStatus').textContent), null, { timeout: 60000 }); filt = Date.now() - t1;
    }
    const heap = await pg.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
    out.push({ rows: n, case: name, readyMs: ready, filterMs: filt, heapMB: heap, payloadKB: Math.round(body.length / 1024), errors: errs.length });
    await ctx.close();
  }
}
await b.close();
console.table(out);
fs.writeFileSync(new URL('../audit/load_synthetic.json', import.meta.url), JSON.stringify({ when: new Date().toISOString(), note: '合成資料僅在測試瀏覽器內攔截替換，未寫入或發布；payload 為未壓縮大小', out }, null, 1));
