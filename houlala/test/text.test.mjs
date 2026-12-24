// 字幕文字處理：全形標點、逐字時間、分行、時間對齊、漏聽偵測、同音校正
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const load = (f) => vm.runInThisContext(fs.readFileSync(new URL('../public/app/' + f, import.meta.url), 'utf8'));
load('text.js'); load('talk.js'); globalThis.window = globalThis; globalThis.self = globalThis; load('vendor/pinyin-pro.min.js');
const T = globalThis.HLT, P = globalThis.pinyinPro;
const even = (t, s = 0, d = .2) => [...t].map((c, i) => [c, s + i * d, s + (i + 1) * d]);

test('半形標點改全形，數字與英文中間的保留', () => {
  assert.equal(T.fullPunct('大概是2.5%,對吧?'), '大概是2.5%，對吧？');
  assert.equal(T.fullPunct('1,000 萬 , 到 simonhc.com 看.'), '1,000萬，到simonhc.com看。');
  assert.equal(T.fullPunct('AI agent 很強!!'), 'AI agent很強！');
});
test('跨詞的小數點不會被當成句號', () => {
  const cs = T.toChars([['大概是', 0, .6], ['2', .6, .8], ['.5', .8, 1.1], ['%.', 1.1, 1.3], ['如果', 1.5, 1.9]]);
  assert.deepEqual(T.lines(cs).map((x) => x.text), ['大概是2.5%', '如果']);
  assert.deepEqual(T.lines(T.toChars([['大概是', 0, .6], ['2.', .6, .9], [' 5%。', .9, 1.3]])).map((x) => x.text), ['大概是2.5%']);
});
test('分行：每行最多 14 個字、不把詞切開、句號與逗號不顯示', () => {
  const cs = T.toChars([...even('第一個案例在竹北是一間三房兩廳的中古屋，總價一千兩百八十萬。')]);
  const l = T.lines(cs); assert.ok(l.every((x) => T.wlen(x.cs) <= 14)); assert.equal(l.map((x) => x.text).join(''), '第一個案例在竹北是一間三房兩廳的中古屋總價一千兩百八十萬');
  assert.ok(!l.some((x) => /[，。]$/.test(x.text))); assert.ok(!l.some((x) => /^(古|屋|廳|房)/.test(x.text)));
  assert.equal(l[l.length - 1].p, '。');
  assert.ok(!T.lines(T.toChars(even('從中美洲進口到這個國家的大部分貨物都是免關稅的'))).some((x) => /這個$/.test(x.text)));
});
test('停頓超過半秒就換句；問號保留', () => {
  const l = T.lines(T.toChars([...even('你好嗎？'), ...even('我很好', 3)])); assert.deepEqual(l.map((x) => x.text), ['你好嗎？', '我很好']); assert.ok(l[1].s >= 3);
});
test('文字改過之後時間仍對得上', () => {
  const cs = T.toChars(even('打印機壞了')), n = T.retext(cs, '印表機壞掉了');
  assert.equal(T.plain(n), '印表機壞掉了'); assert.equal(n[n.length - 1].e, cs[cs.length - 1].e);
  for (let i = 1; i < n.length; i++) assert.ok(n[i].s >= n[i - 1].s - 1e-6);
  const same = T.retext(cs, '印表機壞了'); assert.equal(same[4].s, cs[4].s);
});
test('漏聽偵測：一個字被拉長好幾秒而且有人聲', () => {
  const cs = T.toChars([...even('今天的金融動盪，'), ['對', 1.8, 6], ...even('房市有影響', 6)]);
  const h = T.holes(cs, 0, 7, (a, b) => b - a); assert.equal(h.length, 1); assert.equal(cs[h[0].i].c, '對'); assert.equal(h[0].drop, 1);
  assert.equal(T.holes(cs, 0, 7, () => 0).length, 0); // 沒有人聲（停頓）就不算漏聽
});
test('同一段話無限重複時只留一次，正常的疊字不動', () => {
  assert.equal(T.plain(T.unloop(T.toChars(even('我們去看我們去看我們去看我們去看房子')))), '我們去看房子');
  assert.equal(T.plain(T.unloop(T.toChars(even('聊一聊看看房子')))), '聊一聊看看房子');
});
test('同音校正：錯字換回詞庫，常用詞不誤傷', () => {
  const f = T.fixer(P, ['雅雯'], [...T.LEX.house, ...T.LEX.finance]);
  assert.equal(f('公社比大概三成'), '公設比大概三成'); assert.equal(f('菜光非常好'), '採光非常好'); assert.equal(f('七成投期款'), '七成頭期款');
  assert.equal(f('貸款的乘數'), '貸款的成數'); assert.equal(f('金融動蕩'), '金融動盪'); assert.equal(f('我是亞文'), '我是雅雯');
  for (const t of ['他很主動', '想法很成熟', '去看歌劇', '我選這間', '第五組的人', '這是公正的', '準備好了嗎', '我們先走', '主動出擊']) assert.equal(f(t), t);
});
test('坪數：數字後面的平改成坪', () => {
  assert.equal(T.fixPing('一平八十元，三十五平的房子，35平'), '一坪八十元，三十五坪的房子，35坪');
  assert.equal(T.fixPing('十平方公尺，一平均就知道，三平米'), '十平方公尺，一平均就知道，三平米');
});

const subs = (arr) => { let t = 0; return arr.map((x, i) => { const [text, gap = .2] = [].concat(x), p = /[，。]$/.test(text) ? text.slice(-1) : '', tx = text.replace(/[，。]$/, ''), s = t, e = t + tx.length * .2; t = e + gap; return { id: 's' + i, clip: 'a', s, e, text: tx, p }; }); };
test('字幕行合併成完整句：同一句被拆成兩行也接得回來', () => {
  const s = T.sentences(subs(['如果你手上有一筆錢，', '現在到底該不該買房？', ['大家好，', .3], '我是主持人。']));
  assert.deepEqual(s.map((x) => x.text), ['如果你手上有一筆錢，現在到底該不該買房？', '大家好，我是主持人。']); assert.equal(s[0].subs.length, 2);
});
test('標題只用逐字稿說過的話、最多 14 個字、不拿開場白和請訂閱當標題', () => {
  const list = ['大家好，我是火辣辣的主持人。', '利率上升的時候，現金流比房價更重要。', '現在的房貸利率，大概是2.5%。', '第三個重點是貸款的成數。', '記得按讚、訂閱、開啟小鈴鐺。'], all = list.join('');
  const t = T.titles(T.sentences(subs(list)), T.LEX.finance); assert.ok(t.length >= 1 && t.length <= 3); assert.equal(t[0], '現金流比房價更重要');
  for (const x of t) { assert.ok(all.includes(x), x); assert.ok([...x].length <= 14); assert.ok(!/大家好|訂閱|主持人/.test(x)); }
  assert.deepEqual(T.titles([], []), []);
  assert.equal(T.titles(T.sentences(subs(['最近的金融動盪對房市有什麼影響？'])), T.LEX.finance)[0], '金融動盪對房市有什麼影響？'); // 太長的問句留後半段，不可以用「的」開頭
  assert.equal(T.titles(T.sentences(subs([['我朋友上個月剛買的房子總價1580萬。', .3], '值得買嗎？'])), T.LEX.house).filter((t) => /^[的了]/.test(t)).length, 0);
  assert.equal(T.titles(T.sentences(subs([['竹北三房總價1580萬。', .3], '值得買嗎？', '大家好，今天帶你來看這間。'])), T.LEX.house)[0], '總價1580萬，值得買嗎？');
});
test('主題判斷：財經口播不會套成房產開箱，拿不準就用知識口播', () => {
  assert.equal(T.topic('最近的金融動盪對房市有什麼影響，利率上升，房貸和現金流，竹北三房兩廳的中古屋，租金報酬率'), 'finance');
  assert.equal(T.topic('一進門就是客廳，旁邊是廚房和中島，主臥採光好，公設比三成，管理費一坪八十元'), 'house');
  assert.equal(T.topic('今天想跟你聊聊怎麼跟小孩溝通'), 'talk'); assert.equal(T.topic(''), 'talk');
});
