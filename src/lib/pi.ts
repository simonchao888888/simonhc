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
import marketRaw from '../data/passive_income/market.json';
import indRaw from '../../finance-lab/src/data/indicators.json';
import { metrics, MODEL_VERSION, NATURE_LABEL, perMillion, cashMinCapital, fmtMoney } from './pi-calc.mjs';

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
/** 資料是否足以對外推薦：收益有市場數據錨定、至少一筆 A／B 級來源、不是「資料不足／待法規確認」。內容工作台、健檢共用同一個判斷 */
export const dataReady = (e: any) => !!e.scenario?.anchored && (e.facts || []).some((f: any) => ['A', 'B'].includes(srcById[f.src]?.grade)) && !['資料不足', '待法規確認'].includes(e.status);
export const metricsById: Record<string, any> = Object.fromEntries(entries.map((e) => [e.id, metrics(e, { sources: srcById })]));
export const CATS: Record<string, string> = { finance: '金融資產', realestate: '不動產', business: '實體事業', digital: '數位與知識' };
export const BASE = '/passive-income/';
export const ART = (cat: string) => `/pi-art/${cat}.svg`;
export const modelVersion = MODEL_VERSION;
export const natureLabel = NATURE_LABEL as Record<string, string>;
export const levels = { principalRisk: ['', '極低', '低', '中', '高', '極高'], liquidity: ['', '極差', '差', '中', '佳', '極佳'], passivity: ['', '高度主動', '主動', '半被動', '被動', '高度被動'] };
export const stars = (n: number) => '●'.repeat(n) + '○'.repeat(5 - n);
export const gradeLabel: Record<string, string> = { A: '優質', B: '良好', C: '普通', D: '偏弱' };
/** CQI 文字等級（不用 A/B/C/D，避免與資料來源等級混淆） */
export const cqiText = (m: any) => (m?.cqi != null ? `${Math.round(m.cqi)}・${gradeLabel[m.grade]}` : '不計分');
export const dciText = (m: any) => (m?.dci ? `${Math.round(m.dci.score)}・${m.dci.level}` : '—');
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
    m: { cqi: m.cqi ?? null, grade: m.grade ?? null, gradeLabel: m.gradeLabel ?? null, dci: Math.round(m.dci?.score ?? 0), dciLevel: m.dci?.level ?? null, pi: Math.round(m.pi.score), ranked: m.ranked, yieldPre: m.yieldPre ?? null, yieldEcon: m.yieldEcon ?? null, netPre: m.netPre ?? null, netAfter: m.netAfter ?? null, payback: m.payback ?? null, csi: m.csi ?? null, cse: m.cse ?? null, troiMature: m.troiMature ?? null, rci: m.rci.score, cqiReason: m.cqiReason ?? null } };
});

// ───────── V5：六大資產領域與圖片素材 ─────────
export type Domain = { id: string; name: string; en: string; cats: string[]; extra?: string[]; desc: string; img: string };
/** V6：前台八大資產領域（底層仍是 20 大細分類；少數候選依「名稱」改歸領域） */
export const domains: Domain[] = [
  { id: 'finance', name: '金融資產收益', en: 'Financial assets', cats: ['deposits', 'equities', 'fixed-income', 'lending'], extra: ['加密資產質押（Staking）', '加密資產借貸', 'DeFi 流動性挖礦', '驗證節點', '備兌買權（Covered call）', '現金擔保賣權', '選擇權收益型ETF'], desc: '存款、股票、債券與借券：用資本換取利息、股利與使用費。', img: 'd-finance' },
  { id: 'property', name: '不動產與空間收益', en: 'Real estate & space', cats: ['residential', 'commercial', 'land-space', 'space-ops'], desc: '住宅、店面、車位、屋頂、廣告牆與 REITs：租金來自空間使用權。', img: 'd-property' },
  { id: 'transport', name: '交通工具出租', en: 'Vehicles & vessels', cats: ['vehicles'], desc: '汽車、露營車、遊艇、貨櫃：利用率、保險與折舊決定成敗。', img: 'd-transport' },
  { id: 'equipment', name: '設備與生活資產出租', en: 'Equipment & lifestyle rental', cats: ['industrial', 'pro-gear', 'consumer-rental'], desc: '工程機具、半導體設備、GPU 算力、相機與生活用品：使用權出租，汰換是主要成本。', img: 'd-equipment' },
  { id: 'automation', name: '自動化及委外營運事業', en: 'Automated businesses', cats: ['self-service'], desc: '自助洗衣、洗車、停車場、販賣機：場租、補貨與設備汰換是主要成本。', img: 'd-automation' },
  { id: 'energy', name: '能源與生產資產', en: 'Energy & production', cats: ['energy', 'agri'], desc: '屋頂光電、儲能、充電站、溫室與農機：看設備壽命與長期費率。', img: 'd-energy' },
  { id: 'digital', name: '數位產品與智慧財產', en: 'Digital products & IP', cats: ['knowledge', 'software', 'traffic'], desc: '課程、AI SaaS、API、模板與內容流量：邊際成本低，但獲客與維護不會消失。', img: 'd-digital' },
  { id: 'equity', name: '企業股權與商業權利', en: 'Equity & commercial rights', cats: ['ip'], extra: ['企業股權（被動持股）', '私募股權', '加盟權利金', '經營權授權', '農業企業股權'], desc: '專利、商標、版稅授權與合法股權分紅、契約分潤：收入來自權利，不是勞務。', img: 'd-equity' },
];
/** 兩個獨立中心：融資（借款，不是收入）與退休提領（本金與制度給付） */
export const centers = [
  { id: 'financing', name: '資產融資中心', en: 'Financing center', href: 'activation/', desc: '股票質押、增貸、保單借款：借款不是收入，先算維持率與利差。', img: 'd-finance' },
  { id: 'retirement', name: '退休與資產提領中心', en: 'Retirement & withdrawal', href: 'retirement/', desc: '勞保、勞退、國民年金、年金保險與 4% 提領：本金返還與制度給付分開看。', img: 'd-special' },
];
export const RETIRE_NAMES = ['商業年金保險', '勞退月退休金', '勞保老年年金', '國民年金'];
export const specialEntry = { id: 'special', name: '退休與資產提領中心', en: 'Retirement & withdrawal', cats: ['special'], desc: '勞保年金、勞退、國民年金、年金保險與 4% 提領：能產生現金，但多數不是收入。', img: 'd-special' };
const extraDom: Record<string, string> = Object.fromEntries(domains.flatMap((d) => (d.extra || []).map((n) => [n, d.id])));
/** 候選模式所屬領域：名稱覆寫優先，其次依細分類；退休類回傳 retirement */
export const domainIdOfCand = (c: { name: string; cat20: string }) => extraDom[c.name] ?? (RETIRE_NAMES.includes(c.name) ? 'retirement' : domains.find((d) => d.cats.includes(c.cat20))?.id ?? 'retirement');
export const candsOfDomain = (id: string) => candidates.filter((c) => domainIdOfCand(c) === id);
export const domainOf = (cat: string) => domains.find((d) => d.cats.includes(cat)) ?? (specialEntry as any as Domain);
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
export const entryImg = (e: any): any => {
  if (manifest['r-' + e.id]) return img('r-' + e.id, e.cat20);
  const c = (candidates as any[]).find((x) => x.entry === e.id);
  return c ? candImg(c) : img('r-' + e.id, e.cat20);
};
export const catImg = (c: string) => img('c-' + c, c);
export const domainImg = (d: string) => { const x = domains.find((y) => y.id === d); return img(x?.img ?? 'd-' + d, x?.cats[0] ?? 'special'); };

// ───────── V6：市場行情（人工查證層＋自動更新層） ─────────
export const market = marketRaw as { items: any[]; auto: string[]; built: string };

/** 自動更新層：Simon 融資知識研究所資料管線（中央銀行、主計總處公開資料；排程更新、保留版本與異常標記） */
export const marketAuto = (market.auto.map((id) => (indRaw as any).items.find((x: any) => x.id === id)).filter(Boolean)) as any[];
export const marketAutoUpdated = (indRaw as any).updated_at as string;
export const DAY = 864e5;
/** 行情是否過期：資料日期（區間取結束日）距離建置日超過更新週期（原本寫死 2026-12-09，過期也不會被標出）。過期的不放首頁、比較圖與健檢 */
export const isStale = (date: string, cadence: number, asOf = new Date().toISOString().slice(0, 10)) => !!cadence && (new Date(asOf).getTime() - new Date(String(date).slice(-10)).getTime()) / DAY > cadence;
for (const x of market.items) x.stale = isStale(x.date, x.cadence);

// V6.1 全網真實案例：依研究條目取出，並與本站基準情境比較（只用來源揭露或明確換算的數字）
import casesRaw from '../data/passive_income/cases.json';
export const allCases = (casesRaw as any).items as any[];
export const CASE_TYPES = (casesRaw as any).types as string[];
export const caseFields = (casesRaw as any).fields as [string, string][];
export const caseTypeCls = (t: string) => (t === '成功' ? 'gold' : t === '失敗' ? 'warn' : t === '實測' ? 'pos' : t === '試算' ? 'na' : 'fin');
export const casesOf = (id: string) => allCases.filter((c) => c.entry === id).sort((a, b) => (+!!b.cap - +!!a.cap) || CASE_TYPES.indexOf(a.type) - CASE_TYPES.indexOf(b.type));
export function caseAnalysis(c: any, e: any, m: any) {
  const caseNet = c.cap && c.net ? c.net / c.cap : null;
  const caseGross = c.cap && c.gross ? c.gross / c.cap : null;
  const sc = e.scenario;
  const studyNet = m?.yieldPre ?? null;
  const studyGross = sc && sc.capital > 0 ? sc.gross / sc.capital : null;
  const kind = caseNet != null ? 'net' : caseGross != null ? 'gross' : null;
  const cv = kind === 'net' ? caseNet : caseGross, sv = kind === 'net' ? studyNet : studyGross;
  let verdict = '';
  const k = kind === 'net' ? '淨' : '毛', pc = (v: number) => (v * 100).toFixed(1) + '%';
  const why = String(c.why || '').replace(/[。；;]+$/, ''), os = c.overseas ? '；海外案例的租金、費率與市場條件不同，不能直接移植到台灣' : '';
  if (cv != null && sv != null) {
    const r = sv > 0 ? cv / sv : null;
    verdict = r == null ? `本站台灣基準情境為 ${pc(sv)}（稅前），案例為 ${pc(cv)}。差距主要來自：${why}${os}。`
      : r >= 1.3 ? `案例${k}收益率比本站基準高約 ${Math.round((r - 1) * 100)}%。可能原因：${why}${os}。個案條件不一定適用一般人，試算請以本站基準為主。`
      : r <= 0.7 ? `案例${k}收益率比本站基準低約 ${Math.round((1 - r) * 100)}%：本站基準可能偏樂觀，或案例條件較差${os}。試算時建議以較低值為準。`
      : `案例與本站基準相近（差距在 ±30% 內），本站情境的假設大致合理${os}。`;
  } else if (cv != null) verdict = `本研究尚無可計算的基準情境，僅列出案例數字供參考${os}。`;
  return { kind, cv, sv, verdict };
}

// V8：每一種收入模式的專屬圖片（研究封面 r-、專屬照片 k-、自製流程圖 f-），不再拿分類代表圖充數
import flowRaw from '../data/passive_income/flow_images.json';
export const flowImages = flowRaw as Record<string, { file: string; subject: string; license: string; w: number; h: number }>;
export function candImg(c: any) {
  if (c.entry && manifest['r-' + c.entry]) return { ...img('r-' + c.entry), kind: 'research' };
  if (manifest['k-' + c.id]) return { ...img('k-' + c.id), kind: 'photo' };
  const f = flowImages[c.id];
  if (f) return { photo: false, src: f.file, small: f.file, srcset: undefined, w: f.w, h: f.h, alt: f.subject, color: '#0B1F33', pos: '50% 50%', credit: '本站自製流程圖', page: undefined, license_url: undefined, kind: 'flow' };
  return { ...img('c-' + c.cat20, c.cat20), kind: 'category' };
}

// V8 全球實證案例
import gRaw from '../data/passive_income/global_cases.json';
export const globalDb = gRaw as any;
export const globalCases = globalDb.items as any[];
export const globalOf = (entryId: string) => globalCases.filter((g) => g.research_entry === entryId);
// 國際搜尋紀錄：研究頁 → 對應候選模式 → 搜尋紀錄（含尚未搜尋的「待補搜」）
export const searchLogOf = (entryId: string) => { const cid = candidates.find((c) => c.entry === entryId)?.id ?? entryId; const sl = (gRaw as any).search_log || {}; return sl[cid] || sl[entryId] || null; };
export const globalByCand = (cid: string) => globalCases.filter((g) => g.entry_id === cid);
export const fmtCur = (v: number | null | undefined, cur: string) => v == null ? '未揭露' : (cur === 'USD' ? 'US$' : cur === 'JPY' ? '¥' : cur + ' ') + (Math.abs(v) >= 1e8 ? (v / 1e8).toLocaleString('zh-TW', { maximumFractionDigits: 2 }) + ' 億' : Math.abs(v) >= 1e4 ? (v / 1e4).toLocaleString('zh-TW', { maximumFractionDigits: 1 }) + ' 萬' : v.toLocaleString('zh-TW'));
export const fmtTwd = (v: number | null | undefined) => v == null ? null : 'NT$' + (Math.abs(v) >= 1e8 ? (v / 1e8).toLocaleString('zh-TW', { maximumFractionDigits: 1 }) + ' 億' : Math.abs(v) >= 1e4 ? (v / 1e4).toLocaleString('zh-TW', { maximumFractionDigits: 1 }) + ' 萬' : v.toLocaleString('zh-TW'));

/** 每 100 萬比較旁邊固定顯示的「近一年含息總報酬」與「最壞曾跌多少」。只讀研究頁事實；沒有公開統計就寫明，不估 */
const PERF_FACT: Record<string, [string, RegExp]> = { 'high-dividend-etf': ['00878 近 1 年含息報酬', /[-−]?[\d.]+%/], reits: ['01002T 持有報酬', /[-−]?[\d.]+%/], 'market-cap-etf': ['近一年含息報酬（截至 2026/11/27）', /0050 為 ([\d.]+%)/], 'ig-bond-etf': ['00937B 含息報酬', /[-−]?[\d.]+%/], 'bond-etf': ['00679B 近 5 年含息年化', /近一年 ([-−]?[\d.]+%)/], 'emerging-market-debt': ['00870B 含息報酬', /近一年 ([-−]?[\d.]+%)/], 'high-yield-bond': ['00981D 最新配息與含息報酬', /近一年含息報酬 ([-−]?[\d.]+%)/], 'option-income-etf': ['00406A 上市以來報酬', /[-−]?[\d.]+%/] };
export const perfOf = (e: any): { tr: string | null; date: string | null; dd: string; worst: string } => {
  const pf = PERF_FACT[e.id], f = pf && e.facts.find((x: any) => x.k === pf[0]), m = f && f.v.match(pf[1]);
  if (pf && !m) throw new Error(`perfOf：${e.id} 找不到「${pf[0]}」的報酬數字`);
  const dd = String(e.drawdown || '').split(/(?<=。)/)[0].trim();
  // 首頁用的短句：數字必須真的出現在研究頁 drawdown 文字裡，否則建置失敗
  const SHORT: Record<string, [string, string[]]> = { 'high-dividend-etf': ['0056 在 2008 年 −48.1%（含息）', ['2008 年下跌 48.1%']], reits: ['01002T 持有 3 年 −25.99%（含息）', ['3 年 -25.99%']] };
  const sh = SHORT[e.id];
  if (sh && !sh[1].every((x) => String(e.drawdown).includes(x))) throw new Error(`perfOf：${e.id} 的最大跌幅與研究頁不一致`);
  return { tr: m ? (e.id === 'option-income-etf' ? '上市以來 ' : '') + (m[1] ?? m[0]) : null, date: m ? f.date : null, dd: dd || '沒有公開統計', worst: sh ? sh[0] : dd };
};

/** 首頁「100 萬元的真實比較」五項。短句裡的數字都要能在研究頁找到（第三欄），找不到就停止建置 */
const HOME5: [string, string, string, [string, string][]][] = [
  ['twd-deposit', '台幣定存', '帳面本金不會少，但利息可能追不上物價。', [['drawdown', '購買力受通膨侵蝕']]],
  ['ig-bond-etf', '投資等級債 ETF（00937B）', '美國同類的 LQD 在 2022 年虧 17.93%（含息）；00937B 還沒遇過這種年份。', [['drawdown', '虧 17.93%'], ['drawdown', '00937B 當時還沒成立']]],
  ['high-dividend-etf', '高股息 ETF（00878）', '0056 在 2008 年跌 48.1%（含息）。', [['drawdown', '2008 年下跌 48.1%']]],
  ['reits', '台灣 REITs（01002T）', '01002T 持有三年，連配息算進去虧 25.99%。', [['drawdown', '3 年 -25.99%']]],
  ['whole-unit-rental', '新竹整層出租', '房價跌 10%，就賠掉四年以上的淨租金。', [['drawdown', '跌 10%'], ['drawdown', '四年的稅前淨租金']]],
];
export const home5 = () => HOME5.map(([id, name, worst, need]) => {
  const e = entryById[id], m = metricsById[id], pm = perMillion(e, m)!, p = perfOf(e);
  for (const [f, t] of need) if (!String(e[f]).includes(t)) throw new Error(`首頁比較：${id} 的「${t}」不在研究頁 ${f}`);
  const h = e.monthlyHours;
  return { id, name, month: pm.month, afterTax: pm.afterTax, worst, hours: h < 0.5 ? '幾乎不用管' : `每月約 ${h} 小時`, tr: id === 'twd-deposit' ? null : p.tr, trDate: p.date,
    extra: e.scenario.extraDist ? { text: '另外領到賣股價差與平準金，不保證每年有', v: (e.scenario.extraDist.v / e.scenario.capital) * 1e6 / 12, sign: 1 } : pm.priceDrop ? { text: '近一年價格另外跌掉', v: pm.priceDrop / 12, sign: -1 } : null,
    note: id === 'whole-unit-rental' ? `不貸款買一間約要 ${fmtMoney(cashMinCapital(e))}，這裡換算成每 100 萬；以一般出租計稅，符合公益出租人會再多一些` : null };
});
