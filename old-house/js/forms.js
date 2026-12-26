/* 獲客表單：三步驟意願登記、社區都更意願、合作申請、老屋健診、訂閱、資格比對、試算 */
(function () {
  const D = window.SITE, R = window.ROUTES, $ = id => document.getElementById(id);
  const CONSENT_VER = 'old-house-v9-2026-12-22';
  const opt = (arr, v) => arr.map(x => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(val)}"${val === v ? ' selected' : ''}>${esc(lab)}</option>`; }).join('');
  const countyNames = D.counties.map(c => c.name);
  const toast = (m) => { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); };
  window.toast = toast;

  /* ---------- 共用：送出名單 ---------- */
  const newId = (p) => { const d = new Date(); const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`; return `${p}-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`; };
  const phoneOk = s => /^09\d{8}$/.test(String(s).replace(/[\s-]/g, ''));
  const emailOk = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s).trim());
  window.validators = { phoneOk, emailOk };

  async function submitLead(lead, guard) {
    // 防垃圾：蜜罐欄位、最短填寫時間、同裝置 60 秒限流（正式版另有伺服器端 Rate Limiting）
    if (guard.hp) throw new Error('送出失敗，請重新整理後再試。');
    if (Date.now() - guard.started < 3000) throw new Error('填寫速度過快，請確認內容後再送出。');
    const last = LS.get('v7_lastSubmit', 0);
    if (Date.now() - last < 60000) throw new Error('剛剛已送出一筆資料，請 1 分鐘後再試。');
    const now = new Date().toISOString();
    if (Store.mode === 'api') {
      const body = { type: lead.type, landing: lead.landing, county: lead.county, town: lead.town || '', house: lead.house, community: lead.community, partner: lead.partner, needs: lead.needs, categories: lead.categories,
        timing: lead.timing, budget: lead.budget, discussed: lead.discussed, message: lead.message || '', contact: lead.contact,
        consents: { service: !!lead.consents.service.agreed, marketing: !!lead.consents.marketing.agreed },
        utm: { channel: UTM.channel, source: UTM.source, medium: UTM.medium, campaign: UTM.campaign, referrer: UTM.referrer }, is_test: !!UTM.isTest, t: guard.started, website: guard.hp || '' };
      const j = await Store.api('/api/renewal/lead', body);
      lead.id = j.id; lead.server = j; LS.set('v7_lastSubmit', Date.now());
      return lead;
    }
    Object.assign(lead, {
      created: now, status: '新需求', priority: 0, owner: '',
      source: { channel: UTM.channel, utm_source: UTM.source, utm_medium: UTM.medium, utm_campaign: UTM.campaign, utm_content: UTM.content, referrer: UTM.referrer, landing: lead.landing },
      is_test: !!UTM.isTest, history: [{ at: now, by: 'system', action: '建立名單' }], notes: []
    });
    await Store.put('service_leads', lead); // 必須成功寫入才繼續
    LS.set('v7_lastSubmit', Date.now());
    // 通知：未取得 Email／LINE 憑證前，記錄為「待設定」，保留站內通知（後台新名單提示）
    const n = { id: lead.id, lead_id: lead.id, at: now, is_test: lead.is_test, entries: [
      { to: 'customer', channel: lead.contact?.email ? 'email' : lead.contact?.phone ? 'sms' : 'none', status: 'pending_config', detail: 'Email／簡訊服務憑證尚未設定，未實際寄出' },
      { to: 'admin', channel: 'email', status: 'pending_config', detail: '管理員 Email 通知憑證尚未設定' },
      { to: 'admin', channel: 'line', status: 'pending_config', detail: 'LINE Messaging API 憑證尚未設定' },
      { to: 'admin', channel: 'in_site', status: 'ok', detail: '後台新名單提示' }
    ] };
    try { await Store.put('notify_log', n); } catch (e) { /* 通知紀錄失敗不影響名單 */ }
    track('submit_lead_success', { lead_type: lead.type, need: (lead.categories || []).join('|') });
    return lead;
  }
  window.submitLead = submitLead;

  function success(lead, scope) {
    return `<div class="okbox" tabindex="-1" id="okbox"><span class="kicker">已收到您的需求</span><h2>謝謝，我們已建立您的案件</h2>
      <p>案件編號</p><p class="id">${esc(lead.id)}</p>${lead.server && lead.server.duplicate ? '<div class="alert">這份需求 24 小時內已送出過，沒有重複建立，以上為原案件編號。</div>' : ''}
      <p>${scope}</p>
      <div class="alert">提醒：本站不是政府官方申請平台。此登記<strong>不等於</strong>已向政府提出補助申請${lead.type === 'community' ? '，也<strong>不具</strong>法定都市更新同意書效力' : ''}。</div>
      <p class="note">${Store.mode === 'api' ? '資料已加密保存。' + (lead.server && lead.server.email_ready && lead.contact && lead.contact.email && lead.type !== 'subscription' ? '收件確認信已寄到您的 Email（若沒看到請檢查垃圾郵件匣）。' : '我們會依您偏好的方式聯繫。') + (lead.server && lead.server.marketing === 'confirm_sent' ? '您勾選了電子報，請到信箱點確認連結完成訂閱。' : '') : Store.mode === 'db' ? '資料已寫入後台資料庫。自動收件通知服務尚未啟用，我們會依您偏好的方式人工聯繫。' : '目前為本機預覽模式：資料只存在這台裝置的瀏覽器。'}如需更正或刪除資料，請來信 simon.chao888@gmail.com 並提供案件編號。</p>
      <a class="btn" href="#">回首頁</a> <a class="btn line" href="#extension">看老宅延壽專區</a></div>`;
  }
  function storeNote() {
    return Store.mode === 'local' ? '<div class="alert bad storenote">預覽模式：無法連線雲端資料庫，送出的資料只會存在這台裝置的瀏覽器，供測試流程用。</div>' : '';
  }
  const testNote = () => UTM.isTest ? '<div class="alert">測試模式：本筆資料會標記為測試名單，不計入正式營運統計。</div>' : '';

  /* ---------- 三步驟意願登記 ---------- */
  const W = { step: 1, d: {}, started: 0 };
  const DEF = () => ({ county: '', town: '', htype: '', age: '', floor: '', elevator: '', use: '', address: '', needs: [], timing: '', budget: '', discussed: '', note: '', name: '', phone: '', email: '', line: '', pref: '', ptime: '', c_service: false, c_mkt: false, company: '', role: '' });

  function initW(key) {
    const L = D.landing[key] || D.landing.interest;
    const draft = LS.get('v7_draft', null);
    W.d = Object.assign(DEF(), draft && draft.key === key ? draft.d : {});
    W.d.c_service = false; W.d.c_mkt = false; W.d.name = W.d.phone = W.d.email = W.d.line = '';
    if (!W.d.needs.length) W.d.needs = L.needs.slice();
    const pf = sessionStorage.getItem('prefill'); if (pf) { if (countyNames.includes(pf)) W.d.county = pf; else W.d.note = W.d.note || ('社區／地址：' + pf); sessionStorage.removeItem('prefill'); }
    try { const h = JSON.parse(sessionStorage.getItem('prefillHealth') || 'null'); if (h) { Object.keys(h).forEach(k => { if (h[k]) W.d[k] = h[k]; }); sessionStorage.removeItem('prefillHealth'); } } catch (e) {}
    W.step = 1; W.key = key; W.started = Date.now(); W.partner = !!L.partner; W.startedForm = false;
    setTimeout(() => track('view_interest_page', { landing: key }), 0);
  }
  function landing(key) {
    const L = D.landing[key];
    return () => {
      initW(key);
      const intro = L.partner ? '建築師事務所、營造、室內裝修、電梯、防水與結構技師等團隊，歡迎提出合作。' : '想了解政府老宅延壽補助、老屋翻新、電梯增設，或未來都市更新機會？留下需求，我們提供適合的資訊與專業服務方向。';
      return PHEAD(L.partner ? L.t : key === 'interest' ? '讓你的老屋，有更好的下一步。' : L.t, L.partner || key === 'interest' ? intro : intro, '意願登記') +
        `<section class="sec tight"><div class="wrap layout"><div>${DISCLAIM}${storeNote()}${testNote()}<div class="panel" id="wiz"></div></div>
        <aside class="aside"><div class="panel"><h3>登記後會發生什麼</h3><ol class="small" style="padding-left:1.2em"><li>資料寫入成功後取得案件編號</li><li>專人依需求類型初步評估</li><li>以你偏好的方式與時段聯繫</li><li>需要現場評估時另行約定</li></ol><p class="note">服務範圍：資訊說明、需求評估、專業轉介與整合。不代辦政府補助送件、不保證取得補助。</p><a class="link" href="#privacy">個資保護聲明</a></div></aside></div></section>`;
    };
  }
  Object.keys(D.landing).forEach(k => R[k] = landing(k));

  function stepHTML() {
    const d = W.d, s = W.step;
    const prog = `<div class="prog">${['房屋條件', '服務需求', '聯絡方式'].map((t, i) => `<div class="${i + 1 === s ? 'on' : i + 1 < s ? 'done' : ''}">${i + 1}. ${t}</div>`).join('')}</div>`;
    let body = '';
    if (s === 1) body = `<h2 style="font-size:24px">第一步：房屋條件</h2>
      ${W.partner ? `<div class="g2"><label class="f"><span>公司／團隊名稱 *</span><input id="w_company" type="text" value="${esc(d.company)}"></label><label class="f"><span>專業類別 *</span><select id="w_role"><option value="">請選擇</option>${opt(['建築師事務所', '營造廠', '室內裝修', '電梯廠商', '防水／外牆工程', '結構技師', '建設公司', '其他'], d.role)}</select></label></div>` : ''}
      <div class="g2"><label class="f"><span>${W.partner ? '主要服務縣市' : '所在縣市'} *</span><select id="w_county"><option value="">請選擇</option>${opt(countyNames, d.county)}</select></label>
      <label class="f"><span>行政區${W.partner ? '' : ' *'}</span><select id="w_town"><option value="">請選擇</option>${opt((window.TOWNS[d.county] || []), d.town)}</select></label></div>
      ${W.partner ? '' : `<div class="g3"><label class="f"><span>住宅類型 *</span><select id="w_htype"><option value="">請選擇</option>${opt(['公寓（4–6 層）', '公寓（3 層以下）', '透天', '華廈（7–10 層）', '大樓（11 層以上）', '其他'], d.htype)}</select></label>
      <label class="f"><span>屋齡 *</span><select id="w_age"><option value="">請選擇</option>${opt(['未滿 20 年', '20–29 年', '30–39 年', '40–49 年', '50 年以上', '不確定'], d.age)}</select></label>
      <label class="f"><span>所在樓層</span><input id="w_floor" type="text" inputmode="numeric" placeholder="例：4F／整棟" value="${esc(d.floor)}"></label></div>
      <div class="g3"><label class="f"><span>有無電梯</span><select id="w_elevator"><option value="">請選擇</option>${opt(['無', '有'], d.elevator)}</select></label>
      <label class="f"><span>使用方式</span><select id="w_use"><option value="">請選擇</option>${opt(['自住', '出租', '空置', '其他'], d.use)}</select></label>
      <label class="f"><span>地址（選填）</span><input id="w_address" type="text" autocomplete="street-address" placeholder="可只填路段" value="${esc(d.address)}"></label></div>`}`;
    if (s === 2) body = `<h2 style="font-size:24px">第二步：${W.partner ? '合作項目' : '服務需求'}</h2><fieldset style="border:0;padding:0;margin:0 0 16px"><legend style="font-weight:600;margin-bottom:8px">${W.partner ? '可提供的服務（可複選）' : '需要哪些協助（可複選）'} *</legend><div class="chips">${D.needs.map((n, i) => `<label class="chip"><input type="checkbox" name="need" value="${esc(n)}" id="need${i}"${d.needs.includes(n) ? ' checked' : ''}>${esc(n)}</label>`).join('')}</div></fieldset>
      <div class="g3"><label class="f"><span>預計執行時間</span><select id="w_timing"><option value="">請選擇</option>${opt(['3 個月內', '半年內', '1 年內', '1 年以上', '先了解'], d.timing)}</select></label>
      <label class="f"><span>初步預算</span><select id="w_budget"><option value="">請選擇</option>${opt(['50 萬以下', '50–150 萬', '150–300 萬', '300 萬以上', '視補助而定', '未定'], d.budget)}</select></label>
      <label class="f"><span>社區是否已共同討論</span><select id="w_discussed"><option value="">請選擇</option>${opt(['尚未', '有初步討論', '已有共識', '不適用'], d.discussed)}</select></label></div>
      <label class="f"><span>其他需求說明</span><textarea id="w_note" maxlength="800">${esc(d.note)}</textarea></label>`;
    if (s === 3) body = `<h2 style="font-size:24px">第三步：聯絡方式</h2>
      <input class="hp" id="w_hp" tabindex="-1" autocomplete="off" aria-hidden="true" placeholder="請勿填寫">
      <div class="g2"><label class="f"><span>稱呼 *</span><input id="w_name" type="text" autocomplete="name" value="${esc(d.name)}"></label>
      <label class="f"><span>手機</span><input id="w_phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="09xxxxxxxx" value="${esc(d.phone)}"></label>
      <label class="f"><span>Email</span><input id="w_email" type="email" autocomplete="email" value="${esc(d.email)}"></label>
      <label class="f"><span>LINE ID（選填）</span><input id="w_line" type="text" value="${esc(d.line)}"></label>
      <label class="f"><span>偏好聯絡方式</span><select id="w_pref">${opt([['', '請選擇'], '電話', 'Email', 'LINE'], d.pref)}</select></label>
      <label class="f"><span>偏好聯絡時段</span><select id="w_ptime">${opt([['', '不限'], '平日上午', '平日下午', '平日晚上', '週末'], d.ptime)}</select></label></div>
      <p class="note" style="margin-top:-4px">手機與 Email 至少填一項。</p>
      <label class="consent"><input type="checkbox" id="w_cs"${d.c_service ? ' checked' : ''}><span><strong>必要：</strong>我同意 Simon HC 為提供老屋修繕、補助資訊、都市更新研究及相關服務聯繫之目的，蒐集、處理及利用上述個人資料，並已閱讀<a href="#privacy">個資保護聲明</a>（蒐集目的、利用範圍、保存方式、當事人權利與聯絡窗口）。</span></label>
      <label class="consent"><input type="checkbox" id="w_cm"${d.c_mkt ? ' checked' : ''}><span><strong>選擇性：</strong>我願意收到補助政策更新與老屋再生知識電子報。不勾選不影響服務。</span></label>`;
    return prog + `<form id="wf" novalidate>${body}<div id="werr" class="err" role="alert"></div><div class="wnav">${s > 1 ? '<button type="button" class="btn line" id="wback">上一步</button>' : '<span></span>'}<button type="submit" class="btn ${s === 3 ? 'gold' : ''}" id="wnext">${s === 3 ? '送出登記' : '下一步'}</button></div></form>`;
  }
  function collect() {
    const d = W.d; const v = id => $(id) ? $(id).value.trim() : undefined;
    ['county', 'town', 'htype', 'age', 'floor', 'elevator', 'use', 'address', 'timing', 'budget', 'discussed', 'note', 'name', 'phone', 'email', 'line', 'pref', 'ptime', 'company', 'role'].forEach(k => { const x = v('w_' + k); if (x !== undefined) d[k] = x; });
    if (W.step === 2) d.needs = [...document.querySelectorAll('input[name=need]:checked')].map(x => x.value);
    if ($('w_cs')) { d.c_service = $('w_cs').checked; d.c_mkt = $('w_cm').checked; }
    const { name, phone, email, line, c_service, c_mkt, ...safe } = d; LS.set('v7_draft', { key: W.key, d: safe }); // 草稿不含聯絡資料
  }
  function validate() {
    const d = W.d, e = [];
    if (W.step === 1) { if (!d.county) e.push('請選擇縣市'); if (W.partner) { if (!d.company) e.push('請填寫公司／團隊名稱'); if (!d.role) e.push('請選擇專業類別'); } else { if (!d.town) e.push('請選擇行政區'); if (!d.htype) e.push('請選擇住宅類型'); if (!d.age) e.push('請選擇屋齡'); } }
    if (W.step === 2 && !d.needs.length) e.push('請至少選擇一項');
    if (W.step === 3) {
      if (!d.name) e.push('請填寫稱呼');
      if (!d.phone && !d.email) e.push('手機與 Email 請至少填寫一項');
      if (d.phone && !phoneOk(d.phone)) e.push('手機格式應為 09 開頭共 10 碼');
      if (d.email && !emailOk(d.email)) e.push('Email 格式不正確');
      if (!d.c_service) e.push('請勾選必要的個資利用同意');
    }
    return e;
  }
  function renderWiz() {
    const box = $('wiz'); if (!box) return;
    box.innerHTML = stepHTML();
    $('w_county') && $('w_county').addEventListener('change', e => { W.d.county = e.target.value; W.d.town = ''; $('w_town').innerHTML = '<option value="">請選擇</option>' + opt(window.TOWNS[W.d.county] || [], ''); });
    $('wback') && $('wback').addEventListener('click', () => { collect(); W.step--; renderWiz(); box.querySelector('h2').focus?.(); });
    box.querySelector('form').addEventListener('input', () => { if (!W.startedForm) { W.startedForm = true; track('start_lead_form', { landing: W.key }); } }, { once: true });
    $('wf').addEventListener('submit', async (ev) => {
      ev.preventDefault(); collect(); const errs = validate();
      if (errs.length) { $('werr').innerHTML = errs.map(esc).join('<br>'); return; }
      $('werr').textContent = '';
      if (W.step < 3) { W.step++; track('start_lead_form', { landing: W.key, step: W.step }); renderWiz(); box.scrollIntoView({ block: 'start' }); return; }
      const btn = $('wnext'); btn.disabled = true; btn.textContent = '送出中…';
      const d = W.d, cats = [...new Set(d.needs.map(n => D.needCat[n]))]; if (W.partner) cats.splice(0, cats.length, 'B2B合作');
      const now = new Date().toISOString();
      const lead = { id: newId(W.partner ? 'SP' : 'SH'), type: W.partner ? 'partner' : 'service', landing: W.key,
        house: W.partner ? null : { county: d.county, town: d.town, type: d.htype, age: d.age, floor: d.floor, elevator: d.elevator, use: d.use, address: d.address },
        partner: W.partner ? { company: d.company, role: d.role, county: d.county } : null,
        county: d.county, town: d.town, needs: d.needs, categories: cats, timing: d.timing, budget: d.budget, discussed: d.discussed, message: d.note,
        contact: { name: d.name, phone: d.phone.replace(/[\s-]/g, ''), email: d.email, line: d.line, pref: d.pref, time: d.ptime },
        consents: { service: { agreed: true, at: now, version: CONSENT_VER }, marketing: { agreed: !!d.c_mkt, at: d.c_mkt ? now : null, version: CONSENT_VER } } };
      try {
        await submitLead(lead, { hp: $('w_hp').value, started: W.started });
        if (d.c_mkt) track('subscribe_policy_updates', { via: 'lead_form' });
        if (W.key === 'renovation-consultation') track('request_consultation', {});
        LS.set('v7_draft', null);
        box.innerHTML = success(lead, W.partner ? '我們會於 5 個工作天內審閱合作資料並與您聯繫。' : '我們會依您的需求類型進行初步評估，並以您偏好的方式聯繫。服務內容為資訊說明、需求評估與專業轉介，不代辦政府補助送件。');
        $('okbox').focus();
      } catch (err) {
        btn.disabled = false; btn.textContent = '送出登記';
        $('werr').textContent = (err && err.code === 'invalid_argument') ? '目前帳號沒有寫入權限，資料未送出。' : (err && err.message) || '送出失敗，資料未儲存，請稍後再試。';
      }
    });
  }
  window.renderWiz = renderWiz;

  /* ---------- 社區都更意願登記 ---------- */
  R['community-renewal'] = () => { W.started = Date.now(); setTimeout(() => track('view_interest_page', { landing: 'community-renewal' }), 0); return PHEAD('社區都更意願登記', '整棟或整個社區想研究重建可能？由屋主自願登記，不清楚的欄位都可以留白。', '意願登記') + `
  <section class="sec tight"><div class="wrap layout"><div>${DISCLAIM}<div class="alert bad">線上意願登記<strong>不具備</strong>法定都市更新同意書效力，也不代表社區已啟動都更。</div>${storeNote()}${testNote()}
  <div class="panel" id="cwiz"><form id="cf" novalidate>
    <input class="hp" id="cr_hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="g2"><label class="f"><span>社區名稱（無名社區可留白）</span><input id="cr_name" type="text"></label>
    <label class="f"><span>縣市 *</span><select id="cr_county"><option value="">請選擇</option>${opt(countyNames, '')}</select></label>
    <label class="f"><span>地址或路段 *</span><input id="cr_addr" type="text" placeholder="例：東大路二段 XX 巷"></label>
    <label class="f"><span>屋齡</span><select id="cr_age"><option value="">不清楚</option>${opt(['20–29 年', '30–39 年', '40–49 年', '50 年以上'], '')}</select></label>
    <label class="f"><span>樓層數</span><input id="cr_floors" type="number" min="1" max="30"></label>
    <label class="f"><span>戶數</span><input id="cr_units" type="number" min="1"></label>
    <label class="f"><span>基地面積（坪，選填）</span><input id="cr_area" type="number" min="1"></label>
    <label class="f"><span>是否有管委會</span><select id="cr_mc"><option value="">不清楚</option>${opt(['有', '無'], '')}</select></label>
    <label class="f"><span>是否曾討論都更</span><select id="cr_disc"><option value="">不清楚</option>${opt(['曾討論', '未曾'], '')}</select></label>
    <label class="f"><span>是否有建商接觸</span><select id="cr_dev"><option value="">不清楚</option>${opt(['有', '無'], '')}</select></label></div>
    <h3 style="margin-top:10px">聯絡資訊</h3>
    <div class="g2"><label class="f"><span>姓名 *</span><input id="cr_cname" type="text" autocomplete="name"></label>
    <label class="f"><span>手機</span><input id="cr_phone" type="tel" inputmode="tel"></label>
    <label class="f"><span>Email</span><input id="cr_email" type="email"></label></div>
    <p class="note">手機與 Email 至少填一項。公開網站不會顯示任何屋主資料。</p>
    <label class="consent"><input type="checkbox" id="cr_cs"><span><strong>必要：</strong>我同意 Simon HC 為社區重建研究與服務聯繫之目的，蒐集、處理及利用上述資料，並已閱讀<a href="#privacy">個資保護聲明</a>。</span></label>
    <label class="consent"><input type="checkbox" id="cr_cm"><span><strong>選擇性：</strong>我願意收到都更與老屋再生相關資訊。</span></label>
    <div id="crerr" class="err" role="alert"></div><button class="btn" type="submit" id="crbtn">送出社區登記</button>
  </form></div></div>
  <aside class="aside"><div class="panel"><h3>潛力基地雷達條件</h3><ul class="small"><li>基地 300 坪以上</li><li>屋齡 30 年以上</li><li>五樓以下無電梯公寓</li><li>不限制戶數</li><li>具名與無名社區皆納入</li></ul><p class="note">同一社區多位住戶登記時，後台會合併為同一研究案件。</p></div></aside></div></section>`; };

  /* ---------- 事件綁定（由 app.js 在每次渲染後呼叫） ---------- */
  window.bindForms = function (route) {
    if ($('wiz')) { if ($('wiz').dataset.landing) initW('interest'); renderWiz(); }
    if ($('cf')) $('cf').addEventListener('submit', async ev => {
      ev.preventDefault(); const v = id => $(id).value.trim(); const e = [];
      if (!v('cr_county')) e.push('請選擇縣市'); if (!v('cr_addr')) e.push('請填寫地址或路段'); if (!v('cr_cname')) e.push('請填寫姓名');
      if (!v('cr_phone') && !v('cr_email')) e.push('手機與 Email 請至少填寫一項');
      if (v('cr_phone') && !phoneOk(v('cr_phone'))) e.push('手機格式應為 09 開頭共 10 碼'); if (v('cr_email') && !emailOk(v('cr_email'))) e.push('Email 格式不正確');
      if (!$('cr_cs').checked) e.push('請勾選必要的個資利用同意');
      if (e.length) { $('crerr').innerHTML = e.map(esc).join('<br>'); return; }
      const now = new Date().toISOString(), mk = $('cr_cm').checked;
      const key = (v('cr_county') + '|' + (v('cr_name') || v('cr_addr'))).replace(/\s|台|臺/g, '').toLowerCase();
      const lead = { id: newId('SC'), type: 'community', landing: 'community-renewal', county: v('cr_county'), town: '', needs: ['都市更新'], categories: ['都更危老'],
        community: { name: v('cr_name'), address: v('cr_addr'), age: v('cr_age'), floors: v('cr_floors'), units: v('cr_units'), area_ping: v('cr_area'), committee: v('cr_mc'), discussed: v('cr_disc'), developer: v('cr_dev'), dedupe_key: key },
        contact: { name: v('cr_cname'), phone: v('cr_phone').replace(/[\s-]/g, ''), email: v('cr_email') },
        consents: { service: { agreed: true, at: now, version: CONSENT_VER }, marketing: { agreed: mk, at: mk ? now : null, version: CONSENT_VER } } };
      $('crbtn').disabled = true;
      try { await submitLead(lead, { hp: $('cr_hp').value, started: W.started }); $('cwiz').innerHTML = success(lead, '我們會將您的登記納入社區重建研究，並在有初步資訊時聯繫您。'); $('okbox').focus(); }
      catch (err) { $('crbtn').disabled = false; $('crerr').textContent = err.message || '送出失敗，資料未儲存。'; }
    });
    if ($('subF')) { const st = Date.now(); $('subF').addEventListener('submit', async ev => {
      ev.preventDefault(); const em = $('sub_email').value.trim();
      if (!emailOk(em)) { $('subErr').textContent = 'Email 格式不正確'; return; }
      if (!$('sub_ok').checked) { $('subErr').textContent = '請勾選訂閱同意'; return; }
      const now = new Date().toISOString();
      const lead = { id: newId('SN'), type: 'subscription', landing: 'subscribe', county: $('sub_county').value, needs: [], categories: [], contact: { email: em }, consents: { service: { agreed: false, at: null, version: CONSENT_VER }, marketing: { agreed: true, at: now, version: CONSENT_VER } } };
      try { await submitLead(lead, { hp: $('sub_hp').value, started: st }); track('subscribe_policy_updates', { via: 'subscribe_page' }); $('subF').remove(); $('subOut').innerHTML = `<h2>訂閱完成</h2><p>編號 <strong>${esc(lead.id)}</strong>。如需取消訂閱，請提供此編號，或點選未來每封電子報底部的取消連結。</p><p class="note">${Store.mode === 'api' && lead.server && lead.server.marketing === 'confirm_sent' ? '確認信已寄出，請到信箱點連結完成訂閱。' : Store.mode === 'api' && lead.server && lead.server.marketing === 'already_active' ? '這個 Email 已經在訂閱名單中。' : '自動寄信服務尚未啟用，未寄出確認信。'}</p>`; }
      catch (err) { $('subErr').textContent = err.message; }
    }); }
    if ($('chk')) $('chk').addEventListener('submit', ev => {
      ev.preventDefault(); const g = id => $(id).value; const t = g('c_type'), a = g('c_age'), l = g('c_legal'), u = g('c_use'), r = g('c_ur');
      if (!t || !a || !l || !u || !r) { $('chkOut').innerHTML = '<p class="err">請回答所有問題。</p>'; return; }
      const no = [], maybe = [];
      if (t === 'tall' || t === 'low') no.push('建物型態不在計畫範圍（限 4–6 層公寓、6 層以下透天）');
      if (a === 'u') no.push('屋齡未滿 30 年'); if (a === '?') maybe.push('請以使用執照日期確認屋齡');
      if (l === 'n') no.push('非合法建物'); if (l === '?') maybe.push('請確認是否有使用執照或合法房屋證明');
      if (u === 'less') no.push(t === 'house' ? '透天須全棟住宅使用' : '公寓住宅使用須達半數以上');
      if (u === 'half' && t === 'house') no.push('透天須全棟住宅使用');
      if (r === 'y') no.push('已進入都更危老程序或須拆除者不得申請');
      const verdict = no.length ? ['目前看起來不符合', 'bad'] : maybe.length ? ['可能符合，需確認', ''] : ['初步符合條件', ''];
      $('chkOut').innerHTML = `<div class="notice ${verdict[1]}"><h3 style="margin:0 0 6px">${verdict[0]}</h3>${no.length ? '<ul>' + no.map(x => `<li>${x}</li>`).join('') + '</ul>' : ''}${maybe.length ? '<ul>' + maybe.map(x => `<li>${x}</li>`).join('') + '</ul>' : ''}${!no.length ? '<p>下一步：公寓需取得住戶共識並確認至少 1 戶有 65 歲以上長者或弱勢身分；洽地方服務團免費諮詢，第 2 梯次公告後送件。</p>' : '<p>可以看看<a href="#module-renovation">老屋翻新</a>或<a href="#seo-repair-subsidy">耐震補強補助</a>。</p>'}</div>
        <p>想在第 2 梯次公告時收到通知？<a class="btn sm gold" href="#old-house-renewal">登記需求</a> <a class="btn sm ghost" href="#subscribe">只訂閱政策更新</a></p>`;
      track('complete_assessment', { result: no.length ? 'no' : maybe.length ? 'maybe' : 'yes' });
    });
    if ($('calcF')) { const run = () => {
      const n = id => Math.max(0, parseFloat($(id).value) || 0);
      const cost = n('k_ping') * n('k_unit') * 10000 - n('k_sub') * 10000, vac = Math.min(12, n('k_vac'));
      const now = n('k_now') * (12 - vac), aft = n('k_after') * (12 - vac), gain = aft - now;
      const yrs = gain > 0 ? cost / gain : null; const f = x => Math.round(x).toLocaleString();
      $('calcOut').innerHTML = `<div><span class="small">翻新淨支出</span><b>${f(Math.max(0, cost))} 元</b></div><div><span class="small">現況年租金</span><b>${f(now)} 元</b></div><div><span class="small">翻新後年租金</span><b>${f(aft)} 元</b></div><div><span class="small">回收年限</span><b>${yrs == null ? '無法回收' : yrs.toFixed(1) + ' 年'}</b></div>`;
    }; $('calcF').addEventListener('input', run); run(); track('start_assessment', { tool: 'calc' }); }
  };
})();
