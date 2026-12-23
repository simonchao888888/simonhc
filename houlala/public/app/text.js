/* 字幕文字處理（純計算、不碰畫面，可單獨測試）：逐字時間、全形標點、分行、漏聽偵測、詞庫校正
   字的資料：{ c: 字, s: 起, e: 訖, p: 後面的標點 }，時間都是原始影片的秒數 */
'use strict';
(() => {
const HAN = /\p{Script=Han}/u, SP = /\s/, AN = /[0-9A-Za-z]/;
const PUNC = /[，。？！；：、…,.?!;:「」『』“”"()（）《》〈〉—\-~～]/;
const FULL = { ',': '，', '.': '。', '?': '？', '!': '！', ';': '；', ':': '：', '(': '（', ')': '）' };
const r2 = (x) => Math.round(x * 100) / 100;
// 半形標點改全形；數字與英文中間的（2.5、1,000、simonhc.com）保留
function fullPunct(t) {
  const c = [...String(t)]; let o = '';
  for (let i = 0; i < c.length; i++) {
    const x = c[i], p = c[i - 1] || '', n = c[i + 1] || '';
    if (FULL[x]) o += AN.test(p) && AN.test(n) ? x : FULL[x];
    else if (SP.test(x)) { if (/[0-9A-Za-z%]/.test(p) && AN.test(n)) o += ' '; }
    else o += x;
  }
  return o.replace(/。{2,}|…{2,}/g, '…').replace(/[，、；：]+(?=[。？！])/g, '').replace(/([，。？！])\1+/g, '$1');
}
const isMark = (x, p, n) => PUNC.test(x) && !((x === '.' || x === ',' || x === ':' || x === '-') && AN.test(p) && AN.test(n));
/* [[詞, 起, 訖], …] → 每個字的時間（標點併到前一個字） */
function toChars(words) {
  // 先攤平成一個字一格，標點判斷才看得到前後詞（例如「2」「.5」「%」是分開的三個詞）
  const f = []; words.forEach(([t, s, e], w) => { for (const x of t) f.push({ x, w, s, e }); });
  // 「2. 5%」中間多一個空白也是小數點
  const mark = f.map((o, i) => isMark(o.x, f[i - 1]?.x || '', (o.x === '.' && SP.test(f[i + 1]?.x || '') && /[0-9]/.test(f[i - 1]?.x || '') && /[0-9]/.test(f[i + 2]?.x || '') ? f[i + 2].x : f[i + 1]?.x) || '')), cnt = {};
  f.forEach((o, i) => { if (!mark[i] && !SP.test(o.x)) cnt[o.w] = (cnt[o.w] || 0) + 1; });
  const out = [], k = {};
  f.forEach((o, i) => {
    const last = out[out.length - 1];
    if (SP.test(o.x)) { if (last) last.sp = 1; return; }
    if (mark[i]) { if (last) last.p = (last.p || '') + o.x; return; }
    const d = Math.max(0, o.e - o.s) / cnt[o.w], n = k[o.w] || 0; k[o.w] = n + 1;
    out.push({ c: o.x, s: o.s + d * n, e: o.s + d * (n + 1) });
  });
  return out;
}
const plain = (cs) => cs.map((x) => x.c).join('');
// 組回文字（英文字之間補空白、標點全形）
const toText = (cs) => fullPunct(cs.map((x, i) => x.c + (x.p || '') + (x.sp && !x.p && AN.test(x.c) && cs[i + 1] && AN.test(cs[i + 1].c) ? ' ' : '')).join(''));
/* 文字改過（簡轉繁、校正錯字、使用者修改）之後，把時間對回新的字；一樣長就一對一，不然用最小編輯距離對齊 */
function retext(cs, text) {
  const nt = [], src = [...fullPunct(text)];
  src.forEach((x, i) => { const last = nt[nt.length - 1]; if (SP.test(x)) { if (last) last.sp = 1; } else if (isMark(x, src[i - 1] || '', src[i + 1] || '')) { if (last) last.p = (last.p || '') + x; } else nt.push({ c: x }); });
  if (!cs.length) return [];
  const n = cs.length, m = nt.length;
  if (n === m) return nt.map((x, i) => ({ ...x, s: cs[i].s, e: cs[i].e }));
  const D = Array.from({ length: n + 1 }, (_, i) => { const r = new Uint16Array(m + 1); r[0] = i; return r; }); for (let j = 0; j <= m; j++) D[0][j] = j;
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j - 1] + (cs[i - 1].c === nt[j - 1].c ? 0 : 1), D[i - 1][j] + 1, D[i][j - 1] + 1);
  let i = n, j = m; const map = new Array(m).fill(-1);
  while (i > 0 && j > 0) { if (D[i][j] === D[i - 1][j - 1] + (cs[i - 1].c === nt[j - 1].c ? 0 : 1)) { map[--j] = --i; } else if (D[i][j] === D[i - 1][j] + 1) i--; else j--; }
  let prevE = cs[0].s;
  for (let k = 0; k < m; k++) {
    if (map[k] >= 0) { nt[k].s = cs[map[k]].s; nt[k].e = cs[map[k]].e; prevE = nt[k].e; continue; }
    let z = k; while (z < m && map[z] < 0) z++; const end = z < m ? cs[map[z]].s : cs[n - 1].e, d = Math.max(0, end - prevE) / (z - k + (z < m ? 0 : 0) || 1);
    for (let q = k; q < z; q++) { nt[q].s = prevE + d * (q - k); nt[q].e = prevE + d * (q - k + 1); } k = z - 1; prevE = Math.max(prevE, end);
  }
  return nt;
}
// 長度：中文和數字算 1 個字，英文字母算半個字
const cw1 = (c) => (HAN.test(c) || /[0-9０-９%％]/.test(c) ? 1 : .55), wlen = (cs) => cs.reduce((s, x) => s + cw1(x.c), 0);

/* 辨識模型在同一個字、同一個詞上打轉（重複三次以上）時只留一次 */
function unloop(cs) {
  const t = plain(cs); if (t.length !== cs.length) return cs; // 含有補充平面的字時不處理
  const kill = new Set(); const re = /(.{2,12}?)\1{2,}/gu; let m;
  while ((m = re.exec(t))) for (let i = m.index + m[1].length; i < m.index + m[0].length; i++) kill.add(i);
  const re1 = /(.)\1{4,}/gu; while ((m = re1.exec(t))) for (let i = m.index + 2; i < m.index + m[0].length; i++) kill.add(i);
  return kill.size ? cs.filter((_, i) => !kill.has(i)) : cs;
}

/* 漏聽偵測：有人在講話、但逐字時間對不上的地方（連講兩次時，模型常把其中一次吞掉）
   loud(t0,t1) 回傳這段時間裡有人聲的秒數。回傳 [{ i: 接在第幾個字之前, s, e, drop: 要一併換掉的字數 }] */
function holes(cs, from, to, loud) {
  const out = [], norm = (c) => (HAN.test(c) ? .34 : .16);
  const add = (i, s, e, drop) => { if (e - s >= .8) out.push({ i, s: r2(s), e: r2(e), drop }); };
  if (!cs.length) return loud(from, to) > 1 ? [{ i: 0, s: from, e: to, drop: 0 }] : [];
  if (loud(from, cs[0].s) > .9) add(0, from, cs[0].s, 0);
  for (let i = 0; i < cs.length; i++) {
    const x = cs[i], d = x.e - x.s, nx = cs[i + 1];
    if (d > 1.1 && loud(x.s, x.e) - norm(x.c) > .9) { add(i, x.s, x.e, 1); continue; }
    if (nx && nx.s - x.e > .8 && loud(x.e, nx.s) > .7) add(i + 1, x.e, nx.s, 0);
  }
  const l = cs[cs.length - 1]; if (loud(l.e, to) > 1) add(cs.length, l.e, to, 0);
  return out;
}

/* 斷行：每行最多 max 個字，優先在標點與停頓處，其次在詞與詞之間；避免把詞切開、避免行尾留「的、在、把」 */
const segr = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
function wordEnds(cs) { // 每個字後面是不是詞的邊界
  const n = cs.length, b = new Uint8Array(n); b[n - 1] = 1; const t = plain(cs);
  if (!segr || t.length !== n) { b.fill(1); cs.forEach((x, i) => { if (AN.test(x.c) && cs[i + 1] && AN.test(cs[i + 1].c) && !x.sp) b[i] = 0; }); return b; }
  for (const g of segr.segment(t)) b[g.index + g.segment.length - 1] = 1;
  for (const w of LEXW) for (let k = t.indexOf(w); k >= 0; k = t.indexOf(w, k + 1)) { for (let i = k; i < k + w.length - 1; i++) b[i] = 0; b[k + w.length - 1] = 1; } // 詞庫裡的詞（總價、公設比…）不拆開
  for (let i = 0; i + 2 < n; i++) if (t[i] === t[i + 2] && (t[i + 1] === '不' || t[i + 1] === '沒') && HAN.test(t[i])) b[i] = b[i + 1] = 0; // 「該不該」「有沒有」不拆開
  return b;
}
const BIND = /[的把被在是很不一這那跟和對給從向比讓而或與及最更太將於可能要會想沒有以每第]/, LEAD = /[的了嗎呢吧啊呀喔們地得著過上下裡中個元塊萬億坪年月天次成]/;
// 行尾停在這些詞會讀不順（「這個｜國家」「任何｜修改」）
const TAIL = /((這|那|一|每|某|幾|兩|三|各|哪)(個|間|種|位|條|張|件|次|天|年|棟|戶|筆|支|隻|塊|場|些)|任何|什麼|成為|需要|可以|能夠|已經|應該|進行|通過|沒有|因為|如果|但是|所以|而且|還有|就是|對於|關於|分為)$/;
const CNUM = /[〇零一二兩三四五六七八九十百千萬億點]/; // 中文數字盡量不拆成兩行
const CONJ = ['但是', '所以', '因為', '如果', '然後', '而且', '可是', '不過', '其實', '那麼', '就是', '甚至', '或者', '還有', '另外', '首先', '接著', '最後', '只要', '雖然', '當你', '這樣'];
function splitLong(cs, max) {
  const n = cs.length, tot = wlen(cs), k = Math.ceil(tot / max), ideal = tot / k, ends = wordEnds(cs), pre = [0]; for (const x of cs) pre.push(pre[pre.length - 1] + cw1(x.c));
  const t = plain(cs), best = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(-1); best[0] = 0;
  for (let j = 1; j <= n; j++) for (let i = j - 1; i >= 0; i--) {
    const w = pre[j] - pre[i]; if (w > max + .01) break; if (best[i] === Infinity) continue;
    let c = Math.pow((w - ideal) / ideal, 2) * 6 + 1;
    if (j < n) {
      const gap = cs[j].s - cs[j - 1].e; if (!ends[j - 1]) c += 20; if (glued(cs[j - 1], cs[j])) c += 60; if (CNUM.test(cs[j - 1].c) && CNUM.test(cs[j].c)) c += 14; if (BIND.test(cs[j - 1].c)) c += 3; if (LEAD.test(cs[j].c)) c += 4; if (TAIL.test(t.slice(Math.max(0, j - 3), j))) c += 3; c -= Math.min(3, gap * 8);
      if (CONJ.some((x) => t.startsWith(x, j))) c -= 2;
    }
    if (best[i] + c < best[j]) { best[j] = best[i] + c; from[j] = i; }
  }
  const cut = []; let j = n; while (j > 0) { const i = from[j]; if (i < 0) return [cs]; cut.unshift([i, j]); j = i; }
  return cut.map(([a, b]) => cs.slice(a, b));
}
const STRONG = /[。？！…]/;
// 「2.5%」念的時候中間會停一下，數字、小數點、百分號不拆成兩行
const glued = (a, b) => /[0-9.]/.test(a.c) && /[0-9.%]/.test(b.c) && (a.c === '.' || b.c === '.' || b.c === '%') && b.s - a.e < 2;
function lines(cs, { max = 14, gap = .5 } = {}) {
  // 1) 先依標點與停頓切成子句
  const cl = []; let cur = [];
  cs.forEach((x, i) => { cur.push(x); const nx = cs[i + 1]; if (!nx || (!glued(x, nx) && ((x.p && /[，。？！；：、…]/.test(fullPunct(x.p))) || nx.s - x.e >= gap))) { cl.push({ cs: cur, hard: !nx || STRONG.test(fullPunct(x.p || '')) || nx.s - x.e >= gap }); cur = []; } });
  // 2) 太短的子句和下一句（或上一句）併在一起
  const mg = [];
  for (const x of cl) {
    const l = mg[mg.length - 1];
    if (l && !l.hard && wlen(l.cs) + wlen(x.cs) <= max && (wlen(l.cs) <= 5 || wlen(x.cs) <= 5)) { l.cs = l.cs.concat(x.cs); l.hard = x.hard; } else mg.push({ ...x });
  }
  // 3) 太長的在詞的邊界切開
  const out = [];
  for (const x of mg) for (const g of wlen(x.cs) <= max ? [x.cs] : splitLong(x.cs, max)) out.push(g);
  // 4) 轉成字幕：行尾的逗號、句號不顯示（問號、驚嘆號保留），另外記在 p 供合併句子用
  return out.map((g) => {
    const last = g[g.length - 1], end = fullPunct(last.p || ''), show = g.map((x, i) => (i === g.length - 1 ? { ...x, p: (end.match(/[？！]/g) || []).slice(0, 1).join('') } : x));
    return { s: g[0].s, e: last.e, text: toText(show), p: end.replace(/[「」『』“”"]/g, '').slice(0, 1), cs: g };
  }).filter((x) => /[\p{L}\p{N}]/u.test(x.text));
}
/* 字幕的顯示時間：開頭提早一點點，結尾延到下一句前（最多 0.3 秒），避免閃爍 */
function pad(ls) { ls.forEach((x, i) => { const nx = ls[i + 1]; x.s = Math.max(0, x.s - .04); x.e = nx ? Math.min(Math.max(x.e, x.s + .4), Math.max(x.s + .2, nx.s - .04)) : Math.max(x.e + .15, x.s + .4); if (nx && nx.s - x.e > .04 && nx.s - x.e < .35) x.e = nx.s - .04; }); return ls; }
const pack = (cs) => cs.map((x) => (x.q ? [x.c, r2(x.s), r2(x.e), 1] : [x.c, r2(x.s), r2(x.e)])); // 第 4 格 1＝時間是估的（本機辨識沒有逐字時間）

/* 內建詞庫：辨識時當提示，也用來把同音錯字換回來。使用者可在「字幕」分頁修改
   只放聽錯機會高、又不容易誤傷一般用語的詞（買方／賣方、公證／公正、收付／首付這類音近但都常用的不放） */
const LEX = {
  house: ['公設比', '採光', '頭期款', '實價登錄', '預售屋', '中古屋', '新成屋', '坪數', '總價', '單價', '屋主', '房東', '租客', '包租代管', '重劃區', '高鐵特區', '竹北', '竹東', '新竹', '三房兩廳', '電梯大樓', '透天厝', '管理費', '裝潢', '格局', '權狀', '謄本', '斡旋', '履約保證', '貸款成數', '成數', '投資報酬率', '空屋期'],
  finance: ['金融動盪', '升息', '降息', '利率', '房貸', '現金流', '通膨', '殖利率', '預備金', '資產配置', '基本面', '本益比', '大盤', '台股', '美股', '聯準會', '匯率', '複利', '槓桿', '停損'],
};
const parseWords = (t) => [...new Set(String(t || '').split(/[\s,，、;；\n]+/).map((w) => w.trim()).filter((w) => w.length >= 2 && w.length <= 12))];

/* 同音錯字校正：辨識結果和詞庫唸法相同、字不同時，換成詞庫的寫法。
   原本就是常用詞時（主動、成熟、歌劇），聲調也要相同才換；兩個字的詞庫詞最多容許一個字聲調不同 */
const isWord = (w) => !!segr && [...segr.segment(w)].length === 1;
function fixer(P, user = [], lex = []) {
  const fz = (y) => y.replace(/^zh/, 'z').replace(/^ch/, 'c').replace(/^sh/, 's').replace(/ing$/, 'in').replace(/eng$/, 'en').replace(/^n(?=[aeiou])/, 'l');
  const py = (t) => P.pinyin(t, { toneType: 'num', type: 'array' }).map((y) => { const m = /^(.*?)([0-5]?)$/.exec(y); return { b: m[1], f: fz(m[1]), t: m[2] }; });
  const mk = (w, own) => ({ w, own, ch: [...w], p: py(w) });
  const seen = new Set(), list = [...user.map((w) => [w, 1]), ...lex.map((w) => [w, 0])].filter(([w]) => HAN.test(w) && w.length >= 2 && !seen.has(w) && seen.add(w)).map(([w, o]) => mk(w, o)).filter((x) => x.p.length === x.ch.length).sort((x, y) => y.ch.length - x.ch.length || y.own - x.own);
  if (!P || !list.length) return (t) => t;
  return (text) => {
    const ch = [...text], tp = py(text); if (tp.length !== ch.length) return text;
    const ends = wordEnds(ch.map((c) => ({ c, s: 0, e: 0 }))), done = new Uint8Array(ch.length);
    for (const k of list) {
      const n = k.ch.length;
      for (let i = 0; i + n <= ch.length; i++) {
        let ok = true, diff = 0, same = true, tones = 0;
        for (let j = 0; j < n && ok; j++) {
          const a = tp[i + j], b = k.p[j]; if (done[i + j] || !HAN.test(ch[i + j]) || (k.own || n > 2 ? a.f !== b.f : a.b !== b.b)) ok = false;
          if (ch[i + j] !== k.ch[j]) { same = false; diff++; } if (a.t !== b.t) tones++;
        }
        if (!ok) continue;
        if (same) { done.fill(1, i, i + n); i += n - 1; continue; }
        const gram = ch.slice(i, i + n).join('');
        if (tones && isWord(gram)) continue;
        if (!k.own && n === 2) { if (tones > 1) continue; if ((i > 0 && !ends[i - 1]) || !ends[i + 1]) continue; }
        for (let j = 0; j < n; j++) { ch[i + j] = k.ch[j]; tp[i + j] = k.p[j]; } done.fill(1, i, i + n); i += n - 1;
      }
    }
    return ch.join('');
  };
}
// 數字後面的「平」是「坪」（平方、平均、平安…除外）
const fixPing = (t) => t.replace(/([0-9０-９零一二三四五六七八九十百千萬兩半幾多])平(?![方米均安等台板面分常時日行衡整價盤原坦靜])/g, '$1坪');

const LEXW = [...LEX.house, ...LEX.finance].filter((w) => w.length > 1 && w.length < 7).sort((a, b) => a.length - b.length);
const HLT = { LEX, parseWords, fixer, fixPing, isWord, fullPunct, toChars, toText, plain, retext, wlen, unloop, holes, lines, pad, pack, wordEnds, HAN };
if (typeof window !== 'undefined') window.HLT = HLT;
if (typeof globalThis !== 'undefined') globalThis.HLT = HLT;
})();
