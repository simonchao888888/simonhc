/* V9 頁面：首頁依 UI_REFERENCE.html 區塊順序；子頁統一麵包屑、H1、摘要、資料日期、來源、單一主要 CTA。 */
(function () {
  const D = window.SITE, IMG = window.IMG || {}, R = window.ROUTES = {};
  const AB = /\/old-house\//.test(location.pathname) ? '/old-house/' : '';
  const esc = window.esc;
  const S = id => { const s = D.src[id]; return s ? `<a href="${s.u}" target="_blank" rel="noopener">${esc(s.org)}${s.date ? '・' + s.date : ''}</a>` : ''; };
  const src = (...ids) => ids.filter(Boolean).length ? `<p class="src">來源：${ids.filter(Boolean).map(S).join('；')}　查核 ${D.checkedAt}</p>` : '';
  const cty = id => D.counties.find(c => c.id === id);
  const tag = (st, txt) => `<span class="tag ${st}">${txt || D.stLabel[st]}</span>`;
  window.SRC = src; window.TAGST = tag;

  /* 照片：WebP srcset、固定比例避免 CLS、首屏 eager 其餘 lazy；附作者與授權 */
  function pic(k, o = {}) {
    const m = IMG[k]; if (!m) return '';
    const set = m.widths.map(w => `${AB}${m.file}-${w}.webp ${w}w`).join(', ');
    const mid = m.widths.find(w => w >= 900) || m.widths[m.widths.length - 1];
    return `<figure${o.fig ? ` class="${o.fig}"` : ''}><div class="pic ${o.r || 'r43'}"${m.color ? ` style="background:${m.color}"` : ''}><img src="${AB}${m.file}-${mid}.webp" srcset="${set}" sizes="${o.sizes || '(max-width: 900px) 100vw, 50vw'}" width="${m.w}" height="${m.h}" alt="${esc(m.alt)}" style="object-position:${m.pos}" ${o.eager ? 'fetchpriority="high" loading="eager"' : 'loading="lazy"'} decoding="async"></div>${o.nocap ? '' : `<figcaption>${esc(m.alt.replace(/（.*?）/, ''))}・攝影 ${esc(m.author.slice(0, 40))}／<a href="${m.page}" target="_blank" rel="noopener">${esc(m.license)}</a></figcaption>`}</figure>`;
  }
  window.PIC = pic;
  /* 子頁標頭 */
  function PHEAD(t, sum, crumb, meta) {
    return `<section class="phead"><div class="wrap"><nav class="crumb" aria-label="麵包屑"><a href="#">首頁</a>${crumb ? ' ／ ' + crumb : ''}</nav><h1>${t}</h1>${sum ? `<p class="sum">${sum}</p>` : ''}${meta ? `<div class="meta">${meta}</div>` : ''}</div></section>`;
  }
  window.PHEAD = PHEAD;
  const DISCLAIM = `<div class="alert">本站<strong>不是政府官方申請平台</strong>。在本站登記不等於提出補助申請，也不是法定都更同意書；補助與都更不保證核准。</div>`;
  window.DISCLAIM = DISCLAIM;
  const aside = (t, d, href, label) => `<aside class="aside"><div class="panel"><h3>${t}</h3><p class="small">${d}</p><a class="btn" style="width:100%" href="#${href}">${label}</a></div></aside>`;

  /* ---------- 地圖元件（內政部縣市界線，真實投影） ---------- */
  window.mapHTML = (id, round, opts = {}) => {
    const M = window.TW_MAP, st = Object.fromEntries(D.counties.map(c => [c.id, c]));
    const label = M.counties.filter(c => D.metro.includes(c.id)).map(c => `<text x="${c.cx}" y="${c.cy}" text-anchor="middle">${st[c.id].name.replace(/[市縣]$/, '')}</text>`).join('');
    return `<svg id="${id}" viewBox="0 0 600 800" role="group" aria-label="台灣 22 縣市行政區地圖，${round === 'r1' ? '2026 第一梯次' : '2027 第二梯次'}受理狀態"><defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#F1E3CF"/><line x1="0" y1="0" x2="0" y2="7" stroke="#B9935A" stroke-width="2"/></pattern></defs>${M.counties.map(c => { const s = st[c.id], v = s[round]; return `<path class="cty st-${v}" d="${c.d}" data-id="${c.id}" tabindex="${opts.static ? -1 : 0}" role="button" aria-label="${s.name}：${D.stLabel[v]}"><title>${s.name}｜${D.stLabel[v]}</title></path>`; }).join('')}${M.comp ? `<path class="comp" d="${M.comp}"/>` : ''}${label}</svg>`;
  };
  const legend = `<div class="legend" aria-label="圖例"><span><i style="background:#CFE3D6"></i>受理中</span><span><i style="background:#E4DCCB"></i>待公告</span><span><i style="background:url(#hatch);background:repeating-linear-gradient(45deg,#F1E3CF 0 3px,#B9935A 3px 5px)"></i>已截止</span><span><i style="background:#EEEDE6"></i>未知（未填零）</span><span><i style="background:#142C3D"></i>目前選取</span></div>`;
  window.MAP_LEGEND = legend;
  window.countyPanel = (c, round) => `<span class="eyebrow">${D.metro.includes(c.id) ? '七大都會' : '縣市'}</span><h3 style="font-size:26px;margin:6px 0 4px">${c.name}</h3>
    <dl class="kv"><dt>2026 第一梯次</dt><dd>${tag(c.r1)}<br><span class="small">${esc(c.note)}</span></dd>
    <dt>2027 第二梯次</dt><dd>${tag(c.r2)}<br><span class="small">${c.r2 === 'pending' ? '內政部預估 116 年 1–5 月陸續公告；尚未取得本縣市公告。' : '開辦狀況待查證。'}</span></dd>
    <dt>已公開受理件數</dt><dd>${c.cases != null ? `${c.cases} 件（${c.casesAt}，第一梯次）` : '<span class="tag unknown">待查</span>'}</dd>
    <dt>都更／危老／社宅案件</dt><dd><span class="tag unknown">尚未接入官方資料</span></dd>
    <dt>資料覆蓋</dt><dd class="small">${c.cases != null ? '受理狀態＋第一梯次件數' : '僅受理狀態'}；不是完整普查</dd>
    <dt>來源</dt><dd class="src" style="margin:0">${S(c.src)}；${S('moi1022')}</dd></dl>
    <a class="link" href="#county-${c.id}">看${c.name}詳細資料 →</a>`;

  /* ================= 首頁 ================= */
  R.home = () => {
    const rows = D.sortSites(D.sitesSeed.map(x => Object.assign({}, x, { eval: D.evaluate(x) }))).slice(0, 7);
    return `
  <div class="wrap"><section class="hero" aria-labelledby="h-hero">
    <div><span class="eyebrow">老屋再生・都市更新・資產活化</span>
      <h1 id="h-hero">老屋新生，<br>價值再造。</h1>
      <p class="lead">從政府老宅延壽補助、住宅翻新，到都市更新與資產活化，陪你找到老屋的下一步。</p>
      <div class="acts"><a class="btn" href="#health" data-ev="start_assessment">免費評估我的老屋 →</a><a class="btn line" href="#subsidies">查詢政府補助</a></div>
      <p class="note">先了解方向，再決定是否登記諮詢。本站非政府申請平台。</p></div>
    ${pic('hero', { eager: true, r: '', sizes: '(max-width: 900px) 100vw, 640px' })}
  </section>

  <section class="focus" aria-labelledby="h-focus"><div><span class="eyebrow">近期政策焦點</span><h3 id="h-focus">老宅延壽：第二梯次待公告，現在可以先準備</h3><p>內政部預估 116 年 1–5 月由各縣市陸續公告第二梯次。可先完成耐震評估、取得鄰居共識。金額與資格以公告為準。</p>${src('moi1022')}</div><a class="btn" href="#extension-interest">登記政策通知</a></section>

  <section class="sec" aria-labelledby="h-svc"><div class="head"><div><span class="eyebrow">六大服務</span><h2 id="h-svc">老屋的未來，不只一條路。</h2><p>先看懂不同方案的成本、時間及風險。</p></div></div>
    <div class="services">${D.services6.map(s => `<a class="service" href="#${s.href}">${pic(s.img, { r: '', nocap: true, sizes: '(max-width: 900px) 50vw, 400px' })}<h3>${s.t}</h3><p>${s.d}</p><span class="link">探索服務 →</span></a>`).join('')}</div>
    <p class="note" style="margin-top:18px">服務圖片皆為開放授權情境照片，非 Simon HC 施工實績；作者與授權見<a href="#sources">資料與圖片來源</a>。</p></section>

  <section class="sec" aria-labelledby="h-health"><span class="eyebrow">免費初步評估</span><h2 id="h-health">我的老屋，適合怎麼改善？</h2>
    <ol class="steps"><li><h3>了解住宅條件</h3><p>所在地、屋齡、住宅類型</p></li><li><h3>選擇實際需求</h3><p>修繕、居住改善或重建</p></li><li><h3>取得初步方向</h3><p>不留個資也能看結果</p></li></ol>
    <div class="panel" style="max-width:720px"><form id="quickHealth"><div class="g2"><label class="f"><span>屋齡</span><select id="qh_age"><option value="30">30 年以上</option><option value="u">未滿 30 年</option><option value="?">不清楚</option></select></label>
      <label class="f"><span>最想解決的問題</span><select id="qh_need"><option value="leak">漏水、管線或外牆</option><option value="access">上下樓不便</option><option value="struct">疑似結構安全問題</option><option value="rebuild">重建與資產活化</option></select></label></div>
      <button class="btn" type="submit">查看初步方向</button></form><div id="qhOut" aria-live="polite"></div>
      <p class="note" style="margin-top:12px">想要更完整的結果？<a href="#health">完整版老屋健診</a>（約 1 分鐘，不需留資料）。</p></div></section>

  <section class="sec" aria-labelledby="h-region"><span class="eyebrow">七大都會情報</span><h2 id="h-region">從所在地，了解政策與城市更新。</h2>
    <p>地圖使用內政部縣市界線圖資。目前顯示老宅延壽第二梯次狀態；所有縣市均可點選，未取得資料的項目標示「待查」，不填零。</p>
    <div class="mapgrid" data-view="map" id="homeMap"><div class="mapcol"><div class="mapbox" id="homeMapBox"></div>${legend}</div>
      <div><div class="cities" role="group" aria-label="七大都會快捷">${D.metro.map(id => `<button type="button" data-city="${id}" aria-pressed="${id === 'O'}">${cty(id).name}</button>`).join('')}</div><div class="panel" id="homePanel" aria-live="polite">${countyPanel(cty('O'))}</div></div></div>
    <p style="margin-top:16px"><a class="link" href="#urban">完整都更情報與 22 縣市清單 →</a></p></section>

  <section class="sec" aria-labelledby="h-radar"><span class="eyebrow">新竹深度研究</span><h2 id="h-radar">潛力老公寓基地雷達</h2>
    <p>新竹市東區、北區、香山區；300 坪以上、30 年以上、五層以下無電梯公寓，不限戶數。以下為<strong>待核研究樣本</strong>，依報載基地面積排序。</p>
    <div class="scroll"><table class="cards"><thead><tr><th>社區</th><th class="n">報載基地（坪）</th><th>查證狀態</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td data-l="社區"><a class="link" href="#site-${r.id}">${esc(r.name)}</a><br><span class="note">${esc(r.district || '行政區待查')}</span></td><td class="n" data-l="報載基地">${r.reported_area_ping != null ? r.reported_area_ping.toLocaleString() : '待查'}</td><td data-l="查證狀態">${tag('unknown', esc(r.verification))}</td></tr>`).join('')}</tbody></table></div>
    <p class="note" style="margin-top:10px">${D.sitesNote}</p><p><a class="link" href="#radar">完整基地清冊、篩選與條件判定 →</a></p></section>

  <section class="sec" aria-labelledby="h-plan"><div class="split mid">${pic('improve', { r: 'r32' })}<div><span class="eyebrow">改善方案</span><h2 id="h-plan">讓老屋更好住，也更好使用。</h2>
    <p>自住型、出租型、出售型翻新，依不同目的規劃。取得屋主與施工團隊授權前，本站不展示施工實績。</p>
    <ul class="prose" style="padding:0;list-style:none;margin:0 0 16px">${D.plans.map(p => `<li style="padding:10px 0;border-bottom:1px solid var(--line)"><strong style="color:var(--ink)">${p.t}</strong>　<span class="small">${p.d}</span></li>`).join('')}</ul>
    <a class="btn line" href="#renovation">了解翻新服務</a></div></div></section>

  <section class="sec" aria-labelledby="h-about"><div class="split mid"><div><span class="eyebrow">關於 Simon HC</span><h2 id="h-about">從老屋實務出發，研究資產的下一步。</h2>
    <p>創辦人 Simon 哥 2010 年開始投資、2025 年起全職，累積真實房產交易 250 間以上，專注中古屋買賣、整修轉售與出租；另有 17 年科技產業專案業務經驗。交易件數不等於施工件數，工程由合格專業團隊執行。</p>
    <p class="small">座右銘：看懂價差，先算風險。</p><a class="link" href="#about">關於我們與資料原則 →</a></div>
    <figure><div class="pic" style="max-width:360px;aspect-ratio:5/6"><img src="${AB}img/founder-800.webp" width="800" height="960" alt="Simon HC 創辦人 Simon 哥" loading="lazy" decoding="async" onerror="this.closest('figure').remove()"></div><figcaption>創辦人照片：Simon HC 自有</figcaption></figure></div></section>

  <section class="dark" aria-labelledby="h-int"><span class="eyebrow">免費意願登記</span><h2 id="h-int">你家的老房子，也有機會重新變好。</h2><p>登記政策通知或住宅改善需求。非正式補助申請。</p>
    <div class="panel" id="wiz" data-landing="home"></div></section></div>`;
  };

  /* ================= 老宅延壽 ================= */
  const pol = id => D.policies.find(p => p.id === id);
  function policyBlock(p) {
    const docs = p.docs.map(k => `<li><a href="${D.src[k].u}" target="_blank" rel="noopener">${esc(D.src[k].t)}</a> <span class="note">${esc(D.src[k].org)}${D.src[k].date ? '・' + D.src[k].date : ''}</span></li>`).join('');
    return `<article class="panel" id="pol-${p.id}" style="margin-bottom:22px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><h3>${p.name}</h3>${tag(p.status)}</div>
      <p class="small" style="margin-top:8px">${p.statusNote}</p>
      <dl class="kv"><dt>主管機關</dt><dd>${p.authority}</dd><dt>公告日</dt><dd>${p.announced || '<span class="tag unknown">尚未公告</span>'}</dd><dt>適用期間</dt><dd>${p.period}</dd><dt>最後成功確認</dt><dd>${p.confirmed}</dd>
      <dt>資格</dt><dd><ul style="margin:0;padding-left:1.2em">${p.eligibility.map(x => `<li>${x}</li>`).join('')}</ul></dd></dl>
      ${p.items.length ? `<h4 style="margin:18px 0 8px">補助項目與上限</h4><div class="scroll"><table class="cards"><thead><tr><th>項目</th><th>計算單位</th><th>上限</th><th>來源</th></tr></thead><tbody>${p.items.map(([a, u, v, s]) => `<tr><td data-l="項目">${a}</td><td data-l="單位">${u}</td><td data-l="上限">${v}</td><td data-l="來源" class="src">${S(s)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="alert" style="margin-top:16px">${p.ratio ? p.ratio + '　' : ''}${p.self || ''}${p.total ? `<br>${p.total}` : ''}</div>
      <h4 style="margin:12px 0 8px">申請流程</h4><ol class="small" style="padding-left:1.3em;margin:0 0 12px">${p.steps.map(x => `<li>${x}</li>`).join('')}</ol>
      <p class="small"><strong>官方免費輔導：</strong>${p.help}</p>
      <h4 style="margin:12px 0 6px">官方原文與文件</h4><ul class="small" style="padding-left:1.2em;margin:0">${docs}</ul></article>`;
  }
  R.extension = () => PHEAD('老宅延壽專區', '不拆不建，先把安全與機能補回來。2026 第一梯次與 2027 第二梯次分開呈現；未確認的狀態不顯示為受理中。', '老宅延壽', `<span>最後確認 ${D.checkedAt}</span><span>主管機關：內政部國土管理署</span>`) + `
  <section class="sec tight"><div class="wrap layout"><div class="prose">${DISCLAIM}
    <div class="split" style="margin-bottom:28px">${pic('facade', { r: 'r32' })}<div><h2 style="margin-top:0">現在的狀態</h2><ul class="ticks"><li>2026 第一梯次：${tag('closed')} 多數縣市已截止</li><li>2027 第二梯次：${tag('pending')} 預估 116 年 1–5 月陸續公告</li><li>已開辦 ${D.policy.national.opened} 縣市、受理 ${D.policy.national.cases.toLocaleString()} 件（${D.policy.national.asOf}）</li></ul>${src('moi1022')}</div></div>
    <h2>你可以先做的三件事</h2><ol class="steps"><li><h3>免費健診</h3><p>不需留資料，先看可研究的方案與待查事項。</p><a class="link" href="#health">開始健診 →</a></li><li><h3>查補助與梯次</h3><p>第一、第二梯次分開，附官方原文。</p><a class="link" href="#subsidies">看補助版本 →</a></li><li><h3>登記第二梯次通知</h3><p>公告時以你同意的方式通知。</p><a class="link" href="#extension-interest">登記 →</a></li></ol>
    <h2>各縣市受理狀態</h2>
    <div class="scroll"><table class="cards"><thead><tr><th>縣市</th><th>2026 第一梯次</th><th>2027 第二梯次</th><th>說明</th></tr></thead><tbody>
    ${D.counties.map(c => `<tr><td data-l="縣市"><a class="link" href="#county-${c.id}">${c.name}</a></td><td data-l="第一梯次">${tag(c.r1)}</td><td data-l="第二梯次">${tag(c.r2)}</td><td data-l="說明" class="small">${esc(c.note)}<br><span class="src">${S(c.src)}</span></td></tr>`).join('')}</tbody></table></div>
    <p class="note">${D.roundNote.r1}<br>${D.roundNote.r2}</p>
    <h2>常見問題</h2>${D.policy.faq.map(([q, a]) => `<details style="border-bottom:1px solid var(--line);padding:14px 0"><summary style="cursor:pointer;font-weight:700;color:var(--ink);min-height:28px">${q}</summary><p style="margin-top:10px">${a}</p></details>`).join('')}
  </div>${aside('想等第二梯次？', '先登記，公告時收到通知與準備清單。', 'extension-interest', '老宅延壽意願登記')}</div></section>`;

  R.subsidies = () => PHEAD('政府補助版本', '每個梯次分開列出主管機關、官方原文、公告日、適用期間、資格、項目與上限、自籌與流程。無法核對的金額不顯示。', '<a href="#extension">老宅延壽</a>', `<span>最後確認 ${D.checkedAt}</span>`) + `
  <section class="sec tight"><div class="wrap layout"><div>${DISCLAIM}<div class="seg" role="group" aria-label="切換梯次">${D.policies.map((p, i) => `<button type="button" data-pol="${p.id}" aria-pressed="${i === 0}">${p.short}</button>`).join('')}</div>
    <div id="polBox">${policyBlock(D.policies[0])}</div><p class="note">補助核定與否由主管機關審查；本站整理僅供參考。</p></div>
    ${aside('不確定是否符合？', '先做 30 秒資格初步比對，不需留資料。', 'check', '資格初步比對')}</div></section>`;
  window.policyBlock = policyBlock;

  /* ================= 老屋健診（不需個資） ================= */
  R.health = () => PHEAD('免費老屋初步健診', '回答住宅類型、所在地、屋齡、屋況與需求，立即看到可研究的方案、待查事項與官方資源。不需登入、不需聯絡資料。', '<a href="#tools">研究工具</a>') + `
  <section class="sec tight"><div class="wrap layout"><div><div class="panel"><form id="hcF" novalidate>
    <div class="g2"><label class="f"><span>住宅類型</span><select id="hc_type"><option value="">請選擇</option><option value="apt">公寓（4–6 層）</option><option value="lowapt">公寓（3 層以下）</option><option value="house">透天（6 層以下）</option><option value="mid">華廈（7–10 層）</option><option value="tower">大樓（11 層以上）</option></select></label>
    <label class="f"><span>所在縣市</span><select id="hc_county"><option value="">請選擇</option>${D.counties.map(c => `<option>${c.name}</option>`).join('')}</select></label>
    <label class="f"><span>屋齡</span><select id="hc_age"><option value="">請選擇</option><option value="u20">未滿 20 年</option><option value="20">20–29 年</option><option value="30">30–39 年</option><option value="40">40 年以上</option><option value="?">不清楚</option></select></label>
    <label class="f"><span>有無電梯</span><select id="hc_elev"><option value="">請選擇</option><option value="n">無</option><option value="y">有</option></select></label></div>
    <fieldset style="border:0;padding:0;margin:0 0 14px"><legend style="font-weight:600;margin-bottom:8px">目前屋況（可複選）</legend><div class="chips">${[['leak', '漏水、壁癌'], ['tile', '外牆磁磚剝落'], ['pipe', '管線老舊'], ['crack', '鋼筋外露、明顯裂縫或傾斜'], ['stairs', '長者上下樓困難'], ['none', '沒有特別問題']].map(([v, t]) => `<label class="chip"><input type="checkbox" name="hc_cond" value="${v}">${t}</label>`).join('')}</div></fieldset>
    <fieldset style="border:0;padding:0;margin:0 0 14px"><legend style="font-weight:600;margin-bottom:8px">想達成的目標（可複選）</legend><div class="chips">${[['repair', '修繕延壽'], ['live', '居住改善、無障礙'], ['rent', '出租或出售'], ['rebuild', '重建、都更、合建'], ['subsidy', '了解補助']].map(([v, t]) => `<label class="chip"><input type="checkbox" name="hc_goal" value="${v}">${t}</label>`).join('')}</div></fieldset>
    <div id="hcErr" class="err" role="alert"></div><button class="btn" type="submit">看初步結果</button></form></div>
    <div id="hcOut" aria-live="polite" tabindex="-1"></div></div>
    <aside class="aside"><div class="panel"><h3>這是什麼？</h3><p class="small">依公開規則產生的初步方向，不是專業鑑定、不是補助核准。疑似結構問題請由合格建築師、結構或土木技師鑑定。</p>${src('moi0402', 'ncree')}</div></aside></div></section>`;

  /* ================= 翻新服務 ================= */
  R.renovation = () => PHEAD('翻新服務', '自住、出租、出售三種目的，預算放的地方不同。先看懂優先順序，再決定要不要找專業團隊。', '翻新服務') + `
  <section class="sec tight"><div class="wrap layout"><div class="prose">
    ${pic('renovation', { r: 'r169' })}
    <h2>三種改善方案</h2>${D.plans.map(p => `<h3 style="margin-top:22px">${p.t}</h3><p>${p.d}</p><ul class="ticks">${p.pts.map(x => `<li>${x}</li>`).join('')}</ul>`).join('')}
    <h2>預算通常花在哪裡</h2><p>市場報導常見老屋翻修行情約每坪 3–8 萬元，屋況差者更高；差距主要來自管線是否全面更新、防水與泥作、格局是否變動。</p><p>也有較新的公開報導把老屋全室翻新估得更高。想逐項試算，可以看<a href="/interior/old-apartment-renovation-budget/">老公寓翻新預算</a>。</p>${src('tvbs')}
    <ol class="steps four"><li><h3>屋況檢查</h3><p>結構、漏水、電力</p></li><li><h3>看不見的先做</h3><p>水電、防水、窗戶</p></li><li><h3>廚衛與收納</h3><p>每天會用到的地方</p></li><li><h3>表面裝修最後</h3><p>保留 10% 以上預備金</p></li></ol>
    <h2>公寓共用部分可評估補助</h2><p>外牆、屋頂防水、公共管線、樓梯間與電梯，可評估老宅延壽補助；室內安全優化每戶也有補助。<a class="link" href="#subsidies">看補助版本</a></p>
    <h2>真實案例</h2><div class="alert">本站目前沒有取得屋主與施工團隊書面授權的案例，因此不展示施工前後照片，也不以情境照片冒充實績。<a class="link" href="#cases">案例刊登原則</a></div>
  </div>${aside('預約翻新諮詢', '說明屋況與目的，我們協助整理需求與轉介合格團隊。', 'renovation-consultation', '登記翻新需求')}</div></section>`;

  /* ================= 都更情報 ================= */
  const CATS9 = [['公辦都更', 'public-ur'], ['民辦都更', 'private-ur'], ['自主都更', 'private-ur'], ['危老重建', 'dangerous-old'], ['整建維護（含老宅延壽）', 'extension'], ['社會住宅', 'social-housing'], ['建商公開合建', 'joint-dev'], ['公有土地與都市計畫', 'public-ur']];
  R.urban = () => PHEAD('都更情報', '全台 22 縣市可選，首頁重點為六都與新竹縣市。各類型案件資料尚未接入官方來源的部分，直接標示資料狀態，不宣稱完整普查。', '都更情報', `<span>最後確認 ${D.checkedAt}</span>`) + `
  <section class="sec tight"><div class="wrap">
    <div class="seg" role="group" aria-label="梯次"><button type="button" data-round="r2" aria-pressed="true">2027 第二梯次</button><button type="button" data-round="r1" aria-pressed="false">2026 第一梯次</button></div>
    <div class="seg mapview-tabs" role="group" aria-label="切換檢視"><button type="button" data-v="list" aria-pressed="true">縣市清單</button><button type="button" data-v="map" aria-pressed="false">地圖</button></div>
    <div class="mapgrid" data-view="list" id="bigMapGrid"><div class="mapcol"><div class="mapbox" id="bigMap"></div>${legend}
      <p class="src" style="padding:0 16px 12px">圖資：${S('atlas')}（taiwan-atlas，MIT）；金門、連江、澎湖以虛線框移位呈現。</p></div>
      <div><div class="cities" role="group" aria-label="七大都會快捷">${D.metro.map(id => `<button type="button" data-city="${id}" aria-pressed="false">${cty(id).name}</button>`).join('')}</div>
        <div class="panel" id="cpanel" aria-live="polite"><h3>請選擇縣市</h3><p class="small">點地圖、七大都會按鈕或下方清單。鍵盤可用 Tab 移動、Enter 選取。</p></div>
        <div class="listcol" style="margin-top:18px"><h3 style="font-size:17px">22 縣市</h3><ul class="clist" id="clist"></ul></div></div></div>
    <h2 style="margin-top:56px">公共資料分類與覆蓋</h2>
    <div class="scroll"><table class="cards"><thead><tr><th>類型</th><th>本站資料狀態</th><th>官方查詢起點</th></tr></thead><tbody>
    ${CATS9.map(([t, h]) => `<tr><td data-l="類型"><a class="link" href="#${h === 'extension' ? 'extension' : 'module-' + h}">${t}</a></td><td data-l="資料狀態">${t.startsWith('整建') ? tag('pending', '受理狀態已整理') : tag('unknown', '尚未接入官方資料')}</td><td data-l="官方" class="src">${S(t.startsWith('社會') ? 'hurc' : t.startsWith('公有') ? 'eghouse' : 'twur')}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">案件資料欄位規劃：唯一 ID、縣市、地址、基地、實施者、階段、公告及核定時間、事件時間軸、來源。接入前不顯示任何推估數量；建商資訊不做信用評等。</p>
  </div></section>`;
  R.map = R.urban;

  R.county = (id) => { const c = cty(id); if (!c) return R.notfound();
    const seo = D.seo.find(s => s.county === id);
    return PHEAD(c.name + '｜老宅延壽與城市更新', `${c.name}的老宅延壽兩個梯次狀態、可查詢補助與資料覆蓋程度。`, '<a href="#urban">都更情報</a>', `<span>最後確認 ${D.checkedAt}</span>`) + `
    <section class="sec tight"><div class="wrap layout"><div><div class="panel">${countyPanel(c).replace(/<a class="link" href="#county-[^"]+">[^<]*<\/a>/, '')}</div>
      <div class="prose" style="margin-top:28px"><h2>資料狀態說明</h2><p>都更、危老與社會住宅案件數尚未接入官方統計，因此標示「待查」，不以推估或零替代。</p>
      ${c.site ? `<p>地方主管機關：<a class="link" href="${c.site[1]}" target="_blank" rel="noopener">${c.site[0]}</a></p>` : ''}<p>全國申請表單、受理情形與諮詢窗口：<a class="link" href="${D.src.twur.u}" target="_blank" rel="noopener">${D.src.twur.t}</a></p>
      ${seo ? `<p><a class="link" href="#${seo.slug}">閱讀：${seo.t}</a></p>` : ''}</div></div>
      <aside class="aside"><div class="panel"><h3>${c.name}的老屋需求</h3><p class="small">先登記，第二梯次公告或有適合服務時通知你。</p><a class="btn" style="width:100%" href="#interest" data-prefill="${c.name}">登記需求</a></div></aside></div></section>`; };

  /* ================= 潛力基地 ================= */
  R.radar = () => PHEAD('潛力老公寓基地雷達', '新竹市東區、北區、香山區；基地 300 坪以上、屋齡 30 年以上、地上 1–5 層、無電梯集合住宅，不限戶數，具名與無名社區皆納入。', '潛力基地', `<span>研究樣本 ${D.sitesSeed.length} 筆</span><span>排序：基地面積降冪，未知置底</span>`) + `
  <section class="sec tight"><div class="wrap">
    <div class="alert">${D.sitesNote}已核實需有原始網址、查證日與證據；目前所有資料均為<strong>待核研究樣本或待查</strong>，資料不足時不評分。</div>
    <div class="split" style="margin-bottom:8px"><div><h2 style="margin-top:0">條件判定規則</h2><ul class="small" style="padding-left:1.2em"><li>基地面積以地籍平方公尺為準（坪＝㎡÷3.305785）；報載數字只用來排序，不用來判定</li><li>屋齡 ≥ 30 年、地上 1–5 層</li><li>電梯三態：無／有／未知；<strong>電梯未知不列合格</strong></li><li>排除：獨立透天、電梯華廈、大樓、已拆除；混合棟別需逐棟驗證</li><li>正式都更案件與研究基地分開</li></ul></div>${pic('radar', { r: 'r32' })}</div>
    <div class="filters" role="group" aria-label="篩選"><label>行政區<select id="sf_d"><option value="">全部</option><option>東區</option><option>北區</option><option>香山區</option><option value="?">行政區待查</option></select></label>
      <label>最小面積（坪）<select id="sf_a"><option value="0">不限</option><option value="300">300 以上</option><option value="1000">1,000 以上</option></select></label>
      <label>屋齡<select id="sf_y"><option value="">不限</option><option value="30">30 年以上（已知）</option><option value="?">屋齡待查</option></select></label>
      <label>查證狀態<select id="sf_v"><option value="">全部</option><option>待核研究樣本</option><option>待查</option><option>查核中</option><option>已核實</option><option>排除</option></select></label></div>
    <div id="siteTable" aria-live="polite"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>
    <p class="note" style="margin-top:12px">公開頁不顯示屋主私人資料。新增資料來源：歷史使照、地籍、社區清冊、實價登錄與人工查核（${S('plvr')}、${S('eghouse')}）。</p>
    <div class="dark" style="margin:40px 0 0"><h2>你的社區也在研究範圍內嗎？</h2><p>屋主可自願登記社區資料；線上登記不具法定都更同意書效力。</p><a class="btn light" href="#community-renewal">社區都更意願登記</a></div>
  </div></section>`;
  R.site = (id) => {
    const x = (window.SITES_CACHE || D.sitesSeed).find(s => s.id === id); if (!x) return R.notfound();
    const e = x.eval || D.evaluate(x), lab = { pass: ['符合', 'open'], fail: ['不符合', 'bad'], unknown: ['待查', 'unknown'] };
    const row = (k, t, v) => `<tr><td data-l="條件">${t}</td><td data-l="資料">${v}</td><td data-l="判定">${tag(lab[e.checks[k]][1], lab[e.checks[k]][0])}</td></tr>`;
    const miss = [['district', '行政區'], ['area', '地籍基地面積（㎡）'], ['age', '建造年份／使用執照'], ['floors', '地上樓層數'], ['elevator', '有無電梯'], ['type', '建物型態（逐棟）']].filter(([k]) => e.checks[k] === 'unknown').map(([, t]) => t);
    return PHEAD(esc(x.name), `新竹市${esc(x.district || '（行政區待查）')}・研究候選基地。${D.sitesNote}`, '<a href="#radar">潛力基地</a>', `<span>查證狀態：${esc(x.verification)}</span><span>判定：${e.result}</span>`) + `
    <section class="sec tight"><div class="wrap layout"><div>
      <div class="scroll"><table class="cards"><thead><tr><th>條件</th><th>資料</th><th>判定</th></tr></thead><tbody>
      ${row('district', '行政區（東、北、香山）', esc(x.district || '待查'))}${row('area', '基地 ≥ 300 坪', e.ping != null ? `${e.ping.toLocaleString()} 坪（${Number(x.area_m2).toLocaleString()} ㎡）` : x.reported_area_ping != null ? `地籍面積待查；報載 ${x.reported_area_ping.toLocaleString()} 坪（未核，不用於判定）` : '待查')}
      ${row('age', '屋齡 ≥ 30 年', e.age != null ? e.age + ' 年' : '待查')}${row('floors', '地上 1–5 層', x.floors_max != null ? x.floors_max + ' 層' : '待查')}${row('elevator', '無電梯', esc(x.elevator || '未知'))}${row('type', '非排除型態', esc(x.building_type || '待查'))}</tbody></table></div>
      <dl class="kv" style="margin-top:20px"><dt>地址</dt><dd>${esc(x.address || '待查')}</dd><dt>戶數</dt><dd>${x.units != null ? x.units + ' 戶（不限戶數）' : '待查（不限戶數）'}</dd><dt>都更進度</dt><dd>${esc(x.ur_status || '未知；研究基地不等於正式都更案')}</dd>
        <dt>來源</dt><dd>${x.source_url ? `<a class="link" href="${esc(x.source_url)}" target="_blank" rel="noopener">原始資料</a>${x.verified_at ? '（查證 ' + esc(x.verified_at) + '）' : ''}` : '<span class="tag unknown">來源未取得（研究樣本）</span>'}</dd>
        <dt>缺漏資料</dt><dd>${miss.length ? miss.join('、') : '無'}</dd><dt>更新</dt><dd>${esc(String(x.updated_at || D.checkedAt).slice(0, 10))}</dd></dl>
      <p class="note">${e.result === '資料不足' ? '資料不足，不評分。' : ''}電梯未知不列合格；混合棟別需逐棟驗證，不把全區面積套用到合格棟。</p></div>
      <aside class="aside"><div class="panel"><h3>是這個社區的住戶？</h3><p class="small">可自願登記社區資料，協助補齊研究缺口。</p><a class="btn" style="width:100%" href="#community-renewal" data-prefill="${esc(x.name)}">社區意願登記</a></div></aside></div></section>`;
  };

  /* ================= 研究工具 ================= */
  R.tools = () => PHEAD('研究工具', '先用工具看懂方向，再決定是否登記。所有工具都不需要留下聯絡資料。', '研究工具') + `
  <section class="sec tight"><div class="wrap"><div class="services">${[
    ['免費老屋健診', '住宅條件與屋況 → 可研究方案、待查事項、官方資源。', 'health', 'facade'], ['資產決策試算', '翻新、出租、出售、持有、都更等待，以淨現值比較三種情境。', 'calc', 'improve'], ['搜尋縣市／社區', '查縣市、行政區與研究清冊中的社區；查無資料會告訴你下一步。', 'search', 'radar'],
    ['延壽資格初步比對', '5 個問題，看第一梯次規則下的初步結果。', 'check', 'advisory'], ['22 縣市地圖', '老宅延壽兩個梯次狀態與資料覆蓋。', 'urban', 'urban'], ['都更知識學院', '政策、法規、權利變換、合建與補助，附官方依據。', 'academy', 'renovation']
  ].map(([t, d, h, i]) => `<a class="service" href="#${h}">${pic(i, { r: '', nocap: true, sizes: '(max-width: 900px) 50vw, 400px' })}<h3>${t}</h3><p>${d}</p><span class="link">開啟 →</span></a>`).join('')}</div></div></section>`;

  R.search = () => PHEAD('搜尋縣市／社區', '可搜尋縣市、行政區，以及潛力基地研究清冊中的社區名稱。本站沒有門牌層級報告，查不到時會說明下一步。', '<a href="#tools">研究工具</a>') + `
  <section class="sec tight"><div class="wrap" style="max-width:860px"><form id="srchF" role="search" class="panel"><label class="f"><span>縣市、行政區或社區名稱</span><input id="srchQ" type="search" placeholder="例：新竹市東區、孟竹國宅、台中"></label><button class="btn" type="submit">搜尋</button></form><div id="srchOut" aria-live="polite" style="margin-top:20px"></div></div></section>`;

  R.calc = () => PHEAD('老屋資產決策試算', '比較維持現況出租、翻新後出租、現在出售、等待都更或合建四種選擇的淨現值。由確定性公式計算，顯示輸入、公式與三種假設，不承諾收益。', '<a href="#tools">研究工具</a>') + `
  <section class="sec tight"><div class="wrap layout"><div><form id="npvF" class="panel">
    <div class="g3">${[['n_value', '目前可售價（萬元）', 1200], ['n_rent', '目前月租（元，未出租填 0）', 15000], ['n_cost', '翻新工程費（萬元）', 150], ['n_sub', '可申請補助（萬元）', 0], ['n_rent2', '翻新後月租（元）', 22000], ['n_hold', '年持有成本（元，稅費維修）', 30000],
      ['n_years', '比較年限（年）', 10], ['n_rate', '折現率（%）', 3], ['n_g', '租金年成長（%）', 1], ['n_vac', '年空置月數', 1], ['n_wait', '都更／合建等待年數', 8], ['n_after', '重建後分回價值（萬元）', 2000]].map(([id, t, v]) => `<label class="f"><span>${t}</span><input id="${id}" type="number" inputmode="decimal" value="${v}" min="0" step="any"></label>`).join('')}</div>
    <p class="note">預設數字是示範值，請改成你的數字。重建後分回價值請依建商或實施者書面方案填寫，沒有方案時不要估。</p></form>
    <div id="npvOut" aria-live="polite" style="margin-top:20px"></div>
    <details class="panel" style="margin-top:20px"><summary style="cursor:pointer;font-weight:700;color:var(--ink)">公式與假設</summary><div class="small" style="margin-top:12px">
      <p>淨現值 NPV ＝ Σ（第 t 年現金流 ÷（1＋折現率）<sup>t</sup>）＋ 期末價值 ÷（1＋折現率）<sup>N</sup>。</p>
      <p>年租金 ＝ 月租 ×（12 − 空置月數）×（1＋租金成長）<sup>t−1</sup>；年現金流 ＝ 年租金 − 年持有成本。</p>
      <p>A 維持現況出租：期末價值＝目前可售價。B 翻新後出租：第 0 年支出（工程費 − 補助），期末價值＝目前可售價。C 現在出售：NPV＝目前可售價。D 等待都更／合建：等待期間以現況出租，第 W 年取得分回價值。</p>
      <p>三種假設：保守（租金 −10%、工程費 +15%、空置 +1 月、等待 +3 年）、基準、樂觀（租金 +5%、工程費 −5%、等待 −1 年）。未計入稅負、貸款、房價漲跌；不構成投資建議。</p></div></details></div>
    ${aside('需要有人一起看？', '把試算結果帶到諮詢，我們協助檢查假設是否合理。', 'renovation-consultation', '預約諮詢')}</div></section>`;

  R.check = () => PHEAD('延壽資格初步比對', '依 2026 第一梯次公布的資格整理；第二梯次以公告為準。不需留下任何聯絡資料。', '<a href="#extension">老宅延壽</a>') + `
  <section class="sec tight"><div class="wrap layout"><div class="panel"><form id="chk">
    <label class="f"><span>建物型態</span><select id="c_type"><option value="">請選擇</option><option value="apt">4–6 層公寓</option><option value="house">6 層以下透天</option><option value="tall">7 層以上大樓</option><option value="low">3 層以下公寓</option></select></label>
    <label class="f"><span>屋齡</span><select id="c_age"><option value="">請選擇</option><option value="30">30 年以上</option><option value="u">未滿 30 年</option><option value="?">不確定</option></select></label>
    <label class="f"><span>是否為合法建物（有使用執照或合法房屋證明）</span><select id="c_legal"><option value="">請選擇</option><option value="y">是</option><option value="?">不確定</option><option value="n">否</option></select></label>
    <label class="f"><span>用途</span><select id="c_use"><option value="">請選擇</option><option value="all">全棟住宅</option><option value="half">公寓：半數以上住宅</option><option value="less">住宅未達半數／有店面</option></select></label>
    <label class="f"><span>是否已進入都更、危老程序，或被判定須拆除</span><select id="c_ur"><option value="">請選擇</option><option value="n">否</option><option value="y">是</option></select></label>
    <button class="btn" type="submit">看初步結果</button></form><div id="chkOut" aria-live="polite" style="margin-top:20px"></div></div>
    <aside class="aside panel"><h3>說明</h3><p class="small">比對依內政部公布之資格整理，僅供初步參考；公寓另須取得 100% 區分所有權人同意。</p>${src('moi0402', 'udn0419')}</aside></div></section>`;

  R.academy = () => PHEAD('都更知識學院', '政策、法規、權利變換、協議合建、共同負擔、分回、契約、稅務、補助、修繕與老屋安全。引用官方依據；法規以全國法規資料庫現行條文為準。', '<a href="#tools">研究工具</a>', `<span>查核 ${D.checkedAt}</span>`) + `
  <section class="sec tight"><div class="wrap"><div class="scroll"><table class="cards"><thead><tr><th>主題</th><th>重點</th><th>官方依據</th></tr></thead><tbody>
    ${D.academy.map(a => `<tr><td data-l="主題"><a class="link" href="#${a.href}">${a.t}</a></td><td data-l="重點">${a.d}</td><td data-l="依據" class="src">${a.src.length ? a.src.map(S).join('；') : '無單一官方依據，建議專業審閱'}</td></tr>`).join('')}</tbody></table></div>
    <h2 style="margin-top:48px">路徑比較</h2><div class="scroll"><table class="cards"><thead><tr><th>路徑</th><th>做什麼</th><th>同意門檻</th><th>政府支持</th></tr></thead><tbody>
    <tr><td data-l="路徑">老宅延壽</td><td data-l="做什麼">不拆除，修繕外牆、管線、電梯、無障礙</td><td data-l="門檻">公寓 100% 區分所有權人同意</td><td data-l="支持">各項 65% 為限並有上限（第一梯次）</td></tr>
    <tr><td data-l="路徑">危老重建</td><td data-l="做什麼">拆除重建，小基地可行</td><td data-l="門檻">原則全體同意</td><td data-l="支持">容積獎勵、稅賦優惠（依條例）</td></tr>
    <tr><td data-l="路徑">民辦都更</td><td data-l="做什麼">整體開發、權利變換或協議合建</td><td data-l="門檻">依都市更新條例比例</td><td data-l="支持">容積獎勵、稅賦優惠（依條例）</td></tr>
    <tr><td data-l="路徑">公辦都更</td><td data-l="做什麼">政府或公股主導</td><td data-l="門檻">依條例與計畫</td><td data-l="支持">公部門整合</td></tr></tbody></table></div>
    ${src('udn0419', 'lawUR', 'lawDL')}<h2 style="margin-top:48px">專題頁</h2><ul style="columns:2;padding-left:1.2em">${D.seo.map(s => `<li><a class="link" href="#${s.slug}">${s.t}</a></li>`).join('')}</ul></div></section>`;

  R.about = () => PHEAD('關於我們', 'Simon HC 台灣老屋再生研究所：全台政策情報、七大都會（六都＋新竹縣市）、新竹深度研究與在地服務。', '關於我們') + `
  <section class="sec tight"><div class="wrap layout"><div class="prose">
    <div class="split mid"><div><h2 style="margin-top:0">創辦人 Simon 哥</h2><p>2010 年開始投資、2025 年起全職，真實房產交易 250 間以上，專注中古屋買賣、整修轉售與出租；17 年科技產業專案業務經驗。看懂價差，先算風險。</p><p class="note">交易件數不等於施工件數；工程與鑑定由合格的建築師、技師與施工團隊執行。</p></div>
      <figure style="max-width:360px"><div class="pic" style="aspect-ratio:5/6"><img src="${AB}img/founder-800.webp" width="800" height="960" alt="Simon HC 創辦人 Simon 哥" loading="lazy" decoding="async" onerror="this.closest('figure').remove()"></div><figcaption>Simon HC 自有照片</figcaption></figure></div>
    <h2>我們做什麼、不做什麼</h2><ul class="ticks"><li>整理公開政策與資料，附來源與查核日期</li><li>免費初步健診與需求整理，轉介合格專業團隊</li><li>新竹深度研究：潛力基地研究清冊（研究樣本，非政府認定）</li><li>不是政府申請平台；不代辦送件、不保證補助或都更核准</li><li>不宣稱全台都有服務團隊；不展示未授權的施工案例</li></ul>
    <h2>資料原則</h2><ul class="ticks"><li>未知寫「待查」，不以 0 代替</li><li>2026、2027 梯次分開；無法核對的金額不顯示</li><li>數字與資格由規則計算，AI 只用於摘要與輔助分類</li><li>發現錯誤請來信 simon.chao888@gmail.com，附頁面網址</li></ul>
    <p><a class="link" href="#sources">資料與圖片來源清冊</a>・<a class="link" href="#privacy">個資保護聲明</a></p></div>
    ${aside('專業合作', '建築師、技師、營造、室內裝修、電梯廠商合作申請。', 'partner-application', '提出合作申請')}</div></section>`;

  R.cases = () => PHEAD('案例刊登原則', '只刊登取得屋主與施工團隊書面授權、可查證的真實案例：施工前後照片、工期、工程項目與授權。', '<a href="#renovation">翻新服務</a>') + `
  <section class="sec tight"><div class="wrap layout"><div class="panel"><h3>目前沒有已授權案例</h3><p>為避免以情境照片冒充施工實績，本區在取得授權前不展示案例，改以<a class="link" href="#renovation">改善方案</a>說明。</p><p class="small">刊登需要：施工前後照片（拍攝者授權）、工期、工程項目、費用區間（可選）、屋主同意書、施工團隊同意書。</p></div>
  ${aside('想分享案例？', '施工團隊或屋主願意授權，歡迎聯繫。', 'partner-application', '提出合作申請')}</div></section>`;

  R.privacy = () => PHEAD('個資保護聲明', '依個人資料保護法，說明蒐集目的、利用範圍、保存方式、當事人權利與聯絡窗口。', '關於') + `
  <section class="sec tight"><div class="wrap prose" style="max-width:860px">
    <h2>蒐集目的</h2><p>提供老屋修繕、補助資訊、都市更新研究及相關專業服務之聯繫與需求評估（服務處理）；經你另行同意者，寄送政策更新與電子報（行銷資訊）。兩者分開同意，不同意行銷不影響服務。</p>
    <h2>蒐集項目</h2><p>房屋條件（縣市、行政區、型態、屋齡等）、需求、稱呼、手機或 Email（至少一種）、選填的 LINE 與地址。健診與試算工具不蒐集個人資料。</p>
    <h2>利用範圍與期間</h2><p>僅由 Simon HC 服務人員於必要範圍內使用；轉介建築師、技師或施工團隊前先取得你同意。結案後保存 2 年後刪除或去識別化；行銷名單保存至取消訂閱。</p>
    <h2>保存方式與安全</h2><p>姓名、手機、Email、LINE、地址與說明以加密方式存放於具存取控管之資料庫（Cloudflare D1），僅管理員可讀取；匯出限擁有者並留操作紀錄。轉換追蹤只記錄事件名稱與來源類別，不含姓名、電話、Email 或地址。</p>
    <h2>你的權利</h2><p>可請求查詢、閱覽、製給複本、補充或更正、停止處理利用、刪除，並可隨時取消訂閱。請來信 simon.chao888@gmail.com 並附案件編號。</p>
    <h2>同意版本</h2><p>old-house-v9-2026-12-22（每筆登記均記錄同意版本與時間）。</p></div></section>`;

  R.sources = () => PHEAD('資料與圖片來源', '本站引用的官方資料、新聞報導，以及每張照片的作者、授權與用途。', '關於') + `
  <section class="sec tight"><div class="wrap"><h2>資料來源</h2><div class="scroll"><table class="cards"><thead><tr><th>名稱</th><th>發布單位</th><th>類型</th><th>日期</th></tr></thead><tbody>
    ${Object.values(D.src).map(s => `<tr><td data-l="名稱"><a class="link" href="${s.u}" target="_blank" rel="noopener">${esc(s.t)}</a></td><td data-l="單位">${esc(s.org)}</td><td data-l="類型">${s.kind}</td><td data-l="日期">${s.date || '—'}</td></tr>`).join('')}</tbody></table></div>
    <h2 style="margin-top:48px">圖片清冊</h2><p>全部為開放授權情境照片（Wikimedia Commons／StockSnap 經 Openverse），自行轉為 WebP，不盜連原站；不代表 Simon HC 施工實績。CC BY-SA 圖片經縮放裁切屬改作，沿用相同授權。</p>
    <div class="scroll"><table class="cards"><thead><tr><th>用途</th><th>內容</th><th>作者</th><th>授權</th><th>原始頁面</th></tr></thead><tbody>
    ${Object.entries(IMG).map(([k, m]) => `<tr><td data-l="用途">${({ hero: '首頁主視覺', facade: '老宅延壽', renovation: '翻新服務', urban: '都更危老', radar: '潛力基地', improve: '改善方案、資產決策', advisory: '專業顧問', stairs: '公共樓梯', social: '社會住宅', tools: '研究工具' })[k] || k}</td><td data-l="內容">${esc(m.alt)}</td><td data-l="作者">${esc(m.author)}</td><td data-l="授權">${m.license_url ? `<a href="${m.license_url}" target="_blank" rel="noopener">${esc(m.license)}</a>` : esc(m.license)}</td><td data-l="原始"><a class="link" href="${m.page}" target="_blank" rel="noopener">連結</a></td></tr>`).join('')}
    <tr><td data-l="用途">創辦人</td><td data-l="內容">Simon 哥照片</td><td data-l="作者">Simon HC</td><td data-l="授權">自有</td><td data-l="原始">—</td></tr>
    <tr><td data-l="用途">台灣地圖</td><td data-l="內容">22 縣市行政區界</td><td data-l="作者">內政部</td><td data-l="授權">政府資料開放授權條款第 1 版；taiwan-atlas MIT</td><td data-l="原始"><a class="link" href="${D.src.atlas.u}" target="_blank" rel="noopener">連結</a></td></tr></tbody></table></div></div></section>`;

  /* ================= 模組頁（原網址保留，內容收進新版型） ================= */
  R.module = (id) => {
    const m = D.modules.find(x => x.id === id); if (!m) return R.notfound();
    if (id === 'extension') return R.extension();
    if (id === 'radar') return R.radar();
    if (id === 'asset-calc') return R.calc();
    if (id === 'academy') return R.academy();
    const imgk = { 'public-ur': 'urban', 'private-ur': 'urban', 'dangerous-old': 'urban', 'social-housing': 'social', renovation: 'renovation', subsidy: 'stairs', 'joint-dev': 'radar', consulting: 'advisory' }[id] || 'improve';
    const parent = D.services6.find(s => s.subs.includes(id));
    return PHEAD(m.t, m.lead, parent ? `<a href="#${parent.href}">${parent.t}</a>` : '') + `<section class="sec tight"><div class="wrap layout"><div class="prose">${pic(IMG[imgk] ? imgk : 'improve', { r: 'r169' })}
      <p style="font-size:18px;color:var(--text);margin-top:22px">${m.body}</p><ul class="ticks">${m.pts.map(p => `<li>${p}</li>`).join('')}</ul>
      ${['public-ur', 'private-ur', 'dangerous-old', 'social-housing'].includes(id) ? `<div class="alert">本站尚未接入此類型的官方案件資料，不顯示件數。可至 ${S(id === 'social-housing' ? 'hurc' : 'twur')} 查詢。</div>` : ''}
      ${id === 'dangerous-old' ? src('lawDL') : id.endsWith('-ur') ? src('lawUR') : m.src ? src(m.src) : ''}</div>
      ${aside('需要協助？', '說明房屋條件與需求，我們提供資訊與服務方向。', m.cta ? m.cta[1].slice(1) : 'interest', m.cta ? m.cta[0] : '登記需求')}</div></section>`;
  };
  R.services = () => PHEAD('六大服務', '原有 12 個主題整併為六大服務，原網址均保留。', '') + `<section class="sec tight"><div class="wrap"><div class="services">${D.services6.map(s => `<a class="service" href="#${s.href}">${pic(s.img, { r: '', nocap: true })}<h3>${s.t}</h3><p>${s.d}</p><span class="note">${s.subs.map(x => (D.modules.find(m => m.id === x) || {}).t).filter(Boolean).join('、')}</span></a>`).join('')}</div></div></section>`;

  /* ================= SEO 專題 ================= */
  const P = D.policy, p26 = pol('ext-2026');
  const SEO_BODY = {
    'seo-taiwan': () => `<p>「老宅延壽機能復新計畫」由內政部推動，3 年 50 億元特別預算，執行至 116 年 12 月 31 日，對象為屋齡 30 年以上的 4–6 層公寓與 6 層以下透天住宅。</p>${src('moi0402', 'ey')}
      <h2>第一梯次（2026）怎麼補</h2><p>增設電梯每棟最高 400 萬元、立面修繕最高 300 萬元，其他公共項目 40–50 萬元；室內安全優化每戶最高 20 萬元（長者或弱勢 30 萬元）；各項以工程費 65% 為限。公寓須 100% 區分所有權人同意。</p>${src('moi0402', 'udn0419')}
      <h2>第二梯次（2027）</h2><p>內政部預估 116 年 1–5 月由各縣市陸續公告；項目與金額以公告為準，本站不先套用第一梯次數字。</p>${src('moi1022')}`,
    'seo-elevator': () => `<p>第一梯次將「增設昇降設備」列為公寓共用部分補助項目，每棟最高 400 萬元，並以工程費 65% 為限；例如電梯工程 400 萬元，補助 260 萬元。公寓須取得 100% 區分所有權人同意，若只做單一電梯工程，內政部建議可考慮地方既有補助。</p>${src('moi0402', 'udn0419')}
      <h2>評估重點</h2><ul class="ticks"><li>樓梯間或外側設置電梯的空間與法規條件</li><li>先完成結構安全性能評估</li><li>一樓住戶的意願與後續維護費分攤</li><li>第二梯次金額以公告為準</li></ul>`,
    'seo-renovation-cost': () => `<p>市場報導中，老屋翻修行情常見每坪 3–8 萬元，屋況差者更高。差距主要來自管線是否全面更新、防水與泥作、格局是否變動。</p>${src('tvbs')}
      <h2>抓預算的順序</h2><ol class="steps four"><li><h3>屋況檢查</h3></li><li><h3>水電防水窗戶</h3></li><li><h3>廚衛收納</h3></li><li><h3>表面裝修＋預備金</h3></li></ol>
      <p>30 年以上公寓的室外共用部分可評估老宅延壽補助；室內安全優化每戶也有補助（第一梯次）。</p>${src('udn0419')}`,
    'seo-repair-subsidy': () => `<div class="scroll"><table class="cards"><thead><tr><th>補助</th><th>對象</th><th>上限（已核對部分）</th></tr></thead><tbody>
      <tr><td data-l="補助">老宅延壽（第一梯次）</td><td data-l="對象">30 年以上 4–6 層公寓、6 層以下透天</td><td data-l="上限">各項 65% 為限；電梯 400 萬、立面 300 萬／棟</td></tr>
      <tr><td data-l="補助">私有住宅耐震弱層補強</td><td data-l="對象">經評估有耐震弱層的私有住宅</td><td data-l="上限">每幢上限 450 萬元；符合提高條件者以總補強費用 85% 為限</td></tr></tbody></table></div>${src('moi0402', 'udn0419', 'ncree')}
      <p>同一修繕項目已請領其他政府補助者，不得重複申請老宅延壽補助。</p>`,
    'seo-asset': () => `<p>老屋的選擇大致有四種：維持現況、修繕後自住、翻新後出租或出售、等待或推動重建。差別在於投入資金、時間與需要多少人同意。</p>
      <div class="scroll"><table class="cards"><thead><tr><th>路徑</th><th>資金</th><th>時間</th><th>同意門檻</th></tr></thead><tbody>
      <tr><td data-l="路徑">修繕（含老宅延壽）</td><td data-l="資金">中</td><td data-l="時間">數月至一年</td><td data-l="門檻">公寓共用部分需全體同意</td></tr>
      <tr><td data-l="路徑">翻新出租／出售</td><td data-l="資金">中</td><td data-l="時間">數月</td><td data-l="門檻">個人可決定</td></tr>
      <tr><td data-l="路徑">危老重建</td><td data-l="資金">高（或與建商合建）</td><td data-l="時間">數年</td><td data-l="門檻">原則全體同意</td></tr>
      <tr><td data-l="路徑">都市更新</td><td data-l="資金">高（或由實施者出資）</td><td data-l="時間">數年以上</td><td data-l="門檻">依都更條例比例</td></tr></tbody></table></div>
      <p style="margin-top:16px">可用<a class="link" href="#calc">資產決策試算</a>比較淨現值。</p>`
  };
  R.seo = (slug) => {
    const s = D.seo.find(x => x.slug === slug); if (!s) return R.notfound();
    let body;
    if (s.county) { const c = cty(s.county);
      body = `<p>${c.name}已配合內政部開辦老宅延壽第一梯次。2026 第一梯次：${tag(c.r1)}；2027 第二梯次：${tag(c.r2)}。${esc(c.note)}。</p>${src(c.src)}
        ${c.cases != null ? `<p>已公開的第一梯次受理數字：<strong>${c.cases} 件</strong>（${c.casesAt}）。</p>` : ''}
        <h2>${c.name}屋主現在可以做什麼</h2><ul class="ticks"><li>確認合法性：使用執照或合法房屋證明${c.id === 'J' ? '；新竹縣共有 17 個都市計畫區，無建照使照者可依是否位於都市計畫區內初判' : ''}</li><li>洽${c.name}地方服務團免費諮詢${c.site ? `（主管機關：<a class="link" href="${c.site[1]}" target="_blank" rel="noopener">${c.site[0]}</a>）` : ''}</li><li>先完成結構安全性能評估（內政部建議第二梯次前完成）</li><li>公寓需取得 100% 區分所有權人同意，先推派代表</li></ul>${c.id === 'J' ? src('hsqx') : ''}
        <h2>第一梯次規則摘要</h2><p>各項以工程費 65% 為限；電梯每棟最高 400 萬、立面最高 300 萬。第二梯次以${c.name}公告為準。</p>${src('moi0402', 'udn0419', 'moi1022')}`;
    } else body = SEO_BODY[slug]();
    return PHEAD(s.t, s.intro || `${s.t}：兩個梯次的狀態、規則與準備事項，附官方來源。`, '<a href="#academy">知識學院</a>', `<span>查核 ${D.checkedAt}</span>`) + `<section class="sec tight"><div class="wrap layout"><div class="prose">${DISCLAIM}${body}</div>${aside('想知道自己的房子適不適合？', '先做免費健診，不需留資料。', 'health', '免費老屋健診')}</div></section>`;
  };
  R['seo-index'] = () => PHEAD('專題與各縣市專頁', '每頁內容依縣市或主題不同，並附官方來源。', '<a href="#academy">知識學院</a>') + `<section class="sec tight"><div class="wrap"><ul class="clist">${D.seo.map(s => `<li><a style="display:flex;justify-content:space-between;padding:14px 4px;border-bottom:1px solid var(--line);text-decoration:none;color:var(--text)" href="#${s.slug}"><span>${s.t}</span><span>→</span></a></li>`).join('')}</ul></div></section>`;
  R.subscribe = () => PHEAD('訂閱補助政策更新', '第二梯次公告、受理期間與新補助，第一時間通知。只需要 Email，可隨時取消。', '<a href="#extension">老宅延壽</a>') + `<section class="sec tight"><div class="wrap layout"><div class="panel"><form id="subF" novalidate>
    <input class="hp" id="sub_hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label class="f"><span>Email</span><input id="sub_email" type="email" autocomplete="email" required></label>
    <label class="f"><span>關心的縣市（選填）</span><select id="sub_county"><option value="">全國</option>${D.counties.map(c => `<option>${c.name}</option>`).join('')}</select></label>
    <label class="consent"><input type="checkbox" id="sub_ok"><span>我同意 Simon HC 以 Email 寄送補助政策更新與老屋再生知識電子報，並已閱讀<a href="#privacy">個資保護聲明</a>。可隨時取消訂閱。</span></label>
    <div id="subErr" class="err" role="alert"></div><button class="btn" type="submit">訂閱</button></form><div id="subOut" aria-live="polite"></div></div>
    <aside class="aside"><div class="panel"><p class="small">訂閱是獨立同意，與服務聯繫分開。訂閱後需點確認信連結才生效。</p></div></aside></div></section>`;
  R.notfound = () => PHEAD('找不到頁面', '這個網址沒有對應的內容。', '') + `<section class="sec tight"><div class="wrap"><a class="btn" href="#">回首頁</a></div></section>`;
})();
