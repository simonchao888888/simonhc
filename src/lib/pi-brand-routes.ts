// 被動收入研究頁 → SIMON HC 相關品牌導流（依內容相關性，每頁最多兩則）。
// 只導向 brand-registry.json 中 status=live 的品牌；勝算研究室不納入資產投資行銷漏斗；籌備中與私人品牌不出現。
import reg from '../data/brand-registry.json';
const live = Object.fromEntries((reg as any).brands.filter((b: any) => b.status === 'live' && b.brand_id !== 'odds').map((b: any) => [b.brand_id, b]));
type Route = { brand: string; href: string; label: string; why: string };
const R = (brand: string, path: string, label: string, why: string): Route | null => (live[brand] ? { brand: live[brand].brand_name, href: path.startsWith('http') ? path : path, label, why } : null);
const BY_CAT: Record<string, (Route | null)[]> = {
  residential: [R('hsinchu', '/rent/', '新竹租金行情：各區實際租金與趨勢', '住宅出租先看真實租金'), R('risk-map', '/risk-map/', '台灣凶宅資料研究所：用路名查事件紀錄', '承租、購屋前查詢特殊事件')],
  commercial: [R('hsinchu', '/rent/', '新竹租金行情', '店面與商辦租金參考')],
  'land-space': [R('hsinchu', '/', '新竹房產情報站：實價登錄與重大建設', '土地與車位行情')],
  'space-ops': [R('hsinchu', '/', '新竹房產情報站', '不動產市場與租金資料')],
  lending: [R('finance', 'https://finance.simonhc.com/', 'Simon 融資知識研究所：融資、利率與質押知識', '借款不是收入：先懂融資成本')],
  deposits: [R('finance', 'https://finance.simonhc.com/', 'Simon 融資知識研究所：利率與央行政策', '存款利率跟著央行走')],
  'fixed-income': [R('finance', 'https://finance.simonhc.com/', 'Simon 融資知識研究所：利率與債券基礎', '債券價格與利率反向')],
  equities: [R('finance', 'https://finance.simonhc.com/', 'Simon 融資知識研究所：金融市場每日重點', '配息之外先看市場風險')],
  special: [R('finance', 'https://finance.simonhc.com/', 'Simon 融資知識研究所：金融商品與風險教育', '結構型與年金類商品先懂規則')],
};
const BY_ID: Record<string, (Route | null)[]> = {
};
export const routesFor = (e: { id: string; cat20: string }) => ((BY_ID[e.id] ?? BY_CAT[e.cat20] ?? []).filter(Boolean) as Route[]).slice(0, 2);
export const ROUTE_MAP = { BY_CAT, BY_ID };
