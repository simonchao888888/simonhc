// 研究證據中心的可下載資料：預渲染時寫成 dist/evidence/data/<id>.json、research.json、research.csv，並複製研究程式。
import { researchRows, researchStats, claimMatches } from './research-db';
import { GAMES } from './games';
import { SOURCES, SOURCE_SUPPORT } from './sources';
import { BUILD_TIME, SOURCE_COMMIT, VERSION } from '../lib/version';
import { TESTS as tests } from './test-evidence';

export const EVIDENCE_PROGRAMS = ['python/oi_math.py', 'python/test_oi_math.py', 'python/blackjack_inf.py', 'python/tcp_solver.c', 'python/tcp_check.py', 'python/vp_solver.c', 'python/test_v31.py', 'src/engine/rational.ts', 'src/engine/core.ts', 'src/engine/baccarat.ts', 'src/engine/games.ts', 'src/engine/blackjack.ts', 'src/engine/registry.ts', 'src/engine/engine.test.ts'];

export function evidenceRecord(id: string) {
  const r = researchRows().find((x) => x.id === id && x.formal);
  if (!r) return null;
  const g = GAMES.find((x) => x.slug === r.gameSlug)!;
  return {
    researchId: r.id, siteVersion: VERSION, buildTime: BUILD_TIME, sourceCommit: SOURCE_COMMIT || null,
    game: r.game, bet: r.bet, ruleVersion: r.ruleVersion, rules: r.rules, officialRule: g.officialRule,
    settlementUnit: r.unit, denominator: g.denominator, method: r.method, methodKind: r.methodKind,
    formulas: [{ title: '通用定義', tex: r.formula }, ...g.formulas],
    inputs: r.outcomes.map((o) => ({ outcome: o.label, netPerInitialUnit: o.net, probabilityExact: o.p })),
    results: { evExact: r.exactEv, houseEdgeExact: r.exact, ev: r.ev, houseEdge: r.he, rtp: r.rtp, pWin: r.pWin, pLoss: r.pLoss, pPush: r.pPush, sd: r.sd },
    crossCheck: r.crossCheck,
    publishedComparisons: r.claims.map((c) => ({ ...c, source: SOURCES.find((s) => s.id === c.sourceId)?.url, ...claimMatches(r, c) })),
    sources: r.sources.map((sid) => { const s = SOURCES.find((x) => x.id === sid); return s && { id: s.id, title: s.title, publisher: s.publisher, url: s.url, type: s.type, accessed: s.accessed, support: SOURCE_SUPPORT[s.id] ?? null }; }).filter(Boolean),
    programs: r.programs,
    tests: { runAt: tests.runAt || null, passed: tests.passed, total: tests.total, results: tests.results },
    grade: r.grade, status: r.status, audited: r.audited, limitations: [...r.limits, ...(r.note ? [r.note] : [])],
    corrections: [...r.corrections, ...r.changelog.map((c) => ({ date: c.date, text: `${c.version}｜${c.scope}：${c.before} → ${c.after}（${c.reason}）` }))],
  };
}

const csvCell = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function evidenceExport() {
  const rows = researchRows();
  const records = rows.filter((r) => r.formal).map((r) => evidenceRecord(r.id)!);
  const head = ['research_id', 'game', 'bet', 'rule_version', 'settlement_unit', 'p_win', 'p_loss', 'p_push', 'ev', 'house_edge', 'rtp', 'sd', 'house_edge_exact', 'method', 'cross_check', 'grade', 'status', 'audited', 'sources'];
  const csv = [head.join(','), ...rows.map((r) => [r.id, r.game, r.bet, r.ruleVersion, r.unit, r.pWin, r.pLoss, r.pPush, r.ev, r.he, r.rtp, r.sd, r.exact ?? '', r.methodKind, r.crossCheck ? `${r.crossCheck.method}：${r.crossCheck.status}` : '仍未確認', r.grade, r.status, r.audited, r.sources.join(' ')].map(csvCell).join(','))].join('\n');
  return {
    files: [
      ...records.map((rec) => ({ path: `evidence/data/${rec.researchId}.json`, body: JSON.stringify(rec, null, 1) })),
      { path: 'evidence/research.json', body: JSON.stringify({ siteVersion: VERSION, buildTime: BUILD_TIME, sourceCommit: SOURCE_COMMIT || null, stats: researchStats(), records }, null, 1) },
      { path: 'evidence/research.csv', body: '﻿' + csv + '\n' },
    ],
    programs: EVIDENCE_PROGRAMS,
  };
}
