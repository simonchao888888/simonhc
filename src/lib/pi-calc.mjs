// Simon 被動收入研究所：確定性計算公式（網站頁面、圖表、試算器與測試共用）
// 規則版本 v0.1（2026-12-07）。所有情境皆為「不含貸款」的全額自有資金試算，避免不同槓桿混合比較。
export const MODEL_VERSION = 'v0.2';
export const DEFAULT_MARGINAL = 0.12; // 預設綜所稅邊際稅率 12%（試算器可調）
export const NHI_RATE = 0.0211;
export const DIV_CREDIT_RATE = 0.085, DIV_CREDIT_CAP = 80000;
export const YIELD_FULL = 0.08; // 淨收益率達 8% 時收益分數為滿分
export const SPI_WEIGHTS = { yield: 0.2, passivity: 0.2, safety: 0.25, csi: 0.15, liquidity: 0.1, rci: 0.1 };
export const CAT_COLORS = { finance: '#2878B5', realestate: '#0E9F6E', business: '#C2562A', digital: '#8B5CF6' };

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
    case 'interest': return Math.max(0, netPre) * m; // 未扣儲蓄投資特別扣除額（偏保守）
    case 'dividend': return sc.gross * m - Math.min(sc.gross * DIV_CREDIT_RATE, DIV_CREDIT_CAP); // 合併計稅，可能為負（退稅）
    case 'rent': {
      const taxable = Math.max(0, t.monthlyRent - (t.exempt || 0)) * t.months * (1 - t.expenseRate);
      return taxable * m;
    }
    case 'other': case 'business': return Math.max(0, netPre) * m;
    case 'overseas': case 'none': return 0;
    default: return null;
  }
}

export function metrics(entry, opts = {}) {
  const m = opts.marginal ?? DEFAULT_MARGINAL;
  const sc = opts.scenario || entry.scenario;
  const out = { hasScenario: !!sc, anchored: !!sc?.anchored, rci: rciOf(entry) };
  if (!sc) { out.spi = null; out.spiReason = '尚無可驗證的收益情境'; return out; }
  const ct = costTotals(sc);
  const netPre = sc.gross - ct.total;
  const tax = taxOf(sc, netPre, m);
  const nhi = sc.nhi ? sc.gross * NHI_RATE : 0;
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
  // SPI：只在收益錨定於可查證數據、且為資本驅動時計算，避免虛假精確
  if (!sc.anchored) { out.spi = null; out.spiReason = '收益情境含關鍵假設、尚無市場數據錨定'; return out; }
  if (sc.nonCapital) { out.spi = null; out.spiReason = '非資本驅動型，收益率不具比較意義'; return out; }
  const parts = {
    yield: clamp((yieldEcon ?? 0) / YIELD_FULL, 0, 1) * 100,
    passivity: entry.passivity * 20,
    safety: (6 - entry.principalRisk) * 20,
    csi,
    liquidity: entry.liquidity * 20,
    rci: out.rci.score,
  };
  out.spiParts = parts;
  out.spi = sum(Object.entries(SPI_WEIGHTS).map(([k, w]) => parts[k] * w));
  out.grade = gradeOf(out.spi);
  // 本金風險 4 以上（可能大幅虧損），等級上限為 B，避免高收益掩蓋高風險
  if (entry.principalRisk >= 4 && (out.grade === 'A')) { out.grade = 'B'; out.gradeCapped = true; }
  return out;
}

export const rciOf = (e) => ({ capital: e.rciCapital, system: e.rciSystem, score: ((e.rciCapital + e.rciSystem) / 2) * 20 });
export const gradeOf = (s) => (s == null ? null : s >= 70 ? 'A' : s >= 55 ? 'B' : s >= 40 ? 'C' : 'D');

/** 首頁問卷：教育性篩選，不是投資建議。回傳 { fit, reasons } */
export function matchEntry(e, q) {
  const reasons = [];
  const need = e.minCapital?.v;
  if (q.capital != null && need != null && need > q.capital) reasons.push(`最低資金約 ${fmtMoney(need)}，高於你的可運用本金`);
  if (q.hours != null && e.monthlyHours > q.hours) reasons.push(`每月約需 ${e.monthlyHours} 小時，超過你可投入的時間`);
  if (q.risk != null && e.principalRisk > q.risk) reasons.push('本金風險高於你的承受度');
  return { fit: reasons.length === 0, reasons };
}

export function rankKey(e, mt, priority) {
  switch (priority) {
    case 'safety': return -e.principalRisk * 10 + e.liquidity;
    case 'passive': return e.passivity * 10 - e.monthlyHours / 10;
    case 'liquidity': return e.liquidity * 10 - e.principalRisk;
    case 'cashflow': return mt.yieldEcon ?? -1;
    default: return mt.spi ?? -1;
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
