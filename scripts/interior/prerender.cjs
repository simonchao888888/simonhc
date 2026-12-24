// 把 /interior/ 首頁的文字寫進 index.html，不執行 JavaScript 也讀得到（載入後由 app.js 接手重畫）。
// 改首頁、頁尾或單價後要重跑：public/ 開 8766，再執行 node scripts/interior/prerender.cjs（--check 只比對）
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), F = path.join(__dirname, '../../public/interior/index.html');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 900 } }); await p.addInitScript(() => (window.__noPre = 1)); await p.route('**/api/interior/**', (r) => r.abort()); await p.goto(process.env.BASE || 'http://localhost:8766/interior/index.html');
  await p.waitForFunction(() => window.__app?.page === 'home' && /\d–\d/.test(document.querySelector('#qv')?.textContent) && [...document.querySelectorAll('[data-cost]')].every((e) => /\d–\d/.test(e.textContent)));
  const h = (await p.evaluate(() => { const c = document.getElementById('page').cloneNode(true); c.querySelectorAll('input').forEach((i) => i.removeAttribute('data-c')); return c.innerHTML; })).replace(/\n\s*/g, ''), s = fs.readFileSync(F, 'utf8'), out = s.replace(/<!--pre-->[\s\S]*?<!--\/pre-->/, () => `<!--pre-->${h}<!--/pre-->`); await b.close();
  if (process.argv.includes('--check')) { console.log(out === s ? 'PASS 首頁預寫文字和程式一致' : 'FAIL 首頁有變，請重跑 prerender.cjs'); process.exit(out === s ? 0 : 1); }
  fs.writeFileSync(F, out); console.log('ok', out.length, 'bytes；文字', h.replace(/<[^>]*>/g, '').length, '字');
})().catch((e) => { console.log('CRASH', e.message.slice(0, 300)); process.exit(1); });
