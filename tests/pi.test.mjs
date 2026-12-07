// 被動收入研究所測試：公式、資料驗證、建置後頁面檢查。用法：npm run build && node tests/pi.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { metrics, taxOf, fire, costTotals, matchEntry } from '../src/lib/pi-calc.mjs';
const E = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/entries.json', import.meta.url)));
const S = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/sources.json', import.meta.url)));
const R = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/research_list.json', import.meta.url)));
let n = 0; const ok = (name, fn) => { fn(); n++; };
const near = (a, b, eps = 0.5) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const byId = Object.fromEntries(E.map((e) => [e.id, e]));

// ---- 公式 ----
ok('定存利息稅', () => { const m = metrics(byId['twd-deposit']); near(m.netPre, 17000); near(m.tax, 2040); near(m.netAfter, 14960); assert.equal(m.payback, null); });
ok('股利合併計稅抵減', () => { near(taxOf({ gross: 100000, tax: { model: 'dividend' } }, 100000, 0.12), 3500); near(taxOf({ gross: 2000000, tax: { model: 'dividend' } }, 0, 0.12), 2000000 * 0.12 - 80000); });
ok('股利補充保費', () => { const m = metrics(byId['high-dividend-etf']); near(m.nhi, byId['high-dividend-etf'].scenario.gross * 0.0211, 0.01); });
ok('租金 43% 與免稅額', () => {
  near(taxOf({ tax: { model: 'rent', monthlyRent: 20000, months: 12, exempt: 0, expenseRate: 0.43 } }, 0, 0.12), 20000 * 12 * 0.57 * 0.12);
  near(taxOf({ tax: { model: 'rent', monthlyRent: 15000, months: 12, exempt: 15000, expenseRate: 0.6 } }, 0, 0.12), 0);
  near(taxOf({ tax: { model: 'rent', monthlyRent: 21000, months: 11, exempt: 15000, expenseRate: 0.43 } }, 0, 0.12), 6000 * 11 * 0.57 * 0.12);
});
ok('成本分類', () => { const c = costTotals({ costs: [{ v: 10, kind: 'fixed' }, { v: 5, kind: 'variable' }] }); assert.deepEqual(c, { fixed: 10, variable: 5, total: 15 }); });
ok('損益平衡', () => { const m = metrics({ ...byId['self-laundry'] }); const fixed = 360000 + 60000 + 216667; near(m.breakevenGross, fixed / (1 - 252000 / 840000), 1); });
ok('CSI 範圍', () => E.forEach((e) => { const m = metrics(e); if (m.hasScenario) assert.ok(m.csi >= 0 && m.csi <= 100); }));
ok('虧損模式回收期為無限', () => { assert.equal(metrics(byId['sublease-master']).payback, Infinity); });
ok('假設情境不給 SPI', () => E.forEach((e) => { const m = metrics(e); if (!e.scenario || !e.scenario.anchored || e.scenario.nonCapital) assert.equal(m.spi, null, e.id); }));
ok('高本金風險等級上限 B', () => E.forEach((e) => { const m = metrics(e); if (e.principalRisk >= 4 && m.spi != null) assert.notEqual(m.grade, 'A', e.id); }));
ok('SPI 0~100', () => E.forEach((e) => { const m = metrics(e); if (m.spi != null) assert.ok(m.spi >= 0 && m.spi <= 100); }));
ok('耗損資產扣本金回收（v0.2）', () => {
  const sc = byId['rooftop-solar'].scenario; const m = metrics(byId['rooftop-solar']);
  near(m.depr, sc.capital / sc.years, 0.01); near(m.yieldEcon, (m.netPre - sc.capital / sc.years) / sc.capital, 1e-9);
  assert.equal(metrics(byId['self-laundry']).depr, 0, '已提列折舊者不可重複扣');
  assert.equal(metrics(byId['twd-deposit']).depr, 0);
});
ok('新竹在地統計合理範圍', () => {
  const L = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/local_stats.json', import.meta.url))).all;
  assert.ok(L.parking.rent.n >= 30 && L.parking.rent.median >= 1000 && L.parking.rent.median <= 8000);
  assert.ok(L.parking.price.n >= 100 && L.parking.price.median > 500000 && L.parking.price.median < 4000000);
  assert.ok(L.shop.rentPerPing.n >= 30 && L.shop.grossYield > 0.005 && L.shop.grossYield < 0.08);
  assert.ok(L.rentalService['社會住宅包租轉租'].rent.n >= 100);
});
ok('更新紀錄格式', () => E.forEach((e) => (e.changes || []).forEach((c) => assert.ok(c.date && c.note, e.id))));
ok('FIRE 目標與零報酬', () => {
  const r = fire({ annualExpense: 600000, assets: 0, monthly: 50000, realReturn: 0, withdrawRate: 0.04 });
  assert.equal(r.target, 15000000); assert.equal(r.months, 300);
  const done = fire({ annualExpense: 400000, assets: 20000000, monthly: 0, realReturn: 0.04, withdrawRate: 0.04 }); assert.equal(done.months, 0);
  const never = fire({ annualExpense: 1e7, assets: 0, monthly: 0, realReturn: 0, withdrawRate: 0.04 }); assert.equal(never.months, null);
});
ok('FIRE 月複利', () => { const r = fire({ annualExpense: 40000, assets: 100000, monthly: 0, realReturn: 0.1, withdrawRate: 0.04 }); assert.ok(r.months > 0 && r.path.at(-1).assets >= 1000000); });
ok('問卷篩選', () => { const r = matchEntry(byId['whole-unit-rental'], { capital: 1e6, hours: 1, risk: 2 }); assert.equal(r.fit, false); assert.equal(r.reasons.length, 2); });

// ---- 資料驗證 ----
const sid = new Set(S.map((s) => s.id));
ok('30 筆研究、100 筆清單', () => { assert.equal(E.length, 30); assert.equal(R.length, 100); assert.equal(R.filter((r) => r.status === 'draft').length, 30); });
ok('每筆必要欄位', () => E.forEach((e) => {
  for (const k of ['name', 'summary', 'how', 'income', 'tw', 'tax', 'law', 'financing', 'capexReserve', 'scaleCost', 'drawdown', 'credibility', 'verified', 'review']) assert.ok(e[k], `${e.id}.${k}`);
  for (const k of ['pros', 'cons', 'failures', 'steps', 'faq', 'fixedCosts', 'variableCosts']) assert.ok(e[k].length > 0, `${e.id}.${k}`);
  assert.equal(e.review, 'draft');
}));
ok('來源都存在', () => E.forEach((e) => { [...e.sources, ...e.facts.map((f) => f.src), ...(e.cases || []).map((c) => c.src)].forEach((s) => assert.ok(sid.has(s), `${e.id}:${s}`)); }));
ok('有 SPI 者至少一筆查證數據', () => E.forEach((e) => { if (metrics(e).spi != null) assert.ok(e.facts.length > 0, e.id); }));
ok('情境數字有限', () => E.forEach((e) => { const m = metrics(e); if (m.hasScenario) for (const k of ['netPre', 'yieldPre', 'csi', 'troiMature']) assert.ok(Number.isFinite(m[k]), `${e.id}.${k}`); }));
ok('成本皆附依據', () => E.forEach((e) => (e.scenario?.costs || []).forEach((c) => assert.ok(c.basis && c.kind, `${e.id}:${c.k}`))));
ok('來源網址為 https', () => S.forEach((s) => assert.ok(/^https:\/\//.test(s.url), s.id)));

// ---- 建置後頁面 ----
const dist = new URL('../dist/passive-income/', import.meta.url);
if (fs.existsSync(dist)) {
  const pages = ['', 'insights/', 'library/', 'compare/', 'simulator/', 'fire/', 'methodology/', 'dashboard/', ...E.map((e) => e.id + '/')];
  ok('頁面存在且無 NaN／undefined', () => pages.forEach((p) => {
    const h = fs.readFileSync(new URL(p + 'index.html', dist), 'utf8');
    assert.ok(!/>[^<]*\b(NaN|undefined|Infinity)\b[^<]*</.test(h.replace(/<script[\s\S]*?<\/script>/g, '')), 'NaN/undefined in ' + p);
    assert.ok(h.includes('noindex') || JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/config.json', import.meta.url))).publish, 'draft 應 noindex：' + p);
  }));
  ok('研究頁含來源與圖表', () => E.forEach((e) => {
    const h = fs.readFileSync(new URL(e.id + '/index.html', dist), 'utf8');
    assert.ok(h.includes('商業模式運作圖') && h.includes('風險矩陣') && h.includes('可複製性分析') && h.includes('壓力測試'), e.id);
    assert.ok(h.includes('FAQPage'), e.id + ' FAQ 結構化資料');
  }));
} else console.log('（未建置，略過頁面檢查）');
console.log(`pi: ok（${n} 項）`);
