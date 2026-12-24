/* /api/analyze 的輸出清理：固定格式、行號轉 0 起、標題長度與數字 */
import test from 'node:test'; import assert from 'node:assert/strict'; import { clean, parseJson, outText, handleAnalyze, TEMPLATES, MOODS } from '../src/analyze.js';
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
// ---------- 兩個模型怎麼輪流 ----------
const GLM = 'glm-4.7-flash', GEMMA = 'gemma-4-26b-a4b-it', wait = (ms) => new Promise((r) => setTimeout(r, ms)), good = () => ({ response: { titles: ['竹北三房1580萬值得買嗎？'], hook: 1, turn: [], end: 4, template: 'house', mood: '溫馨', keys: ['1:1580萬'] }, usage: { prompt_tokens: 1000, completion_tokens: 100 } });
async function call(run, busy = 'x') {
  const asked = [], q = (sql) => ({ bind: () => q(sql), run: async () => ({ meta: { changes: 1 } }), first: async () => ({ v: busy }), all: async () => ({ results: [] }) }), env = { DB: { prepare: q, batch: async () => [] }, AI: { run: (m) => { asked.push(m.split('/').pop()); return run(asked.at(-1)); } } }, t = Date.now(), err = console.error; console.error = () => {};
  try { return { ...(await handleAnalyze(new Request('https://x/', { method: 'POST', body: JSON.stringify({ job: 'abcdefgh12', lines: L }) }), env, '1.1.1.1', (d, s = 200) => ({ d, s }), (m, s = 400) => ({ d: { error: m }, s }))), asked, ms: Date.now() - t }; } finally { console.error = err; }
}
test('平常只問第一個模型，用實際用量記帳', async () => { const r = await call(async () => good()); assert.equal(r.s, 200); assert.deepEqual(r.asked, [GLM, GLM]); assert.equal(r.d.neu, 18.3); assert.equal(r.d.titles.length, 1); });
test('第一個模型失敗或回傳看不懂的內容：馬上換第二個', async () => {
  for (const bad of [async () => { throw new Error('下架'); }, async () => ({ response: '抱歉，我不知道' })]) { const r = await call((m) => (m === GLM ? bad() : Promise.resolve(good()))); assert.equal(r.s, 200); assert.ok(r.ms < 500); assert.equal(r.asked.filter((x) => x === GEMMA).length, 2); }
});
test('都失敗：回報沒有結果；額度用完：說明是額度', async () => {
  const a = await call(async () => { throw new Error('x'); }); assert.equal(a.s, 502); assert.equal(a.asked.length, 4); const b = await call(async () => { throw new Error('you have used up your daily free allocation of 10,000 neurons'); }); assert.equal(b.s, 429); assert.equal(b.d.quota, 'site'); assert.equal(b.asked.length, 2);
});
test('第一個模型排隊太久：約 2.6 秒後同時問第二個，先好先用；還沒回答的照上限記帳', async () => {
  const r = await call(async (m) => { if (m === GLM) await wait(6000); return good(); }); assert.equal(r.s, 200); assert.ok(r.ms > 2500 && r.ms < 4000, r.ms + ' 毫秒'); assert.deepEqual(r.asked, [GLM, GLM, GEMMA, GEMMA]); assert.ok(r.d.neu > 2 * (9091 * 1000 + 27273 * 100) / 1e6 + 15, '有把等不到的那兩次算進去：' + r.d.neu);
});
test('十分鐘內有變慢過：一開始就兩個一起問，先好先用', async () => {
  const r = await call(async (m) => { await wait(m === GLM ? 5000 : 300); return good(); }); assert.equal(r.s, 200); assert.ok(r.ms < 1000, r.ms + ' 毫秒'); assert.deepEqual(r.d.by, [2, 2]); assert.equal(r.asked.length, 4);
  const a = await call(async (m) => { await wait(m === GLM ? 300 : 3000); return good(); }); assert.deepEqual(a.d.by, [1, 1]); assert.ok(a.ms < 1000); const f = await call(async (m) => { if (m === GEMMA) throw new Error('壞了'); await wait(200); return good(); }); assert.equal(f.s, 200);
  const T = Date.now; Date.now = () => T() + 700e3; try { const n = await call(async () => good()); assert.equal(n.asked.length, 2); } finally { Date.now = T; } // 十分鐘後恢復只問一個
});
test('別台主機剛記下變慢的時間：也會一起問', async () => { const T = Date.now, now = T() + 2000e3; Date.now = () => now; try { const r = await call(async () => good(), String(now - 60e3)); assert.equal(r.asked.length, 4); const n = await call(async () => good(), String(now - 700e3)); assert.equal(n.asked.length, 2); } finally { Date.now = T; } });
