// 輪盤、骰寶、Craps、魚蝦蟹、三張撲克、彩券、德州撲克與 21 點（無限副牌莊家分布）
import { Q } from './rational';
import type { Outcome } from './core';

/* ------------------------------ 輪盤 Roulette ------------------------------ */
export type RouletteWheel = 'single' | 'double' | 'triple';
export type EvenMoneyRule = 'none' | 'laPartage' | 'enPrison';
export const WHEEL_ZEROS: Record<RouletteWheel, number> = { single: 1, double: 2, triple: 3 };

/** A bet covering `cover` numbers paying `payout`:1, on a wheel with 36 numbers + zeros. */
export function rouletteBet(wheel: RouletteWheel, cover: number, payout: number): Outcome[] {
  const total = 36 + WHEEL_ZEROS[wheel];
  return [
    { label: `命中（${cover} 個號碼）`, p: Q.of(cover, total), net: Q.of(payout) },
    { label: '未命中', p: Q.of(total - cover, total), net: Q.of(-1) },
  ];
}

/** Even-money bet (red/black etc.) with optional zero rule (single-zero wheel only). */
export function rouletteEvenMoney(wheel: RouletteWheel, rule: EvenMoneyRule = 'none'): Outcome[] {
  const z = WHEEL_ZEROS[wheel];
  const T = 36 + z;
  if (rule === 'none' || wheel !== 'single') {
    return [
      { label: '命中顏色', p: Q.of(18, T), net: Q.one },
      { label: '未命中（含開出零）', p: Q.of(18 + z, T), net: Q.of(-1) },
    ];
  }
  if (rule === 'laPartage') {
    return [
      { label: '命中顏色', p: Q.of(18, 37), net: Q.one },
      { label: '未命中', p: Q.of(18, 37), net: Q.of(-1) },
      { label: '開出 0：退還一半', p: Q.of(1, 37), net: Q.of(-1, 2) },
    ];
  }
  // En Prison, single imprisonment: after a zero the bet rides one more spin;
  // win → stake returned (net 0); lose or zero again → stake lost.
  return [
    { label: '命中顏色', p: Q.of(18, 37), net: Q.one },
    { label: '未命中', p: Q.of(18, 37), net: Q.of(-1) },
    { label: '開出 0 → 入獄後命中，退回本金', p: Q.of(18, 37 * 37), net: Q.zero },
    { label: '開出 0 → 入獄後未命中或再開 0', p: Q.of(19, 37 * 37), net: Q.of(-1) },
  ];
}

export const ROULETTE_BETS = [
  { id: 'straight', zh: '單號', cover: 1, payout: 35 },
  { id: 'split', zh: '雙號', cover: 2, payout: 17 },
  { id: 'street', zh: '三號（街注）', cover: 3, payout: 11 },
  { id: 'corner', zh: '四號（角注）', cover: 4, payout: 8 },
  { id: 'sixline', zh: '六號線', cover: 6, payout: 5 },
  { id: 'dozen', zh: '打（12 號）', cover: 12, payout: 2 },
  { id: 'even', zh: '紅／黑、單／雙、大／小', cover: 18, payout: 1 },
] as const;

/* ------------------------------- 大六輪 Big Six ------------------------------- */
export interface WheelSpot { id: string; zh: string; count: number; pay: number }
/** 美國科羅拉多州 Rule 27／馬里蘭州規則：54 格（23×$1、15×$2、8×$5、4×$10、2×$20、Joker、Logo）；Joker／Logo 付 45:1（科羅拉多）。 */
export const BIG_SIX_CO: WheelSpot[] = [
  { id: '1', zh: '$1', count: 23, pay: 1 }, { id: '2', zh: '$2', count: 15, pay: 2 }, { id: '5', zh: '$5', count: 8, pay: 5 },
  { id: '10', zh: '$10', count: 4, pay: 10 }, { id: '20', zh: '$20', count: 2, pay: 20 }, { id: 'joker45', zh: 'Joker（45:1）', count: 1, pay: 45 },
];
export function bigSixOutcomes(spot: WheelSpot, total = 54): Outcome[] {
  return [
    { label: `停在 ${spot.zh}（${spot.count} 格）`, p: Q.of(spot.count, total), net: Q.of(spot.pay) },
    { label: '停在其他格', p: Q.of(total - spot.count, total), net: Q.of(-1) },
  ];
}

/* --------------------------------- 骰子 --------------------------------- */
export type Dice3 = [number, number, number];
export function allDice3(): Dice3[] {
  const out: Dice3[] = [];
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) out.push([a, b, c]);
  return out;
}

export interface SicBoPaytable { total4_17: number; total5_16: number; total6_15: number; total7_14: number; total8_13: number; total9_12: number; total10_11: number; anyTriple: number; specificTriple: number; specificDouble: number; }
/** 示例派彩表（常見版本之一；各司法管轄區與賭場不同，不代表特定場館）。 */
export const SICBO_DEFAULT: SicBoPaytable = {
  total4_17: 60, total5_16: 30, total6_15: 17, total7_14: 12, total8_13: 8, total9_12: 6, total10_11: 6,
  anyTriple: 30, specificTriple: 180, specificDouble: 10,
};

/** Generic: probability distribution of a predicate-based bet over 216 outcomes. */
export function diceBet(pred: (d: Dice3) => number | null): Outcome[] {
  // pred returns net payout when the bet wins, or null when it loses.
  const map = new Map<string, number>();
  for (const d of allDice3()) {
    const r = pred(d);
    const key = r === null ? 'L' : String(r);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].map(([k, n]) => ({
    label: k === 'L' ? '未中' : `淨派彩 ${k}`,
    p: Q.of(n, 216),
    net: k === 'L' ? Q.of(-1) : Q.of(Number(k)),
  }));
}
const isTriple = (d: Dice3) => d[0] === d[1] && d[1] === d[2];
const sum3 = (d: Dice3) => d[0] + d[1] + d[2];

export function sicBoOutcomes(bet: string, pt: SicBoPaytable = SICBO_DEFAULT): Outcome[] {
  switch (bet) {
    case 'small': return diceBet((d) => (!isTriple(d) && sum3(d) >= 4 && sum3(d) <= 10 ? 1 : null));
    case 'big': return diceBet((d) => (!isTriple(d) && sum3(d) >= 11 && sum3(d) <= 17 ? 1 : null));
    case 'anyTriple': return diceBet((d) => (isTriple(d) ? pt.anyTriple : null));
    case 'specificTriple': return diceBet((d) => (isTriple(d) && d[0] === 1 ? pt.specificTriple : null));
    case 'specificDouble': return diceBet((d) => (d.filter((x) => x === 1).length >= 2 ? pt.specificDouble : null));
    case 'single': // 單骰：出現 1 個付 1:1、2 個付 2:1、3 個付 3:1
      return diceBet((d) => { const k = d.filter((x) => x === 1).length; return k ? k : null; });
    case 'total4': return diceBet((d) => (sum3(d) === 4 ? pt.total4_17 : null));
    case 'total10': return diceBet((d) => (sum3(d) === 10 ? pt.total10_11 : null));
    default: throw new Error('未知骰寶注型');
  }
}
export const SICBO_BETS = [
  { id: 'small', zh: '小（4–10，圍骰通殺）' },
  { id: 'big', zh: '大（11–17，圍骰通殺）' },
  { id: 'single', zh: '單骰號碼（1/2/3 倍）' },
  { id: 'specificDouble', zh: '指定雙骰' },
  { id: 'anyTriple', zh: '全圍（任意圍骰）' },
  { id: 'specificTriple', zh: '指定圍骰' },
  { id: 'total4', zh: '點數 4' },
  { id: 'total10', zh: '點數 10' },
];

/** 魚蝦蟹：與骰寶單骰同構，三顆骰、六種圖案、出現 k 個付 k:1。 */
export const fishPrawnCrab = () => sicBoOutcomes('single');

/* ---------------------------------- Craps ---------------------------------- */
const ways2 = (s: number) => 6 - Math.abs(s - 7); // ways to roll sum s with two dice
export function crapsOutcomes(bet: 'pass' | 'dontPass' | 'field2x' | 'field3x' | 'any7'): Outcome[] {
  const P = (n: number) => Q.of(n, 36);
  if (bet === 'any7') return [{ label: '擲出 7', p: P(6), net: Q.of(4) }, { label: '其他', p: P(30), net: Q.of(-1) }];
  if (bet === 'field2x' || bet === 'field3x') {
    const twelve = bet === 'field3x' ? 3 : 2;
    return [
      { label: '2 點（2:1）', p: P(1), net: Q.of(2) },
      { label: `12 點（${twelve}:1）`, p: P(1), net: Q.of(twelve) },
      { label: '3/4/9/10/11（1:1）', p: P(2 + 3 + 4 + 3 + 2), net: Q.one },
      { label: '5/6/7/8', p: P(4 + 5 + 6 + 5), net: Q.of(-1) },
    ];
  }
  let win = Q.zero, lose = Q.zero, push = Q.zero;
  for (const point of [4, 5, 6, 8, 9, 10]) {
    const pPoint = P(ways2(point));
    const made = Q.of(ways2(point), ways2(point) + 6); // point before 7
    const pw = pPoint.mul(made), pl = pPoint.mul(Q.one.sub(made));
    if (bet === 'pass') { win = win.add(pw); lose = lose.add(pl); } else { win = win.add(pl); lose = lose.add(pw); }
  }
  if (bet === 'pass') {
    win = win.add(P(8)); // 7 or 11 on come-out
    lose = lose.add(P(4)); // 2,3,12
  } else {
    win = win.add(P(3)); // 2,3
    push = push.add(P(1)); // 12 barred
    lose = lose.add(P(8));
  }
  const out: Outcome[] = [
    { label: '贏', p: win, net: Q.one },
    { label: '輸', p: lose, net: Q.of(-1) },
  ];
  if (push.n > 0n) out.push({ label: '12 點平手（Bar 12）', p: push, net: Q.zero });
  return out;
}

/* ------------------------------ 三張撲克 Pair Plus ------------------------------ */
export interface ThreeCardCounts { sf: number; trips: number; straight: number; flush: number; pair: number; high: number; total: number }
export function enumerateThreeCard(): ThreeCardCounts {
  const r = { sf: 0, trips: 0, straight: 0, flush: 0, pair: 0, high: 0, total: 0 };
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) {
    const ranks = [a % 13, b % 13, c % 13].sort((x, y) => x - y);
    const suits = [Math.floor(a / 13), Math.floor(b / 13), Math.floor(c / 13)];
    const flush = suits[0] === suits[1] && suits[1] === suits[2];
    const trips = ranks[0] === ranks[2];
    const pair = !trips && (ranks[0] === ranks[1] || ranks[1] === ranks[2]);
    // rank 0 = 2 ... 12 = A; straights include A-2-3 and Q-K-A
    const straight = !pair && !trips && ((ranks[2] - ranks[0] === 2) || (ranks[0] === 0 && ranks[1] === 1 && ranks[2] === 12));
    r.total++;
    if (straight && flush) r.sf++;
    else if (trips) r.trips++;
    else if (straight) r.straight++;
    else if (flush) r.flush++;
    else if (pair) r.pair++;
    else r.high++;
  }
  return r;
}
export const PAIR_PLUS_TABLES: Record<string, [number, number, number, number, number]> = {
  // [同花順, 三條, 順子, 同花, 對子]
  '40-30-6-4-1': [40, 30, 6, 4, 1],
  '40-30-6-3-1': [40, 30, 6, 3, 1],
  '40-25-6-3-1': [40, 25, 6, 3, 1],
  '35-33-6-4-1': [35, 33, 6, 4, 1],
};
/** 22,100 手三張牌的分類次數快照（避免每次載入頁面都重新列舉 22,100 手）。 */
export const THREE_CARD_COUNTS = { total: 22100, sf: 48, trips: 52, straight: 720, flush: 1096, pair: 3744, high: 16440 };

export function pairPlusOutcomes(table: keyof typeof PAIR_PLUS_TABLES | string): Outcome[] {
  const t = PAIR_PLUS_TABLES[table];
  if (!t) throw new Error('未知 Pair Plus 派彩表');
  const k = THREE_CARD_COUNTS; // 由 enumerateThreeCard() 完整列舉得出；engine.test.ts 每次測試都重新列舉比對
  const P = (n: number) => Q.of(n, k.total);
  return [
    { label: '同花順', p: P(k.sf), net: Q.of(t[0]) },
    { label: '三條', p: P(k.trips), net: Q.of(t[1]) },
    { label: '順子', p: P(k.straight), net: Q.of(t[2]) },
    { label: '同花', p: P(k.flush), net: Q.of(t[3]) },
    { label: '對子', p: P(k.pair), net: Q.of(t[4]) },
    { label: '高牌（輸）', p: P(k.high), net: Q.of(-1) },
  ];
}

/* ---------------------------------- 組合 ---------------------------------- */
export function C(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  k = Math.min(k, n - k);
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
}

/** 威力彩：第一區 38 選 6、第二區 8 選 1。回傳各獎項的精確機率。 */
export function powerLottoTiers() {
  const all = C(38, 6);
  const m = (k: number) => Q.of(C(6, k) * C(32, 6 - k), all);
  const s1 = Q.of(1, 8), s0 = Q.of(7, 8);
  return [
    { tier: '頭獎', rule: '6 + 第二區', p: m(6).mul(s1), prize: null as number | null },
    { tier: '貳獎', rule: '6', p: m(6).mul(s0), prize: null },
    { tier: '參獎', rule: '5 + 第二區', p: m(5).mul(s1), prize: 150000 },
    { tier: '肆獎', rule: '5', p: m(5).mul(s0), prize: 20000 },
    { tier: '伍獎', rule: '4 + 第二區', p: m(4).mul(s1), prize: 4000 },
    { tier: '陸獎', rule: '4', p: m(4).mul(s0), prize: 800 },
    { tier: '柒獎', rule: '3 + 第二區', p: m(3).mul(s1), prize: 400 },
    { tier: '捌獎', rule: '2 + 第二區', p: m(2).mul(s1), prize: 200 },
    { tier: '玖獎', rule: '3', p: m(3).mul(s0), prize: 100 },
    { tier: '普獎', rule: '1 + 第二區', p: m(1).mul(s1), prize: 100 },
  ];
}

export const LOTTERY_JACKPOTS = [
  { id: 'lotto649', zh: '大樂透', rule: '49 選 6', denom: () => C(49, 6) },
  { id: 'superlotto638', zh: '威力彩', rule: '38 選 6 × 8 選 1', denom: () => C(38, 6) * 8n },
  { id: 'dailycash539', zh: '今彩539', rule: '39 選 5', denom: () => C(39, 5) },
  { id: 'powerball', zh: 'Powerball（美國）', rule: '69 選 5 × 26 選 1', denom: () => C(69, 5) * 26n },
  { id: 'euromillions', zh: 'EuroMillions（歐洲）', rule: '50 選 5 × 12 選 2', denom: () => C(50, 5) * C(12, 2) },
];

/* ------------------------------- 德州撲克 ------------------------------- */
export const HOLDEM_FACTS = () => ({
  startingHands: C(52, 2), // 1326
  pocketPair: Q.of(13n * C(4, 2), C(52, 2)), // 1/17
  pocketAces: Q.of(C(4, 2), C(52, 2)), // 1/221
  suited: Q.of(4n * C(13, 2), C(52, 2)), // 4/17
  // P(flop at least one more of your rank | pocket pair) = 1 - C(48,3)/C(50,3)
  setOnFlop: Q.one.sub(Q.of(C(48, 3), C(50, 3))),
});

/* ---------------------------- 電子撲克：發牌機率 ---------------------------- */
export const FIVE_CARD_HANDS = () => {
  const all = C(52, 5);
  return {
    total: all,
    royal: Q.of(4n, all),
    straightFlush: Q.of(36n, all),
    quads: Q.of(624n, all),
    fullHouse: Q.of(3744n, all),
    flush: Q.of(5108n, all),
    straight: Q.of(10200n, all),
    trips: Q.of(54912n, all),
    twoPair: Q.of(123552n, all),
    pair: Q.of(1098240n, all),
    nothing: Q.of(1302540n, all),
  };
};

/* --------------------------- 21 點：無限副牌莊家分布 --------------------------- */
// 假設：無限副牌（每張牌機率固定），不 peek 條件化；結果僅為莊家最終點數分布。
export type DealerFinal = '17' | '18' | '19' | '20' | '21' | 'BJ' | 'bust';
const CARD_P = [0, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 4 / 13]; // index 1=A ... 10=ten
export function dealerDistribution(upcard: number, hitSoft17: boolean): Record<DealerFinal, number> {
  const res: Record<DealerFinal, number> = { '17': 0, '18': 0, '19': 0, '20': 0, '21': 0, BJ: 0, bust: 0 };
  const walk = (hard: number, aces: boolean, cards: number, p: number) => {
    const soft = aces && hard + 10 <= 21;
    const total = soft ? hard + 10 : hard;
    if (cards === 2 && total === 21) { res.BJ += p; return; }
    if (total > 21) { res.bust += p; return; }
    if (total > 17 || (total === 17 && !(soft && hitSoft17))) { res[String(total) as DealerFinal] += p; return; }
    for (let c = 1; c <= 10; c++) walk(hard + c, aces || c === 1, cards + 1, p * CARD_P[c]);
  };
  walk(upcard, upcard === 1, 1, 1);
  return res;
}
/** Exact probability of a natural blackjack from `decks` decks (first two cards). */
export const naturalBlackjack = (decks: number) => {
  const N = 52 * decks;
  return Q.of(2 * (4 * decks) * (16 * decks), N * (N - 1));
};
