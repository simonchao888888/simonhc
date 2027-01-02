// 使用目的：把居住或出租、轉售的優先順序轉成風格、配置、材質與預算設定。內容是設計取向，不是投資建議。
export const PURPOSE = {
  live: { name: '自住舒適', sub: '舒適、收納、生活品質', style: 'modern', scheme: 1, level: 1, mats: {}, on: ['design'], off: [], first: ['收納與動線', '廚衛設備', '採光與照明', '臥室隔音與窗簾'], grade: '常用面材用標準級，觸摸得到的五金與檯面可升級' },
  first: { name: '首購小家庭', sub: '預算有限、孩子的空間、未來彈性', style: 'nordic', scheme: 2, level: 0, mats: { fabric: 'grey-weave' }, on: [], off: ['wood', 'design', 'door'], first: ['水電與防水', '可移動的家具', '一間能改用途的小房', '耐髒好清潔的面材'], grade: '基礎工程不省，造型木作先不做' },
  rent: { name: '包租收租', sub: '耐用、好維修、控制成本', style: 'japanese', scheme: 0, level: 0, mats: { fabric: 'grey-weave', leather: 'leather-dark' }, floors: 'spc-plank', on: ['app'], off: ['wood', 'ceil', 'design'], first: ['水電安全與獨立迴路', '耐磨地板與可擦洗牆面', '標準尺寸、好更換的設備', '基本家電'], grade: '面材選耐磨、深色與標準規格，壞了容易換' },
  flip: { name: '中古屋翻新轉售', sub: '視覺效果、預算效率、多數人能接受', cond: 'used', style: 'cream', scheme: 0, level: 1, mats: {}, on: ['design'], off: ['app', 'cab'], first: ['玄關與客廳第一眼', '衛浴與廚房', '全室燈光', '漏水與壁癌處理並留下紀錄'], grade: '中性色調，把預算放在廚衛與採光' },
  revive: { name: '老屋資產活化', sub: '基礎工程、空間改善、長期使用', cond: 'old', style: 'industrial', scheme: 1, level: 1, mats: {}, on: ['design', 'door'], off: ['app'], first: ['結構與漏水檢查', '水電管線全面更新', '防水', '通風、採光與無障礙動線'], grade: '先把看不到的工程做好，表面材可以分期' },
};
export const purposeBudget = (b,k) => {
  const p=PURPOSE[k],over=structuredClone(b.over);
  // Rebuild preset toggles on each switch. Never carry the last preset into a new one.
  for(const r of Object.values(over))if(r.defer65){delete r.defer65;if(!r.manual65)delete r.on}
  for(const q of Object.values(PURPOSE))for(const id of [...q.on,...q.off])
    if(over[id]&&!over[id].manual65)delete over[id].on;
  for(const id of [...p.on,...p.off])if(!over[id]?.manual65)
    over[id]={...over[id],on:p.on.includes(id)};
  // 轉售與老屋活化談的是舊房子：專案設成新成屋時，改用對應屋況的工項與單價，換回其他用途再還原
  const base=b.cond0||b.cond,cond=base==='new'&&p.cond?p.cond:base,out={...b,phase65:false,level:p.level,cond,over};delete out.ask65;delete out.cond0;if(cond!==base)out.cond0=base;return out;
};
// ── 投資試算：所有金額（萬元）由使用者輸入，空白代表未知，不補數字 ──
export const FIELDS = [['buy', '購入成本', '萬'], ['fee', '交易相關成本', '萬', '仲介、稅費、代書、貸款手續'], ['reno', '裝修工程', '萬', '不含家具家電，避免重複計算'], ['furn', '家具家電', '萬'], ['other', '其他一次性成本', '萬'], ['hold', '每年持有成本', '萬／年', '管理費、稅、保險、修繕、利息'], ['rent', '預估每月租金', '萬／月', '請填 2.5 這樣的萬元數字'], ['vac', '預估空置率', '%'], ['sell', '預估出售金額', '萬'], ['sfee', '出售成本率', '%', '仲介費與稅費占售價比例'], ['months', '持有到出售', '個月']];
export const FORMULAS = ['總投入成本＝購入＋交易＋裝修＋家具家電＋其他', '每坪裝修成本＝（裝修＋家具家電）÷ 含牆坪數', '毛投報率＝月租 × 12 ÷ 總投入成本', '淨投報率＝（月租 × 12 ×（1－空置率）－每年持有成本）÷ 總投入成本', '轉售損益＝售價 ×（1－出售成本率）－總投入成本－每年持有成本 × 月數 ÷ 12', '損益兩平售價＝（總投入成本＋持有期間成本）÷（1－出售成本率）', '整修回收年數＝（裝修工程＋家具家電）÷ 每年淨租金'];
export function invest(v, ping) { const N = (k) => (v[k] === undefined || v[k] === null || v[k] === '' || !Number.isFinite(+v[k]) ? null : +v[k]), z = (k) => N(k) ?? 0, need = (...k) => k.every((q) => N(q) !== null); const tot = need('buy','fee','reno','furn','other') ? z('buy') + z('fee') + z('reno') + z('furn') + z('other') : null, hold = need('hold', 'months') ? z('hold') * z('months') / 12 : N('months') === 0 ? 0 : null, sf = z('sfee') / 100;
  return { total: tot, per: need('reno','furn') && ping ? (z('reno') + z('furn')) / ping : null, gross: tot && need('rent') ? z('rent') * 12 / tot * 100 : null, net: tot && need('rent', 'hold', 'vac') && z('vac')<=100 ? (z('rent') * 12 * (1 - z('vac') / 100) - z('hold')) / tot * 100 : null, gain: tot !== null && need('sell', 'sfee') && sf<1 && hold !== null ? z('sell') * (1 - sf) - tot - hold : null, even: tot !== null && need('sfee') && hold !== null && sf < 1 ? (tot + hold) / (1 - sf) : null }; }
/** 每項結果缺哪些欄位 */
const NEED = { 每年淨租金: ['rent', 'vac', 'hold'], 整修回收年數: ['reno', 'furn', 'rent', 'vac', 'hold'], 淨投報率: ['buy', 'fee', 'reno', 'furn', 'other', 'rent', 'vac', 'hold'], 轉售損益: ['buy', 'fee', 'reno', 'furn', 'other', 'sell', 'sfee', 'hold', 'months'] };
export function flow(v) {
  const N = (k) => (v[k] === undefined || v[k] === null || v[k] === '' || !Number.isFinite(+v[k]) ? null : +v[k]), rent = N('rent') === null ? null : N('rent') * 12, vac = rent === null || N('vac') === null ? null : rent * Math.min(100, N('vac')) / 100, hold = N('hold'), net = rent === null || vac === null || hold === null ? null : rent - vac - hold, reno = N('reno') === null || N('furn') === null ? null : N('reno') + N('furn'), name = (k) => FIELDS.find((q) => q[0] === k)[1];
  return { rows: [['一年租金', rent, 'in', ['rent']], ['空置少收', vac, 'out', ['rent', 'vac']], ['每年持有成本', hold, 'out', ['hold']], ['每年淨租金', net, 'in', ['rent', 'vac', 'hold']], ['裝修與家具（一次）', reno, 'one', ['reno', 'furn']]].map(([n, x, c, k]) => ({ n, x, c, miss: k.filter((q) => N(q) === null) })), back: net > 0 && reno !== null ? reno / net : null, net, reno, need: Object.entries(NEED).map(([n, k]) => [n, k.filter((q) => N(q) === null).map((q) => [q, name(q)])]).filter(([, k]) => k.length) };
}
