/* 街道底圖引擎（MapLibre GL JS，需要 WebGL2）。只在完整地圖選了街道底圖或 2.5D 時才下載。
   底圖一：OpenFreeMap 向量圖磚（免金鑰、可商用；© OpenMapTiles，資料來自 OpenStreetMap），圖層配色由本站定義。底圖二：國土測繪中心 OpenData 版臺灣通用電子地圖（點陣）。
   行政區界與分色和向量圖引擎用同一份國土測繪中心界線；標籤沿用向量圖的標籤層（視角由這裡回報），所以兩種引擎看起來一致。
   圖磚載入失敗或逾時就退回向量圖，查詢不受影響。 */
(function () {
  const RM = window.RM, G = RM.G8, css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const short = innerWidth < 1180;   // 窄畫面用短的出處文字，排成一行放在圖例下面，不收合也不蓋住圖例
  const w = h => `<span class="aw8">${h}</span>`;   // 每一項出處自成一塊：換行不會斷在中間，也不會被當成頁面最大的內容
  const OFM = { style: 'https://tiles.openfreemap.org/styles/positron', src: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    attr: w('<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> ' + (short ? '© ' : '資料：') + '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>') };
  const NLSC = { tiles: ['https://wmts.nlsc.gov.tw/wmts/EMAP5_OPENDATA/default/GoogleMapsCompatible/{z}/{y}/{x}'], attr: w(short ? '底圖 <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">臺灣通用電子地圖</a>' : '底圖 © <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>（臺灣通用電子地圖）') };
  const ADMIN = w(short ? '界線 © <a href="https://www.nlsc.gov.tw/" target="_blank" rel="noopener">國土測繪中心</a>' : '行政區界 © <a href="https://www.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>'), ZH = ['coalesce', ['get', 'name:zh-Hant'], ['get', 'name:zh'], ['get', 'name']];
  const PAL = {
    light: { land: '#F3F4EE', water: '#D7E5E1', waterLine: '#B4CDC6', park: '#E1ECDC', wood: '#DEE8D8', residential: '#ECEDE5', building: '#E1E2DA', buildingLine: '#D0D3C8', minor: '#FFFFFF', major: '#FFFFFF', majorCase: '#C9D0C4', motorway: '#F4E7CC', motorwayCase: '#D3BE93', rail: '#BAC4BA', labelMinor: '#5A6965', halo: 'rgba(255,255,255,.92)', waterLabel: '#4A6F69' },
    dark: { land: '#152B27', water: '#0E2224', waterLine: '#1E4343', park: '#19352D', wood: '#18332C', residential: '#1A322D', building: '#20403A', buildingLine: '#2A4C45', minor: '#264740', major: '#33594F', majorCase: '#122521', motorway: '#4D6B52', motorwayCase: '#122521', rail: '#2E4F47', labelMinor: '#A8BBB5', halo: 'rgba(16,37,34,.92)', waterLabel: '#7FA39B' }
  };
  const Z = (a, b, c, d) => ['interpolate', ['exponential', 1.5], ['zoom'], ...a.flatMap((z, i) => [z, [b, c, d][i] ?? d])], cl = l => ['match', ['get', 'class'], l, true, false], RD = { 'line-cap': 'round', 'line-join': 'round' };
  const street = (src, dark) => {
    const P = PAL[dark ? 'dark' : 'light'], F = ['Noto Sans Regular'], halo = { 'text-halo-color': P.halo, 'text-halo-width': 1.4 }, L = (id, type, layer, o) => Object.assign({ id: 'bm-' + id, type, source: src, 'source-layer': layer }, o);
    return { base: [
      L('wood', 'fill', 'landcover', { filter: cl(['wood', 'forest', 'grass', 'wetland']), paint: { 'fill-color': P.wood, 'fill-opacity': .75 } }), L('park', 'fill', 'park', { paint: { 'fill-color': P.park, 'fill-opacity': .75 } }),
      L('res', 'fill', 'landuse', { minzoom: 9, filter: cl(['residential', 'suburb', 'quarter', 'neighbourhood']), paint: { 'fill-color': P.residential, 'fill-opacity': .8 } }), L('water', 'fill', 'water', { paint: { 'fill-color': P.water } }),
      L('river', 'line', 'waterway', { minzoom: 7, filter: cl(['river', 'canal']), paint: { 'line-color': P.waterLine, 'line-width': Z([7, 12, 16], .5, 1.3, 3) } }), L('bld', 'fill', 'building', { minzoom: 14, paint: { 'fill-color': P.building, 'fill-outline-color': P.buildingLine } }),
      L('minor', 'line', 'transportation', { minzoom: 12, filter: cl(['minor', 'service']), layout: RD, paint: { 'line-color': P.minor, 'line-width': Z([12, 14, 18], .6, 2.2, 10) } }), L('rail', 'line', 'transportation', { minzoom: 10, filter: cl(['rail', 'transit']), paint: { 'line-color': P.rail, 'line-width': Z([10, 16], .6, 1.6), 'line-dasharray': [3, 2] } }),
      L('major-c', 'line', 'transportation', { minzoom: 8, filter: cl(['trunk', 'primary', 'secondary', 'tertiary']), layout: RD, paint: { 'line-color': P.majorCase, 'line-width': Z([8, 12, 18], .7, 3.2, 20) } }), L('major', 'line', 'transportation', { minzoom: 9, filter: cl(['trunk', 'primary', 'secondary', 'tertiary']), layout: RD, paint: { 'line-color': P.major, 'line-width': Z([9, 12, 18], .5, 2.2, 17) } }),
      L('mw-c', 'line', 'transportation', { minzoom: 6, filter: cl(['motorway']), layout: RD, paint: { 'line-color': P.motorwayCase, 'line-width': Z([6, 12, 18], .9, 4, 22) } }), L('mw', 'line', 'transportation', { minzoom: 7, filter: cl(['motorway']), layout: RD, paint: { 'line-color': P.motorway, 'line-width': Z([7, 12, 18], .5, 2.8, 18) } })],
      label: [
        L('t-water', 'symbol', 'water_name', { minzoom: 9, layout: { 'text-field': ZH, 'text-font': F, 'text-size': 12, 'text-max-width': 8 }, paint: Object.assign({ 'text-color': P.waterLabel }, halo) }),
        L('t-road', 'symbol', 'transportation_name', { minzoom: 12, layout: { 'text-field': ZH, 'text-font': F, 'symbol-placement': 'line', 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 17, 14], 'text-rotation-alignment': 'map' }, paint: Object.assign({ 'text-color': P.labelMinor }, halo) }),
        L('t-place', 'symbol', 'place', { minzoom: 12, filter: cl(['village', 'hamlet', 'quarter', 'neighbourhood']), layout: { 'text-field': ZH, 'text-font': F, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 14], 'text-max-width': 7 }, paint: Object.assign({ 'text-color': P.labelMinor }, halo) })] };
  };
  // 拓撲格式 → GeoJSON（縣市與鄉鎮共用邊界，放大也不會有縫）
  const decode = d => {
    const [kx, ky] = d.transform.scale, [tx, ty] = d.transform.translate, arcs = d.arcs.map(a => { let x = 0, y = 0; return a.map(p => [(x += p[0]) * kx + tx, (y += p[1]) * ky + ty]); });
    const ring = r => { const o = []; r.forEach(i => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; for (let j = o.length ? 1 : 0; j < a.length; j++) o.push(a[j]); }); return o; };
    const fc = L => ({ type: 'FeatureCollection', features: L.map(([code, t, a]) => ({ type: 'Feature', properties: { code, cc: code.slice(0, 5) }, geometry: t === 'P' ? { type: 'Polygon', coordinates: a.map(ring) } : { type: 'MultiPolygon', coordinates: a.map(p => p.map(ring)) } })) });
    return [fc(d.counties), fc(d.towns)];
  };
  const fillC = p => ['match', ['coalesce', ['feature-state', 'c'], 0], 0, p[0], 1, p[1], 2, p[2], 3, p[3], 4, p[4], p[5]];
  // 等待時間放寬：載入期間行政區地圖照常可用，慢的電腦或網路不必太早放棄
  RM.GL8 = { open: async (host, A, cb) => {
    const [counties, towns] = decode(await RM.geo(A.topo)), box = document.createElement('div'); box.className = 'gl8'; host.insertBefore(box, host.firstChild);
    const v0 = cb.view(), M = new maplibregl.Map({ container: box, style: { version: 8, glyphs: OFM.glyphs, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': css('--water') } }] }, center: [G.lon(v0.x), G.lat(v0.y)], zoom: G.zoom(v0.k),
      attributionControl: false, dragRotate: false, pitchWithRotate: false, maxPitch: 60, minZoom: 4.6, maxZoom: 17, maxBounds: [[114, 19], [127, 29]], keyboard: false, localIdeographFontFamily: '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', fadeDuration: RM.reduced() ? 0 : 200 });
    M.touchZoomRotate.disableRotation(); M.touchPitch.disable(); M.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: short ? undefined : w('統計：凶宅研究所整理') }), 'bottom-right');
    await new Promise((ok, no) => { M.once('load', ok); M.once('error', e => no(e.error || new Error('gl'))); setTimeout(() => no(new Error('gl timeout')), 45000); });
    const P = () => [0, 1, 2, 3, 4, 5].map(i => css(`--ramp-${dark ? 'd' : 'l'}${i}`)); let dark = RM.isDark(), bm = null, on = false, st = null, ext = false, tilting = 0, hov = '';
    const fillL = { 'fill-color': fillC(P()), 'fill-opacity': .9 }, none = ['==', ['get', 'code'], ''];
    M.addSource('c', { type: 'geojson', data: counties, promoteId: 'code', attribution: ADMIN }); M.addSource('t', { type: 'geojson', data: towns, promoteId: 'code' });
    M.addLayer({ id: 'c-fill', type: 'fill', source: 'c', paint: fillL }); M.addLayer({ id: 't-fill', type: 'fill', source: 't', filter: none, paint: fillL }); M.addLayer({ id: 't-line', type: 'line', source: 't', filter: none, paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 7, .4, 12, 1.3] } });
    M.addLayer({ id: 'c-line', type: 'line', source: 'c', paint: { 'line-width': ['interpolate', ['linear'], ['zoom'], 6, .8, 12, 2.2] } });
    ['c', 't'].forEach(s => M.addLayer({ id: s + '-ext', type: 'fill-extrusion', source: s, layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': fillC(P()), 'fill-extrusion-height': 0, 'fill-extrusion-opacity': .92 } }));
    M.addLayer({ id: 'hov', type: 'line', source: 't', filter: none, paint: { 'line-width': 1.8 } }); M.addLayer({ id: 'hov-c', type: 'line', source: 'c', filter: none, paint: { 'line-width': 1.8 } }); M.addLayer({ id: 'sel', type: 'line', source: 't', filter: none, paint: { 'line-width': 3 } });
    const op = () => !on ? .95 : dark ? ['interpolate', ['linear'], ['zoom'], 6, .78, 9, .64, 11.5, .4, 13.5, .1, 15, .04] : ['interpolate', ['linear'], ['zoom'], 6, .68, 9, .52, 11.5, .3, 13.5, .08, 15, .03];
    const paint = () => {
      const p = P(), ln = dark ? '#0F2320' : '#FFFFFF'; const inner = st && (st.city || st.all); M.setPaintProperty('t-fill', 'fill-color', fillC(p)); M.setPaintProperty('c-fill', 'fill-color', inner ? (dark ? '#29463E' : '#DAE5D8') : fillC(p)); ['c-ext', 't-ext'].forEach(l => M.setPaintProperty(l, 'fill-extrusion-color', fillC(p)));
      M.setPaintProperty('t-fill', 'fill-opacity', op()); M.setPaintProperty('c-fill', 'fill-opacity', inner ? (on ? 0 : 1) : op()); M.setPaintProperty('t-line', 'line-color', ln); M.setPaintProperty('c-line', 'line-color', dark ? '#7FA195' : '#6C8579'); M.setPaintProperty('c-line', 'line-opacity', .7);
      M.setPaintProperty('hov', 'line-color', dark ? '#E2EEE8' : '#183431'); M.setPaintProperty('hov-c', 'line-color', dark ? '#E2EEE8' : '#183431'); M.setPaintProperty('sel', 'line-color', dark ? '#EFC583' : '#A86E1F'); M.setPaintProperty('bg', 'background-color', on ? PAL[dark ? 'dark' : 'light'].land : dark ? '#183B3A' : '#E5EEEB');
      host.classList.toggle('gd8', dark);
    };
    const api = {
      map: M, tilt: () => M.getPitch() > .5 || Math.abs(M.getBearing()) > .5, project: (x, y, n) => { const la = G.lat(y), p = M.project([G.lon(x), la]); return [p.x, p.y - (ext && n ? n / api.mx * api.h * 512 * Math.pow(2, M.getZoom()) / (40075016.7 * Math.cos(la * Math.PI / 180)) * Math.sin(M.getPitch() * Math.PI / 180) : 0)]; }, mx: 1, h: 0,
      go(v, ms) { const o = { center: [G.lon(v.x), G.lat(v.y)], zoom: G.zoom(v.k) }; ms && !RM.reduced() ? M.easeTo(Object.assign(o, { duration: ms })) : M.jumpTo(o); }, pan: (x, y) => M.panBy([-x, -y], { duration: 160 }), zoom: f => M.zoomTo(M.getZoom() + Math.log2(f), { duration: 220 }),
      draw(s) {
        st = s; const lv = s.city || s.all ? 't' : 'c', val = lv === 't' ? s.val.t : s.val.c, cls = lv === 't' ? s.cls : s.ccls, fs = (lv === 't' ? towns : counties).features; let mx = 1;
        fs.forEach(f => { const c = f.properties.code, n = val[c] || 0; if (lv === 't' && s.city && f.properties.cc !== s.city) return; mx = Math.max(mx, n); M.setFeatureState({ source: lv, id: c }, { c: cls(n), n }); });
        const tf = s.all && !s.city ? ['!=', ['get', 'code'], ''] : ['==', ['get', 'cc'], s.city || ''], vis = (l, o) => M.setLayoutProperty(l, 'visibility', o ? 'visible' : 'none');
        ['t-fill', 't-line', 't-ext'].forEach(l => M.setFilter(l, tf)); M.setFilter('sel', ['==', ['get', 'code'], s.town || '']); vis('c-ext', ext && lv === 'c'); vis('t-ext', ext && lv === 't'); vis('t-fill', !ext); vis('c-fill', !(ext && lv === 'c'));
        api.mx = mx; api.h = lv === 'c' ? 48000 : s.city ? Math.max(1200, 5200 * Math.min(3.4, (A.c[s.city].b[2] - A.c[s.city].b[0]) / 60)) : 26000; M.setPaintProperty(lv + '-ext', 'fill-extrusion-height', ['*', ['coalesce', ['feature-state', 'n'], 0], api.h / mx]); paint();
      },
      hold(o) { ['dragPan', 'touchZoomRotate'].forEach(h => M[h][o ? 'disable' : 'enable']()); },   // 一指在地圖、一指在底部面板時，由向量圖引擎的手勢接手
      extrude(o) { ext = o; if (o) { M.dragRotate.enable(); M.touchZoomRotate.enableRotation(); M.touchPitch.enable(); } else { M.dragRotate.disable(); M.touchZoomRotate.disableRotation(); M.touchPitch.disable(); } if (st) api.draw(st); M.easeTo({ pitch: o ? 50 : 0, bearing: 0, duration: RM.reduced() ? 0 : 700 }); },
      theme(d) { dark = d; if (st) paint(); },
      // 換底圖：kind 是 ofm、nlsc 或 null；第一張圖磚到了才算成功
      base(kind, d) {
        if (bm) { const b = bm; bm = null; b.dead = true; clearTimeout(b.tm); b.off(); b.ids.forEach(i => M.getLayer(i) && M.removeLayer(i)); M.getSource('bm') && M.removeSource('bm'); } on = false; dark = d; paint(); if (!kind) return Promise.resolve();
        return new Promise((ok, no) => {
          const b = bm = { ids: [], dead: false, tm: setTimeout(() => bad('逾時'), 25000), off() { M.off('sourcedata', got); M.off('error', err); } }; let n = 0;
          const bad = w => { if (b.dead) return; api.base(null, d); no(new Error(w)); }, got = e => { if (b.dead || b.ok || e.sourceId !== 'bm' || !e.tile) return; b.ok = true; clearTimeout(b.tm); on = true; paint(); ok(); }, err = e => { if (b.dead || b.ok || e.sourceId !== 'bm') return; if (!e.tile || ++n > 3) bad('圖磚錯誤'); };
          M.on('sourcedata', got); M.on('error', err); const add = (l, before) => { M.addLayer(l, before); b.ids.push(l.id); };
          if (kind === 'nlsc') { M.addSource('bm', { type: 'raster', tiles: NLSC.tiles, tileSize: 256, maxzoom: 18, attribution: NLSC.attr }); add({ id: 'bm-r', type: 'raster', source: 'bm', paint: d ? { 'raster-brightness-max': .42, 'raster-saturation': -.55 } : { 'raster-saturation': -.3 } }, 'c-fill'); return; }
          const ct = new AbortController(), to = setTimeout(() => ct.abort(), 12000);
          fetch(OFM.style, { signal: ct.signal }).then(r => { if (!r.ok) throw new Error('style ' + r.status); return r.json(); }).then(s => { clearTimeout(to); if (b.dead) return; const v = Object.values(s.sources || {}).find(x => x.type === 'vector'); if (s.glyphs && s.glyphs !== OFM.glyphs) M.setGlyphs(s.glyphs);
            M.addSource('bm', Object.assign({}, v || OFM.src, { attribution: OFM.attr })); const L = street('bm', d); L.base.forEach(l => add(l, 'c-fill')); L.label.forEach(l => add(l, 'c-ext')); }).catch(() => { clearTimeout(to); bad('樣式'); });
        });
      },
      resize: () => M.resize(), show: o => { box.style.visibility = o ? '' : 'hidden'; if (o) M.resize(); }, remove: () => { M.remove(); box.remove(); }
    };
    M.on('move', () => { const c = M.getCenter(), u = G.unit(c.lng, c.lat); cb.sync({ x: u[0], y: u[1], k: G.k(M.getZoom()) }); });
    M.on('zoomstart', () => { tilting = 1; cb.moving(true); }); M.on('moveend', () => { if (tilting) { tilting = 0; cb.moving(false); } cb.moved(); });
    const hit = p => { const L = ext ? (st && (st.city || st.all) ? ['t-ext'] : ['c-ext']) : ['t-fill', 'c-fill'], f = M.queryRenderedFeatures(p, { layers: L.filter(l => M.getLayoutProperty(l, 'visibility') !== 'none') }); return f.length ? f[0].properties.code : null; };
    M.on('mousemove', e => { const c = hit(e.point); if (c !== hov) { hov = c; M.setFilter('hov', ['==', ['get', 'code'], c && c.length > 5 ? c : '']); M.setFilter('hov-c', ['==', ['get', 'code'], c && c.length === 5 ? c : '']); M.getCanvas().style.cursor = c ? 'pointer' : ''; } cb.over(c, [e.point.x, e.point.y]); });
    M.on('mouseout', () => { hov = ''; M.setFilter('hov', none); M.setFilter('hov-c', none); cb.over(null); }); M.on('click', e => { const c = hit(e.point); if (c) cb.pick(c); });
    M.getCanvas().addEventListener('webglcontextlost', () => cb.lost()); paint(); return api;
  } };
})();
