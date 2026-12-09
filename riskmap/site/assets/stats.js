/* 統計數據中心（Apache ECharts；看到圖表時才繪製） */
(function () {
  const RM = window.RM;
  const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const ORDER = ['台北市', '新北市', '桃園市', '台中市', '台南市', '高雄市', '基隆市', '新竹市', '新竹縣', '苗栗縣', '彰化縣', '南投縣', '雲林縣', '嘉義市', '嘉義縣', '屏東縣', '宜蘭縣', '花蓮縣', '台東縣', '澎湖縣', '金門縣', '連江縣'];
  const PREC = { road: '路段', landmark: '地標', district: '鄉鎮市區', city: '縣市' };
  const tbl = document.getElementById('townTbl'), tc = document.getElementById('townCity');
  tc && tc.addEventListener('change', () => tbl.querySelectorAll('tbody tr').forEach(tr => { tr.hidden = !!tc.value && tr.dataset.city !== tc.value; }));
  Promise.all([RM.json('aggregates.json'), RM.json('coverage.json'), RM.json('sources.json')]).then(([A, COV, SRC]) => {
    const T = A.totals, csv = {}, charts = {};
    const base = () => ({ textStyle: { fontFamily: 'Noto Sans TC, Inter, sans-serif', color: css('--ink') }, grid: { left: 8, right: 24, top: 24, bottom: 8, containLabel: true },
      tooltip: { trigger: 'item', backgroundColor: css('--navy'), borderWidth: 0, textStyle: { color: '#fff' } }, animationDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 });
    const axis = () => ({ axisLine: { lineStyle: { color: css('--line') } }, axisLabel: { color: css('--mute') }, splitLine: { lineStyle: { color: css('--line') } } });
    const teal = () => [css('--c5') || '#0A4F4A', css('--lvA'), css('--lvB'), css('--warn'), css('--c3'), css('--lvC')];
    const html = (k, h) => { const el = document.querySelector(`.chart[data-chart="${k}"]`); el.innerHTML = h; el.style.minHeight = 'auto'; };
    const hbars = d => { const tot = d.reduce((a, x) => a + x.value, 0) || 1;
      return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } }, grid: { left: 8, right: 90, top: 8, bottom: 8, containLabel: true }, xAxis: { type: 'value', ...axis(), axisLabel: { show: innerWidth > 600, color: css('--mute') } }, yAxis: { type: 'category', data: d.map(x => x.name), ...axis() },
        series: [{ type: 'bar', barMaxWidth: 28, data: d.map(x => x.value), itemStyle: { color: css('--c4'), borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: css('--mute'), formatter: p => `${RM.fmt(p.value)}（${(p.value / tot * 100).toFixed(p.value / tot < .01 ? 2 : 1)}%）` } }] }; };
    const byCity = A.by_city.slice().sort((a, b) => b.total - a.total);
    const DEF = {
      kpi() {
        csv.kpi = [['指標', '數值'], ['已收錄事件', T.events], ['已查證（A+B）', T.verified], ['A 官方紀錄', T.A], ['B 多方查證', T.B], ['C 單一來源', T.C], ['官方來源件數', T.official], ['新聞來源件數', T.news], ['司法資料', 0], ['有紀錄的鄉鎮市區', T.districts_with_events], ['合併的重複紀錄', T.merged]];
        html('kpi', '<div class="grid g4">' + csv.kpi.slice(1, 9).map(([k, v]) => `<div class="card kpi" style="box-shadow:none"><b class="num">${RM.fmt(v)}</b><span>${k}</span></div>`).join('') + '</div>');
      },
      county() {
        csv.county = [['縣市', '總數', 'A', 'B', 'C']].concat(byCity.map(c => [c.name, c.total, c.A, c.B, c.C]));
        const L = byCity.slice().reverse();
        return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } }, legend: { top: 0, textStyle: { color: css('--mute') } }, grid: { left: 8, right: 24, top: 32, bottom: 8, containLabel: true },
          xAxis: { type: 'value', ...axis() }, yAxis: { type: 'category', data: L.map(c => c.name), ...axis() },
          series: ['A', 'B', 'C'].map((k, i) => ({ name: { A: 'A 官方紀錄', B: 'B 多方查證', C: 'C 單一來源' }[k], type: 'bar', stack: 't', data: L.map(c => c[k]), itemStyle: { color: [css('--lvA'), css('--lvB'), css('--lvC')][i] } })) };
      },
      district() {
        const top = A.by_town.slice().sort((a, b) => b.total - a.total).slice(0, 20).reverse();
        csv.district = [['縣市', '鄉鎮市區', '已收錄', 'A', 'B']].concat(A.by_town.map(t => [t.city, t.name, t.total, t.A, t.B]));
        return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } }, xAxis: { type: 'value', ...axis() }, yAxis: { type: 'category', data: top.map(t => t.city + t.name), ...axis() },
          series: [{ type: 'bar', data: top.map(t => t.total), itemStyle: { color: css('--c4'), borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: css('--mute') } }] };
      },
      year() {
        const Y = A.by_year; csv.year = [['年份', '件數', '資料範圍']].concat(Y.map(y => [y.year, y.count, { official_complete: '消防署完整年度', official_partial: '不完整年度（重大公告）', news_only: '僅新聞' }[y.scope]]));
        return { ...base(), tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: Y.map(y => y.year), ...axis() }, yAxis: { type: 'value', ...axis() },
          series: [{ type: 'bar', data: Y.map(y => ({ value: y.count, itemStyle: { color: y.scope === 'official_complete' ? css('--c4') : css('--c2'), decal: y.scope === 'official_complete' ? null : { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [3, 5], rotation: -0.7854, color: 'rgba(255,255,255,.5)' } } })),
            markArea: { silent: true, itemStyle: { color: 'rgba(217,119,6,.08)' }, label: { color: css('--warn'), fontSize: 11 }, data: [[{ name: '不完整年度', xAxis: '2025' }, { xAxis: String(Y[Y.length - 1].year) }]] } }] };
      },
      month() {
        // 事件發生月份（近 60 個月）；收錄月份另列在 CSV 與註記
        return RM.json('index.json').then(I => {
          const ci = I.columns.indexOf('date'), pi = I.columns.indexOf('date_precision');
          const cnt = {}; I.rows.forEach(r => { const d = r[ci]; if (d && r[pi] !== 'year' && d.length >= 7) cnt[d.slice(0, 7)] = (cnt[d.slice(0, 7)] || 0) + 1; });
          const end = (Object.keys(A.by_created_month).sort().pop() || '2026-12').slice(0, 7); let [y, m] = end.split('-').map(Number); const M = [];
          for (let i = 0; i < 60; i++) { M.unshift(`${y}-${String(m).padStart(2, '0')}`); if (--m === 0) { m = 12; y--; } }
          const C = Object.entries(A.by_created_month);
          csv.month = [['事件月份', '件數']].concat(M.map(k => [k, cnt[k] || 0])).concat([[], ['收錄月份', '新增件數']], C);
          return { ...base(), tooltip: { trigger: 'axis' }, grid: { left: 8, right: 24, top: innerWidth > 600 ? 40 : 64, bottom: 8, containLabel: true }, xAxis: { type: 'category', data: M, ...axis() }, yAxis: { type: 'value', ...axis() },
            series: [{ type: 'bar', data: M.map(k => ({ value: cnt[k] || 0, itemStyle: { color: k >= '2025-01' ? css('--c2') : css('--c4'), borderRadius: [4, 4, 0, 0] } })) }],
            graphic: [{ type: 'text', left: 8, top: 4, style: { text: `淺色＝2025 年起（只有重大事件公告，不完整）。收錄月份：${C.map(c => c[0] + ' 新增 ' + RM.fmt(c[1]) + ' 筆').join('、')}`, fill: css('--mute'), fontSize: 12, width: Math.max(200, (document.querySelector('.chart[data-chart="month"]').clientWidth || 300) - 24), overflow: 'break', lineHeight: 18 } }] };
        });
      },
      type() {
        const N = { fire: '致死火災', co: '一氧化碳中毒', gas: '瓦斯氣爆', homicide: '刑事命案', other: '其他非自然死亡' };
        const d = Object.entries(A.by_type).map(([k, v]) => ({ name: N[k], value: v })).sort((a, b) => a.value - b.value); csv.type = [['事件類型', '件數']].concat(d.slice().reverse().map(x => [x.name, x.value]));
        return hbars(d);
      },
      source() {
        const d = [{ name: '司法資料', value: 0 }, { name: '新聞查證', value: A.by_source.news || 0 }, { name: '官方＋新聞（合併）', value: A.by_source['official+news'] || 0 }, { name: '官方紀錄', value: A.by_source.official || 0 }];
        csv.source = [['來源組合', '件數']].concat(d.slice().reverse().map(x => [x.name, x.value]));
        return hbars(d);
      },
      coverage() {
        const rows = {}; COV.rows.forEach(r => { const c = rows[r.city] || (rows[r.city] = { d: 0, w: 0, ev: 0, road: 0, ver: 0, news: 0 }); c.d++; if (r.events) c.w++; c.ev += r.events; c.road += Math.round((r.road_located_share || 0) * r.events); c.ver += r.verified; c.news += r.news; });
        const metrics = ['有收錄紀錄的行政區比例 %', '可定位到路段 %', 'A+B 查證 %'];
        const data = []; csv.coverage = [['縣市', ...metrics, '新聞查證件數']];
        ORDER.forEach((n, yi) => { const c = rows[n]; const v = [c.d ? c.w / c.d * 100 : 0, c.ev ? c.road / c.ev * 100 : 0, c.ev ? c.ver / c.ev * 100 : 0]; v.forEach((x, xi) => data.push([xi, yi, Math.round(x)])); csv.coverage.push([n, ...v.map(Math.round), c.news]); });
        return { ...base(), tooltip: { formatter: p => `${ORDER[p.value[1]]}・${metrics[p.value[0]]}：${p.value[2]}%` }, grid: { left: 8, right: 8, top: 40, bottom: 8, containLabel: true },
          xAxis: { type: 'category', data: metrics, position: 'top', ...axis(), axisLabel: { color: css('--mute'), interval: 0, fontSize: innerWidth > 600 ? 12 : 11, formatter: v => innerWidth > 600 ? v : v.replace(' %', '').replace('有收錄紀錄的行政區比例', '有收錄紀錄\n行政區比例').replace('可定位到路段', '可定位\n到路段') }, splitArea: { show: false } }, yAxis: { type: 'category', data: ORDER, inverse: true, ...axis() },
          visualMap: { show: false, min: 0, max: 100, inRange: { color: [css('--c0'), css('--c2'), css('--c4')] } },
          series: [{ type: 'heatmap', data, label: { show: true, color: css('--ink'), formatter: p => p.value[2] + '%' }, itemStyle: { borderColor: css('--card'), borderWidth: 2 } }] };
      },
      heat() {
        const years = Object.keys(A.year_city).map(Number).sort(); const data = [];
        csv.heat = [['縣市', ...years]];
        ORDER.forEach((n, yi) => { const row = [n]; years.forEach((y, xi) => { const v = A.year_city[y][n] || 0; row.push(v); data.push([xi, yi, v]); }); csv.heat.push(row); });
        const mx = Math.max(...data.map(d => d[2]));
        return { ...base(), tooltip: { formatter: p => `${ORDER[p.value[1]]} ${years[p.value[0]]} 年：${p.value[2]} 筆` }, grid: { left: 8, right: 8, top: 8, bottom: 40, containLabel: true },
          xAxis: { type: 'category', data: years, ...axis() }, yAxis: { type: 'category', data: ORDER, inverse: true, ...axis() },
          visualMap: { min: 0, max: mx, orient: 'horizontal', left: 'center', bottom: 0, itemHeight: 120, textStyle: { color: css('--mute') }, inRange: { color: [css('--c0'), css('--c2'), css('--c4'), css('--c5')] } },
          series: [{ type: 'heatmap', data, itemStyle: { borderColor: css('--card'), borderWidth: 1 } }] };
      },
      level() {
        const d = [['A 官方紀錄', T.A, css('--lvA')], ['B 多方查證', T.B, css('--lvB')], ['C 單一來源', T.C, css('--lvC')], ['D 不公開', 0, css('--line')]]; csv.level = [['查證等級', '件數']].concat(d.map(x => [x[0], x[1]]));
        return { ...base(), tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: d.map(x => x[0]), ...axis() }, yAxis: { type: 'log', min: 1, ...axis() },
          series: [{ type: 'bar', barMaxWidth: 60, data: d.map(x => ({ value: x[1] || null, itemStyle: { color: x[2] } })), label: { show: true, position: 'top', color: css('--mute'), formatter: p => p.value ?? 0 } }],
          graphic: [{ type: 'text', right: 8, top: 0, style: { text: '縱軸為對數刻度', fill: css('--mute'), fontSize: 11 } }] };
      },
      precision() {
        const d = Object.entries(A.by_precision).map(([k, v]) => [PREC[k], v]); csv.precision = [['定位精度', '件數']].concat(d);
        return { ...base(), tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: d.map(x => x[0]), ...axis() }, yAxis: { type: 'value', ...axis() }, series: [{ type: 'bar', barMaxWidth: 60, data: d.map(x => x[1]), itemStyle: { color: css('--c4') }, label: { show: true, position: 'top', color: css('--mute') } }] };
      },
      relevance() {
        const N = { confirmed: '住宅（已確認）', likely: '可能涉及住宅', unknown: '建物用途不明', not_residential: '非住宅／戶外' };
        const d = Object.entries(A.by_relevance).map(([k, v]) => [N[k], v]); csv.relevance = [['住宅關聯性', '件數']].concat(d);
        return { ...base(), tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: d.map(x => x[0]), ...axis() }, yAxis: { type: 'value', ...axis() }, series: [{ type: 'bar', barMaxWidth: 60, data: d.map(x => x[1]), itemStyle: { color: css('--c3') }, label: { show: true, position: 'top', color: css('--mute') } }] };
      },
      cause() {
        const d = Object.entries(A.by_cause).slice(0, 15).reverse(); csv.cause = [['起火原因', '件數']].concat(Object.entries(A.by_cause));
        return { ...base(), tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } }, xAxis: { type: 'value', ...axis() }, yAxis: { type: 'category', data: d.map(x => x[0]), ...axis() }, series: [{ type: 'bar', data: d.map(x => x[1]), itemStyle: { color: css('--c4'), borderRadius: [0, 4, 4, 0] }, label: { show: true, position: 'right', color: css('--mute') } }] };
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
        html('completeness', '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>年份</th><th>消防署火災開放資料</th><th>消防署災情公告</th><th>新聞查證</th><th>司法資料</th></tr></thead><tbody>' +
          g.map(([a, b]) => `<tr><td class="num">${a}–${b}</td><td>${a >= 2013 && b <= 2024 ? '✓ 完整年度' : '—'}</td><td>${a >= 2018 ? '✓ 重大事件' : '—'}</td><td>${a >= 2010 ? '逐案（新竹市較完整）' : '尚未回溯'}</td><td>尚未收錄</td></tr>`).join('') + '</tbody></table></div>');
      },
      percapita() { csv.percapita = [['說明'], ['需要與事件年度一致的人口分母，尚未提供']]; html('percapita', '<p class="empty" style="margin:0">尚未提供：需要與事件年度一致的各縣市人口資料作為分母，且 2025 年後為不完整年度，目前不計算比率，避免誤導。</p>'); },
    };
    const draw = k => {
      const el = document.querySelector(`.chart[data-chart="${k}"]`); if (!el || !DEF[k]) return;
      const r = DEF[k](); if (!r) return;
      if (r.then) return r.then(o => paint(k, el, o));
      paint(k, el, r);
    };
    const paint = (k, el, opt) => {
      if (!window.echarts) { el.innerHTML = '<p class="empty">圖表元件載入失敗，可下載 CSV。</p>'; return; }
      el.innerHTML = ''; charts[k] && charts[k].dispose();
      charts[k] = echarts.init(el, null, { renderer: 'svg' }); charts[k].setOption(opt);
      el.setAttribute('role', 'img'); el.setAttribute('aria-label', el.closest('section').querySelector('h2').textContent + '（可下載 CSV 取得數值）');
    };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); draw(e.target.dataset.chart); } }), { rootMargin: '200px' });
    document.querySelectorAll('.chart').forEach(el => io.observe(el));
    addEventListener('resize', () => Object.values(charts).forEach(c => c.resize()));
    document.addEventListener('rm-theme', () => Object.keys(charts).forEach(draw));
    document.addEventListener('click', e => {
      const b = e.target.closest('.dl'); if (!b) return; const k = b.dataset.chart;
      Promise.resolve(csv[k] || DEF[k]()).then(() => {
      if (!csv[k]) return;
      const txt = '﻿' + csv[k].map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv' })); a.download = `riskmap-${k}-${RM.v}.csv`; document.body.appendChild(a); a.click(); a.remove();
      });
    });
  }).catch(err => { document.querySelectorAll('.chart').forEach(el => el.innerHTML = '<p class="empty">資料載入失敗，請重新整理。</p>'); console.error(err); });
})();
