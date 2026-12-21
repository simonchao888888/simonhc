/* 全台互動地圖 V6（MapLibre GL JS）
   五種模式：①行政區分色（預設，縣市 22／鄉鎮市區 368，依真實件數）②淺色街道 ③深色研究 ④年份時間軸 ⑤2.5D 立體行政區（高度＝已收錄紀錄數）。
   地圖只呈現行政區的已收錄紀錄數，不標示事故精確位置；不用行政區中心點或隨機偏移冒充事件位置。司法裁判不計入地圖件數。
   街道底圖（OpenFreeMap／國土測繪中心）載入失敗或逾時，自動退回「空白背景＋行政區分色」並顯示一行說明；查詢功能不受影響。 */
(function () {
  const RM = window.RM, F = RM.F, G = window.RMGIS, LIB = document.currentScript && document.currentScript.dataset.lib;
  const BOUNDS = { tw: [[119.25, 21.8], [122.1, 25.4]], ph: [[119.3, 23.15], [119.75, 23.8]], km: [[118.13, 24.36], [118.52, 24.56]], lj: [[119.88, 25.92], [120.52, 26.42]] };
  const MODES = ['choropleth', 'street', 'dark', 'timeline', 'extrude'];
  const MODE_L = { choropleth: '行政區分色', street: '淺色街道', dark: '深色研究', timeline: '年份時間軸', extrude: '2.5D 立體行政區' };
  const MODE_D = { choropleth: '預設・縣市 22／鄉鎮市區 368，依真實件數分色', street: '品牌化淺色街道底圖＋半透明分色，可看到路名與地名', dark: '深色底圖與深色分色，適合研究與簡報', timeline: '依事故發生年份逐年更新；可拖曳或播放', extrude: '高度＝已收錄紀錄數（線性），不代表危險程度；可按住右鍵旋轉' };
  const $ = id => document.getElementById(id);
  const stat = $('mstat'), list = $('mlist'), det = $('mdetail'), panel = $('mpanel'), app = $('mapApp');
  const mobile = () => innerWidth <= 760;
  // 首屏先畫出靜態分色預覽圖（#mph），確定已顯示在畫面上（瀏覽器回報 LCP）才下載地圖元件與資料；最多等 3 秒，使用者一操作就開始載入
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
    if (!window.maplibregl || !G) throw new Error('maplibre');
    const s = F.read(), qp = new URLSearchParams(location.search);
    let saved = null; try { saved = localStorage.getItem('rm-mode'); } catch (e) { }
    let mode = MODES.includes(qp.get('mode')) ? qp.get('mode') : qp.get('t') ? 'timeline' : (MODES.includes(saved) ? saved : 'choropleth');   // 舊版分享連結只有 t＝年份時，視為時間軸模式
    let layer = qp.get('layer') === 'district' || s.district ? 'district' : 'county', tl = qp.get('t') ? +qp.get('t') : null, bboxOnly = false, limit = 80, selected = null;
    let bmKind = qp.get('bm') === 'nlsc' ? 'nlsc' : 'ofm', bm = null, bmState = 'off';
    if (mode === 'timeline' && !tl) tl = Math.min(2024, D.maxY);
    if (mode !== 'timeline') tl = null;
    const cByName = {}, cBySlug = {}, cByCode = {}; D.areas.counties.forEach(c => { cByName[c.name] = c; cBySlug[c.slug] = c; cByCode[c.code] = c; });
    const bbox = {}; const addB = (code, g) => { let b = bbox[code] || [180, 90, -180, -90]; const walk = a => typeof a[0] === 'number' ? (b = [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[0]), Math.max(b[3], a[1])]) : a.forEach(walk); walk(g.coordinates); bbox[code] = b; };
    GC.features.forEach(f => addB(f.properties.code, f.geometry)); GT.features.forEach(f => addB(f.properties.code, f.geometry));
    const tName = {}; GT.features.forEach(f => tName[f.properties.code] = f.properties.city + f.properties.name);
    let view = null; const v = (qp.get('v') || '').split(',').map(Number); if (v.length === 3 && v.every(isFinite)) view = { center: [v[0], v[1]], zoom: v[2] };
    const isDarkMap = () => mode === 'dark' || (mode !== 'street' && G.isDark());
    const ocean = () => mode === 'dark' ? '#0A1220' : mode === 'street' ? (G.css('--ocean-l') || '#E7EEF3') : (G.css('--ocean') || '#E7EEF3');
    const map = new maplibregl.Map({ container: 'map', style: { version: 8, glyphs: G.OFM_GLYPHS, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': ocean() } }] },
      bounds: view ? undefined : BOUNDS.tw, center: view?.center, zoom: view?.zoom, fitBoundsOptions: { padding: 20 }, attributionControl: false, dragRotate: false, pitchWithRotate: false, maxPitch: 60,
      maxBounds: [[115, 19], [126, 28]], localIdeographFontFamily: G.FONT });
    map.touchZoomRotate.disableRotation();
    // 出處（AttributionControl）先加入：桌面版排在右下角最底部；手機版放右上角（搜尋列與模式列下方），不和圖例、列表重疊
    map.addControl(new maplibregl.AttributionControl({ compact: mobile(), customAttribution: '紀錄：消防署、實價登錄、新聞查證（凶宅研究所整理）' }), mobile() ? 'top-right' : 'bottom-right');
    const corner = mobile() ? 'top-right' : 'bottom-right';
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), corner);
    map.addControl(new maplibregl.FullscreenControl({ container: app }), corner);
    const tip = G.tip(document.querySelector('.mapwrap'));
    const pal = () => G.ramp(isDarkMap());
    const fillOpacity = () => bmState === 'on' ? ['interpolate', ['linear'], ['zoom'], 6, 0.62, 9, 0.44, 12, 0.28, 15, 0.18] : 0.95;
    let counts = { c: {}, t: {} }, regs = { c: {}, t: {} }, brk = [], maxN = 1;
    const attr = $('m-attr');
    const setNote = (t, warn) => { if (attr) { attr.textContent = t; attr.classList.toggle('warn', !!warn); } };
    map.on('load', () => {
      map.addSource('counties', { type: 'geojson', data: GC, promoteId: 'code', attribution: G.ADMIN_ATTR });
      map.addSource('towns', { type: 'geojson', data: GT, promoteId: 'code' });
      const p = pal();
      map.addLayer({ id: 'town-fill', type: 'fill', source: 'towns', paint: { 'fill-color': G.fillExpr(p), 'fill-opacity': 0.95 } });
      map.addLayer({ id: 'town-line', type: 'line', source: 'towns', paint: { 'line-color': '#FFFFFF', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.3, 11, 1.2] } });
      map.addLayer({ id: 'county-fill', type: 'fill', source: 'counties', paint: { 'fill-color': G.fillExpr(p), 'fill-opacity': 0.95 } });
      map.addLayer({ id: 'county-line', type: 'line', source: 'counties', paint: { 'line-color': '#172033', 'line-opacity': 0.35, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 11, 2] } });
      map.addLayer({ id: 'town-ext', type: 'fill-extrusion', source: 'towns', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': G.fillExpr(p), 'fill-extrusion-height': 0, 'fill-extrusion-opacity': 0.94 } });
      map.addLayer({ id: 'county-ext', type: 'fill-extrusion', source: 'counties', layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': G.fillExpr(p), 'fill-extrusion-height': 0, 'fill-extrusion-opacity': 0.94 } });
      map.addLayer({ id: 'hl-county', type: 'line', source: 'counties', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#0F766E', 'line-width': 3 } });
      map.addLayer({ id: 'hl-town', type: 'line', source: 'towns', filter: ['==', ['get', 'code'], ''], paint: { 'line-color': '#0F766E', 'line-width': 3 } });
      if (mobile()) { $('mlayers').open = false; if (mode !== 'timeline' && mode !== 'extrude') $('mlegendBox').open = false; }
      applyMode(true); update(true); map.resize(); if (!view && !s.district && !s.city) map.fitBounds(BOUNDS.tw, { padding: pad(20), duration: 0 });
      if (ph) map.once('idle', () => { ph.classList.add('gone'); setTimeout(() => ph.remove(), 450); });
      if (!view && (s.district || s.city)) fit(s.district || cBySlug[s.city]?.code);
    });
    // ---- 模式與底圖 ----
    function paintAll() {
      if (!map.getLayer('county-fill')) return;
      const p = pal(), dk = isDarkMap();
      ['town-fill', 'county-fill'].forEach(l => { map.setPaintProperty(l, 'fill-color', G.fillExpr(p)); map.setPaintProperty(l, 'fill-opacity', fillOpacity()); });
      ['town-ext', 'county-ext'].forEach(l => map.setPaintProperty(l, 'fill-extrusion-color', G.fillExpr(p)));
      map.setPaintProperty('bg', 'background-color', bmState === 'on' ? G.land(bm.dark) : ocean());
      map.setPaintProperty('town-line', 'line-color', dk ? '#0B1524' : '#FFFFFF');
      map.setPaintProperty('county-line', 'line-color', dk ? '#9FB0C3' : '#172033');
      map.setPaintProperty('county-line', 'line-opacity', dk ? 0.45 : 0.35);
      const hl = dk ? '#2DD4BF' : '#0F766E'; map.setPaintProperty('hl-county', 'line-color', hl); map.setPaintProperty('hl-town', 'line-color', hl);
      app.classList.toggle('mdark', dk);
      legend();
    }
    function basemap() {
      G.detach(map, bm); bm = null; bmState = 'off';
      const want = mode === 'street' || mode === 'dark';
      if (!want) { setNote(''); paintAll(); return; }
      bmState = 'loading'; setNote(`街道底圖載入中（${G.KIND_L[bmKind]}）…`); paintAll();
      bm = G.attach(map, { kind: bmKind, dark: mode === 'dark', before: 'town-fill', labelsBefore: 'hl-county', timeout: 9000,
        onLoad: () => { bmState = 'on'; setNote(`底圖：${G.KIND_L[bmKind]}（出處見右下角）`); paintAll(); },
        onFail: () => { bm = null; bmState = 'fail'; setNote('街道底圖暫時無法載入，已改用行政區分色（不影響查詢）。', true); paintAll(); } });
    }
    function applyMode(first) {
      document.querySelectorAll('input[name=mode]').forEach(x => x.checked = x.value === mode);
      app.dataset.mode = mode;
      const ext = mode === 'extrude';
      $('mtime').hidden = mode !== 'timeline'; if (mode === 'timeline' || ext) $('mlegendBox').open = true;   // 時間軸與 2.5D 的說明在圖例裡，切換時一定展開
      $('m-modedesc').textContent = `${MODE_L[mode]}：${MODE_D[mode]}`;
      const chip = document.querySelector('.mchip input:checked')?.parentElement, bar = chip && chip.parentElement;
      if (bar && (chip.offsetLeft < bar.scrollLeft || chip.offsetLeft + chip.offsetWidth > bar.scrollLeft + bar.clientWidth)) bar.scrollLeft = chip.offsetLeft - 8;   // 目前模式捲到看得見的位置（不捲動整頁）
      $('m-bmrow').hidden = !(mode === 'street' || mode === 'dark');
      if (mode === 'timeline') { if (!tl) tl = Math.min(2024, D.maxY); setYearLabel(); } else { tl = null; stopPlay(); }
      if (ext) { map.dragRotate.enable(); map.touchZoomRotate.enableRotation(); map.easeTo({ pitch: 52, duration: first || G.reduced() ? 0 : 900 }); }
      else { map.dragRotate.disable(); map.touchZoomRotate.disableRotation(); if (map.getPitch() || map.getBearing()) map.easeTo({ pitch: 0, bearing: 0, duration: first || G.reduced() ? 0 : 600 }); }
      setLayer(layer); basemap();
      if (!first) update();
    }
    function setMode(m) { if (!MODES.includes(m) || m === mode) return; mode = m; try { localStorage.setItem('rm-mode', m); } catch (e) { } applyMode(false); }
    document.querySelectorAll('input[name=mode]').forEach(x => x.addEventListener('change', () => x.checked && setMode(x.value)));
    const bmSel = $('m-bm'); if (bmSel) { bmSel.value = bmKind; bmSel.addEventListener('change', () => { bmKind = bmSel.value === 'nlsc' ? 'nlsc' : 'ofm'; basemap(); writeURL(); }); }
    document.addEventListener('rm-theme', () => { if (!map.isStyleLoaded()) return; paintAll(); });
    // ---- 縮放 ----
    // 縮放時預留浮動面板的位置：桌面版上方是模式列、右側是圖層面板；手機版上方是搜尋列與模式列、下方是列表
    const pad = base => {
      if (!mobile()) { const w = $('map').clientWidth; return { top: base + 52, bottom: base, left: base + ($('mlegendBox').open && w > 900 ? 252 : 0), right: base + ($('mlayers').open && w > 720 ? 290 : 0) }; }
      const mp = $('map'), top = panel.getBoundingClientRect().top - mp.getBoundingClientRect().top, mh = mp.clientHeight || innerHeight; return { top: 124, left: base, right: base, bottom: Math.max(base, Math.min(mh * 0.6, mh - top) + 12) };
    };
    const fit = code => { const b = bbox[code]; if (b) map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: pad(40), maxZoom: 12, duration: G.reduced() ? 0 : 800 }); };
    const cls = n => G.cls(n, brk);
    function legend() {
      const p = pal(), items = G.legendItems(brk, p);
      const yr = tl ? `（${tl} 年${tl >= 2025 ? '，不完整年度' : tl < 2013 ? '，僅新聞' : ''}）` : '';
      let extra = '';
      if (mode === 'extrude') extra = `<p class="lg-x"><b>高度代表已收錄紀錄數，不代表危險程度。</b>線性比例，最高的${layer === 'county' ? '縣市' : '鄉鎮市區'}為 ${RM.fmt(maxN)} 筆。</p>`;
      if (mode === 'timeline') extra = '<p class="lg-x">依事故發生年份；實價登錄揭露只有交易日期，不列入時間軸。2013–2024 為消防署完整年度，其餘年份不完整。</p>';
      $('mlegend').innerHTML = `<b class="lg-t">${layer === 'county' ? '各縣市' : '各鄉鎮市區'}已收錄紀錄${yr}</b><div class="legend lg-i">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>${extra}<p class="lg-n">分級依目前篩選結果的分位數計算；件數多半反映人口與建物密度。${layer === 'district' ? 'C 級與只到縣市的紀錄不計入鄉鎮市區。' : ''}地圖只呈現行政區統計，不標示事故位置。</p>`;
    }
    function rowsNow() { return D.rows.filter(r => F.match(r, s, { year: tl })); }
    function update(first) {
      const L = rowsNow(); counts = { c: {}, t: {} }; regs = { c: {}, t: {} };
      L.forEach(r => { const cc = cByName[r.city]?.code, rg = r.src === 'registry' ? 1 : 0; counts.c[cc] = (counts.c[cc] || 0) + 1; regs.c[cc] = (regs.c[cc] || 0) + rg; if (r.district) { counts.t[r.district] = (counts.t[r.district] || 0) + 1; regs.t[r.district] = (regs.t[r.district] || 0) + rg; } });
      const src = layer === 'county' ? 'counties' : 'towns', feats = layer === 'county' ? GC.features : GT.features, cnt = layer === 'county' ? counts.c : counts.t;
      brk = G.breaks(feats.map(f => cnt[f.properties.code] || 0)); maxN = Math.max(1, ...feats.map(f => cnt[f.properties.code] || 0));
      if (map.getSource(src)) feats.forEach(f => map.setFeatureState({ source: src, id: f.properties.code }, { c: cls(cnt[f.properties.code] || 0), n: cnt[f.properties.code] || 0 }));
      if (map.getLayer('county-ext')) { const H = layer === 'county' ? 60000 : 30000; map.setPaintProperty(layer === 'county' ? 'county-ext' : 'town-ext', 'fill-extrusion-height', ['*', ['coalesce', ['feature-state', 'n'], 0], H / maxN]); }
      legend(); renderList(L); writeURL();
      map.getLayer('hl-county') && map.setFilter('hl-county', ['==', ['get', 'code'], s.city ? cBySlug[s.city]?.code || '' : '']);
      map.getLayer('hl-town') && map.setFilter('hl-town', ['==', ['get', 'code'], s.district || selected || '']);
      const fc = ['city', 'district', 'type', 'y0', 'y1', 'src', 'lvl', 'rel', 'view'].filter(k => s[k]).length; $('m-fcount').textContent = fc ? ` ${fc}` : '';
    }
    function inView(r) { const b = map.getBounds(); const box = bbox[r.district || cByName[r.city]?.code]; if (!box) return false; return !(box[2] < b.getWest() || box[0] > b.getEast() || box[3] < b.getSouth() || box[1] > b.getNorth()); }
    function renderList(L) {
      const LL = bboxOnly ? L.filter(inView) : L;
      stat.innerHTML = `<b class="num">${RM.fmt(LL.length)}</b> 筆${bboxOnly ? '（目前畫面內）' : ''}${tl ? `・${tl} 年` : ''}${s.city ? '・' + RM.esc(cBySlug[s.city]?.name || '') : ''}${s.district ? RM.esc(tName[s.district]?.replace(cBySlug[s.city]?.name || '', '') || '') : ''} <a href="${RM.link('events/', new URLSearchParams(Object.entries(s).filter(([k, v]) => v && k !== 'page')).toString())}">在事件資料庫開啟</a>`;
      const lv = app.classList.contains('listv'); $('m-listtoggle').innerHTML = `<svg class="ic sm" aria-hidden="true"><use href="#i-${lv ? 'map' : 'list'}"/></svg><span>${lv ? '地圖' : '列表 ' + RM.fmt(LL.length)}</span>`;
      if (!LL.length) { list.innerHTML = '<div class="empty" style="font-size:14px">目前資料庫尚未收錄符合條件的紀錄，不代表該區域從未發生事故。</div>'; return; }
      list.innerHTML = LL.slice(0, limit).map(r => `<button class="mitem" type="button" data-id="${RM.esc(r.id)}"><small><span class="badge lv${r.level}">${r.level}</span> ${RM.TYPE[r.type]}・${RM.esc(r.date || '日期不明')}</small><b>${RM.esc(r.label)}</b><small>${RM.REL[r.rel]}${r.src === 'registry' ? '・實價登錄揭露' : ''}</small></button>`).join('')
        + (LL.length > limit ? `<button class="btn sm" type="button" id="m-more">顯示更多（還有 ${LL.length - limit} 筆）</button>` : '');
    }
    list.addEventListener('click', e => {
      if (e.target.id === 'm-more') { limit += 120; update(); return; }
      const b = e.target.closest('.mitem'); if (!b) return;
      const r = D.rows.find(x => x.id === b.dataset.id); list.querySelectorAll('.mitem').forEach(x => x.classList.toggle('on', x === b));
      selected = r.district; if (r.district && layer !== 'district') { setLayer('district'); update(); } else update();
      if (mobile()) setSheet('');
      fit(r.district || cByName[r.city]?.code); showEvent(r);
    });
    const closeBtn = '<button class="btn sm dclose" type="button" id="dclose" aria-label="關閉詳情">✕</button>';
    function showEvent(r) {
      det.hidden = false;
      det.innerHTML = `<div class="dh"><span class="badge lv${r.level}">${RM.LV[r.level]}</span>${closeBtn}</div>
<h2>${RM.esc(r.label)}</h2><p class="dm">${RM.TYPE[r.type]}・${RM.esc(r.date || '日期不明')}・${RM.REL[r.rel]}</p><p>${RM.esc(r.summary)}</p>
${r.caveat ? `<p class="cav">${RM.esc(r.caveat)}</p>` : ''}
<p class="dn">${r.lprec === 'city' ? '只能定位到縣市。' : r.lprec === 'district' ? '只能定位到鄉鎮市區。' : '地圖只標示行政區範圍，不代表事件的精確位置。'}</p>
<a class="btn sm pri" href="${RM.link('event/' + encodeURIComponent(r.id) + '/')}">證據卡與來源（${r.nsrc}）</a>`;
      $('dclose').onclick = () => { det.hidden = true; selected = null; update(); };
    }
    function areaStats(code, isCounty) {
      const rows = rowsNow().filter(r => isCounty ? cByName[r.city]?.code === code : r.district === code);
      const lv = { A: 0, B: 0, C: 0 }; let reg = 0; rows.forEach(r => { lv[r.level]++; if (r.src === 'registry') reg++; });
      return { n: rows.length, reg, inc: rows.length - reg, lv };
    }
    function showArea(code, isCounty) {
      const c = isCounty ? cByCode[code] : null, name = isCounty ? c.name : tName[code], a = areaStats(code, isCounty);
      det.hidden = false;
      det.innerHTML = `<div class="dh"><b>${RM.esc(name)}</b>${closeBtn}</div>
<p class="dbig"><b class="num">${RM.fmt(a.n)}</b> 筆已收錄紀錄${tl ? `（${tl} 年）` : ''}</p><p class="dm">事故紀錄 ${RM.fmt(a.inc)}・交易揭露 ${RM.fmt(a.reg)}｜A ${a.lv.A}・B ${a.lv.B}・C ${a.lv.C}</p>
<div class="dact"><a class="btn sm pri" href="${RM.link('events/', isCounty ? 'city=' + c.slug : 'district=' + code)}">查看紀錄</a>${isCounty ? `<a class="btn sm" href="${RM.link('city/' + c.slug + '/')}">縣市頁</a>` : ''}</div>
<p class="dn">${isCounty ? 'C 級與只到縣市的紀錄也計入縣市。' : 'C 級與只到縣市的紀錄不計入鄉鎮市區。'}件數多半反映人口與建物密度，不代表該區比較危險。</p>`;
      $('dclose').onclick = () => { det.hidden = true; };
    }
    // 滑鼠移入：實際收錄數與資料限制
    const hover = (e, isCounty) => {
      const f = e.features && e.features[0]; if (!f) return; const code = f.properties.code;
      const n = (isCounty ? counts.c : counts.t)[code] || 0, rg = (isCounty ? regs.c : regs.t)[code] || 0;
      const nm = isCounty ? f.properties.name : f.properties.city + f.properties.name;
      tip.show(`<b>${RM.esc(nm)}</b><span class="n"><em class="num">${RM.fmt(n)}</em> 筆已收錄紀錄${tl ? `（${tl} 年）` : ''}</span><span>事故紀錄 ${RM.fmt(n - rg)}・交易揭露 ${RM.fmt(rg)}</span><small>${isCounty ? '含只能定位到縣市的紀錄' : 'C 級與只到縣市的紀錄不計入'}；件數多半反映人口與建物密度，不代表危險程度</small>`, e.originalEvent.clientX, e.originalEvent.clientY);
      map.getCanvas().style.cursor = 'pointer';
    };
    const fillOf = c => mode === 'extrude' ? (c ? 'county-ext' : 'town-ext') : (c ? 'county-fill' : 'town-fill');
    ['county-fill', 'county-ext'].forEach(l => map.on('mousemove', l, e => layer === 'county' && l === fillOf(true) && hover(e, true)));
    ['town-fill', 'town-ext'].forEach(l => map.on('mousemove', l, e => layer === 'district' && l === fillOf(false) && hover(e, false)));
    ['county-fill', 'town-fill', 'county-ext', 'town-ext'].forEach(l => map.on('mouseleave', l, () => { tip.hide(); map.getCanvas().style.cursor = ''; }));
    const clickCounty = e => { if (layer !== 'county') return; const code = e.features[0].properties.code; const c = cByCode[code]; s.city = c.slug; s.district = ''; B.sync(); setLayer('district'); update(); fit(code); showArea(code, true); };
    const clickTown = e => { if (layer !== 'district') return; const code = e.features[0].properties.code; const c = D.areas.counties.find(x => x.towns.includes(code)); s.city = c.slug; s.district = code; selected = null; B.sync(); update(); showArea(code, false); };
    map.on('click', 'county-fill', e => mode !== 'extrude' && clickCounty(e)); map.on('click', 'county-ext', e => mode === 'extrude' && clickCounty(e));
    map.on('click', 'town-fill', e => mode !== 'extrude' && clickTown(e)); map.on('click', 'town-ext', e => mode === 'extrude' && clickTown(e));
    map.on('moveend', () => { if (bboxOnly) renderList(rowsNow()); writeURL(); });
    function setLayer(l) {
      layer = l; document.querySelectorAll('input[name=layer]').forEach(x => x.checked = x.value === l);
      if (!map.getLayer('county-fill')) return;
      const ext = mode === 'extrude', vis = (id, on) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      vis('county-fill', l === 'county' && !ext); vis('town-fill', l === 'district' && !ext); vis('town-line', l === 'district' && !ext);
      vis('county-ext', l === 'county' && ext); vis('town-ext', l === 'district' && ext); vis('county-line', !ext || l === 'district');
    }
    document.querySelectorAll('input[name=layer]').forEach(x => x.addEventListener('change', () => { setLayer(x.value); update(); }));
    let tmw;
    function writeURL() {
      clearTimeout(tmw); tmw = setTimeout(() => {
        const p = new URLSearchParams(); Object.entries(s).forEach(([k, v]) => { if (v && k !== 'page') p.set(k, v); });
        if (layer !== 'county') p.set('layer', layer); if (mode !== 'choropleth') p.set('mode', mode); if (tl) p.set('t', tl); if (bmKind !== 'ofm' && (mode === 'street' || mode === 'dark')) p.set('bm', bmKind);
        if (map.loaded()) { const c = map.getCenter(); p.set('v', [c.lng.toFixed(4), c.lat.toFixed(4), map.getZoom().toFixed(2)].join(',')); }
        history.replaceState(null, '', location.pathname + '?' + p);
      }, 250);
    }
    // ---- 年份時間軸 ----
    const yr = $('m-year'), yl = $('m-yearlab'), playBtn = $('m-play'); yr.min = D.minY; yr.max = D.maxY;
    function setYearLabel() { yr.value = tl || D.maxY; yl.textContent = tl ? tl + ' 年' + (tl >= 2025 ? '（不完整年度）' : tl < 2013 ? '（僅新聞）' : '') : ''; }
    const setTL = y => { tl = y; setYearLabel(); update(); };
    yr.addEventListener('input', () => setTL(+yr.value));
    let play = null;
    function stopPlay() { if (play) { clearInterval(play); play = null; } playBtn.textContent = '▶'; playBtn.setAttribute('aria-label', '播放年度變化'); }
    playBtn.addEventListener('click', () => {
      if (play) return stopPlay();
      playBtn.textContent = '❚❚'; playBtn.setAttribute('aria-label', '暫停'); let y = +yr.value >= D.maxY ? D.minY : +yr.value;
      play = setInterval(() => { setTL(y); y++; if (y > D.maxY) stopPlay(); }, 900);
    });
    // ---- 其他控制 ----
    document.querySelectorAll('[data-jump]').forEach(b => b.addEventListener('click', () => { if (b.dataset.jump === 'tw') { s.city = ''; s.district = ''; selected = null; det.hidden = true; B.sync(); setLayer('county'); update(); } if (mobile()) $('mlayers').open = false; map.fitBounds(BOUNDS[b.dataset.jump], { padding: pad(20), duration: G.reduced() ? 0 : 800 }); }));
    document.querySelectorAll('[data-share]').forEach(b => b.addEventListener('click', () => { writeURL(); setTimeout(() => RM.copy(location.href, b), 300); }));
    $('m-bbox').addEventListener('change', e => { bboxOnly = e.target.checked; renderList(rowsNow()); });
    const fl = $('m-filters'), ft = $('m-ftoggle');
    const showFilters = on => { fl.hidden = !on; ft.setAttribute('aria-expanded', on); if (on && mobile()) setSheet('fullh'); };
    ft.addEventListener('click', () => showFilters(fl.hidden));
    $('m-fdone').addEventListener('click', () => { showFilters(false); if (mobile()) setSheet('half'); });
    $('m-reset').addEventListener('click', () => { Object.keys(s).forEach(k => delete s[k]); selected = null; det.hidden = true; B.sync(); $('m-q').value = ''; update(); });
    // 手機 Bottom Sheet：收合（只露出筆數）／一半／全螢幕列表；地圖與列表切換按鈕
    function setSheet(st) { panel.className = 'mpanel' + (st ? ' ' + st : ''); app.classList.toggle('listv', st === 'fullh'); renderList(rowsNow()); }
    const h = $('mhandle'), cycle = () => setSheet(panel.classList.contains('half') ? 'fullh' : panel.classList.contains('fullh') ? '' : 'half');
    h.addEventListener('click', cycle); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycle(); } });
    let y0; h.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
    h.addEventListener('touchend', e => { const dy = e.changedTouches[0].clientY - y0; if (Math.abs(dy) < 20) return; setSheet(dy < 0 ? (panel.classList.contains('half') ? 'fullh' : 'half') : (panel.classList.contains('fullh') ? 'half' : '')); });
    $('m-listtoggle').addEventListener('click', () => setSheet(app.classList.contains('listv') ? '' : 'fullh'));
    // 桌面：收合左側查詢面板，地圖放大
    const col = $('m-collapse');
    col.addEventListener('click', () => {
      const c = app.classList.toggle('collapsed'); col.setAttribute('aria-expanded', !c); col.setAttribute('aria-label', c ? '展開查詢面板' : '收合查詢面板');
      col.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${c ? 'panel-left-open' : 'panel-left-close'}"/></svg>`;
      setTimeout(() => map.resize(), 260);
    });
    const B = F.bind('m-', s, D, () => { limit = 80; selected = null; if (s.district) { setLayer('district'); fit(s.district); } else if (s.city) fit(cBySlug[s.city]?.code); update(); });
    if (!map.loaded()) { stat.textContent = '地圖載入中…'; }
    map.on('error', e => { if (e && e.sourceId && String(e.sourceId).startsWith('bm-')) return; console.warn(e && e.error); });
  }).catch(err => { stat.innerHTML = (window.maplibregl ? '資料載入失敗' : '地圖元件載入失敗（靜態分布圖仍可參考）') + '，請重新整理。也可以改用<a href="' + RM.link('city/') + '">縣市資料頁</a>。'; console.error(err); });
})();
