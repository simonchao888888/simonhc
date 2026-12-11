// 百家樂精確組合枚舉（BigInt，無浮點誤差）
// 以 P1,P2,B1,B2,(P3),(B3) 的無放回抽取計算權重；所有結果統一延伸到
// 6 張牌的排列分母 N(N-1)(N-2)(N-3)(N-4)(N-5)，與 Wizard of Odds 公開的
// 「組合數」慣例一致，可直接逐列比對。
import { Q } from './rational';
import type { Outcome } from './core';
import snap from '../data/baccarat-8d.json';

export interface BaccaratCounts {
  decks: number;
  total: bigint;
  banker: bigint;
  player: bigint;
  tie: bigint;
  /** Banker wins with a three-card total of 7 (EZ Baccarat "Dragon 7"). */
  bankerWin3Card7: bigint;
  /** Player wins with a three-card total of 8 (EZ Baccarat "Panda 8"). */
  playerWin3Card8: bigint;
  /** Banker wins with total 6 (Super 6 / 免佣 6 點規則). */
  bankerWinWith6: bigint;
  /** tie counts by final total 0..9 */
  tieByTotal: bigint[];
}

const cache = new Map<number, BaccaratCounts>();

/** Banker drawing rule when the Player has drawn a third card (value p3). */
export function bankerDraws(bankerTotal: number, p3: number | null): boolean {
  if (p3 === null) return bankerTotal <= 5;
  if (bankerTotal <= 2) return true;
  if (bankerTotal === 3) return p3 !== 8;
  if (bankerTotal === 4) return p3 >= 2 && p3 <= 7;
  if (bankerTotal === 5) return p3 >= 4 && p3 <= 7;
  if (bankerTotal === 6) return p3 === 6 || p3 === 7;
  return false;
}

/** 8 副牌使用建置時產生的快照（由 scripts/gen-precomputed.ts 以同一枚舉程式產生，測試會比對）。 */
export function enumerateBaccarat(decks = 8): BaccaratCounts {
  const hit = cache.get(decks);
  if (hit) return hit;
  if (decks === 8) {
    const s = snap as Record<string, unknown>;
    const r: BaccaratCounts = { decks: 8, total: BigInt(s.total as string), banker: BigInt(s.banker as string), player: BigInt(s.player as string), tie: BigInt(s.tie as string), bankerWin3Card7: BigInt(s.bankerWin3Card7 as string), playerWin3Card8: BigInt(s.playerWin3Card8 as string), bankerWinWith6: BigInt(s.bankerWinWith6 as string), tieByTotal: (s.tieByTotal as string[]).map((x) => BigInt(x)) };
    cache.set(8, r);
    return r;
  }
  return enumerateBaccaratLive(decks);
}

/** 實際執行精確枚舉（不使用快照）。 */
export function enumerateBaccaratLive(decks = 8): BaccaratCounts {
  if (!Number.isInteger(decks) || decks < 1 || decks > 16) throw new Error('牌副數需為 1–16 的整數');
  const counts = [16 * decks, ...Array(9).fill(4 * decks)] as number[];
  const N = 52 * decks;
  const r: BaccaratCounts = {
    decks, total: 0n, banker: 0n, player: 0n, tie: 0n,
    bankerWin3Card7: 0n, playerWin3Card8: 0n, bankerWinWith6: 0n,
    tieByTotal: Array(10).fill(0n),
  };
  const c = counts.slice();
  let left = N;
  const take = (v: number) => { const w = BigInt(c[v]); c[v]--; left--; return w; };
  const put = (v: number) => { c[v]++; left++; };
  const record = (w: bigint, pt: number, bt: number, pCards: number, bCards: number) => {
    // extend every outcome to the common 6-card permutation denominator
    let ext = 1n;
    let rem = left;
    for (let k = pCards + bCards; k < 6; k++) { ext *= BigInt(rem); rem--; }
    const W = w * ext;
    r.total += W;
    if (pt > bt) {
      r.player += W;
      if (pCards === 3 && pt === 8) r.playerWin3Card8 += W;
    } else if (bt > pt) {
      r.banker += W;
      if (bCards === 3 && bt === 7) r.bankerWin3Card7 += W;
      if (bt === 6) r.bankerWinWith6 += W;
    } else {
      r.tie += W;
      r.tieByTotal[pt] += W;
    }
  };
  for (let p1 = 0; p1 < 10; p1++) {
    if (!c[p1]) continue;
    const w1 = take(p1);
    for (let p2 = 0; p2 < 10; p2++) {
      if (!c[p2]) continue;
      const w2 = take(p2);
      for (let b1 = 0; b1 < 10; b1++) {
        if (!c[b1]) continue;
        const w3 = take(b1);
        for (let b2 = 0; b2 < 10; b2++) {
          if (!c[b2]) continue;
          const w4 = take(b2);
          const w = w1 * w2 * w3 * w4;
          const pt = (p1 + p2) % 10;
          const bt = (b1 + b2) % 10;
          if (pt >= 8 || bt >= 8) {
            record(w, pt, bt, 2, 2);
          } else if (pt <= 5) {
            for (let p3 = 0; p3 < 10; p3++) {
              if (!c[p3]) continue;
              const w5 = take(p3);
              const pf = (pt + p3) % 10;
              if (bankerDraws(bt, p3)) {
                for (let b3 = 0; b3 < 10; b3++) {
                  if (!c[b3]) continue;
                  const w6 = take(b3);
                  record(w * w5 * w6, pf, (bt + b3) % 10, 3, 3);
                  put(b3);
                }
              } else {
                record(w * w5, pf, bt, 3, 2);
              }
              put(p3);
            }
          } else if (bankerDraws(bt, null)) {
            for (let b3 = 0; b3 < 10; b3++) {
              if (!c[b3]) continue;
              const w6 = take(b3);
              record(w * w6, pt, (bt + b3) % 10, 2, 3);
              put(b3);
            }
          } else {
            record(w, pt, bt, 2, 2);
          }
          put(b2);
        }
        put(b1);
      }
      put(p2);
    }
    put(p1);
  }
  if (decks !== 8) cache.set(decks, r);
  return r;
}

export type BaccaratBetId =
  | 'banker' | 'player' | 'tie8' | 'tie9' | 'ezBanker' | 'dragon7' | 'panda8'
  | 'playerPair' | 'super6Banker';

export const BACCARAT_BETS: Record<BaccaratBetId, { zh: string; en: string; payout: string }> = {
  banker: { zh: '莊注（勝出抽佣 5%）', en: 'Banker, 5% commission', payout: '0.95 : 1' },
  player: { zh: '閒注', en: 'Player', payout: '1 : 1' },
  tie8: { zh: '和注（淨派彩 8:1）', en: 'Tie pays 8:1', payout: '8 : 1' },
  tie9: { zh: '和注（淨派彩 9:1）', en: 'Tie pays 9:1', payout: '9 : 1' },
  ezBanker: { zh: 'EZ 免佣莊注（莊三張 7 點勝出時平手）', en: 'EZ Baccarat Banker', payout: '1 : 1' },
  dragon7: { zh: 'Dragon 7 旁注', en: 'Dragon 7 (40:1)', payout: '40 : 1' },
  panda8: { zh: 'Panda 8 旁注', en: 'Panda 8 (25:1)', payout: '25 : 1' },
  playerPair: { zh: '閒對子（前兩張同點數牌面）', en: 'Player Pair (11:1)', payout: '11 : 1' },
  super6Banker: { zh: 'Super 6 免佣莊注（莊 6 點勝出付 1:2）', en: 'Super 6 Banker', payout: '1 : 1 / 0.5 : 1' },
};

export function baccaratOutcomes(bet: BaccaratBetId, decks = 8): Outcome[] {
  const k = enumerateBaccarat(decks);
  const T = k.total;
  const P = (x: bigint) => Q.of(x, T);
  const one = Q.one, minus = Q.of(-1);
  switch (bet) {
    case 'banker':
      return [
        { label: '莊勝（扣 5% 佣金）', p: P(k.banker), net: Q.of(19, 20) },
        { label: '閒勝', p: P(k.player), net: minus },
        { label: '和局（退回）', p: P(k.tie), net: Q.zero },
      ];
    case 'player':
      return [
        { label: '閒勝', p: P(k.player), net: one },
        { label: '莊勝', p: P(k.banker), net: minus },
        { label: '和局（退回）', p: P(k.tie), net: Q.zero },
      ];
    case 'tie8':
    case 'tie9':
      return [
        { label: '和局', p: P(k.tie), net: Q.of(bet === 'tie8' ? 8 : 9) },
        { label: '非和局', p: P(k.banker + k.player), net: minus },
      ];
    case 'ezBanker':
      return [
        { label: '莊勝（非三張 7 點）', p: P(k.banker - k.bankerWin3Card7), net: one },
        { label: '莊三張 7 點勝出（平手退回）', p: P(k.bankerWin3Card7), net: Q.zero },
        { label: '閒勝', p: P(k.player), net: minus },
        { label: '和局（退回）', p: P(k.tie), net: Q.zero },
      ];
    case 'super6Banker':
      return [
        { label: '莊勝（非 6 點）', p: P(k.banker - k.bankerWinWith6), net: one },
        { label: '莊 6 點勝出（付 1:2）', p: P(k.bankerWinWith6), net: Q.of(1, 2) },
        { label: '閒勝', p: P(k.player), net: minus },
        { label: '和局（退回）', p: P(k.tie), net: Q.zero },
      ];
    case 'dragon7':
      return [
        { label: '莊三張 7 點勝出', p: P(k.bankerWin3Card7), net: Q.of(40) },
        { label: '其他', p: P(T - k.bankerWin3Card7), net: minus },
      ];
    case 'panda8':
      return [
        { label: '閒三張 8 點勝出', p: P(k.playerWin3Card8), net: Q.of(25) },
        { label: '其他', p: P(T - k.playerWin3Card8), net: minus },
      ];
    case 'playerPair': {
      // first two Player cards of identical rank (13 ranks, 4·decks each)
      const per = 4 * decks;
      const N = 52 * decks;
      const p = Q.of(13 * per * (per - 1), N * (N - 1));
      return [
        { label: '閒前兩張同牌面', p, net: Q.of(11) },
        { label: '其他', p: Q.one.sub(p), net: minus },
      ];
    }
  }
}
