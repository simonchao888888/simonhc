/* 自動包裝（純計算、不連網路，可單獨測試）
   1. 驗證雲端內容分析的結果：標題與重點詞必須出自逐字稿；不合格就丟掉
   2. 沒有雲端結果時，用規則找重點詞、開場、轉折、結論
   3. 依說話內容與剪接點，算出推近、音效、音樂降低的時間表 */
'use strict';
(() => {
const T = globalThis.HLT, HAN = T.HAN;
const PUNCT = /[，。？！、：；…「」『』（）()《》〈〉"'“”‘’!?,.:;~～\-—\s]/g;
const bare = (t) => String(t).replace(PUNCT, '');
const segr = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
const words = (t) => (segr ? [...segr.segment(t)].map((x) => x.segment) : [...t]);

// ---------- 數字 ----------
const DG = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, UN = { 十: 10, 百: 100, 千: 1000 }, BIG = { 萬: 1e4, 億: 1e8 };
// 口語「兩千八」「三萬二」的最後一個數字是下一個單位（2800、32000）
function zhNum(s) { let tot = 0, sec = 0, n = 0, any = false, u = 1; for (const c of s) { if (c in DG) { n = DG[c]; any = true; if (!n) u = 1; } else if (c in UN) { sec += (n || 1) * UN[c]; n = 0; any = true; u = UN[c]; } else if (c in BIG) { tot += (sec + n || 1) * BIG[c]; sec = n = 0; u = BIG[c]; } } return any ? tot + sec + (n && u >= 100 ? n * u / 10 : n) : NaN; }
const half = (t) => String(t).replace(/[０-９％．]/g, (c) => (c === '％' ? '%' : c === '．' ? '.' : String.fromCharCode(c.charCodeAt(0) - 0xfee0)));
const ZH = '零〇一二兩三四五六七八九十百千', UNIT = '個種步招件點項大次成倍年月日天號坪房廳衛層樓戶筆人塊元歲位間條張分秒';
const NUMRE = new RegExp(`\\d+(?:[.,]\\d+)*(?:[萬億]|[百千]萬?)?|[${ZH}]+(?:點[零一二三四五六七八九]+[萬億]?|(?:[萬億][${ZH}]*)*)`, 'g');
/* 文字裡的數字：[{ v 數值, t 原文, i 位置 }]。單獨一個中文數字要後面有單位才算；「一」多半不是數字（一定、一起），不算 */
function nums(text) {
  const s = half(text), out = [];
  for (const m of s.matchAll(NUMRE)) {
    const t = m[0], nx = s[m.index + t.length] || ''; let v;
    if (/\d/.test(t)) { const q = /^([\d.,]+)(.*)$/.exec(t); v = parseFloat(q[1].replace(/,/g, '')); for (const c of q[2]) v *= UN[c] || BIG[c] || 1; }
    else { if (t === '一' || (t.length === 1 && !UNIT.includes(nx))) continue; if (/^[十百千]$/.test(t) && (!UNIT.includes(nx) || nx === '分')) continue; const [a, b] = t.split('點'); v = zhNum(b ? a : t); if (b) { const k = t.slice(-1); v = (v + parseFloat('.' + [...b.replace(/[萬億]/, '')].map((c) => DG[c]).join(''))) * (BIG[k] || 1); } if (!Number.isFinite(v)) continue; }
    out.push({ v: Math.round(v * 1e4) / 1e4, t, i: m.index });
  }
  return out;
}
const hasNum = (t) => nums(t).length > 0;

// ---------- 標題 ----------
const MAXT = 14, size = (t) => [...bare(t)].length;
// 標題裡可以自由使用的字詞：不帶任何事實，只是語氣與連接
const ASKW = new Set(['划算', '值得', '合理', '便宜', '太貴', '太高', '怎麼算', '高嗎', '貴嗎', '好嗎', '夠嗎', '安全']), ASKT = /[嗎呢？?]$/; // 評價的詞只有在問句裡才可以用（問句不是在下結論）
const GEN = new Set(['大約', '大概', '貴不貴', '好不好', '值不值得', '值不值', '划不划算', '差在哪', '差多少', '怎麼選', '怎麼看', '怎麼做', '這幾點', '一次看懂', '為什麼', '怎麼', '怎麼辦', '怎樣', '如何', '什麼', '到底', '其實', '真的', '真相', '關鍵', '重點', '秘訣', '秘密', '方法', '原因', '答案', '注意', '小心', '別再', '不要', '千萬', '一定', '必看', '必懂', '看懂', '搞懂', '看完', '先看', '一次', '這樣', '這個', '這些', '這件', '這件事', '那個', '哪個', '哪些', '誰', '多少', '幾個', '你該', '應該', '該不該', '能不能', '會不會', '要不要', '是不是', '可以', '知道', '不知道', '告訴', '教你', '帶你', '我們', '你們', '大家', '自己', '很多', '更多', '最重要', '重要', '之前', '以前', '之後', '時候', '現在', '還是', '或是', '以及', '不是', '而是', '就是', '才是', '只要', '只看', '沒有', '有沒有', '需要', '想要', '開始', '第一', '比較', '更', '最']);
const FUNC = new Set([...'的了嗎呢吧啊呀喔在是不要別該你我他她它們就才還更最又也都先再只把被讓給對跟和與或這那哪誰幾多少好會能可以為什麼怎何到底著過得地上下中裡內外前後時間事點看說做用來去有沒無一與及並而且但若如果因所從向於等人樣很太真快']);
const like = T.like;
/* 標題每個字詞都要在逐字稿裡找得到，數字要一致，而且主要來自同一段話（避免把不同段落拼成新的說法） */
function titleOk(t, lines) {
  const n = size(t); if (n < 4 || n > MAXT) return false; const all = lines.join(''), allB = half(bare(all)), vs = new Set(nums(all).map((x) => x.v)); if (nums(t).some((x) => !vs.has(x.v))) return false;
  const ws = words(half(t)).map(bare).filter(Boolean), own = []; for (const w of ws) { if (nums(w).length && !/\D{2}/.test(w)) continue; if (GEN.has(w) || (ASKW.has(w) && ASKT.test(t.trim()))) continue; if (allB.includes(w)) { if (w.length > 1 || !FUNC.has(w)) own.push(w); continue; } if ([...w].every((c) => FUNC.has(c))) continue; return false; }
  if (!own.length) return false; let best = 0; for (let i = 0; i < lines.length; i++) { const near = half(bare(lines.slice(i, i + 4).join(''))); best = Math.max(best, own.filter((w) => near.includes(w)).length / own.length); }
  return best >= .6;
}
const tidy = (t) => T.fullPunct(String(t).replace(/[*#<>「」『』"“”]/g, '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').trim()).replace(/^[，。、：；]+|[，。、：；]+$/g, '');
function pickTitles(cand, lines, back, n = 3) {
  const out = [], add = (t, own) => { if (out.length >= n || !t || out.some((x) => x.t === t || like(bare(x.t), bare(t)) > .7)) return; out.push({ t, own }); };
  for (const t of cand.map(tidy)) if (titleOk(t, lines)) add(t, 0); for (const t of back) add(t, 1); return out.map((x) => x.t);
}

// ---------- 重點詞 ----------
const STOP = new Set(['我們', '你們', '他們', '大家', '自己', '這個', '那個', '這些', '那些', '什麼', '怎麼', '然後', '就是', '因為', '所以', '但是', '如果', '可以', '可能', '應該', '需要', '沒有', '不是', '還有', '現在', '今天', '時候', '一個', '一些', '一樣', '這樣', '其實', '而且', '或者', '不過', '真的', '非常', '已經', '開始', '覺得', '知道', '影片', '各位', '朋友', '東西', '事情', '問題', '很多', '看到', '看看', '進來', '這裡', '那裡', '這邊', '第一', '第二', '第三', '等一下', '起來', '出來', '之後', '之前', '以後', '以前', '一下', '一起', '一定', '直接', '接下來', '最後', '首先']);
const HOTW = ['關鍵', '重點', '風險', '陷阱', '秘訣', '機會', '優勢', '缺點', '優點', '結論', '真相', '成本', '獲利', '賺錢', '虧損', '後悔', '免費', '划算', '便宜', '安全', '第一次', '最重要', '更重要', '壓力', '計畫'];
// 數字連同單位：2.5%、1580萬、一千兩百八十萬、六個月、七成。回傳 [[起, 訖, 分數], …]
const NW = new RegExp(`(?:\\d+(?:[.,]\\d+)*(?:[萬億]|[百千]萬?)?|[${ZH}]+[萬億][${ZH}]*|[${ZH}]{2,}(?:點[零一二三四五六七八九]+[萬億]?)?|[兩二三四五六七八九](?=成|倍|坪|年|個月|小時|分鐘|公里))(?:%|個百分點|百分點|公里|英里|平方公尺|公尺|公分|公斤|公噸|公升|分鐘|小時|個月|多?[元塊](?!地)|[坪年月天次倍成房廳衛層樓戶筆歲度米折週])?`, 'g');
const GENNUM = /^(一[一二三兩]?|千萬|百分|十分|一百|萬一|三不五時|[一二三四五六七八九十]{1,2}月|兩三|三四|一二三?)$/;
function numSpans(line) {
  const h = half(line), out = []; for (const m of h.matchAll(NW)) {
    const t = m[0], i = m.index; if (GENNUM.test(t) || h[i - 1] === '第' || (t === '千萬' || (/^千萬/.test(t) && !/[元塊坪]/.test(t)))) continue; if (/^\d$/.test(t)) continue;
    out.push([i, i + t.length, /[%萬億成倍]|百分點/.test(t) ? 3.1 : 2.4]);
  } return out;
}
const isW = /[A-Za-z][A-Za-z0-9.&+-]{1,11}/;
function wordAt(line, w) { // 這個詞在這一行的哪裡（忽略全形半形）；字要連續
  const L = half(line), W = half(String(w)).trim(); if (!W) return null; const i = L.indexOf(W); return i < 0 ? null : [i, i + W.length];
}
// 詞的前後補完整：數字補上單位（2 → 2.5%），英文補成整個字
function grow(line, a, b) {
  const L = half(line); for (const [i, j] of numSpans(line)) if (i < b && j > a) { a = Math.min(a, i); b = Math.max(b, j); }
  while (a > 0 && /[A-Za-z0-9]/.test(L[a]) && /[A-Za-z0-9.]/.test(L[a - 1])) a--; while (b < L.length && /[A-Za-z0-9]/.test(L[b - 1]) && /[A-Za-z0-9]/.test(L[b])) b++; return [a, b];
}
/* 檢查 [[行號, 詞], …]：詞一定要在那一行（行號差一行可以修正）、每個完整句子最多一個、同一個詞最多兩次 */
function checkKeys(keys, lines, sent = lines.map((_, i) => i), max = 99) {
  const out = [], used = new Set(), cnt = new Map();
  for (const [i0, w0] of keys) {
    const w = String(w0).replace(/[*「」『』]/g, '').trim(); if (!w || STOP.has(w) || /^[這那哪每某此該](?:一)?[間棟個支次件些種裡邊位樣天年]?$/.test(w)) continue;
    for (const i of [i0, i0 + 1, i0 - 1]) {
      if (i < 0 || i >= lines.length || used.has(sent[i])) continue; const at = wordAt(lines[i], w); if (!at) continue;
      const [a, b] = grow(lines[i], ...at), t = lines[i].slice(a, b), n = [...bare(t)].length; if (n < 1 || n > 8 || (n < 2 && !/\d/.test(half(t))) || n > [...bare(lines[i])].length * .8 + 1) break;
      const c = cnt.get(t) || 0; if (c >= 2) break; cnt.set(t, c + 1); used.add(sent[i]); out.push({ i, a, b, w: t }); break;
    }
  }
  return out.sort((x, y) => x.i - y.i).slice(0, max);
}
function ruleKeys(lines, sent, own = [], lex = []) {
  const cand = [], freq = new Map(); const L = [...new Set([...own.map((w) => [w, 3]), ...lex.map((w) => [w, 2.2]), ...HOTW.map((w) => [w, 1.7])].map((x) => JSON.stringify(x)))].map((x) => JSON.parse(x));
  lines.forEach((t, i) => {
    for (const [a, b, v] of numSpans(t)) cand.push([i, t.slice(a, b), v]);
    for (const [w, v] of L) if (w.length >= 2 && t.includes(w)) cand.push([i, w, v + Math.min(.3, w.length * .05)]); const e = isW.exec(t); if (e) cand.push([i, e[0], 1.8]);
  });
  cand.sort((a, b) => b[2] - a[2] || a[0] - b[0]); const out = [], used = new Set(), N = new Set(sent).size, cap = Math.max(3, Math.round(N * .55));
  for (const [i, w] of cand) { if (out.length >= cap) break; const f = freq.get(w) || 0; if (used.has(sent[i]) || f >= 2) continue; used.add(sent[i]); freq.set(w, f + 1); out.push([i, w]); }
  return out;
}

// ---------- 段落位置 ----------
const TURN = /^(但是|可是|不過|然而|其實|結果|沒想到|反而|重點是|關鍵是|問題是|所以重點|那為什麼|更重要的是|說穿了|老實說)|其實|才是(重點|關鍵)/, CTA = /按讚|訂閱|追蹤|小鈴鐺|留言|下次見|下支影片|謝謝|掰掰|再見|分享給/, END = /^(所以|總之|總結|結論|最後|記得|簡單說|一句話)|結論|記住/, HOOK = /[？?]|為什麼|怎麼|千萬|注意|小心|後悔|最怕|很多人|你知道/;
function ruleMarks(lines) {
  const n = lines.length; let hook = 0, hv = -1, end = null; lines.slice(0, 6).forEach((t, i) => { const v = (HOOK.test(t) ? 2 : 0) + (hasNum(t) ? 1 : 0) - i * .3; if (v > hv) { hv = v; hook = i; } });
  const turn = lines.map((t, i) => (i > 0 && TURN.test(t) ? i : -1)).filter((i) => i >= 0).slice(0, 8); for (let i = n - 1; i >= Math.max(0, n * .5); i--) { if (CTA.test(lines[i])) continue; if (end == null) end = i; if (END.test(lines[i])) { end = i; break; } }
  return { hook: n ? hook : null, turn, num: lines.map((t, i) => (hasNum(t) ? i : -1)).filter((i) => i >= 0), end };
}
/* 合併：雲端結果 d（可為 null）通過驗證的部分優先，不足的用規則補 */
function analyze(d, { lines, sent, titles = [], own = [], lex = [], topic = 'talk' }) {
  const r = ruleMarks(lines), rk = checkKeys(ruleKeys(lines, sent, own, lex), lines, sent), ok = (i) => Number.isInteger(i) && i >= 0 && i < lines.length;
  if (!d) return { src: 'rule', titles: titles.slice(0, 3), keys: rk, ...r, template: topic, mood: '' };
  const ks = checkKeys(d.keys || [], lines, sent), busy = new Set(ks.map((k) => sent[k.i])), N = new Set(sent).size, want = Math.round(N * .4), used = new Set(ks.map((k) => k.w));
  for (const k of rk) { if (ks.length >= want) break; if (busy.has(sent[k.i]) || used.has(k.w)) continue; busy.add(sent[k.i]); used.add(k.w); ks.push(k); }
  return { src: 'ai', titles: pickTitles(d.titles || [], lines, titles), keys: ks.sort((a, b) => a.i - b.i), hook: ok(d.hook) && d.hook < 8 ? d.hook : r.hook, turn: (d.turn || []).filter(ok).length ? d.turn.filter(ok) : r.turn, num: r.num, end: ok(d.end) ? d.end : r.end, template: d.template || topic, mood: d.mood || '' };
}
// 在字幕文字裡標出重點詞（*詞*）；原本使用者自己標的不動
const mark = (text, k) => (/\*/.test(text) ? text : text.slice(0, k.a) + '*' + text.slice(k.a, k.b) + '*' + text.slice(k.b));

// ---------- 推近 ----------
const LV = { low: .5, mid: 1, high: 1.4 }, STEPZ = [1, 1.08, 1.15], HOOKD = 3;
/* 推近時間表 [{ t, z, to?, d? }]：從 t 開始放大 z 倍；有 to 表示 d 秒內慢慢推到 to
   cuts：同一支影片裡的剪接點；sents：句子開頭；兩次變化至少間隔 2 秒
   mode：cut 只在剪接點、talk 太久沒變化時也在句子開頭、fast 更密、slow 每段慢慢推近 */
function zoomPlan({ cuts = [], sents = [], dur, mode = 'talk', lv = 'mid', hook = true }) {
  const k = LV[lv] ?? 1, Z = STEPZ.map((z) => 1 + (z - 1) * k), out = []; if (mode === 'none' && !hook) return out; let i = 0, last = 0;
  if (hook) { out.push({ t: 0, z: 1, to: Z[1], d: Math.min(HOOKD, Math.max(.5, dur)) }); i = 1; } else out.push(mode === 'slow' ? { t: 0, z: 1, to: Z[1], d: 9 } : { t: 0, z: 1 });
  if (mode === 'none') return out; const GAP = 2, idle = { cut: 1e9, talk: 6, fast: 3, slow: 9 }[mode] ?? 6, ev = [...cuts.map((t) => [t, 1]), ...sents.map((t) => [t, 0])].filter(([t]) => t > .5 && t < dur - .8).sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  for (const [t, cut] of ev) {
    if (t - last < Math.max(GAP, cut ? 0 : idle) - 1e-6) continue; i = (i + 1) % 3; last = t;
    if (mode === 'slow') { const up = out.length % 2 === 0; out.push({ t, z: up ? 1 : Z[1], to: up ? Z[1] : 1, d: 9 }); } else out.push({ t, z: Z[i] });
  }
  return out;
}
const ease = (x) => 1 - Math.pow(1 - x, 2);
function zoomAt(plan, t) { let p = null; for (const x of plan) { if (x.t > t + 1e-6) break; p = x; } if (!p) return 1; return p.to == null ? p.z : p.z + (p.to - p.z) * ease(Math.min(1, Math.max(0, (t - p.t) / p.d))); }
/* 放大後畫面的位置：以臉為中心放大，頭頂不可以被切掉；畫面一定蓋住原本的範圍
   r：放大前的畫面位置 { x, y, w, h }；f：臉在畫面裡的比例位置 { x, y, w, h }（沒有就以中心偏上為準）；W、H：成片大小 */
function zoomRect(r, z, f, W, H) {
  if (z <= 1.0005) return r; const cx = f ? r.x + f.x * r.w : W / 2, cy = f ? r.y + f.y * r.h : H * .45, ax = Math.min(W, Math.max(0, cx)), ay = Math.min(H, Math.max(0, cy)); let x = ax - (ax - r.x) * z, y = ay - (ay - r.y) * z; const w = r.w * z, h = r.h * z;
  if (f) { const top0 = r.y + (f.y - f.h * .95) * r.h, top = y + (f.y - f.h * .95) * h, m = Math.min(Math.max(0, top0), H * .02); if (top < m) y += m - top; }
  if (r.x <= 0 && r.x + r.w >= W) x = Math.min(0, Math.max(W - w, x)); if (r.y <= 0 && r.y + r.h >= H) y = Math.min(0, Math.max(H - h, y)); return { x, y, w, h };
}

// ---------- 音效 ----------
/* 任何 10 秒內最多 2 個；開場、轉折、數字、重點詞依序優先。ev：[[時間, 種類]]；busy：手動加的音效時間，避開不重疊 */
const PRI = { hook: 4, turn: 3, num: 2, key: 1 };
function sfxPlan(ev, { lv = 'mid', busy = [], win = 10, dur = 1e9 } = {}) {
  const cap = lv === 'low' ? 1 : 2, gap = lv === 'high' ? 1.5 : 3, got = [], fits = (t) => { const a = [...got.map((x) => x[0]), t].sort((x, y) => x - y); for (let i = 0; i + cap < a.length; i++) if (a[i + cap] - a[i] < win) return false; return !got.some((x) => Math.abs(x[0] - t) < gap) && !busy.some((x) => Math.abs(x - t) < .6); };
  for (const [t, k] of ev.filter(([t]) => t >= 0 && t < dur - .3).sort((a, b) => PRI[b[1]] - PRI[a[1]] || a[0] - b[0])) if (fits(t)) got.push([t, k]);
  return got.sort((a, b) => a[0] - b[0]);
}

// ---------- 音樂 ----------
const DUCK = Math.pow(10, -12 / 20);
/* 有人說話時音樂降 12 dB，說完平順回升。ranges：成片上說話的 [起, 訖]；回傳 [[時間, 倍數], …] */
function duckPlan(ranges, { depth = DUCK, pre = .15, down = .2, hold = .35, up = .7 } = {}) {
  const m = []; for (const [a, b] of ranges.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) { const l = m[m.length - 1]; if (l && a - l[1] < pre + down + hold + up + .3) l[1] = Math.max(l[1], b); else m.push([a, b]); }
  const p = []; for (const [a, b] of m) { const s = a - pre - down; if (s <= 0) p.push([0, depth]); else p.push([s, 1], [s + down, depth]); p.push([b + hold, depth], [b + hold + up, 1]); }
  return p.length ? p : [[0, 1]];
}
const curve = (p, t) => { let i = 0; while (i < p.length && p[i][0] <= t) i++; if (!i) return p[0][1]; if (i >= p.length) return p[p.length - 1][1]; const [t0, a] = p[i - 1], [t1, b] = p[i]; return t1 > t0 ? a + (b - a) * (t - t0) / (t1 - t0) : b; };
const mulCurve = (a, b) => { const ts = [...new Set([...a, ...b].map((x) => +x[0].toFixed(4)))].sort((x, y) => x - y); return ts.map((t) => [t, curve(a, t) * curve(b, t)]); };
/* 音量限制器：先看後面 4 毫秒的最大值，超過上限就先平順降下來，不會破音。st 在各段之間延續 */
function limiter(st, chans, sr = 48000, ceil = .89) {
  const n = chans[0].length, hop = Math.max(1, Math.round(sr * .001)), m = Math.ceil(n / hop), need = new Float32Array(m + 5).fill(1); let hit = false;
  for (let k = 0; k < m; k++) { let p = 0; for (const c of chans) for (let i = k * hop, e = Math.min(n, i + hop); i < e; i++) { const v = c[i] < 0 ? -c[i] : c[i]; if (v > p) p = v; } if (p > ceil) { need[k] = ceil / p; hit = true; } }
  let g = st.g ?? 1; if (!hit && g > .9999) { st.g = 1; return 1; } let low = 1; const rel = 1 - Math.exp(-1 / 120);
  for (let k = 0; k < m; k++) { const tgt = Math.min(need[k], need[k + 1], need[k + 2], need[k + 3], need[k + 4]), g0 = g; g = tgt < g ? Math.max(tgt, g - (g - tgt) * .5 - .002) : g + (tgt - g) * rel; if (g > need[k]) g = need[k]; const a = Math.min(g0, need[k]); for (const c of chans) for (let i = k * hop, e = Math.min(n, i + hop), j = 0; i < e; i++, j++) { const v = c[i] * (a + (g - a) * j / hop); c[i] = v > ceil ? ceil : v < -ceil ? -ceil : v; } low = Math.min(low, g); }
  st.g = g; return low;
}
/* 人聲響度：只看說話的部分，回傳 { rms, gain }；gain 把人聲調到固定大小（−18 dB），最多加 12 dB、減 6 dB */
function loud(a, ranges, sr = 16000, target = -18) {
  const fr = Math.round(sr * .02), e = []; for (const [s, t] of ranges) for (let i = Math.floor(s * sr); i + fr <= Math.min(a.length, t * sr); i += fr) { let v = 0; for (let j = 0; j < fr; j++) v += a[i + j] * a[i + j]; e.push(v / fr); }
  if (e.length < 25) return { rms: null, gain: 1 }; const mx = [...e].sort((x, y) => x - y)[Math.floor(e.length * .95)], on = e.filter((v) => v > mx * .01), rms = Math.sqrt(on.reduce((x, y) => x + y, 0) / on.length), db = 20 * Math.log10(rms || 1e-9); if (db < -55) return { rms: db, gain: 1 };
  return { rms: Math.round(db * 10) / 10, gain: Math.round(Math.pow(10, Math.min(12, Math.max(-6, target - db)) / 20) * 1000) / 1000 };
}

// ---------- 安全區 ----------
/* 各平台介面大致會遮住的範圍（占畫面比例），用在直式 9:16。依公開的廣告安全區整理：IG Reels 上 14%、下 35%、左右 6%；
   YouTube Shorts 上 288、下 672、左 48、右 192 像素；TikTok 上 240、下 660、左右 120 像素。右側按鈕欄只在畫面中下方 */
const SAFE = {
  ig: { n: 'IG Reels', top: .14, bottom: .35, side: .06, col: .12, from: .5 },
  tt: { n: 'TikTok', top: .125, bottom: .344, side: .111, col: .148, from: .42 },
  yt: { n: 'YouTube Shorts', top: .15, bottom: .35, side: .045, col: .178, from: .4 },
};
const AVOID = { top: .152, bottom: .352, title: .77, sub: .64 }; // 三個平台都避開：標題與字幕的上下界、最大寬度
const fitY = (cy, h, H) => { const a = H * AVOID.top + h / 2, b = H * (1 - AVOID.bottom) - h / 2; return b < a ? (a + b) / 2 : Math.min(b, Math.max(a, cy)); };

const HLK = { nums, numSpans, hasNum, titleOk, tidy, pickTitles, checkKeys, ruleKeys, ruleMarks, analyze, mark, zoomPlan, zoomAt, zoomRect, sfxPlan, duckPlan, curve, mulCurve, limiter, loud, SAFE, AVOID, fitY, LV, STEPZ, HOOKD, DUCK, MAXT };
globalThis.HLK = HLK;
})();
