// 被動收入研究所：數字一致性與誤導防護（階段一）。node tests/pi_consistency.test.mjs
// 建置前執行（package.json 的 build 會先跑這支）：任何一項不一致就停止建置，部署也就不會發生。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BENCHMARK, metrics, perMillion, scaleToCapital, cashMinCapital, ownPreset, OWN_CALC, CALCS, SAVINGS_DEDUCTION, DEFAULT_MARGINAL, sensitivity, costTotals } from '../src/lib/pi-calc.mjs';
import { isFinQuery } from '../src/lib/pi-search.mjs';
const rd = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const entries = rd('../src/data/passive_income/entries.json');
const E = Object.fromEntries(entries.map((e) => [e.id, e]));
const market = rd('../src/data/passive_income/market.json');
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

// A. 搜尋提示：一般搜尋不得出現融資提示；融資字一定要出現；hidden 一定要真的隱藏
for (const q of ['定存', '收租', '0050', '高股息', 'REITs', '車位', '太陽能']) check(!isFinQuery(q), `搜「${q}」不該出現融資提示`);
for (const q of ['股票質押', '房屋增貸', '以房養老', '保單借款', '售後回租']) check(isFinQuery(q), `搜「${q}」應出現融資提示`);
for (const f of ['../src/styles/pi.css', '../src/styles/global.css']) check(/\[hidden\]\{display:none!important\}/.test(fs.readFileSync(new URL(f, import.meta.url), 'utf8')), `${f} 缺 [hidden]{display:none!important}`);

// B. 存款利息稅：頁面寫可用 27 萬扣除額的，試算一定要扣；試算結果和稅務文字一致
for (const e of entries) {
  const t = e.scenario?.tax;
  if (t?.savingsDeduction) {
    check(/27 萬/.test(e.tax), `${e.id}：試算扣了 27 萬扣除額，稅務文字卻沒寫`);
    const m = metrics(e);
    const expect = Math.max(0, e.scenario.gross - SAVINGS_DEDUCTION) * DEFAULT_MARGINAL;
    check(Math.abs(m.tax - expect) < 1, `${e.id}：稅 ${m.tax} ≠ 依扣除額計算的 ${expect}`);
    const used = metrics(e, { savingsLeft: 0 });
    check(Math.abs(used.tax - e.scenario.gross * DEFAULT_MARGINAL) < 1, `${e.id}：扣除額用完時稅額錯誤`);
  }
  if (t?.model === 'interest' && /27 萬元?內.{0,6}(全數|可以全數)扣除|可使用每戶 27 萬|可依規定使用儲蓄投資特別扣除額/.test(e.tax)) check(t.savingsDeduction, `${e.id}：稅務文字說可用 27 萬扣除額，試算卻沒扣`);
}
check(Math.round(perMillion(E['twd-deposit'], metrics(E['twd-deposit'])).month) === Math.round(E['twd-deposit'].scenario.gross / 12), '台幣定存每 100 萬每月應等於稅前利息 ÷ 12（27 萬內不課稅）');
{ // 互動試算：其他存款利息 0 → 不課稅；用完 → 全額課稅
  const p = { principal: 1e6, rate: 1.825, payouts: 12, marginal: 12, used: 0, cpi: 2 };
  const tax = (q) => -CALCS.deposit.run(q).find((r) => r.k === '所得稅').v;
  check(Math.abs(tax(p)) < 1e-9, '定存試算：27 萬內應不課所得稅');
  check(Math.abs(tax({ ...p, used: 270000 }) - 18250 * 0.12) < 1, '定存試算：扣除額用完時應全額課稅');
}

// C. 配息型：主要數字只能是股利或利息支撐的部分；價格下跌造成的高配息率不得讓項目往前排
for (const e of entries) {
  const sc = e.scenario; if (!sc) continue;
  check(!(sc.tax?.model === 'dividend' && (sc.tax.taxableShare ?? 1) < 1), `${e.id}：配息含非股利來源，應把價差與平準金移到 extraDist`);
  if (sc.extraDist) check(sc.extraDist.v > 0 && !!sc.extraDist.label, `${e.id}：extraDist 格式錯誤`);
}
{
  const e = E['high-dividend-etf'], pm = perMillion(e, metrics(e));
  check(e.scenario.gross / e.scenario.capital <= 0.69 / 27.97 + 1e-6, '高股息 ETF 主要數字超過成分股股利支撐的水準');
  check(pm.month < perMillion(E['twd-deposit'], metrics(E['twd-deposit'])).month * 2, '高股息 ETF 每月現金流異常偏高（是否又把價差算進來？）');
}
// 設備型：每 100 萬的主要數字已扣本金回收
for (const e of entries) { const m = metrics(e), pm = perMillion(e, m); if (pm && m.depr > 0) check(pm.month < pm.cashYear / 12, `${e.id}：每 100 萬的主要數字沒有扣本金回收`); }

// B2. 研究頁的「換成你的數字」試算器：帶入後的收入與經濟淨收益必須和研究頁相同
for (const e of entries) {
  const sc = e.scenario; if (!sc) continue;
  const m = metrics(e); if (m.netPre == null) continue;
  const st = OWN_CALC.std(ownPreset(sc, m), OWN_CALC.run(ownPreset(sc, m))), want = (m.netAfter ?? m.netPre) - (m.depr || 0) - (m.priceLoss || 0);
  check(Math.abs(st.econ - want) <= 5 + Math.abs(sc.gross) * 1e-5, `${e.id}：試算器 ${Math.round(st.econ)} ≠ 研究頁 ${Math.round(want)}`);
}
// B3. 放大本金：27 萬以上利息要課稅、限額優惠不得等比例放大
{
  const S = (id, cap) => scaleToCapital(perMillion(E[id], metrics(E[id])), cap);
  check(Math.abs(S('twd-deposit', 3e7).year - (547500 - (547500 - 270000) * 0.12 - 547500 * 0.0211)) < 1, '定存 3,000 萬：超過 27 萬的利息沒有課稅');
  { // 三個頁面同一個答案：百萬本金頁＝健檢＝工具頁存款試算器
    const p = { ...Object.fromEntries(CALCS.deposit.inputs.map(([k, , d]) => [k, d])), principal: 3e7, rate: 1.825 };
    check(Math.abs(CALCS.deposit.std(p, CALCS.deposit.run(p)).op - S('twd-deposit', 3e7).year) < 1, '定存 3,000 萬：百萬本金頁與存款試算器不同');
  }
  check(S('post-office-time-savings', 1e7).month < 8200, '郵局 1,000 萬：沒有改用大額利率');
  check(cashMinCapital(E['whole-unit-rental']) >= 1e7, '整層出租的門檻不能含貸款');
  for (const e of entries) if (e.scenario?.nonCapital) check(!OWN_CALC.run(ownPreset(e.scenario, metrics(e))).some((r) => r.f === 'pct'), `${e.id}：非資本型不該顯示收益率`);
  { const e = E['co-living'], q = { ...ownPreset(e.scenario, metrics(e)), gross: 9e6 }; const r = OWN_CALC.run(q); check(r[1].v + q.gross <= 0 || r[2].v < 0, '虧損頁改成獲利後沒有課稅'); }
  check(S('twd-deposit', 1e7).note?.includes('0.895%'), '定存 1,000 萬：沒有提示大額利率');
  check(Math.abs(S('digital-savings', 3e7).year - 10500) < 1 && S('digital-savings', 3e7).capped, '數位帳戶優惠只到 30 萬，不能放大');
}

// D. 研究頁只有一套情境：已有「三種情境」時，試算器不再畫 ±20%
check(/single=\{!!scen\}/.test(fs.readFileSync(new URL('../src/pages/passive-income/[slug].astro', import.meta.url), 'utf8')), '研究頁試算器沒有關掉第二套情境');

// E. 同一指標全站一致：市場行情頁的百分比必須和研究頁事實相同
for (const x of market.items) {
  const e = E[x.entry], f = e?.facts.find((f) => f.k === x.fact);
  check(!!f, `行情 ${x.id} 找不到研究頁事實`);
  if (!f) continue;
  const p1 = x.value.match(/(\d+(?:\.\d+)?)\s*%/), p2 = f.v.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*%/);
  for (const n of x.value.replace(/,/g, '').match(/\d+(?:\.\d+)?/g) || []) check(f.v.replace(/,/g, '').includes(n), `行情 ${x.id} 的 ${n} 不在研究頁事實中`);
  if (p1 && p2) check(p1[1] === p2[1], `行情 ${x.id} ${p1[1]}% 與研究頁 ${p2[1]}% 不一致`);
}

// E2. 情境收入都要能由算式重算；和行情頁共用的數字要相同
for (const e of entries) {
  const sc = e.scenario; if (!sc) continue;
  if (sc.anchored) check(sc.grossCalc?.length > 0, `${e.id}：有市場數據錨定的試算沒有收入算式`);
  if (sc.grossCalc?.length) { const g = sc.grossCalc.reduce((a, [, x]) => a * x, 1); check(Math.abs(g - sc.gross) <= Math.max(1, sc.gross * 0.001), `${e.id}：收入 ${sc.gross} 與算式 ${Math.round(g)} 不符`); }
}
{
  const has = (id, x) => E[id].scenario.grossCalc.some(([, v]) => Math.abs(v - x) < 1e-9), mk = (id) => market.items.find((m) => m.id === id);
  check(has('twd-deposit', BENCHMARK.rate) && has('twd-deposit', mk('bot-1y').num / 100), '定存試算、比較基準與行情頁的臺銀利率不同');
  check(has('suite-subletting', mk('hc-rent-suite').num), '套房分租試算與行情頁月租不同');
  check(has('rooftop-solar', mk('fit-115').num), '屋頂光電試算與行情頁躉購費率不同');
  check(has('usd-deposit', mk('bot-usd-1y').num / 100), '美元定存試算與行情頁利率不同');
  check(has('digital-savings', mk('richart-new').num / 100), '數位帳戶試算與行情頁利率不同');
  check(has('shop-rental', Number(E['shop-rental'].facts.find((f) => f.k === mk('hc-shop').fact).v.match(/每坪 ([\d,]+) 元/)[1].replace(',', ''))), '店面試算與研究頁每坪月租不同');
  check(has('parking-space', mk('hc-park-rent').num), '車位試算與行情頁月租不同');
  { // 整層出租：月租用 Simon 提供的 25,000 元；不得低於實價登錄 3 房中位數，也不得高過查到的開價上緣；兩頁用同一個租金
    const w = E['whole-unit-rental'].scenario, p = E['public-interest-landlord'].scenario, rj = rd('../src/data/rent.json').regions.city.rooms['3'].rent;
    check(w.gross === p.gross && w.tax.monthlyRent === p.tax.monthlyRent && w.gross === w.tax.monthlyRent * 12, '整層出租與公益出租人的租金不同');
    check(w.tax.monthlyRent >= rj && w.tax.monthlyRent <= 43600, `整層月租 ${w.tax.monthlyRent} 不在實價登錄 3 房中位數 ${rj} 與查到的開價之間`);
    check(Math.abs(metrics(E['public-interest-landlord']).tax - (25000 - 15000) * 11 * 0.57 * 0.12) < 1 && Math.abs(metrics(E['whole-unit-rental']).tax - 25000 * 11 * 0.57 * 0.12) < 1, '租金所得稅算錯（公益出租人每月先扣 15,000 元）');
    const q = { ...Object.fromEntries(CALCS.rental.inputs.map(([k, , d]) => [k, d])), rent: 15000, exempt: 15000 }; check(CALCS.rental.run(q).find((r) => /所得稅/.test(r.k)).v === 0 || Math.abs(CALCS.rental.run(q).find((r) => /所得稅/.test(r.k)).v) < 1e-9, '月租 15,000 元的公益出租人不該課稅');
  }
}
// E3. 任何研究頁提到「臺銀一年期定存」都要和比較基準相同（寫明舊利率、機動、數位帳戶或大額的除外）
for (const e of entries) for (const [f, v] of Object.entries(e)) {
  if (f === 'changes') continue;
  const s = JSON.stringify(v);
  for (const m of s.matchAll(/(?:臺銀|台銀|臺灣銀行|台灣銀行)[^。；"]{0,30}?(\d\.\d{2,3})%/g)) {
    if (!/一年/.test(m[0])) continue;
    const near = s.slice(Math.max(0, m.index - 40), m.index + m[0].length + 24);
    if (Number(m[1]) !== BENCHMARK.rate * 100 && !/升息前|原本|由 1|舊|機動|大額|500 萬|美元|數位帳戶/.test(near)) check(false, `${e.id}.${f}：臺銀一年期定存寫 ${m[1]}%，比較基準是 ${BENCHMARK.text}`);
  }
}

// O. 沒有成本的模式，成本敏感度沒有意義（研究頁不顯示）：確認至少這些頁的成本合計為 0
for (const id of ['twd-deposit', 'high-dividend-etf']) { const sc = E[id].scenario; check(costTotals(sc).total === 0 && new Set(sensitivity(E[id]).grid.map((r) => r.join())).size === 5, `${id}：成本 0 的敏感度假設不成立`); }

assert.deepEqual(fails, [], '\n' + fails.join('\n'));
console.log('pi_consistency：通過');
