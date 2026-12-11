// V8 全球實證統計：全部由資料庫動態計算，不寫死數字。
import { globalCases, globalDb, candidates, entries } from './pi';
const RETURN_TYPES = ['gross_yield', 'net_cash_yield', 'economic_net_yield', 'cash_on_cash_return', 'ROIC', 'IRR', 'dividend_yield', 'total_return', 'annualized_return'];
export function globalStats() {
  const log = globalDb.search_log as Record<string, { markets: string[] }>;
  const markets = new Set<string>([...globalCases.map((g) => g.country), ...Object.values(log).flatMap((l) => l.markets)].filter((c) => c !== 'GLOBAL'));
  const intl = globalCases.filter((g) => g.country !== 'TW');
  return {
    countries: markets.size,
    intlCases: intl.length,
    companyReports: globalCases.filter((g) => g.evidence_type === 'C').length,
    surveys: globalCases.filter((g) => g.evidence_type === 'D').length,
    withReturn: new Set(globalCases.filter((g) => g.metrics.some((m: any) => RETURN_TYPES.includes(m.metric_type))).map((g) => g.entry_id)).size,
    l2: entries.length,
    transplant: new Set(globalCases.map((g) => g.entry_id)).size,
    searched: Object.keys(log).length,
    total: candidates.length,
  };
}
