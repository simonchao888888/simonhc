// 三種屋況的工項、單價區間與來源。單價＝[低標, 高標]（元）。
// 來源代號對應 SRC；沒有可靠來源的一律 'demo'（示範值）。Simon 填好單價表後，把數字放進 SIMON，會自動取代並標示來源。
export const COND = {
  new: { name: '新成屋裝潢', sub: '交屋 5 年內，廚衛與管線堪用', from: 5, band: '5–10', src: ['ct1', 'ct2'] },
  used: { name: '屋況良好的中古屋', sub: '管線堪用，廚衛更新、局部修整', from: 7, band: '7–20', src: ['p_old'], ref: '「老屋翻新」參考行情（沒有查到專指屋況良好中古屋的公開數字）' },
  old: { name: '老屋全室翻新', sub: '約 30 年以上，管線、防水、廚衛、門窗全部更新', from: 10, band: '10–20', src: ['ct1', 'p_old'] },
};
/** 查閱日 2026-12-24。媒體與媒合平台的整理，非官方統計；坪數定義與包含項目可能和本站不同 */
export const SRC = {
  demo: { n: '示範值', d: '2026-12-24' },
  simon: { n: '由 Simon 提供', d: '' },
  ct1: { n: '工商時報', d: '2025-04-20', u: 'https://www.ctee.com.tw/news/20250420700011-431003', t: '5 年內新成屋每坪約 5–7 萬；20 年以上老屋每坪約 10–15 萬起' },
  ct2: { n: '工商時報', d: '2025-11-19', u: 'https://www.ctee.com.tw/news/20251119700015-431001', t: '新成屋每坪約 6–10 萬；水電重拉含電箱升級每坪 6,000–8,000 元' },
  p_old: { n: 'PRO360', d: '2026 年版', u: 'https://www.pro360.com.tw/guide/old_house_cost', t: '老屋翻新每坪約 7–20 萬，通常不含設計費與監工費' },
  p_bath: { n: 'PRO360', d: '2026 年版', u: 'https://www.pro360.com.tw/price/bathroom_decorating', t: '只換設備每間 15–18 萬；標準到全面翻新每間 18–25 萬' },
  p_cab: { n: 'PRO360', d: '2026 年版', u: 'https://www.pro360.com.tw/price/premade_cabinet_installtion', t: '系統櫃每尺 2,500–6,000 元' },
  p_ceil: { n: 'PRO360', d: '2026 年版', u: 'https://www.pro360.com.tw/guide/six_ceiling_design_types', t: '平釘天花板每坪 3,500–4,600 元' },
  p_sash: { n: 'PRO360', d: '2026 年版', u: 'https://www.pro360.com.tw/price/acoustic_window', t: '20 才氣密窗 8,000–20,000 元，安裝另計；本站加計一工 2,000–6,000 元' },
  p_des: { n: 'PRO360', d: '2026 年版', u: 'https://www.pro360.com.tw/price/interior_design', t: '室內設計費每坪 4,500–12,000 元' },
};
/** 地區：上列來源都沒有限定縣市；示範值以一般都會區概念抓取 */
export const REGION = '全台，未分縣市';
/** 由 Simon 確認的單價：{ 工項代碼: { lo, hi, date: 'YYYY-MM-DD', region: '新竹' } }；空白＝尚未提供 */
export const SIMON = {};
const other = (c) => c.wet - c.bathA, D = 'demo';
// 工項代碼: { 屋況: [預設納入, 必要, 低, 高, 來源] }；q 改寫數量、note 改寫說明
export const TABLE = {
  demo: { used: [1, 0, 800, 2000, D], old: [1, 1, 3000, 6000, D] }, haul: { new: [1, 1, 300, 800, D], used: [1, 1, 600, 1500, D], old: [1, 1, 1500, 3000, D] },
  mason: { used: [1, 0, 6000, 12000, D], old: [1, 1, 6000, 12000, D], q: other, note: '廚房與陽台地坪；衛浴算在「衛浴整間」' }, level: { old: [1, 1, 2500, 5000, D] },
  elec: { new: [1, 1, 1500, 3500, D], used: [1, 1, 3000, 6000, D], old: [1, 1, 6000, 8000, 'ct2'], note: '新成屋為插座與迴路增設；老屋為管線重拉與電箱升級' },
  proof: { used: [1, 0, 3000, 5000, D], old: [1, 1, 3000, 5000, D], q: other, note: '廚房與陽台；衛浴防水算在「衛浴整間」' },
  wood: { new: [1, 0, 2000, 6000, D], used: [1, 0, 2000, 6000, D], old: [1, 0, 2000, 6000, D] }, ceil: { new: [1, 0, 3500, 4600, 'p_ceil'], used: [1, 0, 3500, 4600, 'p_ceil'], old: [1, 0, 3500, 4600, 'p_ceil'] },
  cab: { new: [1, 0, 2500, 6000, 'p_cab'], used: [1, 0, 2500, 6000, 'p_cab'], old: [1, 0, 2500, 6000, 'p_cab'] }, paint: { new: [1, 1, 600, 1200, D], used: [1, 1, 700, 1400, D], old: [1, 1, 900, 1600, D] },
  floor: { new: [1, 1, 3500, 6500, D], used: [1, 1, 3500, 6500, D], old: [1, 1, 3500, 6500, D] }, kitchen: { new: [0, 0, 6000, 13000, D], used: [1, 1, 6000, 13000, D], old: [1, 1, 6000, 13000, D] },
  bath: { new: [0, 0, 150000, 180000, 'p_bath'], used: [1, 1, 150000, 180000, 'p_bath'], old: [1, 1, 180000, 250000, 'p_bath'], name: '衛浴整間', note: '中古屋以更換設備計；老屋含拆除、防水、磁磚與設備' },
  ac: { new: [1, 1, 30000, 50000, D], used: [1, 1, 30000, 50000, D], old: [1, 1, 30000, 50000, D] }, door: { new: [0, 0, 10000, 18000, D], used: [1, 0, 10000, 18000, D], old: [1, 1, 10000, 18000, D], name: '室內門', note: '室內門數，含門框與五金' },
  sash: { new: [0, 0, 10000, 26000, 'p_sash'], used: [0, 0, 10000, 26000, 'p_sash'], old: [1, 1, 10000, 26000, 'p_sash'] }, light: { new: [1, 0, 1500, 5000, D], used: [1, 0, 1500, 5000, D], old: [1, 0, 1500, 5000, D] },
  furn: { new: [1, 0, 5000, 15000, D], used: [1, 0, 5000, 15000, D], old: [1, 0, 5000, 15000, D] }, app: { new: [0, 0, 60000, 150000, D], used: [0, 0, 60000, 150000, D], old: [0, 0, 60000, 150000, D] },
  curtain: { new: [1, 0, 4000, 12000, D], used: [1, 0, 4000, 12000, D], old: [1, 0, 4000, 12000, D] }, design: { new: [0, 0, 4500, 12000, 'p_des'], used: [0, 0, 4500, 12000, 'p_des'], old: [0, 0, 4500, 12000, 'p_des'] },
  pm: { new: [1, 0, 1200, 3000, D], used: [1, 0, 1200, 3500, D], old: [1, 1, 1500, 4000, D] }, other: { new: [1, 1, 10000, 30000, D], used: [1, 1, 15000, 40000, D], old: [1, 1, 20000, 50000, D] },
};
/** 方案在低標到高標之間的位置：[低, 中, 高] */
export const BAND = [[0, .18, .35], [.3, .5, .7], [.65, .82, 1]];
/** 示範戶的屋況 */
export const HOUSE_COND = { solo: 'new', metro: 'new', hsinchu: 'new', wide: 'new', narrow: 'old' }; // 其餘為屋況良好的中古屋
