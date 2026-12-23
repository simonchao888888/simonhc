// 重講、口吃、語助詞偵測：該剪的要剪到，有意義的句子不可以動
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
for (const f of ['asr-audio.js', 'text.js', 'talk.js', 'takes.js', 'vendor/pinyin-pro.min.js']) vm.runInThisContext(fs.readFileSync(new URL('../public/app/' + f, import.meta.url), 'utf8'), { filename: f });
const { HLT, pinyinPro } = globalThis, py = (t) => pinyinPro.pinyin(t, { toneType: 'none', type: 'array' });
/* 講稿 → 逐字稿：每個字 0.2 秒；標點自動停一下，「|0.6|」是指定的停頓秒數 */
function say(t) {
  const cs = []; let at = .5; for (const part of t.split(/(\|[\d.]+\|)/)) { const g = part.match(/^\|([\d.]+)\|$/); if (g) { at += +g[1]; continue; } for (const c of part) { if (/[，、。？！…；：]/.test(c)) { cs[cs.length - 1].p += c; at += /[，、；：]/.test(c) ? .2 : .5; } else { cs.push({ c, s: at, e: at + .2, p: '' }); at += .2; } } } return cs;
}
const run = (t, o = {}) => { const cs = say(t), cuts = HLT.takes(cs, { py, ...o }), dead = new Set(); cuts.filter((c) => !c.off).forEach((c) => { for (let i = c.i; i < c.j; i++) dead.add(i); }); return { cs, cuts, left: cs.filter((_, i) => !dead.has(i)).map((x) => x.c).join(''), maybe: cuts.filter((c) => c.off).length }; };
const strip = (t) => t.replace(/\|[\d.]+\||[，、。？！…；：]/g, '');

const CUT = [ // [說的話, 剪完應該剩下的字]
  ['很多人以為房價會…|.4|很多人以為房價會一直跌，其實不一定。', '很多人以為房價會一直跌其實不一定'],
  ['第三個重點是貸款的成數。等一下，我重講一次。第三個重點是貸款的成數。銀行看的是你的收入。', '第三個重點是貸款的成數銀行看的是你的收入'],
  ['第三個重點是貸款的成數。|.4|等一下我中獎一次。|.4|第三個重點是貸款的成數，銀行看的是你的收入。', '第三個重點是貸款的成數銀行看的是你的收入'],
  ['假設貸款八百萬，利率二點三。不對，我重來。假設貸款八百萬，利率二點五，三十年。', '假設貸款八百萬利率二點五三十年'],
  ['買房要先看現金流。再來看地…|.3|買房要先看現金流。再來看地點跟屋齡。', '買房要先看現金流再來看地點跟屋齡'],
  ['租金收入一年|.6|租金收入一年大概|.6|租金收入一年大概二十五萬。', '租金收入一年大概二十五萬'],
  ['每坪三十萬。我講錯了。每坪二十八萬，比去年高。', '每坪二十八萬比去年高'],
  ['這個房子的，這個房子的屋齡是十年。', '這個房子的屋齡是十年'],
  ['最後提醒大家，|.4|最後提醒大家，簽約之前一定要看合約。', '最後提醒大家簽約之前一定要看合約'],
  ['主臥室有大面窗，採光非常好。主臥室有大面窗，採光非常好，而且還有更衣室。', '主臥室有大面窗採光非常好而且還有更衣室'],
  ['今天要聊的是金融動盪對房市的影響。|.3|今天要聊的是進行動盪對房市的影響，先講結論。', '今天要聊的是進行動盪對房市的影響先講結論'],
  ['先算月付金。|.3|然後，|.4|然後再算空屋期。', '先算月付金然後再算空屋期'],
];
for (const [t, want] of CUT) test('重講要剪：' + strip(t).slice(0, 16), () => assert.equal(run(t).left, want));

const KEEP = ['有人說房價會漲，有人說房價會跌。', '第一個案例是新竹。第二個案例是竹北。', '真的很重要，真的很重要。', '慢慢來，慢慢來，比較快。', '你以為房價會跌，不對，你以為的都是錯的。',
  '貸款八百萬，利率二點三，月付三萬一。貸款八百萬，利率二點五，月付三萬二。', '我建議大家先看地段。我建議大家先看現金流。', '等一下我會教你怎麼算，等一下就知道。', '他從來沒有後悔過。我從來，沒有後悔過。', '如果你說錯，就要賠錢。說錯了，也不要緊。',
  '我再說一次，現金流最重要。', '自住要看生活機能，投資要看現金流。', '那個社區的管理費比較高，就是貴了一點。', '我中獎一次，賺了五萬塊。', '買房子的人越來越多，買房子的壓力越來越大。', '你可以選擇先買再賣，你也可以選擇先賣再買。', '你去看看，想一想，試試看。', '天天都要繳利息，一個一個來，慢慢還。',
  '不是不能買，是不能亂買。', '現金流，現金流，還是現金流。', '買房子要看地段，租房子要看交通。', '這個就是我們要的。這個就是，我們的目標。', '第一步，先存頭期款。第二步，先看貸款。第三步，先算現金流。', '這樣對嗎？不對。這樣才對。', '有些人會賺錢，有些人會賠錢，差別在哪裡？', '房價漲了三成。薪水漲了三趴。', '利率上升的時候，房價會跌。利率下降的時候，房價會漲。',
  '我們重新來看一次數字。', '這個速度惡化得很快。其實餓了就要吃。但是額外的費用很多。', '他說的對，我說的也對。', '我跟你說，我跟我太太也買過。', '好房子不怕沒人租，好房子也不怕沒人買。'];
for (const t of KEEP) test('不可誤刪：' + strip(t).slice(0, 18), () => { const r = run(t); assert.equal(r.left, strip(t), JSON.stringify(r.cuts)); });

test('不確定的只列出來、不自動剪', () => { const r = run('我建議大家買房之前先看地段。我建議大家買房之前先看現金流。'); assert.equal(r.maybe, 1); assert.equal(r.cuts[0].off, 1); });
test('句中語助詞', () => {
  assert.equal(run('所以，嗯，我覺得要先算清楚。').left, '所以我覺得要先算清楚'); assert.equal(run('但是|.2|呃|.2|我們還要看空屋的時間。').left, '但是我們還要看空屋的時間'); assert.equal(run('但是惡我們還要看空屋的時間。').left, '但是我們還要看空屋的時間');
  assert.equal(run('一開門就是，就是一個很大的客廳。').left, '一開門就是一個很大的客廳');
});
test('沒有逐字時間（本機辨識）：不剪句子裡的字，重講仍可剪', () => {
  const cs = say('所以，嗯，我覺得可以。|.4|很多人以為房價會…|.6|很多人以為房價會一直跌。').map((x) => ({ ...x, q: 1 })), c = HLT.takes(cs, { py }); assert.deepEqual(c.map((x) => x.k), ['rep']);
});
test('重新斷行：重講自成一行、語助詞不出現在字幕', () => {
  const cs = say('大家好。很多人以為房價會…|.4|很多人以為房價會一直跌，但是，嗯，其實不一定。'), cuts = HLT.takes(cs, { py }), ls = HLT.relines(cs, cuts), rep = cuts.find((c) => c.k === 'rep');
  assert.ok(!ls.some((l) => /嗯/.test(l.text)), ls.map((l) => l.text).join('|')); assert.ok(ls.some((l) => l.text.startsWith('很多人以為房價會') && l.s >= rep.s - .01 && l.e <= rep.e + .01));
  for (let i = 0; i + 1 < ls.length; i++) assert.ok(ls[i].e <= ls[i + 1].s + .001); assert.equal(ls.filter((l) => !(l.s >= rep.s - .01 && l.e <= rep.e + .01)).map((l) => l.text).join('').replace(/[，。]/g, ''), '大家好很多人以為房價會一直跌但是其實不一定');
});
test('改過的字幕也對得回時間', () => {
  const w = [['進', 1, 1.2], ['行', 1.2, 1.4], ['動', 1.4, 1.6], ['當', 1.6, 1.8]], g = HLT.align('*金融*動盪！', w, 1, 2);
  assert.deepEqual(g.map((x) => x.ch).join(''), '金融動盪！'); assert.ok(g[0].hl && g[1].hl && !g[2].hl); assert.equal(g[2].s, 1.4); assert.equal(g[3].s, 1.6);
  const h = HLT.align('金融市場動盪', w, 1, 2); assert.equal(h[4].s, 1.4); assert.ok(h.every((x, i) => i === 0 || x.s >= h[i - 1].s - 1e-9));
  const v = HLT.visible(HLT.align('房價，不會跌。', null, 0, 2), (t) => t < .8); assert.equal(HLT.join(v), '不會跌。'.slice(v.length === 4 ? 0 : 0)); assert.equal(HLT.visible(HLT.align('房價', null, 0, 1), () => false), null);
});
