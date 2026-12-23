/* 自動包裝的純計算：標題驗證、重點詞、推近、音效上限、音樂降低、限幅、安全區 */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
for (const f of ['asr-audio.js', 'text.js', 'talk.js', 'takes.js', 'pack.js']) vm.runInThisContext(fs.readFileSync(new URL('../public/app/' + f, import.meta.url), 'utf8'), { filename: f });
const { HLT, HLK } = globalThis, L = ['竹北三房，總價1580萬，值得買嗎？', '大家好，今天帶你來看這間', '在高鐵特區的預售屋', '公設比大概是34%', '不過缺點是假日車子比較多', '管理費一坪八十元', '一個月要兩千八', '如果是自住，我覺得可以考慮', '如果是投資，我建議再等一等', '記得按讚訂閱，開啟小鈴鐺'], sent = [0, 1, 1, 2, 3, 4, 4, 5, 6, 7];

test('數字：阿拉伯數字與中文數字換算成同一個值；「一定」「第一」不算數字', () => {
  const v = (t) => HLK.nums(t).map((x) => x.v); assert.deepEqual(v('總價1,580萬'), [15800000]); assert.deepEqual(v('一千五百八十萬'), [15800000]); assert.deepEqual(v('利率2.5%'), [2.5]); assert.deepEqual(v('百分之二點五'), [2.5]); assert.deepEqual(v('三萬兩千元'), [32000]); assert.deepEqual(v('一個月要兩千八'), [2800]); assert.deepEqual(HLK.numSpans('租金是三萬兩千元').map(([a, b]) => '租金是三萬兩千元'.slice(a, b)), ['三萬兩千元']);
  assert.deepEqual(v('一定要注意'), []); assert.deepEqual(v('三個步驟'), [3]); assert.deepEqual(v('兩成'), [2]);
});
test('標題：最多 14 個字，數字、名詞都要出自逐字稿，而且來自同一段', () => {
  const ok = (t) => HLK.titleOk(t, L); assert.ok(ok('竹北三房1580萬值得買嗎')); 
  assert.ok(!ok('竹北三房1280萬值得買嗎'), '數字不同'); assert.ok(!ok('新竹三房值得買嗎'), '沒說過新竹'); assert.ok(!ok('竹北三房明年會大漲'), '沒說過大漲'); assert.ok(!ok('竹北三房總價一千五百八十萬到底值得買嗎'), '超過 14 個字'); assert.ok(!ok('為什麼你一定要知道'), '沒有內容的標題');
});
test('標題：不合格的雲端標題用規則版補滿 3 個', () => {
  const t = HLK.pickTitles(['竹北三房1580萬，值得買嗎？', '新竹房價要崩盤了', '投資建議再等一等！'], L, ['總價1580萬，值得買嗎？', '管理費一坪八十元', '公設比大概是34%']); assert.equal(t.length, 3); assert.ok(!t.join().includes('崩盤')); assert.ok(t[0].startsWith('竹北三房'));
});
test('重點詞：必須是原句裡有的字、每句最多一個、數字補上單位', () => {
  const k = HLK.checkKeys([[0, '1580'], [0, '竹北'], [3, '34'], [4, '漲價'], [2, '公設比'], [5, '八十'], [6, '兩千八'], [7, '我們'], [8, '投資']], L, sent); const m = Object.fromEntries(k.map((x) => [x.i, x.w]));
  assert.equal(m[0], '1580萬'); assert.equal(m[3], '34%'); assert.equal(m[4], undefined); assert.equal(m[5], '八十元'); assert.equal(m[6], undefined, '同一句已經有重點詞'); assert.equal(m[7], undefined); assert.equal(m[8], '投資');
  assert.equal(HLK.mark(L[0], k[0]), '竹北三房，總價*1580萬*，值得買嗎？'); assert.equal(HLK.mark('總價*很高*', { a: 0, b: 2 }), '總價*很高*', '使用者自己標的不動');
});
test('沒有雲端結果：規則版也有標題、重點詞、開場、結論', () => {
  const r = HLK.analyze(null, { lines: L, sent, titles: ['總價1580萬，值得買嗎？'], lex: HLT.LEX.house }); assert.equal(r.src, 'rule'); assert.ok(r.keys.length >= 3); assert.equal(r.hook, 0); assert.ok(r.num.includes(3)); assert.equal(r.end, 8, '結論不算按讚訂閱那句');
  for (const k of r.keys) assert.ok(L[k.i].includes(k.w)); assert.equal(new Set(r.keys.map((k) => sent[k.i])).size, r.keys.length);
});
test('推近：剪接點輪流 1.0、1.08、1.15，間隔至少 2 秒，開場 3 秒慢慢推近', () => {
  const p = HLK.zoomPlan({ cuts: [1, 2.5, 3, 5, 5.5, 9, 14, 14.5, 17], dur: 20, mode: 'cut' }); assert.deepEqual(p[0], { t: 0, z: 1, to: 1.08, d: 3 }); const t = p.map((x) => x.t); for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] >= 2 - 1e-6, String(t)); assert.deepEqual(p.slice(1).map((x) => x.z), [1.15, 1, 1.08, 1.15, 1]);
  assert.ok(Math.abs(HLK.zoomAt(p, 0) - 1) < 1e-6); assert.ok(HLK.zoomAt(p, 1) > 1.03); assert.equal(HLK.zoomAt(p, 2.5), 1.15);
  const q = HLK.zoomPlan({ cuts: [], sents: [2, 4, 6, 8, 10, 12, 14], dur: 16, mode: 'talk', hook: false }); assert.deepEqual(q.map((x) => x.t), [0, 6, 12]); assert.deepEqual(HLK.zoomPlan({ cuts: [3, 6], dur: 9, mode: 'none', hook: false }), []);
  const low = HLK.zoomPlan({ cuts: [3, 6], dur: 9, mode: 'cut', lv: 'low', hook: false }); assert.deepEqual(low.map((x) => +x.z.toFixed(3)), [1, 1.04, 1.075]);
});
test('推近：以臉為中心，頭頂不會被切掉，畫面不露邊', () => {
  for (const f of [{ x: .5, y: .3, w: .3, h: .2 }, { x: .2, y: .12, w: .25, h: .2 }, { x: .85, y: .5, w: .3, h: .3 }, { x: .5, y: .1, w: .4, h: .2 }]) for (const z of [1.08, 1.15, 1.21]) {
    const r = { x: 0, y: 0, w: 1080, h: 1920 }, o = HLK.zoomRect(r, z, f, 1080, 1920); assert.ok(o.x <= .001 && o.y <= .001 && o.x + o.w >= 1079.99 && o.y + o.h >= 1919.99, '露邊'); const head = Math.max(0, (f.y - f.h * .95) * 1920), seen = -o.y / o.h * 1920; assert.ok(seen <= head + .5, `頭頂在 ${head}，畫面從 ${seen} 開始`);
    if (f.x > .3 && f.x < .7) assert.ok(Math.abs(o.x + f.x * o.w - f.x * 1080) < 1, '臉的左右位置不動');
  }
});
test('音效：任何 10 秒內最多 2 個，開場與轉折優先，避開手動音效', () => {
  const ev = [[.05, 'hook']]; for (let t = 1; t < 60; t += 1.3) ev.push([t, t % 5 < 1.3 ? 'num' : 'key']); ev.push([12, 'turn'], [31, 'turn']); const p = HLK.sfxPlan(ev, { busy: [40], dur: 60 }), t = p.map((x) => x[0]);
  for (let i = 0; i + 2 < t.length; i++) assert.ok(t[i + 2] - t[i] >= 10, String(t)); assert.ok(p.some((x) => x[1] === 'hook')); assert.equal(p.filter((x) => x[1] === 'turn').length, 2); assert.ok(!t.some((x) => Math.abs(x - 40) < .6)); assert.ok(p.length >= 9);
  const low = HLK.sfxPlan(ev, { lv: 'low', dur: 60 }).map((x) => x[0]); for (let i = 0; i + 1 < low.length; i++) assert.ok(low[i + 1] - low[i] >= 10);
});
test('音樂：說話時降 12 dB，短停頓不忽大忽小，說完平順回升', () => {
  const p = HLK.duckPlan([[1, 3], [3.4, 6], [10, 12]]), v = (t) => 20 * Math.log10(HLK.curve(p, t)); assert.ok(Math.abs(v(1) + 12) < .01); assert.ok(Math.abs(v(3.2) + 12) < .01, '短停頓不回升'); assert.ok(Math.abs(v(6.2) + 12) < .01); assert.ok(Math.abs(v(8)) < .01); assert.ok(v(6.7) > -12 && v(6.7) < 0); assert.ok(Math.abs(v(10) + 12) < .01);
  let mx = 0; for (let t = 0; t < 14; t += .01) mx = Math.max(mx, Math.abs(HLK.curve(p, t + .01) - HLK.curve(p, t))); assert.ok(mx < .05, '沒有突然跳動 ' + mx); const m = HLK.mulCurve(p, [[0, .5], [12, .5], [14, 0]]); assert.ok(Math.abs(HLK.curve(m, 8) - .5) < 1e-6 && HLK.curve(m, 14) === 0);
});
test('限幅：不超過 −1 dB，沒超過時完全不動，跨段落連續', () => {
  const sr = 48000, mk = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i / sr)), a = mk(sr, (t) => .5 * Math.sin(6.28 * 220 * t)), keep = a.slice(), st = {}; HLK.limiter(st, [a, a.slice()], sr); assert.deepEqual(a, keep);
  const b = mk(sr, (t) => (.5 + 1.1 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (t - .3) / .4))), 2)) * Math.sin(6.28 * 220 * t)), low = HLK.limiter(st, [b], sr); assert.ok(Math.max(...b.map(Math.abs)) <= .8901); assert.ok(low < .6); let j = 0; for (let i = 1; i < b.length; i++) j = Math.max(j, Math.abs(b[i] - b[i - 1])); assert.ok(j < .1, '沒有爆音 ' + j);
});
test('人聲響度：小聲的放大、太大聲的降低，都到同一個大小', () => {
  const sr = 16000, mk = (g) => Float32Array.from({ length: sr * 6 }, (_, i) => (i / sr % 2 < 1.5 ? g * Math.sin(6.28 * 200 * i / sr) : 0)), r = [[0, 6]], db = (x) => x.rms + 20 * Math.log10(x.gain); const a = HLK.loud(mk(.08), r), b = HLK.loud(mk(.5), r); assert.ok(Math.abs(db(a) + 18) < .2, String(db(a))); assert.ok(Math.abs(db(b) - Math.max(-18, b.rms - 6)) < .2); assert.equal(HLK.loud(mk(0), r).gain, 1);
});
test('安全區：標題與字幕上下界避開三個平台', () => {
  for (const k of Object.keys(HLK.SAFE)) { assert.ok(HLK.AVOID.top >= HLK.SAFE[k].top); assert.ok(HLK.AVOID.bottom >= HLK.SAFE[k].bottom); assert.ok(.5 + HLK.AVOID.sub / 2 <= 1 - HLK.SAFE[k].col + .001); assert.ok(.5 + HLK.AVOID.title / 2 <= 1 - HLK.SAFE[k].side + .01); }
  assert.ok(HLK.fitY(1900, 200, 1920) + 100 <= 1920 * .65); assert.ok(HLK.fitY(10, 200, 1920) - 100 >= 1920 * .15); assert.equal(HLK.fitY(900, 200, 1920), 900);
});
test('小數點不會拆成兩行：「2.」停一下「5%」', () => {
  const w = [...'利率大概是2.'].map((c, i) => ({ c, s: i * .2, e: i * .2 + .2, p: '' })); w.push({ c: '5', s: 2.4, e: 2.8, p: '' }, { c: '%', s: 2.8, e: 3, p: '。' }); assert.deepEqual(HLT.lines(w).map((x) => x.text), ['利率大概是2.5%']);
});
