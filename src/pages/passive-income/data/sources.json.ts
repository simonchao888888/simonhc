// 來源頁用的資料（另外載入，網頁本身才不會太大）
import { sources } from '../../../lib/pi';
export const GET = () => new Response(JSON.stringify([...sources].sort((a, b) => a.grade.localeCompare(b.grade)).map((s) => ({ g: s.grade, t: s.title, u: s.url, n: s.note }))), { headers: { 'content-type': 'application/json' } });
