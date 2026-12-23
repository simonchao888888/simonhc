// V8 驗收：全球案例資料規則、圖片審核清單、統計動態生成。執行前先 npm run build 與 v8_reports.py。
import fs from 'node:fs';
import assert from 'node:assert/strict';
const rd = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const G = rd('../src/data/passive_income/global_cases.json');
const C = rd('../src/data/passive_income/candidates.json');
const A = rd('../src/data/passive_income/image_audit.json');
const S = Object.fromEntries(rd('../src/data/passive_income/sources.json').map((s) => [s.id, s]));
const dist = new URL('../dist/passive-income/', import.meta.url);
let n = 0; const ok = (name, fn) => { fn(); n++; };
const RET = ['gross_yield', 'net_cash_yield', 'economic_net_yield', 'cash_on_cash_return', 'ROIC', 'IRR', 'dividend_yield', 'total_return', 'annualized_return'];
ok('全球案例欄位與證據規則', () => {
  const ids = new Set(C.map((c) => c.id));
  for (const g of G.items) {
    assert.ok(ids.has(g.entry_id), g.case_id); assert.ok(G.evidence[g.evidence_type], g.case_id); assert.ok(G.applicability.includes(g.taiwan_applicability), g.case_id);
    assert.ok(S[g.source] && g.source_url === S[g.source].url, g.case_id + ' 來源');
    for (const f of ['gross_revenue', 'net_profit', 'acquisition_cost', 'operating_cash_flow']) assert.notEqual(g[f], 0, g.case_id + ' 以 0 代替未知 ' + f);
    for (const m of g.metrics) { assert.ok(G.metric_types[m.metric_type], g.case_id + ' 指標類型'); assert.ok(m.numerator && m.denominator && m.period, g.case_id + ' 缺分子分母期間'); }
    // 企業財報、平台分潤不得標成資產報酬率
    // 金融商品（存款、債券、股票基金、結構型）的官方牌告利率、票面利率、基金殖利率本身就是收益率，不受此限
    const FIN_CAT = ['deposits', 'fixed-income', 'equities', 'special'];
    if (['C', 'E', 'F', 'J'].includes(g.evidence_type) && !FIN_CAT.includes(C.find((c) => c.id === g.entry_id)?.cat20)) assert.ok(!g.metrics.some((m) => ['gross_yield', 'net_cash_yield', 'economic_net_yield', 'cash_on_cash_return'].includes(m.metric_type)), g.case_id + ' 企業或平台數據冒充資產收益率');
    if (g.country !== 'TW') assert.ok(g.taiwan_notes && g.taiwan_notes.length > 10, g.case_id + ' 缺台灣移植分析');
    if (g.twd) assert.ok(g.fx && g.fx.rate && g.fx.date && g.fx.source, g.case_id + ' 換算缺匯率來源');
  }
});
ok('圖片審核清單涵蓋 203 種、無失效與授權不明', () => {
  assert.equal(A.length, C.length);
  assert.ok(!A.some((r) => ['BROKEN', 'LICENSE_UNKNOWN', 'MISMATCH', 'DUPLICATE', 'CROP_ERROR'].includes(r.audit_status)), A.filter((r) => ['BROKEN', 'LICENSE_UNKNOWN', 'MISMATCH', 'DUPLICATE'].includes(r.audit_status)).map((r) => r.entry_id + ':' + r.audit_status).join(','));
  const csv = fs.readFileSync(new URL('../docs/passive-income/v8/image-audit.csv', import.meta.url), 'utf8');
  assert.equal(csv.trim().split('\n').length, C.length + 1);
});
ok('全球研究頁統計由資料庫產生', () => {
  const h = fs.readFileSync(new URL('global/index.html', dist), 'utf8');
  const intl = G.items.filter((g) => g.country !== 'TW').length;
  assert.ok(new RegExp(`<b[^>]*>${intl}</b><span[^>]*>國際實證資料`).test(h));
  assert.ok(new RegExp(`<b[^>]*>${G.items.filter((g) => g.evidence_type === 'C').length}</b><span[^>]*>企業財報`).test(h));
  assert.ok(!/台灣第一|最權威/.test(h));
  const me = fs.readFileSync(new URL('methodology/index.html', dist), 'utf8'); assert.ok(me.includes(`<b>${intl}</b><span>筆國際實證資料</span>`), '研究方法頁的國際資料筆數'); // 2026-12-24 起統計由首頁移到研究方法頁
});
ok('研究頁顯示全球案例並附來源', () => {
  for (const g of G.items.filter((x) => x.research_entry)) { const h = fs.readFileSync(new URL(`${g.research_entry}/index.html`, dist), 'utf8'); assert.ok(h.includes('全球市場研究') && h.includes(g.source_url.replace(/&/g, '&amp;')), g.case_id); }
});
ok('圖片審核頁不公開索引', () => { const h = fs.readFileSync(new URL('admin/images/index.html', dist), 'utf8'); assert.ok(h.includes('noindex')); });
ok('收入模式縮圖不再全部沿用分類圖', () => { const h = fs.readFileSync(new URL('category/fixed-income/index.html', dist), 'utf8'); assert.ok(h.includes('/pi-img/f-government-bond.svg')); });
console.log(`v8: ok（${n} 項）`);
