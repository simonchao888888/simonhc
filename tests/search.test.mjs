// 搜尋測試：node tests/search.test.mjs（中文、英文、縮寫、別名）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { terms, matches } from '../src/lib/pi-search.mjs';
const rd = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const T = rd('../src/data/passive_income/taxonomy.json'), C = rd('../src/data/passive_income/candidates.json'), E = Object.fromEntries(rd('../src/data/passive_income/entries.json').map((e) => [e.id, e]));
const catName = Object.fromEntries((T.cats || []).map((c) => [c.id, c.name]));
const items = C.map((c) => ({ id: c.id, entry: c.entry, name: c.name, en: c.en, cat: c.cat20, nature: c.nature, sum: (c.entry && E[c.entry]?.summary) || c.how || '' }));
const search = (q) => { const t = terms(q, T.synonyms); return items.filter((x) => matches(x, t, catName, {})).map((x) => x.entry || x.id); };
const CASES = [
  ['FCN', 'fixed-coupon-note'], ['fcn', 'fixed-coupon-note'], ['固定配息', 'fixed-coupon-note'], ['結構型商品', 'principal-protected-note'], ['Fixed Coupon Note', 'fixed-coupon-note'],
  ['Sell Put', 'cash-secured-put'], ['賣出賣權', 'cash-secured-put'], ['Covered Call', 'covered-call'], ['備兌', 'covered-call'],
  ['股票收租', 'stock-lending'], ['借券', 'stock-lending'], ['遊艇出租', 'yacht-charter'], ['GPU出租', 'gpu-compute-rental'], ['GPU', 'gpu-compute-rental'], ['算力', 'gpu-compute-rental'],
  ['ELN', 'equity-linked-note'], ['RCN', 'equity-linked-note'], ['Autocall', 'autocallable-note'], ['雪球', 'autocallable-note'], ['雙元貨幣', 'dual-currency-investment'], ['DCI', 'dual-currency-investment'],
  ['房子收租', 'whole-unit-rental'], ['二房東', 'sublease-master'], ['REITs', 'reits'], ['自助洗衣', 'self-laundry'], ['設備融資租賃', 'equipment-finance-lease'], ['private credit', 'private-credit'],
];
let fail = [];
for (const [q, id] of CASES) if (!search(q).includes(id)) fail.push(`${q} → 找不到 ${id}`);
assert.deepEqual(fail, [], fail.join('\n'));
assert.equal(search('').length, items.length);
console.log(`search: ok（${CASES.length} 個查詢）`);
