/* 凶宅研究所 GIS 共用模組（V6）：品牌化街道底圖、行政區色票、提示框、載入失敗自動退回。首頁地圖與互動地圖頁共用。
   - 街道底圖一：OpenFreeMap 免費向量圖磚（免金鑰；© OpenMapTiles，資料來自 OpenStreetMap）。只沿用官方樣式的 source／glyphs，圖層配色由本站自己定義（淺色、深色兩套）。
   - 街道底圖二：內政部國土測繪中心 OpenData 版臺灣通用電子地圖（點陣圖磚）。
   - 任何一種底圖載入失敗或逾時，都會移除底圖、退回「空白背景＋行政區分色」，行政區分色在任何情況都能用。
   - 地圖只呈現行政區的已收錄紀錄數，不標示事故的精確位置；不用行政區中心點或隨機偏移冒充事件位置。 */
(function () {
  const G = window.RMGIS = {};
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  G.css = css;
  G.FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
  G.OFM_STYLE = 'https://tiles.openfreemap.org/styles/positron';
  G.OFM_SOURCE = { type: 'vector', url: 'https://tiles.openfreemap.org/planet' };
  G.OFM_GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
  G.OFM_ATTR = '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  G.NLSC_TILES = 'https://wmts.nlsc.gov.tw/wmts/EMAP5_OPENDATA/default/GoogleMapsCompatible/{z}/{y}/{x}';
  G.NLSC_ATTR = '© <a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>（OpenData 版臺灣通用電子地圖）';
  G.ADMIN_ATTR = '行政區界 © <a href="https://www.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>';
  G.ZH = ['coalesce', ['get', 'name:zh-Hant'], ['get', 'name:zh'], ['get', 'name']];
  G.KIND_L = { ofm: 'OpenFreeMap 向量圖磚', nlsc: '國土測繪中心通用電子地圖' };
  G.isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
  // 行政區分色：單一色相、淺到深（與 app.css 的 --c0…--c5 相同數值；淺色與深色各一組，不隨頁面主題變動，供「淺色街道」「深色研究」固定使用）
  G.ramp = dark => [0, 1, 2, 3, 4, 5].map(i => css((dark ? '--ramp-d' : '--ramp-l') + i) || (dark ? ['#1A2638', '#163E3D', '#1C5D58', '#21817A', '#2BA79C', '#5ED4C6'] : ['#EEF2F6', '#CCE7E3', '#8FCBC2', '#3FA597', '#0F766E', '#0A4F4A'])[i]);
  G.fillExpr = p => ['match', ['coalesce', ['feature-state', 'c'], 0], 0, p[0], 1, p[1], 2, p[2], 3, p[3], 4, p[4], p[5]];
  // 分位數分級（與 build_site.breaks、統計中心相同：只用大於 0 的值，取 20／40／60／80 百分位）
  G.breaks = vals => { const a = vals.filter(x => x > 0).sort((x, y) => x - y); if (!a.length) return []; return [...new Set([1, 2, 3, 4].map(i => a[Math.min(a.length - 1, Math.floor(a.length * i / 5))]))]; };
  G.cls = (n, br) => n ? 1 + br.filter(b => n >= b).length : 0;
  G.legendItems = (br, p, unit = '筆') => {
    let lo = 1; const items = [[p[0], `0 ${unit}（已涵蓋，無符合紀錄）`]];
    [...br, null].forEach((b, i) => { const hi = b ? b - 1 : null; if (hi !== null && hi < lo) return; items.push([p[i + 1], `${lo}${hi === null ? ` ${unit}以上` : hi === lo ? ` ${unit}` : '–' + hi + ` ${unit}`}`]); lo = b || lo; });
    return items;
  };
  // 品牌化底圖配色（淺色：留白、低彩度；深色：海軍藍研究底色）
  const PAL = {
    light: { land: '#F1F4F7', water: '#D2E1EA', waterLine: '#B7CDDA', park: '#E1ECE4', wood: '#E3EBE1', residential: '#EBEEF2', building: '#E2E6EB', buildingLine: '#D3D9E0',
      minor: '#FFFFFF', major: '#FFFFFF', majorCase: '#CCD5DF', motorway: '#F6EFE3', motorwayCase: '#D9CCB6', rail: '#C3CCD6',
      label: '#2F3D4E', labelMinor: '#566578', halo: 'rgba(255,255,255,.92)', waterLabel: '#557488' },
    dark: { land: '#0F1B2B', water: '#09131F', waterLine: '#10213A', park: '#10231F', wood: '#11221F', residential: '#132134', building: '#172739', buildingLine: '#1E3047',
      minor: '#1D2E44', major: '#26384F', majorCase: '#0F1B2B', motorway: '#31496A', motorwayCase: '#0F1B2B', rail: '#2A3B52',
      label: '#D3DEEA', labelMinor: '#9DADC0', halo: 'rgba(11,21,36,.92)', waterLabel: '#7390AB' }
  };
  G.land = dark => PAL[dark ? 'dark' : 'light'].land;
  const W = (a, b, c, d) => ['interpolate', ['exponential', 1.5], ['zoom'], ...a.flatMap((z, i) => [z, [b, c, d][i] ?? d])];
  const cls = list => ['match', ['get', 'class'], list, true, false];
  function ofmLayers(src, dark) {
    const P = PAL[dark ? 'dark' : 'light'], F = ['Noto Sans Regular'], FB = ['Noto Sans Bold'];
    const L = (id, type, layer, o) => Object.assign({ id: 'bm-' + id, type, source: src, 'source-layer': layer }, o);
    const base = [
      L('wood', 'fill', 'landcover', { filter: cls(['wood', 'forest', 'grass', 'wetland']), paint: { 'fill-color': P.wood, 'fill-opacity': 0.7 } }),
      L('park', 'fill', 'park', { paint: { 'fill-color': P.park, 'fill-opacity': 0.75 } }),
      L('residential', 'fill', 'landuse', { minzoom: 9, filter: cls(['residential', 'suburb', 'quarter', 'neighbourhood']), paint: { 'fill-color': P.residential, 'fill-opacity': 0.8 } }),
      L('water', 'fill', 'water', { paint: { 'fill-color': P.water } }),
      L('waterway', 'line', 'waterway', { minzoom: 8, filter: cls(['river', 'canal']), paint: { 'line-color': P.waterLine, 'line-width': W([8, 12, 16], 0.5, 1.2, 3) } }),
      L('building', 'fill', 'building', { minzoom: 14, paint: { 'fill-color': P.building, 'fill-outline-color': P.buildingLine } }),
      L('road-minor', 'line', 'transportation', { minzoom: 12, filter: cls(['minor', 'service']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.minor, 'line-width': W([12, 14, 18], 0.6, 2.2, 10) } }),
      L('rail', 'line', 'transportation', { minzoom: 11, filter: cls(['rail', 'transit']), paint: { 'line-color': P.rail, 'line-width': W([11, 16], 0.6, 1.6), 'line-dasharray': [3, 2] } }),
      L('road-major-case', 'line', 'transportation', { minzoom: 9, filter: cls(['trunk', 'primary', 'secondary', 'tertiary']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.majorCase, 'line-width': W([9, 12, 18], 0.8, 3.2, 20) } }),
      L('road-major', 'line', 'transportation', { minzoom: 8, filter: cls(['trunk', 'primary', 'secondary', 'tertiary']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.major, 'line-width': W([8, 12, 18], 0.5, 2.2, 17) } }),
      L('motorway-case', 'line', 'transportation', { minzoom: 7, filter: cls(['motorway']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.motorwayCase, 'line-width': W([7, 12, 18], 1, 4, 22) } }),
      L('motorway', 'line', 'transportation', { minzoom: 6, filter: cls(['motorway']), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.motorway, 'line-width': W([6, 12, 18], 0.6, 2.8, 18) } })
    ];
    const halo = { 'text-halo-color': P.halo, 'text-halo-width': 1.4, 'text-halo-blur': 0.3 };
    const labels = [
      L('water-name', 'symbol', 'water_name', { minzoom: 9, layout: { 'text-field': G.ZH, 'text-font': F, 'text-size': 12, 'text-max-width': 8 }, paint: Object.assign({ 'text-color': P.waterLabel }, halo) }),
      L('road-name', 'symbol', 'transportation_name', { minzoom: 13, layout: { 'text-field': G.ZH, 'text-font': F, 'symbol-placement': 'line', 'text-size': ['interpolate', ['linear'], ['zoom'], 13, 11, 17, 14], 'text-rotation-alignment': 'map' }, paint: Object.assign({ 'text-color': P.labelMinor }, halo) }),
      L('place-minor', 'symbol', 'place', { minzoom: 11, filter: cls(['village', 'hamlet', 'suburb', 'quarter', 'neighbourhood']), layout: { 'text-field': G.ZH, 'text-font': F, 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 16, 14], 'text-max-width': 7 }, paint: Object.assign({ 'text-color': P.labelMinor }, halo) }),
      L('place-town', 'symbol', 'place', { minzoom: 8, filter: cls(['town']), layout: { 'text-field': G.ZH, 'text-font': F, 'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11.5, 14, 16], 'text-max-width': 7 }, paint: Object.assign({ 'text-color': P.label }, halo) }),
      L('place-city', 'symbol', 'place', { minzoom: 5, filter: cls(['city']), layout: { 'text-field': G.ZH, 'text-font': FB, 'text-size': ['interpolate', ['linear'], ['zoom'], 5, 12, 12, 18], 'text-max-width': 7 }, paint: Object.assign({ 'text-color': P.label }, halo) })
    ];
    return { base, labels };
  }
  G.detach = (map, h) => {
    if (!h) return;
    h.dead = true; clearTimeout(h.timer); if (h.ctl) try { h.ctl.abort(); } catch (e) { }
    if (h.onErr) map.off('error', h.onErr); if (h.onData) map.off('sourcedata', h.onData);
    h.ids.forEach(id => { try { map.getLayer(id) && map.removeLayer(id); } catch (e) { } });
    h.srcs.forEach(id => { try { map.getSource(id) && map.removeSource(id); } catch (e) { } });
    h.ids = []; h.srcs = [];
  };
  // 加上底圖。opt: { kind: 'ofm'|'nlsc', dark, before（底圖放在這個圖層下方）, onLoad(), onFail(原因), timeout }
  G.attach = (map, opt) => {
    const h = { kind: opt.kind, dark: !!opt.dark, ids: [], srcs: [], ok: false, dead: false };
    const fail = why => { if (h.dead) return; G.detach(map, h); opt.onFail && opt.onFail(why); };
    const okTile = () => { if (h.ok || h.dead) return; h.ok = true; clearTimeout(h.timer); opt.onLoad && opt.onLoad(); };
    let errs = 0;
    h.onErr = e => { if (h.dead || !e || !h.srcs.includes(e.sourceId)) return; errs++; if (!e.tile || (!h.ok && errs >= 3)) fail('error'); };
    h.onData = e => { if (!h.dead && e && h.srcs.includes(e.sourceId) && e.dataType === 'source' && e.tile) okTile(); };
    map.on('error', h.onErr); map.on('sourcedata', h.onData);
    h.timer = setTimeout(() => { if (!h.ok) fail('timeout'); }, opt.timeout || 9000);
    const before = map.getLayer(opt.before) ? opt.before : undefined;
    const add = (L, b) => { try { map.addLayer(L, b); h.ids.push(L.id); } catch (e) { console.warn('basemap layer', L.id, e && e.message); } };
    if (opt.kind === 'nlsc') {
      map.addSource('bm-nlsc', { type: 'raster', tiles: [G.NLSC_TILES], tileSize: 256, maxzoom: 16, attribution: G.NLSC_ATTR }); h.srcs.push('bm-nlsc');
      add({ id: 'bm-nlsc', type: 'raster', source: 'bm-nlsc', paint: h.dark ? { 'raster-brightness-max': 0.42, 'raster-saturation': -0.55, 'raster-contrast': 0.08 } : { 'raster-saturation': -0.25, 'raster-opacity': 0.95 } }, before);
      return h;
    }
    h.ctl = new AbortController(); const to = setTimeout(() => h.ctl.abort(), 7000);
    fetch(G.OFM_STYLE, { signal: h.ctl.signal, mode: 'cors' }).then(r => { if (!r.ok) throw new Error('style ' + r.status); return r.json(); }).then(st => {
      clearTimeout(to); if (h.dead) return;
      const ent = Object.entries(st.sources || {}).find(([, s]) => s.type === 'vector');
      const src = Object.assign({}, ent ? ent[1] : G.OFM_SOURCE, { attribution: G.OFM_ATTR });
      if (st.glyphs && st.glyphs !== G.OFM_GLYPHS && map.setGlyphs) try { map.setGlyphs(st.glyphs); } catch (e) { }
      map.addSource('bm-ofm', src); h.srcs.push('bm-ofm');
      const { base, labels } = ofmLayers('bm-ofm', h.dark);
      base.forEach(L => add(L, before)); labels.forEach(L => add(L, opt.labelsBefore && map.getLayer(opt.labelsBefore) ? opt.labelsBefore : undefined));
    }).catch(e => { clearTimeout(to); fail('style'); });
    return h;
  };
  // 地圖提示框（可放 HTML；內容一律由呼叫端跳脫）
  G.tip = host => {
    const el = document.createElement('div'); el.className = 'gtip'; el.setAttribute('role', 'tooltip'); el.hidden = true; host.appendChild(el);
    return {
      show(html, x, y) { el.innerHTML = html; el.hidden = false; const r = host.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight; let L = x - r.left + 14, T = y - r.top + 14; if (L + w > r.width - 8) L = x - r.left - w - 14; if (T + hh > r.height - 8) T = y - r.top - hh - 14; el.style.left = Math.max(8, L) + 'px'; el.style.top = Math.max(8, T) + 'px'; },
      hide() { el.hidden = true; }
    };
  };
  G.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
})();
