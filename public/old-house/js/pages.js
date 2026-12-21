/* 公開頁面渲染 */
(function () {
  const D = window.SITE, P = D.policy;
  const S = id => { const s = D.src[id]; return s ? `<a href="${s.u}" target="_blank" rel="noopener">${esc(s.org)}${s.date ? '・' + s.date : ''}</a>` : ''; };
  const src = (...ids) => `<p class="src">資料來源：${ids.map(S).join('；')}（查核日 ${D.checkedAt}）</p>`;
  const cty = id => D.counties.find(c => c.id === id);
  const phead = (t, d, crumb) => `<section class="phead"><div class="wrap"><div class="crumb"><a href="#">首頁</a>${crumb ? ' / ' + crumb : ''}</div><h1>${t}</h1>${d ? `<p>${d}</p>` : ''}</div></section>`;
  const DISCLAIM = `<div class="notice">本站<strong>不是政府官方申請平台</strong>。填寫本站表單不等於完成政府補助申請；正式申請請向建物所在地之地方政府或其服務團提出。</div>`;
  window.SRC = src; window.PHEAD = phead; window.DISCLAIM = DISCLAIM;
  const R = window.ROUTES = {};

  /* ---------------- 首頁 ---------------- */
  R.home = () => `
  <section class="hero" aria-labelledby="h-hero"><div class="wrap">
    <div>
      <span class="kicker">SIMON HC 台灣老屋再生研究所</span>
      <h1 id="h-hero">老屋新生，<br>價值再造。</h1>
      <p class="sub">從老宅延壽、居住改善，到都市更新與資產活化，為每一間老屋找到更好的未來。</p>
      <div class="acts">
        <a class="btn gold" href="#health" data-ev="start_assessment">免費老屋健診</a>
        <a class="btn ghost" href="#subsidy-check">查詢政府補助</a>
        <a class="btn ghost" href="#interest">老宅再生意願登記</a>
      </div>
      <form class="search" id="addrSearch" role="search"><label class="sr" for="addrQ">地址或社區搜尋</label><input id="addrQ" type="search" placeholder="輸入縣市、行政區或社區名稱"><button class="btn gold" type="submit">搜尋</button></form>
      <p class="tiny" style="color:#8FA3AF;margin-top:8px">可輸入縣市名稱查看該縣市資料狀態；社區名稱將帶入意願登記表。</p>
    </div>
    <div><div class="art">${art('hero')}</div><p class="cap">原創示意插畫，非真實建案或施工實績。</p></div>
  </div></section>

  <section aria-label="老宅延壽重點數字"><div class="wrap"><div class="facts">
    <div><b>960 萬</b><span class="small">公寓共用部分每棟補助上限</span></div>
    <div><b>65%</b><span class="small">各項目補助比例上限</span></div>
    <div><b>${P.national.opened} 縣市</b><span class="small">已開辦（${P.national.asOf}）</span></div>
    <div><b>${P.national.cases.toLocaleString()} 件</b><span class="small">全國累計受理（${P.national.asOf}）</span></div>
  </div>${src('moi0402', 'tpe', 'moi1022')}</div></section>

  <section class="band"><div class="wrap feature">
    <div>
      <span class="kicker">重點專區・老宅延壽</span>
      <h2>不拆不建，先讓老屋再安全住下去</h2>
      <p>內政部「老宅延壽機能復新計畫」補助屋齡 30 年以上的 4–6 層公寓與 6 層以下透天，修外牆、屋頂防水、公共管線、增設電梯，完成共用部分後還能加選室內無障礙。</p>
      <ul class="ticks">
        <li>第 1 梯次多數縣市已截止，<strong>第 2 梯次預估 116 年 1–5 月陸續公告</strong></li>
        <li>非先搶先贏：受理期間內送件，超額依排序或公開抽籤</li>
        <li>先免費諮詢，確認資格後才需耐震初評</li>
      </ul>
      <div class="acts" style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn" href="#extension">看完整專區</a><a class="btn ghost" href="#check" data-ev="start_assessment">30 秒資格初步比對</a></div>
      ${src('moi1022', 'moi0905')}
    </div>
    <div class="art">${art('facade')}</div>
  </div></section>

  <section class="band soft" id="services-band"><div class="wrap">
    <span class="kicker">服務與工具</span>
    <h2>老屋的下一步，不只一條路</h2>
    <p class="muted" style="max-width:40em">延壽、翻新、重建、出租，每條路的成本、時間與同意門檻都不同。先看懂差異，再決定。</p>
    <div class="mods" style="margin-top:28px">${D.modules.map(modCard).join('')}</div>
  </div></section>

  <section class="band navy"><div class="wrap feature">
    <div>
      <span class="kicker">全台 22 縣市</span>
      <h2>老宅延壽受理狀態地圖</h2>
      <p class="muted">以內政部行政區界線圖資繪製。點選縣市查看受理狀態、已公開的案件數與官方來源；沒有資料的縣市，會直接標示資料狀態，不填推估數字。</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap"><a class="btn gold" href="#map">查看都更地圖</a><a class="btn ghost" href="#module-radar">研究潛力基地</a></div>
    </div>
    <div id="miniMap" class="mapbox" style="background:#0E2130;border-color:#2C4658"></div>
  </div></section>

  <section class="band"><div class="wrap">
    <span class="kicker">從這裡開始</span>
    <h2>三種方式，找到適合的服務</h2>
    <div class="mods" style="margin-top:24px">
      ${[['免費老屋健診', '回答幾個房屋條件，取得延壽、翻新或重建的初步方向。', '#health', 'interior'], ['老宅延壽意願登記', '想等第 2 梯次？先登記，公告時收到通知與準備清單。', '#old-house-renewal', 'facade'], ['社區都更意願登記', '整棟、整個社區想研究重建？自願登記，後台合併同社區需求。', '#community-renewal', 'block'], ['建商與工程團隊合作', '建築師、營造、室內裝修、電梯廠商合作申請。', '#partner-application', 'handshake']]
        .map(([t, d, h, a]) => `<a class="mod s" href="${h}"><div class="art">${art(a)}</div><div class="tx"><h3>${t}</h3><p class="small muted">${d}</p></div></a>`).join('')}
    </div>
    <p class="small" style="margin-top:22px">也可以：<a href="#cases">查看真實翻新案例</a>・<a href="#subscribe">訂閱補助政策更新</a>・<a href="#calc">資產效益試算</a></p>
  </div></section>`;

  function modCard(m) {
    return `<a class="mod ${m.w}" href="#module-${m.id}"><div class="art">${art(m.art)}</div><div class="tx"><span class="en">${m.en}</span><h3>${m.t}</h3><p class="small">${m.lead}</p>${m.w === 'xl' || m.w === 'l' ? `<p class="small muted">${m.body}</p>` : ''}</div></a>`;
  }
  R.services = () => phead('服務與工具', '延壽、翻新、重建、出租與合作，12 個主題各自說明適用對象與下一步。') + `<section class="band"><div class="wrap"><div class="mods">${D.modules.map(modCard).join('')}</div><p class="src" style="margin-top:20px">${esc(D.imageNote)}</p></div></section>`;

  /* ---------------- 模組頁 ---------------- */
  R.module = (id) => {
    const m = D.modules.find(x => x.id === id); if (!m) return R.notfound();
    if (id === 'extension') return R.extension();
    const extra = id === 'radar' ? `
      <h2 style="margin-top:36px">研究條件</h2>
      <table class="stack"><thead><tr><th>條件</th><th>門檻</th></tr></thead><tbody>
      <tr><td>基地面積</td><td>300 坪以上</td></tr><tr><td>屋齡</td><td>30 年以上</td></tr><tr><td>建物型態</td><td>五樓以下、無電梯公寓</td></tr><tr><td>戶數</td><td>不限制</td></tr><tr><td>社區</td><td>具名與無名社區皆納入</td></tr></tbody></table>
      <p class="small muted" style="margin-top:12px">雷達僅作研究用途：公開網站不顯示任何私人屋主資料，也不代表該基地已啟動或適合都更。社區住戶可自願登記研究需求。</p>`
      : id === 'renovation' ? `<h2 style="margin-top:36px">預算通常花在哪裡</h2><div class="bars">${[['水電管線更新', 'high'], ['防水與泥作', 'high'], ['廚房與衛浴', 'mid'], ['木作與系統櫃', 'mid'], ['油漆與表面裝修', 'low']].map(([t, l]) => `<div class="bar"><span>${t}</span><div class="tr"><div class="fl ${l === 'high' ? 'g' : ''}" style="width:${l === 'high' ? 90 : l === 'mid' ? 60 : 30}%"></div></div><b>${l === 'high' ? '優先' : l === 'mid' ? '次要' : '最後'}</b></div>`).join('')}</div><p class="tiny muted">優先順序為一般原則示意，非費用占比。</p>${src('tvbs')}` : '';
    return phead(m.t, m.lead, `<a href="#services">服務與工具</a>`) + `<section class="band"><div class="wrap two"><div>
      <div style="aspect-ratio:16/9;border:1px solid var(--line);margin-bottom:24px">${art(m.art)}</div>
      <p style="font-size:18px">${m.body}</p>
      <ul class="ticks">${m.pts.map(p => `<li>${p}</li>`).join('')}</ul>${extra}
      ${m.src ? '' : '<p class="src">一般性法規與實務說明；個案適用請洽主管機關或專業人員。</p>'}
    </div><aside class="aside panel"><h3>需要協助？</h3><p class="small">留下房屋條件與需求，我們依需求類型提供資訊與服務方向。</p>
      <a class="btn gold" style="width:100%" href="${m.cta ? m.cta[1] : '#interest'}">${m.cta ? m.cta[0] : '登記需求'}</a>
      <p class="tiny muted" style="margin-top:12px">本站不是政府官方申請平台。</p></aside></div></section>`;
  };

  /* ---------------- 老宅延壽專區 ---------------- */
  R.extension = () => phead('老宅延壽專區', '政策說明、申請資格、補助項目與金額、各縣市受理情況、申請流程與官方文件。所有資料附來源與查核日期。', '老宅延壽') + `
  <section class="band"><div class="wrap two"><div>
    ${DISCLAIM}
    <h2>目前狀態</h2>
    <p>依內政部 ${P.national.asOf} 說明：已有 <strong>${P.national.opened} 縣市開辦</strong>，累計受理 <strong>${P.national.cases.toLocaleString()} 件</strong>（透天 ${P.national.house.toLocaleString()} 案、公寓 ${P.national.apt} 案），諮詢${P.national.consults}。${P.national.round2}。</p>
    <p class="notice">截至查核日，本站<strong>未確認任何縣市正在受理中</strong>，因此不顯示「可申請」。實際受理期間以地方政府公告為準。</p>
    ${src('moi1022')}

    <h2 style="margin-top:40px">誰可以申請</h2>
    <table class="stack"><thead><tr><th>項目</th><th>條件</th></tr></thead><tbody>${P.eligibility.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</tbody></table>
    <p class="small" style="margin-top:12px"><strong>不得申請：</strong>${P.excluded.join('、')}。</p>
    ${src('moi0402', 'hsqx0901', 'bw')}

    <h2 style="margin-top:40px">公寓共用部分補助上限（萬元／棟）</h2>
    <p class="small">8 項中至少選 3 項，才可加選室內；公寓每棟合計最高 ${P.aptMax} 萬元。</p>
    <div class="bars">${P.aptItems.map(([t, v]) => `<div class="bar"><span>${t}</span><div class="tr"><div class="fl ${v >= 300 ? 'g' : ''}" style="width:${v / 4}%"></div></div><b>${v} 萬</b></div>`).join('')}</div>
    ${src('bw', 'moi0402')}

    <h2 style="margin-top:40px">透天住宅補助上限（萬元／棟）</h2>
    <div class="bars">${P.houseItems.map(([t, v]) => `<div class="bar"><span>${t}</span><div class="tr"><div class="fl" style="width:${v / 3}%"></div></div><b>${v} 萬</b></div>`).join('')}</div>
    ${src('tvbs')}

    <h2 style="margin-top:40px">室內、評估與耐震</h2>
    <ul class="ticks"><li>${P.indoor}</li><li>${P.assess}</li><li>${P.seismic}（<a href="${D.src.ncree.u}" target="_blank" rel="noopener">私有建物耐震弱層補強資訊網</a>）</li><li>${P.ratio}；${P.notFirstCome}</li></ul>
    ${src('bw', 'moi1022', 'tpe')}

    <h2 style="margin-top:40px">申請流程</h2>
    <ol class="steps">${P.steps.map(s => `<li>${s}</li>`).join('')}</ol>
    ${src('moi0905', 'moi0402')}

    <h2 style="margin-top:40px">各縣市受理情況</h2>
    <div class="scroll"><table class="stack"><thead><tr><th>縣市</th><th>狀態</th><th>說明</th><th>來源</th></tr></thead><tbody>
    ${D.counties.map(c => `<tr><td><a href="#county-${c.id}">${c.name}</a></td><td><span class="tag ${c.ext}">${D.extLabel[c.ext]}</span></td><td class="small">${c.note}</td><td class="src">${S(c.src)}</td></tr>`).join('')}
    </tbody></table></div>

    <h2 style="margin-top:40px">官方文件與免費輔導</h2>
    <ul class="ticks">${['twur', 'plan', 'moi0402', 'tcqa', 'ncree'].map(k => `<li><a href="${D.src[k].u}" target="_blank" rel="noopener">${D.src[k].t}</a> <span class="src">${D.src[k].org}${D.src[k].date ? '・' + D.src[k].date : ''}</span></li>`).join('')}</ul>
    <p class="small">各縣市均設有地方服務團，提供電話、臨櫃諮詢、評估與文件輔導，諮詢階段不收費。</p>

    <h2 style="margin-top:40px">常見問題</h2>
    ${P.faq.map(([q, a]) => `<details style="border-bottom:1px solid var(--line);padding:14px 0"><summary style="cursor:pointer;font-weight:700;min-height:28px">${q}</summary><p style="margin-top:10px">${a}</p></details>`).join('')}
    <p class="src" style="margin-top:16px">政策資料每日檢查官方異動（正式版排程）；本預覽版查核日 ${D.checkedAt}。</p>
  </div>
  <aside class="aside"><div class="panel">
    <h3>想等第 2 梯次？</h3><p class="small">先做資格初步比對，或登記需求；公告時我們會以您同意的方式通知。</p>
    <a class="btn gold" style="width:100%;margin-bottom:10px" href="#check" data-ev="start_assessment">資格初步比對</a>
    <a class="btn ghost" style="width:100%" href="#old-house-renewal">老宅延壽意願登記</a>
  </div></aside></div></section>`;

  /* ---------------- 資格初步比對（先給價值，不需留資料） ---------------- */
  R.check = () => phead('老宅延壽資格初步比對', '回答 5 個問題，立即看到初步結果。不需留下任何聯絡資料。', '<a href="#extension">老宅延壽</a>') + `
  <section class="band"><div class="wrap two"><div class="wiz">
    <form id="chk">
      <label class="f"><span>建物型態</span><select id="c_type"><option value="">請選擇</option><option value="apt">4–6 層公寓</option><option value="house">6 層以下透天</option><option value="tall">7 層以上大樓</option><option value="low">3 層以下公寓</option></select></label>
      <label class="f"><span>屋齡</span><select id="c_age"><option value="">請選擇</option><option value="30">30 年以上</option><option value="u">未滿 30 年</option><option value="?">不確定</option></select></label>
      <label class="f"><span>是否為合法建物（有使用執照或合法房屋證明）</span><select id="c_legal"><option value="">請選擇</option><option value="y">是</option><option value="?">不確定</option><option value="n">否</option></select></label>
      <label class="f"><span>用途</span><select id="c_use"><option value="">請選擇</option><option value="all">全棟住宅</option><option value="half">公寓：半數以上住宅</option><option value="less">住宅未達半數／有店面</option></select></label>
      <label class="f"><span>是否已進入都更、危老程序，或被判定須拆除</span><select id="c_ur"><option value="">請選擇</option><option value="n">否</option><option value="y">是</option></select></label>
      <button class="btn" type="submit">看初步結果</button>
    </form>
    <div id="chkOut" aria-live="polite" style="margin-top:22px"></div>
  </div>
  <aside class="aside panel"><h3>說明</h3><p class="small">比對依內政部公布之資格整理，僅供初步參考，最終以地方政府審查為準。</p>${src('moi0402', 'hsqx0901')}</aside></div></section>`;

  /* ---------------- 地圖 ---------------- */
  R.map = (sel) => phead('台灣縣市地圖', '以內政部直轄市、縣市界線圖資繪製全台 22 縣市。點選縣市查看老宅延壽受理狀態、案件數與資料涵蓋程度。') + `
  <section class="band"><div class="wrap">
    <div class="tabs" role="group" aria-label="切換檢視"><button type="button" data-v="map" aria-pressed="true">地圖</button><button type="button" data-v="list" aria-pressed="false">行政區列表</button></div>
    <div class="mapwrap" data-view="map" id="mapwrap">
      <div><div class="mapbox" id="bigMap"></div>
        <div class="legend"><span><i style="background:#CDBB96"></i>第 1 梯次已截止</span><span><i style="background:#B8C9CF"></i>七大都會區</span><span><i style="background:#DCE3E5"></i>其他縣市</span><span><i style="background:#142C3D"></i>目前選取</span></div>
        <p class="src" style="padding:0 14px 12px">圖資：${S('atlas')}，經 taiwan-atlas（MIT）簡化；金門、連江、澎湖以虛線框移位呈現。</p></div>
      <div>
        <div class="panel" id="cpanel" aria-live="polite"><h3>請選擇縣市</h3><p class="small muted">滑鼠移到縣市會高亮，點選後顯示資料。鍵盤可用 Tab 移動、Enter 選取。</p></div>
        <div class="clistbox" style="margin-top:18px"><h3 style="font-size:17px">七大都會區</h3><ul class="clist" id="clistMetro"></ul><h3 style="font-size:17px;margin-top:18px">其他縣市</h3><ul class="clist" id="clistOther"></ul></div>
      </div>
    </div>
  </div></section>`;

  window.countyPanel = (c) => {
    const n = v => v == null ? '<span class="tag none">尚未接入</span>' : v;
    const cover = c.cases != null ? '部分（老宅延壽案件數）' : '僅受理狀態';
    return `<span class="kicker">${c.metro ? '七大都會區' : '縣市'}</span><h3 style="font-size:26px">${c.name}</h3>
      <dl><dt>老宅延壽</dt><dd><span class="tag ${c.ext}">${D.extLabel[c.ext]}</span><br><span class="small">${c.note}</span></dd>
      <dt>延壽案件數</dt><dd>${c.cases != null ? `${c.cases} 件<span class="small muted">（${c.casesAt}）</span>` : n(null)}</dd>
      <dt>目前可查詢補助</dt><dd class="small">${c.ext === 'closed' || c.ext === 'opened' ? '老宅延壽（待第 2 梯次公告）；私有住宅耐震弱層補強' : '私有住宅耐震弱層補強；老宅延壽開辦狀況待查證'}</dd>
      <dt>都更案件數</dt><dd>${n(c.ur)}</dd><dt>危老資料</dt><dd>${n(c.dl)}</dd><dt>社會住宅</dt><dd>${n(c.sh)}</dd>
      <dt>資料涵蓋程度</dt><dd class="small">${cover}</dd></dl>
      <p class="src">來源：${S(c.src)}</p>
      <a class="btn sm" href="#county-${c.id}">前往縣市詳細頁</a>`;
  };

  R.county = (id) => {
    const c = cty(id); if (!c) return R.notfound();
    const seo = D.seo.find(s => s.county === id);
    return phead(c.name + '老屋再生資訊', `${c.name}的老宅延壽受理狀態、可查詢補助與資料涵蓋程度。`, '<a href="#map">縣市地圖</a>') + `
    <section class="band"><div class="wrap two"><div>
      <div class="panel">${countyPanel(c).replace(/<a class="btn sm"[^>]*>.*?<\/a>/, '')}</div>
      <h2 style="margin-top:36px">資料狀態說明</h2>
      <p>都更案件數、危老核准件數與社會住宅數量，本版尚未接入各縣市與國土署的官方統計，因此顯示「尚未接入」，不以推估或虛構數字替代。正式版將以排程從官方開放資料更新，並標示資料日期。</p>
      ${c.site ? `<p>地方主管機關：<a href="${c.site[1]}" target="_blank" rel="noopener">${c.site[0]}</a></p>` : ''}
      <p>全國最新申請表單、各縣市受理情形與諮詢窗口：<a href="${D.src.twur.u}" target="_blank" rel="noopener">${D.src.twur.t}</a></p>
      ${seo ? `<p><a href="#${seo.slug}">閱讀：${seo.t}</a></p>` : ''}
    </div><aside class="aside panel"><h3>${c.name}的老屋需求登記</h3><p class="small">先登記，第 2 梯次公告或有適合服務時通知您。</p><a class="btn gold" style="width:100%" href="#interest" data-prefill="${c.name}">登記需求</a></aside></div></section>`;
  };

  /* ---------------- SEO 頁 ---------------- */
  const SEO_BODY = {
    'seo-taiwan': () => `<p>「老宅延壽機能復新計畫」由內政部國土管理署推動，${P.budget}，${P.period}。全國屋齡 30 年以上住宅約 516 萬戶，其中 4–6 層老舊公寓約 127 萬戶，是計畫主要對象之一。</p>${src('moi0905', 'plan', 'tcqa')}
      <h2>補多少</h2><p>公寓共用部分每棟最高 ${P.aptMax} 萬元，其中增設電梯最高 400 萬、外牆最高 300 萬；透天立面依樓層 100–300 萬。${P.indoor}。</p>${src('moi0402', 'bw')}
      <h2>現在的時程</h2><p>${P.national.opened} 縣市已開辦、累計受理 ${P.national.cases.toLocaleString()} 件；${P.national.round2}。</p>${src('moi1022')}`,
    'seo-elevator': () => `<p>老宅延壽將「增設昇降設備」列為公寓共用部分補助項目，每棟最高 400 萬元，並與外牆、管線、樓梯間等項目以「整體包裹」方式補助。國土署表示，過去單獨補助電梯常因一樓住戶沒有使用需求而卡關，包裹補助讓一樓也同時受惠，有機會提高整合意願。</p>${src('bw', 'elev')}
      <h2>評估重點</h2><ul class="ticks"><li>樓梯間或外側是否有設置電梯塔的空間與法規條件</li><li>結構安全評估（申請本計畫須先完成耐震初評）</li><li>所有權人同意與後續維護費用分攤</li><li>舊電梯維修不在補助範圍</li></ul>${src('bw')}`,
    'seo-renovation-cost': () => `<p>市場報導中，老屋翻修行情常落在每坪 3 萬至 8 萬元，屋況差者更高。差距主要來自管線是否全面更新、是否需要防水與泥作、格局是否變動。</p>${src('tvbs')}
      <h2>抓預算的順序</h2><ol class="steps"><li>先做屋況與結構檢查</li><li>水電、防水、窗戶優先</li><li>廚衛與收納次之</li><li>表面裝修最後，並保留 10% 以上預備金</li></ol>
      <p style="margin-top:16px">若是 30 年以上公寓，室外共用部分（外牆、屋頂、管線）可評估老宅延壽補助；室內安全優化每戶最高 20–30 萬元。</p>${src('bw')}`,
    'seo-repair-subsidy': () => `<table class="stack"><thead><tr><th>補助</th><th>對象</th><th>比例／上限</th></tr></thead><tbody>
      <tr><td>老宅延壽機能復新</td><td>30 年以上 4–6 層公寓、6 層以下透天</td><td>各項 65% 為限；公寓每棟最高 960 萬</td></tr>
      <tr><td>私有住宅耐震弱層補強</td><td>經評估有耐震弱層之私有住宅</td><td>45%、上限 450 萬；具潛在危險疑慮最高 85%</td></tr></tbody></table>${src('moi0402', 'moi1022')}
      <p>兩者目的不同：延壽著重機能與外部修繕，耐震弱層補強著重結構。同一修繕項目已請領其他政府補助者，不得重複申請延壽補助。</p>${src('bw')}`,
    'seo-asset': () => `<p>老屋的選擇大致有四種：維持現況、修繕後自住、翻新後出租、等待或推動重建。差別在於投入資金、時間與需要多少人同意。</p>
      <table class="stack"><thead><tr><th>路徑</th><th>資金</th><th>時間</th><th>同意門檻</th></tr></thead><tbody>
      <tr><td>修繕（含老宅延壽）</td><td>中</td><td>數月至一年</td><td>依項目，共用部分需住戶共識</td></tr>
      <tr><td>翻新出租</td><td>中</td><td>數月</td><td>個人可決定</td></tr>
      <tr><td>危老重建</td><td>高（或與建商合建）</td><td>數年</td><td>原則全體同意</td></tr>
      <tr><td>都市更新</td><td>高（或由實施者出資）</td><td>數年以上</td><td>依都更條例比例</td></tr></tbody></table>
      <p style="margin-top:16px">可先用<a href="#calc">資產效益試算</a>比較出租前後的現金流。</p>`
  };
  R.seo = (slug) => {
    const s = D.seo.find(x => x.slug === slug); if (!s) return R.notfound();
    let body;
    if (s.county) {
      const c = cty(s.county);
      body = `<p>${c.name}已配合內政部開辦老宅延壽計畫。目前狀態：<span class="tag ${c.ext}">${D.extLabel[c.ext]}</span>。${c.note}。</p>${src(c.src)}
        ${c.cases != null ? `<p>已公開的受理數字：<strong>${c.cases} 件</strong>（${c.casesAt}）。</p>` : ''}
        <h2>${c.name}屋主可以先做什麼</h2><ul class="ticks"><li>確認建物合法性：使用執照或合法房屋證明${c.id === 'J' ? '；新竹縣共有 17 個都市計畫區，無建照使照者可依位於都市計畫區內外初判' : ''}</li><li>洽${c.name}地方服務團免費諮詢${c.site ? `（主管機關：<a href="${c.site[1]}" target="_blank" rel="noopener">${c.site[0]}</a>）` : ''}</li><li>先完成耐震初評，掌握修繕需求</li><li>公寓需先取得鄰居共識、推派代表</li></ul>
        ${c.id === 'J' ? src('hsqx') : ''}
        <h2>全國規則摘要</h2><p>補助以各項 65% 為限，公寓每棟最高 ${P.aptMax} 萬元；${P.national.round2}。</p>${src('moi0402', 'moi1022')}`;
    } else body = SEO_BODY[slug]();
    return phead(s.t, s.intro || '', '<a href="#seo-index">專題</a>') + `<section class="band"><div class="wrap two"><div>${DISCLAIM}${body}</div>
      <aside class="aside panel"><h3>想知道自己的房子適不適合？</h3><a class="btn gold" style="width:100%;margin-bottom:10px" href="#check" data-ev="start_assessment">資格初步比對</a><a class="btn ghost" style="width:100%" href="#interest">登記需求</a></aside></div></section>`;
  };
  R['seo-index'] = () => phead('專題與各縣市專頁', '每頁內容依縣市或主題不同，並附官方來源。') + `<section class="band"><div class="wrap"><ul class="clist">${D.seo.map(s => `<li><a class="small" style="display:flex;justify-content:space-between;padding:14px 4px;border-bottom:1px solid var(--line);text-decoration:none;color:inherit" href="#${s.slug}"><span>${s.t}</span><span class="muted">→</span></a></li>`).join('')}</ul></div></section>`;

  /* ---------------- 試算 ---------------- */
  R.calc = () => phead('資產效益試算', '比較維持現況與翻新後出租的年現金流與回收年限。只在您的瀏覽器計算，不需留下資料。', '<a href="#services">服務與工具</a>') + `
  <section class="band"><div class="wrap two"><div class="wiz"><form id="calcF">
    <div class="grid2">
      <label class="f"><span>坪數（室內）</span><input id="k_ping" type="number" inputmode="decimal" value="28" min="1"></label>
      <label class="f"><span>翻新單價（萬元／坪）</span><input id="k_unit" type="number" inputmode="decimal" value="5" min="0" step="0.5"></label>
      <label class="f"><span>目前月租金（元，未出租填 0）</span><input id="k_now" type="number" inputmode="numeric" value="16000" min="0"></label>
      <label class="f"><span>翻新後預估月租金（元）</span><input id="k_after" type="number" inputmode="numeric" value="24000" min="0"></label>
      <label class="f"><span>年空置月數</span><input id="k_vac" type="number" value="1" min="0" max="12"></label>
      <label class="f"><span>可申請補助（萬元，無則 0）</span><input id="k_sub" type="number" value="0" min="0"></label>
    </div>
    <p class="tiny muted">預設數字為示範值，請改成您的實際數字。翻新單價可參考市場報導每坪 3–8 萬元的區間。</p>
  </form><div class="calcout" id="calcOut" aria-live="polite"></div>
  <p class="tiny muted" style="margin-top:12px">試算未計入稅費、貸款利息、管理維修與房價變動，結果僅供參考，不構成投資建議。</p></div>
  <aside class="aside panel"><h3>想請專人一起看？</h3><a class="btn gold" style="width:100%" href="#renovation-consultation">預約諮詢</a>${src('tvbs')}</aside></div></section>`;

  /* ---------------- 其他頁 ---------------- */
  R.academy = () => phead('都更知識學院', '把延壽、危老、都更與合建講成白話，所有引用附來源。') + `<section class="band"><div class="wrap">
    <div class="scroll"><table class="stack"><thead><tr><th>路徑</th><th>做什麼</th><th>誰主導</th><th>同意門檻</th><th>政府支持</th></tr></thead><tbody>
    <tr><td><a href="#extension">老宅延壽</a></td><td>不拆除，修繕外牆、管線、電梯、無障礙</td><td>住戶／社區</td><td>依項目取得所有權人共識</td><td>各項 65% 為限，公寓最高 960 萬／棟</td></tr>
    <tr><td><a href="#module-dangerous-old">危老重建</a></td><td>拆除重建，小基地可行</td><td>所有權人（常與建商合作）</td><td>原則全體同意</td><td>容積獎勵、稅賦優惠（依條例）</td></tr>
    <tr><td><a href="#module-private-ur">民辦都更</a></td><td>整體開發、權利變換</td><td>更新會或實施者</td><td>依都市更新條例比例</td><td>容積獎勵、稅賦優惠（依條例）</td></tr>
    <tr><td><a href="#module-public-ur">公辦都更</a></td><td>政府主導之更新</td><td>政府或委託實施者</td><td>依條例與計畫</td><td>公部門整合</td></tr>
    </tbody></table></div>${src('moi0402')}
    <h2 style="margin-top:40px">專題</h2><ul class="ticks">${D.seo.map(s => `<li><a href="#${s.slug}">${s.t}</a></li>`).join('')}</ul></div></section>`;

  R.cases = () => phead('真實翻新案例', '只刊登取得屋主與施工團隊書面授權、可查證的真實案例。') + `<section class="band"><div class="wrap"><div class="panel"><h3>目前尚無已授權案例</h3><p>為避免以示意圖冒充施工實績，本區在取得授權前保持空白。若您是屋主或施工團隊，願意分享案例，歡迎提出合作申請。</p><a class="btn" href="#partner-application">提出合作申請</a></div></div></section>`;

  R.privacy = () => phead('個資保護聲明', '依個人資料保護法，說明本站蒐集個人資料的目的、範圍與您的權利。') + `<section class="band"><div class="wrap" style="max-width:860px">
    <h2>蒐集目的</h2><p>提供老屋修繕、補助資訊、都市更新研究及相關專業服務之聯繫與需求評估（服務處理）；經您另行同意者，寄送政策更新與電子報（行銷資訊）。兩者分開同意，不同意行銷不影響服務處理。</p>
    <h2>蒐集項目</h2><p>房屋條件（縣市、行政區、型態、屋齡、樓層等）、需求內容、姓名、手機或 Email（至少一種）、選填之 LINE 聯絡方式與地址。地址為選填，僅用於評估服務範圍。</p>
    <h2>利用範圍與期間</h2><p>僅由 Simon HC 服務人員於提供服務必要範圍內使用；需轉介建築師、技師或施工團隊時，將先取得您同意。案件結案後保存 2 年，期滿刪除或去識別化；行銷名單保存至您取消訂閱為止。</p>
    <h2>保存方式與安全</h2><p>資料以加密方式存放於具存取控管之資料庫（Cloudflare D1），僅管理員可讀取；不放入公開資料表、前端程式或廣告分析工具。轉換追蹤只記錄頁面與事件名稱，不含姓名、電話、Email 或地址。</p>
    <h2>您的權利</h2><p>您可請求查詢、閱覽、製給複本、補充或更正、停止蒐集處理利用、刪除，以及隨時取消訂閱。請以表單送出時取得之案件編號聯絡我們。</p>
    <h2>聯絡窗口</h2><p>Simon HC 台灣老屋再生研究所　Email：simon.chao888@gmail.com（請附上案件編號）。</p>
    <p class="src">版本 old-house-2026-12-21。</p></div></section>`;

  R.sources = () => phead('資料與圖片來源', '本站引用的官方資料、新聞報導與圖片素材清冊。') + `<section class="band"><div class="wrap">
    <h2>資料來源</h2><div class="scroll"><table class="stack"><thead><tr><th>名稱</th><th>發布單位</th><th>類型</th><th>日期</th></tr></thead><tbody>
    ${Object.values(D.src).map(s => `<tr><td><a href="${s.u}" target="_blank" rel="noopener">${s.t}</a></td><td>${s.org}</td><td>${s.kind}</td><td>${s.date || '—'}</td></tr>`).join('')}</tbody></table></div>
    <h2 style="margin-top:40px">圖片素材清冊</h2><p>${esc(D.imageNote)}</p>
    <div class="scroll"><table class="stack"><thead><tr><th>位置</th><th>主題</th><th>類型</th><th>授權</th><th>真實攝影</th></tr></thead><tbody>
    <tr><td>首頁主視覺</td><td>老公寓街景與增設電梯</td><td>原創向量插畫</td><td>Simon HC 自有</td><td>待替換</td></tr>
    ${D.modules.map(m => `<tr><td>${m.t}</td><td>${m.art}</td><td>原創向量插畫</td><td>Simon HC 自有</td><td>待替換</td></tr>`).join('')}
    <tr><td>台灣地圖</td><td>22 縣市行政區界</td><td>政府開放資料</td><td>政府資料開放授權條款第 1 版；taiwan-atlas MIT</td><td>—</td></tr>
    </tbody></table></div></div></section>`;

  R.subscribe = () => phead('訂閱補助政策更新與電子報', '第 2 梯次公告、受理期間與新補助，第一時間通知。只需要 Email。', '') + `<section class="band"><div class="wrap two"><div class="wiz"><form id="subF" novalidate>
    <input class="hp" id="sub_hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <label class="f"><span>Email</span><input id="sub_email" type="email" autocomplete="email" required></label>
    <label class="f"><span>關心的縣市（選填）</span><select id="sub_county"><option value="">全國</option>${D.counties.map(c => `<option>${c.name}</option>`).join('')}</select></label>
    <label class="consent"><input type="checkbox" id="sub_ok"><span>我同意 Simon HC 以 Email 寄送補助政策更新與老屋再生知識電子報，並已閱讀<a href="#privacy">個資保護聲明</a>。可隨時取消訂閱。</span></label>
    <div id="subErr" class="err" role="alert"></div>
    <button class="btn gold" type="submit">訂閱</button></form><div id="subOut" aria-live="polite"></div></div>
    <aside class="aside panel"><p class="small">訂閱為獨立同意，與服務聯繫分開。</p></aside></div></section>`;

  R.notfound = () => phead('找不到頁面', '這個網址沒有對應的內容。') + `<section class="band"><div class="wrap"><a class="btn" href="#">回首頁</a></div></section>`;
})();
