// Simon 被動收入研究所：確定性計算公式（網站頁面、圖表、試算器與測試共用的單一公式來源）
// 模型 v0.3（2026-12-09）：現金流品質指數 CQI（Cash-flow Quality Index），取代 v0.2 的 SPI（避免與海外品牌縮寫撞名）。
// 所有情境皆為「不含貸款」的全額自有資金試算；槓桿情境只在房貸槓桿試算器中另外比較。
export const MODEL_VERSION = 'v0.3';
export const DEFAULT_MARGINAL = 0.12; // 115 年度所得淨額 61~138 萬元級距
export const TAX_BRACKETS_115 = [[610000, 0.05], [1380000, 0.12], [2770000, 0.2], [5190000, 0.3], [Infinity, 0.4]];
export const NHI_RATE = 0.0211, NHI_THRESHOLD = 20000, NHI_CAP = 10000000;
export const DIV_CREDIT_RATE = 0.085, DIV_CREDIT_CAP = 80000, DIV_SEPARATE_RATE = 0.28;
export const RENT_EXPENSE = 0.43;
export const RISK_FREE = 0.017; // 臺銀一年期定存固定 1.70%（掛牌 2026/11/10）
export const RISK_PREMIUM_STEP = 0.015; // 本金風險每高一級，要求多 1.5 個百分點
export const PLEDGE_CALL = 1.3; // 擔保維持率追繳門檻 130%
export const CQI_WEIGHTS = { safety: 0.2, stability: 0.15, replicability: 0.2, passivity: 0.15, efficiency: 0.1, entry: 0.05, liquidity: 0.05, resilience: 0.1 };
export const CQI_LABELS = { safety: '本金安全性', stability: '現金流穩定性', replicability: '可複製性', passivity: '被動程度', efficiency: '淨收益效率', entry: '進入門檻友善度', liquidity: '資產流動性', resilience: '抗景氣衰退' };
export const NATURE_LABEL = { inv: '投資收益', rent: '租賃/使用權收入', op: '營運利潤', fin: '融資現金流', sale: '資產出售/提領', prin: '本金返還', inst: '退休及制度給付' };
export const RANKED_NATURES = ['inv', 'rent', 'op'];
export const CAT_COLORS = { finance: '#2C6E9B', realestate: '#2F7A5B', business: '#B0552F', digital: '#6A4FA0' }; // 舊四大類（風險矩陣圖例）
export const NATURE_COLORS = { inv: '#2C6E9B', rent: '#2F7A5B', op: '#B0552F', fin: '#8A5A2B', sale: '#6B7785', prin: '#6B7785', inst: '#4A5568' };

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sum = (a) => a.reduce((s, x) => s + x, 0);

export function costTotals(sc) {
  const costs = sc.costs || [];
  const fixed = sum(costs.filter((c) => c.kind === 'fixed').map((c) => c.v));
  const variable = sum(costs.filter((c) => c.kind !== 'fixed').map((c) => c.v));
  return { fixed, variable, total: fixed + variable };
}

/** 所得稅估算（年）。回傳 null 代表稅制待查證，不估。 */
export function taxOf(sc, netPre, m = DEFAULT_MARGINAL) {
  const t = sc.tax || { model: 'unknown' };
  switch (t.model) {
    case 'interest': return Math.max(0, netPre) * m; // 未扣儲蓄投資特別扣除額 27 萬（偏保守）
    case 'dividend': { const g = sc.gross * (t.taxableShare ?? 1); return g * m - Math.min(g * DIV_CREDIT_RATE, DIV_CREDIT_CAP); } // 合併計稅，可能為負（退稅）
    case 'separate': return sc.gross * t.rate; // 分離課稅
    case 'rent': return Math.max(0, t.monthlyRent - (t.exempt || 0)) * t.months * (1 - t.expenseRate) * m;
    case 'other': case 'business': return Math.max(0, netPre) * m;
    case 'overseas': case 'none': return 0;
    default: return null;
  }
}

export const entryScore = (v) => (v == null ? null : v <= 1e5 ? 100 : v <= 5e5 ? 80 : v <= 1e6 ? 60 : v <= 3e6 ? 40 : v <= 1e7 ? 20 : 10);
/** 依本金風險調整的最低要求報酬（資本成本）：無風險利率＋每級 1.5 個百分點 */
export const hurdleOf = (principalRisk) => RISK_FREE + RISK_PREMIUM_STEP * (principalRisk - 1);
/** 淨收益效率分數：達到風險調整門檻＝50 分，每多（少）3 個百分點加（減）50 分；單一年度資料向 50 分收斂一半 */
export function efficiencyScore(yieldEcon, principalRisk, dataYears = 5) {
  if (yieldEcon == null) return null;
  let s = 50 + ((yieldEcon - hurdleOf(principalRisk)) / 0.03) * 50;
  if (dataYears < 3) s = 50 + (s - 50) * 0.5;
  return clamp(s, 0, 100);
}

export function metrics(entry, opts = {}) {
  const m = opts.marginal ?? DEFAULT_MARGINAL;
  const sc = opts.scenario || entry.scenario;
  const nature = entry.nature || 'inv';
  const out = { hasScenario: !!sc, anchored: !!sc?.anchored, rci: rciOf(entry), nature, ranked: false };
  if (!sc) { out.cqi = null; out.cqiReason = '關鍵數據不足，暫不試算'; return out; }
  const ct = costTotals(sc);
  const netPre = sc.gross - ct.total;
  const tax = taxOf(sc, netPre, m);
  const nhiBase = sc.tax?.model === 'dividend' ? sc.gross * (sc.tax.taxableShare ?? 1) : sc.gross;
  const nhi = sc.nhi ? Math.min(nhiBase, NHI_CAP) * NHI_RATE : 0;
  const netAfter = tax == null ? null : netPre - tax - nhi;
  const yieldPre = sc.capital > 0 ? netPre / sc.capital : null;
  // 本金會隨時間耗盡的資產（設備、裝修），若成本中未提列折舊，收益率需扣掉「本金回收」才不會高估
  const depr = !sc.principalRetained && !sc.depreciationIncluded && sc.years && sc.capital > 0 ? sc.capital / sc.years : 0;
  const yieldEcon = sc.capital > 0 ? (netPre - depr) / sc.capital : null;
  const cse = sc.capital > 0 && !sc.nonCapital ? (netPre / sc.capital) * 1e6 : null;
  const basisNet = netAfter ?? netPre;
  const payback = sc.principalRetained ? null : basisNet > 0 ? sc.capital / basisNet : Infinity;
  const varRatio = sc.gross > 0 ? ct.variable / sc.gross : 0;
  const breakevenGross = varRatio < 1 ? ct.fixed / (1 - varRatio) : null;
  const yearHours = Math.max(entry.monthlyHours * 12, 1);
  const troiMature = netPre / yearHours;
  const N = sc.years || 10;
  const troiLife = (netPre * N) / (entry.setupHours + entry.monthlyHours * 12 * N);
  const drop = entry.stress?.drop ?? 0.3;
  const stressedNet = sc.gross * (1 - drop) - ct.fixed - ct.variable * (1 - drop);
  const csi = netPre > 0 ? clamp(stressedNet / netPre, 0, 1) * 100 : 0;
  Object.assign(out, { ...ct, depr, yieldEcon, netPre, tax, nhi, netAfter, yieldPre, cse, payback, breakevenGross, troiMature, troiLife, stressedNet, csi, drop, years: N });
  out.stressSuite = stressSuite(entry, sc, ct, netPre);
  if (sc.nonCapital) { out.cqi = null; out.cqiReason = '非資本驅動型，收益率不具比較意義'; return out; }
  if (!sc.anchored) { out.cqi = null; out.cqiReason = '收益情境含關鍵假設、尚無市場數據錨定，不計分'; return out; }
  const parts = {
    safety: (6 - entry.principalRisk) * 20,
    stability: csi,
    replicability: out.rci.score,
    passivity: entry.passivity * 20,
    efficiency: efficiencyScore(yieldEcon, entry.principalRisk, sc.dataYears ?? 5),
    entry: entryScore(entry.minCapital?.v) ?? 50,
    liquidity: entry.liquidity * 20,
    resilience: (6 - entry.recessionRisk) * 20,
  };
  out.hurdle = hurdleOf(entry.principalRisk);
  out.cqiParts = parts;
  out.cqi = sum(Object.entries(CQI_WEIGHTS).map(([k, w]) => (parts[k] ?? 0) * w));
  out.grade = gradeOf(out.cqi);
  if (entry.principalRisk >= 4 && out.grade === 'A') { out.grade = 'B'; out.gradeCapped = true; }
  // 正式排名門檻：收益錨定市場數據、可信度 A/B、屬收益型本質、非限時優惠
  const why = [];
  if (!['A', 'B'].includes(entry.credibility)) why.push('資料可信度未達 B');
  if (!RANKED_NATURES.includes(nature)) why.push(`收入本質為「${NATURE_LABEL[nature]}」，不屬收益型`);
  if (sc.timeLimited) why.push('限時優惠，期滿後收益不同');
  out.ranked = why.length === 0;
  out.cqiReason = why.join('；') || null;
  return out;
}

/** 多維壓力測試：回傳各情境的年稅前淨現金流，不適用者 applicable=false */
export function stressSuite(entry, sc, ct, netPre) {
  const g = sc.gross, nat = entry.nature || 'inv';
  const isRent = nat === 'rent' || nat === 'op';
  const rows = [
    { k: 'revenue', label: entry.stress?.label || '收入下降 30%', net: g * (1 - (entry.stress?.drop ?? 0.3)) - ct.fixed - ct.variable * (1 - (entry.stress?.drop ?? 0.3)), applicable: true },
    { k: 'cost', label: '成本上升 20%', net: g - ct.total * 1.2, applicable: ct.total > 0 },
    { k: 'util', label: nat === 'rent' ? '空租／利用率下降 25%' : '來客／利用率下降 25%', net: g * 0.75 - ct.fixed - ct.variable * 0.75, applicable: isRent },
    { k: 'rate', label: '利率下降 1 個百分點', net: sc.capital > 0 ? g - sc.capital * 0.01 - ct.total : null, applicable: nat === 'inv' && entry.principalRisk <= 2 },
  ];
  for (const r of rows) r.delta = r.net == null ? null : r.net - netPre;
  return rows;
}

export const rciOf = (e) => ({ capital: e.rciCapital, system: e.rciSystem, score: ((e.rciCapital + e.rciSystem) / 2) * 20 });
export const gradeOf = (s) => (s == null ? null : s >= 70 ? 'A' : s >= 55 ? 'B' : s >= 40 ? 'C' : 'D');

export function rankKey(e, mt, priority) {
  switch (priority) {
    case 'safety': return -e.principalRisk * 10 + e.liquidity;
    case 'passive': return e.passivity * 10 - e.monthlyHours / 10;
    case 'liquidity': return e.liquidity * 10 - e.principalRisk;
    case 'cashflow': return mt.yieldEcon ?? -1;
    default: return mt.cqi ?? -1;
  }
}

/** FIRE：目標資產與達成月數（月複利、每月投入，報酬率為實質報酬） */
export function fire({ annualExpense, assets, monthly, realReturn, withdrawRate, otherIncome = 0 }) {
  const target = Math.max(0, annualExpense - otherIncome) / withdrawRate;
  const r = Math.pow(1 + realReturn, 1 / 12) - 1;
  let a = assets, months = 0;
  const path = [{ year: 0, assets: a }];
  while (a < target && months < 1200) {
    a = a * (1 + r) + monthly; months++;
    if (months % 12 === 0) path.push({ year: months / 12, assets: a });
  }
  if (months % 12 !== 0) path.push({ year: months / 12, assets: a });
  return { target, months: a >= target ? months : null, path };
}

export function marginalOf(netIncome) { for (const [cap, r] of TAX_BRACKETS_115) if (netIncome <= cap) return r; return 0.4; }

// ───────── 12 個互動試算器的共用公式：每個回傳 [{k 標籤, v 數值, f 格式, kind 類型}] ─────────
// kind：income 收入｜cost 費用｜tax 稅｜principal 本金／資產｜debt 借款｜warn 風險指標
const R = (k, v, f = 'money', kind = 'income', note) => ({ k, v, f, kind, note });
const pmt = (rate, n, pv) => (rate === 0 ? pv / n : (pv * rate) / (1 - Math.pow(1 + rate, -n)));

export const CALCS = {
  dividend: {
    title: '股息收入計算機', nature: 'inv', desc: '配息 ≠ 總報酬。股利所得部分可選合併計稅（8.5% 抵減，上限 8 萬）或分開計稅 28%。',
    inputs: [['principal', '投入本金', 1000000, 10000, '元'], ['yield', '年配息率', 5, 0.1, '%'], ['share', '其中屬股利所得（54C）比例', 100, 5, '%'], ['marginal', '邊際稅率', 12, 1, '%'], ['payouts', '每年配息次數', 4, 1, '次']],
    run: (p) => {
      const gross = p.principal * p.yield / 100, div = gross * p.share / 100, m = p.marginal / 100;
      const taxMerged = div * m - Math.min(div * DIV_CREDIT_RATE, DIV_CREDIT_CAP), taxSep = div * DIV_SEPARATE_RATE;
      const per = div / p.payouts, nhi = per >= NHI_THRESHOLD ? Math.min(per, NHI_CAP) * NHI_RATE * p.payouts : 0;
      const tax = Math.min(taxMerged, taxSep);
      return [R('年配息（稅前）', gross), R('其中股利所得', div, 'money', 'income'), R('合併計稅（負數為可退稅）', taxMerged, 'money', 'tax'), R('分開計稅 28%', taxSep, 'money', 'tax'),
        R('補充保費（單次 ≥ 2 萬才扣）', nhi, 'money', 'tax'), R('稅後實拿（取較低稅負）', gross - tax - nhi), R('每月平均', (gross - tax - nhi) / 12),
        R('提醒', null, 'text', 'warn', '配息可能來自本金或價差；請同時看含息總報酬與淨值變化。')];
    },
  },
  bond: {
    title: '債券收益計算機', nature: 'inv', desc: '票息是收入，利率變動造成的價格漲跌是本金變化；存續期間越長，價格越敏感。',
    inputs: [['amount', '投入金額', 1000000, 10000, '元'], ['coupon', '票面利率／配息率', 4.5, 0.1, '%'], ['duration', '存續期間', 7, 0.5, '年'], ['dy', '殖利率變動', 1, 0.25, '個百分點'], ['marginal', '邊際稅率（海外利息請填 0）', 0, 1, '%']],
    run: (p) => {
      const inc = p.amount * p.coupon / 100, priceChg = -p.duration * p.dy / 100 * p.amount;
      return [R('年利息收入（稅前）', inc), R('稅', inc * p.marginal / 100, 'money', 'tax'), R('利率變動造成的價格變化', priceChg, 'money', 'principal'),
        R('一年總報酬（利息＋價格）', inc - inc * p.marginal / 100 + priceChg, 'money', priceChg < 0 ? 'warn' : 'income'), R('需幾年利息才能補回價格損失', priceChg < 0 ? -priceChg / inc : 0, 'years', 'warn')];
    },
  },
  lending: {
    title: '股票出借計算機', nature: 'rent', desc: '借券費屬租賃所得；個人出借不保證成交，「出借期間比例」請保守填。',
    inputs: [['value', '願意出借的股票市值', 1000000, 10000, '元'], ['rate', '出借年費率', 1, 0.1, '%'], ['lentRatio', '一年中實際借出的時間比例', 30, 5, '%'], ['broker', '券商手續費（占出借收入）', 25, 1, '%'], ['marginal', '邊際稅率', 12, 1, '%']],
    run: (p) => {
      const fee = p.value * p.rate / 100 * p.lentRatio / 100, brokerFee = fee * p.broker / 100, net = fee - brokerFee;
      const tax = net * (1 - RENT_EXPENSE) * p.marginal / 100;
      return [R('借券費收入', fee), R('券商手續費', -brokerFee, 'money', 'cost'), R('所得稅（43% 費用率估）', -tax, 'money', 'tax'), R('稅後淨收入', net - tax), R('相當於市值的年化', (net - tax) / p.value, 'pct'),
        R('提醒', null, 'text', 'warn', '出借期間股票被借走，股東會與配息依合約處理；借券人違約由證交所或券商擔保機制處理（依管道不同）。')];
    },
  },
  pledge: {
    title: '股票質押利差與追繳壓力測試', nature: 'fin', desc: '借來的錢不是收入。這裡算的是利差與股價下跌多少會被追繳、處分。',
    inputs: [['collateral', '擔保股票市值', 2000000, 10000, '元'], ['ltv', '借款成數', 50, 5, '%'], ['loanRate', '借款年利率', 3.9, 0.1, '%'], ['reinvest', '借款再投入的年收益率', 5, 0.1, '%'], ['shock', '假設股價下跌', 30, 5, '%'], ['rateUp', '假設利率上升', 1, 0.25, '個百分點']],
    run: (p) => {
      const loan = p.collateral * p.ltv / 100, interest = loan * p.loanRate / 100, inc = loan * p.reinvest / 100;
      const ratio0 = p.collateral / loan, dropToCall = 1 - (PLEDGE_CALL * loan) / p.collateral;
      const ratioShock = p.collateral * (1 - p.shock / 100) / loan;
      return [R('借款金額（負債，不是收入）', loan, 'money', 'debt'), R('年利息', -interest, 'money', 'cost'), R('再投入年收益', inc), R('年利差', inc - interest, 'money', inc - interest >= 0 ? 'income' : 'warn'),
        R('利率上升後利差', inc - loan * (p.loanRate + p.rateUp) / 100, 'money', 'warn'), R('初始擔保維持率', ratio0, 'pct0', 'warn'),
        R('股價下跌多少會跌破 130%', dropToCall, 'pct', 'warn'), R(`下跌 ${p.shock}% 後維持率`, ratioShock, 'pct0', ratioShock < PLEDGE_CALL ? 'warn' : 'principal', ratioShock < PLEDGE_CALL ? '低於 130%：兩個營業日內須補繳，否則可能被處分' : '仍高於 130%'),
        R('需補繳金額（回到 130%）', ratioShock < PLEDGE_CALL ? PLEDGE_CALL * loan - p.collateral * (1 - p.shock / 100) : 0, 'money', 'warn')];
    },
  },
  rental: {
    title: '房地產出租報酬率計算機', nature: 'rent', desc: '毛報酬只看租金；淨報酬要扣空租、管理、修繕與持有稅。',
    inputs: [['price', '總價（含稅費、裝修）', 10000000, 100000, '元'], ['rent', '月租金', 21000, 500, '元'], ['vacancy', '每年空租月數', 1, 0.5, '月'], ['mgmt', '管理費與雜支（每月）', 1500, 100, '元'], ['repair', '修繕準備（每年）', 15000, 1000, '元'], ['holdTax', '房屋稅＋地價稅（每年）', 12000, 1000, '元'], ['marginal', '邊際稅率', 12, 1, '%']],
    run: (p) => {
      const gross = p.rent * (12 - p.vacancy), cost = p.mgmt * 12 + p.repair + p.holdTax, net = gross - cost;
      const tax = gross * (1 - RENT_EXPENSE) * p.marginal / 100;
      return [R('年租金收入（扣空租）', gross), R('年費用', -cost, 'money', 'cost'), R('稅前淨現金流', net), R('所得稅（43% 費用率）', -tax, 'money', 'tax'), R('稅後淨現金流', net - tax),
        R('毛租金報酬率', p.rent * 12 / p.price, 'pct'), R('淨報酬率（稅後）', (net - tax) / p.price, 'pct'), R('對照臺銀一年定存', RISK_FREE, 'pct', 'principal')];
    },
  },
  mortgage: {
    title: '房貸槓桿計算機', nature: 'fin', desc: '槓桿放大報酬也放大風險；這裡把自有資金報酬、月付與利率上升分開算。',
    inputs: [['price', '總價', 10000000, 100000, '元'], ['ltv', '貸款成數', 70, 5, '%'], ['rate', '房貸利率', 2.2, 0.05, '%'], ['years', '貸款年限', 30, 1, '年'], ['netRent', '年租金淨現金流（稅前、未扣房貸）', 200000, 5000, '元'], ['rateUp', '利率上升', 1, 0.25, '個百分點']],
    run: (p) => {
      const loan = p.price * p.ltv / 100, equity = p.price - loan, mp = pmt(p.rate / 100 / 12, p.years * 12, loan), mp2 = pmt((p.rate + p.rateUp) / 100 / 12, p.years * 12, loan);
      const yearInterest = loan * p.rate / 100, cf = p.netRent - mp * 12;
      return [R('自備款', equity, 'money', 'principal'), R('貸款（負債）', loan, 'money', 'debt'), R('每月本息', -mp, 'money', 'cost'), R('第一年利息約', -yearInterest, 'money', 'cost'),
        R('每年現金流（租金淨額−本息）', cf, 'money', cf >= 0 ? 'income' : 'warn'), R('自有資金現金報酬率', cf / equity, 'pct', cf >= 0 ? 'income' : 'warn'), R('租金涵蓋本息倍數', p.netRent / (mp * 12), 'x', 'warn'),
        R('利率上升後每月本息', -mp2, 'money', 'warn'), R('提醒', null, 'text', 'warn', '本息中的本金部分是存在房子裡的錢，不是費用；但現金流為負時需要其他收入支應。')];
    },
  },
  movable: {
    title: '動產租賃損益計算機', nature: 'rent', desc: '相機、露營車、設備等動產：一定要扣折舊（汰換），否則會把本金回收誤當獲利。',
    inputs: [['cost', '購置成本', 150000, 1000, '元'], ['life', '可用年限', 4, 1, '年'], ['residual', '期末殘值比例', 20, 5, '%'], ['daily', '日租金', 1200, 50, '元'], ['days', '每年出租天數', 60, 5, '天'], ['perRent', '每次出租變動成本（清潔、交通）', 150, 10, '元'], ['share', '平台或託租分潤', 0, 5, '%'], ['insurance', '保險與損壞準備（每年）', 6000, 500, '元']],
    run: (p) => {
      const gross = p.daily * p.days, varCost = p.perRent * p.days + gross * p.share / 100, depr = p.cost * (1 - p.residual / 100) / p.life;
      const net = gross - varCost - p.insurance, econ = net - depr, unit = p.daily * (1 - p.share / 100) - p.perRent;
      return [R('年租金收入', gross), R('變動成本與分潤', -varCost, 'money', 'cost'), R('保險與損壞準備', -p.insurance, 'money', 'cost'), R('稅前現金流', net),
        R('折舊（本金回收）', -depr, 'money', 'principal'), R('經濟淨收益（扣折舊）', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('經濟淨收益率', econ / p.cost, 'pct'),
        R('損益平衡出租天數', unit > 0 ? (p.insurance + depr) / unit : null, 'days', 'warn')];
    },
  },
  utilization: {
    title: '設備出租使用率計算機', nature: 'rent', desc: '設備出租的成敗由使用率決定。比較不同使用率下的經濟淨收益。',
    inputs: [['cost', '設備購置成本', 3000000, 10000, '元'], ['life', '可用年限', 10, 1, '年'], ['residual', '期末殘值比例', 25, 5, '%'], ['daily', '日租金（不含駕駛）', 10000, 500, '元'], ['dayCost', '每出租日變動成本（燃料、運輸、保養）', 2500, 100, '元'], ['fixed', '每年固定成本（保險、停放、檢驗）', 120000, 5000, '元']],
    run: (p) => {
      const depr = p.cost * (1 - p.residual / 100) / p.life, unit = p.daily - p.dayCost;
      const rows = [R('每年折舊', -depr, 'money', 'principal'), R('每年固定成本', -p.fixed, 'money', 'cost'), R('損益平衡出租天數', unit > 0 ? (p.fixed + depr) / unit : null, 'days', 'warn')];
      for (const u of [20, 40, 60, 80]) { const d = 365 * u / 100, econ = d * unit - p.fixed - depr; rows.push(R(`使用率 ${u}%（約 ${Math.round(d)} 天）經濟淨收益`, econ, 'money', econ >= 0 ? 'income' : 'warn')); }
      return rows;
    },
  },
  selfservice: {
    title: '自助事業損益計算機', nature: 'op', desc: '自助洗衣、販賣機、夾娃娃機：場租是固定成本，營業額下滑時虧損放大。',
    inputs: [['capex', '設備與裝修投入', 1500000, 10000, '元'], ['life', '設備汰換年限', 7, 1, '年'], ['monthRev', '月營業額', 90000, 1000, '元'], ['varPct', '變動成本（水電、耗材、分潤）占營業額', 35, 1, '%'], ['rent', '月場租', 25000, 500, '元'], ['otherFixed', '其他月固定成本（網路、保險、清潔）', 5000, 500, '元']],
    run: (p) => {
      const rev = p.monthRev * 12, varC = rev * p.varPct / 100, fixed = (p.rent + p.otherFixed) * 12, depr = p.capex / p.life, net = rev - varC - fixed, econ = net - depr;
      return [R('年營業額', rev), R('變動成本', -varC, 'money', 'cost'), R('固定成本（場租等）', -fixed, 'money', 'cost'), R('稅前現金流', net), R('設備汰換準備', -depr, 'money', 'principal'),
        R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('損益平衡月營業額（含汰換）', (fixed + depr) / 12 / (1 - p.varPct / 100), 'money', 'warn'), R('現金回本年數', net > 0 ? p.capex / net : null, 'years', 'warn')];
    },
  },
  digital: {
    title: '數位產品收入計算機', nature: 'op', desc: '把建置時間與獲客成本算進去；沒有流量，數位產品不會自己賣。',
    inputs: [['price', '售價', 990, 10, '元'], ['sales', '每月銷售數量', 30, 1, '份'], ['platform', '平台與金流抽成', 15, 1, '%'], ['ads', '每月廣告與獲客費用', 8000, 500, '元'], ['buildHours', '建置時間', 120, 10, '小時'], ['monthHours', '每月維護與客服時間', 10, 1, '小時'], ['hourValue', '你的時間價值', 500, 50, '元/時']],
    run: (p) => {
      const rev = p.price * p.sales, net = rev * (1 - p.platform / 100) - p.ads, timeCost = p.monthHours * p.hourValue, build = p.buildHours * p.hourValue;
      return [R('月營收', rev), R('平台抽成', -rev * p.platform / 100, 'money', 'cost'), R('獲客費用', -p.ads, 'money', 'cost'), R('月淨現金', net), R('扣時間成本後', net - timeCost, 'money', net - timeCost >= 0 ? 'income' : 'warn'),
        R('每件獲客成本（CAC）', p.sales > 0 ? p.ads / p.sales : null, 'money', 'warn'), R('建置時間回本月數', net - timeCost > 0 ? build / (net - timeCost) : null, 'months', 'warn'), R('實際時薪', p.monthHours > 0 ? net / p.monthHours : null, 'money', 'income')];
    },
  },
  withdraw: {
    title: '資產提領模擬器', nature: 'sale', desc: '提領是賣資產換現金，不是收益。比較平均報酬與「退休初期先遇到大跌」的差異。',
    inputs: [['assets', '退休時資產', 15000000, 100000, '元'], ['rate', '首年提領率', 4, 0.1, '%'], ['ret', '平均實質報酬', 4, 0.5, '%'], ['crash', '前兩年各下跌', 20, 5, '%']],
    run: (p) => {
      const W = p.assets * p.rate / 100, sim = (seq) => { let a = p.assets; for (let y = 1; y <= 50; y++) { a = a * (1 + seq(y)) - W; if (a <= 0) return y; } return null; };
      const base = sim(() => p.ret / 100), bad = sim((y) => (y <= 2 ? -p.crash / 100 : p.ret / 100));
      return [R('每年提領（含賣出本金）', W, 'money', 'principal'), R('平均報酬下：資產可支撐', base, 'yearsOrMore', base ? 'warn' : 'income'), R('前兩年大跌：資產可支撐', bad, 'yearsOrMore', bad ? 'warn' : 'income'),
        R('提醒', null, 'text', 'warn', '同樣的平均報酬，下跌出現在退休初期會讓資產更早耗盡（報酬順序風險）。')];
    },
  },
};

export function fmtMoney(x) {
  if (x == null || !isFinite(x)) return '—';
  const s = x < 0 ? '−' : '';
  const v = Math.abs(x);
  if (v >= 1e8) return s + (v / 1e8).toFixed(2).replace(/\.?0+$/, '') + ' 億';
  if (v >= 1e4) return s + (v / 1e4).toFixed(v >= 1e6 ? 0 : 1).replace(/\.0$/, '') + ' 萬';
  return s + Math.round(v).toLocaleString('zh-TW') + ' 元';
}
export const fmtPct = (x, d = 2) => (x == null || !isFinite(x) ? '—' : (x * 100).toFixed(d) + '%');
export const fmtYears = (x) => (x == null ? '不適用' : !isFinite(x) ? '無法回本' : x.toFixed(1) + ' 年');
export function fmtCalc(r) {
  const v = r.v;
  switch (r.f) {
    case 'text': return '';
    case 'pct': return fmtPct(v);
    case 'pct0': return v == null ? '—' : (v * 100).toFixed(0) + '%';
    case 'x': return v == null || !isFinite(v) ? '—' : v.toFixed(2) + ' 倍';
    case 'years': return v == null ? '不適用' : v.toFixed(1) + ' 年';
    case 'yearsOrMore': return v == null ? '50 年以上' : v + ' 年';
    case 'months': return v == null ? '無法回本' : v.toFixed(1) + ' 個月';
    case 'days': return v == null ? '無法損益平衡' : Math.ceil(v) + ' 天';
    default: return fmtMoney(v);
  }
}
