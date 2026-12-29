// 老屋價值再造：初步健檢的唯一公式來源（前台、報告、測試共用）。所有金額回傳「元」，未填的選填欄位視為未計，不當成 0 元成本宣稱。
export const FIELDS = {
  value: { label: '目前資產估值', unit: '萬元', min: 1, max: 100000, def: 800, req: true },
  rentOld: { label: '現況月租', unit: '元', min: 0, max: 10000000, def: 18000, req: true },
  vacOld: { label: '現況每年空置', unit: '月', min: 0, max: 12, def: 1, req: true, step: 0.5 },
  feeOld: { label: '現況營運費用率', unit: '%', min: 0, max: 100, def: 10, req: true },
  rentNew: { label: '翻新後預估月租', unit: '元', min: 0, max: 10000000, def: 28000, req: true },
  vacNew: { label: '翻新後每年空置', unit: '月', min: 0, max: 12, def: 1, req: true, step: 0.5 },
  feeNew: { label: '翻新後營運費用率', unit: '%', min: 0, max: 100, def: 10, req: true },
  cost: { label: '翻新工程預算', unit: '萬元', min: 0, max: 100000, def: 80, req: true },
  downtime: { label: '施工額外停租', unit: '月', min: 0, max: 36, def: 2, req: true, step: 0.5 },
  sale: { label: '翻新後估計售價', unit: '萬元', min: 0, max: 100000, def: 1000, req: true },
  extraSell: { label: '出售多付的交易成本', unit: '萬元', min: 0, max: 100000, def: null, skip: '出售交易成本差額' },
  tax: { label: '出售多付的稅費', unit: '萬元', min: 0, max: 100000, def: null, skip: '出售稅費差額' },
  finance: { label: '翻新期間融資利息', unit: '萬元', min: 0, max: 100000, def: null, skip: '融資利息' },
  rentDrop: { label: '壓力情境：租金下降', unit: '%', min: 0, max: 100, def: 10, req: true },
  costUp: { label: '壓力情境：預算增加', unit: '%', min: 0, max: 300, def: 20, req: true },
};
export const DEFAULTS = Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.def]));
/** 檢查輸入：回傳 { errors: {欄位: 訊息}, v: 數字 }。空白的必填欄位是錯誤，不會被當成 0 */
export function parse(raw) {
  const errors = {}, v = {};
  for (const [k, f] of Object.entries(FIELDS)) {
    const t = raw[k] === null || raw[k] === undefined ? '' : String(raw[k]).trim();
    if (t === '') { if (f.req) errors[k] = '請填數字'; v[k] = null; continue; }
    const n = Number(t);
    if (!Number.isFinite(n)) errors[k] = '請填數字';
    else if (n < f.min || n > f.max) errors[k] = `請填 ${f.min.toLocaleString('en-US')} 到 ${f.max.toLocaleString('en-US')}`;
    v[k] = n;
  }
  return { errors, v };
}
const W = 10000, yearly = (rent, vac, fee) => rent * (12 - vac) * (1 - fee / 100);
export function compute(v) {
  const base = yearly(v.rentOld, v.vacOld, v.feeOld), after = yearly(v.rentNew, v.vacNew, v.feeNew), gain = after - base;
  const fin = (v.finance ?? 0) * W, lost = v.rentOld * v.downtime;
  const invest = v.cost * W + fin + lost, payback = gain > 0 ? invest / gain : null; // 沒有正增額就不給回收期
  const saleCosts = ((v.extraSell ?? 0) + (v.tax ?? 0)) * W + fin, saleGap = (v.sale - v.value - v.cost) * W - saleCosts;
  const sAfter = yearly(v.rentNew * (1 - v.rentDrop / 100), v.vacNew, v.feeNew), sGain = sAfter - base, sCost = v.cost * (1 + v.costUp / 100) * W;
  const stress = { after: sAfter, gain: sGain, payback: sGain > 0 ? (sCost + fin + lost) / sGain : null, saleGap: (v.sale - v.value) * W - sCost - saleCosts };
  const skipped = Object.entries(FIELDS).filter(([k, f]) => f.skip && v[k] === null).map(([, f]) => f.skip);
  return { base, after, gain, lost, invest, payback, saleGap, breakEvenSale: (v.value + v.cost) * W + saleCosts, stress, skipped };
}
/** 空屋成本：少收的租金是機會成本，固定支出是真的付出去的錢，兩者分開列。固定支出只算空著的月份 */
export const VACANT = { rent: { label: '同區能租多少（月租）', unit: '元', min: 0, max: 10000000, def: 18000 }, months: { label: '一年空幾個月', unit: '月', min: 0, max: 12, def: 12, step: 0.5 }, cost: { label: '一年固定支出', unit: '元', min: 0, max: 100000000, def: 24000 } };
export function vacancy(raw) {
  const v = {}; for (const [k, f] of Object.entries(VACANT)) { const t = String(raw[k] ?? '').trim(), n = Number(t); if (t === '' || !Number.isFinite(n) || n < f.min || n > f.max) return null; v[k] = n; }
  const lost = v.rent * v.months, paid = v.cost * v.months / 12, total = lost + paid; return { lost, paid, total, monthly: v.months ? total / v.months : 0 };
}
const n0 = (n) => Math.round(n).toLocaleString('en-US').replace(/^-0$/, '0');
export const yuan = (n) => `${n0(n)} 元`;
export const wan = (n) => `${(Math.round(n / 1000) / 10).toLocaleString('en-US').replace(/^-0$/, '0')} 萬元`;
export const years = (n) => (n === null ? '沒有正向增額' : `${n.toFixed(1)} 年`);
