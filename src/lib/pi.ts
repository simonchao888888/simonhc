// 被動收入研究所：資料讀取（頁面、圖表、試算器共用同一份 JSON）
import entriesRaw from '../data/passive_income/entries.json';
import sourcesRaw from '../data/passive_income/sources.json';
import researchRaw from '../data/passive_income/research_list.json';
import cfg from '../data/passive_income/config.json';
import { metrics, MODEL_VERSION } from './pi-calc.mjs';

export const config = cfg as { publish: boolean; lineUrl: string | null; brand: string; brandEn: string };
export const entries = entriesRaw as any[];
export const sources = sourcesRaw as { id: string; title: string; url: string; grade: string; note: string; accessed: string }[];
export const research = researchRaw as { name: string; cat: string; status: string; id: string | null }[];
export const srcById = Object.fromEntries(sources.map((s) => [s.id, s]));
export const metricsById: Record<string, any> = Object.fromEntries(entries.map((e) => [e.id, metrics(e)]));
export const CATS: Record<string, string> = { finance: '金融資產', realestate: '不動產', business: '實體事業', digital: '數位與知識' };
export const BASE = '/passive-income/';
export const modelVersion = MODEL_VERSION;
export const levels = { principalRisk: ['', '極低', '低', '中', '高', '極高'], liquidity: ['', '極差', '差', '中', '佳', '極佳'], passivity: ['', '高度主動', '主動', '半被動', '被動', '高度被動'] };
export const stars = (n: number) => '●'.repeat(n) + '○'.repeat(5 - n);
export const gradeLabel: Record<string, string> = { A: '資料充足・品質佳', B: '品質中上', C: '品質普通', D: '品質偏低' };
/** 給前端用的精簡資料（問卷、比較、試算器） */
export const slim = () => entries.map((e) => {
  const m = metricsById[e.id];
  return { id: e.id, name: e.name, updated: e.updated ?? null, cat: e.cat, catLabel: e.catLabel, summary: e.summary, minCapital: e.minCapital?.v ?? null, monthlyHours: e.monthlyHours, setupHours: e.setupHours,
    principalRisk: e.principalRisk, liquidity: e.liquidity, passivity: e.passivity, rciCapital: e.rciCapital, rciSystem: e.rciSystem, recessionRisk: e.recessionRisk, skill: e.skill,
    stress: e.stress, scenario: e.scenario, credibility: e.credibility,
    m: { spi: m.spi ?? null, grade: m.grade ?? null, yieldPre: m.yieldPre ?? null, yieldEcon: m.yieldEcon ?? null, netPre: m.netPre ?? null, netAfter: m.netAfter ?? null, payback: m.payback ?? null, csi: m.csi ?? null, cse: m.cse ?? null, troiMature: m.troiMature ?? null, rci: m.rci.score, spiReason: m.spiReason ?? null } };
});
