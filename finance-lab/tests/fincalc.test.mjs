// 金融公式單元測試與邊界條件測試：node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/js/fincalc.js';

const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b} (±${tol})`);

test('pmt：1,000 萬、2.2%、30 年 ≈ 37,970（與既有 simonhc 測試及 Python 獨立計算一致）', () => {
  assert.equal(Math.round(C.pmt(10_000_000, 2.2, 360)), 37970);
});
test('pmt：利率 0 → 本金平均', () => assert.equal(C.pmt(3_600_000, 0, 360), 10000));
test('pmt：本金 0 → 0', () => assert.equal(C.pmt(0, 2, 12), 0));
test('pmt：負利率與非整數期數拒絕', () => {
  assert.throws(() => C.pmt(1e6, -1, 12)); assert.throws(() => C.pmt(1e6, 2, 12.5)); assert.throws(() => C.pmt(1e6, 2, 0));
});

test('amortize：本息攤還總還款 = 月付 × 期數，期末餘額 0', () => {
  const a = C.amortize({ principal: 10_000_000, rate: 2.2, years: 30 });
  near(a.totalPaid, C.pmt(10_000_000, 2.2, 360) * 360, 1);
  near(a.rows.at(-1).balance, 0, 1e-6);
  near(a.rows.reduce((s, x) => s + x.principal, 0), 10_000_000, 1e-4);
});
test('amortize：本金平均攤還第一期 = 本金/期數 + 首月利息，逐期遞減', () => {
  const a = C.amortize({ principal: 1_200_000, rate: 3, years: 10, method: 'principal' });
  near(a.firstPayment, 10_000 + 3000, 1e-6);
  assert.ok(a.rows[1].payment < a.rows[0].payment);
});
test('amortize：寬限期內只繳息，寬限後月付跳升', () => {
  const a = C.amortize({ principal: 10_000_000, rate: 2.4, years: 30, graceMonths: 36 });
  near(a.firstPayment, 20_000, 1e-6);
  near(a.paymentAfterGrace, C.pmt(10_000_000, 2.4, 324), 1e-6);
  near(a.rows.at(-1).balance, 0, 1e-6);
});
test('amortize：邊界值檢查', () => {
  assert.throws(() => C.amortize({ principal: 0, rate: 2, years: 20 }));
  assert.throws(() => C.amortize({ principal: 1e6, rate: 2, years: 41 }));
  assert.throws(() => C.amortize({ principal: 1e6, rate: 2, years: 1, graceMonths: 12 }));
  assert.throws(() => C.amortize({ principal: 1e6, rate: 31, years: 20 }));
  assert.doesNotThrow(() => C.amortize({ principal: 1, rate: 0, years: 1 }));
});

test('loanCost：無費用時年百分率 = 名目利率', () => near(C.loanCost({ principal: 1_000_000, rate: 3, years: 5 }).apr, 3, 1e-4));
test('loanCost：開辦費使年百分率高於名目利率', () => {
  const c = C.loanCost({ principal: 1_000_000, rate: 3, years: 5, upfrontFees: 10_000 });
  assert.ok(c.apr > 3.3 && c.apr < 3.5, String(c.apr));
  near(c.totalCost, c.totalInterest + 10_000, 1e-6);
});
test('loanCost：費用 ≥ 本金拒絕', () => assert.throws(() => C.loanCost({ principal: 1e5, rate: 3, years: 1, upfrontFees: 1e5 })));

test('pledge：市值 200 萬、借 100 萬 → 維持率 200%、跌 35% 到 130%', () => {
  const p = C.pledge({ collateralValue: 2_000_000, loan: 1_000_000 });
  near(p.ratio, 200); near(p.dropToCall, 35); near(p.dropToLiquidation, 40);
  assert.equal(p.belowCall, false);
});
test('pledge：低於追繳門檻時計算應償還金額', () => {
  const p = C.pledge({ collateralValue: 1_200_000, loan: 1_000_000 });
  assert.equal(p.belowCall, true); near(p.dropToCall, 0); near(p.repayToRestore, 1_000_000 - 1_200_000 / 1.3, 1e-6);
});
test('pledge：門檻不合理拒絕', () => assert.throws(() => C.pledge({ collateralValue: 1, loan: 1, callRatio: 120, liquidationRatio: 130 })));

test('cashflow：儲蓄率、負債比、緊急預備月數', () => {
  const c = C.cashflow({ income: 100_000, fixed: 30_000, variable: 20_000, debt: 30_000, liquidAssets: 480_000 });
  assert.equal(c.net, 20_000); near(c.savingsRate, 20); near(c.debtRatio, 30); near(c.emergencyMonths, 6);
});
test('cashflow：收入 0 時比率回傳 null 而不是 Infinity', () => {
  const c = C.cashflow({ income: 0, fixed: 1000 }); assert.equal(c.savingsRate, null); assert.equal(c.debtRatio, null);
});

test('grace：寬限期會增加總利息', () => {
  const g = C.grace({ principal: 10_000_000, rate: 2.2, years: 30, graceMonths: 60 });
  assert.ok(g.extraInterest > 0); assert.ok(g.paymentJump > 0); near(g.graceInterestOnly, 10_000_000 * 0.022 / 12, 1e-6);
});

test('compound：100 萬、年 6%、年複利 10 年 ≈ 1,790,847.7', () => near(C.compound({ principal: 1_000_000, rate: 6, years: 10, perYear: 1 }).futureValue, 1_790_847.70, 0.5));
test('compound：報酬 0 → 終值 = 投入', () => { const c = C.compound({ principal: 100, monthly: 10, rate: 0, years: 2 }); near(c.futureValue, 340, 1e-9); near(c.gain, 0, 1e-9); });
test('compound：月複利有效年利率 > 名目', () => assert.ok(C.compound({ principal: 1, rate: 12, years: 1, perYear: 12 }).effectiveAnnualRate > 12.68));

test('inflation：100 萬、2%、10 年實質 ≈ 820,348', () => near(C.inflation({ amount: 1_000_000, rate: 2, years: 10 }).realValue, 820_348.3, 0.5));
test('inflation：0 年不變', () => near(C.inflation({ amount: 500, rate: 3, years: 0 }).realValue, 500, 1e-9));

test('rateStress：加碼 1% 月付上升、負擔率計算', () => {
  const s = C.rateStress({ principal: 10_000_000, rate: 2.2, years: 30, income: 150_000 });
  assert.equal(s.rows.length, 4); assert.equal(s.rows[0].diff, 0); assert.ok(s.rows[2].diff > 4000 && s.rows[2].diff < 6000);
  near(s.rows[0].burden, (s.base / 150_000) * 100, 1e-9);
});

test('irr：已知現金流', () => near(C.irr([-100, 110]), 0.1, 1e-7));

// V5.3 極端值與錯誤處理
test('極端值：40 年、20% 高利率仍為有限正數，總還款 > 本金', () => {
  const p = C.pmt(10_000_000, 20, 480); assert.ok(Number.isFinite(p) && p > 10_000_000 * 0.2 / 12);
});
test('極端值：本金 10 億元不溢位', () => assert.ok(Number.isFinite(C.pmt(1e9, 2.2, 360))));
test('零利率：寬限期不增加利息', () => {
  const g = C.grace({ principal: 1_200_000, rate: 0, years: 10, graceMonths: 24 });
  near(g.extraInterest, 0, 1e-6); near(g.graceInterestOnly, 0, 1e-9);
});
test('零利率：壓力測試基準月付 = 本金 / 期數', () => {
  const s = C.rateStress({ principal: 3_600_000, rate: 0, years: 30, income: 100_000 });
  near(s.base, 10_000, 1e-6); assert.ok(s.rows[1].diff > 0);
});
test('錯誤處理：非數字或負數輸入拒絕，不回傳 NaN', () => {
  for (const bad of [NaN, -1, Infinity]) {
    let threw = false, v;
    try { v = C.pmt(bad, 2, 360); } catch { threw = true; }
    assert.ok(threw || (Number.isFinite(v) && v >= 0), `pmt(${bad}) 回傳 ${v}`);
  }
});
test('質押：市值為 0 時給出清楚錯誤訊息而不是除以零', () => {
  assert.throws(() => C.pledge({ collateralValue: 0, loan: 1_000_000 }), /市值與借款須大於 0/);
});
