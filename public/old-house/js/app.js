/* 路由（純 #name）、地圖互動、導覽 */
{
  const D = window.SITE, R = window.ROUTES, M = window.TW_MAP, $ = id => document.getElementById(id);
  const app = $('app');
  const TITLE = 'Simon HC 台灣老屋再生研究所';

  function resolve(h) {
    if (!h || h === 'home') return [R.home, '首頁'];
    if (h.startsWith('county-')) return [() => R.county(h.slice(7)), '縣市'];
    if (h.startsWith('module-')) return [() => R.module(h.slice(7)), '模組'];
    if (h.startsWith('seo-') && h !== 'seo-index') return [() => R.seo(h), '專題'];
    if (R[h]) return [R[h], h];
    return [R.notfound, '找不到'];
  }
  function mapSVG(id, opts = {}) {
    const metro = new Set(D.counties.filter(c => c.metro).map(c => c.id));
    const st = Object.fromEntries(D.counties.map(c => [c.id, c]));
    const label = opts.labels ? M.counties.filter(c => metro.has(c.id)).map(c => `<text x="${c.cx}" y="${c.cy}" text-anchor="middle">${st[c.id].name.replace(/[市縣]$/, '')}</text>`).join('') : '';
    return `<svg id="${id}" viewBox="0 0 600 800" role="group" aria-label="台灣 22 縣市行政區地圖">${M.counties.map(c => { const s = st[c.id]; return `<path class="cty${metro.has(c.id) ? ' metro' : ''}${s && s.ext === 'closed' ? ' closed' : ''}" d="${c.d}" data-id="${c.id}" tabindex="${opts.interactive ? 0 : -1}" role="button" aria-label="${s ? s.name + '，' + D.extLabel[s.ext] : c.name}"><title>${s ? s.name : c.name}</title></path>`; }).join('')}${M.comp ? `<path class="comp" d="${M.comp}"/>` : ''}${label}</svg>`;
  }
  function bindMap() {
    const big = $('bigMap');
    if (big) {
      big.innerHTML = mapSVG('twsvg', { interactive: true, labels: true });
      const pick = (id) => { const c = D.counties.find(x => x.id === id); if (!c) return; big.querySelectorAll('path.cty').forEach(p => p.classList.toggle('sel', p.dataset.id === id)); $('cpanel').innerHTML = countyPanel(c); track('map_county_click', { county: c.id }); };
      big.querySelectorAll('path.cty').forEach(p => { p.addEventListener('click', () => pick(p.dataset.id)); p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p.dataset.id); } }); });
      const li = c => `<li><button type="button" data-id="${c.id}"><span>${c.name}</span><span class="tag ${c.ext}">${D.extLabel[c.ext]}</span></button></li>`;
      $('clistMetro').innerHTML = D.counties.filter(c => c.metro).map(li).join('');
      $('clistOther').innerHTML = D.counties.filter(c => !c.metro).map(li).join('');
      document.querySelectorAll('.clist button').forEach(b => b.onclick = () => { pick(b.dataset.id); if (matchMedia('(max-width:900px)').matches) $('cpanel').scrollIntoView({ block: 'start' }); });
      document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { $('mapwrap').dataset.view = b.dataset.v; document.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
      const pre = sessionStorage.getItem('mapPick'); if (pre) { sessionStorage.removeItem('mapPick'); pick(pre); }
    }
    const mini = $('miniMap');
    if (mini) { mini.innerHTML = mapSVG('mini', { labels: true }); mini.querySelectorAll('path.cty').forEach(p => p.addEventListener('click', () => { sessionStorage.setItem('mapPick', p.dataset.id); location.hash = 'map'; })); mini.style.cursor = 'pointer'; }
  }
  function bindHome() {
    const f = $('addrSearch'); if (!f) return;
    f.addEventListener('submit', e => {
      e.preventDefault(); const q = $('addrQ').value.trim().replace(/臺/g, '台'); if (!q) return;
      const c = D.counties.find(x => q.includes(x.name) || q.includes(x.name.slice(0, 2)));
      track('address_search', { matched: c ? c.id : 'none' });
      if (c && q.length <= 4) { location.hash = 'county-' + c.id; return; }
      sessionStorage.setItem('prefill', c && q.length <= 4 ? c.name : q); location.hash = 'interest';
    });
  }
  const pathRoute = () => { const m = location.pathname.match(/\/old-house\/([\w-]+)\/?$/); return m ? m[1] : ''; };
  function render() {
    const h = decodeURIComponent(location.hash.slice(1)).split('?')[0] || pathRoute();
    const [fn] = resolve(h);
    app.innerHTML = fn();
    const h1 = app.querySelector('h1'); document.title = (h && h1 ? h1.textContent.replace(/\s+/g, '') + '｜' : '') + TITLE;
    document.querySelectorAll('nav.main a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + h));
    const can = document.querySelector('link[rel=canonical]'); if (can && /simonhc\.com$/.test(location.hostname)) can.href = 'https://simonhc.com/old-house/' + (h && h !== 'admin' ? h + '/' : '');
    $('mainnav').classList.remove('open'); $('menuBtn').setAttribute('aria-expanded', 'false');
    window.scrollTo(0, 0);
    if (h) app.focus({ preventScroll: true });
    bindMap(); bindHome(); window.bindForms(h); window.bindAdmin();
    track('page_view', {});
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    if (a.dataset.ev) track(a.dataset.ev, { from: (location.hash || '#home').slice(1) });
    if (a.dataset.prefill) sessionStorage.setItem('prefill', a.dataset.prefill);
    if (a.getAttribute('href') === location.hash && location.hash) { e.preventDefault(); render(); return; }
    if (a.getAttribute('href') === '#' ) { e.preventDefault(); history.pushState(null, '', pathRoute() ? location.pathname.replace(/[\w-]+\/?$/, '') : location.pathname + location.search); render(); }
  });
  $('menuBtn').addEventListener('click', () => { const o = $('mainnav').classList.toggle('open'); $('menuBtn').setAttribute('aria-expanded', o); });
  addEventListener('hashchange', render);
  addEventListener('store-ready', () => { const w = document.querySelector('#wiz,#cwiz'); if (w && Store.mode === 'local' && !document.querySelector('.storenote')) w.insertAdjacentHTML('beforebegin', '<div class="notice bad storenote">預覽模式：無法連線雲端資料庫，送出的資料只會存在這台裝置的瀏覽器，供測試流程用。</div>'); });
  render();
}
