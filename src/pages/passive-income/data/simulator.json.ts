// 模擬器用的研究情境（另外載入）
import { slim } from '../../../lib/pi';
export const GET = () => new Response(JSON.stringify(slim()), { headers: { 'content-type': 'application/json' } });
