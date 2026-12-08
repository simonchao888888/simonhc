// 金融圖解的計算（與網站試算器共用 public/js/fincalc.js 的公式）；全部為假設案例，圖上標示假設與公式。
import { amortize, grace, pledge } from '../../public/js/fincalc.js';

/** 本息平均攤還：逐年加總本金與利息、年底餘額 */
export function amortYearly({ principal, rate, years }) {
  const a = amortize({ principal, rate, years });
  const out = [];
  for (let y = 0; y < years; y++) {
    const rows = a.rows.slice(y * 12, y * 12 + 12);
    out.push({ year: y + 1, principal: rows.reduce((n, r) => n + r.principal, 0), interest: rows.reduce((n, r) => n + r.interest, 0), balance: rows[rows.length - 1].balance });
  }
  return { monthly: a.firstPayment, totalInterest: a.totalInterest, totalPaid: a.totalPaid, years: out };
}

/** 寬限期：逐月應繳金額（有寬限期 vs 沒有寬限期） */
export function graceSeries({ principal, rate, years, graceMonths }) {
  const g = amortize({ principal, rate, years, graceMonths });
  const n = amortize({ principal, rate, years, graceMonths: 0 });
  return { withGrace: g.rows.map((r) => r.payment), noGrace: n.rows.map((r) => r.payment), summary: grace({ principal, rate, years, graceMonths }) };
}

/** 每年付息一次的固定票息債券價格：P = Σ C/(1+y)^t + F/(1+y)^n */
export function bondPrice({ face = 100, coupon, years, y }) {
  const c = face * coupon / 100, r = y / 100;
  let p = 0;
  for (let t = 1; t <= years; t++) p += c / (1 + r) ** t;
  return p + face / (1 + r) ** years;
}
export function priceYieldCurve({ face = 100, coupon, years, from = 0, to = 6, step = 0.1 }) {
  const pts = [];
  for (let y = from; y <= to + 1e-9; y += step) pts.push({ y: +y.toFixed(2), p: bondPrice({ face, coupon, years, y }) });
  return pts;
}
/** 債券現金流：期初買入（負）、每年票息、到期本金 */
export function bondCashflows({ face, coupon, years, price = face }) {
  const c = face * coupon / 100;
  return [{ t: 0, coupon: 0, principal: -price }, ...Array.from({ length: years }, (_, i) => ({ t: i + 1, coupon: c, principal: i + 1 === years ? face : 0 }))];
}

/** 質押：股價跌幅 → 擔保維持率 */
export function pledgeCurve({ collateralValue, loan, maxDrop = 45, step = 1 }) {
  const pts = [];
  for (let d = 0; d <= maxDrop + 1e-9; d += step) pts.push({ drop: d, ratio: (collateralValue * (1 - d / 100)) / loan * 100 });
  return pts;
}
export const pledgeThresholds = ({ collateralValue, loan }) => ({
  r130: pledge({ collateralValue, loan, callRatio: 130, liquidationRatio: 120 }).dropToCall,
  r120: pledge({ collateralValue, loan, callRatio: 130, liquidationRatio: 120 }).dropToLiquidation,
  initial: (collateralValue / loan) * 100,
});

/** 保單借款：未繳利息每年滾入本金，第幾年本息超過保單價值準備金 */
export function policyLoanPath({ loan, rate, reserve, years = 8 }) {
  const rows = [];
  let bal = loan, cross = null;
  for (let y = 0; y <= years; y++) {
    if (y > 0) bal = bal * (1 + rate / 100);
    rows.push({ year: y, balance: Math.round(bal) });
    if (cross === null && bal > reserve) cross = y;
  }
  return { rows, cross };
}
