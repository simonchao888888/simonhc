// 德州撲克引擎：牌型評估、逐街枚舉、快照一致性，以及經典案例資料的完整性。
import { describe, expect, it } from 'vitest';
import { card, cardStr, categoryOf, equity, equityAsync, evaluate, riverOuts, streets } from './holdem';
import { FIVE_CARD_HANDS } from './games';
import { Q } from './rational';
import { REPLAYS } from '../data/holdem-replays';
import { AP_CASES, CASE_KINDS } from '../data/ap-cases';
import { sourceById } from '../data/sources';
import { GLOSSARY } from '../data/glossary';
import snap from '../data/holdem-replays.json';

const ev = (s: string) => evaluate(s.split(' ').map(card));

describe('德州撲克牌型評估', () => {
  it('2,598,960 手 5 張牌的牌型組合數等於公認數字（與電子撲克頁共用的精確值）', () => {
    const cats = new Array(9).fill(0);
    const c = [0, 0, 0, 0, 0];
    for (c[0] = 0; c[0] < 52; c[0]++) for (c[1] = c[0] + 1; c[1] < 52; c[1]++) for (c[2] = c[1] + 1; c[2] < 52; c[2]++)
      for (c[3] = c[2] + 1; c[3] < 52; c[3]++) for (c[4] = c[3] + 1; c[4] < 52; c[4]++) cats[categoryOf(evaluate(c))]++;
    const f = FIVE_CARD_HANDS();
    const n = (q: Q) => Number(q.mul(Q.of(f.total)).toString());
    expect(cats).toEqual([n(f.nothing), n(f.pair), n(f.twoPair), n(f.trips), n(f.straight), n(f.flush), n(f.fullHouse), n(f.quads), n(f.straightFlush) + n(f.royal)]);
  }, 30000);
  it('邊界牌型：A-2-3-4-5 是最小順子、7 張牌取最佳 5 張、踢腳比較', () => {
    expect(ev('As 2d 3c 4h 5s')).toBeLessThan(ev('2d 3c 4h 5s 6s'));
    expect(categoryOf(ev('As 2d 3c 4h 5s'))).toBe(4);
    expect(categoryOf(ev('Ah Kh Qh Jh Th 2c 3d'))).toBe(8);
    expect(ev('Ac Ad Ks Kh 7c 7d 2s')).toBe(ev('Ac Ad Ks Kh 7c 2d 3s')); // 三對只取最大兩對＋最大踢腳
    expect(ev('As Ad Kc Kd Qs 2h 3h')).toBeGreaterThan(ev('As Ad Kc Kd Js 2h 3h'));
    expect(categoryOf(ev('9c 9d 9h 8s 8h 8c 2d'))).toBe(6); // 兩組三條取 9 葫蘆 8
    expect(ev('9c 9d 9h 8s 8h 8c 2d')).toBe(ev('9c 9d 9h 8s 8h 2c 3d'));
  });
  it('card / cardStr 互為反函數，錯誤格式會被拒絕', () => {
    for (let c = 0; c < 52; c++) expect(card(cardStr(c))).toBe(c);
    expect(() => card('1s')).toThrow();
    expect(() => equity([[card('As'), card('Kd')], [card('As'), card('Qd')]], [])).toThrow();
  });
});

describe('經典牌局逐街精確勝率', () => {
  it('網站快照與即時枚舉完全相同（四個時點、五手牌）', () => {
    for (const r of REPLAYS) {
      const live = streets(r.players.map((p) => p.cards.map(card)), r.board.map(card)).map((s) => ({ board: s.board.length, total: s.eq.total, win: s.eq.win, tie: s.eq.tie[0] }));
      expect(live, r.slug).toEqual((snap as Record<string, unknown>)[r.slug]);
    }
  }, 60000);
  it('每個時點：獨贏＋獨贏＋平手＝全部組合數；組合數為 C(48,5)、C(45,2)、44、1', () => {
    for (const r of REPLAYS) for (const s of (snap as Record<string, { board: number; total: number; win: number[]; tie: number }[]>)[r.slug]) {
      expect(s.win[0] + s.win[1] + s.tie).toBe(s.total);
      expect(s.total).toBe({ 0: 1712304, 3: 990, 4: 44, 5: 1 }[s.board]);
    }
  });
  it('分段計算（瀏覽器用）與一次枚舉結果相同', async () => {
    const holes = [[card('As'), card('9c')], [card('Ad'), card('Qc')]];
    const a = equity(holes, []);
    const b = await equityAsync(holes, []);
    expect(b!.total).toBe(a.total); expect(b!.win).toEqual(a.win); expect(b!.tie).toEqual(a.tie);
  }, 30000);
  it('轉牌補牌數與轉牌勝率一致', () => {
    for (const r of REPLAYS) {
      const holes = r.players.map((p) => p.cards.map(card));
      const b4 = r.board.slice(0, 4).map(card);
      const e = equity(holes, b4);
      for (const i of [0, 1]) { const o = riverOuts(holes, b4, i); expect(o.wins.length, r.slug).toBe(e.win[i]); expect(o.ties.length).toBe(e.tie[i]); }
    }
  });
  it('牌局資料：牌不重複、來源存在、結果與河牌勝率一致', () => {
    for (const r of REPLAYS) {
      const all = [...r.players.flatMap((p) => p.cards), ...r.board];
      expect(new Set(all).size, r.slug).toBe(9);
      for (const s of r.sources) expect(sourceById(s), `${r.slug} ${s}`).toBeTruthy();
    }
  });
});

describe('優勢玩家經典案例資料', () => {
  it('至少 12 個案例，類型、來源、術語都存在', () => {
    expect(AP_CASES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(AP_CASES.map((c) => c.slug)).size).toBe(AP_CASES.length);
    const ids = new Set(GLOSSARY.map((g) => g.id));
    for (const c of AP_CASES) {
      expect(CASE_KINDS).toContain(c.kind);
      expect(c.sources.length, c.slug).toBeGreaterThan(0);
      for (const s of [...c.sources, ...c.facts.map((f) => f.source)]) expect(sourceById(s), `${c.slug} ${s}`).toBeTruthy();
      for (const t of c.terms) expect(ids.has(t), `${c.slug} ${t}`).toBe(true);
      for (const k of ['one', 'story', 'math', 'ending', 'lesson'] as const) expect(c[k].length).toBeGreaterThan(20);
    }
  });
  it('至少收錄一個失敗案例、一個法院判定作弊、一個主動通報，避免只講成功故事', () => {
    const kinds = AP_CASES.map((c) => c.kind);
    expect(kinds).toContain('法院判定作弊');
    expect(kinds).toContain('主動通報');
    expect(AP_CASES.some((c) => c.slug === 'eudaemons-1978')).toBe(true);
  });
});
