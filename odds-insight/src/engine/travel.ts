// 真實旅遊成本核算。核心原則：只有「原本就會購買」的服務，才計入有效節省價值；
// 免費住宿 ≠ 免費旅遊；不提供任何「為了取得優惠需要追加多少博弈支出」的反推。

export interface CompItem { id: string; label: string; category: '住宿' | '餐飲' | '交通' | '其他'; value: number; wouldBuy: boolean }
export interface TravelInput {
  baselineBudget: number; // 不使用任何優惠、原本計畫的一般付費旅遊總預算
  comps: CompItem[];
  gamingNet: number; // 已發生的博弈淨損益（贏為正、輸為負）
  taxes: number;
  serviceFees: number;
  extras: number; // 為配合優惠而產生的額外支出（改航班、多住一晚等）
}
export interface TravelResult {
  faceValue: number;
  effectiveValue: number;
  ignoredValue: number;
  totalCost: number;
  diffVsBaseline: number; // 負數 = 比一般付費旅遊省
  saved: boolean;
  breakdown: { label: string; value: number }[];
  warnings: string[];
}

export function travelCost(i: TravelInput): TravelResult {
  const nums: [string, number][] = [['原本旅遊預算', i.baselineBudget], ['稅金', i.taxes], ['服務費', i.serviceFees], ['額外支出', i.extras], ['博弈淨損益', i.gamingNet]];
  for (const [k, v] of nums) if (!Number.isFinite(v)) throw new Error(`「${k}」不是有效數字`);
  for (const [k, v] of nums.slice(0, 4)) if (v < 0) throw new Error(`「${k}」不可為負數`);
  for (const c of i.comps) if (!Number.isFinite(c.value) || c.value < 0) throw new Error(`優惠「${c.label}」的價值需為 0 以上的數字`);

  const faceValue = i.comps.reduce((s, c) => s + c.value, 0);
  const effectiveValue = Math.min(i.baselineBudget, i.comps.filter((c) => c.wouldBuy).reduce((s, c) => s + c.value, 0));
  const ignoredValue = faceValue - effectiveValue;
  const gamingLoss = Math.max(0, -i.gamingNet);
  const gamingWin = Math.max(0, i.gamingNet);
  const totalCost = i.baselineBudget - effectiveValue + i.taxes + i.serviceFees + i.extras + gamingLoss - gamingWin;
  const diff = totalCost - i.baselineBudget;
  const warnings: string[] = [];
  if (ignoredValue > 0) warnings.push(`有 ${ignoredValue.toLocaleString()} 元的「面額價值」不是你原本就會購買的服務，未計入節省。`);
  if (gamingWin > 0) warnings.push('本次博弈為淨贏，但單次結果不代表期望值；長期平均結果由莊家優勢決定。');
  if (gamingLoss > effectiveValue && effectiveValue > 0) warnings.push('博弈淨損已超過優惠的有效價值，這趟旅行比一般付費旅遊更貴。');
  return {
    faceValue, effectiveValue, ignoredValue, totalCost, diffVsBaseline: diff, saved: diff < 0,
    breakdown: [
      { label: '付費部分（預算 − 有效優惠）', value: i.baselineBudget - effectiveValue },
      { label: '稅金', value: i.taxes },
      { label: '服務費', value: i.serviceFees },
      { label: '額外支出', value: i.extras },
      { label: '博弈淨損', value: gamingLoss },
    ],
    warnings,
  };
}
