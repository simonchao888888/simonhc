// V6.0 新頁面驗收：十二大分類、60 種工具頁、12 套新試算器、槓桿實驗室；三種寬度、無橫向溢位、無 JS 錯誤、試算器有結果
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:4399';
const reg = JSON.parse(fs.readFileSync(new URL('../../src/data/instruments.json', import.meta.url))).items;
const cats = JSON.parse(fs.readFileSync(new URL('../../src/data/financing_categories.json', import.meta.url)));
const tools = ['pawn', 'car-flat', 'hui', 'private-loan', 'balance-sheet', 'multi-debt', 'bond-stress', 'policy-loan', 'equipment-lease', 'prepay', 'debt-maturity', 'leverage'];
const pages = ['/', '/financing/', '/lab/', '/tools/', ...cats.map((c) => `/financing/${c.id}/`), ...reg.map((i) => `/instruments/${i.instrument_id}/`), ...tools.map((t) => `/tools/${t}/`),
  '/articles/pawnshop-law/', '/articles/rotating-savings-hui/', '/articles/usury-and-illegal-lending/', '/articles/financial-leasing-companies/'];
const b = await chromium.launch(); let ok = 0, fail = [];
for (const w of [390, 768, 1440]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
  const p = await ctx.newPage(); let errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  for (const u of pages) {
    errs = [];
    const r = await p.goto(BASE + u, { waitUntil: 'load' });
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    let res = '';
    if (u.startsWith('/tools/') && u !== '/tools/') { await p.waitForTimeout(150); res = await p.evaluate(() => { const o = document.querySelector('.result'); return o ? (o.querySelector('.msg.err') ? 'ERR:' + o.textContent.slice(0, 80) : o.textContent.trim().length > 10 ? 'ok' : 'empty') : 'none'; }); }
    const good = r.status() === 200 && ov <= 1 && !errs.length && (res === '' || res === 'ok');
    if (good) ok++; else fail.push(`${w} ${u} status=${r.status()} overflow=${ov} errs=${errs.join('|').slice(0, 120)} result=${res}`);
  }
  await ctx.close();
}
await b.close();
console.log(`${ok}/${ok + fail.length} passed`); if (fail.length) { console.log(fail.slice(0, 20).join('\n')); process.exit(1); }
