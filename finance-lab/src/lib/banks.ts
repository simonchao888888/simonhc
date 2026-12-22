// 全台銀行 VIP 研究名錄（src/data/banks.json；研究初稿・待 Simon 審核）與每日來源監測（bank_watch.json）
import DOC from '../data/banks.json';
const files = import.meta.glob('../data/bank_watch.json', { eager: true, import: 'default' }) as Record<string, any>;
export const watch: Record<string, any> = (files['../data/bank_watch.json'] ?? { banks: {} }).banks ?? {};
export const watchUpdated: string | null = (files['../data/bank_watch.json'] ?? {}).updated_at ?? null;
export const doc: any = DOC;
export const banks: any[] = (DOC as any).banks;
export const GROUPS = ['公股', '民營', '外商品牌本國法人', '純網銀', '其他本國', '政策性銀行', '外銀在臺分行', '陸銀在臺分行'];
export const STATUS_ZH: Record<string, [string, string]> = { partial: ['warn', '部分官方資料・待逐項核對'], pending: ['', '僅名錄・尚未查得公開 VIP 資訊'], verified: ['ok', '已逐項查證'] };
// 權益關鍵字分類（只用來篩選已整理的公開摘要，不代表銀行實際權益範圍）
export const KEYS: Record<string, RegExp> = {
  loan: /房貸|信貸|貸款|質借|授信|融資/, fx: /換匯|外幣|定存|跨轉|跨提|匯款|轉帳|提款/, life: /機場|貴賓室|高爾夫|生日|禮遇|飯店|交通|體驗|活動/, private: /私人|高資產|邀請|邀約|尊尚|3000|1億|15000/,
};
export const FIELD_GROUPS: [string, [string, string][]][] = [
  ['資格制度', [['asset_recognition', '資產認列方式'], ['avg_period', '平均資產計算期間'], ['qualify', '資格取得條件'], ['maintain', '資格維持條件'], ['family', '家庭資產合併認列'], ['invite_private', '邀請制及私人銀行條件']]],
  ['融資權益', [['mortgage', '房屋貸款優惠'], ['personal_loan', '信用貸款優惠'], ['home_equity', '理財型房貸'], ['stock_pledge', '股票質押'], ['fund_pledge', '基金質押'], ['bond_pledge', '債券質押'], ['deposit_pledge', '定存質借'], ['asset_backed', '金融資產擔保授信'], ['business_loan', '企業融資'], ['dedicated_credit', '專屬授信服務']]],
  ['理財權益', [['twd_demand', '台幣活存優惠'], ['twd_time', '台幣定存優惠'], ['fx_deposit', '外幣存款優惠'], ['fx_spread', '外幣換匯優惠'], ['fund_fee', '基金申購手續費'], ['trust_fee', '信託管理費'], ['overseas_stock', '海外股票及複委託'], ['bond_trading', '債券交易服務'], ['advisor', '專屬理財顧問'], ['private_banking', '私人銀行'], ['family_trust', '家族信託'], ['succession', '財富傳承服務']]],
  ['一般銀行服務', [['interbank_transfer', '跨行轉帳優惠'], ['interbank_atm', '跨行提款優惠'], ['remittance', '匯款手續費'], ['overseas_remittance', '海外匯款優惠'], ['priority_counter', '優先臨櫃服務'], ['dedicated_service', '專屬客服'], ['safe_box', '保管箱優惠']]],
  ['生活與商務禮遇（銀行 VIP 直接權益；信用卡附帶權益另列）', [['airport_transfer', '機場接送'], ['airport_lounge', '機場貴賓室'], ['golf', '高爾夫球場'], ['hotel', '飯店住宿'], ['dining', '餐飲優惠'], ['parking', '停車優惠'], ['travel', '旅遊禮遇'], ['health_check', '健康檢查'], ['events', '商務活動'], ['card_fee', '信用卡年費優惠']]],
];
export const thr = (b: any) => b.vip.entry_wan == null ? '待查' : `${Number(b.vip.entry_wan).toLocaleString('zh-TW')} 萬`;

// V9.3 權益分類比較（依已整理的公開摘要文字分類；未逐項查證，不排序）
export const BENEFIT_VIEWS: [string, string, RegExp][] = [
  ['loan', '融資權益（房貸、信貸、質借、授信）', /房貸|信貸|貸款|質借|授信|融資/],
  ['fx', '存款及換匯優惠', /換匯|外幣|定存|活存|存款/],
  ['transfer', '跨行轉帳／提款優惠', /跨轉|跨提|轉帳|提款|自動化費用/],
  ['airport', '機場接送及貴賓室', /機場|貴賓室|接送|交通禮遇/],
  ['life', '高爾夫及生活禮遇', /高爾夫|生日|禮遇|飯店|體驗|活動|家屬/],
  ['private', '私人銀行及財富傳承', /私人|高資產|家族|傳承|信託|邀請|邀約|尊尚/],
];
export const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
export const EVENT_ZH: Record<string, string> = { merger: '合併', expiry: '到期', effective: '生效／調整', mention: '日期註記' };
export const eventState = (e: any) => e.type === 'expiry' ? (e.date < today ? ['off', '已到期'] : ['warn', '即將到期']) : e.date > today ? ['warn', '即將生效'] : ['', '已生效'];

/** 官網公開程度：只依已核對官方頁面的欄位判斷，不推測 */
export const disclosure = (b: any): [string, string] => {
  const ok = (k: string) => !!b.fields?.[k]?.verified;
  if (ok('interbank_atm') || ok('interbank_transfer')) return ['ok', '官網已公開各級手續費優惠'];
  if (ok('qualify') || ok('invite_private') || ok('maintain')) return ['warn', '官網僅公開等級／門檻・未列各級權益次數'];
  if (b.checked && b.vip?.note && /查官網|官方/.test(b.vip.note)) return ['', '已查官網・未公開分級權益'];
  return ['', '尚未查得公開資訊'];
};
