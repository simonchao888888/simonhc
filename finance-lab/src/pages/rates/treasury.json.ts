// 供殖利率互動圖表讀取的靜態 JSON（與頁面同一份資料管線輸出，建置時產生）
import { treasury } from '../../lib/rates';
export function GET() {
  const body = treasury ? { tenors: treasury.tenors, years: treasury.years, last_date: treasury.last_date, source: treasury.source, rows: treasury.rows } : { tenors: [], rows: [] };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
