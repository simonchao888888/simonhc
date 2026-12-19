// ODDS INSIGHT 獨立數學研究引擎 — 核心定義
//
// EV          = Σ ( P(結果) × 完整淨損益 )            (淨損益已扣除全部投入)
// House Edge  = -EV / 初始下注金額
// RTP         = 1 - House Edge                         (同一投入分母時才成立)
// P(淨贏) + P(淨輸) + P(打平) = 1
import { Q, qsum } from './rational';

export interface Outcome {
  label: string;
  /** probability as exact rational */
  p: Q;
  /** net result per 1 unit of INITIAL stake (already net of the stake). */
  net: Q;
}

export interface BetAnalysis {
  probSum: Q;
  probSumOk: boolean;
  pWin: Q;
  pLoss: Q;
  pPush: Q;
  ev: Q;
  houseEdge: Q;
  rtp: Q;
  variance: number;
  sd: number;
  /** EV per resolved (non-push) bet, a second, commonly quoted convention. */
  houseEdgePerResolved: number | null;
}

export function analyze(outcomes: Outcome[], initialStake: Q = Q.one): BetAnalysis {
  const probSum = qsum(outcomes.map((o) => o.p));
  const pWin = qsum(outcomes.filter((o) => o.net.n > 0n).map((o) => o.p));
  const pLoss = qsum(outcomes.filter((o) => o.net.n < 0n).map((o) => o.p));
  const pPush = qsum(outcomes.filter((o) => o.net.n === 0n).map((o) => o.p));
  const ev = qsum(outcomes.map((o) => o.p.mul(o.net)));
  const houseEdge = ev.neg().div(initialStake);
  const rtp = Q.one.sub(houseEdge);
  const evN = ev.toNumber();
  const variance = outcomes.reduce((s, o) => s + o.p.toNumber() * (o.net.toNumber() - evN) ** 2, 0);
  const resolved = Q.one.sub(pPush).toNumber();
  return {
    probSum,
    probSumOk: probSum.eq(Q.one),
    pWin, pLoss, pPush, ev, houseEdge, rtp,
    variance,
    sd: Math.sqrt(variance),
    houseEdgePerResolved: resolved > 0 ? -evN / resolved : null,
  };
}

/** Floating-point version for user-entered tools (probabilities may not be exact). */
export interface FOutcome { label: string; p: number; net: number }
export interface FAnalysis {
  probSum: number; probSumOk: boolean; pWin: number; pLoss: number; pPush: number;
  ev: number; houseEdge: number; rtp: number; variance: number; sd: number;
}
export function analyzeFloat(outcomes: FOutcome[], stake = 1, tol = 1e-9): FAnalysis {
  if (!(stake > 0)) throw new Error('初始下注金額必須大於 0');
  for (const o of outcomes) {
    if (!Number.isFinite(o.p) || o.p < 0 || o.p > 1) throw new Error(`「${o.label}」的機率必須介於 0 與 1`);
    if (!Number.isFinite(o.net)) throw new Error(`「${o.label}」的淨損益不是有效數字`);
  }
  const probSum = outcomes.reduce((s, o) => s + o.p, 0);
  const ev = outcomes.reduce((s, o) => s + o.p * o.net, 0);
  const variance = outcomes.reduce((s, o) => s + o.p * (o.net - ev) ** 2, 0);
  return {
    probSum,
    probSumOk: Math.abs(probSum - 1) <= tol,
    pWin: outcomes.filter((o) => o.net > 0).reduce((s, o) => s + o.p, 0),
    pLoss: outcomes.filter((o) => o.net < 0).reduce((s, o) => s + o.p, 0),
    pPush: outcomes.filter((o) => o.net === 0).reduce((s, o) => s + o.p, 0),
    ev,
    houseEdge: -ev / stake,
    rtp: 1 + ev / stake,
    variance,
    sd: Math.sqrt(variance),
  };
}

export const pct = (x: number, digits = 4) => `${(x * 100).toFixed(digits)}%`;
