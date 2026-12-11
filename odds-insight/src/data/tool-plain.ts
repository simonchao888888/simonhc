// V4.1 數學實驗室人性化：問題式名稱與六步驟流程
// 1 提出問題 → 2 先猜答案 → 3 動手做虛擬實驗 → 4 真實計算結果 → 5 為什麼 → 6 完整公式（ToolShell）
// 「真實計算結果」由程式即時計算，不寫死；測試會確認正確選項與計算結果一致。
import { row } from '../lib/plain';

export interface ToolPlain {
  title: string; question: string; options: string[];
  /** 依計算結果回傳正確選項索引與結果說明 */
  solve: () => { answer: number; result: string };
  why: string; tryThis: string;
}

/** 常態近似：Φ(z) */
const phi = (z: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp((-z * z) / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
/** n 局中至少出現一次「連輸 k 局」的精確機率（動態規劃） */
export function streakProb(n: number, k: number, q: number) {
  let dp = new Array(k).fill(0); dp[0] = 1; let hit = 0;
  for (let i = 0; i < n; i++) {
    const nx = new Array(k).fill(0);
    for (let j = 0; j < k; j++) { if (!dp[j]) continue; nx[0] += dp[j] * (1 - q); if (j + 1 === k) hit += dp[j] * q; else nx[j + 1] += dp[j] * q; }
    dp = nx;
  }
  return hit;
}
const wilson = (p: number, n: number) => { const z = 1.96, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d; return [c - h, c + h]; };

export const TOOL_PLAIN: Record<string, ToolPlain> = {
  'monte-carlo': { title: '讓電腦實驗一萬次', question: '1,000 位虛擬玩家，每人押百家樂莊注 1,000 局（每局 1 單位）。最後有多少比例的人是贏錢的？',
    options: ['幾乎沒有人（少於 5%）', '大約三分之一', '大約一半', '大多數（超過 70%）'],
    solve: () => { const r = row('baccarat-8d-banker')!; const n = 1000, mu = -r.he! * n, sd = r.sd! * Math.sqrt(n); const p = 1 - phi(-mu / sd); const ans = p < 0.05 ? 0 : p < 0.42 ? 1 : p < 0.6 ? 2 : 3; return { answer: ans, result: `以研究資料庫的莊家優勢與標準差計算（常態近似），約 ${(p * 100).toFixed(0)}% 的玩家在 1,000 局後是贏錢的；平均每人約 ${mu.toFixed(1)} 單位。` }; },
    why: '負期望值不代表每個人都輸：1,000 局的起伏（約 ±30 單位）比平均損失（約 10 單位）大，所以仍有約三分之一的人短期贏錢。但局數越多，贏錢的比例會越來越低。',
    tryThis: '在下方把局數調大，觀察「贏錢玩家比例」怎麼變化。' },
  ev: { title: '勝率高就會賺錢嗎？', question: '一個遊戲勝率 90%：贏一次拿 100 元，輸一次賠 1,000 元。長期平均每次是賺還是賠？',
    options: ['平均每次賺 90 元', '平均每次賺 10 元', '平均每次賠 10 元', '不賺不賠'],
    solve: () => { const ev = 0.9 * 100 - 0.1 * 1000; return { answer: ev < 0 ? 2 : 1, result: `0.9 × 100 − 0.1 × 1,000 = ${ev} 元：平均每次賠 ${Math.abs(ev)} 元。` }; },
    why: '贏的次數多，但每次贏得少；輸的次數少，但一次輸很多。長期結果由「機率 × 金額」的總和決定。',
    tryThis: '在下方載入任何一個遊戲，或自己輸入機率與淨損益，看看期望值。' },
  rtp: { title: '每 100 元平均能回收多少？', question: '一台 RTP 96% 的虛擬機台。帶 1,000 元、每次下注 10 元、總共玩 500 次，理論上平均會損失多少？',
    options: ['40 元', '200 元', '960 元', '不會損失'],
    solve: () => { const loss = 10 * 500 * (1 - 0.96); return { answer: 1, result: `累計投入 = 10 × 500 = 5,000 元；理論平均損失 = 5,000 × 4% = ${loss} 元。` }; },
    why: 'RTP 以「累計投入」計算。同一筆 1,000 元反覆下注 500 次，累計投入是 5,000 元，所以理論損失是 200 元，不是 40 元；實際結果還會有很大起伏。',
    tryThis: '在下方調整機台的命中率，觀察 RTP 相同時，結果起伏有什麼不同。' },
  confidence: { title: '做多少次實驗，結果才比較可信？', question: '一個遊戲真實勝率 50%。你只觀察 100 局，看到的勝率在 95% 的情況下會落在多寬的範圍？',
    options: ['49%–51%', '45%–55%', '大約 40%–60%', '0%–100%'],
    solve: () => { const [a, b] = wilson(0.5, 100); return { answer: 2, result: `Wilson 95% 區間：${(a * 100).toFixed(1)}%–${(b * 100).toFixed(1)}%。` }; },
    why: '樣本很小時，隨機起伏很大。100 局看到 58% 或 42% 的勝率都很正常，無法證明任何方法有效。',
    tryThis: '在下方把局數改成 10,000，看看範圍縮小多少。' },
  streak: { title: '連輸十次，到底有多罕見？', question: '每局輸的機率 50%，連續玩 1,000 局。至少出現一次「連輸 10 局」的機率大約是？',
    options: ['幾乎不可能（少於 1%）', '大約 5%', '大約 40%', '超過 90%'],
    solve: () => { const p = streakProb(1000, 10, 0.5); const ans = p < 0.01 ? 0 : p < 0.15 ? 1 : p < 0.7 ? 2 : 3; return { answer: ans, result: `精確計算（動態規劃）：${(p * 100).toFixed(1)}%。` }; },
    why: '單看某 10 局全輸只有 1/1,024，但 1,000 局裡有將近 1,000 個「起點」，其中任何一段都可能連輸，所以機率比直覺高很多。',
    tryThis: '下方工具預設的單局淨輸機率是 51.35%（歐式輪盤紅黑注）。把它改成 50%、總局數 1,000、連輸長度 10，就能驗證上面的答案；再改回 51.35% 看看差多少。' },
  'travel-cost': { title: '免費住宿，真的讓你省錢了嗎？', question: '你拿到價值 5,000 元的免費住宿，但為此已經輸了 8,000 元，另外付了 1,000 元費用。和原本直接訂房相比？',
    options: ['省了 5,000 元', '剛好打平', '多付了 4,000 元', '多付了 9,000 元'],
    solve: () => { const extra = 8000 + 1000 - 5000; return { answer: 2, result: `8,000 + 1,000 − 5,000 = ${extra.toLocaleString()} 元：多付了 ${extra.toLocaleString()} 元。` }; },
    why: '免費住宿只抵銷了你原本會付的房價；為了取得它而發生的損失與費用，都要算進旅行成本。',
    tryThis: '在下方輸入你自己的情境，只把「原本就會買」的優惠算成節省。' },
};
