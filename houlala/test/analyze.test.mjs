/* /api/analyze 的輸出清理：固定格式、行號轉 0 起、標題長度與數字 */
import test from 'node:test'; import assert from 'node:assert/strict'; import { clean, parseJson, outText, TEMPLATES, MOODS } from '../src/analyze.js';
const L = ['竹北三房，總價1,580萬，值得買嗎？', '公設比大概是34%', '管理費一坪八十元', '自住可以考慮'];
test('外層格式：三種回傳都取得到內容，前後多餘文字與思考內容去掉', () => {
  assert.deepEqual(parseJson(outText({ response: { a: 1 } })), { a: 1 }); assert.deepEqual(parseJson(outText({ choices: [{ message: { content: '<think>想{一下}</think>```json\n{"a":1}\n```' } }] })), { a: 1 }); assert.deepEqual(parseJson(outText({ output: [{ type: 'reasoning', content: [{ text: '{"b":2}' }] }, { type: 'message', content: [{ text: '{"a":1}' }] }] })), { a: 1 }); assert.equal(parseJson('沒有 JSON'), null); assert.equal(parseJson(outText({ choices: [{ message: { content: null } }] })), null);
});
test('行號：模型的第 1 行 → 0；超出範圍、重複、格式不對的丟掉', () => {
  const d = clean({ titles: [], keys: ['1:1580萬', '1:竹北', '2：34%', '9:不存在', 'x', { line: 3, word: '管理費' }], hook: 1, turn: [2, 2, 99, '3'], end: 4, template: 'house', mood: '溫馨' }, L); assert.deepEqual(d.keys, [[0, '1580萬'], [1, '34%'], [2, '管理費']]); assert.equal(d.hook, 0); assert.deepEqual(d.turn, [1, 2]); assert.equal(d.end, 3); assert.deepEqual(d.num, [0, 1, 2]);
});
test('標題：最多 14 個字、最多 3 個，逐字稿沒有的數字不要', () => {
  const d = clean({ titles: ['1. 竹北三房1580萬值得買嗎？', '竹北三房1280萬買得到', '「公設比34%算高嗎」', '這個標題實在是太長了所以不應該出現在畫面上', '自住可以考慮', '管理費一坪八十元'] }, L); assert.deepEqual(d.titles, ['竹北三房1580萬值得買嗎？', '公設比34%算高嗎', '自住可以考慮']);
});
test('模板與情緒只接受固定選項', () => { const d = clean({ template: '<script>', mood: '亂寫' }, L); assert.equal(d.template, ''); assert.equal(d.mood, ''); assert.equal(TEMPLATES.length, 8); assert.equal(MOODS.length, 11); assert.equal(clean(null, L), null); });
