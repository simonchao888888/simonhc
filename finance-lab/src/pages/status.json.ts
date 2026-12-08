// Worker 監控用：資料管線最後更新時間（超過 3 小時未更新會通知管理者）
import type { APIRoute } from 'astro';
import { indicatorsUpdated, eventsUpdated, jobs } from '../lib/data';
export const GET: APIRoute = () => new Response(JSON.stringify({ pipeline_updated_at: [eventsUpdated, indicatorsUpdated, jobs.at(-1)?.at].filter(Boolean).sort().at(-1) ?? null, built_at: new Date().toISOString() }), { headers: { 'content-type': 'application/json' } });
