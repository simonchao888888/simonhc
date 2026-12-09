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

// ───────── V6.0 新工具：法規邊界、守恆、零利率、極端值，以及 Python 獨立計算比對 ─────────
test('當舖：第 19 條天數計息（30→1、35→1、36→1.5、45→1.5、46→2、60→2 個月）', () => {
  for (const [d, m] of [[1, 1], [30, 1], [35, 1], [36, 1.5], [45, 1.5], [46, 2], [60, 2]]) assert.equal(C.pawn({ amount: 1e5, rate: 30, days: d }).billedMonths, m, `${d} 天`);
});
test('當舖：年利率 > 30% 或倉棧費 > 5% 拒絕；超過 3 個月＋5 日提示流當', () => {
  assert.throws(() => C.pawn({ amount: 1e5, rate: 30.1, days: 30 }), /30%/); assert.throws(() => C.pawn({ amount: 1e5, rate: 20, days: 30, storagePct: 5.1 }), /5%/);
  assert.ok(C.pawn({ amount: 1e5, rate: 20, days: 96 }).beyondTerm); assert.ok(!C.pawn({ amount: 1e5, rate: 20, days: 95 }).beyondTerm);
  near(C.pawn({ amount: 1e5, rate: 24, days: 30 }).interest, 2000, 1e-9);
});
test('汽車平息：50 萬、3.5%、60 期 → 實際年利率 ≈ 6.736%（Python 獨立計算 6.7361）', () => near(C.flatVsAmortized({ principal: 5e5, flatRate: 3.5, months: 60 }).effectiveAnnualPct, 6.7361, 0.001));
test('汽車平息：零利率 → 0%', () => assert.equal(C.flatVsAmortized({ principal: 5e5, flatRate: 0, months: 60 }).effectiveAnnualPct, 0));
test('合會：每期所有人收付合計為 0（內標、外標、各得標期）', () => {
  for (const type of ['inner', 'outer']) for (const k of [1, 2, 6, 12]) {
    const h = C.hui({ shares: 12, amount: 5000, bid: 400, myTurn: k, type });
    assert.ok(h.matrix.every((r) => Math.abs(r.reduce((a, b) => a + b, 0)) < 1e-6), `${type} ${k}`);
  }
});
test('合會：標息 0 時每個人收付相等；會首淨額 0', () => {
  for (const k of [1, 3, 10]) assert.equal(C.hui({ shares: 10, amount: 10000, bid: 0, myTurn: k }).net, 0);
});
test('合會：內標最後得標者淨收入 = 各期標息合計；外標最後得標者 = 其他死會標息合計', () => {
  assert.equal(C.hui({ shares: 11, amount: 10000, bid: 1000, myTurn: 11, type: 'inner' }).net, 9000);
  assert.equal(C.hui({ shares: 11, amount: 10000, bid: 1000, myTurn: 11, type: 'outer' }).net, 9000);
});
test('合會：標息須小於會款、得標期數範圍檢查', () => {
  assert.throws(() => C.hui({ shares: 10, amount: 1000, bid: 1000, myTurn: 3 })); assert.throws(() => C.hui({ shares: 10, amount: 1000, bid: 10, myTurn: 11 }));
});
test('民間借貸：10 萬、月息 2%、預扣 5,000、12 期只繳息 → 年化 ≈ 34.29%（Python 34.285）', () => near(C.privateLoan({ principal: 1e5, monthlyRate: 2, months: 12, upfront: 5000 }).effectiveAnnualPct, 34.285, 0.01));
test('民間借貸：零利率無費用 → 0%；預扣費用 ≥ 本金拒絕', () => {
  near(C.privateLoan({ principal: 1e5, monthlyRate: 0, months: 12 }).effectiveAnnualPct, 0, 1e-6); assert.throws(() => C.privateLoan({ principal: 1e5, monthlyRate: 1, months: 12, upfront: 1e5 }));
});
test('資產負債：槓桿倍數 = 資產 ÷ 淨值；負債 ≥ 資產時倍數為 null', () => {
  const b = C.balanceSheet({ cash: 1e6, realEstate: 9e6, mortgage: 6e6 }); near(b.leverage, 2.5, 1e-9); near(b.debtRatio, 60, 1e-9);
  assert.equal(C.balanceSheet({ cash: 1, mortgage: 2 }).leverage, null);
});
test('多重借貸：加權平均利率與月付合計', () => {
  const m = C.multiDebt([{ balance: 1e6, rate: 2, months: 240 }, { balance: 3e5, rate: 8, months: 60 }]);
  near(m.weightedRate, (2e6 + 2.4e6) / 1.3e6, 1e-9); near(m.monthly, C.pmt(1e6, 2, 240) + C.pmt(3e5, 8, 60), 1e-6);
});
test('債券質押：存續期間 7、利率 +1 → 價格 −7%；利率上升多少碰到追繳', () => {
  const b = C.bondPledgeStress({ marketValue: 2e6, duration: 7, loan: 1e6, callRatio: 130, shock: 1 });
  near(b.priceChangePct, -7, 1e-9); near(b.shockToCallPct, (1 - 1.3 * 0.5) / 7 * 100, 1e-9);
});
test('保單借款：不繳息時利息滾入，超過價值準備金的年度', () => {
  const p = C.policyLoan({ loan: 8e5, rate: 5, years: 10, cashValue: 1e6 }); assert.equal(p.lapseYear, 5); // 80 萬 × 1.05^5 = 1,021,025 > 100 萬
  assert.equal(C.policyLoan({ loan: 8e5, rate: 5, years: 10, cashValue: 1e6, payInterest: 1 }).lapseYear, null);
});
test('設備租賃：隱含年利率 ≈ 8.41%（Python 獨立計算比對）；租金總額 = 價格時為 0%', () => {
  near(C.leaseCost({ price: 1e6, down: 1e5, rent: 28000, months: 36, buyout: 10000 }).effectiveAnnualPct, 8.4129, 0.001);
  near(C.leaseCost({ price: 1.2e6, rent: 1e5, months: 12 }).effectiveAnnualPct, 0, 1e-6);
});
test('提前清償：全額清償省下全部剩餘利息；違約金扣除', () => {
  const p = C.prepayment({ balance: 1e6, rate: 3, months: 120, prepay: 1e6, penaltyPct: 1 });
  near(p.interestSavedKeepTerm, C.pmt(1e6, 3, 120) * 120 - 1e6, 0.01); near(p.net, p.interestSavedKeepTerm - 1e4, 0.01);
  const z = C.prepayment({ balance: 1e6, rate: 0, months: 100, prepay: 5e5 }); near(z.interestSavedKeepTerm, 0, 1e-6);
});
test('債務到期分布：比例合計 100%', () => {
  const d = C.debtMaturity([{ balance: 1e5, months: 6 }, { balance: 3e5, months: 30 }, { balance: 6e5, months: 200 }]);
  near(d.buckets.reduce((a, b) => a + b.pct, 0), 100, 1e-9); near(d.shortTermPct, 10, 1e-9);
});
test('金融槓桿：5 倍槓桿時資產下跌 20% 淨值歸零；不輸出「安全倍數」', () => {
  const l = C.leverage({ equity: 1e6, debt: 4e6, assetReturn: 6, debtRate: 3 }); near(l.multiple, 5, 1e-9); near(l.wipeoutDropPct, 20, 1e-9); near(l.roe, 18, 1e-9);
  assert.ok(!('safeMultiple' in l));
  near(C.leverage({ equity: 1e6, debt: 0, assetReturn: 5, debtRate: 0 }).roe, 5, 1e-9);
});
