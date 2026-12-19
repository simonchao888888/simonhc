// 21 點無限副牌精確模型（TypeScript 實作；python/blackjack_inf.py 為獨立的第二套實作）
// 規則：無限副牌、莊家偷看底牌、天生 21 點 3:2、任意兩張可加倍、可分牌一次（不可再分）、分牌後可加倍、
// 分 A 每手只補一張、不可投降、不買保險；S17／H17 兩個版本。玩家每個決策都以精確分數選擇期望值最高的行動。
import { Q, qsum } from './rational';
import type { Outcome } from './core';

const CARD_P: Q[] = [Q.zero, ...Array.from({ length: 10 }, (_, i) => (i === 9 ? Q.of(4, 13) : Q.of(1, 13)))]; // index 1..10
const RANKS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
type DFinal = 17 | 18 | 19 | 20 | 21 | 0; // 0 = 爆牌
const FINALS: DFinal[] = [17, 18, 19, 20, 21, 0];
const total = (hard: number, ace: boolean) => (ace && hard + 10 <= 21 ? hard + 10 : hard);

/** 莊家結果分布：以「狀態機率表」逐步推進，直到所有狀態都停牌或爆牌。 */
function dealer(up: number, h17: boolean) {
  const fin = new Map<DFinal, Q>(FINALS.map((f) => [f, Q.zero]));
  let bj = Q.zero;
  type S = { hard: number; ace: boolean; cards: number; p: Q };
  let live: S[] = [{ hard: up, ace: up === 1, cards: 1, p: Q.one }];
  while (live.length) {
    const next = new Map<string, S>();
    for (const s of live) for (const c of RANKS) {
      const hard = s.hard + c, ace = s.ace || c === 1, cards = s.cards + 1, p = s.p.mul(CARD_P[c]);
      const t = total(hard, ace), soft = ace && hard + 10 <= 21;
      if (cards === 2 && t === 21) { bj = bj.add(p); continue; }
      if (hard > 21) { fin.set(0, fin.get(0)!.add(p)); continue; }
      if (t >= 18 || (t === 17 && !(soft && h17))) { fin.set(t as DFinal, fin.get(t as DFinal)!.add(p)); continue; }
      const key = `${hard}|${ace}`; // 兩張以上之後，張數不再影響規則
      const prev = next.get(key);
      next.set(key, prev ? { ...prev, p: prev.p.add(p) } : { hard, ace, cards, p });
    }
    live = [...next.values()];
  }
  return { fin, bj };
}

/** 單一莊家明牌下的玩家分析。 */
function againstUpcard(up: number, h17: boolean) {
  const { fin, bj } = dealer(up, h17);
  const noBj = Q.one.sub(bj);
  const cond = new Map<DFinal, Q>(FINALS.map((f) => [f, fin.get(f)!.div(noBj)]));
  const res = (t: number, d: DFinal) => (d === 0 || t > d ? 1 : t === d ? 0 : -1);
  const standCache = new Map<number, Q>();
  const stand = (t: number) => {
    let v = standCache.get(t);
    if (!v) { v = qsum(FINALS.map((d) => cond.get(d)!.mul(Q.of(res(t, d))))); standCache.set(t, v); }
    return v;
  };
  // 只能停／要牌的最佳值（由高點數往低點數計算）
  const hitMemo = new Map<string, { v: Q; hit: boolean }>();
  const play = (hard: number, ace: boolean): { v: Q; hit: boolean } => {
    if (hard > 21) return { v: Q.of(-1), hit: false };
    const key = `${hard}|${ace}`;
    const m = hitMemo.get(key);
    if (m) return m;
    const t = total(hard, ace);
    const s = stand(t);
    let r = { v: s, hit: false };
    if (t < 21) {
      const h = qsum(RANKS.map((c) => CARD_P[c].mul(play(hard + c, ace || c === 1).v)));
      if (h.sub(s).n > 0n) r = { v: h, hit: true };
    }
    hitMemo.set(key, r);
    return r;
  };
  const dbl = (hard: number, ace: boolean) =>
    qsum(RANKS.map((c) => CARD_P[c].mul(hard + c > 21 ? Q.of(-1) : stand(total(hard + c, ace || c === 1))))).mul(Q.of(2));

  // 每手的「最終狀態」分布：key = `${點數或 B}x${倍數}`
  type Dist = Map<string, Q>;
  const put = (m: Dist, k: string, p: Q) => m.set(k, (m.get(k) ?? Q.zero).add(p));
  const finishHit = (hard: number, ace: boolean, p: Q, out: Dist) => {
    if (hard > 21) return put(out, 'Bx1', p);
    if (!play(hard, ace).hit) return put(out, `${total(hard, ace)}x1`, p);
    for (const c of RANKS) finishHit(hard + c, ace || c === 1, p.mul(CARD_P[c]), out);
  };
  const decide = (hard: number, ace: boolean) => {
    const t = total(hard, ace);
    const opts: { a: 'S' | 'H' | 'D'; v: Q }[] = [{ a: 'S', v: stand(t) }];
    if (t < 21) { opts.push({ a: 'H', v: play(hard, ace).v }); opts.push({ a: 'D', v: dbl(hard, ace) }); }
    let best = opts[0];
    for (const o of opts.slice(1)) if (o.v.sub(best.v).n > 0n) best = o;
    const dist: Dist = new Map();
    if (best.a === 'S') put(dist, `${t}x1`, Q.one);
    else if (best.a === 'H') for (const c of RANKS) finishHit(hard + c, ace || c === 1, CARD_P[c], dist);
    else for (const c of RANKS) put(dist, hard + c > 21 ? 'Bx2' : `${total(hard + c, ace || c === 1)}x2`, CARD_P[c]);
    return { ev: best.v, dist };
  };
  const netVs = (dist: Dist, d: DFinal) => {
    const out = new Map<string, Q>();
    for (const [k, p] of dist) {
      const [t, x] = k.split('x');
      const m = Number(x);
      const n = t === 'B' ? -m : m * res(Number(t), d);
      out.set(String(n), (out.get(String(n)) ?? Q.zero).add(p));
    }
    return out;
  };
  const splitOne = (v: number) => {
    let ev = Q.zero;
    const dist: Dist = new Map();
    for (const c of RANKS) {
      const hard = v + c, ace = v === 1 || c === 1;
      if (v === 1) { ev = ev.add(CARD_P[c].mul(stand(total(hard, ace)))); put(dist, `${total(hard, ace)}x1`, CARD_P[c]); continue; }
      const r = decide(hard, ace);
      ev = ev.add(CARD_P[c].mul(r.ev));
      for (const [k, p] of r.dist) put(dist, k, CARD_P[c].mul(p));
    }
    return { ev, dist };
  };

  const net = new Map<string, Q>(); // 淨損益（字串，以 1/2 為單位） -> 機率
  const add = (k: string, p: Q) => net.set(k, (net.get(k) ?? Q.zero).add(p));
  const pPlayerBj = CARD_P[1].mul(CARD_P[10]).mul(Q.of(2));
  add('0', bj.mul(pPlayerBj));
  add('-1', bj.mul(Q.one.sub(pPlayerBj)));
  for (const c1 of RANKS) for (const c2 of RANKS) {
    const p = noBj.mul(CARD_P[c1]).mul(CARD_P[c2]);
    if ((c1 === 1 && c2 === 10) || (c1 === 10 && c2 === 1)) { add('3/2', p); continue; }
    const base = decide(c1 + c2, c1 === 1 || c2 === 1);
    if (c1 === c2) {
      const sp = splitOne(c1);
      if (sp.ev.mul(Q.of(2)).sub(base.ev).n > 0n) {
        for (const d of FINALS) {
          const one = [...netVs(sp.dist, d)];
          for (const [a, pa] of one) for (const [b, pb] of one) add(String(Number(a) + Number(b)), p.mul(cond.get(d)!).mul(pa).mul(pb));
        }
        continue;
      }
    }
    for (const d of FINALS) for (const [n, pn] of netVs(base.dist, d)) add(n, p.mul(cond.get(d)!).mul(pn));
  }
  return net;
}

export type BlackjackVariant = 's17' | 'h17';

/** 完整一局（每初始下注 1 單位）的淨損益分布，精確分數。 */
export function blackjackOutcomesLive(v: BlackjackVariant): Outcome[] {
  const all = new Map<string, Q>();
  for (const up of RANKS) for (const [k, p] of againstUpcard(up, v === 'h17')) all.set(k, (all.get(k) ?? Q.zero).add(CARD_P[up].mul(p)));
  const toQ = (k: string) => (k === '3/2' ? Q.of(3, 2) : Q.of(Number(k)));
  return [...all.entries()]
    .sort((a, b) => toQ(a[0]).toNumber() - toQ(b[0]).toNumber())
    .map(([k, p]) => ({ label: k === '3/2' ? '天生 21 點（淨 +1.5）' : `淨 ${Number(k) > 0 ? '+' : ''}${k}`, p, net: toQ(k) }));
}

/** 快照格式：每個結果的 [淨損益, 機率分子, 機率分母]。 */
export type BjSnapshot = Record<BlackjackVariant, [string, string, string][]>;
export const toSnapshot = (o: Outcome[]) => o.map((x) => [x.net.toString(), x.p.n.toString(), x.p.d.toString()] as [string, string, string]);
export const fromSnapshot = (s: [string, string, string][]): Outcome[] =>
  s.map(([n, pn, pd]) => {
    const [a, b] = n.split('/');
    const net = b ? Q.of(BigInt(a), BigInt(b)) : Q.of(BigInt(a));
    return { label: n === '3/2' ? '天生 21 點（淨 +1.5）' : `淨 ${net.n > 0n ? '+' : ''}${n}`, p: Q.of(BigInt(pn), BigInt(pd)), net };
  });
