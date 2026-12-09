// 產生百家樂 8 副牌精確枚舉的整數結果快照（瀏覽器載入時直接使用，避免在手機上重算約百萬次 BigInt 運算）。
// engine.test.ts 會重新枚舉並比對快照，快照過期時測試失敗。執行：npx vite-node scripts/gen-precomputed.ts
import { writeFileSync } from 'node:fs';
import { enumerateBaccaratLive } from '../src/engine/baccarat';
import { blackjackOutcomesLive, toSnapshot } from '../src/engine/blackjack';
const k = enumerateBaccaratLive(8);
const out = Object.fromEntries(Object.entries(k).map(([key, v]) => [key, Array.isArray(v) ? v.map(String) : typeof v === 'bigint' ? String(v) : v]));
writeFileSync('src/data/baccarat-8d.json', JSON.stringify(out, null, 1) + '\n');
console.log('baccarat-8d.json', out.total);
const bj = { s17: toSnapshot(blackjackOutcomesLive('s17')), h17: toSnapshot(blackjackOutcomesLive('h17')) };
writeFileSync('src/data/blackjack-inf.json', JSON.stringify(bj, null, 1) + '\n');
console.log('blackjack-inf.json', bj.s17.length, bj.h17.length);
