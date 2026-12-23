/* 找出口播裡可以剪掉的「重講」「口吃」「語助詞」（純計算、不連網路，可單獨測試）
   輸入：一段影片的逐字稿 [{ c:字, s, e, p:後面的標點, q:時間是估的 }]（依時間排好）與聲音；輸出：要剪掉的時間區間
   原則：寧可少剪，不可誤刪。重講時保留最後一次完整的說法；像重講但不確定的只列出來（off），不自動剪；「那個社區」「就是把…」這種有意義的用法不動 */
'use strict';
(() => {
const T = globalThis.HLT, STRONG = /[。？！…?!]/, NUM = /[0-9零一二三四五六七八九十百千萬億兩半%]/, NEG = /[不沒無別未非]/, LIGHT = /[的了啊呢吧喔哦嗯呃就是也都啦嘛欸在很]/, KEEP = /[\p{L}\p{N}%％.]/u;
const FIL = /^[嗯呃唔ㄜ痾噢恩欸]$/, FILPY = new Set(['en', 'e', 'ng', 'eng', 'ren', 'neng', 'wu', 'wen', 'hen', 'ei', 'n', 'm']); // 語助詞常被聽成「能、人、惡」
const STU = new Set(['就是', '然後', '那個', '這個', '因為', '所以', '但是', '如果', '我們', '你們', '他們', '它們', '可是', '其實', '而且', '或者', '還有', '不過', '應該', '我覺得', '就是說', '就是要', '我', '你', '他', '她', '它', '這', '那', '在', '就', '和', '跟']);
const LONE = new Set(['那個', '就是', '這個', '就是說']); // 前後都有停頓、單獨說出來的才算語助詞
const CONJ = /(但是|所以|然後|因為|就是|其實|這個|那個|還有|不過|可是|而且|如果|或者|以及|另外)$/, EWORD = /[惡餓額][化意性劣魔夢習行度外頭了補]|[險可罪善凶兇飢金總差名餘限配][惡餓額]/;
const DG = { 0: 'ling', 1: 'yi', 2: 'er', 3: 'san', 4: 'si', 5: 'wu', 6: 'liu', 7: 'qi', 8: 'ba', 9: 'jiu' };
// 讀音相近就算同一個字（ㄓㄗ、ㄌㄋ、ㄣㄥ不分），辨識結果每次可能寫成不同的同音字
const norm = (p) => p.replace(/^zh/, 'z').replace(/^ch/, 'c').replace(/^sh/, 's').replace(/^l/, 'n').replace(/ng$/, 'n').replace(/^h(?=u)/, 'f');
// 「等一下，我重講一次」「不對」這種口令。整個子句都是這些詞才算
const PRE = '^(?:(?:deng yi xia|deng xia|deng deng|bu dui|bu shi|bu hao yi si|dui bu qi|bao qian|wo men|wo|na|hao|lai|zai|a|ai|ei|o|en|e|gang gang|gang cai|zhe bian|zhe ge|zhe yi|zhe duan|zhe ju) )*';
const AGAIN = new RegExp(PRE + '(?:chong|zhong|cong)(?: xin)? (?:jiang|lu|shuo|nian|lai)(?: yi)?(?: ci| bian| xia)?$'), WRONG = new RegExp(PRE + '(?:jiang|shuo|nian) cuo(?: le)?$'), CUTIT = /^(?:qing )?(?:zhe duan |zhe ju )?(?:jian|ka) diao$/;
const WEAK = new RegExp(PRE + '(?:bu dui|deng yi xia|deng xia|deng deng|bu hao yi si|dui bu qi|bao qian|zai (?:lai|jiang|shuo) yi (?:ci|bian)|ng)(?: le| a)?$');

/* 說話聲的位置：每 20 毫秒的音量低於門檻就是安靜 */
function voice(a) {
  if (!a || !globalThis.HLA) return null; const e = HLA.energy(a), thr = HLA.quietLevel(e).thr, H = .02, n = e.length, q = []; let st = -1;
  for (let k = 0; k <= n; k++) { const quiet = k < n && e[k] < thr; if (quiet && st < 0) st = k; if (!quiet && st >= 0) { if (k - st >= 3) q.push([st * H, k * H]); st = -1; } }
  // 兩個字之間沒有停頓時，取音量最小的時間點
  const dip = (t0, t1) => { let m = Infinity, at = (t0 + t1) / 2; for (let k = Math.max(0, Math.floor(t0 / H)); k <= Math.min(n - 1, Math.ceil(t1 / H)); k++) if (e[k] < m) { m = e[k]; at = (k + .5) * H; } return at; };
  return { q, dip, end: n * H };
}

/* 最長共同子序列：A、B 是字的編號，eq 判斷是不是同一個字。回傳配對 [[a, b], …] */
function match(A, B, eq) {
  const n = A.length, m = B.length, w = m + 1, D = new Uint16Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i * w + j] = eq(A[i], B[j]) ? D[(i + 1) * w + j + 1] + 1 : Math.max(D[(i + 1) * w + j], D[i * w + j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (eq(A[i], B[j])) { out.push([A[i++], B[j++]]); } else if (D[(i + 1) * w + j] >= D[i * w + j + 1]) i++; else j++; }
  return out;
}

/* 把字放回真正的聲音段落：辨識的時間在停頓附近會差 0.2～0.9 秒（常把停頓算進下一個字），
   所以用「離原本時間多遠」＋「這段聲音的長度裝不裝得下這些字」一起找最合理的分法。
   回傳 gaps[i]＝第 i 個字前面的停頓 [安靜開始, 安靜結束, 最長的一段]，spare＝裡面沒有字的聲音 */
function layout(cs, V, min = .12) {
  const n = cs.length, sil = V.q.filter((x) => x[1] - x[0] >= min), isl = []; let u = 0; for (const [x, y] of sil) { if (x - u >= .04) isl.push([u, x]); u = y; } if (V.end - u >= .04) isl.push([u, V.end]);
  const gaps = new Array(n + 1).fill(null), spare = [], m = isl.length; if (!m) return { gaps, spare };
  const syl = cs.map((x) => (/[%％]/.test(x.c) ? 3 : /[0.]/.test(x.c) ? .7 : T.HAN.test(x.c) || /[1-9]/.test(x.c) ? 1 : .5)), pre = [0]; for (const x of syl) pre.push(pre[pre.length - 1] + x);
  const mid = cs.map((x) => (x.s + x.e) / 2), lo = cs[0].s - 1.5, hi = cs[n - 1].e + 1.5, r = clamp(isl.reduce((t, [a, b]) => t + (b > lo && a < hi ? b - a : 0), 0) / pre[n], .12, .34);
  const we = T.wordEnds(cs), pen = cs.map((_, i) => (!i ? 0 : STRONG.test(cs[i - 1].p || '') ? -.25 : cs[i - 1].p ? -.12 : we[i - 1] ? 0 : .3)); // 停頓多半在標點，很少在詞的中間
  const dist = (x, [a, b]) => (x < a ? (a - x) * .6 : x > b ? (x - b) * 1.1 : 0), first = (t) => { let a = 0, b = n; while (a < b) { const k = (a + b) >> 1; if (mid[k] < t) a = k + 1; else b = k; } return a; };
  // best[j]：前 j 個字都放好的最小成本；一段一段聲音往後推
  let best = new Map([[0, 0]]); const from = [];
  for (let t = 0; t < m; t++) {
    const I = isl[t], D = I[1] - I[0], j0 = first(I[1] - 1.1), j1 = Math.min(n, first(I[1] + 1.3)), nx = new Map(), fr = new Map();
    for (const [i, c0] of best) {
      const put = (j, c) => { const v = nx.get(j); if (v == null || c < v) { nx.set(j, c); fr.set(j, i); } };
      put(i, c0 + Math.min(1.2, D * .9)); // 這段聲音裡沒有字
      let d = 0; for (let j = i + 1; j <= j1; j++) { d += dist(mid[j - 1], I); if (d > 9) break; if (j >= j0) put(j, c0 + d + Math.abs(D - (pre[j] - pre[i]) * r) * 1.1 + pen[i]); }
    }
    // 太早或太晚的狀態沒有用，只留附近的
    best = new Map([...nx].filter(([j]) => j >= first(I[1] - 2.2))); if (!best.size) best = nx; from.push(fr);
  }
  if (!best.has(n)) return null; const at = new Array(m); let j = n; for (let t = m - 1; t >= 0; t--) { const i = from[t].get(j); at[t] = [i, j]; j = i; }
  let last = -1; const seg = []; at.forEach(([i, k], t) => { if (k > i) seg.push([isl[t][0], isl[t][1], i, k]); if (k <= i) { spare.push([isl[t][0], isl[t][1], i, t ? isl[t][0] - isl[t - 1][1] : 9, t + 1 < m ? isl[t + 1][0] - isl[t][1] : 9]); return; } const a = last >= 0 ? isl[last][1] : sil.length && sil[0][0] < isl[t][0] ? sil[0][0] : isl[t][0]; if (isl[t][0] - a >= .04) { let g = 0; for (const [x, y] of sil) if (x >= a - .001 && y <= isl[t][0] + .001) g = Math.max(g, y - x); gaps[i] = [a, isl[t][0], g]; } last = t; });
  if (last >= 0 && sil.length) { const a = isl[last][1], y = sil.filter((x) => x[0] >= a - .001); if (y.length) gaps[n] = [a, y[y.length - 1][1], Math.max(...y.map((x) => x[1] - x[0]))]; }
  return { gaps, spare, seg, r, syl };
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function takes(cs, { a = null, py = null, words = true, from = 0, to = Infinity } = {}) {
  const n = cs.length, out = []; if (!n) return out;
  const V = voice(a), mid = (i) => (cs[i].s + cs[i].e) / 2, txt = (i, j) => T.toText(cs.slice(i, j)).replace(/[，。、；：…]+$/, '');
  let P = null; if (py) { try { P = py(cs.map((x) => x.c).join('')); if (P.length !== n) P = null; } catch (e) { P = null; } }
  const raw = cs.map((x, i) => (DG[x.c] || (P && T.HAN.test(x.c) ? P[i] : x.c.toLowerCase()))), key = raw.map((x, i) => (cs[i].c === '兩' ? 'er' : norm(x))), eq = (x, y) => cs[x].c === cs[y].c || key[x] === key[y];
  const we = T.wordEnds(cs), wordAt = (i) => i === 0 || !!we[i - 1] || !!cs[i - 1].p;
  const lay = V && layout(cs, V), gaps = lay ? lay.gaps : new Array(n + 1).fill(null); if (!lay) for (let i = 1; i < n; i++) if (cs[i].s - cs[i - 1].e > .06) gaps[i] = [cs[i - 1].e, cs[i].s, cs[i].s - cs[i - 1].e];
  const gap = (i) => gaps[i], gl = (i) => gaps[i]?.[2] || 0;
  const strong = (i) => i === 0 || i === n || STRONG.test(cs[i - 1].p || '') || gl(i) >= .45, brk = (i) => strong(i) || !!cs[i - 1].p || gl(i) >= .16;
  // 剪接點：前面留 lead、後面留 tail 秒的呼吸；沒有停頓就剪在音量最小的地方
  const begin = (i, lead) => { const g = gap(i); if (g) return Math.max(from, Math.min(g[0] + lead, g[1])); if (i === 0) return Math.max(from, cs[0].s - .05); return V ? V.dip(mid(i - 1), mid(i)) : cs[i].s; };
  const finish = (i, tail, s0 = 0) => { const g = gap(i); if (g) return Math.min(to, Math.max(g[1] - tail, g[0])); if (i >= n) return Math.min(to, cs[n - 1].e + .05); return V ? V.dip(Math.max(s0 + .1, mid(i - 1)), Math.max(s0 + .14, mid(i))) : cs[i].s; };
  const dead = new Uint8Array(n), guess = []; // dead：已經決定剪掉的字；guess：不確定的
  const safe = (i, j) => !cs.slice(i, j).some((x) => x.q) || ((i === 0 || gl(i) >= .2) && (j === n || gl(j) >= .2)); // 沒有逐字時間（本機辨識）只剪在明顯的停頓上
  const add = (k, i, j, keep, o = {}) => { const s = begin(i, o.lead ?? .11), e = finish(j, o.tail ?? .09, s); if (e - s < .08 || !safe(i, j)) return false; const c = { k, s: +s.toFixed(3), e: +e.toFixed(3), i, j, txt: txt(i, j), keep }; if (o.off) { c.off = 1; guess.push(c); return true; } out.push(c); for (let x = i; x < j; x++) dead[x] = 1; return true; };

  // ---------- 重講 ----------
  const cl = []; for (let i = 0, k = 0; i <= n; i++) if (i && (i === n || cs[i - 1].p || gl(i) >= .3)) { cl.push([k, i]); k = i; } // 子句
  const mark = ([i, j]) => { if (j - i > 14) return 0; const s = raw.slice(i, j).join(' '); if (WRONG.test(s) || CUTIT.test(s)) return 2; if (AGAIN.test(s)) return !cs.slice(i, j).some((x) => /[重蟲崇衝沖充]/.test(x.c)) ? 1 : /(ci|bian)$|^(wo|deng|bu dui|bu hao|bao qian|dui bu)/.test(s) ? 3 : 2; return WEAK.test(s) ? 1 : 0; }; // 3：一定是口令，2：後面有重講才算，1：後面有很像的重講才算
  const mk = cl.map(mark), clAt = new Map(cl.map(([i], k) => [i, k])), clEnd = (i) => { for (const [, e] of cl) if (e > i) return e; return n; };
  for (let j = 1; j < n; j++) {
    if (dead[j] || !brk(j) || (clAt.has(j) && mk[clAt.get(j)])) continue; // 口令本身不當作「重講的那一次」
    // 前面緊接著的口令
    let mi = j, ms = 0; if (clAt.has(j)) for (let b = clAt.get(j) - 1; b >= 0 && mk[b]; b--) { ms = Math.max(ms, mk[b]); mi = cl[b][0]; }
    if (dead[mi]) mi = j; let ends = 0, hit = -1, may = -1; const lim = ms ? 60 : 90;
    for (let i = mi - 1; i >= 0 && mi - i <= lim && ends <= 3 && cs[j].s - cs[i].s < 30; i--) {
      if (i + 1 < mi && strong(i + 1) && !dead[i]) ends++; if (ends > 3) break; if (dead[i] || !eq(i, j) || !wordAt(i)) continue;
      const A = []; for (let x = i; x < mi; x++) if (!dead[x] && !FIL.test(cs[x].c)) A.push(x); const L = A.length; if (!L) continue;
      const B = []; for (let y = j; y < n && B.length < L * 1.3 + 3; y++) if (!FIL.test(cs[y].c)) B.push(y);
      let run = 0; while (run < L && run < B.length && eq(A[run], B[run])) run++;
      if (run < (ms >= 2 ? 2 : Math.min(3, L))) continue; const M = match(A, B, eq), inA = new Set(M.map((x) => x[0])), inB = new Set(M.map((x) => x[1])), yb = M[M.length - 1][1];
      const ua = A.filter((x) => !inA.has(x)), ub = B.filter((y) => y < yb && !inB.has(y)), hard = [...ua, ...ub].some((x) => NUM.test(cs[x].c) || NEG.test(cs[x].c)), miss = ua.filter((x) => !LIGHT.test(cs[x].c)).length, sim = M.length / L;
      const midC = !strong(i), cont = yb + 1 < n && !brk(yb + 1), adj = mi === j && i + L === j && L === run; // cont：第二次在同一句裡接著講下去，表示第一次沒講完
      if (!hard && !ua.length && ub.length <= Math.max(1, L * .12)) {
        const need = ms ? 2 : cont ? (midC && !brk(i) ? (adj ? 3 : 7) : midC ? (adj ? 3 : 5) : 4) : strong(j) && !midC ? 6 : 8;
        if (L >= need) { hit = i; continue; } // 繼續往前找：可能連更前面一句也一起重講了
        if (L >= 5 && !midC && cont) may = i;
      } else if (!hard && !midC && L >= 10 && miss <= L / 12 && sim >= .8 && inA.has(A[L - 1]) && inA.has(A[L - 2])) { hit = i; continue; } // 中間有字辨識得不一樣（結尾不同算不同的內容）
      if (ms >= 2 && !midC && run >= 2 && L <= 45) { hit = hit < 0 ? i : hit; continue; }                       // 說「重來」：從同樣開頭的那一句開始都不要
      if (ms === 1 && !midC && run >= 4 && run >= L * .4) { hit = hit < 0 ? i : hit; continue; }
      if (!midC && hit < 0 && may < 0 && ((run >= 8 && L - run <= Math.max(3, run * .5)) || (run >= 5 && L - run <= 5 && gl(j) >= .5 && !STRONG.test(cs[mi - 1].p || '')))) may = i; // 開頭一樣、後面不同：可能是重講，也可能是對照句
    }
    if (hit >= 0) { if (add('rep', hit, j, txt(j, clEnd(j)))) continue; }
    if (ms >= 2) { let k = clAt.get(j) - 1; while (k > 0 && mk[k - 1]) k--; const m0 = cl[k][0]; if (!dead[m0]) { add('rep', m0, j, '', ms === 3 ? {} : { off: 1 }); let p = m0; while (p > 0 && !strong(p)) p--; if (p === m0 && p > 0) { p--; while (p > 0 && !strong(p)) p--; } if (p < m0 && !dead[p]) add('rep', p, m0, txt(j, clEnd(j)), { off: 1 }); } continue; } // 找不到重講的內容：只剪口令，前一句列出來給人決定
    if (may >= 0 && !dead[may]) add('rep', may, j, txt(j, clEnd(j)), { off: 1 });
  }
  // 後面那次沒講完、前面那次是完整的：剪掉後面沒講完的
  const st = []; for (let i = 0; i < n; i++) if (strong(i)) st.push(i); st.push(n);
  for (let k = 1; k < st.length - 1; k++) {
    const j = st[k], je = st[k + 1]; if (dead[j] || je - j < 5 || je - j > 40) continue;
    for (let h = k - 1; h >= Math.max(0, k - 3); h--) { const i = st[h], ie = st[h + 1]; if (dead[i]) continue; let r = 0; while (j + r < je && i + r < ie && eq(i + r, j + r)) r++; if (r === je - j && ie - i - r >= 2) { add('rep', j, je, txt(i, ie), STRONG.test(cs[je - 1].p || '') && !/…/.test(cs[je - 1].p) ? { off: 1 } : {}); break; } }
  }

  // ---------- 口吃、語助詞（要有逐字時間才剪句子裡面的） ----------
  if (words) {
    for (let j = 1; j < n; j++) for (let L = Math.min(3, j, n - j); L >= 1; L--) {
      const i = j - L, u = cs.slice(i, j).map((x) => x.c).join(''); if (dead[i] || dead[j] || cs[i].q || u !== cs.slice(j, j + L).map((x) => x.c).join('') || !STU.has(u)) continue;
      if (gl(j) < (L === 1 ? .1 : .06) && !cs[j - 1].p) continue; // 「看看」「一個一個」這種疊字不動
      add('stu', i, j, u, { lead: .08, tail: .08 }); break;
    }
    for (let i = 0; i < n; i++) {
      if (dead[i] || cs[i].q) continue; const alone = (x, y, m = .12) => gl(x) >= m && (gl(y) >= m || y === n) && gap(x) !== gap(y), o = { lead: .08, tail: .08 };
      if (FIL.test(cs[i].c) && (gl(i) >= .06 || gl(i + 1) >= .06 || cs[i].p || i === 0 || cs[i - 1].p)) { let j = i + 1; while (j < n && FIL.test(cs[j].c)) j++; add('fil', i, j, '', o); continue; }
      if (V && P && FILPY.has(P[i]) && T.HAN.test(cs[i].c) && alone(i, i + 1)) { const g0 = gap(i), g1 = gap(i + 1); if (g1 && g1[0] - g0[1] > .08 && g1[0] - g0[1] < .9) { add('fil', i, i + 1, '', o); continue; } }
      // 「但是惡我們還要…」：連接詞後面單獨一個「惡、餓、額」，不是詞的一部分
      if (P && P[i] === 'e' && T.HAN.test(cs[i].c) && i >= 2 && i + 1 < n && CONJ.test(cs.slice(Math.max(0, i - 2), i).map((x) => x.c).join('')) && !cs.slice(i - 1, i + 2).map((x) => x.c).join('').match(EWORD)) { add('fil', i, i + 1, '', o); continue; }
      for (const L of [2, 3]) if (V && i + L <= n && LONE.has(cs.slice(i, i + L).map((x) => x.c).join('')) && alone(i, i + L, .18)) { add('fil', i, i + L, '', o); break; }
      // 前後停頓都很明顯、只有一個字（「不，」「不餓，」）：可能是語助詞被聽錯，也可能真的這樣說，只列出來讓人決定
      if (V && !dead[i] && i > 0) for (const L of [1, 2]) if (i + L < n && gl(i) >= .3 && gl(i + L) >= .3 && gap(i) !== gap(i + L) && (L === 1 ? T.HAN.test(cs[i].c) && !/[對好是會有沒行錯來]/.test(cs[i].c) : P && P[i + 1] === 'e' && T.HAN.test(cs[i + 1].c))) { const g0 = gap(i), g1 = gap(i + L); if (g1[0] - g0[1] < .8) { add('fil', i, i + L, '', { ...o, off: 1 }); break; } }
    }
    // 辨識沒有寫出來的短聲音（多半是「嗯」、清喉嚨）：前後都有明顯停頓、裡面沒有任何字
    for (const [x, y, i, g0, g1] of lay?.spare || []) {
      if (y - x > .6 || y - x < .16 || g0 < .3 || g1 < .3 || x < from || y > to || !i || i >= n || cs[i - 1].q || cs[i].q || /[0-9%％]/.test(cs[i - 1].c + cs[i].c) || out.some((o) => o.s < y && o.e > x)) continue; // 數字常寫成「34%」，時間對不準，不判斷
      out.push({ k: 'fil', s: +(x - g0 + .08).toFixed(3), e: +(y + g1 - .08).toFixed(3), i, j: i, txt: '（沒有內容的聲音）', keep: '' });
    }
  }
  return out.concat(guess.filter((g) => !out.some((o) => o.s < g.e && o.e > g.s && Math.min(o.e, g.e) - Math.max(o.s, g.s) > .3))).sort((p, q) => p.s - q.s);
}

/* 逐字時間校正：把字放回真正的聲音段落（停頓後第一個字常被標得太早），字幕與逐字效果才會準 */
function refine(cs, a) {
  if (cs.length < 2) return cs; const V = voice(a), L = V && layout(cs, V); if (!L) return cs; const o = cs.map((x) => ({ ...x }));
  const spread = (i, j, t0, t1) => { const w = L.syl.slice(i, j).reduce((x, y) => x + y, 0) || 1; let t = t0; for (let k = i; k < j; k++) { const d = (t1 - t0) * L.syl[k] / w; o[k].s = t; o[k].e = t += d; } };
  for (const [u, v, i, j] of L.seg) {
    for (let k = i; k < j; k++) { o[k].s = clamp(o[k].s, u, v); o[k].e = clamp(o[k].e, o[k].s, v); }
    const tight = L.r * .7; let K = 1; while (i + K < j && o[i + K - 1].e - u < tight * K) K++; if (K > 1 || o[i].e - u < tight) spread(i, i + K, u, Math.max(o[i + K - 1].e, Math.min(v, u + L.r * K)));
    let Z = 1; while (j - Z > i && v - o[j - Z].s < tight * Z) Z++; if (j - Z > i && Z > 1) spread(j - Z, j, Math.max(o[j - Z - 1].s + .04, Math.min(o[j - Z].s, v - L.r * Z)), v);
    for (let k = i + 1; k < j; k++) { if (o[k].s < o[k - 1].s + .02) o[k].s = o[k - 1].s + .02; if (o[k - 1].e > o[k].s) o[k - 1].e = o[k].s; if (o[k].e < o[k].s) o[k].e = o[k].s + .02; }
  }
  return o;
}

/* 剪掉重講與語助詞之後重新斷行：重講的部分自成一行（還原時字幕還在），語助詞不顯示在字幕上 */
function relines(cs, cuts, opt) {
  const tag = new Int32Array(cs.length); cuts.forEach((c, k) => { for (let i = c.i; i < c.j; i++) tag[i] = c.k === 'rep' ? k + 1 : c.off ? 0 : -1; });
  const out = []; let cur = [], t = 0, sh = 0, hush = 0;
  const flush = () => {
    if (cur.length) {
      const ls = T.pad(T.lines(cur, opt)), c = t > 0 ? cuts[t - 1] : null;
      for (const l of ls) { const a = l.cs[0], b = l.cs[l.cs.length - 1]; l.s += a.sh; l.e += b.sh; l.cs = l.cs.map((x) => ({ c: x.c, s: x.s + x.sh, e: x.e + x.sh, p: x.p, q: x.q })); if (c) { l.s = Math.max(l.s, c.s); l.e = Math.min(l.e, c.e); } if (l.e - l.s > .05) out.push(l); }
    }
    cur = []; sh = 0;
  };
  cs.forEach((x, i) => {
    if (tag[i] < 0) { const l = cur[cur.length - 1]; if (l && x.p && !l.p && /[，。？！]/.test(x.p)) l.p = x.p; hush = 1; return; }
    if (tag[i] !== t) { flush(); t = tag[i]; hush = 0; }
    const l = cur[cur.length - 1]; if (hush && l) sh += Math.max(0, x.s - sh - l.e - .05); hush = 0; // 語助詞剪掉之後前後是連著的，斷行時當作沒有停頓
    cur.push({ ...x, s: x.s - sh, e: x.e - sh, sh });
  }); flush();
  out.sort((a, b) => a.s - b.s); for (let i = 0; i + 1 < out.length; i++) if (out[i].e > out[i + 1].s - .02) out[i].e = Math.max(out[i].s + .1, out[i + 1].s - .02);
  return out;
}

/* 字幕上每個字的時間：文字改過也對得回來（沒改的字用原本的時間，新的字補在中間）
   回傳 [{ ch, s, e, hl:是不是 *重點*, mark:標點或空白 }]，依照文字順序 */
function align(text, w, s, e) {
  const g = []; let hl = false; for (const ch of String(text)) { if (ch === '*') { hl = !hl; continue; } g.push({ ch, hl, mark: !KEEP.test(ch) }); }
  const b = g.filter((x) => !x.mark), n = b.length; if (!n) { g.forEach((x) => { x.s = s; x.e = e; }); return g; }
  const src = (w || []).map(([c, x, y]) => ({ c, s: x, e: y }));
  if (src.length && src.length === n) b.forEach((x, i) => { x.s = src[i].s; x.e = src[i].e; });
  else if (src.length) {
    const M = match(b.map((_, i) => i), src.map((_, i) => i), (i, j) => b[i].ch === src[j].c); let k = 0, last = src[0].s;
    M.forEach(([i, j]) => { b[i].s = src[j].s; b[i].e = src[j].e; });
    while (k < n) { if (b[k].s != null) { last = b[k].e; k++; continue; } let z = k; while (z < n && b[z].s == null) z++; const end = z < n ? b[z].s : src[src.length - 1].e, d = Math.max(0, end - last) / (z - k); for (let q = k; q < z; q++) { b[q].s = last + d * (q - k); b[q].e = b[q].s + d; } k = z; }
  } else { const d = (e - s) / n; b.forEach((x, i) => { x.s = s + d * i; x.e = x.s + d; }); }
  let p = null; for (const x of g) { if (!x.mark) p = x; else if (p) { x.s = p.s; x.e = p.e; } } p = null; for (let i = g.length - 1; i >= 0; i--) { if (!g[i].mark) p = g[i]; else if (g[i].s == null && p) { g[i].s = p.s; g[i].e = p.e; } }
  return g;
}
/* 剪掉的時間裡的字不顯示；cut(t) 判斷這個時間是不是剪掉了。回傳留下來的字，null 表示沒有變 */
function visible(g, cut) {
  let any = false; const k = g.map((x) => { const c = !x.mark && cut((x.s + x.e) / 2); if (c) any = true; return !c; }); if (!any) return null;
  const out = []; let live = false; g.forEach((x, i) => { if (x.mark) { if (live) out.push(x); } else { live = k[i]; if (live) out.push(x); } });
  while (out.length && /[，、；：]/.test(out[out.length - 1].ch)) out.pop(); return out;
}
const join = (g) => { let t = '', h = false; for (const x of g) { if (x.hl !== h) { t += '*'; h = x.hl; } t += x.ch; } return h ? t + '*' : t; };

/* 字幕 → 逐字稿（給舊專案、手動流程用） */
function charsOf(subs) {
  const out = [];
  for (const x of subs) {
    const est = !(x.w && x.w.length); let l = null;
    for (const g of align(x.text, x.w, x.s, x.e)) { if (g.mark) { if (/\s/.test(g.ch)) { if (l) l.sp = 1; } else if (l) l.p = (l.p || '') + g.ch; continue; } l = { c: g.ch, s: g.s, e: g.e, p: '' }; if (est || (x.w && x.w[0][3])) l.q = 1; out.push(l); }
    if (l && x.p && !(l.p || '').includes(x.p)) l.p = (l.p || '') + x.p;
  }
  return out;
}
Object.assign(T, { voice, layout, refine, takes, relines, charsOf, align, visible, join });
})();
