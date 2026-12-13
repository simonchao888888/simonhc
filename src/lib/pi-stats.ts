// 全站公開統計的唯一來源：首頁、進度頁、llms.txt 都從這裡讀，不手填完成率。
import { entries, candidates, sources } from './pi';
import { CALCS } from './pi-calc.mjs';
import g from '../data/passive_income/global_cases.json';
const linked = new Set(candidates.map((c) => c.entry).filter(Boolean));
const sl = Object.values((g as any).search_log || {}) as any[];
export const STATS = {
  articles: entries.length,                                         // 研究頁篇數
  researchedModes: candidates.filter((c) => c.entry).length,        // 已有研究頁的收入模式
  candidates: candidates.length,                                    // 收錄的候選收入模式
  methodology: entries.filter((e) => !linked.has(e.id)).length,     // 不屬於任何收入模式的方法論文章（如 4% 提領法則）
  tools: Object.keys(CALCS).length + 1,                             // 試算工具（含 FIRE 計算機）
  sources: sources.length,
  globalCases: (g as any).items.length,
  intlCases: (g as any).items.filter((x: any) => x.country !== 'TW').length,
  modesSearched: sl.filter((x) => !x.pending && x.markets.length > 0).length,
  modesPendingSearch: sl.filter((x) => x.pending).length,
  modes2Markets: sl.filter((x) => x.markets.length >= 2).length,
  reviewed: 0,                                                      // 經 Simon 人工審核：目前 0
};
