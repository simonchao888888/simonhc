// 後台「網站設定」用：網站目前的服務條件寫法，當作空白欄位的灰字提示
import S from '../../../data/renovation/site.json';
export const GET = () => new Response(JSON.stringify({ service: S.service }), { headers: { 'content-type': 'application/json' } });
