// 美國公債殖利率與全球央行資料（資料管線輸出；檔案不存在時回傳空值，頁面顯示「尚未取得」）
const files = import.meta.glob('../data/*.json', { eager: true, import: 'default' }) as Record<string, any>;
export const treasury: any = files['../data/treasury.json'] ?? null;
export const centralBanks: any[] = (files['../data/central_banks.json'] ?? { banks: [] }).banks;
export const cbUpdated: string | null = (files['../data/central_banks.json'] ?? {}).updated_at ?? null;
export const TENOR_ZH: Record<string, string> = { '1M': '1 個月', '3M': '3 個月', '6M': '6 個月', '1Y': '1 年', '2Y': '2 年', '3Y': '3 年', '5Y': '5 年', '7Y': '7 年', '10Y': '10 年', '20Y': '20 年', '30Y': '30 年' };
export const KEY_TENORS = ['1Y', '2Y', '5Y', '10Y', '20Y', '30Y'];
export const SPREAD_DEF = [['10Y', '2Y'], ['10Y', '3M'], ['30Y', '2Y'], ['30Y', '10Y'], ['20Y', '10Y']];
export const STATUS_ZH: Record<string, [string, string]> = {
  ok: ['green', '最新已查證'], awaiting: ['blue', '等待官方發布'], delayed: ['yellow', '資料延遲'], source_error: ['red', '來源連線異常'],
};
const col = (t: string) => (treasury?.tenors ?? []).indexOf(t) + 1;
export const rows: any[] = treasury?.rows ?? [];
export function series(t: string): [string, number][] {
  const c = col(t);
  return c ? rows.filter((r) => r[c] != null).map((r) => [r[0], r[c]]) : [];
}
function at(s: [string, number][], date: string) { // 該日期或之前最近一個交易日
  for (let i = s.length - 1; i >= 0; i--) if (s[i][0] <= date) return s[i];
  return null;
}
const shift = (d: string, days: number) => new Date(Date.parse(d) - days * 864e5).toISOString().slice(0, 10);
export function stats(t: string) {
  const s = series(t);
  if (!s.length) return null;
  const [d, v] = s[s.length - 1];
  const prev = s.length > 1 ? s[s.length - 2] : null;
  const w = at(s, shift(d, 7)), m = at(s, shift(d, 30)), y0 = at(s, `${Number(d.slice(0, 4)) - 1}-12-31`);
  const yr = s.filter(([x]) => x > shift(d, 365));
  const hi = yr.reduce((a, b) => (b[1] > a[1] ? b : a), yr[0]), lo = yr.reduce((a, b) => (b[1] < a[1] ? b : a), yr[0]);
  const bp = (p: any) => (p ? Math.round((v - p[1]) * 100) : null);
  return { date: d, value: v, d1: bp(prev), d1date: prev?.[0], w1: bp(w), m1: bp(m), ytd: bp(y0), hi, lo };
}
export function spreadNow(a: string, b: string) {
  const ca = col(a), cb = col(b);
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i][ca] != null && rows[i][cb] != null) return { date: rows[i][0], v: +(rows[i][ca] - rows[i][cb]).toFixed(2) };
  return null;
}
export const fmtBp = (n: number | null) => (n == null ? '—' : `${n > 0 ? '+' : ''}${n} bp`);
