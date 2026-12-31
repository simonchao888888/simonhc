/* 凶宅研究所 V8 共用：資料讀取（帶雜湊的檔案）、名稱對照、主題、選單、頁籤。沿用 V7 的 RM 介面，既有頁面程式不用改。 */
(function () {
  const RM = window.RM || (window.RM = { base: './', idx: '', v: '' }), D = document, root = D.documentElement, $ = id => D.getElementById(id);
  RM.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  RM.fmt = n => (typeof n === 'number' ? n.toLocaleString('zh-TW') : (n ?? '—'));
  RM.ic = (n, c = 'ic') => `<svg class="${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  RM.link = (p, q) => RM.base + p + (q ? '?' + q : '');
  RM.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 臺／台、全形、國字數字、空白都視為相同
  const CN = { '一': '1', '二': '2', '三': '3', '四': '4', '五': '5', '六': '6', '七': '7', '八': '8', '九': '9', '臺': '台' };
  RM.nz = s => String(s || '').normalize('NFKC').replace(/[一二三四五六七八九臺]/g, c => CN[c]).replace(/[\s,，、]/g, '').toLowerCase();
  // 查詢只用到路段：門牌、樓層、巷弄、室號在本機就拿掉，不會進到網址
  RM.cleanQ = s => { const t = String(s || '').normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, 40); const c = t.replace(/[\d零〇一二三四五六七八九十百]+\s*(巷|弄|號|樓|室|F\b).*$/i, '').replace(/(\D)\d[\d\-之]*$/, (m, a) => /[路街道段]/.test(a) ? a : m).trim(); return { q: c, cut: c !== t }; };
  // 資料檔：優先用檔名帶雜湊的版本（同一頁一定同一批）；讀不到時改讀沒有雜湊的檔案
  const cache = {};
  const get = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
  RM.json = name => cache[name] || (cache[name] = (RM.f && RM.f[name] ? get(RM.base + RM.f[name]) : get(RM.base + 'data/' + name + '?v=' + RM.v)).catch(e => { delete cache[name]; throw e; }));
  RM.geo = f => cache['g' + f] || (cache['g' + f] = get(RM.base + 'geo/c8/' + f).catch(e => { delete cache['g' + f]; throw e; }));
  let core = null;
  RM.core = () => core || (core = RM.json('core').then(d => {
    const C = {}, M = d.enum; d.cols.forEach((c, i) => C[c] = i); const A = JSON.parse(($('wsData') || $('arData')).textContent), nm = {}, tn = {};
    Object.entries(A.c).forEach(([code, c]) => { nm[c.s] = [code, c.n]; c.t.forEach(t => tn[t[0]] = t[1]); });
    const rows = d.rows.map((r, i) => {
      const slug = M.slug[r[C.slug]], dc = r[C.district] ? String(r[C.district]).padStart(8, '0') : null, city = nm[slug][1], dn = dc ? tn[dc] : '', lb = r[C.label], dp = M.dprec[r[C.dprec]];
      return { i, id: r[C.id], date: r[C.date], year: dp === 'transaction_date' || !r[C.date] ? null : +r[C.date].slice(0, 4), slug, cc: nm[slug][0], city, district: dc, dname: dn, label: lb[0] === '~' ? lb.slice(1) : city + dn + lb,
        type: M.type[r[C.type]], level: M.level[r[C.level]], rel: M.rel[r[C.rel]], deaths: r[C.deaths] || null, src: M.src[r[C.src]], dprec: dp, lprec: M.lprec[r[C.lprec]], nsrc: r[C.nsrc], view: M.view[r[C.view]], ver: M.ver[r[C.ver]] };
    });
    return rows;
  }).catch(e => { core = null; throw e; }));
  RM.TYPE = { fire: '致死火災', co: '一氧化碳中毒', gas: '瓦斯氣爆', homicide: '刑事命案', suicide: '自殺相關', other: '其他非自然死亡', disclosed: '交易揭露的非自然死亡' };
  RM.LV = { A: 'A 官方紀錄', B: 'B 多方查證', C: 'C 單一來源' };
  RM.VIEW = { residential: '已確認住宅相關', unknown_use: '建物用途不明', non_residential: '非住宅／公共空間／戶外' };
  RM.REL = { confirmed: '住宅（已確認）', likely: '可能涉及住宅', unknown: '建物用途不明', not_residential: '非住宅／戶外' };
  RM.SRC = { official: '官方紀錄', news: '新聞查證', 'official+news': '官方＋新聞', registry: '實價登錄備註' };
  RM.PREC = { address: '門牌或地號', road: '路段', landmark: '社區或地標', district: '鄉鎮市區', city: '縣市' };
  RM.DP = { day: '', month: '只知月份', year: '只知年份', notice_date: '公告日', transaction_date: '交易年月' };
  RM.copy = async (text, btn) => {
    const old = btn && btn.innerHTML;
    try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = '已複製連結'; } catch (e) { window.prompt('請複製這個連結：', text); }
    if (btn) setTimeout(() => { btn.innerHTML = old; }, 2000);
  };
  // 深色／淺色
  const tb = $('themeBtn'), mq = matchMedia('(prefers-color-scheme: dark)');
  RM.isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : mq.matches;
  const paint = () => { if (tb) { const d = RM.isDark(); tb.innerHTML = RM.ic(d ? 'sun' : 'moon'); tb.setAttribute('aria-label', d ? '切換成淺色' : '切換成深色'); } };
  const fire = () => { paint(); D.dispatchEvent(new CustomEvent('rm-theme')); };
  paint(); mq.addEventListener && mq.addEventListener('change', () => { if (!root.dataset.theme) fire(); });
  tb && tb.addEventListener('click', () => { root.dataset.theme = RM.isDark() ? 'light' : 'dark'; try { localStorage.setItem('rm-theme', root.dataset.theme); } catch (e) { } fire(); });
  // 手機選單與「更多」
  const mb = $('menuBtn'), dr = $('drawer'), mo = D.querySelector('.nv8 details');
  const menu = on => { on ? dr.setAttribute('open', '') : dr.removeAttribute('open'); mb.setAttribute('aria-expanded', on); mb.setAttribute('aria-label', on ? '關閉選單' : '開啟選單'); mb.innerHTML = RM.ic(on ? 'x' : 'menu'); };
  mb && mb.addEventListener('click', () => menu(!dr.hasAttribute('open')));
  dr && dr.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  D.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (dr && dr.hasAttribute('open')) { menu(false); mb.focus(); } if (mo && mo.open) { mo.open = false; mo.querySelector('summary').focus(); } });
  D.addEventListener('click', e => { if (mo && mo.open && !mo.contains(e.target)) mo.open = false; if (dr && dr.hasAttribute('open') && !e.target.closest('.h8')) menu(false); });
  // 提示框與可點的圖形（縣市頁）
  const tip = $('tip');
  RM.tip = (txt, x, y) => { if (!tip) return; if (!txt) { tip.style.display = 'none'; return; } tip.textContent = txt; tip.style.display = 'block'; tip.style.left = Math.min(x + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (y + 14) + 'px'; };
  D.addEventListener('mousemove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) RM.tip(t.dataset.tip, e.clientX, e.clientY); else if (tip && tip.style.display === 'block') RM.tip(''); });
  D.addEventListener('focusin', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) { const r = t.getBoundingClientRect(); RM.tip(t.dataset.tip, r.left + r.width / 2, r.top + r.height / 2); } });
  D.addEventListener('focusout', () => RM.tip(''));
  D.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-href]'); if (t) location.href = t.dataset.href; });
  D.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.href) { e.preventDefault(); location.href = e.target.dataset.href; } });
  // 頁籤：狀態寫在網址 #，舊的 #g-… 錨點會切到所在頁籤
  D.querySelectorAll('[data-tabs]').forEach(tl => {
    const tabs = [...tl.querySelectorAll('[role=tab]')], panels = tabs.map(t => $(t.getAttribute('aria-controls')));
    const show = (i, push) => { tabs.forEach((t, j) => { const on = i === j; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (panels[j]) panels[j].hidden = !on; }); if (push) try { history.replaceState(null, '', location.pathname + location.search + '#' + panels[i].id); } catch (e) { } dispatchEvent(new Event('resize')); };
    tabs.forEach((t, i) => { t.addEventListener('click', () => show(i, true)); t.addEventListener('keydown', e => { const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); const k = (n + tabs.length) % tabs.length; tabs[k].focus(); show(k, true); }); });
    const pick = () => { const h = decodeURIComponent(location.hash.slice(1)); if (!h) return show(0); const el = $(h), i = panels.findIndex(p => p && (p.id === h || (el && p.contains(el)))); show(i < 0 ? 0 : i); if (el && i >= 0 && el !== panels[i]) setTimeout(() => el.scrollIntoView(), 50); };
    pick(); addEventListener('hashchange', pick);
  });
  // 要捲動才看得完的表格：讓鍵盤也能停在上面捲動；放得下的不多一個停駐點
  const head = e => { for (let p = e; p && p !== D.body; p = p.parentElement) for (let q = p.previousElementSibling; q; q = q.previousElementSibling) { const h = /^H[1-4]$/.test(q.tagName) ? q : [...q.querySelectorAll('h1,h2,h3,h4')].pop(); if (h) return h.textContent.trim() + '：'; } return ''; };
  const wide = () => D.querySelectorAll('.tbl-wrap,.tb8').forEach(e => { const o = e.clientWidth && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1); if (o && !e.hasAttribute('tabindex')) { e.tabIndex = 0; e.setAttribute('role', 'region'); e.setAttribute('aria-label', `${head(e)}表格，可以捲動`); } else if (!o && e.tabIndex === 0) ['tabindex', 'role', 'aria-label'].forEach(k => e.removeAttribute(k)); });
  let wt; const later = () => { clearTimeout(wt); wt = setTimeout(wide, 150); }; later(); addEventListener('load', later); addEventListener('resize', later); D.addEventListener('toggle', later, true); D.addEventListener('click', later);
  // 手機不用「框裡再捲」：手指滑進框裡，頁面就捲不動。長表先列幾筆，按一下再多看（沒有 JavaScript 時維持可捲動的框）
  const short = () => { if (innerWidth >= 720) return; D.querySelectorAll('.tb8.sc,.ud8.sc,.tbl-wrap').forEach(w => {
    if (w.dataset.n || getComputedStyle(w).maxHeight === 'none') return; w.dataset.n = '1'; w.style.maxHeight = 'none';
    const ul = w.matches('ul,ol'), L = [...(ul ? w.children : w.querySelectorAll('tbody>tr'))], tall = ul || w.querySelector('.stk'), step = tall ? 10 : 30; let n = tall ? 5 : 12; if (L.length <= n + 3 || w.querySelector('.matrix')) return;
    const b = Object.assign(D.createElement('button'), { type: 'button', className: 'b8 w nx8' }), show = () => { L.forEach((r, i) => r.hidden = i >= n); if (n >= L.length) b.remove(); else b.textContent = `顯示更多（已列 ${n}／${L.length}）`; later(); };
    b.addEventListener('click', () => { const r = L[n]; n = Math.min(L.length, n + step); show(); r.tabIndex = -1; r.focus({ preventScroll: true }); }); w.after(b); show(); }); };
  short(); addEventListener('resize', short);
  // 等首屏畫出來再做比較重的事（瀏覽器回報 LCP；不支援時等下一個畫面；最多 2.5 秒；使用者一操作就開始）
  RM.painted = new Promise(res => {
    let done = false; const go = () => { if (!done) { done = true; setTimeout(res, 0); } }; setTimeout(go, 2500);
    ['pointerdown', 'keydown'].forEach(t => addEventListener(t, go, { once: true, capture: true, passive: true }));
    try { if ((PerformanceObserver.supportedEntryTypes || []).includes('largest-contentful-paint')) { const po = new PerformanceObserver(() => { po.disconnect(); go(); }); po.observe({ type: 'largest-contentful-paint', buffered: true }); return; } } catch (e) { }
    requestAnimationFrame(() => requestAnimationFrame(go));
  });
})();
