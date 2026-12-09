// 統計工具：隨機數、蒙地卡羅、二項分布、信賴區間、連續虧損、資金耗盡

/** mulberry32 — small, fast, seedable PRNG. Same seed ⇒ same sequence (可重現)。 */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SimSpec { p: number[]; net: number[] }
export interface SimResult {
  seed: number; rounds: number; paths: number;
  meanPerRound: number; sdPerRound: number; stdError: number; ci95: [number, number];
  finals: number[]; samplePaths: number[][]; pathEvery: number;
  wins: number; losses: number; pushes: number;
}

export function monteCarlo(spec: SimSpec, rounds: number, paths: number, seed: number, keepPaths = 30): SimResult {
  if (spec.p.length !== spec.net.length || !spec.p.length) throw new Error('結果機率與淨損益數量不一致');
  const s = spec.p.reduce((a, b) => a + b, 0);
  if (Math.abs(s - 1) > 1e-9) throw new Error(`機率合計為 ${s.toFixed(6)}，必須等於 1`);
  if (rounds < 1 || paths < 1 || rounds * paths > 5_000_000) throw new Error('模擬次數需介於 1 與 5,000,000（局數 × 路徑）');
  const rng = mulberry32(seed);
  const cdf: number[] = [];
  spec.p.reduce((acc, x, i) => (cdf[i] = acc + x), 0);
  cdf[cdf.length - 1] = 1;
  const pathEvery = Math.max(1, Math.floor(rounds / 120));
  let sum = 0, sumSq = 0, wins = 0, losses = 0, pushes = 0;
  const finals: number[] = [];
  const samplePaths: number[][] = [];
  for (let k = 0; k < paths; k++) {
    let bank = 0;
    const path: number[] = [0];
    for (let i = 0; i < rounds; i++) {
      const u = rng();
      let j = 0;
      while (u > cdf[j]) j++;
      const x = spec.net[j];
      bank += x; sum += x; sumSq += x * x;
      if (x > 0) wins++; else if (x < 0) losses++; else pushes++;
      if (k < keepPaths && (i + 1) % pathEvery === 0) path.push(bank);
    }
    finals.push(bank);
    if (k < keepPaths) samplePaths.push(path);
  }
  const n = rounds * paths;
  const mean = sum / n;
  const sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  const se = sd / Math.sqrt(n);
  return { seed, rounds, paths, meanPerRound: mean, sdPerRound: sd, stdError: se, ci95: [mean - 1.96 * se, mean + 1.96 * se], finals, samplePaths, pathEvery, wins, losses, pushes };
}

/** Binomial pmf for k = 0..n (computed iteratively in log space for stability). */
export function binomialPmf(n: number, p: number): number[] {
  if (!(n >= 0) || !Number.isInteger(n)) throw new Error('試驗次數需為非負整數');
  if (!(p >= 0 && p <= 1)) throw new Error('機率需介於 0 與 1');
  if (p === 0) return Array.from({ length: n + 1 }, (_, k) => (k === 0 ? 1 : 0));
  if (p === 1) return Array.from({ length: n + 1 }, (_, k) => (k === n ? 1 : 0));
  const out: number[] = [];
  let logC = 0;
  for (let k = 0; k <= n; k++) {
    if (k > 0) logC += Math.log(n - k + 1) - Math.log(k);
    out.push(Math.exp(logC + k * Math.log(p) + (n - k) * Math.log(1 - p)));
  }
  return out;
}

/** Wilson score interval for a proportion. */
export function wilson(successes: number, n: number, z = 1.96): [number, number] {
  if (n <= 0) throw new Error('樣本數必須大於 0');
  const ph = successes / n;
  const den = 1 + (z * z) / n;
  const c = (ph + (z * z) / (2 * n)) / den;
  const h = (z * Math.sqrt((ph * (1 - ph)) / n + (z * z) / (4 * n * n))) / den;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
/** Sample size for estimating a proportion p to within ±margin. */
export const sampleSizeFor = (p: number, margin: number, z = 1.96) => {
  if (!(margin > 0)) throw new Error('誤差範圍需大於 0');
  return Math.ceil((z * z * p * (1 - p)) / (margin * margin));
};
/** Sample size for estimating a mean (per-round EV) to within ±margin given sd. */
export const sampleSizeForMean = (sd: number, margin: number, z = 1.96) => Math.ceil((z * sd / margin) ** 2);

/** P(at least one run of ≥ k consecutive losses in n independent rounds), loss prob q. */
export function streakProbability(n: number, k: number, q: number): number {
  if (k < 1 || n < 1) throw new Error('局數與連敗長度需 ≥ 1');
  if (k > n) return 0;
  // dp[j] = P(no run of k yet, current trailing loss run = j)
  let dp = new Array(k).fill(0);
  dp[0] = 1;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    const nx = new Array(k).fill(0);
    for (let j = 0; j < k; j++) {
      if (!dp[j]) continue;
      nx[0] += dp[j] * (1 - q);
      if (j + 1 === k) hit += dp[j] * q; else nx[j + 1] += dp[j] * q;
    }
    dp = nx;
  }
  return hit;
}
/** Distribution of the longest loss streak (P(longest ≥ k) for k = 1..maxK). */
export const longestStreakCurve = (n: number, q: number, maxK: number) =>
  Array.from({ length: maxK }, (_, i) => streakProbability(n, i + 1, q));

/**
 * Gambler's ruin with fixed unit bets, win prob p, loss prob q (push ignored).
 * Start with `a` units, stop at 0 (ruin) or at `target` units.
 */
export function ruinProbability(p: number, q: number, a: number, target: number): number {
  if (!(p >= 0 && q >= 0 && p + q > 0)) throw new Error('勝負機率不可為負');
  if (!(a >= 1 && target > a)) throw new Error('目標資金需大於起始資金，且起始資金 ≥ 1 單位');
  const pp = p / (p + q), qq = q / (p + q); // condition on a resolved round
  if (Math.abs(pp - qq) < 1e-12) return 1 - a / target;
  const r = qq / pp;
  // numerically stable form for large exponents
  if (r > 1) {
    const num = Math.exp((a - target) * Math.log(r)) - Math.exp(-target * Math.log(r));
    const den = 1 - Math.exp(-target * Math.log(r));
    return 1 - num / den;
  }
  return (r ** a - r ** target) / (1 - r ** target);
}

/** Normal CDF (Abramowitz–Stegun 7.1.26 via erf). */
export function normCdf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}
/** P(cumulative result > 0 after n rounds) — normal approximation. */
export const probAheadAfter = (n: number, ev: number, sd: number) => (n <= 0 ? 0 : 1 - normCdf((-ev * n) / (sd * Math.sqrt(n))));
