// 《Simon 被動收入資產研究手冊》內容：全部由研究資料庫計算產生（網頁摘要、完整版與 PDF 共用）。
// 規則：數字只取自研究頁（附來源）；查不到寫「待查證」；國際數字不換算成台灣報酬。
import { entries, candidates, sources, metricsById, domains, candsOfDomain, catById, srcById, activation, natureLabel } from './pi';
import { STATS } from './pi-stats';
import g from '../data/passive_income/global_cases.json';

export const VERSION = new Date().toISOString().slice(0, 10);
const linked = (c: any) => c.entry && entries.find((e) => e.id === c.entry);
// 非資本驅動（數位產品、知識變現等）的收益率對資本沒有比較意義，不列入收益率範圍與比較表
const capYield = (e: any) => { const m = metricsById[e.id]; return m && typeof m.yieldEcon === 'number' && !String(m.cqiReason || '').includes('非資本') ? m.yieldEcon : null; };
export const domainRows = domains.map((d) => {
  const cs = candsOfDomain(d.id), es = cs.map(linked).filter(Boolean) as any[];
  const caps = es.map((e) => e.minCapital?.v).filter((v: any) => v != null) as number[];
  const yl = es.map(capYield).filter((v: any) => typeof v === 'number') as number[];
  return { id: d.id, name: d.name, desc: (d as any).desc, modes: cs.length, researched: es.length,
    capMin: caps.length ? Math.min(...caps) : null, capKnown: caps.length,
    yieldRange: yl.length >= 2 ? [Math.min(...yl), Math.max(...yl)] : null, yieldN: yl.length,
    avgRisk: es.length ? es.reduce((a, e) => a + (e.principalRisk || 0), 0) / es.length : null,
    avgHours: es.length ? es.reduce((a, e) => a + (e.monthlyHours ?? 0), 0) / es.length : null,
    reps: es.slice(0, 5).map((e) => e.name) };
});
// 收入模式比較：每個領域取有完整試算、資料可信度最高的 4 個
const credRank: Record<string, number> = { A: 3, B: 2, C: 1 };
export const compareRows = domains.flatMap((d) => (candsOfDomain(d.id).map(linked).filter(Boolean) as any[])
  .filter((e) => capYield(e) != null)
  .sort((a, b) => (credRank[b.credibility] || 0) - (credRank[a.credibility] || 0) || (metricsById[b.id].dci?.score || 0) - (metricsById[a.id].dci?.score || 0))
  .slice(0, 4).map((e) => ({ domain: d.name, id: e.id, name: e.name, nature: natureLabel[e.nature] || e.nature, yieldEcon: capYield(e), minCapital: e.minCapital?.v ?? null,
    hours: e.monthlyHours ?? null, risk: e.principalRisk, liquidity: e.liquidity, rci: metricsById[e.id].rci?.score ?? null, cred: e.credibility, src: (e.sources || [])[0] })));
export const capBands = [[1e5, '10 萬以內'], [5e5, '10–50 萬'], [1e6, '50–100 萬'], [5e6, '100–500 萬'], [Infinity, '500 萬以上']].map(([v, t], i, a) => {
  const lo = i ? (a[i - 1][0] as number) : 0;
  return { label: t as string, n: entries.filter((e) => e.minCapital?.v != null && e.minCapital.v > lo && e.minCapital.v <= (v as number)).length };
});
export const capUnknown = entries.filter((e) => e.minCapital?.v == null).length;
export const NATURES = [
  ['投資收益', '利息、股息、票息：本金承擔市場或信用風險，收益來自資金的時間價值或企業盈餘。'],
  ['租賃收入', '出租房屋、車位、設備的使用權；要扣空租、維修、管理與折舊。'],
  ['營運利潤', '自助洗衣、販賣機、數位產品：收入包含經營與勞務，不能全算被動。'],
  ['授權收入', '專利、商標、著作、版稅：先投入創作或研發，之後按銷售分潤。'],
  ['融資（不是收入）', '增貸、股票質押、保單借款：拿到的錢是負債，要付利息與面對追繳。'],
  ['本金提領（不是收入）', '提領存款或賣出資產：是拿回自己的錢，會讓本金變少。'],
  ['制度給付', '勞保、勞退、國民年金：依制度與繳費年資給付，不是投資收益。'],
] as const;
export const globalSummary = (() => {
  const items = (g as any).items as any[];
  const by: Record<string, number> = {};
  for (const c of items) by[c.country] = (by[c.country] || 0) + 1;
  const countries = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const picks = items.filter((c) => c.country !== 'TW' && c.evidence_type === 'C').slice(0, 6).map((c) => ({ name: c.case_name, country: (g as any).countries?.[c.country]?.name ?? c.country, src: srcById[c.source], limit: c.case_limitations }));
  return { total: items.length, intl: items.filter((c) => c.country !== 'TW').length, countries, picks };
})();
// 財務自由試算：每月目標 ÷ 假設淨收益率（教育試算，收益率是假設值）
export const fireRows = [20000, 50000, 100000].map((m) => ({ month: m, at3: (m * 12) / 0.03, at4: (m * 12) / 0.04, at5: (m * 12) / 0.05 }));
export const activationRows = (activation as any[]).slice(0, 8).map((a) => ({ name: a.name, what: a.what, nature: a.nature }));
export const sourceSummary = { total: sources.length, A: sources.filter((s) => s.grade === 'A').length, B: sources.filter((s) => s.grade === 'B').length, C: sources.filter((s) => s.grade === 'C').length };
export const usedSources = [...new Set(compareRows.map((r) => r.src).filter(Boolean))].map((k) => srcById[k as string]).filter(Boolean);
export { STATS };
export const fmtM = (v: number | null) => (v == null ? '待查證' : v === 0 ? '不需出資' : v >= 1e8 ? `${(v / 1e8).toFixed(1)} 億` : v >= 1e4 ? `${Math.round(v / 1e4).toLocaleString('zh-TW')} 萬` : `${Math.round(v).toLocaleString('zh-TW')} 元`);
export const fmtP = (v: number | null) => (v == null ? '待查證' : `${(v * 100).toFixed(1)}%`);
