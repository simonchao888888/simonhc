// 案例的唯一版型：正式案例頁（Project.astro）和後台預覽共用，預覽看到的就是發布後的樣子。
// 只輸出 HTML 字串；所有內容都先經過 esc()。圖片網址由呼叫端的 img(照片, 寬度) 決定。
export const KIND = { before: '改造前', during: '施工中', after: '完工後' };
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** 標題只在標點後換行（reno.css 的 keep-all）。連續 9 個字以上沒有標點，就在靠近中間的詞和詞之間補一個換行點；數字和後面的量詞不分開。輸出 HTML */
const words = new Intl.Segmenter('zh-TW', { granularity: 'word' }), nb = (t) => esc(t).replace(/(\d) (?=\p{Script=Han})/gu, '$1\u00a0');
export const soft = (t) => String(t ?? '').split(/(?<=[，。？！：；、])/).map((p) => {
  if (p.replace(/[，。？！：；、「」]/g, '').length < 9) return nb(p);
  const w = [...words.segment(p)].map((x) => x.segment); let n = 0, at = 0;
  w.slice(0, -1).forEach((x, i) => { n += x.length; if (x.length > 1 && w[i + 1].length > 1 && (!at || Math.abs(n - p.length / 2) < Math.abs(at - p.length / 2))) at = n; });
  return at ? `${nb(p.slice(0, at))}<wbr>${nb(p.slice(at))}` : nb(p);
}).join('');
const has = (v) => v !== undefined && v !== null && v !== '', num = (v) => Number(v).toLocaleString('en-US'), ym = (t) => t.replace(/^(\d{4})-0?(\d+).*$/, '$1 年 $2 月');
export const altOf = (p) => p.alt || `${p.room}，${KIND[p.kind]}`;

/** 依空間分組：每個空間的前、中、後 */
export function rooms(c) {
  const L = c.photos || [], split = new Set(c.split_rooms || []);
  return [...new Set(L.map((p) => p.room))].map((room) => { const of = (k) => L.filter((p) => p.room === room && p.kind === k); return { room, before: of('before'), during: of('during'), after: of('after'), split: split.has(room) }; });
}
/** 首圖和卡片用的那一組前後照：先看指定的封面，再找同角度的空間。整件都沒有改造前的照片時，用施工中和完工後那一組（標籤照實寫施工中） */
export function mainPair(c) {
  const A = rooms(c).filter((r) => r.after.length), R = A.filter((r) => r.before.length), D = A.filter((r) => !r.before.length && r.during.length), own = c.cover && [...R, ...D].find((r) => r.after.some((p) => p.id === c.cover)), r = own || R.find((q) => !q.split) || R[0] || D.find((q) => !q.split) || D[0];
  return r ? { room: r.room, before: r.before[0] || r.during[0], after: own ? r.after.find((p) => p.id === c.cover) : r.after[0], split: r.split } : null;
}
/** 首屏和卡片要一眼看得出差別：先用同角度的前後照；沒有就用同角度的施工中和完工後（標籤照實寫施工中）；都沒有才把不同角度的兩張並排 */
export function heroPair(c) {
  const m = mainPair(c); if (!m || !m.split || c.cover) return m;
  const r = rooms(c).find((q) => !q.split && q.during.length && q.after.length);
  return r ? { room: r.room, before: r.during[0], after: r.after[0], split: false } : m;
}
/** 案例的排列順序：卡片上看得到改造前後的最前面，再來是有改造前照片的，最後是只有施工中的；同一級照傳進來的順序（新的在前） */
export const bySeen = (L) => { const k = (c) => (heroPair(c)?.before.kind === 'before' ? 0 : (c.photos || []).some((p) => p.kind === 'before') ? 1 : 2); return [...L].sort((a, b) => k(a) - k(b)); };
export const costOf = (c) => (has(c.cost_total) ? Number(c.cost_total) : Math.round((c.itemized_cost || []).reduce((a, q) => a + q.amount, 0) / 1000) / 10);
/** 卡片與案例頁上方的重點數字；沒有就不顯示，不補 0 */
export function caseNums(c) {
  const cost = costOf(c), rent = has(c.rent_before) && has(c.rent_after) ? `${num(c.rent_before)} → ${num(c.rent_after)} 元` : has(c.rent_after) ? `${num(c.rent_after)} 元` : '';
  return [['投入', cost ? `${num(cost)} 萬元` : ''], ['月租', rent], ['成交價', has(c.sale_price) ? `${num(c.sale_price)} 萬元` : ''], ['施工', has(c.days) ? `${num(c.days)} 天` : '']].filter((x) => x[1]);
}

const BIG = '(max-width: 1320px) 100vw, 1240px';
export function pic(p, img, { sizes = BIG, eager = false, high = eager } = {}) {
  const w = [640, 1280, 1600].filter((x, i) => !i || x <= p.w * 1.25), one = img.single;
  return `<img src="${esc(img(p, w[Math.min(1, w.length - 1)]))}"${one ? '' : ` srcset="${w.map((x) => `${esc(img(p, x))} ${x}w`).join(', ')}" sizes="${sizes}"`} width="${p.w}" height="${p.h}" alt="${esc(altOf(p))}" loading="${eager ? 'eager' : 'lazy'}"${high ? ' fetchpriority="high"' : ''} decoding="${eager ? 'sync' : 'async'}">`;
}
/** 前後對照：同角度可以拖曳，不同角度就並排。拖曳行為在 scripts/reno/compare.js */
export function compare(pair, img, o = {}) {
  if (pair.split) return `<div class="ab">${['before', 'after'].map((k) => figure(pair[k], img, { ...o, sizes: '(max-width: 700px) 100vw, 610px' })).join('')}</div>`;
  return `<div class="cmp" style="--p:50%"><div class="cmp-a">${pic(pair.after, img, o)}</div><div class="cmp-b">${pic(pair.before, img, { ...o, high: false })}</div><span class="cmp-l${pair.before.kind === 'during' ? ' mid' : ''}" aria-hidden="true">${KIND[pair.before.kind]}</span><span class="cmp-r" aria-hidden="true">完工後</span><i aria-hidden="true"></i><input type="range" min="0" max="100" value="50" aria-label="${esc(pair.room)}：拖曳比較${pair.before.kind === 'during' ? '施工中和完工後' : '改造前後'}" data-l="${KIND[pair.before.kind]}" aria-valuetext="顯示${KIND[pair.before.kind]} 50%"></div>`;
}
export function figure(p, img, o = {}) {
  const tag = `<b class="k k-${p.kind}">${KIND[p.kind]}</b>`;
  if (p.empty) return `<figure class="ph1"><div>${tag}<span>${esc(p.alt || '照片放這裡')}</span></div></figure>`; // 只在私人預覽示範版型
  return `<figure class="ph1"><div>${pic(p, img, { sizes: '(max-width: 700px) 80vw, 400px', ...o })}${tag}</div>${p.alt ? `<figcaption>${esc(p.alt)}</figcaption>` : ''}</figure>`;
}

/** 後台打的多行文字：「・」或「- 」開頭的行排成清單，其他照原本的換行。each：一行就是一項（工項用），冒號結尾的行當成小標 */
export function text(t, each = false) {
  const A = String(t ?? '').split('\n'), re = each && A.filter((L) => L.trim() && !/[：:]\s*$/.test(L)).length > 1 ? /^\s*(?:[・•‧]\s*|[-–*]\s+)?(\S(?:.*[^：:\s])?)\s*$/ : /^\s*(?:[・•‧]\s*|[-–*]\s+)(\S.*)$/;
  const out = []; for (const L of A) { const m = L.match(re), z = out[out.length - 1]; if (m) { if (z?.li) z.li.push(m[1]); else out.push({ li: [m[1]] }); } else if (z?.p) z.p.push(L); else if (L.trim()) out.push({ p: [L] }); }
  return out.map((x) => (x.li ? `<ul class="bl">${x.li.map((q) => `<li>${esc(q.trim())}</li>`).join('')}</ul>` : `<p class="pre">${esc(x.p.join('\n').trim())}</p>`)).join('');
}
const para = (h, t) => (t ? `<h2>${h}</h2>${text(t)}` : ''), blk = (t) => t && `<div>${t}</div>`;
/** 每行都以「屋主：」「Simon：」這類稱呼開頭，就排成對話；否則是一般引述 */
const TALK = /^(屋主|房客|買方|Simon|我們)\s*[：:]\s*(.+)$/;
const words2 = (t) => { const L = t.split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => x.match(TALK)); return L.length > 1 && L.every(Boolean) ? `<div class="chat">${L.map(([, who, x]) => `<p${/Simon|我們/.test(who) ? ' class="me"' : ''}><b>${esc(who)}</b>${esc(x)}</p>`).join('')}</div>` : `<blockquote>${esc(t)}</blockquote>`; };
export const quoteHtml = (q, img) => `<figure class="say">${q.photo ? pic(q.photo, img, { sizes: '(max-width: 700px) 100vw, 380px' }) : ''}${q.text ? words2(q.text) : ''}<figcaption>${esc(q.by)}${q.date ? `，${ym(q.date)}` : ''}</figcaption></figure>`;

export function caseHtml(c, { img, quotes = [], cta = '', more = '' }) {
  const m = heroPair(c), nums = caseNums(c), cost = c.itemized_cost || [], sum = cost.reduce((a, q) => a + q.amount, 0);
  const facts = [['分類', c.category], ['案件', c.project_role], ['地點', c.district], ['類型', c.building_type], ['改造時屋齡', has(c.age_at_renovation) && `${c.age_at_renovation} 年`], ['坪數', has(c.area_ping) && `${c.area_ping} 坪`], ['施工時間', c.renovated_from && c.renovated_to ? `${ym(c.renovated_from)}到 ${ym(c.renovated_to)}` : c.renovated_to ? `${ym(c.renovated_to)}完工` : '']].filter((x) => x[1]);
  const res = [['改造前月租', has(c.rent_before) && `${num(c.rent_before)} 元`], ['改造後月租', has(c.rent_after) && `${num(c.rent_after)} 元`], ['成交價', has(c.sale_price) && `${num(c.sale_price)} 萬元`]].filter((x) => x[1]);
  // 每個空間：有另一組前後照就先放對照，其他照片依前、中、後排成一列
  const R = rooms(c).map((r) => { const same = m && r.room === m.room, pair = !same && r.before.length && r.after.length ? { room: r.room, before: r.before[0], after: r.after[0], split: r.split } : !same && !r.split && !r.before.length && r.during.length && r.after.length ? { room: r.room, before: r.during[0], after: r.after[0], split: false } : null, used = same ? m : pair; return { room: r.room, pair, rest: [...r.before, ...r.during, ...r.after].filter((p) => !used || (p !== used.before && p !== used.after)) }; }).filter((r) => r.pair || r.rest.length);
  // 一致的資料結構：每件案例都是同樣的欄位；沒有核對過的集中寫成一句，不填 0、不猜
  const gap = [[c.building_type, '房屋類型'], [has(c.age_at_renovation), '屋齡'], [has(c.area_ping), '坪數'], [c.renovated_to || has(c.days), '工期'], [cost.length || costOf(c), '工程費用'], [has(c.rent_before) || has(c.rent_after) || has(c.sale_price), '租金或成交結果'], [c.project_role, '自有投資或客戶委託']].filter((x) => !x[0]).map((x) => x[1]);
  const kv = (L) => `<dl class="kv">${L.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  const money = (cost.length || costOf(c)) ? `<h2>花了多少</h2>${cost.length ? `<table class="tb"><thead><tr><th scope="col">工項</th><th scope="col">金額（元）</th></tr></thead><tbody>${cost.map((q) => `<tr><td>${esc(q.item)}</td><td>${num(q.amount)}</td></tr>`).join('')}<tr class="sum"><td>列出項目合計</td><td>${num(sum)}</td></tr></tbody></table>` : `<p class="cs-sum">${num(costOf(c))} 萬元</p>`}${c.cost_note ? `<p class="fine">${esc(c.cost_note)}</p>` : ''}` : '';
  const result = res.length || c.outcome ? `<h2>結果</h2>${res.length ? kv(res) : ''}${c.outcome ? text(c.outcome) : ''}${res.length ? `<p class="fine">${c.result_date ? `資料日期：${ym(c.result_date)}。` : ''}${c.result_basis ? `算法：${esc(c.result_basis)}。` : ''}單一案例的結果，不代表其他房子也會一樣。</p>` : ''}` : '';
  const work = c.works?.length || c.work_scope ? `<h2>做了什麼</h2>${c.works?.length ? `<ul class="wk">${c.works.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}${c.work_scope ? text(c.work_scope, true) : ''}` : '';
  const why = para('原本的狀況', c.problem) + para('改造策略', c.decision), left = why || work, right = [why && work, money, result].filter(Boolean).map(blk).join('');
  return `<header class="ph w"><p class="cs-tag">${[c.category, c.district, c.building_type, c.project_role].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('')}</p><h1>${soft(c.title)}</h1><p class="lead">${esc(c.goal)}</p></header>`
    + (m ? `<div class="w${m.split ? ' cs-m' : ''}">${compare(m, img, { eager: true, sizes: '(max-width: 900px) 82vw, 1240px' })}</div>` : '')
    + (nums.length ? `<dl class="w nums">${nums.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '')
    + `<div class="w duo top sec0"><div>${left}</div>${facts.length ? `<aside class="box"><h2>基本資料</h2>${kv(facts)}${gap.length ? `<p class="fine gap">${gap.join('、')}還沒有核對，所以先不寫。</p>` : ''}</aside>` : ''}</div>`
    + (R.length ? `<section class="sec sand cs-r"><div class="w"><h2>一個空間一個空間看</h2>${R.map((r) => `<section class="cs-rm"><h3>${esc(r.room)}</h3><div>${r.pair ? compare(r.pair, img) : ''}${r.rest.length ? `<div class="strip" tabindex="0" role="group" aria-label="${esc(r.room)}的照片">${r.rest.map((p) => figure(p, img)).join('')}</div>` : ''}</div></section>`).join('')}</div></section>` : '')
    + (right ? `<section class="sec w cs-d">${right}</section>` : '')
    + (c.notes ? `<section class="w cs-n"><h2>Simon 的投資觀點</h2>${text(c.notes)}</section>` : '')
    + (quotes.length ? `<section class="sec w"><h2>屋主的話</h2><div class="says">${quotes.map((q) => quoteHtml(q, img)).join('')}</div></section>` : '')
    + (c.video_url ? `<p class="w cs-v"><a class="btn line" href="${esc(c.video_url)}" rel="noopener">看這間房子的影片</a></p>` : '') + cta + more;
}
