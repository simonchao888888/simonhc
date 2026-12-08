// Simon 金融知識研究所｜試算公式庫（瀏覽器與 Node 測試共用，純函式、不傳送任何資料）
// 金額單位：元；利率單位：年利率 %（例如 2.5 代表 2.5%）

const r2 = (x) => Math.round(x * 100) / 100;
const num = (v, name) => {
  const x = Number(v);
  if (!Number.isFinite(x)) throw new RangeError(`${name} 必須是數字`);
  return x;
};
const req = (cond, msg) => { if (!cond) throw new RangeError(msg); };

/** 本息平均攤還的每期付款 */
export function pmt(principal, annualRatePct, months) {
  const P = num(principal, '本金'), n = num(months, '期數'), r = num(annualRatePct, '利率') / 1200;
  req(P >= 0, '本金不可為負'); req(n >= 1 && Number.isInteger(n), '期數須為正整數'); req(r > -1 / 12 && r >= 0, '利率不可為負');
  if (P === 0) return 0;
  return r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
}

/**
 * 房貸攤還表
 * @param {object} o { principal, rate, years, graceMonths=0, method='annuity'|'principal' }
 * 寬限期內只繳利息；寬限期後於剩餘期數內攤還
 */
export function amortize({ principal, rate, years, graceMonths = 0, method = 'annuity' }) {
  const P = num(principal, '本金'), R = num(rate, '利率'), Y = num(years, '年限'), G = num(graceMonths, '寬限期');
  req(P > 0, '貸款金額須大於 0'); req(R >= 0 && R <= 30, '利率須介於 0%–30%'); req(Y >= 1 && Y <= 40, '年限須介於 1–40 年');
  const N = Math.round(Y * 12);
  req(Number.isInteger(G) && G >= 0 && G < N, '寬限期須為 0 以上且小於總期數的整數');
  const r = R / 1200, rows = [];
  let bal = P, totalInterest = 0;
  for (let m = 1; m <= N; m++) {
    const interest = bal * r;
    let principalPaid;
    if (m <= G) principalPaid = 0;
    else if (method === 'principal') principalPaid = P / (N - G);
    else principalPaid = pmt(bal, R, N - m + 1) - interest;
    if (m === N) principalPaid = bal; // 最後一期結清尾差
    bal = Math.max(0, bal - principalPaid);
    totalInterest += interest;
    rows.push({ month: m, payment: interest + principalPaid, interest, principal: principalPaid, balance: bal });
  }
  const afterGrace = rows[G] ?? rows[rows.length - 1];
  return {
    months: N,
    firstPayment: rows[0].payment,
    paymentAfterGrace: afterGrace.payment,
    maxPayment: Math.max(...rows.map((x) => x.payment)),
    totalInterest,
    totalPaid: P + totalInterest,
    rows,
  };
}

/** 依現金流計算內部報酬率（每期），以二分法求解；flows[0] 為期初（正數＝實拿到的錢） */
export function irr(flows, lo = -0.99, hi = 1) {
  const npv = (rate) => flows.reduce((s, cf, i) => s + cf / Math.pow(1 + rate, i), 0);
  let fLo = npv(lo), fHi = npv(hi);
  req(fLo * fHi <= 0, '現金流無法求出唯一利率');
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2, f = npv(mid);
    if (Math.abs(f) < 1e-9) return mid;
    if (f * fLo < 0) { hi = mid; fHi = f; } else { lo = mid; fLo = f; }
  }
  return (lo + hi) / 2;
}

/**
 * 借款總成本（總費用年百分率概念）
 * @param {object} o { principal, rate, years, upfrontFees=0, monthlyFee=0 }
 * 實拿金額 = 本金 − 一次性費用；每月付出 = 月付金 + 每月帳管費
 */
export function loanCost({ principal, rate, years, upfrontFees = 0, monthlyFee = 0 }) {
  const P = num(principal, '本金'), F = num(upfrontFees, '一次性費用'), M = num(monthlyFee, '每月費用');
  req(F >= 0 && M >= 0, '費用不可為負'); req(F < P, '一次性費用須小於借款金額');
  const a = amortize({ principal: P, rate, years });
  const n = a.months, pay = a.rows.map((x) => x.payment + M);
  const monthly = irr([P - F, ...pay.map((p) => -p)]);
  const apr = monthly * 12 * 100;
  const totalCost = a.totalInterest + F + M * n;
  return { apr, monthlyPayment: a.firstPayment + M, totalInterest: a.totalInterest, totalFees: F + M * n, totalCost, netReceived: P - F, months: n };
}

/**
 * 質押維持率
 * 維持率 = 擔保品市值 ÷ 借款餘額 × 100%
 * @returns { ratio, dropToCall, dropToLiquidation, topUpCash }
 */
export function pledge({ collateralValue, loan, callRatio = 130, liquidationRatio = 120 }) {
  const V = num(collateralValue, '擔保品市值'), L = num(loan, '借款金額'), C = num(callRatio, '追繳維持率'), Q = num(liquidationRatio, '處分維持率');
  req(V > 0 && L > 0, '市值與借款須大於 0'); req(C > 100 && Q > 100 && C >= Q, '維持率門檻須大於 100% 且追繳門檻不低於處分門檻');
  const ratio = (V / L) * 100;
  const dropToCall = Math.max(0, 1 - (C / 100) * L / V) * 100;
  const dropToLiquidation = Math.max(0, 1 - (Q / 100) * L / V) * 100;
  // 若已低於追繳門檻：須償還多少本金才能回到門檻（L' = V / (C/100)）
  const repayToRestore = ratio < C ? L - V / (C / 100) : 0;
  return { ratio, dropToCall, dropToLiquidation, repayToRestore, belowCall: ratio < C, belowLiquidation: ratio < Q };
}

/**
 * 家庭現金流
 * @param {object} o { income, fixed, variable, debt, savings, liquidAssets }
 */
export function cashflow({ income, fixed = 0, variable = 0, debt = 0, liquidAssets = 0 }) {
  const I = num(income, '月收入'), Fx = num(fixed, '固定支出'), V = num(variable, '變動支出'), D = num(debt, '每月還款'), A = num(liquidAssets, '可動用存款');
  req(I >= 0 && Fx >= 0 && V >= 0 && D >= 0 && A >= 0, '金額不可為負');
  const spend = Fx + V + D;
  const net = I - spend;
  return {
    net,
    savingsRate: I > 0 ? (net / I) * 100 : null,
    debtRatio: I > 0 ? (D / I) * 100 : null,
    emergencyMonths: spend > 0 ? A / spend : null,
    survivalMonthsNoIncome: spend > 0 ? A / spend : null,
  };
}

/** 寬限期／只繳息比較：有無寬限期的月付與總利息差異 */
export function grace({ principal, rate, years, graceMonths }) {
  const withG = amortize({ principal, rate, years, graceMonths });
  const noG = amortize({ principal, rate, years, graceMonths: 0 });
  return {
    graceInterestOnly: withG.firstPayment,
    afterGracePayment: withG.paymentAfterGrace,
    normalPayment: noG.firstPayment,
    paymentJump: withG.paymentAfterGrace - withG.firstPayment,
    extraInterest: withG.totalInterest - noG.totalInterest,
    totalInterestWithGrace: withG.totalInterest,
    totalInterestNoGrace: noG.totalInterest,
  };
}

/** 複利：期初本金＋每月定額投入，依年複利次數計算終值 */
export function compound({ principal = 0, monthly = 0, rate, years, perYear = 12 }) {
  const P = num(principal, '本金'), M = num(monthly, '每月投入'), R = num(rate, '年報酬率'), Y = num(years, '年數'), k = num(perYear, '複利次數');
  req(P >= 0 && M >= 0, '金額不可為負'); req(Y > 0 && Y <= 80, '年數須介於 0–80'); req([1, 2, 4, 12, 365].includes(k), '複利次數須為 1、2、4、12 或 365');
  req(R > -100, '報酬率須大於 -100%');
  // 將名目年利率依複利次數換算成等效月利率
  const effAnnual = Math.pow(1 + R / 100 / k, k) - 1;
  const rm = Math.pow(1 + effAnnual, 1 / 12) - 1;
  const n = Math.round(Y * 12);
  const fvP = P * Math.pow(1 + rm, n);
  const fvM = rm === 0 ? M * n : M * ((Math.pow(1 + rm, n) - 1) / rm);
  const contributed = P + M * n;
  const series = [];
  for (let y = 1; y <= Math.ceil(Y); y++) {
    const m = Math.min(n, y * 12);
    series.push(P * Math.pow(1 + rm, m) + (rm === 0 ? M * m : M * ((Math.pow(1 + rm, m) - 1) / rm)));
  }
  return { futureValue: fvP + fvM, contributed, gain: fvP + fvM - contributed, effectiveAnnualRate: effAnnual * 100, series };
}

/** 通膨購買力：今天的 amount 元，在年通膨 rate% 下 years 年後的實質購買力 */
export function inflation({ amount, rate, years }) {
  const A = num(amount, '金額'), R = num(rate, '通膨率'), Y = num(years, '年數');
  req(A >= 0, '金額不可為負'); req(R > -50 && R < 100, '通膨率須介於 -50%–100%'); req(Y >= 0 && Y <= 80, '年數須介於 0–80');
  const f = Math.pow(1 + R / 100, Y);
  return { realValue: A / f, neededNominal: A * f, lossPct: (1 - 1 / f) * 100 };
}

/** 利率壓力測試：基準利率加碼後的月付變化（本息平均攤還、剩餘期數） */
export function rateStress({ principal, rate, years, shocks = [0.5, 1, 2], income = 0 }) {
  const base = pmt(principal, rate, Math.round(years * 12));
  const I = num(income, '月收入');
  return {
    base,
    rows: [0, ...shocks].map((s) => {
      const p = pmt(principal, rate + s, Math.round(years * 12));
      return { shock: s, rate: rate + s, payment: p, diff: p - base, burden: I > 0 ? (p / I) * 100 : null };
    }),
  };
}

export const fmt = (x, d = 0) => (x == null || !Number.isFinite(x) ? '—' : x.toLocaleString('zh-TW', { minimumFractionDigits: d, maximumFractionDigits: d }));
export { r2 };
