// 統一研究資料庫與統計口徑（V3.1）
// 首頁、研究終端、研究方法、研究證據中心、後台都只從這裡取數字，不在頁面內各自計算或寫死。
import { computeAll, type ComputedResult } from '../engine/registry';
import { CATEGORIES, GAMES, GAME_REGION, RESULT_META, gameBySlug, type Grade } from './games';
import { SOURCES, SOURCE_SUPPORT } from './sources';
import { CHANGELOG, type Correction } from './content';
import { LESSONS } from './courses';
import { TOOLS } from '../components/tools';
import py from './python-crosscheck.json';
import bjPy from './blackjack-python.json';
import tcpC from './tcp-solver.json';
import tcpPy from './tcp-python.json';

const PY = py as Record<string, { exact: string; pct: string }>;
const BJPY = bjPy as unknown as Record<string, { house_edge: string }>;
const TCPC = tcpC as unknown as Record<string, { ev_num: number }>;
const TCPPY = tcpPy as unknown as Record<string, { ev_num: number }>;
export const U = '仍未確認';

export type MethodKind = '精確枚舉' | '封閉公式' | '精確求解' | '—';
export interface CrossCheck { method: string; status: '一致' | '不一致' | '僅第三方對照' | '未核算'; detail: string }
export interface PublishedClaim { sourceId: string; locator: string; metric: '莊家優勢' | 'RTP'; claimedPct: number; digits: number }
export interface OutcomeRow { label: string; net: string; p: string; pct: number }

export interface ResearchRow {
  id: string; formal: boolean; game: string; gameSlug: string; bet: string; region: string; ruleVersion: string; unit: string;
  pWin: number | null; pLoss: number | null; pPush: number | null; ev: number | null; he: number | null; rtp: number | null;
  payout: string; sd: number | null; denominator: string; formula: string; method: string; methodKind: MethodKind;
  sources: string[]; audited: string; grade: Grade; status: string; limits: string[]; corrections: { date: string; text: string }[];
  exact?: string; exactEv?: string; crossCheck: CrossCheck | null; note?: string;
  programs: string[]; rules: string[]; outcomes: OutcomeRow[]; claims: PublishedClaim[]; changelog: Correction[];
}
/** 舊名稱相容 */
export type TerminalRow = ResearchRow;

const FORMULA = 'EV = Σ P(結果) × 淨損益；HE = −EV ÷ 初始下注；RTP = 1 − HE（以初始投入為分母）';

/** 第三方公布值（只作對照，不取代本站計算）。比對方式：本站數值四捨五入到相同位數後必須相等。 */
export const PUBLISHED_CLAIMS: Record<string, PublishedClaim[]> = {
  'tcp-ante-A': [{ sourceId: 'woo-tcp', locator: 'Ante Bonus 表 1（5-4-1）', metric: '莊家優勢', claimedPct: 3.37, digits: 2 }],
  'tcp-ante-B': [{ sourceId: 'woo-tcp', locator: 'Ante Bonus 表 4（5-3-1）', metric: '莊家優勢', claimedPct: 3.61, digits: 2 }],
  'tcp-ante-C': [{ sourceId: 'woo-tcp', locator: 'Ante Bonus 表 2（4-3-1）', metric: '莊家優勢', claimedPct: 3.83, digits: 2 }],
  'blackjack-inf-s17': [{ sourceId: 'bodhi-bj', locator: '6.3.1 表格「Hit/Stand/Double/Split (1 split only)」', metric: '莊家優勢', claimedPct: 0.57, digits: 3 }],
  'video-poker-job-9-6': [{ sourceId: 'datagenetics-vp', locator: '9/6 Jacks or Better 最佳策略返還率', metric: 'RTP', claimedPct: 99.543904, digits: 6 }],
};
export function claimMatches(r: Pick<ResearchRow, 'he' | 'rtp'>, c: PublishedClaim) {
  const v = c.metric === 'RTP' ? r.rtp : r.he;
  if (v === null) return null;
  const ours = Math.round(v * 100 * 10 ** c.digits) / 10 ** c.digits;
  return { ours, match: Math.abs(ours - c.claimedPct) < 10 ** -(c.digits + 3) };
}

const PROGRAMS: Record<string, string[]> = {
  baccarat: ['src/engine/baccarat.ts', 'python/oi_math.py'],
  roulette: ['src/engine/games.ts', 'python/oi_math.py'], 'big-six': ['src/engine/games.ts', 'python/oi_math.py'],
  'sic-bo': ['src/engine/games.ts', 'python/oi_math.py'], craps: ['src/engine/games.ts', 'python/oi_math.py'],
  'fish-prawn-crab': ['src/engine/games.ts', 'python/oi_math.py'],
  'three-card-poker': ['src/engine/games.ts', 'python/oi_math.py', 'python/tcp_solver.c', 'python/tcp_check.py'],
  blackjack: ['src/engine/blackjack.ts', 'python/blackjack_inf.py'], 'video-poker': ['python/vp_solver.c'],
};

function crossCheckFor(r: ComputedResult): CrossCheck | null {
  const he = r.a.houseEdge.toString();
  if (PY[r.id]) return PY[r.id].exact === he
    ? { method: 'TypeScript × Python（Fraction）', status: '一致', detail: `兩套實作的莊家優勢分數逐位相同：${he.length > 40 ? he.slice(0, 40) + '…' : he}` }
    : { method: 'TypeScript × Python（Fraction）', status: '不一致', detail: `TypeScript ${he}；Python ${PY[r.id].exact}` };
  if (BJPY[r.id]) return BJPY[r.id].house_edge === he
    ? { method: 'TypeScript × Python（Fraction）', status: '一致', detail: '期望值分數與 10 種淨損益的機率逐位相同。' }
    : { method: 'TypeScript × Python（Fraction）', status: '不一致', detail: `${he} vs ${BJPY[r.id].house_edge}` };
  if (r.id.startsWith('tcp-ante-')) {
    const t = r.id.slice(-1);
    return TCPC[t]?.ev_num === TCPPY[t]?.ev_num
      ? { method: 'C × Python（numpy）', status: '一致', detail: `期望值分子 ${TCPC[t].ev_num} ÷ 407,170,400 兩套實作相同。` }
      : { method: 'C × Python（numpy）', status: '不一致', detail: '分子不同' };
  }
  if (r.id.startsWith('video-poker')) return { method: 'C 求解器（單一實作）', status: '僅第三方對照', detail: '尚無第二套獨立實作；返還率與第三方公布值對照一致，見下方「第三方公布值對照」。' };
  return null;
}

let cache: ResearchRow[] | null = null;
export function researchRows(): ResearchRow[] {
  if (cache) return cache;
  const rows: ResearchRow[] = computeAll().map((r) => {
    const g = gameBySlug(r.gameSlug)!;
    const m = RESULT_META[r.id];
    const wins = r.outcomes.filter((o) => o.net.n > 0n);
    const kind: MethodKind = r.method === 'exact-enumeration' ? '精確枚舉' : r.method === 'exact-solver' ? '精確求解' : '封閉公式';
    return {
      id: r.id, formal: true, game: g.zh, gameSlug: g.slug, bet: r.bet, region: GAME_REGION[g.slug] ?? '通用', ruleVersion: r.ruleVersion, unit: r.denominator,
      pWin: r.a.pWin.toNumber(), pLoss: r.a.pLoss.toNumber(), pPush: r.a.pPush.toNumber(), ev: r.a.ev.toNumber(), he: r.a.houseEdge.toNumber(), rtp: r.a.rtp.toNumber(),
      payout: wins.map((o) => `${o.label}：淨 ${o.net.toString()}`).join('；'), sd: r.a.sd, denominator: r.denominator, formula: FORMULA, method: g.method, methodKind: kind,
      sources: m.sources, audited: m.audited, grade: m.grade, status: m.status, limits: g.limitations, corrections: g.corrections,
      exact: r.a.houseEdge.toString(), exactEv: r.a.ev.toString(), crossCheck: crossCheckFor(r), note: m.note,
      programs: PROGRAMS[g.slug] ?? [], rules: g.rules,
      outcomes: r.outcomes.map((o) => ({ label: o.label, net: o.net.toString(), p: o.p.toString(), pct: o.p.toNumber() * 100 })),
      claims: PUBLISHED_CLAIMS[r.id] ?? [], changelog: CHANGELOG.filter((c) => c.scope.includes(g.zh) || c.scope.includes(g.en.split(' ')[0])),
    };
  });
  for (const g of GAMES) for (const u of g.unconfirmed) {
    rows.push({
      id: `${g.slug}-pending-${u.item}`, formal: false, game: g.zh, gameSlug: g.slug, bet: u.item, region: GAME_REGION[g.slug] ?? '—', ruleVersion: U, unit: U,
      pWin: null, pLoss: null, pPush: null, ev: null, he: null, rtp: null, payout: U, sd: null, denominator: U, formula: '—', method: u.missing, methodKind: '—',
      sources: g.sources, audited: g.audited, grade: 'D', status: '仍未確認', limits: [u.missing], corrections: [], crossCheck: null,
      programs: [], rules: [], outcomes: [], claims: [], changelog: [],
    });
  }
  cache = rows;
  return rows;
}

const has = (r: ResearchRow) => [r.pWin, r.pLoss, r.pPush, r.ev, r.he, r.rtp, r.sd];

/** 全站唯一的研究統計口徑。 */
export function researchStats() {
  const rows = researchRows();
  const formal = rows.filter((r) => r.formal);
  const topics = CATEGORIES.flatMap((c) => c.topics);
  const grades = { S: 0, A: 0, B: 0, C: 0, D: 0 } as Record<Grade, number>;
  for (const r of rows) grades[r.grade]++;
  const dual = formal.filter((r) => r.crossCheck?.status === '一致');
  const dates = [...rows.map((r) => r.audited), ...SOURCES.map((s) => s.accessed), ...CHANGELOG.map((c) => c.date)].sort();
  return {
    /** 1. 研究主題總數（目錄） */ topicsTotal: topics.length,
    /** 2. 完整研究主題數 */ topicsComplete: topics.filter((t) => t.status === '研究完成').length,
    topicsPartial: topics.filter((t) => t.status === '部分完成').length,
    topicsInProgress: topics.filter((t) => t.status === '研究中').length,
    topicsCatalog: topics.filter((t) => t.status === '目錄').length,
    categories: CATEGORIES.length,
    fullGames: GAMES.filter((g) => g.depth === 'full').length,
    /** 3. 研究資料筆數（含仍未確認） */ records: rows.length,
    formalRecords: formal.length,
    /** 4. 完成全部數學指標 */ fullMetrics: rows.filter((r) => has(r).every((x) => x !== null)).length,
    /** 5. 僅完成部分指標 */ partialMetrics: rows.filter((r) => { const h = has(r); return h.some((x) => x !== null) && h.some((x) => x === null); }).length,
    /** 6. 雙實作逐位一致（全部語言組合） */ dualImpl: dual.length,
    dualTsPy: dual.filter((r) => r.crossCheck!.method.startsWith('TypeScript × Python')).length,
    dualCPy: dual.filter((r) => r.crossCheck!.method.startsWith('C × Python')).length,
    mismatches: formal.filter((r) => r.crossCheck?.status === '不一致').length,
    /** 7. C 語言求解器計算 */ cSolver: formal.filter((r) => r.programs.some((p) => p.endsWith('.c')) && r.methodKind === '精確求解').length,
    /** 8. 證據評級 */ grades,
    /** 9. 未確認 */ unconfirmed: rows.filter((r) => !r.formal).length,
    claimsChecked: formal.reduce((s, r) => s + r.claims.length, 0),
    claimsMatched: formal.reduce((s, r) => s + r.claims.filter((c) => claimMatches(r, c)?.match).length, 0),
    sources: SOURCES.length, sourcesTextChecked: Object.keys(SOURCE_SUPPORT).length,
    tools: TOOLS.length, lessonsPublished: LESSONS.filter((l) => l.published).length, lessonsTotal: LESSONS.length,
    corrections: CHANGELOG.length, lastUpdate: dates[dates.length - 1],
  };
}
export type ResearchStats = ReturnType<typeof researchStats>;
