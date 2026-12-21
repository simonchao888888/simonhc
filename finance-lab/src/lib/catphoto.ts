// 十二大分類與銀行 VIP 的主題封面（V9.2）：依序取第一張存在於圖庫的圖片；都沒有時回傳 null，頁面顯示「主題照片待授權確認」文字框，
// 不以無關照片填充（例如當舖、合會不再使用港口貨櫃照片）。
import { byId } from './media';
export const CAT_PHOTO: Record<string, string[]> = {
  realestate: ['re-xindian-towers', 're-shilin-apartments'],
  'bank-credit': ['v9-bank-counter', 'v9-bank-branch-street'],
  securities: ['st-chart-screens'],
  'fund-bond': ['bd-treasury-front'],
  insurance: ['in-policy-1878'],
  vehicle: ['v9-taipei-scooters', 'v9-car-showroom'],
  leasing: ['v9-molding-robot', 'v9-machine-lease'],
  pawn: ['v9-gold-ornaments', 'v9-pawnshop-counter'],
  private: ['v9-red-envelope', 'v9-ntd-coin-red'],
  business: ['bz-cnc-milling', 'bz-factory-line'],
  digital: ['v9-mobile-banking'],
  'high-risk': ['v9-contract-sign'],
  vip: ['v9-vip-lounge', 'bk-hydepark-lobby'],
};
export const catPhoto = (id: string) => (CAT_PHOTO[id] ?? []).map((x) => byId[x]).find(Boolean) ?? null;
