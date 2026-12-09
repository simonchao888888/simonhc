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
// 比較基準：可更新（src/data/passive_income/benchmark.json 同步此值，測試會檢查兩者一致）
export const BENCHMARK = { rate: 0.017, label: '臺灣銀行一年期定存固定利率', date: '2026-11-10', src: 'bot-twd-202611' };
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
  const out = { hasScenario: !!sc, anchored: !!sc?.anchored, rci: rciOf(entry), nature, ranked: false, pi: piOf(entry) };
  if (opts.sources) out.dci = dciOf(entry, opts.sources, opts.asOf);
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
  const yearHours = entry.monthlyHours * 12;
  // 管理時間為零時 TROI 不適用（不除以零、不給極端值）
  const troiMature = yearHours > 0 ? netPre / yearHours : null;
  const N = sc.years || 10;
  const lifeHours = (entry.setupHours || 0) + yearHours * N;
  const troiLife = lifeHours > 0 ? (netPre * N) / lifeHours : null;
  const drop = entry.stress?.drop ?? 0.3;
  const stressedNet = sc.gross * (1 - drop) - ct.fixed - ct.variable * (1 - drop);
  // 基準淨現金流 ≤ 0 時，「壓力後保留比率」沒有意義：CSI 標示為不適用（null），CQI 穩定性以 0 分計
  const csi = netPre > 0 ? clamp(stressedNet / netPre, 0, 1) * 100 : null;
  Object.assign(out, { ...ct, depr, yieldEcon, netPre, tax, nhi, netAfter, yieldPre, cse, payback, breakevenGross, troiMature, troiLife, stressedNet, csi, drop, years: N });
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
    scale: [scaleS, capS == null ? `資金門檻待查證；專業門檻 ${e.skill}/5` : `最低資金 ${fmtMoney(e.minCapital.v)}、專業門檻 ${e.skill}/5`],
  };
  const parts = Object.keys(REPL_WEIGHTS).map((k) => ({ k, label: REPL_LABELS[k], w: REPL_WEIGHTS[k], score: P[k][0], pts: P[k][0] * 20, why: P[k][1], pending: k === 'scale' && capS == null }));
  return { parts, score: sum(parts.map((p) => p.pts * p.w)), capital: e.rciCapital, system: e.rciSystem };
}

/** 悲觀／基準／樂觀情境：悲觀＝各研究的壓力情境；樂觀＝有資料依據者用資料，否則收入 +10%（標示為假設） */
export function scenarios(e, mt) {
  const sc = e.scenario; if (!sc) return null;
  const ct = costTotals(sc), vr = sc.gross > 0 ? ct.variable / sc.gross : 0, depr = mt.depr || 0;
  const netAt = (g) => g - ct.fixed - vr * g;
  const mk = (k, label, g, basis, assumed) => { const net = netAt(g); return { k, label, gross: g, net, econ: sc.capital > 0 ? (net - depr) / sc.capital : null, basis, assumed }; };
  const drop = e.stress?.drop ?? 0.3, up = e.upside;
  return [mk('bear', '悲觀', sc.gross * (1 - drop), e.stress?.label || '收入下降 30%', !e.stress?.label),
    mk('base', '基準', sc.gross, sc.grossBasis, !sc.anchored),
    mk('bull', '樂觀', up ? up.gross : sc.gross * 1.1, up ? up.label : '收入 +10%（研究假設，非市場數據）', !up)];
}
/** 累積現金流：本金會耗盡的資產從 −本金起算（看回本年）；本金仍在者只累計收入 */
export function cumulative(e, mt) {
  const sc = e.scenario; if (!sc || sc.nonCapital) return null;
  const N = sc.principalRetained ? 10 : Math.min(25, sc.years || 15), base = mt.netAfter ?? mt.netPre, bear = mt.stressedNet - (mt.netPre - base);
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
    inputs: [['principal', '存款金額', 1000000, 10000, '元', 10000, 50000000], ['rate', '年利率', 1.7, 0.05, '%', 0, 5], ['payouts', '每年領息次數', 12, 1, '次', 1, 12], ['marginal', '邊際稅率（未計 27 萬儲蓄投資特別扣除）', 12, 1, '%', 0, 40], ['cpi', '通膨率', 2, 0.1, '%', 0, 6]],
    driver: ['rate', 1, '利率'],
    formula: ['年利息 = 存款 × 年利率', '所得稅 = 利息 × 邊際稅率（未扣儲蓄投資特別扣除額，偏保守）', '補充保費 = 單次利息 ≥ 2 萬時 × 2.11%', '實質收益 ≈ 稅後利息 − 存款 × 通膨率'],
    run: (p) => {
      const inc = p.principal * p.rate / 100, tax = inc * p.marginal / 100, per = inc / p.payouts, nhi = per >= NHI_THRESHOLD ? Math.min(per, NHI_CAP) * NHI_RATE * p.payouts : 0, net = inc - tax - nhi, real = net - p.principal * p.cpi / 100;
      return [R('年利息（稅前）', inc), R('所得稅', -tax, 'money', 'tax'), R('補充保費', -nhi, 'money', 'tax'), R('稅後利息', net), R('扣通膨後實質收益', real, 'money', real >= 0 ? 'income' : 'warn'), R('稅後收益率', net / p.principal, 'pct')];
    },
    std: (p, rows) => ({ rev: rows[0].v, op: rows[3].v, econ: rows[4].v, prin: null }),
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
    inputs: [['price', '總價（含稅費、裝修）', 10000000, 100000, '元', 1000000, 80000000], ['rent', '月租金', 21000, 500, '元', 3000, 300000], ['vacancy', '每年空租月數', 1, 0.5, '月', 0, 6], ['mgmt', '管理費與雜支（每月）', 1500, 100, '元', 0, 30000],
      ['repair', '修繕準備（每年）', 15000, 1000, '元', 0, 300000], ['holdTax', '房屋稅＋地價稅（每年）', 12000, 1000, '元', 0, 300000], ['ltv', '貸款成數（0＝全額自有）', 0, 5, '%', 0, 80], ['loanRate', '房貸利率', 2.2, 0.05, '%', 1, 5], ['marginal', '邊際稅率', 12, 1, '%', 0, 40]],
    driver: ['rent', 1, '月租金'],
    formula: ['年租金 = 月租 × (12 − 空租月數)', '稅前淨現金流 = 年租金 − 管理 − 修繕 − 持有稅 − 貸款利息', '所得稅 ≈ 年租金 × (1 − 43%) × 邊際稅率', '自有資金報酬率 = 稅後淨現金流 ÷ (總價 − 貸款)'],
    run: (p) => {
      const gross = p.rent * (12 - p.vacancy), loan = p.price * p.ltv / 100, interest = loan * p.loanRate / 100, cost = p.mgmt * 12 + p.repair + p.holdTax, net = gross - cost - interest;
      const tax = gross * (1 - RENT_EXPENSE) * p.marginal / 100, equity = p.price - loan;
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
export function perMillion(e, m) {
  const sc = e.scenario;
  if (!sc || sc.nonCapital || !(sc.capital > 0) || m.netPre == null) return null;
  const afterTax = m.netAfter != null;
  const net = afterTax ? m.netAfter : m.netPre;
  const econ = net - (m.depr || 0);
  return { year: (net / sc.capital) * 1e6, month: (net / sc.capital) * 1e6 / 12, econYear: (econ / sc.capital) * 1e6, afterTax, minCapital: e.minCapital?.v ?? null, capital: sc.capital, retained: !!sc.principalRetained };
}
/** 依使用者本金換算（線性換算只在「最低資金門檻以上」才顯示；低於門檻回傳 below=true） */
export function scaleToCapital(pm, capital) {
  if (!pm) return null;
  const below = pm.minCapital != null && capital < pm.minCapital;
  return { below, year: (pm.year * capital) / 1e6, month: (pm.month * capital) / 1e6, econYear: (pm.econYear * capital) / 1e6 };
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
