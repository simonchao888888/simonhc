// 十二大分類與銀行 VIP 的主題封面（V9.2）：依序取第一張存在於圖庫的圖片；都沒有時回傳 null，頁面顯示「主題照片待授權確認」文字框，
// 不以無關照片填充（例如當舖、合會不再使用港口貨櫃照片）。
import { byId } from './media';
export const CAT_PHOTO: Record<string, string[]> = {
  realestate: ['re-zhubei-weir'],
  'bank-credit': ['v9-bank-counter', 'v9-bank-branch-street'],
  securities: ['st-chart-screens'],
  'fund-bond': ['bd-treasury-front'],
  insurance: ['in-policy-1878'],
  vehicle: ['v9-car-showroom', 'v9-taipei-scooters'],
  leasing: ['v9-machine-lease', 'v9-molding-robot', 'bz-cnc-milling'],
  pawn: ['v9-pawnshop-counter', 'v9-gold-ornaments'],
  private: ['v9-ntd-coin-red', 'v9-red-envelope'],
  business: ['bz-factory-line', 'bz-planning-laptops'],
  digital: ['v9-mobile-banking'],
  'high-risk': ['v9-contract-sign', 'v9-law-books'],
  vip: ['v9-vip-lounge', 'bk-hydepark-lobby'],
};
export const catPhoto = (id: string) => (CAT_PHOTO[id] ?? []).map((x) => byId[x]).find(Boolean) ?? null;
