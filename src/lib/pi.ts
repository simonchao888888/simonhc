// 被動收入研究所：資料讀取（頁面、圖表、試算器共用同一份 JSON）
import entriesRaw from '../data/passive_income/entries.json';
import sourcesRaw from '../data/passive_income/sources.json';
import researchRaw from '../data/passive_income/research_list.json';
import candRaw from '../data/passive_income/candidates.json';
import taxRaw from '../data/passive_income/taxonomy.json';
import actRaw from '../data/passive_income/activation.json';
import fcRaw from '../data/passive_income/factcheck.json';
import cfg from '../data/passive_income/config.json';
import manRaw from '../data/passive_income/image_manifest.json';
import { metrics, MODEL_VERSION, NATURE_LABEL } from './pi-calc.mjs';

export const config = cfg as { publish: boolean; lineUrl: string | null; brand: string; brandEn: string; newsletterApi?: string | null };
export const entries = entriesRaw as any[];
export const sources = sourcesRaw as { id: string; title: string; url: string; grade: string; note: string; accessed: string }[];
export const research = researchRaw as { name: string; cat: string; status: string; id: string | null }[];
export const candidates = candRaw as { id: string; name: string; en: string; cat20: string; group: string; nature: string; tw: string; lic: string; entry: string | null; status: string }[];
export const taxonomy = taxRaw as any;
export const activation = actRaw as any[];
export const factcheck = fcRaw as any;
export const cats = taxonomy.cats as { id: string; group: string; name: string; en: string; desc: string; color: string; n: number }[];
export const catById = Object.fromEntries(cats.map((c) => [c.id, c]));
export const entryById = Object.fromEntries(entries.map((e) => [e.id, e]));
export const srcById = Object.fromEntries(sources.map((s) => [s.id, s]));
export const metricsById: Record<string, any> = Object.fromEntries(entries.map((e) => [e.id, metrics(e)]));
export const CATS: Record<string, string> = { finance: '金融資產', realestate: '不動產', business: '實體事業', digital: '數位與知識' };
export const BASE = '/passive-income/';
export const ART = (cat: string) => `/pi-art/${cat}.svg`;
export const modelVersion = MODEL_VERSION;
export const natureLabel = NATURE_LABEL as Record<string, string>;
export const levels = { principalRisk: ['', '極低', '低', '中', '高', '極高'], liquidity: ['', '極差', '差', '中', '佳', '極佳'], passivity: ['', '高度主動', '主動', '半被動', '被動', '高度被動'] };
export const stars = (n: number) => '●'.repeat(n) + '○'.repeat(5 - n);
export const gradeLabel: Record<string, string> = { A: '品質佳', B: '品質中上', C: '品質普通', D: '品質偏低' };
export const candByCat = (id: string) => candidates.filter((c) => c.cat20 === id);
export const entriesByCat = (id: string) => entries.filter((e) => e.cat20 === id);
export const verifiedCount = () => entries.filter((e) => ['已查證', '已公開'].includes(e.status)).length;
/** 依收入本質分開的正式排名 */
export const rankings = () => Object.fromEntries((taxonomy.ranked as string[]).map((n) => [n, entries.filter((e) => metricsById[e.id].ranked && e.nature === n).sort((a, b) => metricsById[b.id].cqi - metricsById[a.id].cqi)]));
/** 給前端用的精簡資料（搜尋、比較、試算器） */
export const slim = () => entries.map((e) => {
  const m = metricsById[e.id];
  return { id: e.id, name: e.name, en: e.en, updated: e.updated ?? null, cat: e.cat, cat20: e.cat20, catLabel: catById[e.cat20]?.name, nature: e.nature, status: e.status, summary: e.summary, minCapital: e.minCapital?.v ?? null, monthlyHours: e.monthlyHours, setupHours: e.setupHours,
    principalRisk: e.principalRisk, liquidity: e.liquidity, passivity: e.passivity, rciCapital: e.rciCapital, rciSystem: e.rciSystem, recessionRisk: e.recessionRisk, skill: e.skill,
    stress: e.stress, scenario: e.scenario, credibility: e.credibility, tw: e.tw20, lic: e.lic20,
    m: { cqi: m.cqi ?? null, grade: m.grade ?? null, ranked: m.ranked, yieldPre: m.yieldPre ?? null, yieldEcon: m.yieldEcon ?? null, netPre: m.netPre ?? null, netAfter: m.netAfter ?? null, payback: m.payback ?? null, csi: m.csi ?? null, cse: m.cse ?? null, troiMature: m.troiMature ?? null, rci: m.rci.score, cqiReason: m.cqiReason ?? null } };
});

// ───────── V5：六大資產領域與圖片素材 ─────────
export const domains = [
  { id: 'finance', name: '金融資產', en: 'Financial assets', cats: ['deposits', 'equities', 'fixed-income', 'lending'], desc: '存款、股票、債券與借券：用資本換取利息、股利與使用費。' },
  { id: 'property', name: '不動產與空間', en: 'Real estate & space', cats: ['residential', 'commercial', 'land-space', 'space-ops'], desc: '住宅、店面、車位、屋頂與 REITs：租金來自空間使用權。' },
  { id: 'movable', name: '動產與設備租賃', en: 'Vehicles & equipment', cats: ['vehicles', 'industrial', 'pro-gear', 'consumer-rental'], desc: '汽車、遊艇、工程機具、相機：利用率與折舊決定成敗。' },
  { id: 'automation', name: '自動化實體事業', en: 'Automated businesses', cats: ['self-service'], desc: '自助洗衣、販賣機、夾娃娃機：場租與設備汰換是主要成本。' },
  { id: 'energy', name: '能源與生產資產', en: 'Energy & production', cats: ['energy', 'agri'], desc: '屋頂光電、充電站、溫室與農機：看設備壽命與長期費率。' },
  { id: 'digital', name: '數位與智慧財產', en: 'Digital & IP', cats: ['knowledge', 'software', 'ip', 'traffic'], desc: '課程、軟體、版稅與流量：邊際成本低，但獲客與維護不會消失。' },
] as { id: string; name: string; en: string; cats: string[]; desc: string }[];
export const specialEntry = { id: 'special', name: '退休制度、融資與本金提領', en: 'Retirement, financing & withdrawal', cats: ['special'], desc: '勞保年金、以房養老、股票質押、4% 提領：能產生現金，但多數不是收入。' };
export const domainOf = (cat: string) => domains.find((d) => d.cats.includes(cat)) ?? specialEntry;
export const manifest = manRaw as Record<string, { key: string; widths: number[]; w: number; h: number; color: string; alt: string; pos: string; author: string; license: string; license_url: string; page: string; source: string; title: string }>;
/** 取得圖片：回傳 src、srcset 與授權資訊；尚無照片時回傳自製插圖（標示示意） */
export function img(key: string, fallbackCat?: string) {
  const m = manifest[key];
  if (m) {
    const srcset = m.widths.map((w) => `/pi-img/${key}-${w}.webp ${w}w`).join(', ');
    const mid = m.widths.find((w) => w >= 1280) ?? m.widths[m.widths.length - 1];
    return { photo: true, src: `/pi-img/${key}-${mid}.webp`, small: `/pi-img/${key}-${m.widths[0]}.webp`, srcset, w: m.w, h: m.h, alt: m.alt, color: m.color, pos: m.pos, credit: `${m.author}／${m.license}`, page: m.page, license_url: m.license_url };
  }
  const c = fallbackCat ?? 'equities';
  return { photo: false, src: ART(c), small: ART(c), srcset: undefined, w: 720, h: 380, alt: `${catById[c]?.name ?? ''}示意插圖`, color: '#E8EEF2', pos: '50% 50%', credit: '自製示意插圖', page: undefined, license_url: undefined };
}
export const entryImg = (e: any) => img('r-' + e.id, e.cat20);
export const catImg = (c: string) => img('c-' + c, c);
export const domainImg = (d: string) => img('d-' + d, domains.find((x) => x.id === d)?.cats[0] ?? 'special');
