// Simon 被動收入研究所：確定性計算公式（網站頁面、圖表、試算器與測試共用的單一公式來源）
// 模型 v0.3（2026-12-09）：現金流品質指數 CQI（Cash-flow Quality Index），取代 v0.2 的 SPI（避免與海外品牌縮寫撞名）。
// 模型 v0.4（2026-12-09）：可複製性改為六項拆解（標準化、自動化、時間依賴、邊際成本、市場擴張、資金人力難度）。
// 所有情境皆為「不含貸款」的全額自有資金試算；槓桿情境只在房貸槓桿試算器中另外比較。
// 模型 V1.0（2026-12-09）：四個獨立核心維度 CQI（現金流品質）／RCI（可複製性）／PI（被動程度）／DCI（資料可信度）；
// CQI 等級改用文字（優質／良好／普通／偏弱），與 DCI（高／中／低）及來源等級（A／B／C）分開，避免混淆；正式排名需通過資料資格檢查。
export const MODEL_VERSION = 'V1.0';
export const DEFAULT_MARGINAL = 0.12; // 115 年度所得淨額 61~138 萬元級距
export const TAX_BRACKETS_115 = [[610000, 0.05], [1380000, 0.12], [2770000, 0.2], [5190000, 0.3], [Infinity, 0.4]];
export const NHI_RATE = 0.0211, NHI_THRESHOLD = 20000, NHI_CAP = 10000000;
export const DIV_CREDIT_RATE = 0.085, DIV_CREDIT_CAP = 80000, DIV_SEPARATE_RATE = 0.28;
export const RENT_EXPENSE = 0.43;
// 儲蓄投資特別扣除額（所得稅法第 17 條）：全戶金融機構存款利息合計 27 萬元內可全數扣除；郵局存簿免稅利息、分離課稅的票券與債券利息不適用
export const SAVINGS_DEDUCTION = 270000;
// 比較基準：可更新（src/data/passive_income/benchmark.json 同步此值，測試會檢查兩者一致）
export const BENCHMARK = { rate: 0.01825, text: '1.825%', label: '臺灣銀行一年期定存固定利率', date: '2026-12-21', src: 'p38-bigmedia-bot-1221' };
export const RISK_FREE = BENCHMARK.rate;
export const RISK_PREMIUM_STEP = 0.015; // 本站假設（非市場事實）：本金風險每高一級，要求多 1.5 個百分點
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

/** 成本中已提列的本金回收（折舊、汰換、攤提、跌價）：算回本期時要加回，否則本金被扣兩次 */
export function recoveredCapital(sc) {
  if (!sc.depreciationIncluded) return 0;
  return sum((sc.costs || []).filter((c) => /折舊|汰換|攤提|換新|本金回收|價下跌/.test(c.k)).map((c) => c.v));
}

/** 所得稅估算（年）。回傳 null 代表稅制待查證，不估。 */
export function taxOf(sc, netPre, m = DEFAULT_MARGINAL, savingsLeft = SAVINGS_DEDUCTION) {
  const t = sc.tax || { model: 'unknown' };
  switch (t.model) {
    // 存款利息（savingsDeduction）：利息所得是毛利息，先扣全戶尚未用掉的 27 萬儲蓄投資特別扣除額；其他利息（民間借貸、P2P）不適用
    case 'interest': return t.savingsDeduction ? Math.max(0, sc.gross - Math.max(0, savingsLeft)) * m : Math.max(0, netPre) * m;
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
  const out = { hasScenario: !!sc, anchored: !!sc?.anchored, rci: rciOf(entry), nature, ranked: false, pi: piOf(entry) };
  if (opts.sources) out.dci = dciOf(entry, opts.sources, opts.asOf);
  if (!sc) { out.cqi = null; out.cqiReason = '關鍵數據不足，暫不試算'; return out; }
  const ct = costTotals(sc);
  const netPre = sc.gross - ct.total;
  const tax = taxOf(sc, netPre, m, opts.savingsLeft ?? SAVINGS_DEDUCTION);
  const nhiBase = sc.tax?.model === 'dividend' ? sc.gross * (sc.tax.taxableShare ?? 1) : sc.gross;
  const nhi = sc.nhi ? Math.min(nhiBase, NHI_CAP) * NHI_RATE : 0;
  const netAfter = tax == null ? null : netPre - tax - nhi;
  // 非資本驅動型（內容、軟體、授權、年金等）投入很小，除出來的收益率沒有比較意義，一律不給
  const yieldPre = sc.capital > 0 && !sc.nonCapital ? netPre / sc.capital : null;
  // 本金會隨時間耗盡的資產（設備、裝修），若成本中未提列折舊，收益率需扣掉「本金回收」才不會高估
  const depr = !sc.principalRetained && !sc.depreciationIncluded && sc.years && sc.capital > 0 ? sc.capital / sc.years : 0;
  // 債券型：近一年跌價不是現金支出，不扣在現金流裡，但經濟淨收益率、排名與壓力存續都要扣（跌價讓配息率變高，不得往前排）
  const priceLoss = sc.priceLoss?.v || 0;
  const yieldEcon = sc.capital > 0 && !sc.nonCapital ? (netPre - depr - priceLoss) / sc.capital : null;
  const cse = sc.capital > 0 && !sc.nonCapital ? (netPre / sc.capital) * 1e6 : null;
  const basisNet = netAfter ?? netPre;
  const recovered = recoveredCapital(sc);
  const payback = sc.principalRetained || sc.nonCapital ? null : basisNet > 0 ? sc.capital / (basisNet + recovered) : Infinity;
  const varRatio = sc.gross > 0 ? ct.variable / sc.gross : 0;
  const breakevenGross = varRatio < 1 ? ct.fixed / (1 - varRatio) : null;
  const yearHours = entry.monthlyHours * 12;
  // 管理時間為零時 TROI 不適用（不除以零、不給極端值）
  const troiMature = yearHours > 0 ? netPre / yearHours : null;
  const N = sc.years || 10;
  const lifeHours = (entry.setupHours || 0) + yearHours * N;
  const troiLife = lifeHours > 0 ? (netPre * N) / lifeHours : null;
  const drop = entry.stress?.drop ?? 0.3;
  const stressedNet = sc.gross * (1 - drop) - ct.fixed - ct.variable * (1 - drop);
  // 基準淨現金流 ≤ 0 時，「壓力後保留比率」沒有意義：CSI 標示為不適用（null），CQI 穩定性以 0 分計
  const csi = netPre - priceLoss > 0 ? clamp((stressedNet - priceLoss) / (netPre - priceLoss), 0, 1) * 100 : null;
  Object.assign(out, { ...ct, depr, priceLoss, yieldEcon, netPre, tax, nhi, netAfter, yieldPre, cse, payback, breakevenGross, troiMature, troiLife, stressedNet, csi, drop, years: N });
  out.stressSuite = stressSuite(entry, sc, ct, netPre);
  if (sc.nonCapital) { out.cqi = null; out.cqiReason = '非資本驅動型，收益率不具比較意義'; return out; }
  if (!sc.anchored) { out.cqi = null; out.cqiReason = '收益情境含關鍵假設、尚無市場數據錨定，不計分'; return out; }
  const parts = {
    safety: (6 - entry.principalRisk) * 20,
    stability: csi ?? 0,
    replicability: replOf(entry).score,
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
  out.gradeLabel = GRADE_LABEL[out.grade];
  // 正式排名資料資格檢查：收益錨定市場數據、DCI ≥ 55、近 24 個月內至少 1 筆 A/B 級來源數據、屬收益型本質、非限時優惠、基準淨現金流 > 0
  const why = [];
  if (out.dci) {
    if (out.dci.score < DCI_RANK_MIN) why.push(`資料可信度 DCI ${Math.round(out.dci.score)} 未達 ${DCI_RANK_MIN}`);
    if (!out.dci.recentAB) why.push('近 24 個月內沒有 A／B 級來源數據');
  } else if (!['A', 'B'].includes(entry.credibility)) why.push('資料可信度未達 B');
  if (!(netPre > 0)) why.push('基準淨現金流 ≤ 0');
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

// ───────── v0.4 可複製性六項拆解（每項 1~5 分，依公式與分類規則；理由一併輸出） ─────────
export const REPL_WEIGHTS = { std: 0.2, auto: 0.2, time: 0.2, marginal: 0.15, market: 0.15, scale: 0.1 };
export const REPL_LABELS = { std: '標準化程度', auto: '自動化程度', time: '對個人時間依賴', marginal: '新增收入邊際成本', market: '市場擴張能力', scale: '新增資金及人力難度' };
const MARGINAL = { deposits: [4, '多投入資金即可，不增加人力'], equities: [4, '多投入資金即可，不增加人力'], 'fixed-income': [4, '多投入資金即可，不增加人力'], lending: [3, '需要更多可出借的資產，也受借方需求限制'],
  residential: [2, '每多一份租金就要再取得一個空間並管理'], commercial: [2, '每多一份租金就要再取得一個空間並管理'], 'land-space': [2, '每多一份租金就要再取得一個場地'], 'space-ops': [2, '每多一個據點都要場地、裝修與管理'],
  vehicles: [2, '每多一台設備需要同額資本、保險與維護'], industrial: [2, '每多一台設備需要同額資本、保險與維護'], 'pro-gear': [2, '每多一套器材需要同額資本與保管'], 'consumer-rental': [2, '每多一件物品需要資本、清潔與管理'],
  'self-service': [2, '每多一個點位需要設備、場租與補貨維修'], energy: [2, '每多一案需要新的屋頂或場地與設備'], agri: [2, '每多一單位需要土地、設備與人力'],
  knowledge: [5, '多賣一份幾乎不增加成本'], software: [5, '多一位用戶的邊際成本很低'], ip: [5, '作品授權多一次幾乎不增加成本'], traffic: [4, '內容可重複被觀看，但持續產出仍需時間'], special: [3, '依工具而定'] };
const MARKET = { deposits: [5, '資金規模不受地區限制'], equities: [5, '市場深度大，不受地區限制'], 'fixed-income': [5, '市場深度大，不受地區限制'], lending: [2, '借方需求以機構議借為主，個人不一定借得出去'],
  residential: [2, '受在地租屋需求與房價限制'], commercial: [2, '受商圈人流與空置期限制'], 'land-space': [2, '受在地需求與場地條件限制'], 'space-ops': [3, '可複製到其他城市，但受場地與需求限制'],
  vehicles: [3, '需求集中在旅遊與活動旺季'], industrial: [3, '受工程景氣與區域案量影響'], 'pro-gear': [3, '需求集中在專業與活動客群'], 'consumer-rental': [3, '單價低、需求分散'],
  'self-service': [3, '可複製到其他商圈，但受點位限制'], energy: [3, '受屋頂、場地與併網條件限制'], agri: [2, '受土地與天候條件限制'],
  knowledge: [5, '可服務全台與海外華語市場'], software: [5, '可服務全台與海外市場'], ip: [4, '授權市場可跨國，但需要通路'], traffic: [4, '平台觸及廣，但受演算法影響'], special: [3, '依工具而定'] };
const OVERRIDE = { reits: { marginal: [4, '多投入資金即可，不增加人力'], market: [5, '上市交易，資金規模不受地區限制'] }, 'withdraw-4pct': { marginal: [4, '提領規模隨資產而定'], market: [5, '投資組合不受地區限制'] } };
const hoursScore = (h) => (h <= 1 ? 5 : h <= 5 ? 4 : h <= 20 ? 3 : h <= 60 ? 2 : 1);
export function replOf(e) {
  const o = OVERRIDE[e.id] || {}, cat = e.cat20 || 'special';
  const capS = e.minCapital?.v != null ? entryScore(e.minCapital.v) / 20 : null, skillS = 6 - (e.skill ?? 3);
  const scaleS = capS == null ? skillS : (capS + skillS) / 2;
  const P = {
    std: [e.rciSystem, `商業系統複製評等 ${e.rciSystem}/5：流程能否標準化、交給別人執行`],
    auto: [e.passivity, `被動程度 ${e.passivity}/5`],
    time: [hoursScore(e.monthlyHours), `每月管理約 ${e.monthlyHours} 小時`],
    marginal: o.marginal || MARGINAL[cat] || [3, '依分類規則'],
    market: o.market || MARKET[cat] || [3, '依分類規則'],
    scale: [scaleS, capS == null ? `最低資金未揭露；專業門檻 ${e.skill}/5` : `最低資金 ${fmtMoney(e.minCapital.v)}、專業門檻 ${e.skill}/5`],
  };
  const parts = Object.keys(REPL_WEIGHTS).map((k) => ({ k, label: REPL_LABELS[k], w: REPL_WEIGHTS[k], score: P[k][0], pts: P[k][0] * 20, why: P[k][1], pending: k === 'scale' && capS == null }));
  return { parts, score: sum(parts.map((p) => p.pts * p.w)), capital: e.rciCapital, system: e.rciSystem };
}

/** 悲觀／基準／樂觀情境：悲觀＝各研究的壓力情境；樂觀＝有資料依據者用資料，否則收入 +10%（標示為假設） */
export function scenarios(e, mt) {
  const sc = e.scenario; if (!sc) return null;
  const ct = costTotals(sc), vr = sc.gross > 0 ? ct.variable / sc.gross : 0, depr = (mt.depr || 0) + (mt.priceLoss || 0);
  const netAt = (g) => g - ct.fixed - vr * g;
  const mk = (k, label, g, basis, assumed) => { const net = netAt(g); return { k, label, gross: g, net, econ: sc.capital > 0 && !sc.nonCapital ? (net - depr) / sc.capital : null, basis, assumed }; };
  const drop = e.stress?.drop ?? 0.3, up = e.upside;
  return [mk('bear', '悲觀', sc.gross * (1 - drop), e.stress?.label || '收入下降 30%', !e.stress?.label),
    mk('base', '基準', sc.gross, sc.grossBasis, !sc.anchored),
    mk('bull', '樂觀', up ? up.gross : sc.gross * 1.1, up ? up.label : '收入 +10%（研究假設，非市場數據）', !up)];
}
/** 累積現金流：本金會耗盡的資產從 −本金起算（看回本年）；本金仍在者只累計收入 */
export function cumulative(e, mt) {
  const sc = e.scenario; if (!sc || sc.nonCapital) return null;
  const N = sc.principalRetained ? 10 : Math.min(25, sc.years || 15), base = (mt.netAfter ?? mt.netPre) + recoveredCapital(sc), bear = mt.stressedNet - (mt.netPre - base);
  const start = sc.principalRetained ? 0 : -sc.capital, pts = (v) => Array.from({ length: N + 1 }, (_, y) => [y, start + v * y]);
  return { N, retained: !!sc.principalRetained, base: pts(base), bear: pts(bear), payback: sc.principalRetained ? null : base > 0 ? sc.capital / base : null };
}
/** 收入達成率與淨現金流（折線）：適用租賃與營運型 */
export function utilCurve(e, mt) {
  const sc = e.scenario; if (!sc || sc.nonCapital || !['rent', 'op'].includes(e.nature)) return null;
  const ct = costTotals(sc), vr = sc.gross > 0 ? ct.variable / sc.gross : 0;
  const pts = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2].map((u) => [u, sc.gross * u - ct.fixed - vr * sc.gross * u]);
  const be = sc.gross > 0 && vr < 1 ? ct.fixed / (1 - vr) / sc.gross : null;
  return { pts, breakeven: be };
}
/** 敏感度矩陣：收入變動 × 成本變動 → 稅前淨現金流 */
export function sensitivity(e) {
  const sc = e.scenario; if (!sc) return null;
  const ct = costTotals(sc), rv = [-0.3, -0.2, -0.1, 0, 0.1], cv = [-0.1, 0, 0.1, 0.2, 0.3];
  return { rv, cv, grid: rv.map((r) => cv.map((c) => sc.gross * (1 + r) - ct.fixed * (1 + c) - ct.variable * (1 + r) * (1 + c))) };
}

export const rciOf = (e) => ({ capital: e.rciCapital, system: e.rciSystem, score: ((e.rciCapital + e.rciSystem) / 2) * 20 });
export const GRADE_LABEL = { A: '優質', B: '良好', C: '普通', D: '偏弱' };
export const DCI_RANK_MIN = 55;
const SRC_PTS = { A: 100, B: 70, C: 35 };
const monthsBetween = (a, b) => (new Date(b) - new Date(a)) / (30.44 * 864e5);
/** DCI 資料可信度（0～100）：來源權威性 30%、資料期間 20%、樣本數 15%、可重現性 20%、人工審核 15% */
export function dciOf(entry, sources, asOf = '2026-12-09') {
  const facts = (entry.facts || []).filter((f) => sources[f.src]);
  const grades = facts.map((f) => sources[f.src].grade);
  const authority = grades.length ? sum(grades.map((g) => SRC_PTS[g] ?? 0)) / grades.length : 0;
  const yrs = entry.scenario?.dataYears;
  const period = yrs == null ? (facts.length ? 40 : 0) : yrs >= 5 ? 100 : yrs >= 3 ? 75 : yrs >= 2 ? 55 : 35;
  const sample = clamp(facts.length / 6, 0, 1) * 100;
  const repro = !entry.scenario ? 0 : entry.scenario.anchored ? 100 : 40;
  const review = entry.reviewed === true ? 100 : 0; // 只有 Simon 人工審核後才會為 true；本站不自行標示
  const parts = { authority, period, sample, repro, review };
  const score = authority * 0.3 + period * 0.2 + sample * 0.15 + repro * 0.2 + review * 0.15;
  const recentAB = facts.some((f) => ['A', 'B'].includes(sources[f.src].grade) && f.date && monthsBetween(f.date, asOf) <= 24);
  return { score, level: score >= 70 ? '高' : score >= 50 ? '中' : '低', parts, recentAB, n: facts.length };
}
export const DCI_LABELS = { authority: '來源權威性（30%）', period: '資料期間（20%）', sample: '樣本數（15%）', repro: '可重現性（20%）', review: '人工審核（15%）' };
/** PI 被動程度（0～100）：研究員評等 40%、實際管理工時 40%、專業與創辦人依賴 20% */
export function piOf(e) {
  const h = e.monthlyHours ?? 0;
  const hours = h <= 0.5 ? 100 : h <= 2 ? 85 : h <= 5 ? 70 : h <= 10 ? 55 : h <= 20 ? 35 : h <= 40 ? 20 : 10;
  const rated = (e.passivity ?? 1) * 20;
  const dep = clamp((6 - (e.skill ?? 3)) * 20, 0, 100);
  return { score: rated * 0.4 + hours * 0.4 + dep * 0.2, parts: { rated, hours, dep } };
}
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
  deposit: {
    title: '存款利息計算機', nature: 'inv', desc: '定存與活儲：利息要扣所得稅；單次利息達 2 萬元另扣 2.11% 補充保費。實質報酬要再扣通膨。',
    inputs: [['principal', '存款金額', 1000000, 10000, '元', 10000, 50000000], ['rate', '年利率', 1.7, 0.05, '%', 0, 5], ['payouts', '每年領息次數', 12, 1, '次', 1, 12], ['marginal', '邊際稅率', 12, 1, '%', 0, 40], ['used', '全戶今年其他存款利息（已用掉的 27 萬扣除額；用完填 270000）', 0, 10000, '元', 0, 1000000], ['sep', '分離課稅稅率（一般存款填 0；票券、附買回、可轉讓定存單填 10）', 0, 1, '%', 0, 20], ['cpi', '通膨率', 2, 0.1, '%', 0, 6]],
    driver: ['rate', 1, '利率'],
    formula: ['年利息 = 存款 × 年利率', '所得稅 = max(0, 利息 − 剩餘儲蓄投資特別扣除額) × 邊際稅率；剩餘扣除額 = 27 萬 − 全戶其他存款利息', '票券、附買回等分離課稅：所得稅 = 利息 × 分離課稅稅率，不適用 27 萬扣除額', '補充保費 = 單次利息 ≥ 2 萬時 × 2.11%', '實質收益 ≈ 稅後利息 − 存款 × 通膨率'],
    run: (p) => {
      const inc = p.principal * p.rate / 100, tax = p.sep > 0 ? inc * p.sep / 100 : Math.max(0, inc - Math.max(0, SAVINGS_DEDUCTION - (p.used || 0))) * p.marginal / 100, per = inc / p.payouts, nhi = per >= NHI_THRESHOLD ? Math.min(per, NHI_CAP) * NHI_RATE * p.payouts : 0, net = inc - tax - nhi, real = net - p.principal * p.cpi / 100;
      return [R('年利息（稅前）', inc), R('所得稅', -tax, 'money', 'tax'), R('補充保費', -nhi, 'money', 'tax'), R('稅後利息', net), R('扣通膨後實質收益', real, 'money', real >= 0 ? 'income' : 'warn'), R('稅後收益率', net / p.principal, 'pct')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[3].v, prin: null }), // 本金不減損，經濟淨收益＝稅後利息；扣通膨的實質收益另列一行
  },
  dividend: {
    title: '股息收入計算機', nature: 'inv', desc: '配息 ≠ 總報酬。股利所得可選合併計稅（8.5% 抵減，上限 8 萬）或分開計稅 28%。',
    inputs: [['principal', '投入本金', 1000000, 10000, '元', 10000, 20000000], ['yield', '年配息率', 5, 0.1, '%', 0, 15], ['share', '其中屬股利所得（54C）比例', 100, 5, '%', 0, 100], ['marginal', '邊際稅率', 12, 1, '%', 0, 40], ['payouts', '每年配息次數', 4, 1, '次', 1, 12]],
    driver: ['yield', 1, '配息率'],
    formula: ['年配息 = 本金 × 配息率', '股利所得 = 年配息 × 54C 比例', '合併計稅 = 股利所得 × 邊際稅率 − min(股利所得 × 8.5%, 8 萬)', '分開計稅 = 股利所得 × 28%（取兩者較低）', '補充保費 = 單次股利所得 ≥ 2 萬時 × 2.11%'],
    run: (p) => {
      const gross = p.principal * p.yield / 100, div = gross * p.share / 100, m = p.marginal / 100;
      const taxMerged = div * m - Math.min(div * DIV_CREDIT_RATE, DIV_CREDIT_CAP), taxSep = div * DIV_SEPARATE_RATE;
      const per = div / p.payouts, nhi = per >= NHI_THRESHOLD ? Math.min(per, NHI_CAP) * NHI_RATE * p.payouts : 0, tax = Math.min(taxMerged, taxSep), net = gross - tax - nhi;
      return [R('年配息（稅前）', gross), R('其中股利所得', div), R('合併計稅（負數為可退稅）', taxMerged, 'money', 'tax'), R('分開計稅 28%', taxSep, 'money', 'tax'),
        R('補充保費（單次 ≥ 2 萬才扣）', nhi, 'money', 'tax'), R('稅後實拿（取較低稅負）', net), R('每月平均', net / 12),
        R('提醒', null, 'text', 'warn', '配息可能來自本金或價差；請同時看含息總報酬與淨值變化。')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[5].v, econ: rows[5].v, prin: null }),
  },
  bond: {
    title: '債券收益計算機', nature: 'inv', desc: '票息是收入，利率變動造成的價格漲跌是本金變化；存續期間越長，價格越敏感。',
    inputs: [['amount', '投入金額', 1000000, 10000, '元', 10000, 20000000], ['coupon', '票面利率／配息率', 4.5, 0.1, '%', 0, 12], ['duration', '存續期間', 7, 0.5, '年', 0.5, 25], ['dy', '殖利率變動', 1, 0.25, '個百分點', -3, 3], ['marginal', '邊際稅率（海外利息請填 0）', 0, 1, '%', 0, 40]],
    driver: ['dy', -1, '殖利率變動'],
    formula: ['年利息 = 金額 × 票面利率', '價格變化 ≈ −存續期間 × 殖利率變動 × 金額', '一年總報酬 = 稅後利息 + 價格變化'],
    run: (p) => {
      const inc = p.amount * p.coupon / 100, tax = inc * p.marginal / 100, priceChg = -p.duration * p.dy / 100 * p.amount;
      return [R('年利息收入（稅前）', inc), R('稅', -tax, 'money', 'tax'), R('稅後利息', inc - tax), R('利率變動造成的價格變化', priceChg, 'money', 'principal'),
        R('一年總報酬（利息＋價格）', inc - tax + priceChg, 'money', inc - tax + priceChg < 0 ? 'warn' : 'income'), R('需幾年利息才能補回價格損失', priceChg < 0 && inc > 0 ? -priceChg / inc : 0, 'years', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[2].v, econ: rows[4].v, prin: null }),
  },
  lending: {
    title: '股票出借計算機', nature: 'rent', desc: '借券費屬租賃所得；個人出借不保證成交，成交率與出借天數請保守填。',
    inputs: [['value', '願意出借的股票市值', 1000000, 10000, '元', 10000, 50000000], ['rate', '出借年費率', 1, 0.1, '%', 0.1, 16], ['days', '成交後實際出借天數（每年）', 180, 10, '天', 1, 365], ['success', '成交率（被借走的機率）', 30, 5, '%', 0, 100], ['broker', '券商手續費（占出借收入）', 25, 1, '%', 0, 50], ['marginal', '邊際稅率', 12, 1, '%', 0, 40]],
    driver: ['success', 1, '成交率'],
    formula: ['預期借券費 = 市值 × 年費率 × 出借天數 ÷ 365 × 成交率', '淨收入 = 借券費 × (1 − 券商手續費)', '所得稅 ≈ 淨收入 × (1 − 43%) × 邊際稅率（租賃所得）'],
    run: (p) => {
      const fee = p.value * p.rate / 100 * p.days / 365 * p.success / 100, brokerFee = fee * p.broker / 100, net = fee - brokerFee, tax = net * (1 - RENT_EXPENSE) * p.marginal / 100;
      return [R('預期借券費收入', fee), R('券商手續費', -brokerFee, 'money', 'cost'), R('所得稅（43% 費用率估）', -tax, 'money', 'tax'), R('稅後淨收入', net - tax), R('相當於市值的年化', (net - tax) / p.value, 'pct'),
        R('提醒', null, 'text', 'warn', '2025 年借券以機構議借為主（占 98%），個人掛單不一定成交；出借期間股票由借方使用，權益依合約處理。')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[3].v, prin: null }),
  },
  pledge: {
    title: '股票質押利差與追繳壓力測試', nature: 'fin', desc: '借來的錢不是收入。這裡算利差、維持率，以及股價下跌多少會被追繳。',
    inputs: [['collateral', '擔保股票市值', 2000000, 10000, '元', 100000, 50000000], ['ltv', '借款成數', 50, 5, '%', 10, 60], ['loanRate', '借款年利率', 3.9, 0.1, '%', 1, 10], ['reinvest', '借款再投入的年收益率', 5, 0.1, '%', 0, 15], ['shock', '假設股價下跌', 30, 5, '%', 0, 80], ['rateUp', '假設利率上升', 1, 0.25, '個百分點', 0, 5]],
    driver: ['reinvest', 1, '再投入收益率'],
    formula: ['借款 = 擔保市值 × 成數（負債，不是收入）', '利差 = 借款 × (再投入收益率 − 借款利率)', '擔保維持率 = 擔保市值 ÷ 借款', '跌破 130% 的跌幅 = 1 − 1.3 × 借款 ÷ 擔保市值', '需補繳 = 1.3 × 借款 − 下跌後市值'],
    run: (p) => {
      const loan = p.collateral * p.ltv / 100, interest = loan * p.loanRate / 100, inc = loan * p.reinvest / 100;
      const ratio0 = p.collateral / loan, dropToCall = 1 - (PLEDGE_CALL * loan) / p.collateral, ratioShock = p.collateral * (1 - p.shock / 100) / loan;
      return [R('借款金額（負債，不是收入）', loan, 'money', 'debt'), R('年利息', -interest, 'money', 'cost'), R('再投入年收益', inc), R('年利差', inc - interest, 'money', inc - interest >= 0 ? 'income' : 'warn'),
        R('利率上升後利差', inc - loan * (p.loanRate + p.rateUp) / 100, 'money', 'warn'), R('初始擔保維持率', ratio0, 'pct0', 'warn'),
        R('股價下跌多少會跌破 130%', dropToCall, 'pct', 'warn'), R(`下跌 ${p.shock}% 後維持率`, ratioShock, 'pct0', ratioShock < PLEDGE_CALL ? 'warn' : 'principal', ratioShock < PLEDGE_CALL ? '低於 130%：兩個營業日內須補繳，否則可能被處分' : '仍高於 130%'),
        R('需補繳金額（回到 130%）', ratioShock < PLEDGE_CALL ? PLEDGE_CALL * loan - p.collateral * (1 - p.shock / 100) : 0, 'money', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[2].v, op: rows[3].v, econ: rows[3].v, prin: null, debt: rows[0].v }),
  },
  rental: {
    title: '房地產出租報酬率計算機', nature: 'rent', desc: '毛報酬只看租金；淨報酬要扣空租、管理、修繕、持有稅與貸款利息。',
    inputs: [['price', '總價（含稅費、裝修）', 10000000, 100000, '元', 1000000, 80000000], ['rent', '月租金', 25000, 500, '元', 3000, 300000], ['vacancy', '每年空租月數', 1, 0.5, '月', 0, 6], ['mgmt', '管理費與雜支（每月）', 1500, 100, '元', 0, 30000],
      ['repair', '修繕準備（每年）', 15000, 1000, '元', 0, 300000], ['holdTax', '房屋稅＋地價稅（每年）', 12000, 1000, '元', 0, 300000], ['ltv', '貸款成數（0＝全額自有）', 0, 5, '%', 0, 80], ['loanRate', '房貸利率', 2.2, 0.05, '%', 1, 5], ['marginal', '邊際稅率', 12, 1, '%', 0, 40], ['exempt', '每月租金免稅額（符合公益出租人填 15000）', 0, 5000, '元', 0, 15000]],
    driver: ['rent', 1, '月租金'],
    formula: ['年租金 = 月租 × (12 − 空租月數)', '稅前淨現金流 = 年租金 − 管理 − 修繕 − 持有稅 − 貸款利息', '所得稅 ≈ max(0, 月租 − 每月免稅額) × 收租月數 × (1 − 43%) × 邊際稅率', '自有資金報酬率 = 稅後淨現金流 ÷ (總價 − 貸款)'],
    run: (p) => {
      const gross = p.rent * (12 - p.vacancy), loan = p.price * p.ltv / 100, interest = loan * p.loanRate / 100, cost = p.mgmt * 12 + p.repair + p.holdTax, net = gross - cost - interest;
      const tax = Math.max(0, p.rent - (p.exempt || 0)) * (12 - p.vacancy) * (1 - RENT_EXPENSE) * p.marginal / 100, equity = p.price - loan;
      return [R('年租金收入（扣空租）', gross), R('年費用', -cost, 'money', 'cost'), R('貸款利息（第一年約）', -interest, 'money', 'cost'), R('稅前淨現金流', net), R('所得稅（43% 費用率）', -tax, 'money', 'tax'), R('稅後淨現金流', net - tax, 'money', net - tax >= 0 ? 'income' : 'warn'),
        R('毛租金報酬率', p.rent * 12 / p.price, 'pct'), R('自有資金報酬率（稅後）', (net - tax) / equity, 'pct'), R('對照臺銀一年定存', RISK_FREE, 'pct', 'principal')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[5].v, econ: rows[5].v, prin: null, debt: p.price * p.ltv / 100 || null }),
  },
  mortgage: {
    title: '房貸槓桿計算機', nature: 'fin', desc: '槓桿放大報酬也放大風險；這裡把自有資金報酬、月付與利率上升分開算。',
    inputs: [['price', '總價', 10000000, 100000, '元', 1000000, 80000000], ['ltv', '貸款成數', 70, 5, '%', 0, 85], ['rate', '房貸利率', 2.2, 0.05, '%', 0.5, 6], ['years', '貸款年限', 30, 1, '年', 5, 40], ['netRent', '年租金淨現金流（稅前、未扣房貸）', 200000, 5000, '元', 0, 3000000], ['rateUp', '利率上升', 1, 0.25, '個百分點', 0, 4]],
    driver: ['netRent', 1, '租金淨額'],
    formula: ['每月本息 = 貸款 × r ÷ (1 − (1 + r)^−n)，r＝月利率、n＝月數', '年現金流 = 租金淨額 − 每月本息 × 12', '本金攤還＝本息 − 利息，是存在房子裡的錢，不是費用'],
    run: (p) => {
      const loan = p.price * p.ltv / 100, equity = p.price - loan, mp = pmt(p.rate / 100 / 12, p.years * 12, loan), mp2 = pmt((p.rate + p.rateUp) / 100 / 12, p.years * 12, loan);
      const yearInterest = loan * p.rate / 100, cf = p.netRent - mp * 12, principalPaid = mp * 12 - yearInterest;
      return [R('自備款', equity, 'money', 'principal'), R('貸款（負債）', loan, 'money', 'debt'), R('每月本息', -mp, 'money', 'cost'), R('第一年利息約', -yearInterest, 'money', 'cost'), R('第一年本金攤還（存在房子裡）', principalPaid, 'money', 'principal'),
        R('每年現金流（租金淨額－本息）', cf, 'money', cf >= 0 ? 'income' : 'warn'), R('自有資金現金報酬率', equity > 0 ? cf / equity : null, 'pct', cf >= 0 ? 'income' : 'warn'), R('租金涵蓋本息倍數', mp > 0 ? p.netRent / (mp * 12) : null, 'x', 'warn'), R('利率上升後每月本息', -mp2, 'money', 'warn')];
    },
    std: (p, rows) => ({ rev: p.netRent, op: rows[5].v, econ: rows[5].v + rows[4].v, prin: rows[4].v, debt: rows[1].v }),
  },
  movable: {
    title: '動產租賃損益計算機', nature: 'rent', desc: '相機、露營車等動產：一定要扣折舊（本金回收），否則會把拿回自己的錢誤當獲利。',
    inputs: [['cost', '購置成本', 150000, 1000, '元', 5000, 5000000], ['life', '可用年限', 4, 1, '年', 1, 15], ['residual', '期末殘值比例', 20, 5, '%', 0, 80], ['daily', '日租金', 1200, 50, '元', 100, 50000], ['days', '每年出租天數', 60, 5, '天', 0, 365],
      ['perRent', '每次出租變動成本（清潔、交通）', 150, 10, '元', 0, 20000], ['share', '平台或託租分潤', 0, 5, '%', 0, 70], ['insurance', '保險與損壞準備（每年）', 6000, 500, '元', 0, 500000]],
    driver: ['days', 1, '出租天數'],
    formula: ['營業收入 = 日租金 × 出租天數', '營運淨現金流 = 收入 − 變動成本 − 分潤 − 保險', '本金回收（折舊）= 成本 × (1 − 殘值) ÷ 年限', '經濟淨收益 = 營運淨現金流 − 折舊', '損益平衡天數 = (保險 + 折舊) ÷ (日租 × (1 − 分潤) − 每次成本)'],
    run: (p) => {
      const gross = p.daily * p.days, varCost = p.perRent * p.days + gross * p.share / 100, depr = p.cost * (1 - p.residual / 100) / p.life;
      const net = gross - varCost - p.insurance, econ = net - depr, unit = p.daily * (1 - p.share / 100) - p.perRent;
      return [R('年租金收入', gross), R('變動成本與分潤', -varCost, 'money', 'cost'), R('保險與損壞準備', -p.insurance, 'money', 'cost'), R('營運淨現金流', net),
        R('折舊（本金回收）', -depr, 'money', 'principal'), R('經濟淨收益（扣折舊）', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('經濟淨收益率', econ / p.cost, 'pct'), R('損益平衡出租天數', unit > 0 ? (p.insurance + depr) / unit : null, 'days', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[5].v, prin: -rows[4].v }),
  },
  utilization: {
    title: '設備出租使用率計算機', nature: 'rent', desc: '挖土機、堆高機等設備：成敗由出租天數（使用率）決定，並要提列汰換與殘值。',
    inputs: [['cost', '設備購置成本', 3000000, 10000, '元', 50000, 50000000], ['life', '可用年限', 10, 1, '年', 2, 25], ['residual', '期末殘值比例', 25, 5, '%', 0, 80], ['daily', '日租金（不含駕駛）', 10000, 500, '元', 500, 100000],
      ['days', '每年出租天數', 120, 5, '天', 0, 365], ['dayCost', '每出租日維修、燃料、運輸', 2500, 100, '元', 0, 50000], ['fixed', '每年保險、停放、檢驗', 120000, 5000, '元', 0, 2000000]],
    driver: ['days', 1, '出租天數'],
    formula: ['營業收入 = 日租金 × 出租天數', '營運淨現金流 = 收入 − 每日成本 × 天數 − 年固定成本', '折舊 = 成本 × (1 − 殘值) ÷ 年限', '損益平衡天數 = (固定成本 + 折舊) ÷ (日租金 − 每日成本)'],
    run: (p) => {
      const depr = p.cost * (1 - p.residual / 100) / p.life, unit = p.daily - p.dayCost, rev = p.daily * p.days, op = rev - p.dayCost * p.days - p.fixed, econ = op - depr;
      return [R('年營業收入', rev), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('每年折舊（本金回收）', -depr, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'),
        R('使用率', p.days / 365, 'pct'), R('損益平衡出租天數', unit > 0 ? (p.fixed + depr) / unit : null, 'days', 'warn'), R('經濟淨收益率', econ / p.cost, 'pct')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[1].v, econ: rows[3].v, prin: -rows[2].v }),
  },
  selfservice: {
    title: '自助洗衣店損益計算機', nature: 'op', desc: '設備成本、店租、每日使用次數、客單價、水電與維修：場租固定，來客下滑時虧損放大。',
    inputs: [['capex', '設備與裝修投入', 1500000, 10000, '元', 100000, 10000000], ['life', '設備汰換年限', 7, 1, '年', 2, 15], ['uses', '每日使用次數（全店）', 40, 1, '次', 0, 500], ['price', '客單價（每次）', 80, 5, '元', 10, 500],
      ['util', '每次水電與耗材', 22, 1, '元', 0, 200], ['rent', '月店租', 25000, 500, '元', 0, 300000], ['maint', '年維修保養', 60000, 5000, '元', 0, 1000000], ['other', '其他月固定（網路、保險、清潔）', 5000, 500, '元', 0, 100000]],
    driver: ['uses', 1, '每日使用次數'],
    formula: ['營業收入 = 每日使用次數 × 客單價 × 365', '變動成本 = 每日使用次數 × 每次水電耗材 × 365', '營運淨現金流 = 收入 − 變動成本 − 店租 × 12 − 維修 − 其他固定 × 12', '經濟淨收益 = 營運淨現金流 − 設備投入 ÷ 汰換年限', '損益平衡每日次數 = (固定成本 + 折舊) ÷ 365 ÷ (客單價 − 每次成本)'],
    run: (p) => {
      const rev = p.uses * p.price * 365, varC = p.uses * p.util * 365, fixed = p.rent * 12 + p.maint + p.other * 12, depr = p.capex / p.life, op = rev - varC - fixed, econ = op - depr, unit = p.price - p.util;
      return [R('年營業收入', rev), R('水電與耗材', -varC, 'money', 'cost'), R('店租、維修與其他固定', -fixed, 'money', 'cost'), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('設備汰換準備（本金回收）', -depr, 'money', 'principal'),
        R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('損益平衡每日使用次數', unit > 0 ? (fixed + depr) / 365 / unit : null, 'x1', 'warn'), R('現金回本年數', op > 0 ? p.capex / op : null, 'years', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[5].v, prin: -rows[4].v }),
  },
  digital: {
    title: '數位產品收入計算機', nature: 'op', desc: '售價、流量、轉換率、退款率、廣告、平台費與維護成本：沒有流量，數位產品不會自己賣。',
    inputs: [['price', '售價', 990, 10, '元', 50, 30000], ['traffic', '每月銷售頁流量', 3000, 100, '人次', 0, 200000], ['conv', '轉換率', 1.5, 0.1, '%', 0, 10], ['refund', '退款率', 5, 1, '%', 0, 50], ['ads', '每月廣告與獲客費用', 8000, 500, '元', 0, 500000],
      ['platform', '平台與金流抽成', 15, 1, '%', 0, 50], ['maintain', '每月維護與客服成本', 3000, 500, '元', 0, 200000], ['buildHours', '建置時間', 120, 10, '小時', 0, 2000], ['hourValue', '你的時間價值', 500, 50, '元/時', 0, 5000]],
    driver: ['conv', 1, '轉換率'],
    formula: ['月銷售數 = 流量 × 轉換率', '營業收入 = 售價 × 銷售數 × (1 − 退款率)', '營運淨現金流 = 收入 × (1 − 平台抽成) − 廣告 − 維護', '建置回本月數 = 建置時間 × 時間價值 ÷ 月淨現金', '經濟淨收益 = 年營運淨現金流 − 建置時間價值 ÷ 3（假設三年攤提）'],
    run: (p) => {
      const sales = p.traffic * p.conv / 100, rev = p.price * sales * (1 - p.refund / 100), fee = rev * p.platform / 100, net = rev - fee - p.ads - p.maintain, build = p.buildHours * p.hourValue;
      return [R('月銷售數', sales, 'x1', 'principal'), R('月營業收入（扣退款）', rev), R('平台與金流抽成', -fee, 'money', 'cost'), R('廣告與維護', -(p.ads + p.maintain), 'money', 'cost'), R('月營運淨現金流', net, 'money', net >= 0 ? 'income' : 'warn'),
        R('每件獲客成本（CAC）', sales > 0 ? p.ads / sales : null, 'money', 'warn'), R('建置時間回本月數', net > 0 ? build / net : null, 'months', 'warn'), R('年營運淨現金流', net * 12, 'money', net >= 0 ? 'income' : 'warn')];
    },
    std: (p, rows) => ({ rev: rows[1].v * 12, op: rows[7].v, econ: rows[7].v - p.buildHours * p.hourValue / 3, prin: null }),
  },
  yacht: {
    title: '遊艇包船出租計算機', nature: 'rent', desc: '台灣遊艇須登記為非自用遊艇才能包船出租；泊位、船員、燃油、保險、維修與折舊都要算進去。',
    inputs: [['cost', '購入成本', 12000000, 100000, '元', 500000, 200000000], ['life', '使用年限', 15, 1, '年', 3, 40], ['residual', '期末殘值比例', 30, 5, '%', 0, 80], ['charter', '每趟包船價格', 30000, 1000, '元', 1000, 500000], ['trips', '每年出航次數', 60, 5, '趟', 0, 365],
      ['crew', '每趟船長與船員費', 6000, 500, '元', 0, 100000], ['fuel', '每趟燃油', 5000, 500, '元', 0, 100000], ['berth', '年泊位費', 360000, 10000, '元', 0, 5000000], ['insurance', '年保險', 150000, 10000, '元', 0, 3000000], ['maint', '年維修保養與檢查', 400000, 10000, '元', 0, 10000000]],
    driver: ['trips', 1, '出航次數'],
    formula: ['營業收入 = 包船價 × 出航次數', '營運淨現金流 = 收入 − (船員 + 燃油) × 次數 − 泊位 − 保險 − 維修', '折舊 = 成本 × (1 − 殘值) ÷ 年限', '經濟淨收益 = 營運淨現金流 − 折舊'],
    run: (p) => {
      const rev = p.charter * p.trips, varC = (p.crew + p.fuel) * p.trips, fixed = p.berth + p.insurance + p.maint, op = rev - varC - fixed, depr = p.cost * (1 - p.residual / 100) / p.life, econ = op - depr, unit = p.charter - p.crew - p.fuel;
      return [R('年營業收入', rev), R('船員與燃油', -varC, 'money', 'cost'), R('泊位、保險與維修', -fixed, 'money', 'cost'), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('折舊（本金回收）', -depr, 'money', 'principal'),
        R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('經濟淨收益率', econ / p.cost, 'pct'), R('損益平衡出航次數', unit > 0 ? (fixed + depr) / unit : null, 'x1', 'warn'),
        R('提醒', null, 'text', 'warn', '預設值為示範用假設，不是市場數據；本站尚未取得可信的購船價與出航天數資料。')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[5].v, prin: -rows[4].v }),
  },
  withdraw: {
    title: '資產提領模擬器', nature: 'sale', desc: '提領是賣資產換現金，不是收益。比較平均報酬與「退休初期先遇到大跌」的差異。',
    inputs: [['assets', '退休時資產', 15000000, 100000, '元', 1000000, 200000000], ['rate', '首年提領率', 4, 0.1, '%', 1, 10], ['ret', '平均實質報酬', 4, 0.5, '%', -2, 10], ['crash', '前兩年各下跌', 20, 5, '%', 0, 50]],
    driver: ['ret', 1, '平均實質報酬'],
    formula: ['每年提領 = 資產 × 首年提領率（之後固定金額）', '每年資產 = 上年資產 × (1 + 報酬) − 提領', '大跌情境：前兩年報酬改為 −下跌幅度'],
    run: (p) => {
      const W = p.assets * p.rate / 100, sim = (seq) => { let a = p.assets; for (let y = 1; y <= 50; y++) { a = a * (1 + seq(y)) - W; if (a <= 0) return y; } return null; };
      const base = sim(() => p.ret / 100), bad = sim((y) => (y <= 2 ? -p.crash / 100 : p.ret / 100));
      return [R('每年提領（含賣出本金）', W, 'money', 'principal'), R('平均報酬下：資產可支撐', base, 'yearsOrMore', base ? 'warn' : 'income'), R('前兩年大跌：資產可支撐', bad, 'yearsOrMore', bad ? 'warn' : 'income'),
        R('提醒', null, 'text', 'warn', '同樣的平均報酬，下跌出現在退休初期會讓資產更早耗盡（報酬順序風險）。')];
    },
    std: (p, rows) => ({ rev: null, op: null, econ: null, prin: rows[0].v, years: rows[1].v }),
  },

  // ───────── V10 新增模型（共用 R() 格式；每個模型都在 tests/calc10.test.mjs 驗算） ─────────
  compound: {
    title: '定存複利計算機', nature: 'inv', desc: '每年利息再存入的複利終值；利息所得要課稅，實質報酬再扣通膨。',
    inputs: [['principal', '本金', 1000000, 10000, '元', 10000, 100000000], ['rate', '年利率', 1.7, 0.05, '%', 0, 10], ['years', '年數', 10, 1, '年', 1, 50], ['marginal', '邊際稅率', 5, 1, '%', 0, 40], ['inflation', '通膨率', 2, 0.1, '%', 0, 10]],
    driver: ['rate', 1, '年利率'],
    formula: ['稅後年利率 = 年利率 × (1 − 邊際稅率)', '終值 = 本金 × (1 + 稅後年利率)^年數', '實質終值 = 終值 ÷ (1 + 通膨)^年數'],
    run: (p) => {
      const r = p.rate / 100 * (1 - p.marginal / 100), fv = p.principal * Math.pow(1 + r, p.years), real = fv / Math.pow(1 + p.inflation / 100, p.years);
      return [R('稅後終值', fv), R('累積稅後利息', fv - p.principal), R('第一年稅後利息', p.principal * r), R('實質購買力終值', real, 'money', real < p.principal ? 'warn' : 'income'), R('實質購買力變化', real - p.principal, 'money', real < p.principal ? 'warn' : 'income')];
    },
    std: (p, rows) => ({ rev: rows[2].v, op: rows[2].v, econ: rows[2].v - p.principal * p.inflation / 100, prin: null }),
  },
  ytm: {
    title: '債券到期殖利率（YTM）計算機', nature: 'inv', desc: '用買進價格、票面利率與剩餘年限反推持有到期的年化報酬（不含違約與再投資風險）。溢價買進時，到期殖利率會低於票面利率。',
    inputs: [['price', '買進價格（每 100 元面額）', 98, 0.1, '元', 50, 150], ['coupon', '票面利率', 4, 0.05, '%', 0, 15], ['years', '剩餘年限', 5, 0.5, '年', 0.5, 30], ['freq', '每年付息次數', 2, 1, '次', 1, 12]],
    driver: ['price', -1, '買進價格'],
    formula: ['價格 = Σ 票息/(1+y/f)^t + 100/(1+y/f)^n（以二分法解 y）', '本期殖利率 = 年票息 ÷ 價格'],
    run: (p) => {
      const n = Math.round(p.years * p.freq), c = p.coupon / p.freq, pv = (y) => { let v = 0; for (let t = 1; t <= n; t++) v += c / Math.pow(1 + y / p.freq, t); return v + 100 / Math.pow(1 + y / p.freq, n); };
      let lo = -0.5, hi = 2; for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (pv(mid) > p.price) lo = mid; else hi = mid; }
      const y = (lo + hi) / 2;
      return [R('到期殖利率（年化）', y, 'pct'), R('本期殖利率', p.coupon / p.price, 'pct'), R('到期價差（每 100 元面額）', 100 - p.price, 'money', 100 - p.price < 0 ? 'warn' : 'principal'), R('提醒', null, 'text', 'warn', '殖利率假設發行人不違約、票息能以相同利率再投資；中途賣出價格會隨利率變動。')];
    },
    std: (p, rows) => ({ rev: p.coupon, op: p.coupon, econ: rows[0].v * 100, prin: 100 }),
  },
  fcn: {
    title: 'FCN 固定配息結構型商品到期試算', nature: 'inv', desc: '輸入條款與「最差標的」到期表現，分開看票息收入與本金損益。年化票息不等於預期報酬；完整的路徑模擬與回測見 FCN 研究中心。',
    inputs: [['principal', '投入本金', 1000000, 10000, '元', 10000, 100000000], ['coupon', '年化票息', 12, 0.5, '%', 0, 40], ['months', '天期', 6, 1, '月', 1, 36], ['strike', '履約價（期初價 %）', 90, 1, '%', 50, 110],
      ['ki', '敲入價 KI（期初價 %）', 70, 1, '%', 30, 100], ['koMonth', '第幾個月敲出（0＝未敲出）', 0, 1, '月', 0, 36], ['worst', '最差標的到期價（期初 %）', 60, 1, '%', 0, 200], ['kiHit', '期間是否曾跌破 KI（1 是／0 否）', 1, 1, '', 0, 1]],
    driver: ['worst', 1, '最差標的到期價'],
    formula: ['持有月數 = 敲出月（若有）否則天期', '票息 = 本金 × 年化票息 × 持有月數 ÷ 12（無條件票息）', '未敲出、曾跌破 KI 且最差標的 < 履約價：本金價值 = 本金 × 最差標的 ÷ 履約價（以履約價接股、按到期價計值）', '其他情況：拿回 100% 本金', '總損益 = 票息 + 本金價值 − 本金'],
    run: (p) => {
      const held = p.koMonth > 0 ? Math.min(p.koMonth, p.months) : p.months, cpn = p.principal * p.coupon / 100 * held / 12;
      const loss = p.koMonth === 0 && p.kiHit >= 1 && p.worst < p.strike, back = loss ? p.principal * p.worst / p.strike : p.principal, total = cpn + back - p.principal;
      return [R('票息收入（投資收益）', cpn), R('持有月數', held, 'x1', 'principal'), R('到期本金價值（本金返還或接股市值）', back, 'money', loss ? 'warn' : 'principal'), R('本金損益', back - p.principal, 'money', loss ? 'warn' : 'principal'),
        R('總損益（票息＋本金損益）', total, 'money', total < 0 ? 'warn' : 'income'), R('持有期間實際報酬率', total / p.principal, 'pct', total < 0 ? 'warn' : 'income'), R('年化實際報酬率', (total / p.principal) * 12 / held, 'pct', total < 0 ? 'warn' : 'income'),
        R('提醒', null, 'text', 'warn', loss ? '已跌破 KI 且低於履約價：以履約價接下最差標的，票息只能部分抵銷損失。' : '未觸發接股；但未計入發行機構違約、匯率與通路費。')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[0].v, econ: rows[4].v, prin: rows[2].v }),
  },
  option: {
    title: '賣出賣權／備兌買權收益計算機', nature: 'inv', desc: 'Sell Put 收權利金、承擔以履約價買股；Covered Call 收權利金、放棄履約價以上的漲幅。權利金是承擔風險的代價，不是利息。',
    inputs: [['spot', '目前股價', 100, 1, '元', 1, 10000], ['strike', '履約價', 95, 1, '元', 1, 10000], ['premium', '權利金（每股）', 2, 0.1, '元', 0, 1000], ['shares', '股數', 1000, 100, '股', 1, 1000000], ['final', '到期股價', 85, 1, '元', 0, 10000], ['mode', '模式（1 Sell Put／2 Covered Call）', 1, 1, '', 1, 2]],
    driver: ['final', 1, '到期股價'],
    formula: ['Sell Put 到期損益 = 權利金 − max(履約價 − 到期價, 0)（每股）', 'Covered Call 到期損益 = (到期價 − 目前價) + 權利金 − max(到期價 − 履約價, 0)（每股）', '所需資金：Sell Put = 履約價 × 股數（現金擔保）；Covered Call = 目前股價 × 股數'],
    run: (p) => {
      const put = p.mode === 1, prem = p.premium * p.shares, pay = put ? (p.premium - Math.max(p.strike - p.final, 0)) * p.shares : (p.final - p.spot + p.premium - Math.max(p.final - p.strike, 0)) * p.shares;
      const capital = (put ? p.strike : p.spot) * p.shares, be = put ? p.strike - p.premium : p.spot - p.premium;
      return [R('權利金收入', prem), R('所需資金（擔保或持股）', capital, 'money', 'principal'), R('到期總損益', pay, 'money', pay < 0 ? 'warn' : 'income'), R('對所需資金報酬率', pay / capital, 'pct', pay < 0 ? 'warn' : 'income'),
        R('損益兩平股價', be, 'x1', 'warn'), R('最大獲利', put ? prem : (p.strike - p.spot + p.premium) * p.shares, 'money', 'income')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[0].v, econ: rows[2].v, prin: null }),
  },
  sublet: {
    title: '分租套房（包租）計算機', nature: 'op', desc: '承租整層再隔間分租：要付房東租金、裝修攤提、空房、管理與合法性成本；房東不同意或違規隔間的風險不在數字裡。',
    inputs: [['masterRent', '付給房東月租', 40000, 1000, '元', 0, 500000], ['rooms', '房間數', 5, 1, '間', 1, 30], ['roomRent', '每間月租', 12000, 500, '元', 1000, 100000], ['occupancy', '出租率', 90, 1, '%', 0, 100],
      ['fitout', '裝修與家具投入', 600000, 10000, '元', 0, 10000000], ['term', '包租年限（攤提）', 5, 1, '年', 1, 20], ['monthlyCost', '每月水電網路清潔等', 6000, 500, '元', 0, 200000], ['hours', '每月管理時數', 15, 1, '小時', 0, 300]],
    driver: ['occupancy', 1, '出租率'],
    formula: ['月收入 = 房間數 × 每間月租 × 出租率', '月營運淨現金流 = 月收入 − 房東租金 − 每月成本', '經濟淨收益（年）= 月淨現金流 × 12 − 裝修 ÷ 包租年限'],
    run: (p) => {
      const rev = p.rooms * p.roomRent * p.occupancy / 100, op = rev - p.masterRent - p.monthlyCost, amort = p.fitout / p.term, econ = op * 12 - amort, be = (p.masterRent + p.monthlyCost + amort / 12) / (p.rooms * p.roomRent);
      return [R('月租金收入', rev), R('付房東與月成本', -(p.masterRent + p.monthlyCost), 'money', 'cost'), R('月營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('年經濟淨收益（扣裝修攤提）', econ, 'money', econ >= 0 ? 'income' : 'warn'),
        R('損益兩平出租率', be, 'pct', 'warn'), R('裝修回本月數', op > 0 ? p.fitout / op : null, 'months', 'warn'), R('時薪換算', p.hours > 0 ? econ / 12 / p.hours : null, 'money', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v * 12, op: rows[2].v * 12, econ: rows[3].v, prin: -(p.fitout / p.term) }),
  },
  parking: {
    title: '車位出租計算機', nature: 'rent', desc: '買車位出租：租金扣管理費、地價稅與房屋稅後，再和車位總價比；車位殖利率常低於想像，且轉手較難。',
    inputs: [['price', '車位總價', 2000000, 50000, '元', 100000, 20000000], ['rent', '月租', 3500, 100, '元', 0, 50000], ['vacancy', '空置月數（每年）', 1, 1, '月', 0, 12], ['fee', '每月管理費', 500, 50, '元', 0, 10000], ['tax', '每年持有稅', 3000, 500, '元', 0, 100000], ['marginal', '租賃所得稅率（邊際）', 5, 1, '%', 0, 40]],
    driver: ['rent', 1, '月租'],
    formula: ['年租金 = 月租 × (12 − 空置月數)', '淨收入 = 年租金 − 管理費 × 12 − 持有稅', '租賃所得稅 ≈ 年租金 × (1 − 43% 必要費用) × 邊際稅率', '淨收益率 = 稅後淨收入 ÷ 總價'],
    run: (p) => {
      const g = p.rent * (12 - p.vacancy), net = g - p.fee * 12 - p.tax, t = g * (1 - RENT_EXPENSE) * p.marginal / 100, after = net - t;
      return [R('年租金收入', g), R('管理費與持有稅', -(p.fee * 12 + p.tax), 'money', 'cost'), R('所得稅（估）', -t, 'money', 'tax'), R('稅後淨收入', after, 'money', after >= 0 ? 'income' : 'warn'), R('毛收益率', g / p.price, 'pct'), R('稅後淨收益率', after / p.price, 'pct')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[3].v, prin: null }),
  },
  vehicle: {
    title: '車輛出租計算機', nature: 'rent', desc: '台灣出租車輛須租賃業登記與營業車牌；這裡把保險、牌照、清潔、停車與折舊都算進去。自用車出租營利不合法。',
    inputs: [['cost', '購車成本', 900000, 10000, '元', 100000, 10000000], ['life', '使用年限', 5, 1, '年', 1, 15], ['residual', '期末殘值', 35, 5, '%', 0, 80], ['daily', '日租金', 2200, 50, '元', 300, 50000], ['days', '每年出租天數', 150, 5, '天', 0, 365],
      ['perRent', '每次清潔與交車成本', 300, 50, '元', 0, 10000], ['share', '平台或靠行分潤', 20, 5, '%', 0, 70], ['fixed', '每年保險、牌照稅、燃料費、停車、保養', 90000, 5000, '元', 0, 1000000]],
    driver: ['days', 1, '出租天數'],
    formula: ['收入 = 日租 × 天數', '營運淨現金流 = 收入 × (1 − 分潤) − 每次成本 × 天數 − 年固定成本', '折舊 = 成本 × (1 − 殘值) ÷ 年限', '經濟淨收益 = 營運淨現金流 − 折舊'],
    run: (p) => {
      const rev = p.daily * p.days, op = rev * (1 - p.share / 100) - p.perRent * p.days - p.fixed, depr = p.cost * (1 - p.residual / 100) / p.life, econ = op - depr, unit = p.daily * (1 - p.share / 100) - p.perRent;
      return [R('年營業收入', rev), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('折舊（本金回收）', -depr, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('經濟淨收益率', econ / p.cost, 'pct'), R('損益平衡出租天數', unit > 0 ? (p.fixed + depr) / unit : null, 'days', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[1].v, econ: rows[3].v, prin: -rows[2].v }),
  },
  gpu: {
    title: 'GPU 算力出租計算機', nature: 'rent', desc: 'GPU 出租看每小時租價、使用率、電費與折舊；租價會隨新世代晶片下滑，折舊年限要保守。',
    inputs: [['cost', '每張 GPU 含伺服器分攤成本', 1000000, 10000, '元', 10000, 10000000], ['life', '折舊年限', 3, 1, '年', 1, 8], ['residual', '期末殘值', 15, 5, '%', 0, 60], ['rate', '每小時租價', 60, 1, '元', 1, 1000], ['util', '使用率', 60, 1, '%', 0, 100],
      ['kw', '每張耗電（含散熱）', 1.0, 0.1, 'kW', 0.1, 5], ['power', '電價', 4.5, 0.1, '元/度', 0, 15], ['share', '平台或機房分潤', 20, 1, '%', 0, 70], ['fixed', '每年機櫃與網路', 30000, 1000, '元', 0, 1000000]],
    driver: ['util', 1, '使用率'],
    formula: ['出租小時 = 8,760 × 使用率', '收入 = 租價 × 出租小時', '電費 = 耗電 × 8,760 × 電價（機器全年開機）', '營運淨現金流 = 收入 × (1 − 分潤) − 電費 − 年固定', '經濟淨收益 = 營運淨現金流 − 折舊'],
    run: (p) => {
      const h = 8760 * p.util / 100, rev = p.rate * h, elec = p.kw * 8760 * p.power, op = rev * (1 - p.share / 100) - elec - p.fixed, depr = p.cost * (1 - p.residual / 100) / p.life, econ = op - depr;
      return [R('年出租小時', h, 'x1', 'principal'), R('年營業收入', rev), R('電費', -elec, 'money', 'cost'), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('折舊（本金回收）', -depr, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('經濟淨收益率', econ / p.cost, 'pct')];
    },
    std: (p, rows) => ({ rev: rows[1].v, op: rows[3].v, econ: rows[5].v, prin: -rows[4].v }),
  },
  carwash: {
    title: '自助洗車場計算機', nature: 'op', desc: '工位數、每工位每日車次、客單價、水電藥劑、場租與設備汰換；雨季與廢水合規是主要風險。',
    inputs: [['capex', '設備與土木投入', 3000000, 50000, '元', 100000, 50000000], ['life', '設備年限', 8, 1, '年', 2, 20], ['bays', '工位數', 4, 1, '個', 1, 20], ['cars', '每工位每日車次', 8, 1, '台', 0, 40], ['price', '客單價', 120, 10, '元', 20, 1000],
      ['varc', '每台水電藥劑', 30, 1, '元', 0, 300], ['rent', '月場租', 60000, 1000, '元', 0, 1000000], ['fixed', '每年維修保險', 150000, 5000, '元', 0, 5000000]],
    driver: ['cars', 1, '每工位每日車次'],
    formula: ['年洗車數 = 工位 × 車次 × 365', '營運淨現金流 = 洗車數 × (客單價 − 每台成本) − 月場租 × 12 − 年固定', '經濟淨收益 = 營運淨現金流 − 投入 ÷ 年限'],
    run: (p) => {
      const n = p.bays * p.cars * 365, rev = n * p.price, op = n * (p.price - p.varc) - p.rent * 12 - p.fixed, depr = p.capex / p.life, econ = op - depr, unit = p.price - p.varc;
      return [R('年營業收入', rev), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('設備汰換準備', -depr, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('損益平衡每工位每日車次', unit > 0 ? (p.rent * 12 + p.fixed + depr) / 365 / p.bays / unit : null, 'x1', 'warn'), R('現金回本年數', op > 0 ? p.capex / op : null, 'years', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[1].v, econ: rows[3].v, prin: -rows[2].v }),
  },
  vending: {
    title: '販賣機計算機', nature: 'op', desc: '每日銷量 × 單件毛利，再扣場地分潤或租金、補貨交通與故障；點位決定一切。',
    inputs: [['capex', '機台成本', 150000, 5000, '元', 10000, 1000000], ['life', '機台年限', 6, 1, '年', 1, 15], ['qty', '每日銷量', 30, 1, '件', 0, 500], ['margin', '每件毛利（售價−進貨）', 12, 1, '元', 0, 500],
      ['siteShare', '場主分潤（佔營收）', 10, 1, '%', 0, 50], ['price', '平均售價', 30, 1, '元', 1, 1000], ['monthly', '每月電費補貨交通', 3000, 100, '元', 0, 100000]],
    driver: ['qty', 1, '每日銷量'],
    formula: ['年毛利 = 每日銷量 × 每件毛利 × 365', '場主分潤 = 銷量 × 售價 × 365 × 分潤比', '營運淨現金流 = 毛利 − 分潤 − 月成本 × 12', '經濟淨收益 = 營運淨現金流 − 機台 ÷ 年限'],
    run: (p) => {
      const gm = p.qty * p.margin * 365, share = p.qty * p.price * 365 * p.siteShare / 100, op = gm - share - p.monthly * 12, depr = p.capex / p.life, econ = op - depr;
      return [R('年營業收入', p.qty * p.price * 365), R('年商品毛利', gm), R('場主分潤', -share, 'money', 'cost'), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('機台折舊', -depr, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('現金回本年數', op > 0 ? p.capex / op : null, 'years', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[5].v, prin: -rows[4].v }),
  },
  storage: {
    title: '迷你倉計算機', nature: 'op', desc: '櫃位數 × 月租 × 出租率，扣場租、管理、保險與裝修攤提；出租率爬坡期通常要好幾年。',
    inputs: [['units', '櫃位數', 200, 10, '格', 10, 5000], ['rent', '平均每格月租', 2500, 100, '元', 100, 50000], ['occ', '出租率', 75, 1, '%', 0, 100], ['siteRent', '每月場租', 250000, 5000, '元', 0, 5000000],
      ['opex', '每月管理保險水電', 60000, 1000, '元', 0, 2000000], ['fitout', '裝修與櫃體投入', 8000000, 100000, '元', 0, 200000000], ['life', '攤提年限', 10, 1, '年', 1, 30]],
    driver: ['occ', 1, '出租率'],
    formula: ['年收入 = 櫃位 × 月租 × 出租率 × 12', '營運淨現金流 = 年收入 − (場租 + 管理) × 12', '經濟淨收益 = 營運淨現金流 − 裝修 ÷ 年限', '損益平衡出租率 = (場租 + 管理 + 攤提/12) ÷ (櫃位 × 月租)'],
    run: (p) => {
      const rev = p.units * p.rent * p.occ / 100 * 12, op = rev - (p.siteRent + p.opex) * 12, depr = p.fitout / p.life, econ = op - depr;
      return [R('年營業收入', rev), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('裝修攤提', -depr, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('損益平衡出租率', (p.siteRent + p.opex + depr / 12) / (p.units * p.rent), 'pct', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[1].v, econ: rows[3].v, prin: -rows[2].v }),
  },
  solar: {
    title: '屋頂太陽能計算機', nature: 'op', desc: '裝置容量 × 每 kW 年發電量 × 躉購費率，扣維運、保險、屋頂租金與逆變器更換；發電量每年衰減。',
    inputs: [['kw', '裝置容量', 20, 1, 'kW', 1, 2000], ['costPerKw', '每 kW 建置成本', 55000, 1000, '元', 10000, 200000], ['yieldKwh', '每 kW 年發電量', 1100, 10, '度', 500, 2000], ['tariff', '躉購費率', 5.5, 0.01, '元/度', 0, 10],
      ['opex', '年維運保險', 1.5, 0.1, '% 建置成本', 0, 10], ['degr', '每年衰減', 0.5, 0.1, '%', 0, 3], ['years', '契約年限', 20, 1, '年', 5, 30]],
    driver: ['yieldKwh', 1, '每 kW 年發電量'],
    formula: ['首年售電 = 容量 × 年發電量 × 費率', '第 t 年售電 = 首年 × (1 − 衰減)^(t−1)', '年營運淨現金流 = 售電 − 建置成本 × 維運比例', '平均經濟淨收益 = 平均淨現金流 − 建置成本 ÷ 契約年限'],
    run: (p) => {
      const capex = p.kw * p.costPerKw, first = p.kw * p.yieldKwh * p.tariff, opex = capex * p.opex / 100; let tot = 0; for (let t = 0; t < p.years; t++) tot += first * Math.pow(1 - p.degr / 100, t) - opex;
      const avg = tot / p.years, depr = capex / p.years;
      return [R('建置成本', capex, 'money', 'principal'), R('首年售電收入', first), R('首年營運淨現金流', first - opex, 'money', first - opex >= 0 ? 'income' : 'warn'), R('契約期累計淨現金流', tot), R('平均經濟淨收益（年）', avg - depr, 'money', avg - depr >= 0 ? 'income' : 'warn'), R('簡單回本年數', first - opex > 0 ? capex / (first - opex) : null, 'years', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[1].v, op: rows[2].v, econ: rows[4].v, prin: rows[0].v / p.years }),
  },
  battery: {
    title: '儲能輔助服務計算機', nature: 'op', desc: '以容量（MW）× 結清價 × 可用時數估輔助服務收入；價格會隨供給增加下降，電池每年衰退。',
    inputs: [['mw', '容量', 1, 0.1, 'MW', 0.1, 500], ['capexPerMw', '每 MW 建置成本', 30000000, 500000, '元', 1000000, 200000000], ['price', '平均結清價（每 MW‧小時）', 300, 10, '元', 0, 5000], ['avail', '可用率', 95, 1, '%', 0, 100],
      ['opex', '年維運保險', 2, 0.1, '% 建置成本', 0, 10], ['life', '使用年限', 12, 1, '年', 3, 25]],
    driver: ['price', 1, '平均結清價'],
    formula: ['年收入 = 容量 × 結清價 × 8,760 × 可用率', '營運淨現金流 = 收入 − 建置成本 × 維運比例', '經濟淨收益 = 營運淨現金流 − 建置成本 ÷ 年限'],
    run: (p) => {
      const capex = p.mw * p.capexPerMw, rev = p.mw * p.price * 8760 * p.avail / 100, op = rev - capex * p.opex / 100, depr = capex / p.life, econ = op - depr;
      return [R('建置成本', capex, 'money', 'principal'), R('年輔助服務收入', rev), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('經濟淨收益率', econ / capex, 'pct'), R('提醒', null, 'text', 'warn', '結清價為示範值；台灣輔助服務價格隨參與者增加而波動，請以台電電力交易平台公開資料更新。')];
    },
    std: (p, rows) => ({ rev: rows[1].v, op: rows[2].v, econ: rows[3].v, prin: rows[0].v / p.life }),
  },
  evcharge: {
    title: '充電樁計算機', nature: 'op', desc: '每日充電度數 × 每度價差，扣電力契約基本費、場地分潤與設備汰換；使用率低時基本費會吃掉獲利。',
    inputs: [['capex', '設備與電力工程', 800000, 10000, '元', 10000, 20000000], ['life', '設備年限', 8, 1, '年', 2, 15], ['kwhDay', '每日充電度數', 120, 5, '度', 0, 5000], ['sell', '每度售價', 9, 0.1, '元', 0, 30], ['buy', '每度電費成本', 4.5, 0.1, '元', 0, 20],
      ['basic', '每月電力基本費', 8000, 500, '元', 0, 200000], ['siteShare', '場主分潤（佔營收）', 15, 1, '%', 0, 50], ['maint', '每年維運與平台費', 40000, 1000, '元', 0, 1000000]],
    driver: ['kwhDay', 1, '每日充電度數'],
    formula: ['年收入 = 度數 × 售價 × 365', '營運淨現金流 = 度數 × (售價 − 電費) × 365 − 收入 × 分潤 − 基本費 × 12 − 維運', '經濟淨收益 = 營運淨現金流 − 設備 ÷ 年限'],
    run: (p) => {
      const rev = p.kwhDay * p.sell * 365, op = p.kwhDay * (p.sell - p.buy) * 365 - rev * p.siteShare / 100 - p.basic * 12 - p.maint, depr = p.capex / p.life, econ = op - depr, unit = (p.sell * (1 - p.siteShare / 100) - p.buy) * 365;
      return [R('年營業收入', rev), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('設備汰換準備', -depr, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('損益平衡每日度數', unit > 0 ? (p.basic * 12 + p.maint + depr) / unit : null, 'x1', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[1].v, econ: rows[3].v, prin: -rows[2].v }),
  },
  saas: {
    title: 'SaaS 訂閱計算機', nature: 'op', desc: '每月新增客戶、月費、流失率與獲客成本：流失率決定客戶數上限，獲客成本決定能不能賺錢。',
    inputs: [['price', '每客戶月費', 990, 10, '元', 10, 100000], ['newPerMonth', '每月新增客戶', 30, 1, '個', 0, 10000], ['churn', '每月流失率', 4, 0.1, '%', 0.1, 50], ['cac', '每個客戶獲客成本', 3000, 100, '元', 0, 1000000],
      ['cogs', '每客戶每月主機與客服成本', 150, 10, '元', 0, 100000], ['fixed', '每月固定開發維運', 60000, 1000, '元', 0, 5000000], ['months', '模擬月數', 24, 1, '月', 1, 120]],
    driver: ['churn', -1, '每月流失率'],
    formula: ['每月客戶 = 上月客戶 × (1 − 流失率) + 新增', '穩態客戶數 ≈ 新增 ÷ 流失率', 'LTV = (月費 − 每客戶成本) ÷ 流失率', '月淨現金流 = 客戶 × (月費 − 每客戶成本) − 新增 × CAC − 固定'],
    run: (p) => {
      let n = 0, cum = 0; for (let m = 0; m < p.months; m++) { n = n * (1 - p.churn / 100) + p.newPerMonth; cum += n * (p.price - p.cogs) - p.newPerMonth * p.cac - p.fixed; }
      const mrr = n * p.price, net = n * (p.price - p.cogs) - p.newPerMonth * p.cac - p.fixed, ltv = (p.price - p.cogs) / (p.churn / 100);
      return [R('期末客戶數', n, 'x1', 'principal'), R('期末月經常性收入（MRR）', mrr), R('期末月淨現金流', net, 'money', net >= 0 ? 'income' : 'warn'), R('模擬期累計淨現金流', cum, 'money', cum >= 0 ? 'income' : 'warn'),
        R('客戶終身價值（LTV）', ltv), R('LTV ÷ CAC', p.cac > 0 ? ltv / p.cac : null, 'x', 'warn'), R('穩態客戶數上限', p.newPerMonth / (p.churn / 100), 'x1', 'principal')];
    },
    std: (p, rows) => ({ rev: rows[1].v * 12, op: rows[2].v * 12, econ: rows[2].v * 12, prin: null }),
  },
  course: {
    title: '線上課程計算機', nature: 'op', desc: '售價 × 學員數，扣平台分潤、廣告與退款，再攤提製作時間；平台分潤從 3% 到 85% 差很多。',
    inputs: [['price', '課程售價', 2990, 10, '元', 100, 50000], ['students', '每年學員數', 300, 10, '人', 0, 100000], ['platform', '平台與金流抽成', 30, 1, '%', 0, 90], ['refund', '退款率', 5, 1, '%', 0, 50],
      ['ads', '每年廣告費', 120000, 5000, '元', 0, 10000000], ['prodHours', '製作時數', 200, 10, '小時', 0, 5000], ['hourValue', '你的時間價值', 800, 50, '元/時', 0, 10000], ['years', '銷售年限（攤提）', 3, 1, '年', 1, 10]],
    driver: ['students', 1, '每年學員數'],
    formula: ['淨營收 = 售價 × 學員 × (1 − 退款率) × (1 − 平台抽成)', '營運淨現金流 = 淨營收 − 廣告', '經濟淨收益 = 營運淨現金流 − 製作時數 × 時間價值 ÷ 銷售年限'],
    run: (p) => {
      const rev = p.price * p.students * (1 - p.refund / 100), net = rev * (1 - p.platform / 100), op = net - p.ads, amort = p.prodHours * p.hourValue / p.years, econ = op - amort;
      return [R('年營業收入（扣退款）', rev), R('平台抽成', -(rev - net), 'money', 'cost'), R('廣告費', -p.ads, 'money', 'cost'), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('製作時間攤提', -amort, 'money', 'principal'), R('經濟淨收益', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('每位學員獲客成本', p.students > 0 ? p.ads / p.students : null, 'money', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[5].v, prin: null }),
  },
  license: {
    title: '智慧財產授權計算機', nature: 'rent', desc: '權利金 = 被授權商品銷售額 × 權利金率（或固定保證金）；扣維持費用（專利年費、商標延展）與代理費。',
    inputs: [['sales', '被授權方年銷售額', 10000000, 100000, '元', 0, 10000000000], ['royalty', '權利金率', 3, 0.1, '%', 0, 30], ['minimum', '每年最低保證金', 0, 10000, '元', 0, 100000000], ['agent', '代理或仲介抽成', 20, 1, '%', 0, 60], ['upkeep', '每年維持費用（年費、法務）', 30000, 1000, '元', 0, 5000000]],
    driver: ['sales', 1, '被授權方年銷售額'],
    formula: ['權利金 = max(銷售額 × 權利金率, 最低保證金)', '淨收入 = 權利金 × (1 − 代理抽成) − 維持費用'],
    run: (p) => {
      const roy = Math.max(p.sales * p.royalty / 100, p.minimum), net = roy * (1 - p.agent / 100) - p.upkeep;
      return [R('年權利金收入', roy), R('代理抽成', -roy * p.agent / 100, 'money', 'cost'), R('維持費用', -p.upkeep, 'money', 'cost'), R('年淨收入', net, 'money', net >= 0 ? 'income' : 'warn'), R('損益兩平銷售額', p.royalty > 0 ? p.upkeep / (1 - p.agent / 100) / (p.royalty / 100) : null, 'money', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[3].v, prin: null }),
  },
  franchise: {
    title: '商業權利金（加盟總部）計算機', nature: 'op', desc: '加盟店數 × 單店營收 × 權利金率，加上加盟金，扣總部輔導人力與法務；加盟主退出與資訊揭露爭議不在數字裡。',
    inputs: [['stores', '加盟店數', 20, 1, '家', 0, 5000], ['storeRev', '單店年營收', 6000000, 100000, '元', 0, 500000000], ['royalty', '月權利金率（佔營收）', 4, 0.5, '%', 0, 20], ['newStores', '每年新加盟', 5, 1, '家', 0, 1000],
      ['fee', '每家加盟金', 300000, 10000, '元', 0, 10000000], ['hq', '總部每年人事與輔導', 4000000, 100000, '元', 0, 1000000000]],
    driver: ['stores', 1, '加盟店數'],
    formula: ['權利金收入 = 店數 × 單店營收 × 權利金率', '加盟金收入 = 新加盟數 × 加盟金', '營運淨現金流 = 權利金 + 加盟金 − 總部成本'],
    run: (p) => {
      const roy = p.stores * p.storeRev * p.royalty / 100, fees = p.newStores * p.fee, op = roy + fees - p.hq;
      return [R('年權利金收入', roy), R('加盟金收入（一次性）', fees), R('總部成本', -p.hq, 'money', 'cost'), R('營運淨現金流', op, 'money', op >= 0 ? 'income' : 'warn'), R('不含加盟金的淨現金流', roy - p.hq, 'money', roy - p.hq >= 0 ? 'income' : 'warn'), R('損益兩平店數（不含加盟金）', p.storeRev * p.royalty > 0 ? p.hq / (p.storeRev * p.royalty / 100) : null, 'x1', 'warn')];
    },
    std: (p, rows) => ({ rev: rows[0].v + rows[1].v, op: rows[3].v, econ: rows[4].v, prin: null }),
  },
};

/** 試算器情境：主要變數 −20%／基準／+20%（方向依變數對結果的影響） */
export function calcScenarios(id, p) {
  const c = CALCS[id], [k, dir] = c.driver, f = (m) => { const q = { ...p, [k]: p[k] * m }; return c.std(q, c.run(q)); };
  if (!p[k]) return [{ k: 'base', label: '基準', ...c.std(p, c.run(p)) }];
  return [{ k: 'bear', label: `悲觀（${c.driver[2]} ${dir > 0 ? '−' : '+'}20%）`, ...f(dir > 0 ? 0.8 : 1.2) }, { k: 'base', label: '基準', ...c.std(p, c.run(p)) }, { k: 'bull', label: `樂觀（${c.driver[2]} ${dir > 0 ? '+' : '−'}20%）`, ...f(dir > 0 ? 1.2 : 0.8) }];
}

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
    case 'x1': return v == null ? '無法損益平衡' : (Math.round(v * 10) / 10).toLocaleString('zh-TW');
    default: return fmtMoney(v);
  }
}

// ───────── V6：百萬本金比較、反向財務自由規劃、規模化模擬（網頁、圖表與測試共用） ─────────
/** 每 100 萬元本金的年度淨現金流（稅後優先；稅制待查證時用稅前並標示）。非資本驅動或無情境者回傳 null */
/** 最低資金；研究頁寫的是「自備款＋貸款」時，改用不貸款的總價（本站收益率都不含槓桿）。百萬本金頁與健檢共用 */
export const needsLoan = (e) => /貸款|自備|貸七成/.test(e.minCapital?.note ?? '');
export const cashMinCapital = (e) => (e.minCapital?.v == null ? null : needsLoan(e) && e.scenario ? Math.max(e.minCapital.v, e.scenario.capital) : e.minCapital.v);
export function perMillion(e, m) {
  const sc = e.scenario;
  if (!sc || sc.nonCapital || !(sc.capital > 0) || m.netPre == null) return null;
  const afterTax = m.netAfter != null, net = afterTax ? m.netAfter : m.netPre;
  // 主要數字＝扣掉本金回收（折舊）後的淨收益；cashYear 是未扣本金回收的帳面現金流，只當註記
  const pm = { baseYear: ((net - (m.depr || 0)) / sc.capital) * 1e6, baseCash: (net / sc.capital) * 1e6, grossYear: (sc.gross / sc.capital) * 1e6, savings: !!sc.tax?.savingsDeduction, maxCapital: sc.maxCapital ?? null, scaleNote: sc.scaleNote ?? null, payouts: sc.payouts ?? null, priceDrop: sc.priceLoss ? (sc.priceLoss.v / sc.capital) * 1e6 : 0, // 近一年跌價，另外列、不併入現金流
    afterTax, minCapital: cashMinCapital(e), capital: sc.capital, retained: !!sc.principalRetained, priceLoss: ((sc.costs || []).filter((c) => /價格下跌|淨值下跌|淨值減少/.test(c.k)).reduce((a, c) => a + c.v, 0) / sc.capital) * 1e6 };
  const one = scaleToCapital(pm, 1e6);
  return { ...pm, year: one.year, month: one.month, econYear: one.year, cashYear: one.cashYear };
}
/** 依使用者本金換算。大多是等比例；兩個例外要重算：存款利息超過 27 萬扣除額的部分要課稅、限額優惠（maxCapital）超過額度的錢不計息。低於最低資金回傳 below=true */
export function scaleToCapital(pm, capital) {
  if (!pm) return null;
  const below = pm.minCapital != null && capital < pm.minCapital;
  const used = pm.maxCapital ? Math.min(capital, pm.maxCapital) : capital, capped = used < capital;
  let year = (pm.baseYear * used) / 1e6, cashYear = (pm.baseCash * used) / 1e6;
  const big = pm.scaleNote && capital >= pm.scaleNote.from, g = big && pm.scaleNote.rate ? used * pm.scaleNote.rate : (pm.grossYear * used) / 1e6; // 只有一家可存的（郵局）大額改用大額利率
  if (pm.savings) year = cashYear = g - Math.max(0, g - SAVINGS_DEDUCTION) * DEFAULT_MARGINAL;
  if (pm.payouts) { const per = g / pm.payouts; if (per >= NHI_THRESHOLD) { const nhi = Math.min(per, NHI_CAP) * NHI_RATE * pm.payouts; year -= nhi; cashYear -= nhi; } } // 本金放大後，單次領到 2 萬元要扣補充保費
  const note = big ? pm.scaleNote.text : null;
  return { below, capped, note, year, month: year / 12, econYear: year, cashYear };
}

/** 研究頁專用試算器：收入、成本、稅與本金回收全部由該頁收益試算帶入，結果必定和研究頁相同（不列入工具頁） */
export const OWN_CALC = {
  title: '換成你的數字', nature: 'inv', desc: '欄位已帶入本頁的收益試算，改成你自己的數字就會重算。',
  inputs: [['capital', '投入本金', 1000000, 1000, '元', 0, 100000000], ['gross', '一年收入', 50000, 100, '元', 0, 50000000], ['fixed', '一年固定成本', 0, 100, '元', 0, 50000000], ['varPct', '隨收入變動的成本（占收入）', 0, 0.1, '%', 0, 100], ['taxPct', '依收入計算的稅與補充保費（占收入）', 0, 0.1, '%', -10, 40], ['profitTax', '依獲利計算的所得稅率（虧損不課）', 0, 1, '%', 0, 40], ['recov', '每年要攤回的本金（設備、裝修折舊）', 0, 100, '元', 0, 50000000], ['drop', '近一年跌價（不是現金支出）', 0, 100, '元', 0, 50000000]],
  driver: ['gross', 1, '年收入'],
  formula: ['淨現金流 = 收入 − 固定成本 − 收入 × 變動成本比例', '稅與補充保費 = 收入 × 比例 ＋ max(0, 淨現金流) × 獲利稅率（你的稅率不同請自行調整）', '經濟淨收益 = 淨現金流 − 稅與補充保費 − 每年攤回的本金'],
  run: (p) => {
    const v = p.gross * p.varPct / 100, net = p.gross - p.fixed - v, tax = p.gross * p.taxPct / 100 + Math.max(0, net) * p.profitTax / 100, drop = p.drop || 0, econ = net - tax - p.recov - drop;
    return [R('一年收入', p.gross), R('成本合計', -(p.fixed + v), 'money', 'cost'), R('所得稅與補充保費', -tax, 'money', 'tax'), R('每年攤回的本金', -p.recov, 'money', 'principal'), ...(drop ? [R('一年領到的現金', net - tax, 'money', 'income'), R('近一年跌價', -drop, 'money', 'warn', '沒賣出就還沒實現；明年漲跌不一定相同')] : []), R('一年真正賺到', econ, 'money', econ >= 0 ? 'income' : 'warn'), R('平均每月', econ / 12, 'money', econ >= 0 ? 'income' : 'warn'), ...(p.capital > 0 ? [R('占投入本金', econ / p.capital, 'pct', econ >= 0 ? 'income' : 'warn')] : [])]; // 非資本型（capital=0）不算收益率
  },
  std: (p, rows) => ({ rev: rows[0].v, op: p.gross - p.fixed - p.gross * p.varPct / 100, econ: rows.find((r) => /真正賺到/.test(r.k)).v, prin: p.recov || null }),
};
/** 單次商品（雙元貨幣、保本型、可轉債賣回）：同一套公式，但不寫「一年」「每月」 */
export const OWN_ONCE = { ...OWN_CALC, once: true, inputs: OWN_CALC.inputs.map(([k, l, ...x]) => [k, l.replace('一年', '這一次的').replace('每年', '這一次'), ...x]),
  run: (p) => OWN_CALC.run(p).filter((r) => r.k !== '平均每月').map((r) => ({ ...r, k: r.k.replace('一年真正賺到', '這一次真正賺到').replace('一年收入', '這一次的收入').replace('每年', '這一次') })) };
export function ownPreset(sc, m) {
  const ct = costTotals(sc), r = (x) => +x.toFixed(3);
  const onProfit = ['business', 'other'].includes(sc.tax?.model) || (sc.tax?.model === 'interest' && !sc.tax.savingsDeduction);
  return { capital: sc.nonCapital ? 0 : Math.round(sc.capital), gross: Math.round(sc.gross), fixed: Math.round(ct.fixed), varPct: r(ct.variable / sc.gross * 100), taxPct: r(((onProfit ? 0 : m.tax ?? 0) + (m.tax == null ? 0 : m.nhi ?? 0)) / sc.gross * 100), profitTax: onProfit ? DEFAULT_MARGINAL * 100 : 0, recov: Math.round(m.depr || 0), drop: Math.round(m.priceLoss || 0) };
}
/** 專用試算器帶入本頁數字後，收入與經濟淨收益是否和研究頁相同（誤差 1% 或 20 元內） */
export function calcMatches(id, preset, sc, m) {
  const c = CALCS[id]; if (!c) return false;
  const p = { ...Object.fromEntries(c.inputs.map(([k, , d]) => [k, d])), ...preset }, st = c.std(p, c.run(p)), want = (m.netAfter ?? m.netPre) - (m.depr || 0) - (m.priceLoss || 0);
  const near = (a, b) => a != null && Math.abs(a - b) <= Math.max(20, Math.abs(b) * 0.01);
  return near(st.rev, sc.gross) && near(st.econ, want);
}

/** 反向財務自由規劃：目標月收入 → 所需資產（現金收益率法 vs 可持續提領率法）、累積路徑與中斷壓力 */
export function goalPlan(p) {
  const target = Math.max(0, p.target); // 今日幣值的每月目標
  const years = Math.max(0, p.years | 0);
  const infl = p.inflation / 100;
  const targetFuture = target * Math.pow(1 + infl, years); // 達成當年的名目月需求
  const byYield = p.cashYield > 0 ? (targetFuture * 12) / (p.cashYield / 100) : null; // 只靠配息／租金：本金不動
  const byWithdraw = p.withdrawRate > 0 ? (targetFuture * 12) / (p.withdrawRate / 100) : null; // 允許賣出資產
  const r = p.expReturn / 100;
  const path = [];
  let a = Math.max(0, p.assets);
  for (let y = 0; y <= years; y++) { path.push([y, a]); a = a * (1 + r) + p.monthlySave * 12; }
  const end = path[path.length - 1][1];
  // 收入中斷：以達成時「現金收益率」產生的現金流為準，中斷 n 個月需要多少緩衝金
  const buffer = targetFuture * Math.max(0, p.interruptMonths);
  const need = byWithdraw ?? byYield ?? 0;
  const gap = need - end;
  // 每年要存多少才能在 years 年後達標（年金終值公式）
  const fvFactor = r === 0 ? years : (Math.pow(1 + r, years) - 1) / r;
  const fvAssets = Math.max(0, p.assets) * Math.pow(1 + r, years);
  const monthlyNeeded = years > 0 && fvFactor > 0 ? Math.max(0, (need - fvAssets) / fvFactor / 12) : null;
  return { targetFuture, byYield, byWithdraw, path, end, gap, buffer, monthlyNeeded, need };
}
export const GOAL_PRESETS = [30000, 50000, 100000, 200000, 500000, 1000000];

/** 規模化模擬：1 → N 個單位；不假設線性複製（市場飽和、管理人力階梯、固定總部成本） */
export function scaleSim(p, Ns = [1, 2, 3, 5, 8, 10, 15, 20]) {
  return Ns.map((n) => {
    const sat = p.saturation > 0 && n > p.saturation ? Math.pow(p.saturation / n, p.satDecay) : 1; // 超過市場容量後，每單位營收打折
    const util = Math.min(1, (p.util / 100) * sat);
    const rev = n * p.unitRevenue * util / (p.util / 100 || 1); // unitRevenue 是在基準使用率下的月營收
    const staff = p.staffEvery > 0 ? Math.floor((n - 1) / p.staffEvery) : 0; // 每 k 個單位要多一位管理人員
    const opCost = n * p.unitCost + staff * p.staffCost + (n > 1 ? p.overhead : 0);
    const capital = n * p.unitCapital;
    const debt = capital * (p.ltv / 100);
    const interest = (debt * (p.loanRate / 100)) / 12;
    const monthlyNet = rev - opCost - interest;
    const hours = n * p.unitHours * (staff > 0 ? 0.6 : 1) + staff * 10; // 有人力後，每單位時數降低，但多了管理時數
    const equity = capital - debt;
    return { n, capital, equity, debt, rev, opCost, interest, monthlyNet, hours, staff, util, capEff: equity > 0 ? (monthlyNet * 12) / equity : null, perUnit: monthlyNet / n, breakevenUtil: rev > 0 ? (opCost + interest) / (rev / util) : null };
  });
}
