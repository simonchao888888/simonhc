// 改版前後對照截圖：同一台主機、同一個瀏覽器、同樣的視窗尺寸。用法：node tests/v8_shots.cjs <網址> <輸出資料夾>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), [BASE, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
const VP = [[1920, 1080], [1440, 900], [768, 1024], [430, 932], [390, 844], [360, 740]], EV = 'event/tw-2024-10-zhonghe-zhongshan2-landlord/';
const PAGES = [['home', ''], ['map', 'map/', 9000], ['map-city', 'map/?city=hsinchu-city&mode=street', 9000], ['map-street', 'map/?mode=street&v=120.9690,24.8060,14.6', 9000], ['map-dark', 'map/?mode=dark&city=taipei', 9000], ['map-fallback', 'map/?mode=street', 7000, 1], ['stats', 'statistics/', 2500], ['legal', 'legal/'], ['event', EV]];
(async () => {
  const b0 = await chromium.launch(), b1 = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), rep = [];
  for (const [w, h] of VP) for (const [n, u, ms = 1300, block] of PAGES) {
    const c = await (n.startsWith('map') ? b1 : b0).newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, locale: 'zh-TW', timezoneId: 'Asia/Taipei' }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); if (block) await p.route(/openfreemap|nlsc\.gov/, r => r.abort());
    await p.goto(BASE + u, { waitUntil: 'load' }); await p.waitForTimeout(ms); await p.screenshot({ path: path.join(OUT, `${n}-${w}.png`) }); if (!n.startsWith('map') && (w === 1440 || w === 390)) await p.screenshot({ path: path.join(OUT, `${n}-${w}-full.png`), fullPage: true });
    const i = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight]); rep.push([n, w, `溢出 ${i[0]}`, `頁高 ${i[1]}`, errs.slice(0, 2).join('｜')].join('\t')); await c.close();
  }
  await b0.close(); await b1.close(); fs.writeFileSync(path.join(OUT, 'report.txt'), rep.join('\n')); console.log(rep.join('\n'));
})();
