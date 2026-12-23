// 被動收入研究所：數字一致性與誤導防護（階段一）。node tests/pi_consistency.test.mjs
// 建置前執行（package.json 的 build 會先跑這支）：任何一項不一致就停止建置，部署也就不會發生。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { metrics, perMillion, scenarios, calcScenarios, CALCS, SAVINGS_DEDUCTION, DEFAULT_MARGINAL, sensitivity, costTotals } from '../src/lib/pi-calc.mjs';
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

// D. 互動試算的悲觀／樂觀與研究頁三種情境用同一份倍數
for (const id of ['high-dividend-etf', 'twd-deposit', 'whole-unit-rental']) {
  const e = E[id], m = metrics(e), sc = scenarios(e, m);
  const r = { bear: sc[0].gross / sc[1].gross, bull: sc[2].gross / sc[1].gross, bearLabel: 'x', bullLabel: 'y' };
  const calcId = id === 'high-dividend-etf' ? 'dividend' : id === 'twd-deposit' ? 'deposit' : 'rental';
  const p = Object.fromEntries(CALCS[calcId].inputs.map(([k, , d]) => [k, d]));
  const cs = calcScenarios(calcId, p, r), k = CALCS[calcId].driver[0];
  check(cs.length === 3 && cs[0].label.includes('x') && cs[2].label.includes('y'), `${id}：互動試算沒有用研究頁情境`);
  const base = CALCS[calcId].std(p, CALCS[calcId].run(p)), bear = CALCS[calcId].std({ ...p, [k]: p[k] * r.bear }, CALCS[calcId].run({ ...p, [k]: p[k] * r.bear }));
  for (const kk of ['econ', 'op', 'rev']) if (bear[kk] != null) check(Math.abs(cs[0][kk] - bear[kk]) < 1e-6, `${id}：悲觀情境 ${kk} 不一致`);
  check(!!base, `${id}：基準缺`);
}

// E. 同一指標全站一致：市場行情頁的百分比必須和研究頁事實相同
for (const x of market.items) {
  const e = E[x.entry], f = e?.facts.find((f) => f.k === x.fact);
  check(!!f, `行情 ${x.id} 找不到研究頁事實`);
  if (!f) continue;
  const p1 = x.value.match(/(\d+(?:\.\d+)?)\s*%/), p2 = f.v.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*%/);
  if (p1 && p2) check(p1[1] === p2[1], `行情 ${x.id} ${p1[1]}% 與研究頁 ${p2[1]}% 不一致`);
}

// O. 沒有成本的模式，成本敏感度沒有意義（研究頁不顯示）：確認至少這些頁的成本合計為 0
for (const id of ['twd-deposit', 'high-dividend-etf']) { const sc = E[id].scenario; check(costTotals(sc).total === 0 && new Set(sensitivity(E[id]).grid.map((r) => r.join())).size === 5, `${id}：成本 0 的敏感度假設不成立`); }

assert.deepEqual(fails, [], '\n' + fails.join('\n'));
console.log('pi_consistency：通過');
