// 白話內容的數字填入器（V4.1）
// 白話文、問答、辭典與課程裡的研究數字一律寫成佔位符，執行時從統一研究資料庫（research-db）取值，
// 三種閱讀深度因此共用同一份數據，不會各自寫死不同的機率或期望值。
//   {{he:研究ID}}       莊家優勢（預設 2 位小數，可寫 {{he:id:4}}）
//   {{rtp:研究ID}} {{win:研究ID}} {{loss:研究ID}} {{push:研究ID}}
//   {{back100:研究ID}}  每 100 元理論平均回收多少元
//   {{lose100:研究ID}}  每 100 元理論平均損失多少元
//   {{sd:研究ID}}       單局標準差
//   {{comb:n:k}}        組合數 C(n,k)，含千分位
import { researchRows, type ResearchRow } from '../data/research-db';

let byId: Map<string, ResearchRow> | null = null;
export const row = (id: string) => {
  if (!byId) byId = new Map(researchRows().filter((r) => r.formal).map((r) => [r.id, r]));
  return byId.get(id);
};

export function comb(n: number, k: number) {
  let r = 1n;
  for (let i = 0; i < k; i++) r = (r * BigInt(n - i)) / BigInt(i + 1);
  return r;
}
const pct = (x: number | null, d: number) => (x === null ? '仍未確認' : `${(x * 100).toFixed(d)}%`);
export const BAD = '【資料錯誤】';

export function fill(text: string): string {
  return text.replace(/\{\{(\w+):([^}:]+)(?::([^}]+))?\}\}/g, (_m, k: string, a: string, b?: string) => {
    if (k === 'comb') return comb(Number(a), Number(b)).toLocaleString('en-US');
    const r = row(a);
    if (!r) return BAD;
    const d = b ? Number(b) : 2;
    switch (k) {
      case 'he': return pct(r.he, d);
      case 'rtp': return pct(r.rtp, d);
      case 'win': return pct(r.pWin, d);
      case 'loss': return pct(r.pLoss, d);
      case 'push': return pct(r.pPush, d);
      case 'back100': return r.rtp === null ? BAD : (r.rtp * 100).toFixed(d);
      case 'lose100': return r.he === null ? BAD : (r.he * 100).toFixed(d);
      case 'sd': return r.sd === null ? BAD : r.sd.toFixed(d);
      default: return BAD;
    }
  });
}

/** 文字中所有佔位符（測試用） */
export const placeholders = (text: string) => [...text.matchAll(/\{\{[^}]+\}\}/g)].map((m) => m[0]);
