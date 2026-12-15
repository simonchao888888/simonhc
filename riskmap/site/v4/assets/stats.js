/* 統計數據中心（Apache ECharts；看到圖表時才繪製；縣市×資料視圖×事件類型交叉篩選） */
(function () {
  const RM = window.RM, LIB = document.currentScript && document.currentScript.dataset.lib;
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  // 先畫出文字內容（瀏覽器回報 LCP；不支援時等下一個畫面，最多 3 秒），再下載資料與圖表元件（ECharts 只在圖表接近畫面時載入）
  const painted = new Promise(res => {
    let done = false; const go = () => { if (!done) { done = true; setTimeout(res, 0); } };
    setTimeout(go, 3000);
    try { if ((PerformanceObserver.supportedEntryTypes || []).includes('largest-contentful-paint')) { const po = new PerformanceObserver(() => { po.disconnect(); go(); }); po.observe({ type: 'largest-contentful-paint', buffered: true }); return; } } catch (e) { }
    requestAnimationFrame(() => requestAnimationFrame(go));
  });
  let ech = null;
  const needE = () => ech || (ech = window.echarts ? Promise.resolve() : new Promise((ok, no) => { if (!LIB) return no(new Error('echarts src')); const sc = document.createElement('script'); sc.src = LIB; sc.onload = ok; sc.onerror = () => no(new Error('echarts')); document.head.appendChild(sc); }));
  painted.then(() => { const pre = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { pre.disconnect(); needE().catch(() => { }); } }, { rootMargin: '1200px 0px' }); document.querySelectorAll('.chart').forEach(el => pre.observe(el)); });
  const ORDER = ['台北市', '新北市', '桃園市', '台中市', '台南市', '高雄市', '基隆市', '新竹市', '新竹縣', '苗栗縣', '彰化縣', '南投縣', '雲林縣', '嘉義市', '嘉義縣', '屏東縣', '宜蘭縣', '花蓮縣', '台東縣', '澎湖縣', '金門縣', '連江縣'];
  const PREC = { address: '門牌或地號', road: '路段', landmark: '地標', district: '鄉鎮市區', city: '縣市' };
  const TYPE = { fire: '致死火災', co: '一氧化碳中毒', gas: '瓦斯氣爆', homicide: '刑事命案', suicide: '自殺相關', other: '其他非自然死亡', disclosed: '交易揭露的非自然死亡' };
  const VIEW = { residential: '已確認住宅相關', unknown_use: '建物用途不明', non_residential: '非住宅／公共空間／戶外' };
  const DIMS = [['fact', '事件事實'], ['independence', '來源獨立性'], ['date', '日期精度'], ['location', '地理定位'], ['residential', '住宅關聯性'], ['cause', '原因調查'], ['judicial', '司法認定']];
  const VALS = [['c', 'confirmed', '已確認'], ['p', 'partial', '部分確認'], ['u', 'unknown', '未知'], ['n', 'na', '不適用']];
  const SCOPE = { official_complete: '消防署完整年度', official_partial: '不完整年度（重大公告）', news_only: '僅新聞' };
  const scope = y => y >= 2013 && y <= 2024 ? 'official_complete' : y >= 2025 ? 'official_partial' : 'news_only';
  const tbl = document.getElementById('townTbl'), tc = document.getElementById('townCity');
  tc && tc.addEventListener('change', () => tbl.querySelectorAll('tbody tr').forEach(tr => { tr.hidden = !!tc.value && tr.dataset.city !== tc.value; }));
  const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
  painted.then(() => Promise.all([RM.json('aggregates.json'), RM.json('sources.json'), RM.json('index.json')])).then(([A0, SRC, IDX]) => {
    const C = {}; IDX.columns.forEach((c, i) => C[c] = i);
    const ROWS = IDX.rows.map(r => ({ id: r[C.id], year: r[C.year], date: r[C.date], dprec: r[C.date_precision], code: r[C.district_code], type: r[C.type], level: r[C.level], rel: r[C.relevance],
      src: r[C.source_type], cause: r[C.cause], lprec: r[C.location_precision], city: r[C.city], view: r[C.view], ev: r[C.ev] || '' }));
    const TOWN = {}; A0.by_town.forEach(t => TOWN[t.code] = t);
    /* 與 pipeline/statistics_builder.py 相同口徑，從事件索引重新計算（e2e 會比對兩者一致） */
    const derive = rows => {
      const city = {}, town = {}, years = {}, yc = {}, D = { by_type: {}, by_source: {}, by_precision: {}, by_relevance: {}, by_view: {}, by_verification: {} }, cause = {}, ev = {};
      ORDER.forEach(n => city[n] = { name: n, total: 0, A: 0, B: 0, C: 0 });
      A0.by_town.forEach(t => town[t.code] = { code: t.code, name: t.name, city: t.city, total: 0, A: 0, B: 0, C: 0, news: 0, road: 0 });
      DIMS.forEach(([k]) => ev[k] = {});
      rows.forEach(r => {
        const b = city[r.city]; b.total++; b[r.level]++;
        if (r.code && town[r.code]) { const t = town[r.code]; t.total++; t[r.level]++; if (r.src.includes('news')) t.news++; if (r.lprec === 'road' || r.lprec === 'landmark' || r.lprec === 'address') t.road++; }
        if (r.year) { inc(years, r.year); (yc[r.year] || (yc[r.year] = {}))[r.city] = ((yc[r.year] || {})[r.city] || 0) + 1; }
        inc(D.by_type, r.type); inc(D.by_source, r.src); inc(D.by_precision, r.lprec); inc(D.by_relevance, r.rel); inc(D.by_view, r.view); inc(D.by_verification, r.level);
        if (r.cause && r.src.includes('official') && r.type === 'fire' && !r.id.startsWith('nfan')) inc(cause, r.cause);
        DIMS.forEach(([k], i) => { const v = VALS.find(x => x[0] === r.ev[i]); if (v) inc(ev[k], v[1]); });
      });
      const V = D.by_verification;
      return { ...D, by_city: Object.values(city), by_town: Object.values(town), by_evidence: ev,
        by_year: Object.keys(years).map(Number).sort((a, b) => a - b).map(y => ({ year: y, count: years[y], scope: scope(y) })), year_city: yc,
        by_cause: Object.fromEntries(Object.entries(cause).sort((a, b) => b[1] - a[1])),
        totals: { events: rows.length, verified: (V.A || 0) + (V.B || 0), A: V.A || 0, B: V.B || 0, C: V.C || 0, official: rows.filter(r => r.src.includes('official')).length, news: rows.filter(r => r.src.includes('news')).length,
          judicial: 0, districts_with_events: Object.values(town).filter(t => t.total).length, located_road: (D.by_precision.road || 0) + (D.by_precision.landmark || 0) + (D.by_precision.address || 0), registry: D.by_source.registry || 0 } };
    };
    RM.statsDerive = () => derive(ROWS);   // 供測試比對
    const sel = { city: '', view: '', type: '' };
    let A = derive(ROWS), T = A.totals, FR = ROWS;
    const csv = {}, charts = {}, drawn = new Set();
    const STATIC = new Set(['progress', 'completeness', 'percapita', 'judicial']);
    const base = () => ({ textStyle: { fontFamily: 'Noto Sans TC, Inter, sans-serif', color: css('--ink') }, grid: { left: 8, right: 24, top: 24, bottom: 8, containLabel: true },
      tooltip: { trigger: 'item', backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, animationDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400 });
    const axis = () => ({ axisLine: { lineStyle: { color: css('--line') } }, axisLabel: { color: css('--mute') }, splitLine: { lineStyle: { color: css('--line') } } });
    const onFill = () => document.documentElement.dataset.theme === 'dark' ? '#0B1829' : '#fff';   // 深色填色上的文字
    const html = (k, h) => { const el = document.querySelector(`.chart[data-chart="${k}"]`); charts[k] && (charts[k].dispose(), delete charts[k]); el.removeAttribute('role'); el.removeAttribute('aria-label'); el.innerHTML = h; el.style.minHeight = 'auto'; };
    const none = k => html(k, '<p class="empty" style="margin:0">目前的篩選條件沒有符合的已收錄事件。這代表本站沒有收錄，不代表沒有發生。</p>');
    const pct = (v, tot) => (v / tot * 100).toFixed(v / tot < .01 && v ? 2 : 1);
    const hbars = d => { const tot = d.reduce((a, x) => a + x.value, 0) || 1;
      return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, grid: { left: 8, right: 96, top: 8, bottom: 8, containLabel: true }, xAxis: { type: 'value', ...axis(), axisLabel: { show: innerWidth > 600, color: css('--mute') } }, yAxis: { type: 'category', data: d.map(x => x.name), ...axis(), axisLabel: { color: css('--ink'), width: innerWidth > 600 ? 220 : 120, overflow: 'break' } },
        series: [{ type: 'bar', barMaxWidth: 28, data: d.map(x => x.value), itemStyle: { color: css('--c4'), borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: css('--mute'), formatter: p => `${RM.fmt(p.value)}（${pct(p.value, tot)}%）` } }] }; };
    const vbars = (d, color) => ({ ...base(), tooltip: { trigger: 'axis', backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, xAxis: { type: 'category', data: d.map(x => x[0]), ...axis(), axisLabel: { color: css('--ink'), interval: 0, fontSize: innerWidth > 600 ? 12 : 11 } }, yAxis: { type: 'value', ...axis() },
      series: [{ type: 'bar', barMaxWidth: 60, data: d.map(x => x[1]), itemStyle: { color: css(color), borderRadius: [4, 4, 0, 0] }, label: { show: true, position: 'top', color: css('--mute') } }] });
    const DEF = {
      kpi() {
        csv.kpi = [['指標', '數值'], ['已收錄事件', T.events], ['已確認住宅相關', A.by_view.residential || 0], ['已查證（A+B）', T.verified], ['A 官方紀錄', T.A], ['B 多方查證', T.B], ['C 單一來源', T.C], ['可定位到路段或門牌', T.located_road], ['有紀錄的鄉鎮市區', T.districts_with_events], ['消防署官方來源件數', T.official], ['實價登錄備註件數', T.registry], ['新聞來源件數', T.news], ['司法研究裁判（另計，不是事故）', +(document.getElementById('judCount')?.textContent || 0)]];
        html('kpi', '<div class="grid g4">' + csv.kpi.slice(1, 9).map(([k, v]) => `<div class="card kpi" style="box-shadow:none"><b class="num">${RM.fmt(v)}</b><span>${k}</span></div>`).join('') + '</div>');
      },
      county() {
        const byCity = A.by_city.slice().sort((a, b) => b.total - a.total);
        csv.county = [['縣市', '總數', 'A', 'B', 'C']].concat(byCity.map(c => [c.name, c.total, c.A, c.B, c.C]));
        if (!T.events) return none('county');
        const L = byCity.slice().reverse();
        return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, legend: { top: 0, textStyle: { color: css('--mute') } }, grid: { left: 8, right: 24, top: 32, bottom: 8, containLabel: true },
          xAxis: { type: 'value', ...axis() }, yAxis: { type: 'category', data: L.map(c => c.name), ...axis(), axisLabel: { color: css('--ink') } },
          series: ['A', 'B', 'C'].map((k, i) => ({ name: { A: 'A 官方紀錄', B: 'B 多方查證', C: 'C 單一來源' }[k], type: 'bar', stack: 't', data: L.map(c => c[k]), itemStyle: { color: [css('--lvA'), css('--lvB'), css('--lvC')][i], borderColor: css('--card'), borderWidth: 1 } })) };
      },
      district() {
        const all = A.by_town.filter(t => t.total).sort((a, b) => b.total - a.total), top = all.slice(0, 20).reverse();
        csv.district = [['縣市', '鄉鎮市區', '已收錄', 'A', 'B']].concat(all.map(t => [t.city, t.name, t.total, t.A, t.B]));
        if (!top.length) return none('district');
        return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, xAxis: { type: 'value', ...axis(), minInterval: 1 }, yAxis: { type: 'category', data: top.map(t => t.city + t.name), ...axis(), axisLabel: { color: css('--ink') } },
          series: [{ type: 'bar', barMaxWidth: 28, data: top.map(t => t.total), itemStyle: { color: css('--c4'), borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: css('--mute') } }] };
      },
      year() {
        /* V4：沒有事故發生年份的紀錄（實價登錄揭露只有交易日期）列為「年份未知」，不放進任何事故年份 */
        const Y = A.by_year, U = FR.filter(r => !r.year).length;
        csv.year = [['事件發生年份', '件數', '資料範圍']].concat(Y.map(y => [y.year, y.count, SCOPE[y.scope]])).concat(U ? [['年份未知', U, '實價登錄揭露只有交易日期，沒有事故發生日期']] : []);
        if (!Y.length && !U) return none('year');
        const part = Y.filter(y => y.year >= 2025);
        const X = Y.map(y => String(y.year)).concat(U ? ['年份未知'] : []);
        return { ...base(), tooltip: { trigger: 'axis', backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' }, formatter: p => p[0].name === '年份未知' ? `年份未知：${RM.fmt(p[0].value)} 筆<br>實價登錄揭露只有交易日期，不計入事故年份` : `${p[0].name} 年：${RM.fmt(p[0].value)} 筆<br>${SCOPE[scope(+p[0].name)]}` }, xAxis: { type: 'category', data: X, ...axis() }, yAxis: { type: 'value', ...axis(), minInterval: 1 },
          series: [{ type: 'bar', barMaxWidth: 44, data: Y.map(y => ({ value: y.count, itemStyle: { borderRadius: [4, 4, 0, 0], color: y.scope === 'official_complete' ? css('--c4') : css('--c2'), decal: y.scope === 'official_complete' ? null : { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [3, 5], rotation: -0.7854, color: 'rgba(255,255,255,.5)' } } })).concat(U ? [{ value: U, itemStyle: { borderRadius: [4, 4, 0, 0], color: css('--warn'), decal: { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [3, 5], rotation: 0.7854, color: 'rgba(255,255,255,.45)' } } }] : []),
            markArea: part.length ? { silent: true, itemStyle: { color: 'rgba(217,119,6,.08)' }, label: { color: css('--warn'), fontSize: 11 }, data: [[{ name: '不完整年度', xAxis: String(part[0].year) }, { xAxis: String(part[part.length - 1].year) }]] } : undefined }] };
      },
      month() {
        const cnt = {}; FR.forEach(r => { const d = r.date; if (d && r.dprec !== 'year' && r.dprec !== 'transaction_date' && d.length >= 7) inc(cnt, d.slice(0, 7)); });
        const end = (Object.keys(A0.by_created_month).sort().pop() || '2026-12').slice(0, 7); let [y, m] = end.split('-').map(Number); const M = [];
        for (let i = 0; i < 60; i++) { M.unshift(`${y}-${String(m).padStart(2, '0')}`); if (--m === 0) { m = 12; y--; } }
        csv.month = [['事件發生月份', '件數']].concat(M.map(k => [k, cnt[k] || 0]));
        return { ...base(), tooltip: { trigger: 'axis', backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, grid: { left: 8, right: 24, top: 36, bottom: 8, containLabel: true }, xAxis: { type: 'category', data: M, ...axis() }, yAxis: { type: 'value', ...axis(), minInterval: 1 },
          series: [{ type: 'bar', data: M.map(k => ({ value: cnt[k] || 0, itemStyle: { color: k >= '2025-01' ? css('--c2') : css('--c4'), borderRadius: [3, 3, 0, 0] } })) }],
          graphic: [{ type: 'text', left: 8, top: 4, style: { text: '近 60 個月的事件發生月份。淺色＝2025 年起，只有重大事件公告，不完整。', fill: css('--mute'), fontSize: 12, width: Math.max(200, (document.querySelector('.chart[data-chart="month"]').clientWidth || 300) - 24), overflow: 'break', lineHeight: 18 } }] };
      },
      dates() {
        const ys = FR.map(r => r.year).filter(Boolean), full = FR.filter(r => r.dprec === 'day').length, TX = FR.filter(r => r.dprec === 'transaction_date'), part = FR.length - full - TX.length, txd = TX.map(r => r.date).filter(Boolean).sort();
        const rng = o => { const k = Object.keys(o).filter(Boolean).sort(); return k.length ? (k[0] === k[k.length - 1] ? k[0] : k[0] + ' ～ ' + k[k.length - 1]) : '—'; };
        const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
        const R = [['事件發生日期', '事故實際發生的日期。趨勢圖與地圖時間軸都用這個日期。', ys.length ? Math.min(...ys) + ' ～ ' + Math.max(...ys) : '—', `${RM.fmt(FR.length - TX.length)} 筆事件（${RM.fmt(full)} 筆精確到日，${RM.fmt(part)} 筆只到年或月）`, true],
          ['交易日期（實價登錄）', '實價登錄備註只有交易日期，事件發生日期沒有記載；這些紀錄不列入年份與月份趨勢圖。', txd.length ? txd[0].slice(0, 7) + ' ～ ' + txd[txd.length - 1].slice(0, 7) : '—', `${RM.fmt(TX.length)} 筆`, true],
          ['新聞發布日期', '新聞來源刊出的日期，可能晚於事件發生日，不用來畫事件趨勢。', rng(A0.by_news_pub_year), `${RM.fmt(sum(A0.by_news_pub_year))} 則有發布日期的新聞來源`, false],
          ['本站收錄日期', '資料進入本站資料庫的日期。集中在同一個月代表「一次匯入」，不代表事件變多。', rng(A0.by_created_month), Object.entries(A0.by_created_month).map(([k, v]) => `${k} 收錄 ${RM.fmt(v)} 筆`).join('、'), false],
          ['最後查證日期', '本站最近一次核對來源的日期。', rng(A0.by_verified_month), Object.entries(A0.by_verified_month).map(([k, v]) => `${k} 查證 ${RM.fmt(v)} 筆`).join('、'), false]];
        csv.dates = [['日期類型', '定義', '範圍', '筆數', '是否隨交叉篩選變動']].concat(R.map(r => [r[0], r[1], r[2], r[3], r[4] ? '是' : '否（全站）']));
        html('dates', '<div class="tbl-wrap"><table class="tbl" style="min-width:600px"><thead><tr><th>日期類型</th><th>定義</th><th>範圍</th><th>筆數</th></tr></thead><tbody>' + R.map(r => `<tr><th scope="row" style="white-space:nowrap">${r[0]}</th><td>${r[1]}</td><td class="num" style="white-space:nowrap">${r[2]}</td><td>${r[3]}${r[4] ? '' : '<br><small style="color:var(--mute)">全站數字，不隨篩選變動</small>'}</td></tr>`).join('') + '</tbody></table></div>');
      },
      view() {
        const d = Object.keys(VIEW).reverse().map(k => ({ name: VIEW[k], value: A.by_view[k] || 0 }));
        csv.view = [['資料視圖', '件數']].concat(d.slice().reverse().map(x => [x.name, x.value]));
        return T.events ? hbars(d) : none('view');
      },
      relevance() {
        const N = { confirmed: '住宅（已確認）', likely: '可能涉及住宅', unknown: '建物用途不明', not_residential: '非住宅／戶外' };
        const d = Object.keys(N).map(k => [N[k], A.by_relevance[k] || 0]); csv.relevance = [['住宅關聯性', '件數']].concat(d);
        return T.events ? vbars(d, '--c3') : none('relevance');
      },
      type() {
        const d = Object.entries(A.by_type).map(([k, v]) => ({ name: TYPE[k], value: v })).sort((a, b) => a.value - b.value); csv.type = [['事件類型', '件數']].concat(d.slice().reverse().map(x => [x.name, x.value]));
        return d.length ? hbars(d) : none('type');
      },
      cause() {
        const all = Object.entries(A.by_cause), d = all.slice(0, 15).reverse(); csv.cause = [['起火原因', '件數']].concat(all);
        if (!d.length) return html('cause', '<p class="empty" style="margin:0">目前的篩選條件沒有消防署火災開放資料的起火原因紀錄（只有 2013–2024 年的致死火災有這個欄位）。</p>');
        return hbars(d.map(x => ({ name: x[0], value: x[1] })));
      },
      judicial() {
        /* V4：司法研究另計（裁判不是事故），資料來自 data/judicial.json */
        const topics = JSON.parse(document.getElementById('judTopics')?.textContent || '[]');
        RM.json('judicial.json').then(J => {
          const n = {}; J.cases.forEach(c => c.topics.forEach(t => inc(n, t)));
          csv.judicial = [['研究主題', '已收錄裁判數']].concat(topics.map(t => [t, n[t] || 0]));
          const d = topics.map(t => ({ name: t, value: n[t] || 0 })).reverse();
          html('judicial', `<p style="margin:0 0 10px">已收錄 <b>${J.cases.length}</b> 件公開裁判（研究初稿，尚未經法律專業人員審查）；一件裁判可對應多個主題。裁判不是事故，不與事故紀錄相加。</p>` +
            `<div class="bars">${d.slice().reverse().map(x => `<div class="bar" style="grid-template-columns:9em minmax(0,1fr) 2.4em"><span>${RM.esc(x.name)}</span><i style="width:${(x.value / Math.max(1, ...d.map(y => y.value))) * 100}%"></i><b>${x.value}</b></div>`).join('')}</div><p style="margin:12px 0 0"><a href="../legal/">看司法實證研究</a></p>`);
        }).catch(() => html('judicial', '<p class="empty" style="margin:0">司法研究資料載入失敗。</p>'));
      },
      source() {
        const d = [{ name: '新聞查證', value: A.by_source.news || 0 }, { name: '實價登錄備註', value: A.by_source.registry || 0 }, { name: '官方＋新聞（合併）', value: A.by_source['official+news'] || 0 }, { name: '消防署官方紀錄', value: A.by_source.official || 0 }];
        csv.source = [['來源組合', '件數']].concat(d.slice().reverse().map(x => [x.name, x.value]));
        return T.events ? hbars(d) : none('source');
      },
      level() {
        const d = [['A 官方紀錄', T.A, css('--lvA')], ['B 多方查證', T.B, css('--lvB')], ['C 單一來源', T.C, css('--lvC')], ['D 不公開', 0, css('--line')]]; csv.level = [['查證等級', '件數']].concat(d.map(x => [x[0], x[1]]));
        if (!T.events) return none('level');
        return { ...base(), tooltip: { trigger: 'axis', backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, xAxis: { type: 'category', data: d.map(x => x[0]), ...axis(), axisLabel: { color: css('--ink'), interval: 0, fontSize: innerWidth > 600 ? 12 : 11 } }, yAxis: { type: 'log', min: 1, ...axis() },
          series: [{ type: 'bar', barMaxWidth: 60, data: d.map(x => ({ value: x[1] || null, itemStyle: { color: x[2], borderRadius: [4, 4, 0, 0] } })), label: { show: true, position: 'top', color: css('--mute'), formatter: p => p.value ?? 0 } }],
          graphic: [{ type: 'text', right: 8, top: 0, style: { text: '縱軸為對數刻度', fill: css('--mute'), fontSize: 11 } }] };
      },
      evidence() {
        const E = A.by_evidence, tot = T.events || 1, L = DIMS.slice().reverse();
        csv.evidence = [['證據維度', ...VALS.map(v => v[2])]].concat(DIMS.map(([k, n]) => [n, ...VALS.map(v => (E[k] || {})[v[1]] || 0)]));
        if (!T.events) return none('evidence');
        const col = [css('--lvA'), css('--c2'), '#94A3B8', css('--line')];
        return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' }, valueFormatter: v => `${RM.fmt(Math.round(v * tot / 100))} 筆（${v.toFixed(1)}%）` }, legend: { top: 0, textStyle: { color: css('--mute') } }, grid: { left: 8, right: 24, top: 36, bottom: 8, containLabel: true },
          xAxis: { type: 'value', max: 100, ...axis(), axisLabel: { color: css('--mute'), formatter: '{value}%' } }, yAxis: { type: 'category', data: L.map(x => x[1]), ...axis(), axisLabel: { color: css('--ink') } },
          series: VALS.map((v, i) => ({ name: v[2], type: 'bar', stack: 'e', barMaxWidth: 26, data: L.map(([k]) => ((E[k] || {})[v[1]] || 0) / tot * 100), itemStyle: { color: col[i], borderColor: css('--card'), borderWidth: 1 },
            label: { show: true, color: i === 0 ? onFill() : i === 2 ? '#0B1829' : css('--ink'), fontSize: 11, formatter: p => p.value >= 9 ? Math.round(p.value) + '%' : '' } })) };
      },
      precision() {
        const d = Object.keys(PREC).map(k => [PREC[k], A.by_precision[k] || 0]); csv.precision = [['定位精度', '件數']].concat(d);
        return T.events ? vbars(d, '--c4') : none('precision');
      },
      coverage() {
        const rows = {}; A.by_town.forEach(t => { const c = rows[t.city] || (rows[t.city] = { d: 0, w: 0, ev: 0, road: 0, ver: 0, news: 0 }); c.d++; if (t.total) c.w++; c.ev += t.total; c.road += t.road; c.ver += t.A + t.B; c.news += t.news; });
        const metrics = ['有收錄紀錄的行政區比例 %', '可定位到路段 %', 'A+B 查證 %'];
        const data = []; csv.coverage = [['縣市', ...metrics, '新聞查證件數']];
        ORDER.forEach((n, yi) => { const c = rows[n] || { d: 0, w: 0, ev: 0, road: 0, ver: 0, news: 0 }; const v = [c.d ? c.w / c.d * 100 : 0, c.ev ? c.road / c.ev * 100 : null, c.ev ? c.ver / c.ev * 100 : null]; v.forEach((x, xi) => data.push({ value: [xi, yi, x === null ? '-' : Math.round(x)], label: { color: x !== null && x >= 60 ? onFill() : css('--ink') } })); csv.coverage.push([n, ...v.map(x => x === null ? '' : Math.round(x)), c.news]); });
        return { ...base(), tooltip: { backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' }, formatter: p => `${ORDER[p.value[1]]}・${metrics[p.value[0]].replace(' %', '')}：${p.value[2] === '-' ? '沒有收錄事件，無法計算' : p.value[2] + '%'}` }, grid: { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
          xAxis: { type: 'category', data: metrics, position: 'top', ...axis(), axisLabel: { color: css('--mute'), interval: 0, fontSize: innerWidth > 600 ? 12 : 11, formatter: v => innerWidth > 600 ? v : v.replace(' %', '').replace('有收錄紀錄的行政區比例', '有收錄紀錄\n行政區比例').replace('可定位到路段', '可定位\n到路段') }, splitArea: { show: false } }, yAxis: { type: 'category', data: ORDER, inverse: true, ...axis(), axisLabel: { color: css('--ink') } },
          visualMap: { show: false, min: 0, max: 100, inRange: { color: [css('--c0'), css('--c2'), css('--c4')] } },
          series: [{ type: 'heatmap', data, label: { show: true, color: css('--ink'), formatter: p => p.value[2] === '-' ? '—' : p.value[2] + '%' }, itemStyle: { borderColor: css('--card'), borderWidth: 2 } }] };
      },
      heat() {
        const years = Object.keys(A.year_city).map(Number).sort((a, b) => a - b); const data = [];
        csv.heat = [['縣市', ...years]];
        if (!years.length) return none('heat');
        ORDER.forEach((n, yi) => { const row = [n]; years.forEach((y, xi) => { const v = A.year_city[y][n] || 0; row.push(v); data.push([xi, yi, v]); }); csv.heat.push(row); });
        const mx = Math.max(1, ...data.map(d => d[2]));
        return { ...base(), tooltip: { backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' }, formatter: p => `${ORDER[p.value[1]]} ${years[p.value[0]]} 年：${p.value[2]} 筆` }, grid: { left: 8, right: 8, top: 8, bottom: 40, containLabel: true },
          xAxis: { type: 'category', data: years, ...axis() }, yAxis: { type: 'category', data: ORDER, inverse: true, ...axis(), axisLabel: { color: css('--ink') } },
          visualMap: { min: 0, max: mx, orient: 'horizontal', left: 'center', bottom: 0, itemHeight: 120, textStyle: { color: css('--mute') }, inRange: { color: [css('--c0'), css('--c2'), css('--c4'), css('--c5')] } },
          series: [{ type: 'heatmap', data, itemStyle: { borderColor: css('--card'), borderWidth: 1 } }] };
      },
      progress() {
        csv.progress = [['資料來源', '狀態', '最後成功']].concat(SRC.map(s => [s.name, s.status, s.last_success || '']));
        html('progress', '<div class="grid" style="gap:8px">' + SRC.map(s => { const ok = /已匯入/.test(s.status), part = /部分|較完整|線索/.test(s.status); return `<div style="display:grid;grid-template-columns:minmax(0,1fr) 9em;gap:8px;align-items:center;font-size:14px"><span>${RM.esc(s.name)}<br><small style="color:var(--mute)">${RM.esc(s.status)}</small></span><span style="height:10px;border-radius:5px;background:var(--chip);overflow:hidden"><i style="display:block;height:100%;width:${ok ? 100 : part ? 45 : 4}%;background:${ok ? 'var(--lvA)' : part ? 'var(--warn)' : 'var(--lvC)'}"></i></span></div>`; }).join('') + '</div>');
      },
      completeness() {
        const years = []; for (let y = 1990; y <= 2026; y++) years.push(y);
        const has = y => [y >= 2013 && y <= 2024 ? '完整' : '—', y >= 2018 ? '有' : '—', '逐案', '—'];
        csv.completeness = [['年份', '消防署火災開放資料', '消防署災情公告', '新聞查證', '司法資料']].concat(years.map(y => [y, ...has(y)]));
        const g = [[1990, 2009], [2010, 2012], [2013, 2017], [2018, 2024], [2025, 2026]];
        html('completeness', '<div class="tbl-wrap"><table class="tbl" style="min-width:600px"><thead><tr><th>年份</th><th>消防署火災開放資料</th><th>消防署災情公告</th><th>新聞查證</th><th>司法資料</th></tr></thead><tbody>' +
          g.map(([a, b]) => `<tr><td class="num">${a}–${b}</td><td>${a >= 2013 && b <= 2024 ? '✓ 完整年度' : '—'}</td><td>${a >= 2018 ? '✓ 重大事件' : '—'}</td><td>${a >= 2010 ? '逐案（新竹市較完整）' : '尚未回溯'}</td><td>${b >= 2021 ? '逐案（第一批 6 件）' : '—'}</td></tr>`).join('') + '</tbody></table></div>');
      },
      percapita() { csv.percapita = [['說明'], ['需要與事件年度一致的人口分母，尚未提供']]; html('percapita', '<p class="empty" style="margin:0">尚未提供：需要與事件年度一致的各縣市人口資料作為分母，且 2025 年後為不完整年度，目前不計算比率，避免誤導。</p>'); },
    };
    const paint = (k, el, opt) => needE().then(() => {
      if (!charts[k]) { el.innerHTML = ''; el.style.minHeight = el.dataset.h; charts[k] = echarts.init(el, null, { renderer: 'svg' }); }
      charts[k].setOption(opt, true);
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', el.closest('section').querySelector('h3').textContent + '（可下載 CSV 取得數值）');
    }, () => { el.innerHTML = '<p class="empty">圖表元件載入失敗，可下載 CSV。</p>'; });
    const draw = k => {
      const el = document.querySelector(`.chart[data-chart="${k}"]`); if (!el || !DEF[k]) return;
      drawn.add(k); const r = DEF[k](); if (r) paint(k, el, r);
    };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target.dataset.chart); } }), { rootMargin: '200px' });
    document.querySelectorAll('.chart').forEach(el => { el.dataset.h = el.style.minHeight; io.observe(el); });
    addEventListener('resize', () => Object.values(charts).forEach(c => c.resize()));
    document.addEventListener('rm-theme', () => { Object.keys(charts).forEach(k => { charts[k].dispose(); delete charts[k]; }); [...drawn].forEach(draw); });
    /* 交叉篩選 */
    const $ = id => document.getElementById(id), status = $('sf-status');
    const cond = () => [sel.city, VIEW[sel.view], TYPE[sel.type]].filter(Boolean).join('・');
    const apply = (push = true) => {
      FR = ROWS.filter(r => (!sel.city || r.city === sel.city) && (!sel.view || r.view === sel.view) && (!sel.type || r.type === sel.type));
      A = derive(FR); T = A.totals;
      const c = cond();
      document.querySelectorAll('.card[id^="c-"]').forEach(s => { const k = s.id.slice(2), f = s.querySelector('.fcond'); if (f) f.textContent = STATIC.has(k) ? '不適用（全站資訊）' : c || '全部已公開事件'; });
      if (status) status.textContent = c ? `目前篩選：${c}，共 ${RM.fmt(T.events)} 筆已收錄事件。資料來源進度、官方來源完整度與司法研究區塊是全站資訊，不隨篩選變動。` : `目前顯示全部 ${RM.fmt(T.events)} 筆已公開事件。選擇條件後，下方圖表會一起更新。`;
      [...drawn].filter(k => !STATIC.has(k)).forEach(draw);
      if (tc && tc.value !== sel.city) { tc.value = sel.city; tc.dispatchEvent(new Event('change')); }
      if (push) { const p = new URLSearchParams(); Object.entries(sel).forEach(([k, v]) => v && p.set(k, v)); history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash); }
    };
    const q = new URLSearchParams(location.search);
    ['city', 'view', 'type'].forEach(k => { const el = $('sf-' + k); if (!el) return; const v = q.get(k) || ''; if (v && [...el.options].some(o => o.value === v)) { sel[k] = v; el.value = v; }
      el.addEventListener('change', () => { sel[k] = el.value; apply(); }); });
    $('sf-reset') && $('sf-reset').addEventListener('click', () => { ['city', 'view', 'type'].forEach(k => { sel[k] = ''; $('sf-' + k).value = ''; }); apply(); });
    apply(false);
    document.addEventListener('click', e => {
      const b = e.target.closest('.dl'); if (!b) return; const k = b.dataset.chart;
      if (!csv[k]) DEF[k]();
      if (!csv[k]) return;
      const note = STATIC.has(k) ? [] : [[], ['篩選條件', cond() || '全部已公開事件'], ['資料版本', RM.v]];
      const txt = '﻿' + csv[k].concat(note).map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = `riskmap-${k}-${RM.v}.csv`; document.body.appendChild(a); a.click(); a.remove();
    });
  }).catch(err => { document.querySelectorAll('.chart').forEach(el => el.innerHTML = '<p class="empty">資料載入失敗，請重新整理。</p>'); console.error(err); });
})();
