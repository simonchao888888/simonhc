// Policy Registry 解析：依台北日期選出現行版本與即將生效版本（全站政策數字只從這裡取）
import REG from '../data/policy_registry.json';
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
export const policies: any[] = (REG as any).policies;
export function policy(id: string) {
  const p = policies.find((x) => x.id === id);
  if (!p) return null;
  const vs = [...p.versions].sort((a: any, b: any) => (a.effective < b.effective ? -1 : 1));
  const current = [...vs].reverse().find((v: any) => v.effective <= today) ?? null;
  const upcoming = vs.filter((v: any) => v.effective > today);
  const previous = current ? vs[vs.indexOf(current) - 1] ?? null : null;
  return { ...p, current, upcoming, previous, history: vs };
}
// 信用管制：回傳現行版本（含即將生效提示），欄位與舊 credit_controls.json 相容
export function creditControl() {
  const p = policy('cbc_credit_control')!;
  const c = p.current;
  return { title: p.title, effective: c.effective, decided: c.announced, verified_at: c.verified_at, verified_by: c.verified_by,
    source_title: c.source_title, source_url: c.source_url, rules_page: p.rules_page, rows: c.rows, concentration: c.concentration,
    high_price: c.high_price, high_price_before: c.high_price_before, note: p.note, upcoming: p.upcoming, version: c.version };
}
export const ltv = (key: string) => creditControl().rows.find((r: any) => r.key === key)?.ltv ?? null;
export const TODAY = today;
