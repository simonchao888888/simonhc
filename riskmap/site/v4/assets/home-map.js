/* 首頁台灣地圖（V6）：首屏先顯示靜態分色 SVG（沒有 JavaScript 也能點選縣市），頁面載入完成、地圖進入畫面後，
   才下載 MapLibre 換成可互動的 GIS 地圖（淺色或深色品牌底圖＋縣市分色）。點選縣市會開啟完整地圖頁並縮放到該縣市。
   件數與分級在建置時由資料檔算好（#hmapData），與首頁圖例相同；地圖只呈現縣市的已收錄紀錄數，不標示事故位置。 */
(function () {
  const RM = window.RM, G = window.RMGIS, box = document.getElementById('homeMap');
  const cs = document.currentScript, LIB = cs && cs.dataset.lib, CSS = cs && cs.dataset.css;
  if (!box || !G) return;
  const cv = document.getElementById('hmapCanvas'), note = document.getElementById('hmapNote');
  let D; try { D = JSON.parse(document.getElementById('hmapData').textContent); } catch (e) { return; }
  let started = false;
  const lib = () => window.maplibregl ? Promise.resolve() : new Promise((ok, no) => {
    if (CSS && !document.querySelector('link[data-ml]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CSS; l.dataset.ml = '1'; document.head.appendChild(l); }
    if (!LIB) return no(new Error('maplibre src')); const sc = document.createElement('script'); sc.src = LIB; sc.onload = ok; sc.onerror = () => no(new Error('maplibre')); document.head.appendChild(sc);
  });
  const esc = RM.esc;
  function start() {
    if (started) return; started = true;
    Promise.all([lib(), RM.geo('counties.json')]).then(([, GC]) => {
      if (!window.maplibregl) return;
      const host = document.createElement('div'); host.className = 'hmap-gl'; host.setAttribute('role', 'img'); host.setAttribute('aria-label', '全台各縣市已收錄紀錄分色地圖（互動版）；點選縣市可開啟完整地圖');
      cv.appendChild(host);
      const dark = () => G.isDark();
      const ocean = () => G.css('--ocean') || (dark() ? '#0A1220' : '#E7EEF3');
      const map = new maplibregl.Map({
        container: host, style: { version: 8, glyphs: G.OFM_GLYPHS, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': ocean() } }] },
        bounds: D.bounds, fitBoundsOptions: { padding: { top: 12, bottom: 12, left: 12, right: 12 } }, attributionControl: false,
        dragPan: false, scrollZoom: false, boxZoom: false, dragRotate: false, keyboard: false, doubleClickZoom: false, touchZoomRotate: false, touchPitch: false, pitchWithRotate: false,
        localIdeographFontFamily: G.FONT, fadeDuration: 0
      });
      map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: '紀錄整理：凶宅研究所' }), 'bottom-right');
      const tip = G.tip(cv); let bm = null, hoverId = null;
      const paint = () => {
        const p = G.ramp(dark());
        map.setPaintProperty('bg', 'background-color', bm && bm.ok ? G.land(bm.dark) : ocean());
        map.setPaintProperty('c-fill', 'fill-color', G.fillExpr(p));
        map.setPaintProperty('c-fill', 'fill-opacity', bm && bm.ok ? ['case', ['boolean', ['feature-state', 'h'], false], 0.92, 0.74] : ['case', ['boolean', ['feature-state', 'h'], false], 1, 0.96]);
        map.setPaintProperty('c-line', 'line-color', dark() ? '#0B1524' : '#FFFFFF');
      };
      const basemap = () => {
        G.detach(map, bm); const d = dark();
        bm = G.attach(map, { kind: 'ofm', dark: d, before: 'c-fill', labelsBefore: 'c-hl', timeout: 9000,
          onLoad: () => { paint(); if (note) note.textContent = ''; },
          onFail: () => { bm = null; paint(); if (note) note.textContent = '街道底圖暫時無法載入，已改用行政區分色（不影響查詢）。'; } });
      };
      map.on('load', () => {
        map.addSource('c', { type: 'geojson', data: GC, promoteId: 'code', attribution: G.ADMIN_ATTR });
        const main = ['!', ['in', ['get', 'name'], ['literal', ['金門縣', '連江縣']]]];   // 金門、連江在預設範圍外，以下方連結呈現
        map.addLayer({ id: 'c-fill', type: 'fill', source: 'c', filter: main, paint: { 'fill-color': G.fillExpr(G.ramp(dark())), 'fill-opacity': 0.96 } });
        map.addLayer({ id: 'c-line', type: 'line', source: 'c', filter: main, paint: { 'line-color': '#FFFFFF', 'line-width': 1 } });
        map.addLayer({ id: 'c-hl', type: 'line', source: 'c', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': G.css('--navy') || '#10283D', 'line-width': 2.4 } });
        GC.features.forEach(f => { const c = D.c[f.properties.code]; map.setFeatureState({ source: 'c', id: f.properties.code }, { c: G.cls(c ? c[0] : 0, D.br) }); });
        paint(); basemap();
        map.once('idle', () => { box.classList.add('gl-ready'); });
      });
      const at = e => { const f = e.features && e.features[0]; return f ? f.properties.code : null; };
      map.on('mousemove', 'c-fill', e => {
        const code = at(e); if (!code) return; const c = D.c[code]; if (!c) return;
        if (hoverId !== code) { if (hoverId) map.setFeatureState({ source: 'c', id: hoverId }, { h: false }); hoverId = code; map.setFeatureState({ source: 'c', id: code }, { h: true }); map.setFilter('c-hl', ['==', ['get', 'code'], code]); }
        map.getCanvas().style.cursor = 'pointer';
        tip.show(`<b>${esc(c[4])}</b><span class="n"><em class="num">${RM.fmt(c[0])}</em> 筆已收錄紀錄</span><span>事故紀錄 ${RM.fmt(c[1])}・交易揭露 ${RM.fmt(c[2])}</span><small>件數多半反映人口與建物密度，不代表危險程度；點選開啟縣市地圖</small>`, e.originalEvent.clientX, e.originalEvent.clientY);
      });
      map.on('mouseleave', 'c-fill', () => { if (hoverId) map.setFeatureState({ source: 'c', id: hoverId }, { h: false }); hoverId = null; map.setFilter('c-hl', ['==', ['get', 'code'], '']); map.getCanvas().style.cursor = ''; tip.hide(); });
      map.on('click', 'c-fill', e => { const code = at(e), c = code && D.c[code]; if (c) location.href = RM.link('map/', 'city=' + c[3]); });
      map.on('error', e => { if (e && e.sourceId && String(e.sourceId).startsWith('bm-')) return; console.warn(e && e.error); });
      document.addEventListener('rm-theme', () => { if (!map.isStyleLoaded()) return; paint(); basemap(); });
    }).catch(e => { console.warn('home map', e); });
  }
  // 觸發時機：地圖進入畫面且頁面已載入（之後等瀏覽器空閒），或使用者把滑鼠移到地圖、用鍵盤聚焦地圖時
  const idle = fn => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 300));
  const whenLoaded = fn => document.readyState === 'complete' ? fn() : addEventListener('load', fn, { once: true });
  box.addEventListener('pointerenter', start, { once: true }); box.addEventListener('focusin', start, { once: true });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); whenLoaded(() => idle(start)); } }, { rootMargin: '200px' });
    io.observe(box);
  } else whenLoaded(() => idle(start));
})();
