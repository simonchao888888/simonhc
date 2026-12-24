// 比較頁資料（另外載入）
import { slim, entries, metricsById } from '../../../lib/pi';
import { replOf, CQI_WEIGHTS } from '../../../lib/pi-calc.mjs';
const byId: Record<string, any> = Object.fromEntries(entries.map((e) => [e.id, e]));
const data = slim().map((d: any) => { const r = replOf(byId[d.id]); const m = metricsById[d.id]; return { ...d, repl: Math.round(r.score), cqiParts: m.cqi != null ? Object.keys(CQI_WEIGHTS).map((k) => Math.round(m.cqiParts[k])) : null }; });
export const GET = () => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });
