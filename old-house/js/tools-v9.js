/* V9 互動：健診規則、資產試算（NPV）、搜尋、潛力基地清冊、補助梯次切換、地圖。全部為確定性規則，不送出個資。 */
(function () {
  const D = window.SITE, $ = id => document.getElementById(id), esc = window.esc;
  const tag = (st, t) => window.TAGST(st, t);
  const cty = id => D.counties.find(c => c.id === id);
  const link = (k) => { const s = D.src[k]; return s ? `<a class="link" href="${s.u}" target="_blank" rel="noopener">${esc(s.t)}</a>` : ''; };

  /* ---------- 健診規則 ---------- */
  window.healthRules = function (a) {
    const old = a.age === '30' || a.age === '40', unk = a.age === '?', extType = a.type === 'apt' || a.type === 'house';
    const plans = [], todo = [], res = ['twur'], warn = [];
    if (a.cond.includes('crack')) { warn.push('你勾選了「鋼筋外露、明顯裂縫或傾斜」：請優先由合格建築師或結構、土木技師鑑定，不應只靠裝修處理。'); res.push('ncree'); todo.push('委託專業人員做結構安全評估或耐震初評'); }
    if (extType && (old || unk)) plans.push(['老宅延壽（整建維護）', `${a.type === 'apt' ? '公寓共用部分（外牆、屋頂防水、管線、樓梯間）' : '透天立面、屋頂防水與外部管線'}可評估補助。第一梯次多數已截止，第二梯次預估 116 年 1–5 月陸續公告，金額以公告為準。`, 'subsidies']);
    if (extType && a.age && !old && !unk) plans.push(['一般修繕', '屋齡未滿 30 年，不在老宅延壽範圍；可依屋況安排修繕。', 'renovation']);
    if (a.type === 'mid' || a.type === 'tower') plans.push(['大樓或華廈修繕', '老宅延壽只適用 4–6 層公寓與 6 層以下透天；大樓修繕依公寓大廈管理條例由管委會規劃。', 'academy']);
    if (a.type === 'lowapt') plans.push(['3 層以下公寓', '不在老宅延壽「4–6 層公寓」範圍，透天需整棟住宅才符合；建議洽地方政府確認其他補助。', 'renovation']);
    if (a.type === 'apt' && a.elev === 'n' && (a.cond.includes('stairs') || a.goal.includes('live'))) plans.push(['增設電梯', '公寓共用部分項目（第一梯次每棟上限 400 萬元、65% 為限），需取得 100% 區分所有權人同意。', 'seo-elevator']);
    if (a.goal.includes('live') || a.cond.includes('stairs')) plans.push(['高齡友善與無障礙', '扶手、防滑、高低差、防墜；第一梯次室內每戶上限 20 萬元，長者或弱勢 30 萬元（須先完成共用部分項目）。', 'subsidies']);
    if (a.goal.includes('rent')) plans.push(['出租或出售型翻新', '以回收年限與淨現值檢驗預算，避免過度裝修。', 'calc']);
    if (a.goal.includes('rebuild')) { plans.push(['重建、都更或合建研究', '先查土地使用分區、基地面積、權屬與建物合法性；危老原則需全體同意。', 'academy']); todo.push('查詢土地使用分區、地籍面積與所有權人數');
      if (a.county === '新竹市' && a.type === 'apt' && a.elev === 'n') plans.push(['對照新竹潛力基地研究', '新竹市東、北、香山區的五層以下無電梯公寓，可對照研究清冊條件。', 'radar']); }
    if (a.cond.includes('leak') || a.cond.includes('pipe') || a.cond.includes('tile')) todo.push('請專業人員檢查漏水、管線或外牆磁磚的原因與範圍');
    if (unk) todo.push('以使用執照或建物謄本確認建築完成日期（屋齡）');
    if (extType) todo.push('確認是否有使用執照或合法房屋證明；違建部分不補助');
    if (a.type === 'apt') todo.push('了解鄰居意願：公寓共用部分修繕需全體區分所有權人同意');
    if (!plans.length) plans.push(['先釐清需求', '目前資訊不足以判斷方向，建議先做屋況檢查。', 'renovation']);
    const c = cty(D.counties.find(x => x.name === a.county)?.id || '');
    return { plans, todo: [...new Set(todo)], res: [...new Set(res)], warn, county: c };
  };
  function healthOut(a) {
    const r = window.healthRules(a);
    return `<div class="result" style="margin-top:22px">${r.warn.map(w => `<div class="alert bad">${w}</div>`).join('')}
      <h3>初步方向</h3><ul class="small" style="padding-left:1.2em">${r.plans.map(([t, d, h]) => `<li><strong>${t}</strong>：${d} <a class="link" href="#${h}">了解 →</a></li>`).join('')}</ul>
      <h3 style="margin-top:14px">待查事項</h3><ul class="small" style="padding-left:1.2em">${r.todo.map(t => `<li>${t}</li>`).join('') || '<li>無</li>'}</ul>
      <h3 style="margin-top:14px">官方資源</h3><ul class="small" style="padding-left:1.2em">${r.res.map(k => `<li>${link(k)}</li>`).join('')}${r.county && r.county.site ? `<li><a class="link" href="${r.county.site[1]}" target="_blank" rel="noopener">${r.county.site[0]}</a></li>` : ''}${r.county ? `<li><a class="link" href="#county-${r.county.id}">${r.county.name}的受理狀態</a></li>` : ''}</ul>
      <p class="note">此為依公開規則產生的初步方向，不是專業鑑定，也不代表補助或都更會核准。</p>
      <p style="margin-top:14px">想請專人協助？結果之後才需要留資料：<a class="btn" href="#interest" id="hcToLead">自願登記需求</a></p></div>`;
  }

  /* ---------- NPV ---------- */
  window.npv = function (x) {
    const sc = { 保守: { k: 0.9, c: 1.15, v: 1, w: 3 }, 基準: { k: 1, c: 1, v: 0, w: 0 }, 樂觀: { k: 1.05, c: 0.95, v: 0, w: -1 } }, out = {};
    for (const [n, s] of Object.entries(sc)) {
      const r = x.rate / 100, N = Math.max(1, Math.round(x.years)), vac = Math.min(12, x.vac + s.v), W = Math.max(1, Math.round(x.wait + s.w));
      const cf = (m, t) => m * s.k * (12 - vac) * Math.pow(1 + x.g / 100, t - 1) - x.hold;
      const pv = (v, t) => v / Math.pow(1 + r, t);
      let A = 0, B = -(x.cost * s.c - x.sub) * 1e4, Dv = 0;
      for (let t = 1; t <= N; t++) { A += pv(cf(x.rent, t), t); B += pv(cf(x.rent2, t), t); }
      A += pv(x.value * 1e4, N); B += pv(x.value * 1e4, N);
      for (let t = 1; t <= W; t++) Dv += pv(cf(x.rent, t), t);
      Dv = x.after > 0 ? Dv + pv(x.after * 1e4, W) : null;
      out[n] = { A, B, C: x.value * 1e4, D: Dv, W };
    }
    return out;
  };
  function npvTable(o) {
    const f = v => v == null ? '<span class="tag unknown">未填分回價值</span>' : (v / 1e4).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' 萬';
    const rows = [['A 維持現況出租', 'A'], ['B 翻新後出租', 'B'], ['C 現在出售', 'C'], ['D 等待都更／合建', 'D']];
    return `<div class="scroll calc-out"><table class="cards"><thead><tr><th>選項（淨現值）</th>${Object.keys(o).map(k => `<th class="n">${k}</th>`).join('')}</tr></thead><tbody>${rows.map(([t, k]) => `<tr><td data-l="選項">${t}</td>${Object.entries(o).map(([n, v]) => `<td class="n" data-l="${n}">${f(v[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="note">D 的等待年數：保守 ${o['保守'].W} 年、基準 ${o['基準'].W} 年、樂觀 ${o['樂觀'].W} 年。結果只反映你輸入的假設，不承諾收益。</p>`;
  }

  /* ---------- 地圖 ---------- */
  function bindMap(boxId, panelId, round, opts = {}) {
    const box = $(boxId); if (!box) return;
    box.innerHTML = window.mapHTML(boxId + 'Svg', round);
    const pick = id => { const c = cty(id); if (!c) return; box.querySelectorAll('path.cty').forEach(p => p.classList.toggle('sel', p.dataset.id === id)); document.querySelectorAll('[data-city]').forEach(b => b.setAttribute('aria-pressed', b.dataset.city === id)); $(panelId).innerHTML = window.countyPanel(c); track('map_county_click', { county: c.id }); };
    box.querySelectorAll('path.cty').forEach(p => { p.addEventListener('click', () => pick(p.dataset.id)); p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p.dataset.id); } }); });
    document.querySelectorAll('[data-city]').forEach(b => b.onclick = () => pick(b.dataset.city));
    if (opts.initial) pick(opts.initial);
    return pick;
  }

  /* ---------- 基地清冊 ---------- */
  async function loadSites() {
    const rows = await Store.sites();
    window.SITES_CACHE = rows; return rows;
  }
  function siteTable(rows) {
    const d = $('sf_d').value, a = +$('sf_a').value, y = $('sf_y').value, v = $('sf_v').value;
    const L = D.sortSites(rows.filter(r => (!d || (d === '?' ? !r.district : r.district === d)) && (!a || (r.eval.sort_ping != null && r.eval.sort_ping >= a)) && (!y || (y === '?' ? r.eval.age == null : r.eval.age != null && r.eval.age >= 30)) && (!v || r.verification === v)));
    const res = { 符合研究條件: 'open', 不符合: 'bad', 資料不足: 'unknown' };
    return `<p class="note">${L.length} 筆，面積降冪、未知置底</p><div class="scroll"><table class="cards"><thead><tr><th>社區</th><th class="n">基地面積（坪）</th><th class="n">屋齡</th><th class="n">樓層</th><th>電梯</th><th>查證</th><th>判定</th></tr></thead><tbody>
      ${L.map(r => `<tr><td data-l="社區"><a class="link" href="#site-${esc(r.id)}">${esc(r.name)}</a><br><span class="note">${esc(r.district || '行政區待查')}</span></td>
        <td class="n" data-l="基地面積">${r.eval.ping != null ? r.eval.ping.toLocaleString() : r.reported_area_ping != null ? `${r.reported_area_ping.toLocaleString()}<br><span class="note">報載・待核</span>` : '待查'}</td>
        <td class="n" data-l="屋齡">${r.eval.age != null ? r.eval.age + ' 年' : '待查'}</td><td class="n" data-l="樓層">${r.floors_max != null ? r.floors_max : '待查'}</td><td data-l="電梯">${esc(r.elevator || '未知')}</td>
        <td data-l="查證">${tag(r.verification === '已核實' ? 'open' : 'unknown', esc(r.verification))}</td><td data-l="判定">${tag(res[r.eval.result], r.eval.result)}</td></tr>`).join('') || '<tr><td colspan="7">沒有符合篩選的資料。可放寬條件，或<a class="link" href="#community-renewal">登記你的社區</a>。</td></tr>'}</tbody></table></div>`;
  }

  /* ---------- 搜尋 ---------- */
  function search(q) {
    q = q.trim().replace(/臺/g, '台'); if (!q) return '';
    const res = [];
    D.counties.forEach(c => { if (c.name.includes(q) || q.includes(c.name) || q.includes(c.name.slice(0, 2))) res.push(['縣市', c.name, '#county-' + c.id, D.stLabel[c.r2] + '（第二梯次）']); });
    Object.entries(window.TOWNS || {}).forEach(([cn, towns]) => towns.forEach(t => { if (q.includes(t) || (t.length > 1 && t.includes(q))) { const c = D.counties.find(x => x.name === cn.replace(/臺/g, '台')); if (c) res.push(['行政區', cn + t, '#county-' + c.id, '行政區層級資料尚未接入，顯示縣市資訊']); } }));
    (window.SITES_CACHE || D.sitesSeed).forEach(s => { if (s.name.includes(q) || q.includes(s.name)) res.push(['研究社區', s.name, '#site-' + s.id, s.verification]); });
    const uniq = [...new Map(res.map(r => [r[2] + r[1], r])).values()].slice(0, 30);
    track('address_search', { matched: uniq.length ? 'yes' : 'none' });
    if (!uniq.length) return `<div class="alert"><strong>查無「${esc(q)}」</strong><br>本站目前只收錄縣市、行政區與新竹潛力基地研究清冊中的社區，沒有門牌層級報告。你可以：<a class="link" href="#interest" data-prefill="${esc(q)}">登記需求，由專人查詢</a>、<a class="link" href="#urban">看 22 縣市地圖</a> 或 <a class="link" href="#radar">看研究清冊</a>。</div>`;
    return `<div class="scroll"><table class="cards"><thead><tr><th>類型</th><th>名稱</th><th>狀態</th></tr></thead><tbody>${uniq.map(([k, n, h, s]) => `<tr><td data-l="類型">${k}</td><td data-l="名稱"><a class="link" href="${h}">${esc(n)}</a></td><td data-l="狀態" class="small">${esc(s)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  /* ---------- 綁定 ---------- */
  window.bindV9 = function (route) {
    if ($('homeMapBox')) bindMap('homeMapBox', 'homePanel', 'r2', { initial: 'O' });
    if ($('bigMap')) {
      let round = 'r2';
      const draw = (init) => { bindMap('bigMap', 'cpanel', round, { initial: init });
        $('clist').innerHTML = D.counties.map(c => `<li><button type="button" data-cl="${c.id}"><span>${c.name}</span><span>${tag(c[round])}</span></button></li>`).join('');
        document.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => { const p = document.querySelector(`#bigMap path[data-id="${b.dataset.cl}"]`); p && p.dispatchEvent(new Event('click')); $('cpanel').scrollIntoView({ block: 'nearest' }); }); };
      draw(sessionStorage.getItem('mapPick') || null); sessionStorage.removeItem('mapPick');
      document.querySelectorAll('[data-round]').forEach(b => b.onclick = () => { round = b.dataset.round; document.querySelectorAll('[data-round]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
      document.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { $('bigMapGrid').dataset.view = b.dataset.v; document.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    }
    if ($('quickHealth')) $('quickHealth').onsubmit = e => { e.preventDefault(); const n = $('qh_need').value, age = $('qh_age').value;
      const msg = { leak: '先確認屋況與所在地修繕補助規定，再比較工程方案。', access: '公寓可研究增設電梯或室內無障礙改善；第二梯次補助以公告為準。', struct: '優先由合格建築師或結構技師評估，不應只靠裝修。', rebuild: '先查土地分區、基地、權屬及重建條件。' }[n];
      $('qhOut').innerHTML = `<div class="result"><strong>初步方向</strong><p style="margin:6px 0 8px">${msg}${age === 'u' && n !== 'struct' ? '屋齡未滿 30 年不在老宅延壽範圍。' : ''}</p><p class="note">依公開規則產生，非專業鑑定或補助核准。</p><a class="link" href="#health">完整健診（含待查事項與官方資源）→</a></div>`; track('complete_assessment', { tool: 'quick' }); };
    if ($('hcF')) { track('start_assessment', { tool: 'health' }); $('hcF').onsubmit = e => { e.preventDefault();
      const a = { type: $('hc_type').value, county: $('hc_county').value, age: $('hc_age').value, elev: $('hc_elev').value, cond: [...document.querySelectorAll('input[name=hc_cond]:checked')].map(x => x.value), goal: [...document.querySelectorAll('input[name=hc_goal]:checked')].map(x => x.value) };
      if (!a.type || !a.county || !a.age) { $('hcErr').textContent = '請選擇住宅類型、縣市與屋齡。'; return; } $('hcErr').textContent = '';
      $('hcOut').innerHTML = healthOut(a); $('hcOut').focus(); track('complete_assessment', { tool: 'health' });
      const map = { apt: '公寓（4–6 層）', lowapt: '公寓（3 層以下）', house: '透天', mid: '華廈（7–10 層）', tower: '大樓（11 層以上）' }, ages = { u20: '未滿 20 年', 20: '20–29 年', 30: '30–39 年', 40: '40–49 年', '?': '不確定' };
      $('hcToLead').onclick = () => { try { sessionStorage.setItem('prefillHealth', JSON.stringify({ county: a.county, htype: map[a.type], age: ages[a.age], elevator: a.elev === 'n' ? '無' : a.elev === 'y' ? '有' : '' })); } catch (x) {} }; }; }
    if ($('npvF')) { const run = () => { const n = id => Math.max(0, parseFloat($(id).value) || 0);
      const x = { value: n('n_value'), rent: n('n_rent'), cost: n('n_cost'), sub: n('n_sub'), rent2: n('n_rent2'), hold: n('n_hold'), years: n('n_years') || 1, rate: n('n_rate'), g: n('n_g'), vac: n('n_vac'), wait: n('n_wait') || 1, after: n('n_after') };
      $('npvOut').innerHTML = npvTable(window.npv(x)); }; $('npvF').addEventListener('input', run); run(); track('start_assessment', { tool: 'calc' }); }
    if ($('srchF')) $('srchF').onsubmit = e => { e.preventDefault(); $('srchOut').innerHTML = search($('srchQ').value); };
    if ($('siteTable')) { const draw = rows => { $('siteTable').innerHTML = siteTable(rows); };
      loadSites().then(rows => { draw(rows); ['sf_d', 'sf_a', 'sf_y', 'sf_v'].forEach(id => $(id).onchange = () => draw(rows)); }).catch(() => { $('siteTable').innerHTML = '<div class="alert bad">清冊讀取失敗，請重新整理再試。</div>'; }); }
    if (/^site-/.test(route) && !window.SITES_CACHE) loadSites().then(() => { if (('#' + route) === location.hash || location.pathname.includes(route)) window.rerender && window.rerender(); }).catch(() => {});
    document.querySelectorAll('[data-pol]').forEach(b => b.onclick = () => { $('polBox').innerHTML = window.policyBlock(D.policies.find(p => p.id === b.dataset.pol)); document.querySelectorAll('[data-pol]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  };
})();
