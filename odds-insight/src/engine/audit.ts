// AI 交叉審核：解析三份（或更多）研究提交 → 與獨立數學核算比較 → 差異裁定。
// 原則：多數決不是事實驗證。三份答案一致但與獨立核算不符，仍判定為錯誤。
import { compute, RESULT_SPECS } from './registry';

export type Verdict = '一致' | '版本不同，均可能成立' | '公式或分類錯誤' | '來源不支持' | '仍未確認';

export interface Submission { source: string; metric: string; value: number; ruleVersion?: string; url?: string }

/** Accepts JSON (array or {answers:[...]}) or lines like `baccarat-8d-banker: 1.06%  https://...`. */
export function parseSubmission(text: string, source: string): Submission[] {
  const t = text.trim();
  if (!t) return [];
  if (t.startsWith('[') || t.startsWith('{')) {
    let data: unknown;
    try { data = JSON.parse(t); } catch { throw new Error(`${source}：JSON 格式錯誤，請檢查括號與逗號`); }
    const arr = Array.isArray(data) ? data : (data as { answers?: unknown[] }).answers;
    if (!Array.isArray(arr)) throw new Error(`${source}：JSON 需為陣列或包含 answers 陣列`);
    return arr.map((x, i) => {
      const o = x as Record<string, unknown>;
      const v = typeof o.value === 'string' ? parseFloat(o.value) : Number(o.value);
      if (typeof o.metric !== 'string' || !Number.isFinite(v)) throw new Error(`${source}：第 ${i + 1} 筆缺少 metric 或 value`);
      return { source, metric: o.metric, value: v, ruleVersion: o.ruleVersion as string | undefined, url: o.url as string | undefined };
    });
  }
  const out: Submission[] = [];
  t.split(/\n+/).forEach((line, i) => {
    const m = line.match(/^\s*([\w-]+)\s*[:：=]\s*(-?[\d.]+)\s*%?\s*(https?:\/\/\S+)?/);
    if (!m) { if (line.trim()) throw new Error(`${source}：第 ${i + 1} 行無法解析（格式：metric: 數值% 來源網址）`); return; }
    out.push({ source, metric: m[1], value: parseFloat(m[2]), url: m[3] });
  });
  return out;
}

export interface AuditRow {
  metric: string; bet: string; ruleVersion: string;
  reference: number | null; values: Record<string, number | undefined>; urls: Record<string, string | undefined>;
  perSource: Record<string, Verdict>; verdict: Verdict; reason: string;
}

/** Values (in % house edge) that a known alternate rule version or a known mistake would produce. */
function alternates(metric: string) {
  const alts: { value: number; kind: 'version' | 'error'; why: string }[] = [];
  const r = compute(metric);
  if (r.a.houseEdgePerResolved !== null && r.a.pPush.n > 0n) alts.push({ value: r.a.houseEdgePerResolved * 100, kind: 'version', why: '以「排除和局後」為分母（per resolved bet），屬不同統計口徑' });
  if (metric === 'baccarat-8d-tie8') alts.push({ value: compute('baccarat-8d-tie9').a.houseEdge.toNumber() * 100, kind: 'version', why: '數值對應和局 9:1 派彩版本' });
  if (metric === 'roulette-fr-prison') alts.push({ value: (1 / 74) * 100, kind: 'version', why: '對應 La Partage 或多次入獄版本（1/74）' });
  if (metric === 'roulette-eu-even') alts.push({ value: (2 / 38) * 100, kind: 'error', why: '誤用美式雙零輪盤分母' });
  if (metric === 'roulette-us-even') alts.push({ value: (1 / 37) * 100, kind: 'error', why: '誤用歐式單零輪盤分母' });
  // Common mistake: quoting win probability gap or ignoring commission
  if (metric === 'baccarat-8d-banker') alts.push({ value: (compute('baccarat-8d-player').a.pWin.toNumber() - compute('baccarat-8d-banker').a.pWin.toNumber()) * 100, kind: 'error', why: '忽略 5% 佣金，只比較勝率差' });
  if (metric === 'baccarat-8d-banker') alts.push({ value: compute('baccarat-8d-player').a.houseEdge.toNumber() * 100, kind: 'error', why: '把閒注的莊家優勢誤植為莊注' });
  return alts;
}

export function runAudit(subs: Submission[], sources: string[], tolPct = 0.005): AuditRow[] {
  const metrics = [...new Set(subs.map((s) => s.metric))];
  return metrics.map((metric) => {
    const spec = RESULT_SPECS.find((s) => s.id === metric);
    const values: Record<string, number | undefined> = {};
    const urls: Record<string, string | undefined> = {};
    for (const src of sources) {
      const s = subs.find((x) => x.source === src && x.metric === metric);
      values[src] = s?.value; urls[src] = s?.url;
    }
    if (!spec) {
      const perSource = Object.fromEntries(sources.map((s) => [s, '仍未確認' as Verdict]));
      return { metric, bet: '（未登錄研究項目）', ruleVersion: '—', reference: null, values, urls, perSource, verdict: '仍未確認', reason: '本站尚無此項目的獨立核算，不以多數決認定。' };
    }
    const ref = compute(metric).a.houseEdge.toNumber() * 100;
    const alts = alternates(metric);
    const perSource: Record<string, Verdict> = {};
    const reasons = new Set<string>();
    for (const src of sources) {
      const v = values[src];
      if (v === undefined) { perSource[src] = '仍未確認'; continue; }
      if (Math.abs(v - ref) <= tolPct) {
        perSource[src] = urls[src] ? '一致' : '來源不支持';
        if (!urls[src]) reasons.add(`${src} 數值正確但未附來源網址`);
        continue;
      }
      const alt = alts.find((a) => Math.abs(v - a.value) <= Math.max(tolPct, 0.01));
      if (alt) { perSource[src] = alt.kind === 'version' ? '版本不同，均可能成立' : '公式或分類錯誤'; reasons.add(`${src}：${alt.why}`); }
      else { perSource[src] = '公式或分類錯誤'; reasons.add(`${src}：${v.toFixed(4)}% 與獨立核算 ${ref.toFixed(4)}% 不符，且不對應任何已知規則版本`); }
    }
    const vs = Object.values(perSource);
    const order: Verdict[] = ['公式或分類錯誤', '來源不支持', '版本不同，均可能成立', '仍未確認', '一致'];
    const verdict = vs.every((x) => x === '一致') ? '一致' : order.find((o) => vs.includes(o))!;
    return { metric, bet: spec.bet, ruleVersion: spec.ruleVersion, reference: ref, values, urls, perSource, verdict, reason: reasons.size ? [...reasons].join('；') : '全部提交與獨立核算一致，且皆附來源。' };
  });
}

/** 測試用固定輸入（人工撰寫的測試資料，並非任何 AI 的實際輸出）。 */
export const FIXTURE_INPUTS = {
  A: `baccarat-8d-banker: 1.0579% https://wizardofodds.com/games/baccarat/\nbaccarat-8d-tie8: 14.3596% https://wizardofodds.com/games/baccarat/\nroulette-eu-even: 2.7027% https://massgaming.com/regulations/table-games-rules/\nroulette-fr-prison: 1.3879%`,
  B: `[{"metric":"baccarat-8d-banker","value":1.2351,"url":"https://example.org/notes"},{"metric":"baccarat-8d-tie8","value":4.8440,"url":"https://example.org/notes"},{"metric":"roulette-eu-even","value":5.2632,"url":"https://example.org/notes"},{"metric":"roulette-fr-prison","value":1.3514,"url":"https://example.org/notes"}]`,
  C: `baccarat-8d-banker: 1.1692% https://example.org/c\nbaccarat-8d-tie8: 14.3596% https://example.org/c\nroulette-eu-even: 2.7027% https://example.org/c\nbac-bo-player: 1.24% https://example.org/c`,
};
