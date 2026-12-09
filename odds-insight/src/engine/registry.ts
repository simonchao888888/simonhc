// 研究結果登錄表：所有在網站上顯示的數學結果都由此即時計算，不在 UI 內寫死。
import { analyze, type Outcome, type BetAnalysis } from './core';
import { baccaratOutcomes, type BaccaratBetId } from './baccarat';
import { rouletteBet, rouletteEvenMoney, sicBoOutcomes, crapsOutcomes, pairPlusOutcomes, bigSixOutcomes, BIG_SIX_CO } from './games';

export type Method = 'exact-enumeration' | 'closed-form' | 'simulation' | 'third-party';

export interface ResultSpec {
  id: string;
  gameSlug: string;
  bet: string;
  ruleVersion: string;
  denominator: string;
  method: Method;
  build: () => Outcome[];
}

const bac = (id: BaccaratBetId, label: string, version = '8 副牌・美國麻州規則（205 CMR 147）抽牌表'): ResultSpec => ({
  id: `baccarat-8d-${id}`, gameSlug: 'baccarat', bet: label, ruleVersion: version,
  denominator: '每一局（含和局退回）的初始下注 1 單位', method: 'exact-enumeration', build: () => baccaratOutcomes(id, 8),
});

export const RESULT_SPECS: ResultSpec[] = [
  bac('banker', '莊注（抽佣 5%）'),
  bac('player', '閒注'),
  bac('tie8', '和注 8:1'),
  bac('tie9', '和注 9:1', '8 副牌・和局淨派彩 9:1 版本'),
  bac('ezBanker', 'EZ 免佣莊注', '8 副牌・EZ Baccarat（莊三張 7 點平手）'),
  bac('dragon7', 'Dragon 7（40:1）', '8 副牌・EZ Baccarat 旁注'),
  bac('panda8', 'Panda 8（25:1）', '8 副牌・EZ Baccarat 旁注'),
  bac('playerPair', '閒對子（11:1）', '8 副牌・前兩張同牌面'),
  { id: 'roulette-eu-even', gameSlug: 'roulette', bet: '紅／黑（1:1）', ruleVersion: '歐式單零・遇零全輸', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => rouletteEvenMoney('single') },
  { id: 'roulette-eu-straight', gameSlug: 'roulette', bet: '單號（35:1）', ruleVersion: '歐式單零', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => rouletteBet('single', 1, 35) },
  { id: 'roulette-fr-partage', gameSlug: 'roulette', bet: '紅／黑（La Partage）', ruleVersion: '法式單零・遇零退半', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => rouletteEvenMoney('single', 'laPartage') },
  { id: 'roulette-fr-prison', gameSlug: 'roulette', bet: '紅／黑（En Prison）', ruleVersion: '法式單零・單次入獄、再遇零即輸', denominator: '每筆初始下注 1 單位（可能跨兩轉）', method: 'closed-form', build: () => rouletteEvenMoney('single', 'enPrison') },
  { id: 'roulette-us-even', gameSlug: 'roulette', bet: '紅／黑（1:1）', ruleVersion: '美式雙零・遇零全輸', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => rouletteEvenMoney('double') },
  { id: 'roulette-us-topline', gameSlug: 'roulette', bet: '五號線 0-00-1-2-3（6:1）', ruleVersion: '美式雙零', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => rouletteBet('double', 5, 6) },
  { id: 'roulette-3z-even', gameSlug: 'roulette', bet: '紅／黑（1:1）', ruleVersion: '三零輪盤・遇零全輸', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => rouletteEvenMoney('triple') },
  ...BIG_SIX_CO.map((s): ResultSpec => ({ id: `bigsix-co-${s.id}`, gameSlug: 'big-six', bet: `${s.zh}（${s.pay}:1）`, ruleVersion: '美國科羅拉多州 Rule 27・54 格（23/15/8/4/2/1/1）', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => bigSixOutcomes(s) })),
  { id: 'bigsix-alt-1', gameSlug: 'big-six', bet: '$1（1:1）', ruleVersion: '常見第三方版本・54 格中 24 格 $1', denominator: '每轉初始下注 1 單位', method: 'closed-form', build: () => bigSixOutcomes({ id: 'alt', zh: '$1', count: 24, pay: 1 }) },
  { id: 'sicbo-small', gameSlug: 'sic-bo', bet: '小（圍骰通殺）', ruleVersion: '3 顆骰・216 種結果', denominator: '每局初始下注 1 單位', method: 'exact-enumeration', build: () => sicBoOutcomes('small') },
  { id: 'sicbo-single', gameSlug: 'sic-bo', bet: '單骰號碼（1/2/3 倍）', ruleVersion: '3 顆骰・216 種結果', denominator: '每局初始下注 1 單位', method: 'exact-enumeration', build: () => sicBoOutcomes('single') },
  { id: 'sicbo-anytriple30', gameSlug: 'sic-bo', bet: '全圍（30:1）', ruleVersion: '示例派彩表（非特定場館）', denominator: '每局初始下注 1 單位', method: 'exact-enumeration', build: () => sicBoOutcomes('anyTriple') },
  { id: 'craps-pass', gameSlug: 'craps', bet: 'Pass Line', ruleVersion: '標準 Craps', denominator: '每筆完整結算的初始下注 1 單位', method: 'closed-form', build: () => crapsOutcomes('pass') },
  { id: 'craps-dontpass', gameSlug: 'craps', bet: "Don't Pass（Bar 12）", ruleVersion: '標準 Craps・12 點平手', denominator: '每筆初始下注 1 單位（含平手）', method: 'closed-form', build: () => crapsOutcomes('dontPass') },
  { id: 'craps-any7', gameSlug: 'craps', bet: 'Any 7（4:1）', ruleVersion: '標準 Craps', denominator: '每擲初始下注 1 單位', method: 'closed-form', build: () => crapsOutcomes('any7') },
  { id: 'tcp-pairplus-40-30-6-4-1', gameSlug: 'three-card-poker', bet: 'Pair Plus', ruleVersion: '派彩表 40-30-6-4-1', denominator: '每局初始下注 1 單位', method: 'exact-enumeration', build: () => pairPlusOutcomes('40-30-6-4-1') },
  { id: 'tcp-pairplus-40-30-6-3-1', gameSlug: 'three-card-poker', bet: 'Pair Plus', ruleVersion: '派彩表 40-30-6-3-1', denominator: '每局初始下注 1 單位', method: 'exact-enumeration', build: () => pairPlusOutcomes('40-30-6-3-1') },
  { id: 'fish-prawn-crab', gameSlug: 'fish-prawn-crab', bet: '單一圖案（1/2/3 倍）', ruleVersion: '3 顆骰・6 種圖案', denominator: '每局初始下注 1 單位', method: 'exact-enumeration', build: () => sicBoOutcomes('single') },
];

export interface ComputedResult extends ResultSpec { a: BetAnalysis; outcomes: Outcome[] }
const memo = new Map<string, ComputedResult>();
export function compute(id: string): ComputedResult {
  const m = memo.get(id);
  if (m) return m;
  const spec = RESULT_SPECS.find((s) => s.id === id);
  if (!spec) throw new Error(`找不到研究結果 ${id}`);
  const outcomes = spec.build();
  const r = { ...spec, outcomes, a: analyze(outcomes) };
  memo.set(id, r);
  return r;
}
export const computeAll = () => RESULT_SPECS.map((s) => compute(s.id));
export const resultsForGame = (slug: string) => RESULT_SPECS.filter((s) => s.gameSlug === slug).map((s) => compute(s.id));
