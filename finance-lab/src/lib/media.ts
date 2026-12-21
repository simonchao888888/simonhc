// Media Asset Library 的網站端工具：讀 src/data/media.json（資料管線產生），提供圖片挑選、srcset 與授權資訊。
// 新聞配圖以資料管線的配對引擎結果（media_assignments.json）為準；這裡負責同頁去重與備援。
import THEMES from '../../pipeline/media/themes.json';

const files = import.meta.glob('../data/media*.json', { eager: true, import: 'default' }) as Record<string, any>;
const LIB = files['../data/media.json'] ?? { assets: [] };
const ASSIGN = files['../data/media_assignments.json'] ?? { events: {}, articles: {} };
const OVERRIDES = files['../data/media_overrides.json'] ?? { targets: {}, categories: {} };

export type Asset = {
  asset_id: string; category: string; subcategory: string; tags: string[]; institution: string | null; country: string | null;
  roles: string[]; title: string; source_url: string; provider: string; provider_name: string; license_type: string; license_name: string;
  license_url: string; author: string; attribution: string; usage_rights: string; ai_generated: boolean; tier: number; alt_text: string;
  focal: [number, number]; width: number; height: number; widths: number[]; jpeg_width: number; storage_path: string; file_size: number;
};

export const THEME_ORDER: string[] = THEMES.order;
export const THEME: Record<string, any> = THEMES.themes;
export const assets: Asset[] = (LIB.assets as Asset[]).map((a) => ({ ...a, category: OVERRIDES.categories?.[a.asset_id] ?? a.category }));
export const byId: Record<string, Asset> = Object.fromEntries(assets.map((a) => [a.asset_id, a]));
export const photos = assets.filter((a) => a.provider !== 'brand');

/** 穩定雜湊：同一個 key 永遠得到同一個排序，重建網站不會亂換圖 */
function h(s: string) { let x = 2166136261; for (const c of s) { x ^= c.codePointAt(0)!; x = Math.imul(x, 16777619); } return x >>> 0; }

export const srcset = (a: Asset, fmt: 'avif' | 'webp') => a.widths.map((w) => `${a.storage_path}-${w}.${fmt} ${w}w`).join(', ');
export const jpegUrl = (a: Asset) => `${a.storage_path}-${a.jpeg_width}.jpg`;
export const midUrl = (a: Asset, fmt = 'webp') => `${a.storage_path}-${a.widths.find((w) => w >= 960) ?? a.widths[a.widths.length - 1]}.${fmt}`;
export const defaultCover = (theme: string) => byId[`brand-${theme}`] ?? assets.find((a) => a.provider === 'brand');

/** 一個主題的候選圖片：授權照片優先（依 tier），品牌預設封面墊底 */
export function themePool(theme: string, opts: { institution?: string | null; role?: string; strict?: boolean } = {}) {
  // strict（新聞用）：不用別的機構的照片，避免 Fed 新聞配到台灣央行大樓
  const pool = assets.filter((a) => a.category === theme && !a.roles.includes('hero-only') && (!opts.strict || !a.institution || a.institution === opts.institution));
  const inst = opts.institution ? pool.filter((a) => a.institution === opts.institution) : [];
  const rest = pool.filter((a) => !inst.includes(a)).sort((x, y) => x.tier - y.tier);
  return [...inst, ...rest];
}

/** 依 key 穩定挑一張，避開 used（同頁去重）；挑到後自動加入 used。
 *  長清單把同主題的圖都用完時，改挑「最久以前用過」的那張，讓重複的圖彼此離得最遠。 */
export function pick(theme: string, key: string, used?: Set<string>, opts: { institution?: string | null; preferred?: string[]; strict?: boolean } = {}) {
  const pool = themePool(theme, opts);
  const allowed = new Set(pool.map((a) => a.asset_id));
  const pref = (opts.preferred || []).map((id) => byId[id]).filter((a) => a && (!opts.strict || allowed.has(a.asset_id)));
  const photosFirst = pool.filter((a) => a.provider !== 'brand').sort((x, y) => (h(key + x.asset_id) % 997) - (h(key + y.asset_id) % 997));
  const order = [...pref, ...(opts.institution ? pool.filter((a) => a.institution === opts.institution && a.provider !== 'brand') : []), ...photosFirst, ...pool.filter((a) => a.provider === 'brand')];
  let a = order.find((x) => !used || !used.has(x.asset_id));
  if (!a && used && order.length) {
    const age = new Map([...used].map((id, i) => [id, i] as [string, number]));
    a = order.filter((x) => x.provider !== 'brand').reduce((best, x) => ((age.get(x.asset_id) ?? -1) < (age.get(best.asset_id) ?? -1) ? x : best), order[0]);
  }
  a = a ?? defaultCover(theme);
  if (a && used) { used.delete(a.asset_id); used.add(a.asset_id); }
  return a;
}

/** 文章的視覺主題：frontmatter theme ＞ 依分類與標籤推定 */
const CAT_THEME: Record<string, string> = { mortgage: 'realestate', credit: 'banking', asset: 'stocks', business: 'business', basics: 'banking', tech: 'tech', risk: 'banking' };
export function articleTheme(a: any): string {
  if (a.data.theme) return a.data.theme;
  const text = [a.data.title, ...(a.data.tags || [])].join(' ');
  let best = CAT_THEME[a.data.category] ?? 'banking', score = 0;
  for (const t of THEME_ORDER) {
    const s = (THEME[t].keywords as string[]).filter((k) => text.includes(k)).length;
    if (s > score) { score = s; best = t; }
  }
  return best;
}
export function articleCover(a: any, used?: Set<string>) {
  const o = OVERRIDES.targets?.[`article:${a.id}`];
  const id = o || a.data.cover || ASSIGN.articles?.[a.id]?.candidates?.[0];
  if (id && byId[id] && (!used || !used.has(id))) { used?.add(id); return byId[id]; }
  return pick(articleTheme(a), `article:${a.id}`, used);
}

/** 新聞配圖：人工指定 ＞ 配對引擎排序的候選（跳過同頁已用）＞ 機構／主題備援 */
export function eventImage(e: any, used?: Set<string>) {
  const o = OVERRIDES.targets?.[`event:${e.id}`];
  if (o && byId[o]) { used?.add(o); return byId[o]; }
  const asg = ASSIGN.events?.[e.id];
  const theme = asg?.theme ?? (e.topic === 'fsc' ? 'banking' : 'policy');
  if (asg) {
    // V5.3：只用配對引擎 80 分以上的候選（國家／機構不符已排除）；都用過或沒有時改用品牌分類插圖，不再從主題圖庫隨機補位
    const c = (asg.candidates as string[]).map((id) => byId[id]).filter((x) => x && x.category !== 'archive');  // V9.2：已人工移出圖庫的圖片不再配圖
    let a = c.find((x) => !used || !used.has(x.asset_id));
    if (!a && c.length && used) {
      // 候選都用過：改用其中「最久以前用過」的那張，讓重複的圖彼此離得最遠（仍只限 80 分以上的候選）
      const age = new Map([...used].map((id, i) => [id, i] as [string, number]));
      a = c.reduce((best, x) => ((age.get(x.asset_id) ?? -1) < (age.get(best.asset_id) ?? -1) ? x : best), c[0]);
    }
    a = a ?? defaultCover(theme);
    // 與上一張相同（候選只有一張）時改用品牌分類插圖，避免相鄰重複
    const last = used ? [...used].pop() : undefined;
    if (a && last === a.asset_id && a.provider !== 'brand') a = defaultCover(theme) ?? a;
    if (a && used) { used.delete(a.asset_id); used.add(a.asset_id); }
    return a;
  }
  return defaultCover(theme);
}

export function themeCover(theme: string, used?: Set<string>) {
  const o = OVERRIDES.targets?.[`topic:${theme}`];
  if (o && byId[o]) { used?.add(o); return byId[o]; }
  const banner = assets.find((a) => a.category === theme && a.roles.includes('banner') && (!used || !used.has(a.asset_id)));
  if (banner) { used?.add(banner.asset_id); return banner; }
  return pick(theme, `topic:${theme}`, used);
}

export const heroAssets = () => assets.filter((a) => a.roles.includes('hero'));
export const credit = (a: Asset) => a.provider === 'brand' ? '' : `${a.author ? a.author + '／' : ''}${a.provider_name}／${a.license_name}`;

/** 新聞的視覺主題（配對引擎結果；沒有時依發布機構推定） */
export function eventTheme(e: any): string {
  const t = ASSIGN.events?.[e.id]?.theme;
  if (t) return t;
  const inst = (THEMES as any).institutions?.[e.institution];
  return inst?.theme ?? (e.topic === 'fsc' ? 'banking' : 'policy');
}
export const assignmentsUpdated: string | null = ASSIGN.updated_at ?? null;
