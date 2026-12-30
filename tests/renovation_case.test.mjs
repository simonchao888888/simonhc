// 案例頁版型：多行文字轉清單、沒有資料就不出現空框、內容一律跳脫。node --test tests/renovation_case.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { text, caseHtml, heroPair, compare, bySeen } from '../src/lib/reno-case.mjs';
const img = (p, w) => `/x/${p.id}-${w}.webp`, ph = (id, kind, room = '客廳') => ({ id, kind, room, alt: '', w: 1200, h: 800 });
const base = { slug: 'a', title: '測試', goal: '一句話', photos: [ph('1', 'before'), ph('2', 'after')] };
test('工項一行一項；冒號結尾的行當小標', () => {
  assert.equal(text('防水\n水管', true), '<ul class="bl"><li>防水</li><li>水管</li></ul>');
  assert.equal(text('看得出來的：\n・牆面\n地板', true), '<p class="pre">看得出來的：</p><ul class="bl"><li>牆面</li><li>地板</li></ul>');
  assert.equal(text('只有一行', true), '<p class="pre">只有一行</p>');
});
test('一般文字照原本換行，只有「・」「- 」開頭才排成清單', () => {
  assert.equal(text('第一行\n第二行'), '<p class="pre">第一行\n第二行</p>');
  assert.equal(text('說明\n- 門窗\n-5% 不算'), '<p class="pre">說明</p><ul class="bl"><li>門窗</li></ul><p class="pre">-5% 不算</p>');
  assert.equal(text(null), ''); assert.equal(text('\n\n'), '');
});
test('多行文字也會跳脫', () => { assert.ok(!text('・<img src=x onerror=1>\n<script>').includes('<img') && !text('<script>').includes('<script')); });
test('沒有基本資料就不出現空框；有才出現', () => {
  assert.ok(!caseHtml(base, { img }).includes('基本資料')); assert.ok(caseHtml({ ...base, district: '竹北市' }, { img }).includes('基本資料'));
});
test('沒有的數字不顯示、不補 0', () => { const t = caseHtml(base, { img }); for (const k of ['投入', '月租', '花了多少', '結果', '萬元']) assert.ok(!t.includes(k), k); });
test('首圖立刻解碼，其他圖延後', () => { const t = caseHtml({ ...base, photos: [...base.photos, ph('3', 'during')] }, { img }); assert.equal((t.match(/decoding="sync"/g) || []).length, 2); assert.equal((t.match(/decoding="async"/g) || []).length, 1); });
test('首屏用看得出差別的那一組：同角度前後照 → 同角度施工中和完工後 → 並排', () => {
  const k = [ph('1', 'before', '廚房'), ph('2', 'after', '廚房')], l = [ph('3', 'during'), ph('4', 'after')];
  assert.equal(heroPair({ ...base, photos: [...k, ...l] }).room, '廚房');
  const p = heroPair({ ...base, split_rooms: ['廚房'], photos: [...k, ...l] }), t = compare(p, img); assert.equal(p.room, '客廳'); assert.ok(t.includes('施工中') && !t.includes('改造前'));
  const s = heroPair({ ...base, split_rooms: ['廚房'], photos: k }); assert.ok(s.split && compare(s, img).includes('class="ab"'));
});
test('案例頁：同角度的施工中和完工後可以拖曳；角度不同就照順序排', () => {
  const L = [ph('1', 'before', '廚房'), ph('2', 'after', '廚房'), ph('3', 'during'), ph('4', 'after'), ph('5', 'during', '臥室'), ph('6', 'after', '臥室')], n = (c) => (caseHtml(c, { img }).match(/class="cmp"/g) || []).length;
  assert.equal(n({ ...base, split_rooms: ['廚房'], photos: L }), 2); assert.equal(n({ ...base, split_rooms: ['廚房', '臥室'], photos: L }), 1);
});
test('整件都沒有改造前的照片：用施工中和完工後，標籤照實寫施工中；指定封面也找得到', () => {
  const L = [ph('1', 'during', '餐廳'), ph('2', 'after', '餐廳'), ph('3', 'during'), ph('4', 'after'), ph('5', 'after')], m = heroPair({ ...base, photos: L }), t = caseHtml({ ...base, photos: L }, { img });
  assert.deepEqual([m.room, m.before.id, m.after.id], ['餐廳', '1', '2']); assert.ok(t.includes('施工中') && !t.includes('改造前</span>'));
  const k = heroPair({ ...base, photos: L, cover: '5' }); assert.deepEqual([k.room, k.before.id, k.after.id], ['客廳', '3', '5']);
  assert.equal(heroPair({ ...base, photos: [...L, ph('6', 'before', '廚房'), ph('7', 'after', '廚房')] }).room, '廚房'); assert.equal(heroPair({ ...base, photos: [ph('8', 'after')] }), null);
});
test('案例順序：看得到改造前後的最前面，再來是有改造前照片的，最後是只有施工中的；同一級照原本順序，不改到原陣列', () => {
  const mid = [ph('1', 'during'), ph('2', 'after')], c = (slug, photos, o = {}) => ({ ...base, slug, photos, ...o });
  const L = [c('中1', mid), c('有前', [ph('3', 'before', '陽台'), ...mid]), c('中2', mid), c('前後1', [ph('4', 'before'), ph('5', 'after')]), c('沒照片', undefined), c('前後2', [ph('6', 'before'), ...mid])];
  assert.deepEqual(bySeen(L).map((x) => x.slug), ['前後1', '前後2', '有前', '中1', '中2', '沒照片']); assert.equal(L[0].slug, '中1');
});
