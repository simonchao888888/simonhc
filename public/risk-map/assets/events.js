/* 事件資料庫 */
(function () {
  const RM = window.RM, F = RM.F, PER = 30;
  const list = document.getElementById('evList'), st = document.getElementById('evStatus'), pager = document.getElementById('evPager');
  const FEED = 'https://simonhc.com/feedback/?from=/risk-map/events/&event=';
  F.load().then(D => {
    const s = F.read(); let B;
    const render = () => {
      F.write(s);
      const L = D.rows.filter(r => F.match(r, s));
      if (!s.view) L.sort((a, b) => a.vr - b.vr || a.ord - b.ord);   // 全部：已確認住宅相關排最前面
      document.querySelectorAll('#vtabs [data-view]').forEach(b => b.setAttribute('aria-selected', String((s.view || '') === b.dataset.view)));
      const page = Math.max(1, Math.min(+s.page || 1, Math.ceil(L.length / PER) || 1));
      const cond = [];
      if (s.id) cond.push('單筆事件');
      if (s.city) cond.push(B.counties[s.city]?.name); if (s.district) cond.push(B.towns[s.district]?.name);
      if (s.q) cond.push(`「${s.q}」`); if (s.type) cond.push(RM.TYPE[s.type]); if (s.y0 || s.y1) cond.push(`${s.y0 || '不限'}–${s.y1 || '不限'} 年`);
      if (s.src) cond.push({ official: '消防署官方紀錄', registry: '實價登錄備註', news: '新聞查證', both: '官方＋新聞' }[s.src]); if (s.lvl) cond.push('等級 ' + s.lvl); if (s.rel) cond.push(RM.REL[s.rel]); if (s.view) cond.push(RM.VIEW[s.view]);
      st.innerHTML = `<b class="num">${RM.fmt(L.length)}</b> 筆符合條件${cond.length ? '（' + RM.esc(cond.filter(Boolean).join('、')) + '）' : ''}` + (s.id ? ` <button class="btn sm" type="button" id="showAll">顯示全部事件</button>` : '');
      const fc = document.getElementById('f-count'); if (fc) fc.textContent = cond.length ? `（已套用 ${cond.length} 項）` : '';
      const sa = document.getElementById('showAll'); sa && sa.addEventListener('click', () => { delete s.id; render(); });
      if (!L.length) {
        list.innerHTML = `<div class="empty"><b>目前資料庫尚未收錄符合條件的事件，不代表該房屋或區域從未發生事故。</b><br>實價登錄備註只涵蓋 2012 年以後有成交且有填寫的房屋；消防署資料只有 2013 年以後；單一來源的新聞事件只顯示到縣市。請同時向屋主索取建物現況確認書。</div>`;
        pager.innerHTML = ''; return;
      }
      list.innerHTML = L.slice((page - 1) * PER, page * PER).map(card).join('');
      const pages = Math.ceil(L.length / PER);
      pager.innerHTML = pages > 1 ? `<button class="btn sm" ${page <= 1 ? 'disabled' : ''} data-p="${page - 1}" type="button">上一頁</button><span style="align-self:center;font-size:14px" class="num">${page} / ${pages}</span><button class="btn sm" ${page >= pages ? 'disabled' : ''} data-p="${page + 1}" type="button">下一頁</button>` : '';
      if (s.id && L.length === 1) { const d = list.querySelector('details'); if (d) { d.open = true; loadSrc(d); } }
    };
    const card = r => {
      const dateNote = { day: '', month: '（月份）', year: '（僅知年份）', notice_date: '（公告日）', transaction_date: '（交易日）', unknown: '' }[r.dprec] || '';
      return `<article class="ev" id="${RM.esc(r.id)}"><div class="meta"><span class="badge lv${r.level}">${RM.LV[r.level]}</span><span>${RM.TYPE[r.type]}</span>
<span><svg class="ic sm" aria-hidden="true"><use href="#i-calendar"/></svg> ${RM.esc(r.date || '日期不明')}${dateNote}</span><span class="tag v-${r.view}">${RM.VIEW[r.view]}</span><span class="tag">${RM.SRC[r.src] || r.src}</span></div>
<div class="loc">${RM.esc(r.label)}</div><p>${RM.esc(r.summary)}</p>${r.caveat ? `<div class="cav">${RM.esc(r.caveat)}</div>` : ''}
<p style="font-size:12px;color:var(--mute);margin:4px 0">法律認定：未經法律認定。收錄紀錄不等於該房屋為凶宅。</p>
<details data-slug="${r.slug}" data-id="${RM.esc(r.id)}"><summary><svg class="ic sm" aria-hidden="true"><use href="#i-list"/></svg>來源（${r.nsrc}）</summary><div class="srcs"><div class="sk" style="height:40px"></div></div></details>
<div class="act"><a class="btn sm" href="${RM.link('event/' + encodeURIComponent(r.id) + '/')}"><svg class="ic sm" aria-hidden="true"><use href="#i-list"/></svg>證據卡</a><button class="btn sm" type="button" data-copy="${RM.esc(r.id)}"><svg class="ic sm" aria-hidden="true"><use href="#i-link"/></svg>複製連結</button>
<a class="btn sm" href="${RM.link('map/', r.district ? 'district=' + r.district : 'city=' + r.slug)}"><svg class="ic sm" aria-hidden="true"><use href="#i-map"/></svg>地圖上看</a>
<a class="btn sm" href="${FEED + encodeURIComponent(r.id)}"><svg class="ic sm" aria-hidden="true"><use href="#i-message-square-warning"/></svg>回報錯誤</a></div></article>`;
    };
    const loadSrc = d => {
      if (d.dataset.loaded) return; d.dataset.loaded = 1;
      RM.json('events/' + d.dataset.slug + '.json').then(evs => {
        const e = evs.find(x => x.event_id === d.dataset.id);
        d.querySelector('.srcs').innerHTML = e ? `<ul>${e.sources.map(s => `<li>${s.url ? `<a href="${RM.esc(s.url)}" target="_blank" rel="noopener">${RM.esc(s.publisher)}｜${RM.esc(s.title)}</a>` : RM.esc(s.publisher + '｜' + s.title)}${s.date ? ` <small>${RM.esc(s.date)}</small>` : ''}</li>`).join('')}</ul>
<p style="font-size:12px;color:var(--mute);margin:0">住宅關聯性：${RM.REL[e.residential_relevance]}｜定位精度：${{ address: '門牌或地號', road: '路段', landmark: '地標', district: '鄉鎮市區', city: '縣市' }[e.location_precision]}｜最後查證：${RM.esc(e.last_verified_at)}</p>` : '<p>找不到來源資料。</p>';
      }).catch(() => { d.querySelector('.srcs').innerHTML = '<p>來源載入失敗，請重新整理。</p>'; delete d.dataset.loaded; });
    };
    list.addEventListener('toggle', e => { if (e.target.tagName === 'DETAILS' && e.target.open) loadSrc(e.target); }, true);
    list.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) RM.copy(F.url({ id: b.dataset.copy }), b); });
    pager.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { s.page = b.dataset.p; render(); window.scrollTo({ top: list.offsetTop - 120 }); } });
    B = F.bind('f-', s, D, render);
    document.getElementById('vtabs').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) { s.view = b.dataset.view; delete s.id; s.page = ''; render(); } });
    document.getElementById('f-reset').addEventListener('click', () => { Object.keys(s).forEach(k => delete s[k]); B.sync(); render(); });
    document.getElementById('f-share').addEventListener('click', e => RM.copy(location.href, e.currentTarget));
    window.addEventListener('popstate', () => { Object.keys(s).forEach(k => delete s[k]); Object.assign(s, F.read()); B.sync(); render(); });
    render();
  }).catch(err => { st.innerHTML = '<div class="note"><b>資料載入失敗：</b>請稍後重新整理頁面。</div>'; list.innerHTML = ''; console.error(err); });
})();
