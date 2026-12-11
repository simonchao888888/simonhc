// SIMON HC 中央品牌設定的讀取工具：母品牌導覽、共用 Footer、品牌中心共用。
import R from '../data/brand-registry.json';
export const registry = R as any;
export const parent = registry.parent;
export const social = registry.social;
export const divisions = registry.divisions as { id: string; name: string; zh: string; desc: string }[];
const all = (registry.brands as any[]).slice().sort((a, b) => a.display_order - b.display_order);
/** 前台可見：live（導覽與導流）＋ beta（只在品牌中心，標示公開測試） */
export const liveBrands = all.filter((b) => b.status === 'live');
export const hubBrands = all.filter((b) => b.status === 'live' || b.status === 'beta');
export const brandById = Object.fromEntries(all.map((b) => [b.brand_id, b]));
export const STATUS_LABEL: Record<string, string> = { live: '正式公開', beta: '公開測試', coming_soon: '籌備中', private: '內部使用', archived: '停止維護' };
/** 站內網址用相對路徑，跨網域用絕對網址 */
export const href = (u: string) => u.replace(/^https:\/\/simonhc\.com/, '') || '/';
/** 相關品牌：只回傳 live、且非獨立定位的品牌 */
export const relatedOf = (id: string) => (brandById[id]?.related_brands || []).map((x: string) => brandById[x]).filter((b: any) => b && b.status === 'live' && !b.independent);
/** Facebook 分享網址（一律用正式文章網址） */
export const fbShare = (url: string) => 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
/** UTM 規則：facebook／organic_social／活動代碼 */
export const utm = (url: string, campaign = 'passive_income_launch_20261211', source = 'facebook', medium = 'organic_social') =>
  url + (url.includes('?') ? '&' : '?') + `utm_source=${source}&utm_medium=${medium}&utm_campaign=${campaign}`;
