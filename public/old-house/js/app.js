/* V9 路由（純 #name；靜態頁以路徑 /old-house/<route>/）、導覽、事件 */
{
  const D = window.SITE, R = window.ROUTES, $ = id => document.getElementById(id);
  const app = $('app'), TITLE = 'Simon HC 台灣老屋再生研究所';
  function resolve(h) {
    if (!h || h === 'home') return R.home;
    if (h.startsWith('county-')) return () => R.county(h.slice(7));
    if (h.startsWith('module-')) return () => R.module(h.slice(7));
    if (h.startsWith('site-')) return () => R.site(h.slice(5));
    if (h.startsWith('seo-') && h !== 'seo-index') return () => R.seo(h);
    return R[h] || R.notfound;
  }
  const pathRoute = () => { const m = location.pathname.match(/\/old-house\/([\w-]+)\/?$/); return m ? m[1] : ''; };
  const sectionOf = h => { const n = D.nav.find(([k]) => k === h); if (n) return h;
    if (/^(subsidies|check|extension-interest|old-house-renewal|subsidy-check|module-extension|module-subsidy|seo-(taiwan|elevator|repair-subsidy|taipei|new-taipei|taoyuan|taichung|tainan|kaohsiung|hsinchu-city|hsinchu-county))$/.test(h)) return 'extension';
    if (/^(renovation-consultation|cases|module-renovation|seo-renovation-cost|elevator)$/.test(h)) return 'renovation';
    if (/^(map|county-|module-(public-ur|private-ur|dangerous-old|social-housing))/.test(h)) return 'urban';
    if (/^(site-|module-(radar|joint-dev)|community-renewal)/.test(h)) return 'radar';
    if (/^(health|calc|search|academy|module-(asset-calc|academy)|seo-asset|seo-index)$/.test(h)) return 'tools';
    if (/^(privacy|sources|partner-application|module-consulting)$/.test(h)) return 'about';
    return ''; };
  function render(first) {
    const h = decodeURIComponent(location.hash.slice(1)).split('?')[0] || pathRoute();
    const html = resolve(h)(); // 仍執行頁面初始化（表單狀態、事件）
    if (!(first === true && app.dataset.pre === (h || 'home'))) app.innerHTML = html; // 靜態預先產生的頁面直接沿用，避免主視覺重繪
    delete app.dataset.pre;
    const h1 = app.querySelector('h1'); document.title = (h && h1 ? h1.textContent.replace(/\s+/g, '') + '｜' : '') + TITLE;
    const sec = sectionOf(h); document.querySelectorAll('nav.main a').forEach(a => a.toggleAttribute('aria-current', a.dataset.sec === sec));
    $('mainnav').classList.remove('open'); $('menuBtn').setAttribute('aria-expanded', 'false');
    const can = document.querySelector('link[rel=canonical]'); if (can && /simonhc\.com$/.test(location.hostname)) can.href = 'https://simonhc.com/old-house/' + (h && h !== 'admin' ? h + '/' : '');
    if (first !== true) { window.scrollTo(0, 0); if (h) app.focus({ preventScroll: true }); }
    window.bindV9(h); window.bindForms(h); window.bindAdmin();
    track('page_view', {});
  }
  window.rerender = () => render();
  $('mainnav').innerHTML = D.nav.map(([k, t]) => `<a href="#${k}" data-sec="${k}">${t}</a>`).join('');
  document.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    if (a.dataset.ev) track(a.dataset.ev, { from: (location.hash || '#home').slice(1) });
    if (a.dataset.prefill) sessionStorage.setItem('prefill', a.dataset.prefill);
    const href = a.getAttribute('href') || '';
    if (href === location.hash && location.hash) { e.preventDefault(); render(); return; }
    if (href === '#') { e.preventDefault(); history.pushState(null, '', pathRoute() ? location.pathname.replace(/[\w-]+\/?$/, '') : location.pathname + location.search); render(); }
  });
  $('menuBtn').addEventListener('click', () => { const o = $('mainnav').classList.toggle('open'); $('menuBtn').setAttribute('aria-expanded', o); });
  addEventListener('hashchange', () => render());
  addEventListener('store-ready', () => { const w = document.querySelector('#wiz,#cwiz'); if (w && Store.mode === 'local' && !document.querySelector('.storenote')) w.insertAdjacentHTML('beforebegin', '<div class="alert bad storenote">預覽模式：無法連線資料庫，送出的資料只會存在這台裝置的瀏覽器，供測試流程用。</div>'); });
  render(true);
}
