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
  sellTime: { label: '動工到賣掉要多久', unit: '月', min: 0, max: 60, def: 8, req: true, step: 0.5 },
  capRate: { label: '自己的錢放別處，一年能賺', unit: '%', min: 0, max: 30, def: 2, req: true },
  hold: { label: '等待期間的持有支出', unit: '元／月', min: 0, max: 10000000, def: null, skip: '等待期間的持有支出' },
  extraSell: { label: '出售多付的交易成本', unit: '萬元', min: 0, max: 100000, def: null, skip: '出售交易成本差額' },
  tax: { label: '出售多付的稅費', unit: '萬元', min: 0, max: 100000, def: null, skip: '出售稅費差額' },
  loan: { label: '工程款要貸多少', unit: '萬元', min: 0, max: 100000, def: null, skip: '融資利息' },
  loanRate: { label: '工程貸款年利率', unit: '%', min: 0, max: 30, def: null },
  rentDrop: { label: '壓力情境：租金下降', unit: '%', min: 0, max: 100, def: 10, req: true },
  costUp: { label: '壓力情境：預算增加', unit: '%', min: 0, max: 300, def: 20, req: true },
  saleDrop: { label: '壓力情境：售價下降', unit: '%', min: 0, max: 100, def: 5, req: true },
  delay: { label: '壓力情境：多拖幾個月', unit: '月', min: 0, max: 36, def: 3, req: true, step: 0.5 },
  rateUp: { label: '壓力情境：利率增加', unit: '%', min: 0, max: 20, def: 1, req: true },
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
  if (v.loan > 0 && v.loanRate === null && !errors.loanRate) errors.loanRate = '有貸款就要填利率';
  return { errors, v };
}
const W = 10000, yearly = (rent, vac, fee) => rent * (12 - vac) * (1 - fee / 100);
/** 出租和出售各自只算「和現況比，多出來的」成本，兩邊都要付的錢不重複扣：
 *  出租：工程款＋停租少收的租金（空著的月份本來就沒有租金，不算）＋停租期間利息；每年多收再扣一整年利息。
 *  出售：直接差額，再扣等待期間的三種成本——資金機會成本、工程貸款利息、持有支出。
 *        不扣停租租金：現在就賣掉，一樣不會有這些租金。貸款的部分只算利息，不再算一次機會成本。 */
export function compute(v) {
  const run = ({ rent, cost, sale, down, wait, rate }) => {
    const base = yearly(v.rentOld, v.vacOld, v.feeOld), after = yearly(rent, v.vacNew, v.feeNew), loan = (v.loan ?? 0) * W, interest = loan * rate / 100, own = Math.max(cost * W - loan, 0);
    const gain = after - base - interest, lost = v.rentOld * (12 - v.vacOld) / 12 * down, invest = cost * W + lost + interest * down / 12;
    const saleGap = (sale - v.value - cost - (v.extraSell ?? 0) - (v.tax ?? 0)) * W, capital = (v.value * W + own) * v.capRate / 100 * wait / 12, saleInterest = interest * wait / 12, holding = (v.hold ?? 0) * wait;
    return { base, after, interest, gain, lost, invest, payback: gain > 0 ? invest / gain : null, saleGap, capital, saleInterest, holding, saleNet: saleGap - capital - saleInterest - holding }; // 沒有正增額就不給回收期
  };
  const r = run({ rent: v.rentNew, cost: v.cost, sale: v.sale, down: v.downtime, wait: v.sellTime, rate: v.loanRate ?? 0 });
  const stress = run({ rent: v.rentNew * (1 - v.rentDrop / 100), cost: v.cost * (1 + v.costUp / 100), sale: v.sale * (1 - v.saleDrop / 100), down: v.downtime + v.delay, wait: v.sellTime + v.delay, rate: (v.loanRate ?? 0) + v.rateUp });
  const skipped = Object.entries(FIELDS).filter(([k, f]) => f.skip && v[k] === null).map(([, f]) => f.skip);
  return { ...r, breakEvenSale: v.sale * W - r.saleNet, stress, skipped };
}
/** 空屋成本：空置損失只有少收的租金。稅、管理費和保險，租出去也一樣要付，不是空著才多出來的，所以只列出金額、不加進損失（2026-12-31 修正，之前重複計入） */
export const VACANT = { rent: { label: '同區能租多少（月租）', unit: '元', min: 0, max: 10000000, def: 18000 }, months: { label: '一年空幾個月', unit: '月', min: 0, max: 12, def: 12, step: 0.5 }, cost: { label: '一年固定支出', unit: '元', min: 0, max: 100000000, def: 24000 } };
export function vacancy(raw) {
  const v = {}; for (const [k, f] of Object.entries(VACANT)) { const t = String(raw[k] ?? '').trim(), n = Number(t); if (t === '' || !Number.isFinite(n) || n < f.min || n > f.max) return null; v[k] = n; }
  const lost = v.rent * v.months, paid = v.cost * v.months / 12, total = lost; return { lost, paid, total };
}
const n0 = (n) => Math.round(n).toLocaleString('en-US').replace(/^-0$/, '0');
export const yuan = (n) => `${n0(n)} 元`;
export const wan = (n) => `${(Math.round(n / 1000) / 10).toLocaleString('en-US').replace(/^-0$/, '0')} 萬元`;
export const years = (n) => (n === null ? '沒有正向增額' : `${n.toFixed(1)} 年`);
