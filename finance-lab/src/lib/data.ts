// 讀取資料管線輸出的 JSON（檔案不存在時回傳空值，頁面會顯示「尚未取得」而不是假資料）
import REG from '../../pipeline/sources.json';
const files = import.meta.glob('../data/*.json', { eager: true, import: 'default' }) as Record<string, any>;
const get = (n: string, d: any) => files[`../data/${n}.json`] ?? d;
export const issues = Object.values(import.meta.glob('../data/newsletters/*.json', { eager: true, import: 'default' }) as Record<string, any>)
  .sort((a, b) => (a.date < b.date ? 1 : -1));
export const reports = Object.values(import.meta.glob('../data/reports/*.json', { eager: true, import: 'default' }) as Record<string, any>)
  .sort((a, b) => (a.date < b.date ? 1 : -1));

export const site = get('site', {});
export const indicators: any[] = get('indicators', { items: [] }).items;
export const indicatorsUpdated: string | null = get('indicators', {}).updated_at ?? null;
export const events: any[] = get('events', { items: [] }).items;
export const eventsUpdated: string | null = get('events', {}).updated_at ?? null;
export const queue: any[] = get('review_queue', { items: [] }).items;
export const calendar: any[] = get('calendar', { items: [] }).items;
export const notes: any[] = get('notes', { items: [] }).items;
export const glossary: any[] = get('glossary', { items: [] }).items;
export const health: Record<string, any> = get('sources_health', {});
export const autolog: any[] = get('automation_log', []);
export const aiUsage: any[] = get('ai_usage', []);
export const jobs: any[] = get('automation_jobs', []);
export const registry = REG as any;

export const ind = (id: string) => indicators.find((i) => i.id === id);
export const sourceOf = (id: string) => registry.sources.find((s: any) => s.source_id === id);

export function fmtValue(i: any): string {
  if (!i || i.value == null) return '—';
  const v = i.value;
  if (Array.isArray(v)) return `${v[0].toFixed(2)}% – ${v[1].toFixed(2)}%`;
  if (i.unit === '%') return `${v.toFixed(2)}%`;
  if (i.unit === '千人') return `${v > 0 ? '+' : ''}${v.toLocaleString('zh-TW', { maximumFractionDigits: 1 })} 千人`;
  if (i.unit === '億元') return `${v.toLocaleString('zh-TW', { maximumFractionDigits: 0 })} 億元`;
  if (i.unit === '新台幣／美元') return v.toFixed(3);
  if (i.unit === '百分點') return `${v > 0 ? '+' : ''}${v.toFixed(2)} 百分點`;
  return `${v}`;
}
export const fmtDT = (s?: string | null) => (s ? s.replace('T', ' ').slice(0, 16) : '—');
export const topicOf = (e: any) => (e.topic === 'fed' || e.topic === 'global' ? (e.country === 'US' ? 'fed' : 'global') : e.topic);
export const TOPIC_NAME: Record<string, string> = { fed: '美國聯準會', global: '國際央行', cbc: '台灣央行', fsc: '台灣金融監理' };
export const TIER: Record<string, [string, string]> = { green: ['green', '已通過規則驗證'], yellow: ['yellow', '待人工審核'], red: ['red', '驗證未通過'] };
export function eventsBy(topic: string, n = 50) { return events.filter((e) => topicOf(e) === topic).slice(0, n); }

// 事件型利率（政策利率）的「起適用日」：歷史只保留每次調整，最後一筆就是現行數值開始適用的日期
export function effective(i: any): string {
  const h = i?.history ?? [];
  return (h.length ? h[h.length - 1].date : i?.period ?? '').slice(0, 10);
}
