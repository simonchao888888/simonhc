// 德州撲克精確勝率引擎：7 張牌直接評估（不是 21 組 5 張取最大），逐街完整枚舉剩餘公共牌。
// 交叉驗證：python/holdem_solver.c 用「21 組 5 張取最大」的另一套演算法重算，python/holdem_check.py 再以 Python 重算翻牌後各街。
// 純數學教育用途：只復刻已公開的歷史牌局與使用者自己排的牌面，不提供即時牌局決策建議。

export const RANKS = '23456789TJQKA';
export const SUITS = 'shdc';
export const SUIT_SYMBOL: Record<string, string> = { s: '♠', h: '♥', d: '♦', c: '♣' };
export const RANK_ZH: Record<string, string> = { T: '10', J: 'J', Q: 'Q', K: 'K', A: 'A' };

/** 'As' → 0..51（rank*4 + suit）。格式錯誤時丟出例外。 */
export function card(s: string): number {
  const r = RANKS.indexOf(s[0]), u = SUITS.indexOf(s[1]);
  if (s.length !== 2 || r < 0 || u < 0) throw new Error(`牌面格式錯誤：${s}`);
  return r * 4 + u;
}
export const cardStr = (c: number) => RANKS[c >> 2] + SUITS[c & 3];
export const cardLabel = (c: number) => { const r = RANKS[c >> 2]; return (RANK_ZH[r] ?? r) + SUIT_SYMBOL[SUITS[c & 3]]; };
export const isRed = (c: number) => (c & 3) === 1 || (c & 3) === 2;

export const CATEGORY_ZH = ['高牌', '一對', '兩對', '三條', '順子', '同花', '葫蘆', '四條', '同花順'];

function topBits(mask: number, n: number): number[] {
  const out: number[] = [];
  for (let r = 12; r >= 0 && out.length < n; r--) if (mask & (1 << r)) out.push(r);
  return out;
}
/** 回傳順子最高張（A-2-3-4-5 視為 5 高 → 3），沒有順子回傳 -1。 */
function straightHigh(mask: number): number {
  for (let hi = 12; hi >= 4; hi--) {
    const need = 0b11111 << (hi - 4);
    if ((mask & need) === need) return hi;
  }
  if ((mask & 0b1000000001111) === 0b1000000001111) return 3; // A,2,3,4,5
  return -1;
}
const pack = (cat: number, ks: number[]) => {
  let v = cat;
  for (let i = 0; i < 5; i++) v = v * 16 + (ks[i] ?? 0);
  return v;
};

/** 評估 5–7 張牌的最佳 5 張牌力，數值越大越強。 */
export function evaluate(cards: number[]): number {
  const cnt = new Array(13).fill(0);
  const suitMask = [0, 0, 0, 0], suitCnt = [0, 0, 0, 0];
  let all = 0;
  for (const c of cards) {
    const r = c >> 2, s = c & 3;
    cnt[r]++; suitMask[s] |= 1 << r; suitCnt[s]++; all |= 1 << r;
  }
  for (let s = 0; s < 4; s++) if (suitCnt[s] >= 5) {
    const sh = straightHigh(suitMask[s]);
    if (sh >= 0) return pack(8, [sh]);
  }
  const quads: number[] = [], trips: number[] = [], pairs: number[] = [];
  for (let r = 12; r >= 0; r--) {
    if (cnt[r] === 4) quads.push(r); else if (cnt[r] === 3) trips.push(r); else if (cnt[r] === 2) pairs.push(r);
  }
  if (quads.length) {
    const k = topBits(all & ~(1 << quads[0]), 1);
    return pack(7, [quads[0], k[0]]);
  }
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const t = trips[0];
    const p = Math.max(trips.length > 1 ? trips[1] : -1, pairs.length ? pairs[0] : -1);
    return pack(6, [t, p]);
  }
  for (let s = 0; s < 4; s++) if (suitCnt[s] >= 5) return pack(5, topBits(suitMask[s], 5));
  const st = straightHigh(all);
  if (st >= 0) return pack(4, [st]);
  if (trips.length) return pack(3, [trips[0], ...topBits(all & ~(1 << trips[0]), 2)]);
  if (pairs.length >= 2) return pack(2, [pairs[0], pairs[1], ...topBits(all & ~(1 << pairs[0]) & ~(1 << pairs[1]), 1)]);
  if (pairs.length) return pack(1, [pairs[0], ...topBits(all & ~(1 << pairs[0]), 3)]);
  return pack(0, topBits(all, 5));
}
export const categoryOf = (v: number) => Math.floor(v / 16 ** 5);

export interface Equity {
  /** 剩餘公共牌的全部排列數（組合數） */
  total: number;
  /** 每位玩家單獨勝出的組合數 */
  win: number[];
  /** 每位玩家參與平分的組合數 */
  tie: number[];
  /** 底池份額合計：單獨勝出算 1，n 人平分各算 1/n（兩人對戰時為 0.5 的倍數，浮點可精確表示） */
  share: number[];
}

/** 完整枚舉剩餘公共牌，回傳每位玩家的精確勝／平組合數。 */
export function equity(holes: number[][], board: number[], dead: number[] = []): Equity {
  const used = new Set<number>([...holes.flat(), ...board, ...dead]);
  if (used.size !== holes.flat().length + board.length + dead.length) throw new Error('有重複的牌');
  const deck: number[] = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) deck.push(c);
  const need = 5 - board.length;
  const n = holes.length;
  const win = new Array(n).fill(0), tie = new Array(n).fill(0), share = new Array(n).fill(0);
  let total = 0;
  const cur = board.slice();
  const vals = new Array(n);
  const score = () => {
    total++;
    let best = -1, nb = 0;
    for (let i = 0; i < n; i++) {
      vals[i] = evaluate([...holes[i], ...cur]);
      if (vals[i] > best) { best = vals[i]; nb = 1; } else if (vals[i] === best) nb++;
    }
    for (let i = 0; i < n; i++) if (vals[i] === best) {
      if (nb === 1) win[i]++; else tie[i]++;
      share[i] += 1 / nb;
    }
  };
  const rec = (start: number, left: number) => {
    if (left === 0) { score(); return; }
    for (let i = start; i <= deck.length - left; i++) { cur.push(deck[i]); rec(i + 1, left - 1); cur.pop(); }
  };
  rec(0, need);
  return { total, win, tie, share };
}

export interface Street { name: '翻牌前' | '翻牌' | '轉牌' | '河牌'; board: number[]; eq: Equity }

/** 依序計算翻牌前、翻牌、轉牌、河牌四個時點的精確勝率。 */
export function streets(holes: number[][], fullBoard: number[]): Street[] {
  const names = ['翻牌前', '翻牌', '轉牌', '河牌'] as const;
  return [0, 3, 4, 5].map((k, i) => ({ name: names[i], board: fullBoard.slice(0, k), eq: equity(holes, fullBoard.slice(0, k)) }));
}

/** 轉牌時：哪些河牌會讓 player 贏或平（落後方的「補牌」）。 */
export function riverOuts(holes: number[][], board4: number[], player: number): { wins: number[]; ties: number[] } {
  const used = new Set([...holes.flat(), ...board4]);
  const wins: number[] = [], ties: number[] = [];
  for (let c = 0; c < 52; c++) {
    if (used.has(c)) continue;
    const vs = holes.map((h) => evaluate([...h, ...board4, c]));
    const best = Math.max(...vs);
    if (vs[player] === best) (vs.filter((v) => v === best).length === 1 ? wins : ties).push(c);
  }
  return { wins, ties };
}

/** 瀏覽器用：分段計算翻牌前（最多 1,712,304 種公共牌），避免畫面凍結。 */
export async function equityAsync(holes: number[][], board: number[], onProgress?: (p: number) => void, signal?: { cancelled: boolean }): Promise<Equity | null> {
  if (board.length >= 3) return equity(holes, board);
  // 依第一張公共牌分段：每段呼叫一次 equity(board + c)，再把結果合併（每個組合只會被最小的那張牌計到一次）。
  const used = new Set<number>([...holes.flat(), ...board]);
  const deck: number[] = [];
  for (let c = 0; c < 52; c++) if (!used.has(c)) deck.push(c);
  const n = holes.length;
  const acc: Equity = { total: 0, win: new Array(n).fill(0), tie: new Array(n).fill(0), share: new Array(n).fill(0) };
  const need = 5 - board.length;
  for (let i = 0; i < deck.length; i++) {
    if (signal?.cancelled) return null;
    const first = deck[i];
    const higher = deck.slice(i + 1);
    const dead = deck.slice(0, i);
    if (higher.length < need - 1) break;
    const e = equity(holes, [...board, first], dead);
    acc.total += e.total;
    for (let k = 0; k < n; k++) { acc.win[k] += e.win[k]; acc.tie[k] += e.tie[k]; acc.share[k] += e.share[k]; }
    onProgress?.((i + 1) / deck.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  return acc;
}
