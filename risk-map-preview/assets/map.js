/* 全台互動地圖 V4（MapLibre GL JS；行政區分色＋時間軸＋列表同步＋可關閉的 OpenFreeMap 街道底圖）
   街道底圖只是參考背景：地圖上不標示事故的精確位置，也不用行政區中心點或隨機偏移冒充位置。底圖載入失敗時自動退回行政區底圖，事件查詢不受影響。 */
(function () {
  const RM = window.RM, F = RM.F, LIB = document.currentScript && document.currentScript.dataset.lib;
  const BOUNDS = { tw: [[119.25, 21.8], [122.1, 25.4]], ph: [[119.3, 23.15], [119.75, 23.8]], km: [[118.13, 24.36], [118.52, 24.56]], lj: [[119.88, 25.92], [120.52, 26.42]] };
  const $ = id => document.getElementById(id);
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const stat = $('mstat'), list = $('mlist'), det = $('mdetail'), panel = $('mpanel');
  // 首屏先畫出靜態分色預覽圖（#mph），確定已顯示在畫面上（瀏覽器回報 LCP）才下載地圖元件與資料，手機上不讓大型檔案搶頻寬；
  // 不支援 LCP 的瀏覽器改等預覽圖載入後的下一個畫面；最多等 3 秒，使用者一操作就開始載入
  const ph = $('mph');
  const painted = new Promise(res => {
    let done = false; const go = () => { if (!done) { done = true; setTimeout(res, 0); } };
    setTimeout(go, 3000); addEventListener('pointerdown', go, { once: true, capture: true }); addEventListener('keydown', go, { once: true, capture: true });
    if (!ph || (ph.complete && !ph.naturalWidth)) return go();
    ph.addEventListener('error', go, { once: true });
    try { if ((PerformanceObserver.supportedEntryTypes || []).includes('largest-contentful-paint')) { const po = new PerformanceObserver(l => { if (l.getEntries().some(e => e.element === ph)) { po.disconnect(); go(); } }); po.observe({ type: 'largest-contentful-paint', buffered: true }); return; } } catch (e) { }
    const next = () => requestAnimationFrame(() => requestAnimationFrame(go));
    ph.complete ? next() : ph.addEventListener('load', next, { once: true });
  });
  const lib = () => window.maplibregl ? Promise.resolve() : new Promise((ok, no) => { if (!LIB) return no(new Error('maplibre src')); const sc = document.createElement('script'); sc.src = LIB; sc.onload = ok; sc.onerror = () => no(new Error('maplibre')); document.head.appendChild(sc); });
  painted.then(() => Promise.all([F.load(), RM.geo('counties.json'), RM.geo('towns.json'), lib()])).then(([D, GC, GT]) => {
    if (!window.maplibregl) throw new Error('maplibre');
    const s = F.read(), qp = new URLSearchParams(location.search);
    let layer = qp.get('layer') === 'district' || s.district ? 'district' : 'county', tl = qp.get('t') ? +qp.get('t') : null, bboxOnly = false, limit = 80, selected = null;
    const cByName = {}, cBySlug = {}; D.areas.counties.forEach(c => { cByName[c.name] = c; cBySlug[c.slug] = c; });
    const bbox = {}; const addB = (code, g) => { let b = bbox[code] || [180, 90, -180, -90]; const walk = a => typeof a[0] === 'number' ? (b = [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[0]), Math.max(b[3], a[1])]) : a.forEach(walk); walk(g.coordinates); bbox[code] = b; };
    GC.features.forEach(f => addB(f.properties.code, f.geometry)); GT.features.forEach(f => addB(f.properties.code, f.geometry));
    const tName = {}; GT.features.forEach(f => tName[f.properties.code] = f.properties.city + f.properties.name);
    let view = null; const v = (qp.get('v') || '').split(',').map(Number); if (v.length === 3 && v.every(isFinite)) view = { center: [v[0], v[1]], zoom: v[2] };
    const map = new maplibregl.Map({ container: 'map', style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': css('--bg') } }] },
      bounds: view ? undefined : BOUNDS.tw, center: view?.center, zoom: view?.zoom, fitBoundsOptions: { padding: 20 }, attributionControl: false, dragRotate: false, pitchWithRotate: false, maxBounds: [[115, 19], [126, 28]] });
    map.touchZoomRotate.disableRotation();
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(new maplibregl.FullscreenControl({ container: document.getElementById('mapApp') }), 'bottom-right');
    const pal = () => [0, 1, 2, 3, 4, 5].map(i => css('--c' + i));
    const fillExpr = () => { const p = pal(); return ['match', ['coalesce', ['feature-state', 'c'], 0], 0, p[0], 1, p[1], 2, p[2], 3, p[3], 4, p[4], p[5]]; };
    map.on('load', () => {
      map.addSource('counties', { type: 'geojson', data: GC, promoteId: 'code' });
      map.addSource('towns', { type: 'geojson', data: GT, promoteId: 'code' });
      map.addLayer({ id: 'town-fill', type: 'fill', source: 'towns', paint: { 'fill-color': fillExpr(), 'fill-opacity': 0.95 } });
      map.addLayer({ id: 'town-line', type: 'line', source: 'towns', paint: { 'line-color': css('--card'), 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.3, 11, 1.2] } });
      map.addLayer({ id: 'county-fill', type: 'fill', source: 'counties', paint: { 'fill-color': fillExpr(), 'fill-opacity': 0.95 } });
      map.addLayer({ id: 'county-line', type: 'line', source: 'counties', paint: { 'line-color': css('--ink'), 'line-opacity': 0.35, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 11, 2] } });
      map.addLayer({ id: 'hl-county', type: 'line', source: 'counties', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': css('--teal'), 'line-width': 3 } });
      map.addLayer({ id: 'hl-town', type: 'line', source: 'towns', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': css('--teal'), 'line-width': 3 } });
      setLayer(layer); update(true); map.resize(); if (!view && !s.district && !s.city) map.fitBounds(BOUNDS.tw, { padding: 20, duration: 0 });
      if (ph) map.once('idle', () => { ph.classList.add('gone'); setTimeout(() => ph.remove(), 450); });
      if (street) loadBasemap();
      if (innerWidth <= 760) $('mlayers').removeAttribute('open');
      if (!view && (s.district || s.city)) fit(s.district || cBySlug[s.city]?.code);
    });
    document.addEventListener('rm-theme', () => { if (!map.isStyleLoaded()) return; map.setPaintProperty('bg', 'background-color', css('--bg')); ['town-fill', 'county-fill'].forEach(l => map.setPaintProperty(l, 'fill-color', fillExpr())); map.setPaintProperty('town-line', 'line-color', css('--card')); map.setPaintProperty('county-line', 'line-color', css('--ink')); legend(); if (street && bmLoaded) { removeBasemap(); loadBasemap(); } });
    // ---- 街道底圖（OpenFreeMap；免金鑰，© OpenMapTiles、OpenStreetMap）----
    const STYLE = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' };
    const dark = () => document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    let street = true; try { street = localStorage.getItem('rm-street') !== '0'; } catch (e) { }
    let bmLoaded = false, bmIds = [], bmSrc = [];
    const attr = $('m-attr'), chk = $('m-street');
    if (chk) chk.checked = street;
    const opac = () => street && bmLoaded ? ['interpolate', ['linear'], ['zoom'], 6, 0.8, 10, 0.5, 13, 0.32] : 0.95;
    const applyOpacity = () => ['town-fill', 'county-fill'].forEach(l => map.getLayer(l) && map.setPaintProperty(l, 'fill-opacity', opac()));
    const bmNote = t => { if (attr) attr.innerHTML = t; };
    function removeBasemap() { bmIds.forEach(id => map.getLayer(id) && map.removeLayer(id)); bmSrc.forEach(id => map.getSource(id) && map.removeSource(id)); bmIds = []; bmSrc = []; bmLoaded = false; applyOpacity(); }
    function loadBasemap(fallback) {
      const url = fallback ? STYLE.light : (dark() ? STYLE.dark : STYLE.light);
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
      fetch(url, { signal: ctl.signal }).then(r => { if (!r.ok) throw new Error('style ' + r.status); return r.json(); }).then(st => {
        clearTimeout(to); if (!street) return;
        let labels = false;
        try { if (st.glyphs && map.setGlyphs) { map.setGlyphs(st.glyphs); labels = true; } } catch (e) { labels = false; }
        try { if (st.sprite && map.setSprite) map.setSprite(st.sprite); } catch (e) { }
        Object.entries(st.sources || {}).forEach(([id, src]) => { const nid = 'bm-' + id; if (!map.getSource(nid)) { map.addSource(nid, src); bmSrc.push(nid); } });
        (st.layers || []).forEach(l => {
          const L = JSON.parse(JSON.stringify(l)); L.id = 'bm-' + l.id; if (L.source) L.source = 'bm-' + L.source;
          if (L.type === 'symbol') { if (!labels || !L.layout || !L.layout['text-field']) return; delete L.layout['icon-image']; }
          if (L.type === 'background') L.paint = Object.assign({}, L.paint);
          try { map.addLayer(L, L.type === 'symbol' ? 'hl-county' : 'town-fill'); bmIds.push(L.id); } catch (e) { }
        });
        bmLoaded = bmIds.length > 0; applyOpacity();
        bmNote('街道底圖：<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
      }).catch(err => {
        clearTimeout(to); console.warn('basemap', err);
        if (!fallback && dark()) return loadBasemap(true);
        removeBasemap(); bmNote('街道底圖暫時無法載入，已改用行政區底圖（不影響事件查詢）');
      });
    }
    chk && chk.addEventListener('change', () => {
      street = chk.checked; try { localStorage.setItem('rm-street', street ? '1' : '0'); } catch (e) { }
      if (!map.isStyleLoaded()) return;
      if (street) { if (bmLoaded) { bmIds.forEach(id => map.setLayoutProperty(id, 'visibility', 'visible')); applyOpacity(); } else loadBasemap(); }
      else { bmIds.forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', 'none')); const keep = bmLoaded; bmLoaded = false; applyOpacity(); bmLoaded = keep; if (!keep) bmNote(''); }
    });
    const pad = base => { if (innerWidth > 760) return base; const p = document.getElementById('mpanel'); const top = p ? p.getBoundingClientRect().top : innerHeight; const mh = document.getElementById('map').clientHeight || innerHeight; return { top: 96, left: base, right: base, bottom: Math.max(base, Math.min(mh * 0.6, mh - (top - document.getElementById('map').getBoundingClientRect().top)) + 12) }; };
    const fit = code => { const b = bbox[code]; if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad(40), maxZoom: 12, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 800 }); };
    let counts = { c: {}, t: {} }, brk = [];
    const breaks = vals => { const a = vals.filter(x => x > 0).sort((x, y) => x - y); if (!a.length) return []; return [...new Set([1, 2, 3, 4].map(i => a[Math.min(a.length - 1, Math.floor(a.length * i / 5))]))]; };
    const cls = n => n ? 1 + brk.filter(b => n >= b).length : 0;
    function legend() {
      const p = pal(); let lo = 1; const items = [`<span><i style="background:${p[0]}"></i>0 筆（已涵蓋，無符合事件）</span>`];
      [...brk, null].forEach((b, i) => { const hi = b ? b - 1 : null; if (hi !== null && hi < lo) return; items.push(`<span><i style="background:${p[i + 1]}"></i>${lo}${hi === null ? ' 筆以上' : hi === lo ? ' 筆' : '–' + hi + ' 筆'}</span>`); lo = b || lo; });
      $('mlegend').innerHTML = `<b style="font-size:13px">${layer === 'county' ? '各縣市' : '各鄉鎮市區'}已收錄事件${tl ? `（${tl} 年）` : ''}</b><div class="legend" style="margin-top:6px;display:grid;gap:4px">${items.join('')}</div><p style="font-size:11px;color:var(--mute);margin:6px 0 0">分級依目前篩選結果的分位數動態計算。</p>`;
    }
    function rowsNow() { return D.rows.filter(r => F.match(r, s, { year: tl })); }
    function update(first) {
      const st = Object.assign({}, s); delete st.page;
      const L = rowsNow(); counts = { c: {}, t: {} };
      L.forEach(r => { const cc = cByName[r.city]?.code; counts.c[cc] = (counts.c[cc] || 0) + 1; if (r.district) counts.t[r.district] = (counts.t[r.district] || 0) + 1; });
      const src = layer === 'county' ? 'counties' : 'towns', feats = layer === 'county' ? GC.features : GT.features, cnt = layer === 'county' ? counts.c : counts.t;
      brk = breaks(feats.map(f => cnt[f.properties.code] || 0));
      if (map.getSource(src)) feats.forEach(f => map.setFeatureState({ source: src, id: f.properties.code }, { c: cls(cnt[f.properties.code] || 0), n: cnt[f.properties.code] || 0 }));
      legend(); renderList(L); writeURL();
      map.getLayer('hl-county') && map.setFilter('hl-county', ['==', ['get', 'code'], s.city ? cBySlug[s.city]?.code || '' : '']);
      map.getLayer('hl-town') && map.setFilter('hl-town', ['==', ['get', 'code'], s.district || selected || '']);
    }
    function inView(r) { const b = map.getBounds(); const box = bbox[r.district || cByName[r.city]?.code]; if (!box) return false; return !(box[2] < b.getWest() || box[0] > b.getEast() || box[3] < b.getSouth() || box[1] > b.getNorth()); }
    function renderList(L) {
      const LL = bboxOnly ? L.filter(inView) : L;
      stat.innerHTML = `<b class="num">${RM.fmt(LL.length)}</b> 筆${bboxOnly ? '（目前畫面內）' : ''}${tl ? `・${tl} 年` : ''}${s.city ? '・' + RM.esc(cBySlug[s.city]?.name || '') : ''}${s.district ? RM.esc(tName[s.district]?.replace(cBySlug[s.city]?.name || '', '') || '') : ''} <a href="${RM.link('events/', new URLSearchParams(Object.entries(s).filter(([k, v]) => v && k !== 'page')).toString())}">在事件資料庫開啟</a>`;
      if (!LL.length) { list.innerHTML = '<div class="empty" style="font-size:14px">目前資料庫尚未收錄符合條件的事件，不代表該區域從未發生事故。</div>'; return; }
      list.innerHTML = LL.slice(0, limit).map(r => `<button class="mitem" type="button" data-id="${RM.esc(r.id)}"><small><span class="badge lv${r.level}">${r.level}</span> ${RM.TYPE[r.type]}・${RM.esc(r.date || '')}</small><b>${RM.esc(r.label)}</b><small>${RM.REL[r.rel]}</small></button>`).join('')
        + (LL.length > limit ? `<button class="btn sm" type="button" id="m-more">顯示更多（還有 ${LL.length - limit} 筆）</button>` : '');
    }
    list.addEventListener('click', e => {
      if (e.target.id === 'm-more') { limit += 120; update(); return; }
      const b = e.target.closest('.mitem'); if (!b) return;
      const r = D.rows.find(x => x.id === b.dataset.id); list.querySelectorAll('.mitem').forEach(x => x.classList.toggle('on', x === b));
      selected = r.district; if (r.district && layer !== 'district') { setLayer('district'); update(); } else update();
      fit(r.district || cByName[r.city]?.code); showEvent(r);
      if (innerWidth <= 760) panel.className = 'mpanel';
    });
    function showEvent(r) {
      det.hidden = false;
      det.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px"><span class="badge lv${r.level}">${RM.LV[r.level]}</span><button class="btn sm" type="button" id="dclose" aria-label="關閉">✕</button></div>
<h2 style="font-size:17px;margin:8px 0 4px">${RM.esc(r.label)}</h2><p style="font-size:13px;color:var(--mute);margin:0">${RM.TYPE[r.type]}・${RM.esc(r.date || '')}・${RM.REL[r.rel]}</p><p style="font-size:14px">${RM.esc(r.summary)}</p>
${r.caveat ? `<p class="cav" style="font-size:12px;color:var(--mute);border-left:3px solid var(--warn);padding-left:8px">${RM.esc(r.caveat)}</p>` : ''}
<p style="font-size:12px;color:var(--mute)">${r.lprec === 'city' ? '只能定位到縣市。' : r.lprec === 'district' ? '只能定位到鄉鎮市區。' : '地圖只標示行政區範圍，不代表事件的精確位置。'}</p>
<a class="btn sm pri" href="${RM.link('events/', 'id=' + encodeURIComponent(r.id))}">查看來源（${r.nsrc}）</a>`;
      $('dclose').onclick = () => { det.hidden = true; selected = null; update(); };
    }
    function showArea(code, isCounty) {
      const rows = rowsNow().filter(r => isCounty ? cByName[r.city]?.code === code : r.district === code);
      const c = isCounty ? D.areas.counties.find(x => x.code === code) : null;
      const name = isCounty ? c.name : tName[code];
      const lv = { A: 0, B: 0, C: 0 }; rows.forEach(r => lv[r.level]++);
      det.hidden = false;
      det.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px"><b>${RM.esc(name)}</b><button class="btn sm" type="button" id="dclose" aria-label="關閉">✕</button></div>
<p style="margin:6px 0"><b class="num" style="font-size:26px">${rows.length}</b> 筆${tl ? `（${tl} 年）` : ''}</p><p style="font-size:13px;color:var(--mute);margin:0">A ${lv.A}・B ${lv.B}・C ${lv.C}</p>
<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px"><a class="btn sm pri" href="${RM.link('events/', isCounty ? 'city=' + c.slug : 'district=' + code)}">查看事件</a>${isCounty ? `<a class="btn sm" href="${RM.link('city/' + c.slug + '/')}">縣市頁</a>` : ''}</div>
<p style="font-size:12px;color:var(--mute);margin:8px 0 0">${isCounty ? 'C 級事件只計入縣市。' : '件數多半反映人口與建物密度，不代表該區比較危險。'}</p>`;
      $('dclose').onclick = () => { det.hidden = true; };
    }
    const hover = (e, isCounty) => { const f = e.features && e.features[0]; if (!f) return; const code = f.properties.code; const n = (isCounty ? counts.c : counts.t)[code] || 0; RM.tip(`${isCounty ? f.properties.name : f.properties.city + f.properties.name}：${n} 筆`, e.originalEvent.clientX, e.originalEvent.clientY); map.getCanvas().style.cursor = 'pointer'; };
    map.on('mousemove', 'county-fill', e => layer === 'county' && hover(e, true));
    map.on('mousemove', 'town-fill', e => layer === 'district' && hover(e, false));
    ['county-fill', 'town-fill'].forEach(l => map.on('mouseleave', l, () => { RM.tip(''); map.getCanvas().style.cursor = ''; }));
    map.on('click', 'county-fill', e => { if (layer !== 'county') return; const code = e.features[0].properties.code; const c = D.areas.counties.find(x => x.code === code); s.city = c.slug; s.district = ''; B.sync(); setLayer('district'); update(); fit(code); showArea(code, true); });
    map.on('click', 'town-fill', e => { if (layer !== 'district') return; const code = e.features[0].properties.code; const c = D.areas.counties.find(x => x.towns.includes(code)); s.city = c.slug; s.district = code; selected = null; B.sync(); update(); showArea(code, false); });
    map.on('moveend', () => { if (bboxOnly) renderList(rowsNow()); writeURL(); });
    function setLayer(l) {
      layer = l; document.querySelectorAll('input[name=layer]').forEach(x => x.checked = x.value === l);
      if (!map.getLayer('county-fill')) return;
      map.setLayoutProperty('county-fill', 'visibility', l === 'county' ? 'visible' : 'none');
      map.setLayoutProperty('town-fill', 'visibility', l === 'district' ? 'visible' : 'none');
      map.setLayoutProperty('town-line', 'visibility', l === 'district' ? 'visible' : 'none');
    }
    document.querySelectorAll('input[name=layer]').forEach(x => x.addEventListener('change', () => { setLayer(x.value); update(); }));
    let tmw;
    function writeURL() {
      clearTimeout(tmw); tmw = setTimeout(() => {
        const p = new URLSearchParams(); Object.entries(s).forEach(([k, v]) => { if (v && k !== 'page') p.set(k, v); });
        if (layer !== 'county') p.set('layer', layer); if (tl) p.set('t', tl);
        if (map.loaded()) { const c = map.getCenter(); p.set('v', [c.lng.toFixed(4), c.lat.toFixed(4), map.getZoom().toFixed(2)].join(',')); }
        history.replaceState(null, '', location.pathname + '?' + p);
      }, 250);
    }
    // 時間軸
    const yr = $('m-year'), yl = $('m-yearlab'); yr.min = D.minY; yr.max = D.maxY;
    const setTL = y => { tl = y; yr.value = y || D.maxY; yl.textContent = y ? y + ' 年' + (y >= 2025 ? '（不完整年度）' : y < 2013 ? '（僅新聞）' : '') : ''; update(); };
    $('m-timeline').checked = !!tl; $('mtime').hidden = !tl; if (tl) { yr.value = tl; yl.textContent = tl + ' 年'; }
    $('m-timeline').addEventListener('change', e => { $('mtime').hidden = !e.target.checked; setTL(e.target.checked ? 2018 : null); });
    yr.addEventListener('input', () => setTL(+yr.value));
    let play; $('m-play').addEventListener('click', e => {
      if (play) { clearInterval(play); play = null; e.target.textContent = '▶'; return; }
      e.target.textContent = '❚❚'; let y = +yr.value >= D.maxY ? D.minY : +yr.value;
      play = setInterval(() => { setTL(y); y++; if (y > D.maxY) { clearInterval(play); play = null; e.target.textContent = '▶'; } }, 900);
    });
    // 其他控制
    document.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => { if (b.dataset.jump === 'tw') { s.city = ''; s.district = ''; selected = null; det.hidden = true; B.sync(); setLayer('county'); update(); } map.fitBounds(BOUNDS[b.dataset.jump], { padding: pad(20) }); }));
    $('m-share').addEventListener('click', e => { writeURL(); setTimeout(() => RM.copy(location.href, e.currentTarget), 300); });
    $('m-bbox').addEventListener('change', e => { bboxOnly = e.target.checked; renderList(rowsNow()); });
    $('m-ftoggle').addEventListener('click', e => { const f = $('m-filters'); f.hidden = !f.hidden; e.currentTarget.setAttribute('aria-expanded', !f.hidden); if (innerWidth <= 760 && !f.hidden) panel.className = 'mpanel fullh'; });
    $('m-reset').addEventListener('click', () => { Object.keys(s).forEach(k => delete s[k]); selected = null; det.hidden = true; B.sync(); $('m-q').value = ''; update(); });
    const h = $('mhandle'), cycle = () => { panel.className = 'mpanel ' + (panel.classList.contains('half') ? 'fullh' : panel.classList.contains('fullh') ? '' : 'half'); };
    h.addEventListener('click', cycle); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycle(); } });
    let y0; h.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
    h.addEventListener('touchend', e => { const dy = e.changedTouches[0].clientY - y0; if (Math.abs(dy) < 20) return; panel.className = 'mpanel ' + (dy < 0 ? (panel.classList.contains('half') ? 'fullh' : 'half') : (panel.classList.contains('fullh') ? 'half' : '')); });
    const B = F.bind('m-', s, D, () => { limit = 80; selected = null; if (s.district) { setLayer('district'); fit(s.district); } else if (s.city) fit(cBySlug[s.city]?.code); update(); });
    if (!map.loaded()) { stat.textContent = '地圖載入中…'; }
    map.on('error', e => { console.warn(e && e.error); });
  }).catch(err => { stat.innerHTML = (window.maplibregl ? '資料載入失敗' : '地圖元件載入失敗（靜態分布圖仍可參考）') + '，請重新整理。也可以改用<a href="' + RM.link('city/') + '">縣市資料頁</a>。'; console.error(err); });
})();
