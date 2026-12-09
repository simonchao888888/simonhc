// 被動收入研究所測試：公式、資料驗證、建置後頁面檢查。用法：npm run build && node tests/pi.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { metrics, taxOf, fire, costTotals, CALCS, efficiencyScore, hurdleOf, CQI_WEIGHTS, PLEDGE_CALL, REPL_WEIGHTS, replOf, scenarios, calcScenarios, cumulative } from '../src/lib/pi-calc.mjs';
const C = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/candidates.json', import.meta.url)));
const TX = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/taxonomy.json', import.meta.url)));
const ACT = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/activation.json', import.meta.url)));
const FC = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/factcheck.json', import.meta.url)));
const E = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/entries.json', import.meta.url)));
const S = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/sources.json', import.meta.url)));
const R = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/research_list.json', import.meta.url)));
let n = 0; const ok = (name, fn) => { fn(); n++; };
const near = (a, b, eps = 0.5) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const byId = Object.fromEntries(E.map((e) => [e.id, e]));

// ---- 公式 ----
ok('定存利息稅', () => { const m = metrics(byId['twd-deposit']); near(m.netPre, 17000); near(m.tax, 2040); near(m.netAfter, 14960); assert.equal(m.payback, null); });
ok('股利合併計稅抵減', () => { near(taxOf({ gross: 100000, tax: { model: 'dividend' } }, 100000, 0.12), 3500); near(taxOf({ gross: 2000000, tax: { model: 'dividend' } }, 0, 0.12), 2000000 * 0.12 - 80000); });
ok('股利補充保費只計股利所得部分', () => { const e = byId['high-dividend-etf']; const m = metrics(e); near(m.nhi, e.scenario.gross * e.scenario.tax.taxableShare * 0.0211, 0.01); });
ok('股利所得比例計稅', () => { near(taxOf({ gross: 100000, tax: { model: 'dividend', taxableShare: 0.5 } }, 0, 0.12), 50000 * 0.12 - 50000 * 0.085); });
ok('分離課稅', () => { near(taxOf({ gross: 29200, tax: { model: 'separate', rate: 0.1 } }, 0, 0.3), 2920); });
ok('租金 43% 與免稅額', () => {
  near(taxOf({ tax: { model: 'rent', monthlyRent: 20000, months: 12, exempt: 0, expenseRate: 0.43 } }, 0, 0.12), 20000 * 12 * 0.57 * 0.12);
  near(taxOf({ tax: { model: 'rent', monthlyRent: 15000, months: 12, exempt: 15000, expenseRate: 0.6 } }, 0, 0.12), 0);
  near(taxOf({ tax: { model: 'rent', monthlyRent: 21000, months: 11, exempt: 15000, expenseRate: 0.43 } }, 0, 0.12), 6000 * 11 * 0.57 * 0.12);
});
ok('成本分類', () => { const c = costTotals({ costs: [{ v: 10, kind: 'fixed' }, { v: 5, kind: 'variable' }] }); assert.deepEqual(c, { fixed: 10, variable: 5, total: 15 }); });
ok('損益平衡', () => { const m = metrics({ ...byId['self-laundry'] }); const fixed = 360000 + 60000 + 216667; near(m.breakevenGross, fixed / (1 - 252000 / 840000), 1); });
ok('CSI 範圍', () => E.forEach((e) => { const m = metrics(e); if (m.hasScenario) assert.ok(m.csi >= 0 && m.csi <= 100); }));
ok('虧損模式回收期為無限', () => { assert.equal(metrics(byId['sublease-master']).payback, Infinity); });
ok('假設情境不給 CQI', () => E.forEach((e) => { const m = metrics(e); if (!e.scenario || !e.scenario.anchored || e.scenario.nonCapital) assert.equal(m.cqi, null, e.id); }));
ok('高本金風險等級上限 B', () => E.forEach((e) => { const m = metrics(e); if (e.principalRisk >= 4 && m.cqi != null) assert.notEqual(m.grade, 'A', e.id); }));
ok('CQI 0~100、權重合計 1', () => { near(Object.values(CQI_WEIGHTS).reduce((a, b) => a + b, 0), 1, 1e-9); E.forEach((e) => { const m = metrics(e); if (m.cqi != null) assert.ok(m.cqi >= 0 && m.cqi <= 100); }); });
ok('收益效率：達門檻 50 分、單年資料收斂', () => { near(efficiencyScore(hurdleOf(1), 1), 50, 1e-9); near(efficiencyScore(hurdleOf(2) + 0.03, 2), 100, 1e-9); near(efficiencyScore(hurdleOf(2) + 0.03, 2, 1), 75, 1e-9); });
ok('正式排名門檻', () => E.forEach((e) => { const m = metrics(e); if (m.ranked) { assert.ok(e.scenario.anchored && ['A', 'B'].includes(e.credibility) && ['inv', 'rent', 'op'].includes(e.nature) && !e.scenario.timeLimited, e.id); } }));
ok('提領與限時優惠不排名', () => { assert.equal(metrics(byId['withdraw-4pct']).ranked, false); assert.equal(metrics(byId['digital-savings']).ranked, false); assert.equal(byId['withdraw-4pct'].nature, 'sale'); });
ok('高股息 ETF 用可持續配息', () => { const sc = byId['high-dividend-etf'].scenario; near(sc.gross / sc.capital, 1.77 / 34.8, 1e-4); });
ok('壓力測試套組', () => E.forEach((e) => { const m = metrics(e); if (m.hasScenario) { assert.ok(m.stressSuite.length >= 3); m.stressSuite.forEach((r) => { if (r.applicable && r.net != null) assert.ok(Number.isFinite(r.net), e.id + r.k); }); } }));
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
ok('14 試算器（13＋FIRE）預設值皆有限且在範圍內', () => { assert.equal(Object.keys(CALCS).length, 13); for (const [k, c] of Object.entries(CALCS)) { const p = Object.fromEntries(c.inputs.map((i) => [i[0], i[2]])); c.inputs.forEach((i) => assert.ok(i[2] >= i[5] && i[2] <= i[6], k + ':' + i[0])); const rows = c.run(p); for (const r of rows) if (r.f !== 'text' && r.v != null) assert.ok(Number.isFinite(r.v), k + ':' + r.k); const st = c.std(p, rows); for (const x of ['rev', 'op', 'econ']) assert.ok(st[x] == null || Number.isFinite(st[x]), k + ':' + x); assert.ok(c.formula.length > 0 && c.driver, k); } });
ok('試算情境：驅動因子 ±20%、悲觀 ≤ 基準 ≤ 樂觀', () => { for (const k of Object.keys(CALCS)) { const p = Object.fromEntries(CALCS[k].inputs.map((i) => [i[0], i[2]])); const sc = calcScenarios(k, p); if (sc.length === 3) { const v = sc.map((x) => x.econ ?? x.op); assert.ok(v[0] <= v[1] + 1e-6 && v[1] <= v[2] + 1e-6, k + ':' + v.join(',')); } } });
ok('存款試算', () => { const r = CALCS.deposit.run(Object.fromEntries(CALCS.deposit.inputs.map((i) => [i[0], i[2]]))); assert.ok(r.length > 0); });
ok('可複製性六項權重 20/20/20/15/15/10', () => { near(Object.values(REPL_WEIGHTS).reduce((a, b) => a + b, 0), 1, 1e-9); assert.deepEqual(Object.values(REPL_WEIGHTS).map((w) => Math.round(w * 100)).sort((a, b) => b - a), [20, 20, 20, 15, 15, 10]); E.forEach((e) => { const r = replOf(e); assert.equal(r.parts.length, 6); assert.ok(r.score >= 0 && r.score <= 100, e.id); }); });
ok('三情境：無資料依據的樂觀情境標示為假設', () => E.forEach((e) => { if (!e.scenario) return; const sc = scenarios(e, metrics(e)); assert.equal(sc.length, 3); assert.ok(sc[0].net <= sc[1].net + 1e-6 && sc[1].net <= sc[2].net + 1e-6, e.id); if (!e.upside) assert.ok(sc[2].assumed, e.id); }));
ok('累積現金流有限', () => E.forEach((e) => { if (!e.scenario) return; const c = cumulative(e, metrics(e)); if (c) c.base.forEach(([x, y]) => assert.ok(Number.isFinite(y), e.id)); }));
ok('質押：維持率與追繳', () => { const r = CALCS.pledge.run({ collateral: 1e6, ltv: 60, loanRate: 4, reinvest: 5, shock: 25, rateUp: 1 }); const g = (k) => r.find((x) => x.k.startsWith(k)).v; near(g('初始擔保維持率'), 1e6 / 6e5, 1e-9); near(g('股價下跌多少'), 1 - PLEDGE_CALL * 0.6, 1e-9); assert.ok(r.find((x) => x.k.startsWith('借款金額')).kind === 'debt'); });
ok('動產租賃扣折舊', () => { const r = CALCS.movable.run({ cost: 100000, life: 4, residual: 20, daily: 1000, days: 50, perRent: 0, share: 0, insurance: 0 }); near(r.find((x) => x.k.startsWith('經濟淨收益（')).v, 50000 - 20000, 1e-9); });
ok('提領：零報酬 25 年耗盡', () => { const r = CALCS.withdraw.run({ assets: 1e6, rate: 4, ret: 0, crash: 0 }); assert.equal(r[1].v, 25); });

// ---- 資料驗證 ----
const sid = new Set(S.map((s) => s.id));
ok('研究與候選數量', () => { assert.ok(E.length >= 33); assert.ok(C.length >= 200, 'candidates ' + C.length); assert.equal(TX.cats.length, 20); });
ok('候選 id 唯一、分類有效、狀態合法', () => { const ids = new Set(C.map((c) => c.id)); assert.equal(ids.size, C.length); const cs = new Set(TX.cats.map((c) => c.id)); C.forEach((c) => { assert.ok(cs.has(c.cat20), c.id); assert.ok(TX.statuses.includes(c.status), c.id); assert.ok(c.nature in TX.natures, c.id); }); });
ok('每份研究對應候選與分類', () => E.forEach((e) => { assert.ok(TX.cats.some((c) => c.id === e.cat20), e.id); assert.ok(TX.statuses.includes(e.status), e.id); if (e.id !== 'withdraw-4pct') assert.ok(C.some((c) => c.entry === e.id), e.id); }));
ok('資產活化全部不是收入', () => ACT.forEach((a) => { assert.ok(['fin', 'sale'].includes(a.nature), a.id); a.rules.forEach((r) => assert.ok(sid.has(r[2]), a.id + r[2])); }));
ok('事實查核至少 15 項且來源存在', () => { assert.ok(FC.items.length >= 15); FC.items.forEach((f) => f.src.forEach((s) => assert.ok(sid.has(s), f.n + s))); });
ok('同義詞：股票收租→股票出借', () => { const s = TX.synonyms.find((x) => x.keys.includes('股票收租')); assert.ok(s.terms.includes('股票出借')); });
ok('每筆必要欄位', () => E.forEach((e) => {
  for (const k of ['name', 'summary', 'how', 'income', 'tw', 'tax', 'law', 'financing', 'capexReserve', 'scaleCost', 'drawdown', 'credibility', 'verified', 'review', 'nature', 'status', 'cat20']) assert.ok(e[k], `${e.id}.${k}`);
  for (const k of ['pros', 'cons', 'failures', 'steps', 'faq']) assert.ok(e[k].length > 0, `${e.id}.${k}`);
  assert.equal(e.review, 'draft');
}));
ok('來源都存在', () => E.forEach((e) => { [...e.sources, ...e.facts.map((f) => f.src), ...(e.cases || []).map((c) => c.src)].forEach((s) => assert.ok(sid.has(s), `${e.id}:${s}`)); }));
ok('有 CQI 者至少一筆查證數據', () => E.forEach((e) => { if (metrics(e).cqi != null) assert.ok(e.facts.length > 0, e.id); }));
ok('情境數字有限', () => E.forEach((e) => { const m = metrics(e); if (m.hasScenario) for (const k of ['netPre', 'yieldPre', 'csi', 'troiMature']) assert.ok(Number.isFinite(m[k]), `${e.id}.${k}`); }));
ok('成本皆附依據', () => E.forEach((e) => (e.scenario?.costs || []).forEach((c) => assert.ok(c.basis && c.kind, `${e.id}:${c.k}`))));
ok('來源網址為 https', () => S.forEach((s) => assert.ok(/^https:\/\//.test(s.url), s.id)));

// ---- 建置後頁面 ----
const dist = new URL('../dist/passive-income/', import.meta.url);
if (fs.existsSync(dist)) {
  const DOMS = ['finance', 'property', 'movable', 'automation', 'energy', 'digital', 'special'];
  const pages = ['', 'insights/', 'library/', 'compare/', 'simulator/', 'fire/', 'methodology/', 'dashboard/', 'tools/', 'activation/', 'fact-check/', 'privacy/', 'newsletter/', 'topics/', 'asset-map/', 'cases/', 'guide/', 'saved/', 'image-credits/', ...DOMS.map((d) => 'domain/' + d + '/'), ...TX.cats.map((c) => 'category/' + c.id + '/'), ...E.map((e) => e.id + '/')];
  ok('頁面存在且無 NaN／undefined', () => pages.forEach((p) => {
    const h = fs.readFileSync(new URL(p + 'index.html', dist), 'utf8');
    assert.ok(!/>[^<]*\b(NaN|undefined|Infinity)\b[^<]*</.test(h.replace(/<script[\s\S]*?<\/script>/g, '')), 'NaN/undefined in ' + p);
    assert.ok(h.includes('noindex') || JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/config.json', import.meta.url))).publish, 'draft 應 noindex：' + p);
  }));
  ok('研究頁含來源與圖表', () => E.forEach((e) => {
    const h = fs.readFileSync(new URL(e.id + '/index.html', dist), 'utf8');
    for (const k of ['一分鐘研究摘要', '核心指標', '收入運作流程', '優缺點比較', '可複製性評分與理由', '台灣法規、稅務及執行條件', '真實案例', '實際執行步驟', '常見問題', '資料來源及研究限制', 'class="cover"', 'class="raside"']) assert.ok(h.includes(k), e.id + ':' + k);
    if (e.scenario) for (const k of ['資產取得及成本拆解', '收益與風險分析', '悲觀、基準與樂觀情境', '單位：']) assert.ok(h.includes(k), e.id + ':' + k);
    assert.ok(h.includes('creativeWorkStatus') && h.includes('"author"'), e.id + ' 作者與審核狀態');
    assert.ok(h.includes('FAQPage') && h.includes('"Article"'), e.id + ' 結構化資料');
  }));
  ok('首頁 15 區塊與統計來自資料庫', () => {
    const h = fs.readFileSync(new URL('index.html', dist), 'utf8');
    for (const k of ['六大資產領域', '依資金門檻探索', '熱門收入研究', '我的資產活化地圖', '收入模式比較', '現金流試算工具', '最新研究及更新', '真實經營案例', 'Simon 現金流研究週報', 'Simon 與研究方法']) assert.ok(h.includes(k), k);
    assert.ok(!/最佳投資/.test(h.replace(/不標示「最佳投資」|不會標示「最佳投資」|不是最佳投資/g, '')), '不得標示最佳投資');
    assert.ok(h.includes(`<b>${C.length}</b>`) && h.includes(`<b>${E.length}</b>`), '統計數字');
  });
  ok('分類頁 20 張插圖存在', () => TX.cats.forEach((c) => assert.ok(fs.existsSync(new URL('../dist/pi-art/' + c.id + '.svg', import.meta.url)), c.id)));
  ok('V5 頁面：資產地圖 15 種、比較最多 4 項、表單送 /api/feedback、週報誠實狀態', () => {
    const am = fs.readFileSync(new URL('asset-map/index.html', dist), 'utf8'); assert.equal((am.match(/class="asset"/g) || []).length, 15);
    const act = fs.readFileSync(new URL('activation/index.html', dist), 'utf8'); assert.ok(act.includes('擔保維持率') && act.includes('piform'), 'activation');
    const cs = fs.readFileSync(new URL('cases/index.html', dist), 'utf8'); assert.ok(cs.includes('piform') && cs.includes('id="submit"'));
    const nl = fs.readFileSync(new URL('newsletter/index.html', dist), 'utf8'); assert.ok(nl.includes('尚未開始寄送'), '週報狀態需誠實');
    const lib = fs.readFileSync(new URL('library/index.html', dist), 'utf8'); assert.ok((lib.match(/<select/g) || []).length >= 12, '篩選條件 ≥12');
  });
  ok('不暗示 SPI', () => pages.forEach((p) => { const h = fs.readFileSync(new URL(p + 'index.html', dist), 'utf8'); assert.ok(!/SPI 綜合/.test(h), p); }));
} else console.log('（未建置，略過頁面檢查）');
console.log(`pi: ok（${n} 項）`);
