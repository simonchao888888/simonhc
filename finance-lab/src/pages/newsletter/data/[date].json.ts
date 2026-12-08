// Worker 07:30 寄送時讀取的電子報資料（含寄送前檢查結果）
import type { APIRoute } from 'astro';
import { issues } from '../../../lib/data';
export function getStaticPaths() { return issues.map((i) => ({ params: { date: i.date }, props: { i } })); }
export const GET: APIRoute = ({ props }) => new Response(JSON.stringify((props as any).i), { headers: { 'content-type': 'application/json; charset=utf-8' } });
