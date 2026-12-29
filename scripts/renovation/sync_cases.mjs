// 把後台「已發布」的案例同步到網站：node scripts/renovation/sync_cases.mjs [API 網址]
// 只會拿到公開欄位；撤回的案例下次同步就會消失。讀取失敗時保留原檔，不會清空。
import { writeFileSync } from 'node:fs';
const api = process.argv[2] || 'https://finance.simonhc.com', r = await fetch(api + '/api/renovation/cases'); const j = await r.json();
if (!r.ok || !j.ok || !Array.isArray(j.items)) { console.error('讀取失敗，沒有更新'); process.exit(1); }
if (/evidence|private/i.test(JSON.stringify(j.items.map(Object.keys)))) { console.error('含有不該公開的欄位，已中止'); process.exit(1); }
writeFileSync(new URL('../../src/data/renovation/cases.json', import.meta.url), JSON.stringify(j.items, null, 1) + '\n'); console.log(`已同步 ${j.items.length} 件`);
