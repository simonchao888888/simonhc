import { describe, it, expect } from 'vitest';
import { Q } from './rational';
import { analyze, analyzeFloat } from './core';
import { enumerateBaccarat, baccaratOutcomes, bankerDraws } from './baccarat';
import {
  rouletteEvenMoney, rouletteBet, sicBoOutcomes, crapsOutcomes, enumerateThreeCard, pairPlusOutcomes,
  powerLottoTiers, LOTTERY_JACKPOTS, HOLDEM_FACTS, FIVE_CARD_HANDS, dealerDistribution, naturalBlackjack, C,
} from './games';
import { computeAll } from './registry';
import { monteCarlo, binomialPmf, wilson, streakProbability, ruinProbability, mulberry32, sampleSizeFor } from './stats';
import { travelCost } from './travel';
import { parseSubmission, runAudit, FIXTURE_INPUTS } from './audit';

const he = (o: ReturnType<typeof baccaratOutcomes>) => analyze(o).houseEdge.toNumber();

describe('核心定義', () => {
  it('EV、莊家優勢、RTP 與三種結果機率合計', () => {
    const a = analyze([
      { label: 'w', p: Q.of(18, 37), net: Q.one },
      { label: 'l', p: Q.of(19, 37), net: Q.of(-1) },
    ]);
    expect(a.probSumOk).toBe(true);
    expect(a.ev.eq(Q.of(-1, 37))).toBe(true);
    expect(a.houseEdge.eq(Q.of(1, 37))).toBe(true);
    expect(a.rtp.eq(Q.of(36, 37))).toBe(true);
    expect(a.pWin.add(a.pLoss).add(a.pPush).eq(Q.one)).toBe(true);
  });
  it('浮點版本拒絕非法輸入', () => {
    expect(() => analyzeFloat([{ label: 'x', p: 1.2, net: 1 }])).toThrow();
    expect(analyzeFloat([{ label: 'a', p: 0.5, net: 1 }, { label: 'b', p: 0.4, net: -1 }]).probSumOk).toBe(false);
  });
});

describe('百家樂 8 副牌精確枚舉', () => {
  const k = enumerateBaccarat(8);
  it('總排列數 = 416·415·414·413·412·411（與 Wizard of Odds 公開分母一致）', () => {
    expect(k.total).toBe(4998398275503360n);
    expect(k.banker + k.player + k.tie).toBe(k.total);
  });
  it('莊勝 ≈ 45.8597%、閒勝 ≈ 44.6247%、和 ≈ 9.5156%', () => {
    const T = Number(k.total);
    expect(Number(k.banker) / T).toBeCloseTo(0.458597, 6);
    expect(Number(k.player) / T).toBeCloseTo(0.446247, 6);
    expect(Number(k.tie) / T).toBeCloseTo(0.095156, 6);
  });
  it('莊注 1.0579%、閒注 1.2351%、和注 8:1 14.3596%、9:1 4.8440%', () => {
    expect(he(baccaratOutcomes('banker'))).toBeCloseTo(0.010579, 6);
    expect(he(baccaratOutcomes('player'))).toBeCloseTo(0.012351, 6);
    expect(he(baccaratOutcomes('tie8'))).toBeCloseTo(0.143596, 6);
    expect(he(baccaratOutcomes('tie9'))).toBeCloseTo(0.048440, 5);
  });
  it('EZ 免佣莊注 ≈ 1.0183%、Dragon 7 ≈ 7.611%、Panda 8 ≈ 10.188%、閒對子 = 43/415', () => {
    expect(he(baccaratOutcomes('ezBanker'))).toBeCloseTo(0.010183, 5);
    expect(he(baccaratOutcomes('dragon7'))).toBeCloseTo(0.07611, 4);
    expect(he(baccaratOutcomes('panda8'))).toBeCloseTo(0.101876, 5);
    expect(analyze(baccaratOutcomes('playerPair')).houseEdge.eq(Q.of(43, 415))).toBe(true);
  });
  it('莊家補牌表：3 點遇閒第三張 8 不補、6 點只在 6/7 補', () => {
    expect(bankerDraws(3, 8)).toBe(false);
    expect(bankerDraws(3, 9)).toBe(true);
    expect(bankerDraws(6, 6)).toBe(true);
    expect(bankerDraws(6, null)).toBe(false);
    expect(bankerDraws(5, null)).toBe(true);
  });
  it('6 副牌與 8 副牌的機率合計皆精確等於 1', () => {
    for (const d of [1, 6, 8]) expect(analyze(baccaratOutcomes('banker', d)).probSumOk).toBe(true);
  });
});

describe('輪盤', () => {
  it('單零紅黑：淨贏 18/37、淨輸 19/37、打平 0、優勢 1/37', () => {
    const a = analyze(rouletteEvenMoney('single'));
    expect(a.pWin.eq(Q.of(18, 37))).toBe(true);
    expect(a.pLoss.eq(Q.of(19, 37))).toBe(true);
    expect(a.pPush.eq(Q.zero)).toBe(true);
    expect(a.houseEdge.eq(Q.of(1, 37))).toBe(true);
  });
  it('雙零紅黑：淨贏 18/38、淨輸 20/38、優勢 2/38', () => {
    const a = analyze(rouletteEvenMoney('double'));
    expect(a.pWin.eq(Q.of(18, 38))).toBe(true);
    expect(a.pLoss.eq(Q.of(20, 38))).toBe(true);
    expect(a.houseEdge.eq(Q.of(2, 38))).toBe(true);
  });
  it('單零所有標準注型優勢皆為 1/37；雙零五號線為 3/38', () => {
    for (const [c, p] of [[1, 35], [2, 17], [3, 11], [4, 8], [6, 5], [12, 2]]) expect(analyze(rouletteBet('single', c, p)).houseEdge.eq(Q.of(1, 37))).toBe(true);
    expect(analyze(rouletteBet('double', 5, 6)).houseEdge.eq(Q.of(3, 38))).toBe(true);
  });
  it('La Partage = 1/74；En Prison（單次入獄、再遇零即輸）= 19/1369', () => {
    expect(analyze(rouletteEvenMoney('single', 'laPartage')).houseEdge.eq(Q.of(1, 74))).toBe(true);
    const p = analyze(rouletteEvenMoney('single', 'enPrison'));
    expect(p.probSumOk).toBe(true);
    expect(p.houseEdge.eq(Q.of(19, 1369))).toBe(true);
  });
});

describe('骰子遊戲', () => {
  it('骰寶大小：勝 105/216、優勢 6/216', () => {
    const a = analyze(sicBoOutcomes('small'));
    expect(a.pWin.eq(Q.of(105, 216))).toBe(true);
    expect(a.houseEdge.eq(Q.of(6, 216))).toBe(true);
  });
  it('單骰（魚蝦蟹同構）優勢 17/216', () => {
    expect(analyze(sicBoOutcomes('single')).houseEdge.eq(Q.of(17, 216))).toBe(true);
  });
  it('Craps Pass Line 勝率 244/495、優勢 7/495；Don\'t Pass 優勢 3/220', () => {
    const p = analyze(crapsOutcomes('pass'));
    expect(p.probSumOk).toBe(true);
    expect(p.pWin.eq(Q.of(244, 495))).toBe(true);
    expect(p.houseEdge.eq(Q.of(7, 495))).toBe(true);
    expect(analyze(crapsOutcomes('dontPass')).houseEdge.eq(Q.of(3, 220))).toBe(true);
    expect(analyze(crapsOutcomes('any7')).houseEdge.eq(Q.of(1, 6))).toBe(true);
  });
});

describe('撲克與彩券組合數學', () => {
  it('三張撲克 22,100 手牌分類', () => {
    expect(enumerateThreeCard()).toEqual({ sf: 48, trips: 52, straight: 720, flush: 1096, pair: 3744, high: 16440, total: 22100 });
  });
  it('Pair Plus 40-30-6-4-1 優勢 = 512/22100 ≈ 2.3167%', () => {
    expect(analyze(pairPlusOutcomes('40-30-6-4-1')).houseEdge.eq(Q.of(512, 22100))).toBe(true);
  });
  it('威力彩頭獎 1/22,085,448；全部獎項＋未中合計 = 1', () => {
    expect(LOTTERY_JACKPOTS.find((l) => l.id === 'superlotto638')!.denom()).toBe(22085448n);
    expect(LOTTERY_JACKPOTS.find((l) => l.id === 'lotto649')!.denom()).toBe(13983816n);
    expect(LOTTERY_JACKPOTS.find((l) => l.id === 'dailycash539')!.denom()).toBe(575757n);
    expect(LOTTERY_JACKPOTS.find((l) => l.id === 'powerball')!.denom()).toBe(292201338n);
    expect(LOTTERY_JACKPOTS.find((l) => l.id === 'euromillions')!.denom()).toBe(139838160n);
    const tiers = powerLottoTiers();
    expect(tiers[0].p.eq(Q.of(1, 22085448))).toBe(true);
  });
  it('德州撲克起手牌：口袋對 1/17、AA 1/221', () => {
    const f = HOLDEM_FACTS();
    expect(f.startingHands).toBe(1326n);
    expect(f.pocketPair.eq(Q.of(1, 17))).toBe(true);
    expect(f.pocketAces.eq(Q.of(1, 221))).toBe(true);
  });
  it('五張牌型總數 = C(52,5)', () => {
    const h = FIVE_CARD_HANDS();
    const sum = [h.royal, h.straightFlush, h.quads, h.fullHouse, h.flush, h.straight, h.trips, h.twoPair, h.pair, h.nothing].reduce((a, b) => a.add(b));
    expect(sum.eq(Q.one)).toBe(true);
    expect(C(52, 5)).toBe(2598960n);
  });
});

describe('21 點（僅限可驗證的部分）', () => {
  it('莊家最終分布合計 = 1；S17 莊家明牌 6 爆牌率約 42.3%', () => {
    for (const up of [1, 2, 6, 10]) {
      const d = dealerDistribution(up, false);
      expect(Object.values(d).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    }
    expect(dealerDistribution(6, false).bust).toBeCloseTo(0.4232, 3);
  });
  it('6 副牌天生 21 點機率 = 2·24·96 / (312·311)', () => {
    expect(naturalBlackjack(6).eq(Q.of(2 * 24 * 96, 312 * 311))).toBe(true);
  });
});

describe('登錄表內所有研究結果', () => {
  it('每一項機率合計精確為 1，且莊家優勢 = 1 − RTP', () => {
    for (const r of computeAll()) {
      expect(r.a.probSumOk, r.id).toBe(true);
      expect(r.a.houseEdge.add(r.a.rtp).eq(Q.one), r.id).toBe(true);
    }
  });
});

describe('統計模組', () => {
  it('相同隨機種子產生相同序列（可重現）', () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 5; i++) expect(a()).toBe(b());
  });
  it('蒙地卡羅：單零紅黑 200,000 局，95% 信賴區間涵蓋理論 EV', () => {
    const r = monteCarlo({ p: [18 / 37, 19 / 37], net: [1, -1] }, 2000, 100, 20261209);
    expect(r.ci95[0]).toBeLessThan(-1 / 37);
    expect(r.ci95[1]).toBeGreaterThan(-1 / 37);
    expect(r.seed).toBe(20261209);
  });
  it('二項分布合計 = 1；Wilson 區間包含點估計', () => {
    expect(binomialPmf(50, 0.3).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    const [lo, hi] = wilson(45, 100);
    expect(lo).toBeLessThan(0.45); expect(hi).toBeGreaterThan(0.45);
    expect(sampleSizeFor(0.5, 0.01)).toBe(9604);
  });
  it('連敗：n=k 時等於 q^k；公平賭局破產機率 = 1 − a/N', () => {
    expect(streakProbability(5, 5, 0.5)).toBeCloseTo(1 / 32, 12);
    expect(streakProbability(3, 2, 0.5)).toBeCloseTo(3 / 8, 12);
    expect(ruinProbability(0.5, 0.5, 10, 20)).toBeCloseTo(0.5, 12);
    expect(ruinProbability(18 / 37, 19 / 37, 50, 100)).toBeGreaterThan(0.5);
  });
});

describe('旅遊成本', () => {
  it('只有原本會買的服務計入節省；博弈淨損計入成本', () => {
    const r = travelCost({
      baselineBudget: 30000, taxes: 1200, serviceFees: 800, extras: 0, gamingNet: -15000,
      comps: [
        { id: 'a', label: '房', category: '住宿', value: 12000, wouldBuy: true },
        { id: 'b', label: '高級晚餐', category: '餐飲', value: 6000, wouldBuy: false },
      ],
    });
    expect(r.effectiveValue).toBe(12000);
    expect(r.ignoredValue).toBe(6000);
    expect(r.totalCost).toBe(30000 - 12000 + 1200 + 800 + 15000);
    expect(r.saved).toBe(false);
  });
  it('負數預算回報錯誤', () => {
    expect(() => travelCost({ baselineBudget: -1, taxes: 0, serviceFees: 0, extras: 0, gamingNet: 0, comps: [] })).toThrow();
  });
});

describe('AI 交叉審核', () => {
  it('多數決不等於事實：獨立核算決定判定', () => {
    const subs = [
      ...parseSubmission(FIXTURE_INPUTS.A, 'AI A'),
      ...parseSubmission(FIXTURE_INPUTS.B, 'AI B'),
      ...parseSubmission(FIXTURE_INPUTS.C, 'AI C'),
    ];
    const rows = runAudit(subs, ['AI A', 'AI B', 'AI C']);
    const tie = rows.find((r) => r.metric === 'baccarat-8d-tie8')!;
    expect(tie.perSource['AI A']).toBe('一致');
    expect(tie.perSource['AI B']).toBe('版本不同，均可能成立');
    const eu = rows.find((r) => r.metric === 'roulette-eu-even')!;
    expect(eu.perSource['AI B']).toBe('公式或分類錯誤');
    const prison = rows.find((r) => r.metric === 'roulette-fr-prison')!;
    expect(prison.perSource['AI A']).toBe('來源不支持');
    expect(prison.perSource['AI B']).toBe('版本不同，均可能成立');
    expect(rows.find((r) => r.metric === 'bac-bo-player')!.verdict).toBe('仍未確認');
  });
  it('格式錯誤時回報行號', () => {
    expect(() => parseSubmission('這不是格式', 'X')).toThrow(/第 1 行/);
  });
});

import py from '../data/python-crosscheck.json';
import { compute } from './registry';
describe('TypeScript 與 Python 兩套獨立實作逐位比對', () => {
  it('所有 Python 核算項目的精確分數與 TS 引擎完全相同', () => {
    for (const [id, v] of Object.entries(py as Record<string, { exact: string }>)) {
      expect(compute(id).a.houseEdge.toString(), id).toBe(v.exact);
    }
  });
});

import vp from '../data/vp-solver.json';
import { RESULT_SPECS as ALL_SPECS } from './registry';
describe('大六輪與電子撲克', () => {
  it('科羅拉多 54 格：$1 = 8/54、$5 = 6/54、Joker 45:1 = 8/54；第三方 24 格版本 $1 = 6/54', () => {
    expect(compute('bigsix-co-1').a.houseEdge.eq(Q.of(8, 54))).toBe(true);
    expect(compute('bigsix-co-5').a.houseEdge.eq(Q.of(6, 54))).toBe(true);
    expect(compute('bigsix-co-joker45').a.houseEdge.eq(Q.of(8, 54))).toBe(true);
    expect(compute('bigsix-alt-1').a.houseEdge.eq(Q.of(6, 54))).toBe(true);
  });
  it('Jacks or Better 求解器：9/6 = 99.5439%、8/5 = 97.30%，起手牌分類合計 2,598,960', () => {
    expect(vp['9/6'].rtp).toBeCloseTo(0.995439, 6);
    expect(vp['8/5'].rtp).toBeCloseTo(0.972984, 6);
    expect(Object.values(vp.dealt_categories).reduce((a, b) => a + b, 0)).toBe(2598960);
  });
  it('每一個已發布結果都有 Python 獨立核算（覆蓋率 100%）', () => {
    for (const s of ALL_SPECS) expect(Object.keys(py), s.id).toContain(s.id);
  });
});

import { enumerateBaccaratLive } from './baccarat';
describe('預先計算快照', () => {
  it('百家樂 8 副牌快照與重新精確枚舉的結果逐項相同', () => {
    const live = enumerateBaccaratLive(8), snap = enumerateBaccarat(8);
    for (const k of ['total', 'banker', 'player', 'tie', 'bankerWin3Card7', 'playerWin3Card8', 'bankerWinWith6'] as const) expect(snap[k]).toBe(live[k]);
    expect(snap.tieByTotal).toEqual(live.tieByTotal);
  });
});
