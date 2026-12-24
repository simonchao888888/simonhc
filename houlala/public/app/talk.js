/* 口播內容分析（純計算、不連網路，可單獨測試）：字幕行合併成完整句、依逐字稿產生標題、判斷主題
   標題只能用影片裡真的說過的字，不補任何內容 */
'use strict';
(() => {
const T = globalThis.HLT, END = /[。？！…?!]/, HAN = T.HAN;
const len = (t) => [...String(t)].reduce((n, c) => n + (HAN.test(c) ? 1 : /[\p{L}\p{N}]/u.test(c) ? .55 : 0), 0);
const bare = (t) => String(t).replace(/[^\p{L}\p{N}]/gu, '');

/* 字幕行（依時間排好）→ 完整句。[{ clip, s, e, text, subs:[…] }] */
function sentences(subs) {
  const out = []; let cur = null;
  subs.forEach((x, i) => {
    const nx = subs[i + 1], same = nx && nx.clip === x.clip, gap = same ? nx.s - x.e : 99;
    if (!cur) cur = { clip: x.clip, s: x.s, t: x.t ?? x.s, text: '', subs: [] };
    const p = END.test(x.text.slice(-1)) ? '' : x.p || (gap >= .3 && gap < .7 ? '，' : '');
    cur.text += x.text + p; cur.e = x.e; cur.subs.push(x);
    if (END.test(x.p || '') || END.test(x.text.slice(-1)) || gap >= .7 || len(cur.text) >= 60) { out.push(cur); cur = null; }
  });
  if (cur) out.push(cur);
  return out;
}

/* 標題：從逐字稿挑出最適合當標題的 1～3 句（每個最多 14 個字），優先開場的問句、有數字、有專有名詞、有結論的句子 */
const HI = /^(大家好|哈囉|嗨|各位|你好|歡迎|我是|今天要跟|今天跟|今天帶)|(我是.{1,10}$)|按讚|訂閱|追蹤|小鈴鐺|留言|下次見|謝謝|掰掰|再見/;
const ASK = /[？?]|為什麼|怎麼|該不該|能不能|會不會|值得|多少|什麼時候|是不是|哪一?[個種間]/, HOT = /其實|關鍵|重點|結論|千萬|一定要|最怕|後悔|注意|小心|秘訣|更重要|不要|才是|反而|第一次|終於|原來|只要/;
const WEAK = /^(但是|所以|然後|而且|因為|可是|不過|那麼|那|就|也|還有|如果|當|又|跟|和|這個|這樣|它|他|她|他們|它們|這|之後|後來|以及|或是|或者)/, OPEN = /(的|了|把|被|在|是|有|跟|和|對|給|從|向|比|讓|而|或|與|及|就|都|也|很|會|(^|[^重主需必次])要|想|先|再|再來|的話|時候|之後|之前|以為|說|叫做|大概)$/;
const NUM = /[0-9０-９]|[一二三四五六七八九十百千萬兩]{2,}|[一二三四五六七八九十兩幾][個成%％萬千百間坪年步招種件分倍]/;
const LEADIN = /^(然後|但是|所以|而且|不過|可是|那麼|其實|因為|另外|再來|接下來|首先|最後)[，、]?/, STEP = /^(第[一二三四五六七八九十0-9]+(個|步|點|件|種|招)|我們先來|這樣算|這兩|這三|這個)/;
const REDO = /重(講|來|錄|說)一?次|講錯|說錯|等一下|再來一次/;
const TAIL = (q, e, i) => e[i] && /[的了著過得地們呢吧啊嗎，、]/.test(q[i].c); // 從句子中間切開時，不可以用「的」這類虛字開頭（「的確」「了解」是一個詞，不算）
function pieces(s) { // 一句話裡可以當標題的片段：完整子句，或相鄰兩個短子句
  const cl = s.text.replace(/([，。？！；：、…])/g, '$1\n').split('\n').map((x) => x.trim()).filter((x) => bare(x)), out = [];
  cl.forEach((c, i) => { for (let n = 1, t = ''; n <= 3 && i + n <= cl.length; n++) { t += cl[i + n - 1]; if (len(t) > 14 || [...t.replace(/[，。；：、…]$/, '')].length > 14) break; out.push({ t: t.replace(/[，。；：、…]+$/, ''), first: i === 0, last: i + n === cl.length, whole: i === 0 && i + n === cl.length }); } });
  if (!out.length) for (const c of cl) { // 子句都太長：在詞與詞之間切出 14 個字；問句留後半段，其他留前半段
    if (/[？?]$/.test(c)) { const q = [...c].map((x) => ({ c: x, s: 0, e: 0 })), e = T.wordEnds(q); let i = q.length - 14; while (i < q.length - 6 && (!e[i - 1] || TAIL(q, e, i))) i++; out.push({ t: q.slice(i).map((x) => x.c).join(''), last: 1 }); continue; }
    const ch = [...c.replace(/[，。？！；：、…]$/, '')].map((x) => ({ c: x, s: 0, e: 0 })), e = T.wordEnds(ch); let n = 14; while (n > 6 && !e[n - 1]) n--; out.push({ t: ch.slice(0, n).map((x) => x.c).join(''), cut: 1 });
  }
  return out;
}
// 太短的問句（「值得買嗎？」）接上前面一句的後半段：「總價1580萬，值得買嗎？」
function lead(prev, q) {
  const pc = prev?.text.replace(/[，。？！；：、…]+$/, ''); if (!pc || END.test(pc)) return ''; const ch = [...pc.split(/[，。？！；：、…]/).pop()].map((c) => ({ c, s: 0, e: 0 })), e = T.wordEnds(ch), room = 13 - [...q].length;
  for (let i = Math.max(0, ch.length - room); i < ch.length - 1; i++) if ((i === 0 || e[i - 1]) && HAN.test(ch[i].c) && !TAIL(ch, e, i)) return ch.slice(i).map((x) => x.c).join('') + '，' + q;
  return '';
}
function titles(sents, words = [], n = 3) {
  const all = [], N = sents.length; sents.forEach((s, i) => { if (REDO.test(s.text)) return; const ps = pieces(s); if (i && ASK.test(s.text) && len(s.text) < 7) { const t = lead(sents[i - 1], s.text); if (t) ps.push({ t, first: 1, last: 1, whole: 1 }); } for (const p of ps) {
    p.t = p.t.replace(LEADIN, ''); const L = len(p.t); if (L < 4 || HI.test(p.t)) continue; let v = 0;
    v += p.whole && len(p.t) < 7 ? -1 : 0; v += i === 0 ? 3 : i < 5 ? 2 - i * .3 : i < N * .5 ? .4 : 0;
    if (ASK.test(p.t)) v += /[？?]$/.test(p.t) ? 3 : 1.5; if (NUM.test(p.t)) v += 1.2; if (HOT.test(p.t)) v += 1.8;
    v += Math.min(2, words.filter((w) => w.length > 1 && p.t.includes(w)).length) * 1.3; v += L >= 7 ? 1.4 : L >= 6 ? .8 : 0;
    if (p.whole) v += .8; else if (!p.last) v -= .4; if (p.cut) v -= 2.5; if (WEAK.test(p.t)) v -= 1.6; if (STEP.test(p.t)) v -= 2.4; if (OPEN.test(p.t)) v -= 2;
    all.push({ t: p.t, v, i });
  } });
  all.sort((a, b) => b.v - a.v || a.i - b.i); const out = [];
  for (const x of all) { if (out.length >= n) break; if (out.some((y) => y.i === x.i || like(bare(y.t), bare(x.t)) > .5 || bare(y.t).includes(bare(x.t)) || bare(x.t).includes(bare(y.t)))) continue; out.push(x); }
  return out.map((x) => x.t);
}
// 兩段文字有多像（共同的兩字詞比例）
function like(a, b) { const g = (t) => { const s = new Set(), c = [...t]; for (let i = 0; i + 1 < c.length; i++) s.add(c[i] + c[i + 1]); return s; }, x = g(a), y = g(b); if (!x.size || !y.size) return a === b ? 1 : 0; let n = 0; for (const k of x) if (y.has(k)) n++; return n / Math.min(x.size, y.size); }

/* 主題 → 模板。拿不準就用最通用的「知識口播」，不會把財經口播套成房產開箱 */
const TOPIC = {
  house: ['格局', '採光', '客廳', '主臥', '臥室', '廚房', '衛浴', '陽台', '玄關', '更衣室', '中島', '電梯', '公設', '車位', '管理費', '坪', '社區', '建案', '預售屋', '新成屋', '中古屋', '透天', '看屋', '樓層', '三房', '兩房', '四房', '屋主', '重劃區', '高鐵特區'],
  finance: ['升息', '降息', '利率', '房貸', '貸款', '現金流', '通膨', '殖利率', '股票', '股市', '基金', '投資', '報酬', '大盤', '美元', '匯率', '存款', '負債', '槓桿', '資產', '金融', '經濟', '獲利', '停損', '本益比', '配息', '預備金', '存錢', '理財', '成本', '租金'],
  news: ['新聞', '快訊', '報導', '記者', '宣布', '最新消息', '政府', '行政院', '央行', '今天上午', '今天下午', '根據', '官方', '指出', '表示'],
  ecom: ['開箱', '好物', '折扣', '優惠', '限時', '團購', '下單', '連結', '材質', '尺寸', '顏色', '評價', '好用', '推薦', '購買', '特價', '免運'],
  vlog: ['早安', '出門', '早餐', '午餐', '晚餐', '咖啡', '旅行', '飯店', '車站', '好吃', '好玩', '拍照', '散步', '週末', '朋友', '行程'],
};
function topic(text) {
  const t = String(text), sc = Object.fromEntries(Object.entries(TOPIC).map(([k, ws]) => { let kinds = 0, n = 0; for (const w of ws) { const c = t.split(w).length - 1; if (c) { kinds++; n += Math.min(3, c); } } return [k, { kinds, v: kinds + n * .35 }]; }));
  const [a, b] = Object.entries(sc).sort((x, y) => y[1].v - x[1].v), need = { house: 4, finance: 3, news: 3, ecom: 3, vlog: 3 };
  if (a[1].kinds < need[a[0]]) return 'talk'; if (a[0] !== 'finance' && b[0] === 'finance' && b[1].kinds >= 3 && b[1].v > a[1].v * .7) return 'finance';
  return a[0];
}

Object.assign(T, { sentences, titles, topic, like, len, bare });
})();
