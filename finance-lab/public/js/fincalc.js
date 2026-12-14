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

// ───────── V6.0 融資百科新增工具（全部瀏覽器本機運算） ─────────
const pos = (x, name) => { const v = num(x, name); req(v >= 0, `${name} 不可為負`); return v; };
/** 穩健版 IRR：從 0 附近向外掃描找出符號改變的區間再二分（合會等多次正負交替的現金流也適用）；找不到回傳 null */
export function irrScan(flows) {
  const npv = (rate) => flows.reduce((s, cf, i) => s + cf / Math.pow(1 + rate, i), 0);
  const grid = [0];
  for (let k = 1; k <= 400; k++) { grid.push(k * 0.0025); grid.push(-k * 0.0024); }
  let best = null;
  for (const g of grid) {
    const a = g, b = g >= 0 ? g + 0.0025 : g - 0.0024;
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo <= -0.99) continue;
    const fl = npv(lo), fh = npv(hi);
    if (fl === 0) return lo;
    if (fl * fh < 0) { best = [lo, hi]; break; }
  }
  if (!best) return null;
  let [lo, hi] = best, fLo = npv(lo);
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2, f = npv(mid); if (Math.abs(f) < 1e-10) return mid; if (f * fLo < 0) hi = mid; else { lo = mid; fLo = f; } }
  return (lo + hi) / 2;
}

/** 以每期現金流求期利率，再換算年化（複利）；flows[0] 為第 0 期 */
export function periodicToAnnual(flows, perYear = 12) {
  const r = irrScan(flows);
  return r == null || !Number.isFinite(r) ? null : (Math.pow(1 + r, perYear) - 1) * 100;
}

/**
 * 當舖借款成本（依當舖業法第 11、19、20、21 條）
 * 第 19 條：一個月內以一個月計；逾月後最初 5 日不計、超過 5 日以半個月計、超過 15 日以一個月計；不得預扣利息及費用。
 * 本工具以 30 日為一個月計算天數（實務以曆月計，請以當票記載為準）。
 */
export function pawn({ amount, rate, days, storagePct = 0 }) {
  const A = pos(amount, '借款金額'), R = pos(rate, '年利率'), D = pos(days, '借款天數'), S = pos(storagePct, '倉棧費率');
  req(A > 0, '借款金額須大於 0'); req(D >= 1 && Number.isInteger(D), '借款天數須為 1 以上的整數');
  req(R <= 30, '當舖業法第 11 條：年利率最高不得超過 30%'); req(S <= 5, '當舖業法第 20 條：倉棧費最高不得超過收當金額 5%');
  const full = Math.floor(D / 30), rem = D - full * 30;
  let months = D <= 30 ? 1 : full + (rem === 0 ? 0 : rem <= 5 ? 0 : rem <= 15 ? 0.5 : 1);
  const interest = A * R / 100 / 12 * months, storage = A * S / 100, total = interest + storage;
  return { billedMonths: months, interest: r2(interest), storage: r2(storage), total: r2(total), redeem: r2(A + total),
    simpleAnnualPct: (total / A) / (D / 365) * 100, beyondTerm: D > 95, note: D > 95 ? '已超過最短滿當期限 3 個月＋5 日寬限，未取贖或順延時質當物所有權可能移轉給當舖（第 21 條）' : '' };
}

/** 汽機車分期：平息（以原始本金計息）與本息攤還的實際年利率比較 */
export function flatVsAmortized({ principal, flatRate, months }) {
  const P = pos(principal, '貸款金額'), F = pos(flatRate, '平息年利率'), N = num(months, '期數');
  req(P > 0, '貸款金額須大於 0'); req(Number.isInteger(N) && N >= 1 && N <= 120, '期數須為 1–120 的整數');
  const totalInterest = P * F / 100 * (N / 12), payment = (P + totalInterest) / N;
  const flows = [-P, ...Array(N).fill(payment)];
  const apr = F === 0 ? 0 : periodicToAnnual(flows);
  const r = irrScan(flows), nominalApr = (r ?? 0) * 1200;
  const sameRatePayment = pmt(P, F, N);
  return { payment: r2(payment), totalInterest: r2(totalInterest), effectiveAnnualPct: apr, nominalAnnualPct: nominalApr,
    amortizedPayment: r2(sameRatePayment), amortizedInterest: r2(sameRatePayment * N - P) };
}

/**
 * 合會（標會）現金流與 IRR。會單約定：
 * inner＝內標：未得標（活會）會員每期繳「會款－標息」，已得標（死會）會員與會首繳全額會款。
 * outer＝外標：活會會員繳全額會款，死會會員之後每期繳「會款＋自己得標時的標息」，會首繳全額會款。
 * 第 1 期由會首收取（不標）；最後一期無人競標，標息為 0。每期假設相同標息 bid（實際每期標息不同，請依會單逐期輸入）。
 * shares＝總會份數（含會首）；myTurn＝我在第幾期得標（2..shares），會首請填 1。
 */
export function hui({ shares, amount, bid, myTurn, type = 'inner', bids = null }) {
  const N = num(shares, '會份數'), M = pos(amount, '每份會款'), K = num(myTurn, '得標期數');
  req(Number.isInteger(N) && N >= 3 && N <= 60, '會份數須為 3–60 的整數'); req(M > 0, '會款須大於 0');
  req(Number.isInteger(K) && K >= 1 && K <= N, `得標期數須為 1–${N}`); req(type === 'inner' || type === 'outer', '標會方式須為內標或外標');
  const B = Array.from({ length: N + 1 }, (_, t) => (t <= 1 || t === N ? 0 : bids ? pos(bids[t] ?? 0, '標息') : pos(bid, '標息')));
  req(B.every((b) => b < M), '標息須小於會款');
  // 會份 0＝會首，會份 s（1..N-1）於第 s+1 期得標
  const pay = (s, t) => { // 會份 s 在第 t 期要繳多少（得標者當期不繳）
    const winT = s === 0 ? 1 : s + 1;
    if (t === winT) return 0;
    if (s === 0) return t === 1 ? 0 : M;               // 會首第 1 期收錢，之後每期繳全額
    const dead = winT < t;
    if (type === 'inner') return dead ? M : M - B[t];
    return dead ? M + B[winT] : M;
  };
  const matrix = [];
  for (let t = 1; t <= N; t++) {
    const winner = t === 1 ? 0 : t - 1;
    const row = Array.from({ length: N }, (_, s) => -pay(s, t));
    row[winner] = -row.reduce((acc, x, s) => (s === winner ? acc : acc + x), 0);
    matrix.push(row);
  }
  const me = K === 1 ? 0 : K - 1;
  const flows = matrix.map((row) => row[me]);
  const paid = flows.filter((x) => x < 0).reduce((a, x) => a - x, 0), received = flows.filter((x) => x > 0).reduce((a, x) => a + x, 0);
  let exposure = 0, run = 0;
  for (const f of flows) { run += f; exposure = Math.max(exposure, -run); }
  const r = flows.some((x) => x > 0) && flows.some((x) => x < 0) ? irrScan(flows) : null;
  return { flows: flows.map(r2), paid: r2(paid), received: r2(received), net: r2(received - paid),
    monthlyIrrPct: r == null ? null : r * 100, annualPct: r == null ? null : (Math.pow(1 + r, 12) - 1) * 100,
    meaning: received - paid < 0 ? '整體是借錢：年化數字代表你的資金成本' : received - paid > 0 ? '整體是存錢：年化數字代表你的報酬（未計倒會風險）' : '收付相等',
    maxExposure: r2(exposure), role: K === 1 ? '會首' : K === N ? '最後得標（活會到最後）' : `第 ${K} 期得標`, matrix };
}

/** 民間借貸實際年化成本：月息、預扣費用、只繳息或本息攤還 */
export function privateLoan({ principal, monthlyRate, months, upfront = 0, method = 'interest' }) {
  const P = pos(principal, '借款金額'), m = pos(monthlyRate, '月息'), N = num(months, '期數'), U = pos(upfront, '預扣費用');
  req(P > 0, '借款金額須大於 0'); req(Number.isInteger(N) && N >= 1 && N <= 360, '期數須為 1–360 的整數'); req(U < P, '預扣費用須小於借款金額');
  const flows = [-(P - U)];
  let total = 0;
  if (method === 'interest') { for (let i = 1; i <= N; i++) { const f = P * m / 100 + (i === N ? P : 0); flows.push(f); total += f; } }
  else { const p = pmt(P, m * 12, N); for (let i = 1; i <= N; i++) { flows.push(p); total += p; } }
  const annual = periodicToAnnual(flows);
  return { netReceived: r2(P - U), totalRepay: r2(total), totalCost: r2(total - (P - U)), statedAnnualPct: m * 12, effectiveAnnualPct: annual,
    above16: m * 12 > 16 || (annual ?? 0) > 16 };
}

/** 資產負債表與槓桿倍數 */
export function balanceSheet({ cash = 0, investments = 0, realEstate = 0, otherAssets = 0, mortgage = 0, creditLoans = 0, pledgeLoans = 0, otherDebts = 0 }) {
  const A = [cash, investments, realEstate, otherAssets].map((x, i) => pos(x, ['現金', '投資', '不動產', '其他資產'][i])).reduce((a, b) => a + b, 0);
  const L = [mortgage, creditLoans, pledgeLoans, otherDebts].map((x, i) => pos(x, ['房貸', '信貸', '質借', '其他負債'][i])).reduce((a, b) => a + b, 0);
  req(A > 0, '總資產須大於 0');
  const E = A - L;
  return { assets: A, liabilities: L, equity: E, debtRatio: L / A * 100, leverage: E > 0 ? A / E : null, liquidRatio: L > 0 ? (pos(cash, '現金') + pos(investments, '投資')) / L * 100 : null };
}

/** 多重借貸總成本：最多 5 筆，各自本息攤還 */
export function multiDebt(list) {
  req(Array.isArray(list) && list.length >= 1 && list.length <= 5, '請輸入 1–5 筆借款');
  const rows = list.filter((d) => num(d.balance, '餘額') > 0).map((d, i) => {
    const P = pos(d.balance, '餘額'), R = pos(d.rate, '年利率'), N = num(d.months, '剩餘期數');
    req(Number.isInteger(N) && N >= 1 && N <= 480, `第 ${i + 1} 筆剩餘期數須為 1–480 的整數`);
    const p = pmt(P, R, N);
    return { name: d.name || `借款 ${i + 1}`, balance: P, rate: R, months: N, payment: p, interest: p * N - P };
  });
  req(rows.length > 0, '至少要有一筆餘額大於 0 的借款');
  const bal = rows.reduce((a, r) => a + r.balance, 0);
  return { rows, monthly: rows.reduce((a, r) => a + r.payment, 0), totalInterest: rows.reduce((a, r) => a + r.interest, 0), balance: bal,
    weightedRate: rows.reduce((a, r) => a + r.rate * r.balance, 0) / bal };
}

/** 債券質押壓力測試：以修正存續期間估算利率上升造成的價格變動（一階近似，未含凸性） */
export function bondPledgeStress({ marketValue, duration, loan, callRatio = 130, shock = 1 }) {
  const V = pos(marketValue, '債券市值'), D = pos(duration, '修正存續期間'), L = pos(loan, '借款金額'), C = num(callRatio, '追繳門檻'), S = num(shock, '利率變動');
  req(V > 0 && L > 0, '市值與借款須大於 0'); req(D <= 40, '存續期間請輸入 0–40 年'); req(C > 100, '追繳門檻須大於 100%');
  const chg = -D * S / 100, newV = Math.max(0, V * (1 + chg));
  const ratio0 = V / L * 100, ratio1 = newV / L * 100;
  const shockToCall = D > 0 ? Math.max(0, (1 - C / 100 * L / V) / D * 100) : null; // 利率上升多少個百分點會碰到追繳
  return { priceChangePct: chg * 100, newValue: r2(newV), ratioBefore: ratio0, ratioAfter: ratio1, belowCall: ratio1 < C, shockToCallPct: shockToCall };
}

/** 保單借款利息累積：未繳利息滾入本金（年複利），比較保單價值準備金 */
export function policyLoan({ loan, rate, years, cashValue, cashGrowth = 0, payInterest = 0 }) {
  const L = pos(loan, '借款金額'), R = pos(rate, '年利率'), Y = num(years, '年數'), V = pos(cashValue, '保單價值準備金'), G = num(cashGrowth, '價值準備金年成長率');
  req(L > 0 && V > 0, '借款與保單價值準備金須大於 0'); req(Number.isInteger(Y) && Y >= 1 && Y <= 50, '年數須為 1–50 的整數');
  const rows = []; let bal = L, cv = V, lapseYear = null;
  for (let y = 1; y <= Y; y++) {
    const int = bal * R / 100;
    if (!Number(payInterest)) bal += int;
    cv *= 1 + G / 100;
    rows.push({ year: y, balance: r2(bal), interest: r2(int), cashValue: r2(cv) });
    if (lapseYear == null && bal >= cv) lapseYear = y;
  }
  return { rows, finalBalance: r2(bal), lapseYear, startRatio: L / V * 100 };
}

/** 企業設備租賃成本：以頭期款、月租金與期末購買價推算隱含年利率 */
export function leaseCost({ price, down = 0, rent, months, buyout = 0 }) {
  const P = pos(price, '設備價格'), D = pos(down, '頭期款'), M = pos(rent, '月租金'), N = num(months, '期數'), B = pos(buyout, '期末購買價');
  req(P > 0 && M > 0, '設備價格與月租金須大於 0'); req(D < P, '頭期款須小於設備價格'); req(Number.isInteger(N) && N >= 1 && N <= 120, '期數須為 1–120 的整數');
  const flows = [-(P - D), ...Array.from({ length: N }, (_, i) => M + (i === N - 1 ? B : 0))];
  const total = D + M * N + B;
  return { totalPaid: r2(total), extraOverPrice: r2(total - P), effectiveAnnualPct: periodicToAnnual(flows) };
}

/** 提前清償：部分還本後「維持期數降月付」與「維持月付縮期數」兩種做法 */
export function prepayment({ balance, rate, months, prepay, penaltyPct = 0 }) {
  const B = pos(balance, '貸款餘額'), R = pos(rate, '年利率'), N = num(months, '剩餘期數'), X = pos(prepay, '提前還款金額'), F = pos(penaltyPct, '違約金比率');
  req(B > 0, '貸款餘額須大於 0'); req(Number.isInteger(N) && N >= 1 && N <= 480, '剩餘期數須為 1–480 的整數'); req(X > 0 && X <= B, '提前還款金額須大於 0 且不超過餘額');
  const p0 = pmt(B, R, N), base = p0 * N - B, penalty = X * F / 100, nb = B - X;
  if (nb === 0) return { penalty: r2(penalty), oldPayment: r2(p0), interestSavedKeepTerm: r2(base), interestSavedShorten: r2(base), newPayment: 0, newMonths: 0, net: r2(base - penalty) };
  const p1 = pmt(nb, R, N), keepTerm = base - (p1 * N - nb);
  const r = R / 1200;
  let n2 = r === 0 ? Math.ceil(nb / p0) : Math.ceil(-Math.log(1 - nb * r / p0) / Math.log(1 + r));
  n2 = Math.max(1, Math.min(N, n2));
  const p2last = pmt(nb, R, n2), shorten = base - (p2last * n2 - nb);
  return { penalty: r2(penalty), oldPayment: r2(p0), newPayment: r2(p1), newMonths: n2, interestSavedKeepTerm: r2(keepTerm), interestSavedShorten: r2(shorten), net: r2(Math.max(keepTerm, shorten) - penalty) };
}

/** 債務到期分布：依剩餘期限分組 */
export function debtMaturity(list) {
  req(Array.isArray(list) && list.length >= 1, '請輸入至少一筆借款');
  const buckets = [['1 年內', 12], ['1–3 年', 36], ['3–5 年', 60], ['5 年以上', Infinity]].map(([k, lim]) => ({ label: k, limit: lim, amount: 0 }));
  let total = 0;
  for (const d of list) {
    const b = pos(d.balance, '餘額'), m = pos(d.months, '剩餘月數'); if (!b) continue;
    total += b; buckets.find((x) => m <= x.limit).amount += b;
  }
  req(total > 0, '至少要有一筆餘額大於 0 的借款');
  return { total, buckets: buckets.map((x) => ({ label: x.label, amount: x.amount, pct: x.amount / total * 100 })), shortTermPct: buckets[0].amount / total * 100 };
}

/** 金融槓桿損益與風險：股東權益報酬、資產下跌與利率上升的單一與複合壓力測試 */
export function leverage({ equity, debt, assetReturn, debtRate, drop = 20, rateUp = 1 }) {
  const E = pos(equity, '自有資金'), D = pos(debt, '借款'), ra = num(assetReturn, '資產年報酬率'), rd = pos(debtRate, '借款年利率');
  const x = pos(drop, '資產下跌幅度'), u = pos(rateUp, '利率上升');
  req(E > 0, '自有資金須大於 0'); req(x <= 100, '下跌幅度不可超過 100%');
  const A = E + D;
  const roe = (A * ra / 100 - D * rd / 100) / E * 100;
  const scen = (dropPct, rate) => { const left = A * (1 - dropPct / 100) - D - D * rate / 100; return { equityAfter: left, change: (left - E) / E * 100 }; };
  return { assets: A, multiple: A / E, roe, noLeverageReturn: ra, wipeoutDropPct: D > 0 ? E / A * 100 : 100,
    scenarios: [
      { name: '基準（一年）', ...scen(-ra, rd) },
      { name: `資產下跌 ${x}%`, ...scen(x, rd) },
      { name: `利率上升 ${u} 個百分點`, ...scen(-ra, rd + u) },
      { name: `複合：下跌 ${x}%＋利率上升 ${u} 個百分點`, ...scen(x, rd + u) },
    ] };
}
