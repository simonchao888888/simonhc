/* 地圖工作台：列表、地圖、區域摘要三欄同步（手機是地圖＋可拉起的底部面板）。首頁與完整地圖共用；完整地圖多出的篩選、圖層、時間軸在 gis8.js。
   縣市與行政區的件數寫在頁面裡（#wsData），點了馬上有反應；「最近的紀錄」才另外讀 core 檔。 */
(function () {
  const RM = window.RM, D = document, $ = id => D.getElementById(id), root = $('ws'); if (!root) return;
  const A = JSON.parse($('wsData').textContent), G = RM.G8, host = $('wsM'), FULL = root.dataset.ws === 'full', IDX = { all: 0, res: 1, dis: 2 }, UNIT = { all: '筆', res: '筆', dis: '戶', x: '筆' }, HG = FULL ? 'h3' : 'h4', esc = RM.esc, fmt = RM.fmt, ic = RM.ic;
  const MODE = { all: '全部紀錄', res: '住宅相關', dis: '交易揭露', x: '符合條件' };
  const bySlug = {}, TN = {}; for (const c in A.c) { bySlug[A.c[c].s] = c; A.c[c].t.forEach(t => TN[t[0]] = { n: t[1], c, k: t.slice(2) }); }
  let PEEK = 70, sh = 'peek'; const mobile = () => innerWidth < 720, narrow = () => innerWidth <= 1180, S = { mode: 'all', city: null, town: null };
  if (narrow()) root.dataset.sum = '0';   // 平板寬度：右欄先收起，選了區域才拉出
  const sheet = $('wsS'), pk = $('wsPk'), ll = $('ll'), llQ = $('llQ'), rs = $('rs');
  const X = RM.ws = { S, A, TN, bySlug, FULL, mobile, narrow,
    // 目前條件下的件數：{ c:{縣市:n}, t:{行政區:n}, tot }；完整地圖有篩選時由 gis8.js 換掉
    count() { const i = IDX[S.mode], c = {}, t = {}; for (const k in A.c) c[k] = A.c[k].k[i]; for (const k in TN) t[k] = TN[k].k[i]; return { c, t, tot: A.tot[i] }; },
    parts: code => { const k = code ? (TN[code] || A.c[code]).k || TN[code].k : A.tot; return { inc: k[0] - k[2], dis: k[2], res: k[1] }; },
    rows: null, unit: () => UNIT[S.mode], query: extra => new URLSearchParams(Object.assign({}, S.city ? { city: A.c[S.city].s } : {}, S.town ? { district: S.town } : {}, S.mode === 'res' ? { view: 'residential' } : S.mode === 'dis' ? { src: 'registry' } : {}, extra)).toString() };
  const map = X.map = new RM.Map8(host, A, { free: FULL, legendW: FULL ? 380 : 350, tip: code => tipOf(code), box: $('wsB'), grip: '.ws-pk',
    pad: () => mobile() ? { t: S.city ? 14 : 12, l: 10, r: 56, b: (sh === 'half' ? hOf('half') : PEEK) + (S.city ? 22 : 12) } : { t: X.padT || 16, l: S.city ? 24 : host.clientWidth < 600 ? 66 : 14, r: 24 + (narrow() && root.dataset.sum === '1' ? 272 : S.city ? 40 : host.clientWidth < 600 ? 108 : 0), b: X.padB || (S.city ? 30 : 16) } });
  const name = () => S.town ? A.c[S.city].n + TN[S.town].n : S.city ? A.c[S.city].n : '全台灣';
  let C = X.count();
  const tipOf = code => { const t = TN[code], n = (t ? C.t : C.c)[code] || 0; return `<b>${esc(t ? A.c[t.c].n + t.n : A.c[code].n)}</b><em>${fmt(n)}</em> ${X.unit()}${S.mode === 'all' ? '已收錄' : MODE[S.mode]}<small>${t ? '點一下看這一區' : '點一下看行政區分布'}</small>`; };

  // ---- 地圖 ----
  X.br = { t: [], c: [] };
  function draw(ms) {
    const city = S.city, ts = city ? A.c[city].t.map(t => C.t[t[0]] || 0) : Object.values(C.t); X.br.t = G.breaks(ts); X.br.c = G.breaks(Object.values(C.c));
    map.show({ city, town: S.town, val: C, dis: S.mode === 'dis', fill: FULL, all: !!X.all && !city, cls: n => G.cls(n, X.br.t), ccls: n => G.cls(n, X.br.c) }, ms); legend();
    $('wsIn') && ($('wsIn').hidden = !!city); D.querySelectorAll('[data-n]').forEach(b => b.textContent = fmt(C.c[b.dataset.n] || 0));
    const z = root.querySelector('[data-z=home]'); if (z) z.disabled = false;
  }
  const ranges = br => { let lo = 1; const o = []; [...br, null].forEach((b, i) => { const hi = b ? b - 1 : null; if (hi !== null && hi < lo) return; o.push([i + 1, hi === null ? lo + '+' : hi === lo ? '' + lo : lo + '–' + hi]); lo = b || lo; }); return o; };
  X.legendHTML = () => {
    const u = X.unit(), w = S.mode === 'all' ? '收錄' + u + '數' : MODE[S.mode] + u + '數'; if (mobile() && !S.city && !FULL) return `<span><b>圓圈＝${S.mode === 'all' ? '收錄' + u + '數' : MODE[S.mode]}</b>不是事故位置</span>`;
    if ((S.city || FULL) && mobile()) { const r = ranges(S.city || X.all ? X.br.t : X.br.c); return `<span><b>${S.mode === 'all' ? '收錄' + u + '數' : MODE[S.mode]}</b><span class="cm">0<i>${[0, ...r.map(x => x[0])].map(i => `<s style="background:var(--z${i})"></s>`).join('')}</i>${r.length ? r[r.length - 1][1] : ''}</span></span>`; }
    if (S.city || FULL) { const t = S.city || X.all, r = ranges(t ? X.br.t : X.br.c); return `<span><b>顏色深淺＝${t ? '行政區' : '縣市'}${w}${X.lgNote ? X.lgNote() : ''}</b><span class="cl">${[[0, '0'], ...r].map(([i, t]) => `<span><i style="background:var(--z${i})"></i>${t}</span>`).join('')}</span>${X.lgMore ? X.lgMore() : ''}</span>`; }
    const mx = Math.max(1, ...Object.values(C.c)), nice = [1000, 500, 200, 100, 50, 20, 10, 5].filter(n => n <= mx), big = nice[0] || 1, sm = nice.find(n => n <= big / 4) || 1, R = n => Math.max(2.6, 19 * Math.sqrt(n / mx)), r1 = R(big), r2 = R(sm), wd = Math.ceil(r1 * 2 + 36);
    return `<svg width="${wd}" height="${Math.ceil(r1 * 2 + 4)}" aria-hidden="true"><circle cx="${r1 + 2}" cy="${r1 + 2}" r="${r1}"/><circle cx="${r1 + 2}" cy="${r1 * 2 + 2 - r2}" r="${r2}"/><text x="${r1 * 2 + 8}" y="${Math.max(9, r1 * .5 + 3)}">${fmt(big)}</text><text x="${r1 * 2 + 8}" y="${r1 * 2 - r2 + 6}">${fmt(sm)}</text></svg><span><b>圓圈大小＝縣市${w}</b>統計標記，不是事故位置</span>`;
  };
  const legend = X.relegend = () => { $('wsLg').innerHTML = X.legendHTML(); };

  // ---- 左欄 ----
  const row = (code, n, v, mx, href, cur, sub) => `<a class="li8${v ? '' : ' z'}" href="${href}" data-${TN[code] ? 't' : 'c'}="${code}"${cur ? ' aria-current="true"' : ''} style="--w:${(v / mx * 100).toFixed(1)}%"><span>${sub ? esc(sub) : ''}${esc(n)}</span><b>${fmt(v)}</b><i></i></a>`;
  const cHref = c => RM.link('city/' + A.c[c].s + '/'), tHref = t => RM.link('events/', X.eq ? X.eq({ city: A.c[TN[t].c].s, district: t }) : 'district=' + t);
  function list() {
    const q = RM.nz(llQ.value); let h = '', n = 0; const mxC = Math.max(1, ...Object.values(C.c));
    if (q) {
      const cs = A.o.filter(c => RM.nz(A.c[c].n).includes(q)), ts = Object.keys(TN).filter(t => RM.nz(TN[t].n).includes(q) || RM.nz(A.c[TN[t].c].n + TN[t].n).includes(q)).filter(t => !cs.includes(TN[t].c) || RM.nz(TN[t].n).includes(q)).sort((a, b) => (C.t[b] || 0) - (C.t[a] || 0)).slice(0, 60); n = cs.length + ts.length;
      h = (cs.length ? `<${HG}>縣市</${HG}>` + cs.map(c => row(c, A.c[c].n, C.c[c] || 0, mxC, cHref(c), c === S.city)).join('') : '') + (ts.length ? `<${HG}>行政區</${HG}>` + ts.map(t => row(t, TN[t].n, C.t[t] || 0, Math.max(1, ...ts.map(x => C.t[x] || 0)), tHref(t), t === S.town, A.c[TN[t].c].h)).join('') : '') || `<p class="em">找不到「${esc(llQ.value)}」。這裡只能找縣市與行政區；路名請用上方的搜尋。</p>`;
      $('llT').textContent = '搜尋結果'; $('llN').textContent = n ? n + ' 個' : '';
    } else if (S.city) {
      const c = A.c[S.city], ts = c.t.map(t => t[0]).sort((a, b) => (C.t[b] || 0) - (C.t[a] || 0) || a.localeCompare(b)), mx = Math.max(1, ...ts.map(t => C.t[t] || 0)), sum = ts.reduce((a, t) => a + (C.t[t] || 0), 0), rest = (C.c[S.city] || 0) - sum;
      h = ts.map(t => row(t, TN[t].n, C.t[t] || 0, mx, tHref(t), t === S.town)).join('') + (rest > 0 ? `<p class="em">另有 ${fmt(rest)} ${X.unit()}的來源只寫到${esc(c.n)}，沒有寫行政區。</p>` : '');
      $('llT').innerHTML = `<button class="bk" type="button" data-up>${ic('arrow-right', 'ic sm')}全台灣</button>`; $('llN').textContent = `${c.n} ${ts.length} 區`;
    } else {
      h = A.r.map(([g, cs]) => `<${HG}>${g}</${HG}>` + cs.map(c => row(c, A.c[c].n, C.c[c] || 0, mxC, cHref(c), false)).join('')).join(''); $('llT').textContent = '縣市索引'; $('llN').textContent = '22 縣市';
    }
    ll.innerHTML = h; if ($('wsT1')) $('wsT1').textContent = S.city ? '行政區列表' : '縣市列表';
  }

  // ---- 右欄 ----
  const seen = r => `<li><a href="${RM.link('event/' + encodeURIComponent(r.id) + '/')}">${esc(r.label)}<small>${esc(r.date || '日期不明')}${r.src === 'registry' ? ' 交易・實價登錄備註' : '・' + RM.TYPE[r.type]}</small></a></li>`;
  const home0 = rs.innerHTML, fits = () => { const l = rs.querySelector('.rs-l'), a = rs.querySelector('.rs-a'), b = l && l.children[2]; if (b && a && !mobile() && b.getBoundingClientRect().bottom > a.getBoundingClientRect().top) b.remove(); };   // 右欄放不下第三筆就只列兩筆，不讓連結壓在固定的按鈕下面
  let seq = 0;
  function sum() {
    const code = S.town || S.city, n = code ? (S.town ? C.t[code] : C.c[code]) || 0 : C.tot, p = X.parts(code), my = ++seq, hide = `<button type="button" id="wsHide" aria-label="收合區域摘要">${ic('panel-right-close', 'ic sm')}</button>`;
    if (!code && S.mode === 'all' && !X.filtered) { if (rs.innerHTML !== home0) rs.innerHTML = home0; }   // 內容一樣就不重畫，首屏的文字不會閃一下
    else {
      const u = X.unit(), cn = S.city && A.c[S.city], wh = S.mode === 'all' ? '已收錄紀錄（事故與交易揭露合計）' : S.mode === 'res' ? '來源記載發生在住宅內；含交易揭露' : `實價登錄備註揭露過非自然死亡${code ? '' : `；共 ${fmt(A.tx)} 筆交易`}`;
      const share = S.town ? `占${cn.n}收錄數` : S.city ? `${cn.t.filter(t => C.t[t[0]]).length}<small>／${cn.t.length} 區</small>` : `${Object.values(C.t).filter(Boolean).length}<small>／${A.ny[1]} 區</small>`;
      rs.innerHTML = `<p class="rs-k">區域摘要${hide}</p><p class="rs-n">${esc(name())}</p><p class="rs-v">${fmt(n)}<small>${u}</small></p><p class="rs-u">${X.note ? X.note() : wh}</p><dl class="rs-d">${X.filtered || !code ? (code ? '' : `<div><dt>有紀錄的縣市</dt><dd>${Object.values(C.c).filter(Boolean).length}<small>／22</small></dd></div>`) : `<div><dt>事故紀錄</dt><dd>${fmt(p.inc)}<small>件</small></dd></div><div><dt>交易揭露</dt><dd>${fmt(p.dis)}<small>戶</small></dd></div><div><dt>其中住宅相關</dt><dd>${fmt(p.res)}<small>筆</small></dd></div>`}<div><dt>${S.town ? share : '有紀錄的行政區'}</dt><dd>${S.town ? (C.c[S.city] ? (n / C.c[S.city] * 100).toFixed(n / C.c[S.city] < .1 ? 1 : 0) + '%' : '—') : share}</dd></div></dl>
<p class="rs-h">${S.mode === 'dis' ? '最近的交易' : '最近的事故紀錄'}</p><ul class="rs-l" id="rsL"><li><div class="sk"></div></li><li><div class="sk"></div></li></ul><p class="rs-w">${n ? '查到紀錄不代表特定住宅；查無紀錄也不代表沒有事故。件數多半反映人口與建物多寡。' : `本站目前沒有收錄到${esc(name())}符合條件的紀錄，不代表沒有發生過事故。`}</p>
<div class="rs-a"><a class="b8 p w" href="${RM.link('events/', X.eq ? X.eq() : X.query())}">查看${n ? ' ' + fmt(n) + ' ' + u : ''}紀錄</a>${S.city ? `<a class="b8 w" href="${RM.link('city/' + cn.s + '/')}">${esc(cn.n)}資料頁</a>` : ''}</div>`;
      RM.core().then(R => { if (my !== seq) return; const m = X.match || (r => S.mode === 'dis' ? r.src === 'registry' : S.mode === 'res' ? r.view === 'residential' && r.src !== 'registry' : r.src !== 'registry'); const L = []; for (const r of R) { if ((S.town ? r.district === S.town : !S.city || r.cc === S.city) && m(r)) { L.push(r); if (L.length === 3) break; } } $('rsL').innerHTML = L.length ? L.map(seen).join('') : '<li><p class="rs-u">沒有符合條件的紀錄。</p></li>'; fits(); }).catch(() => { if (my === seq && $('rsL')) $('rsL').innerHTML = '<li><p class="rs-u">紀錄清單載入失敗，請用下方按鈕查看。</p></li>'; });
    }
    const pn = pk.querySelector('.a'); pn.querySelector('b').textContent = name(); pn.querySelector('em').textContent = fmt(n); pn.querySelector('small').textContent = X.unit() + (S.mode === 'all' ? '' : '・' + MODE[S.mode]);
    pk.querySelector('.d').textContent = code ? `事故 ${fmt(p.inc)} 件・交易揭露 ${fmt(p.dis)} 戶・住宅相關 ${fmt(p.res)} 筆` : `22 縣市・${Object.values(C.t).filter(Boolean).length} 個行政區有紀錄`;
  }
  function path() {
    const p = $('wsPath'), b = (t, a) => `<button type="button" data-lv="${a}">${esc(t)}</button><span class="sep">›</span>`;
    p.innerHTML = S.city ? b('全台灣', '') + (S.town ? b(A.c[S.city].n, 'c') + `<span>${esc(TN[S.town].n)}</span>` : `<span>${esc(A.c[S.city].n)}</span>`) : `<span>全台灣</span><span class="nt">・${FULL ? '依收錄筆數分色，不是事故位置' : '縣市收錄統計，不是事故位置'}</span>`;
    const f = $('wsFull'); if (f) { const q = X.query(); f.href = RM.link('map/', q); }
  }
  let ut; X.url = () => { clearTimeout(ut); ut = setTimeout(() => { try { history.replaceState(null, '', location.pathname + (X.query() ? '?' + X.query() : '') + location.hash); } catch (e) { } }, 200); };
  X.list = list; X.render = (ms, keep) => { C = X.C = X.count(); draw(ms); if (!keep) X.tab === 'rec' ? X.rec() : list(); sum(); path(); X.url(); X.after && X.after(); };

  // ---- 狀態改變 ----
  X.pick = (city, town, o = {}) => { S.city = city || null; S.town = town || null; if (llQ.value && !o.keepQ) llQ.value = ''; if (city && innerWidth >= 900 && narrow()) root.dataset.sum = '1'; if (mobile() && !o.stay) X.sheet('peek'); X.render(o.ms ?? 620); if (!o.keepQ) { ll.scrollTop = 0; cur(); } };
  // 列表捲到目前選的那一項。只捲列表自己：scrollIntoView 會連外層的底部面板一起捲，手機上收合的面板就看不到摘要
  const cur = () => { const c = ll.querySelector('[aria-current]'); if (!c || ll.clientHeight < 60) return; const a = c.getBoundingClientRect(), b = ll.getBoundingClientRect(); if (a.bottom > b.bottom) ll.scrollTop += a.bottom - b.bottom + 8; else if (a.top < b.top) ll.scrollTop -= b.top - a.top + 8; };
  X.go = (slug, town, scroll) => { X.pick(bySlug[slug], town); if (scroll) { const r = root.getBoundingClientRect(); if (r.top < 0 || r.top > innerHeight * .45) root.scrollIntoView({ behavior: RM.reduced() ? 'auto' : 'smooth', block: 'start' }); $('wsM').focus({ preventScroll: true }); } };
  X.up = () => S.town ? X.pick(S.city) : S.city ? X.pick(null) : map.fit(400);
  X.mode = m => { S.mode = m; X.onmode && X.onmode(m); root.querySelectorAll('#wsMode [data-m]').forEach(b => { const o = b.dataset.m === m; b.setAttribute('aria-checked', o); b.tabIndex = o ? 0 : -1; }); if ($('wsModeS')) $('wsModeS').value = m === 'x' ? '' : m; X.render(); };
  const mg = $('wsMode'); if (mg) { mg.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) X.mode(b.dataset.m); }); mg.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const bs = [...mg.children], i = (bs.findIndex(b => b.dataset.m === S.mode) + d + bs.length) % bs.length; bs[i].focus(); X.mode(bs[i].dataset.m); }); }
  $('wsModeS') && $('wsModeS').addEventListener('change', e => X.mode(e.target.value));
  map.on('pick', c => { const t = TN[c]; t ? (c === S.town ? X.pick(S.city) : X.pick(t.c, c)) : c === S.city ? (S.town && X.pick(c)) : X.pick(c); }).on('up', () => X.up()).on('hover', c => { ll.querySelectorAll('.hv').forEach(x => x.classList.remove('hv')); if (c) { const a = ll.querySelector(`[data-c="${c}"],[data-t="${c}"]`); a && a.classList.add('hv'); } })
    .on('geo', ok => { if (!ok) { $('wsLg').innerHTML = `<span><b>行政區界載入失敗</b>列表仍可使用。</span><button class="b8" type="button" id="wsRe">${ic('rotate-ccw', 'ic sm')}重試</button>`; $('wsRe').onclick = () => draw(300); } });
  ll.addEventListener('click', e => { const a = e.target.closest('[data-c],[data-t]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); a.dataset.t ? X.pick(TN[a.dataset.t].c, a.dataset.t) : X.pick(a.dataset.c, null, { stay: true }); });
  ll.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const a = e.target.closest('[data-c],[data-t]'); map.hover(a ? a.dataset.t || a.dataset.c : null); }); ll.addEventListener('pointerleave', () => map.hover(null));
  llQ.addEventListener('input', () => X.list()); llQ.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = ll.querySelector('.li8'); if (a) { e.preventDefault(); a.click(); } } else if (e.key === 'Escape') { llQ.value = ''; list(); } });
  root.addEventListener('click', e => {
    const z = e.target.closest('[data-z]'); if (z) { z.dataset.z === 'home' ? (S.city ? X.pick(null) : map.fit(400)) : map.zoom(z.dataset.z === 'in' ? 1.6 : 1 / 1.6); return; }
    if (e.target.closest('[data-up]')) { X.up(); return; } const lv = e.target.closest('[data-lv]'); if (lv) { lv.dataset.lv ? X.pick(S.city) : X.pick(null); return; }
    const i = e.target.closest('.in8 [data-c]'); if (i) { X.pick(i.dataset.c); return; } if (e.target.closest('#wsHide')) sumOpen(false); else if (e.target.closest('#wsShow')) sumOpen(true);
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !e.target.closest('input,select') && S.city) { X.up(); } });
  function sumOpen(o) { root.dataset.sum = o ? '1' : '0'; const b = $('wsShow'); if (b) b.setAttribute('aria-expanded', o); if (!mobile()) setTimeout(() => map.fit(0), narrow() ? 0 : 20); }
  D.querySelectorAll('[data-go]').forEach(a => a.addEventListener('click', e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); X.go(a.dataset.go, null, true); }));

  // ---- 手機底部面板：收合、展開（完整地圖另有半開） ----
  const inside = [sheet.querySelector('.ws-tb'), $('wsL'), $('wsR')], box = $('wsB');
  function hOf(s) { return s === 'peek' ? PEEK : s === 'half' ? Math.round(box.clientHeight * .56) : box.clientHeight - (FULL ? 8 : 10); }
  X.sheet = s => { sh = s; const m = mobile(), o = s !== 'peek'; if (m && pk.offsetHeight) { PEEK = pk.offsetHeight + 1; box.style.setProperty('--sh0', PEEK + 'px'); } sheet.classList.toggle('up', o); sheet.style.setProperty('--sh', hOf(s) + 'px'); pk.setAttribute('aria-expanded', o); inside.forEach(x => x.inert = m && !o); sheet.scrollTop = 0; if (m && o) setTimeout(cur, RM.reduced() ? 0 : 320); };
  const T3 = $('wsT3'), tab = X.setTab = t => { sheet.dataset.tab = t === 'rec' ? 'list' : t; $('wsT1').setAttribute('aria-selected', t === 'list'); $('wsT2').setAttribute('aria-selected', t === 'sum'); T3 && T3.setAttribute('aria-selected', t === 'rec'); if (T3 && t !== 'sum' && X.tab !== t) { X.tab = t; root.dataset.lt = t; t === 'rec' ? X.rec() : list(); } };
  $('wsT1').addEventListener('click', () => tab('list')); $('wsT2').addEventListener('click', () => tab('sum')); T3 && T3.addEventListener('click', () => tab('rec'));
  // 首頁的面板收合時，手指在標題列上下滑是捲頁面（手機首屏的標題列剛好在拇指的位置），點一下才打開；打開後往下拖可以收合。完整地圖沒有頁面捲動，隨時可以拖。
  let dg = null; pk.addEventListener('pointerdown', e => { pk._skip = false; if (!FULL && sh === 'peek' && e.pointerType !== 'mouse') return; dg = { y: e.clientY, h: sheet.offsetHeight, t: e.timeStamp, m: 0 }; pk.setPointerCapture(e.pointerId); });
  pk.addEventListener('pointermove', e => { if (!dg) return; const dy = dg.y - e.clientY; dg.m = Math.max(dg.m, Math.abs(dy)); if (dg.m > 5) { sheet.classList.add('drag'); sheet.style.setProperty('--sh', Math.max(PEEK, Math.min(hOf('full'), dg.h + dy)) + 'px'); } });
  const end = e => { if (!dg) return; const d = dg; dg = null; sheet.classList.remove('drag'); if (d.m <= 5) return; pk._skip = true; const h = d.h + d.y - e.clientY, v = (d.y - e.clientY) / Math.max(1, e.timeStamp - d.t), st = FULL ? ['peek', 'half', 'full'] : ['peek', 'full']; let i = st.reduce((b, s, j) => Math.abs(hOf(s) - h) < Math.abs(hOf(st[b]) - h) ? j : b, 0); if (Math.abs(v) > .5) i = Math.max(0, Math.min(st.length - 1, st.indexOf(sh) + Math.sign(v))); X.sheet(st[i]); };
  pk.addEventListener('pointerup', end); pk.addEventListener('pointercancel', () => { if (!dg) return; dg = null; sheet.classList.remove('drag'); X.sheet(sh); });
  map.on('grab', () => { dg = null; pk._skip = true; sheet.classList.remove('drag'); X.sheet(sh); });   // 這一指其實是在地圖上做雙指縮放
  pk.addEventListener('click', e => { if (pk._skip) { pk._skip = false; if (e.detail) return; }   // 拖曳放開後跟著來的那一下點擊不算（慢的手機會晚很多才送來，所以不用計時判斷）
    if (sh === 'peek') { tab(S.town ? 'sum' : X.tab || 'list'); X.sheet(FULL ? 'half' : 'full'); } else X.sheet('peek'); });
  const ih = () => { if (!FULL && matchMedia('(pointer:coarse)').matches) box.style.setProperty('--ih', innerHeight + 'px'); };   // iOS 18 的 Safari 從別的 App 開頁面時，svh 會比看得到的高度多一截，面板會掉到畫面外
  let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; ih(); } X.sheet(sh); });
  ih(); X.sheet('peek');

  // ---- 網址帶條件進來（?city=…&district=…&view=residential｜src=registry） ----
  const q = new URLSearchParams(location.search), dt = q.get('district'), ct = q.get('city'); S.mode = q.get('view') === 'residential' ? 'res' : q.get('src') === 'registry' ? 'dis' : 'all';
  if (dt && TN[dt]) { S.city = TN[dt].c; S.town = dt; } else if (ct && bySlug[ct]) S.city = bySlug[ct];
  X.start = () => { if (S.city || S.mode !== 'all') { X.mode(S.mode); if (S.city) X.pick(S.city, S.town, { ms: 0 }); } else X.render(0); };
  if (!FULL) { if (S.city || S.mode !== 'all') { X.mode(S.mode); if (S.city) X.pick(S.city, S.town, { ms: 0 }); } else { C = X.C = X.count(); draw(); path(); } }
})();
