/* CRM 管理後台：名單、狀態、優先順序、備註、通知紀錄、社區整合、營運儀表板
   權限：資料庫規則限定 service_leads / notify_log / events / crm_settings 只有擁有者與編輯者（admin）可讀。
   非管理員開啟本頁只會看到空資料。名單永不輸出到公開頁面或分析工具。 */
(function () {
  const D = window.SITE, R = window.ROUTES, $ = id => document.getElementById(id);
  const A = { leads: [], notify: [], events: [], spend: {}, tab: 'dash', incTest: false, q: '', fs: '', fc: '', fco: '', fch: '', sort: 'created', open: null, loaded: false, err: '' };

  R.admin = () => PHEAD('管理後台', '名單管理、案件狀態與營運數據。僅擁有者與編輯者可讀取資料。', '後台') + `<section class="sec tight"><div class="wrap" id="adm"><p>讀取資料中…</p></div></section>`;

  async function load() {
    A.err = '';
    try {
      [A.leads, A.notify, A.events] = await Promise.all([Store.list('service_leads'), Store.list('notify_log'), Store.list('events')]);
      A.sites = await Store.sites(true).catch(() => []);
      const st = await Store.list('crm_settings'); A.spend = (st.find(x => x.id === 'spend') || {}).values || {};
    } catch (e) { if (e.status === 401) { Store.setToken(''); A.need = true; A.err = '密碼錯誤或已登出，請重新登入。'; } else A.err = '讀取失敗：' + (e.code || e.message); }
    A.loaded = true;
  }
  const base = () => A.leads.filter(l => A.incTest || !l.is_test);
  const fmt = iso => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const localDay = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const contacted = ['已聯絡', '評估', '報價', '合作', '結案'];

  function bars(map, total) {
    const rows = Object.entries(map).sort((a, b) => b[1] - a[1]);
    if (!rows.length) return '<p class="muted small">尚無資料</p>';
    return `<div class="bars">${rows.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><div class="tr"><div class="fl" style="width:${total ? v / total * 100 : 0}%"></div></div><b>${v}</b></div>`).join('')}</div>`;
  }
  function dash() {
    const L = base(), now = new Date(), today = localDay(now), ym = `${now.getFullYear()}-${now.getMonth()}`;
    const c = (f) => L.filter(f).length;
    const todayN = c(l => localDay(new Date(l.created)) === today), monthN = c(l => { const d = new Date(l.created); return `${d.getFullYear()}-${d.getMonth()}` === ym; });
    const pending = c(l => ['新需求', '待聯絡'].includes(l.status)), sched = c(l => l.status === '評估'), quoted = c(l => l.status === '報價'), won = c(l => l.status === '合作');
    const svc = L.filter(l => l.type !== 'subscription'), validN = svc.filter(l => contacted.includes(l.status)).length;
    const pct = (a, b) => b ? (a / b * 100).toFixed(1) + '%' : '—';
    const byCounty = {}, byCat = {}, byCh = {}, catTotal = { n: 0 };
    L.forEach(l => { if (l.county) byCounty[l.county] = (byCounty[l.county] || 0) + 1; (l.categories || []).forEach(k => { byCat[k] = (byCat[k] || 0) + 1; catTotal.n++; }); const ch = D.channels[l.source?.channel] || '其他'; byCh[ch] = (byCh[ch] || 0) + 1; });
    // 每日新增（近 14 天）
    const days = [...Array(14)].map((_, i) => { const d = new Date(now); d.setDate(d.getDate() - 13 + i); return d; });
    const daily = days.map(d => [`${d.getMonth() + 1}/${d.getDate()}`, L.filter(l => localDay(new Date(l.created)) === localDay(d)).length]);
    const maxD = Math.max(1, ...daily.map(x => x[1]));
    const cpl = Object.entries(D.channels).map(([k, lab]) => { const n = L.filter(l => (l.source?.channel || 'direct') === k).length, sp = +A.spend[k] || 0; return `<tr><td>${lab}</td><td>${n}</td><td><input type="number" min="0" data-spend="${k}" value="${sp || ''}" placeholder="0" aria-label="${lab} 廣告費用" style="min-height:40px;max-width:9em"></td><td>${sp && n ? Math.round(sp / n).toLocaleString() + ' 元' : '—'}</td></tr>`; }).join('');
    const evC = {};
    if (A.events[0] && A.events[0].agg) A.events[0].agg.forEach(r => evC[r.event] = (evC[r.event] || 0) + r.n);
    else A.events.filter(s => A.incTest || !s.is_test).flatMap(s => s.events || []).forEach(e => evC[e.event] = (evC[e.event] || 0) + 1);
    return `<div class="kpis">
      <div><span class="small">今日新增</span><b>${todayN}</b></div><div><span class="small">本月新增</span><b>${monthN}</b></div>
      <div><span class="small">待處理</span><b>${pending}</b></div><div><span class="small">評估中</span><b>${sched}</b></div>
      <div><span class="small">已報價</span><b>${quoted}</b></div><div><span class="small">合作</span><b>${won}</b></div>
      <div><span class="small">有效聯絡率</span><b>${pct(validN, svc.length)}</b></div><div><span class="small">名單轉換率</span><b>${pct(won, svc.length)}</b></div>
      <div><span class="small">名單總數</span><b>${L.length}</b></div></div>
      ${L.length ? '' : '<div class="alert">尚無正式名單資料。所有指標顯示為 0，不顯示任何假數據。</div>'}
      <div class="grid2" style="gap:28px">
        <div><h3>每日新增（近 14 天）</h3><div style="display:flex;align-items:flex-end;gap:4px;height:120px;border-bottom:1px solid var(--line)">${daily.map(([d, v]) => `<div title="${d}：${v}" style="flex:1;background:var(--navy);height:${v / maxD * 100}%;min-height:${v ? 4 : 0}px"></div>`).join('')}</div><div style="display:flex;justify-content:space-between" class="note"><span>${daily[0][0]}</span><span>${daily[13][0]}</span></div></div>
        <div><h3>各縣市名單分布</h3>${bars(byCounty, L.length)}</div>
        <div><h3>服務需求占比</h3>${bars(byCat, catTotal.n)}</div>
        <div><h3>客戶取得來源</h3>${bars(byCh, L.length)}</div>
      </div>
      <h3 style="margin-top:28px">各渠道獲客成本</h3><p class="note">填入各渠道本月廣告費用即可計算單一名單成本；未填寫顯示「—」。</p>
      <div class="scroll"><table class="stack"><thead><tr><th>渠道</th><th>名單數</th><th>本月費用（元）</th><th>每名單成本</th></tr></thead><tbody>${cpl}</tbody></table></div>
      <button class="btn sm" id="saveSpend" style="margin-top:10px">儲存費用</button>
      <h3 style="margin-top:28px">轉換事件</h3>${bars(evC, Math.max(1, ...Object.values(evC)))}<p class="note">事件只含頁面、事件名稱與來源，不含個資。</p>`;
  }
  function filtered() {
    let L = base();
    const q = A.q.toLowerCase();
    if (q) L = L.filter(l => [l.id, l.contact?.name, l.contact?.phone, l.contact?.email, l.county, l.town, l.message, l.community?.name, l.community?.address].join(' ').toLowerCase().includes(q));
    if (A.fs) L = L.filter(l => l.status === A.fs); if (A.fc) L = L.filter(l => (l.categories || []).includes(A.fc));
    if (A.fco) L = L.filter(l => l.county === A.fco); if (A.fch) L = L.filter(l => (l.source?.channel || 'direct') === A.fch);
    return L.sort((a, b) => A.sort === 'priority' ? (b.priority - a.priority) || b.created.localeCompare(a.created) : A.sort === 'oldest' ? a.created.localeCompare(b.created) : b.created.localeCompare(a.created));
  }
  const sel = (id, lab, arr, v) => `<label><span class="sr">${lab}</span><select id="${id}"><option value="">${lab}：全部</option>${arr.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select></label>`;
  function list() {
    const L = filtered();
    return `<div class="filters"><label><span class="sr">搜尋</span><input type="search" id="fq" placeholder="搜尋編號、姓名、電話、社區" value="${esc(A.q)}"></label>
      ${sel('fs', '狀態', D.statuses, A.fs)}${sel('fc', '需求', D.cats, A.fc)}${sel('fco', '縣市', D.counties.map(c => c.name), A.fco)}${sel('fch', '來源', Object.entries(D.channels), A.fch)}
      <label><span class="sr">排序</span><select id="fsort"><option value="created"${A.sort === 'created' ? ' selected' : ''}>最新優先</option><option value="oldest"${A.sort === 'oldest' ? ' selected' : ''}>最舊優先</option><option value="priority"${A.sort === 'priority' ? ' selected' : ''}>服務優先順序</option></select></label></div>
      <p class="note">${L.length} 筆</p>
      <div class="scroll"><table class="stack"><thead><tr><th>編號</th><th>建立</th><th>類型</th><th>縣市</th><th>需求</th><th>聯絡人</th><th>狀態</th><th>優先</th></tr></thead><tbody>
      ${L.map(l => `<tr class="leadrow" tabindex="0" data-id="${esc(l.id)}"><td>${esc(l.id)}${l.is_test ? ' <span class="tag none">測試</span>' : ''}</td><td>${fmt(l.created)}</td><td>${esc({ interior: '室內設計', service: '服務', community: '社區', partner: '合作', subscription: '訂閱' }[l.type] || l.type)}</td><td>${esc(l.county || '')}${l.town ? ' ' + esc(l.town) : ''}</td><td class="small">${esc((l.categories || []).join('、'))}</td><td>${esc(l.contact?.name || '')}</td><td>${esc(l.status)}</td><td class="pri">${l.priority ? '★'.repeat(l.priority) : ''}</td></tr>${A.open === l.id ? `<tr><td colspan="8">${drawer(l)}</td></tr>` : ''}`).join('') || '<tr><td colspan="8" class="muted">尚無資料</td></tr>'}
      </tbody></table></div>`;
  }
  function drawer(l) {
    const kv = (k, v) => v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : '';
    const h = l.house || {}, c = l.contact || {}, cm = l.community || {}, p = l.partner || {};
    return `<div class="drawer" id="drawer"><div class="grid2" style="gap:24px"><div>
      <h3>${esc(l.id)}</h3><dl class="panel" style="padding:0;border:0;display:grid;grid-template-columns:7em minmax(0,1fr);gap:6px 10px">
      ${kv('來源', (D.channels[l.source?.channel] || '') + (l.source?.utm_campaign ? '／' + l.source.utm_campaign : ''))}${kv('入口', l.landing)}
      ${kv('房屋', [h.type, h.age, h.floor, h.elevator && '電梯：' + h.elevator, h.use].filter(Boolean).join('・'))}${kv('地址', h.address || cm.address)}
      ${kv('社區', [cm.name, cm.floors && cm.floors + ' 樓', cm.units && cm.units + ' 戶', cm.area_ping && cm.area_ping + ' 坪', cm.committee && '管委會' + cm.committee, cm.developer && '建商接觸：' + cm.developer].filter(Boolean).join('・'))}
      ${kv('合作', [p.company, p.role].filter(Boolean).join('・'))}${kv('需求', (l.needs || []).join('、'))}${kv('時間／預算', [l.timing, l.budget].filter(Boolean).join('／'))}${kv('社區討論', l.discussed)}${kv('說明', l.message)}
      ${kv('姓名', c.name)}${kv('手機', c.phone)}${kv('Email', c.email)}${kv('LINE', c.line)}${kv('偏好', [c.pref, c.time].filter(Boolean).join('・'))}
      ${kv('服務同意', l.consents?.service?.agreed ? '已同意 ' + fmt(l.consents.service.at) + '（' + l.consents.service.version + '）' : '未同意')}
      ${kv('行銷同意', l.consents?.marketing?.agreed ? '已同意 ' + fmt(l.consents.marketing.at) : '未同意')}</dl></div>
      <div><label class="f"><span>案件狀態</span><select id="d_status">${D.statuses.map(s => `<option${s === l.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
      <label class="f"><span>服務負責人</span><input id="d_owner" type="text" value="${esc(l.owner || '')}"></label>
      <label class="f"><span>服務優先順序（0–3，人工調整）</span><select id="d_pri">${[0, 1, 2, 3].map(n => `<option value="${n}"${n === l.priority ? ' selected' : ''}>${n ? '★'.repeat(n) : '一般'}</option>`).join('')}</select></label>
      <label class="f"><span>新增處理紀錄</span><textarea id="d_note" style="min-height:80px"></textarea></label>
      <button class="btn" id="d_save">儲存變更</button> <button class="btn sm line" id="d_close">收合</button>
      <h4 style="margin:18px 0 6px">處理紀錄</h4><ul class="small" style="padding-left:1.1em">${[...(l.notes || []).map(n => [n.at, n.by + '：' + n.text]), ...(l.history || []).map(x => [x.at, x.action])].sort((a, b) => b[0].localeCompare(a[0])).map(([t, x]) => `<li>${fmt(t)}　${esc(x)}</li>`).join('')}</ul>
      <details style="margin-top:14px"><summary class="small">當事人請求刪除資料</summary><p class="small">依個資法刪除後無法復原。</p><button class="btn sm" style="background:var(--bad);border-color:var(--bad)" id="d_del">確認刪除此筆名單</button></details></div></div></div>`;
  }
  function notifyTab() {
    const N = A.notify.filter(n => A.incTest || !n.is_test).sort((a, b) => b.at.localeCompare(a.at));
    const pend = N.flatMap(n => n.entries).filter(e => e.status === 'pending_config').length;
    return `<div class="alert">${Store.mode === 'api' ? 'Email 通知經 Resend 實際寄送並記錄成功或失敗；LINE Messaging API 憑證未設定時記為「待設定」。' : 'Email 與 LINE Messaging API 憑證<strong>尚未設定</strong>：所有對外通知記錄為「待設定」，沒有實際寄出。'}目前保留站內通知（本頁的新名單提示）。待設定通知共 ${pend} 則。</div>
      <div class="scroll"><table class="stack"><thead><tr><th>時間</th><th>案件</th><th>對象</th><th>管道</th><th>狀態</th><th>說明</th></tr></thead><tbody>
      ${N.flatMap(n => n.entries.map(e => `<tr><td>${fmt(n.at)}</td><td>${esc(n.lead_id)}</td><td>${e.to === 'admin' ? '管理員' : '客戶'}</td><td>${esc(e.channel)}</td><td><span class="tag ${e.status === 'ok' ? 'opened' : 'closed'}">${e.status === 'ok' ? '成功' : e.status === 'pending_config' ? '待設定' : '失敗'}</span></td><td class="small">${esc(e.detail)}</td></tr>`)).join('') || '<tr><td colspan="6" class="muted">尚無紀錄</td></tr>'}</tbody></table></div>`;
  }
  function commTab() {
    const C = base().filter(l => l.type === 'community'); const g = {};
    C.forEach(l => { const k = l.community?.dedupe_key || l.id; (g[k] = g[k] || []).push(l); });
    const rows = Object.values(g).sort((a, b) => b.length - a.length);
    return `<p class="note">依「縣市＋社區名稱（無名社區以地址）」正規化後合併。合併僅在後台，公開網站不顯示任何屋主資料。</p>
      <div class="scroll"><table class="stack"><thead><tr><th>社區／地址</th><th>縣市</th><th>登記數</th><th>樓層／戶數／坪數</th><th>雷達條件</th><th>案件編號</th></tr></thead><tbody>
      ${rows.map(ls => { const c = ls[0].community || {}; const fit = (+c.area_ping >= 300 ? 1 : 0) + (/30|40|50/.test(c.age) ? 1 : 0) + (c.floors && +c.floors <= 5 ? 1 : 0); return `<tr><td>${esc(c.name || '無名社區')}<br><span class="note">${esc(c.address || '')}</span></td><td>${esc(ls[0].county)}</td><td><b>${ls.length}</b></td><td class="small">${esc([c.floors, c.units, c.area_ping].map(x => x || '—').join('／'))}</td><td>${fit}/3</td><td class="small">${ls.map(l => esc(l.id)).join('<br>')}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">尚無社區登記</td></tr>'}</tbody></table></div>`;
  }
  const guide = () => `<div style="max-width:820px"><h3>CRM 使用說明</h3><ol>
    <li><strong>新名單</strong>：前台三步驟表單、社區登記、合作申請與訂閱送出且資料庫寫入成功後，自動出現在「名單」分頁，狀態為「新名單」。</li>
    <li><strong>處理流程</strong>：新需求 → 待聯絡 → 已聯絡 → 評估 → 報價 → 合作；不適合的設為暫停或結案（V7 舊狀態已自動對應：新名單→新需求、初步評估／安排現場評估→評估、合作成立→合作）。每次儲存都會留下處理紀錄。</li>
    <li><strong>優先順序</strong>：以星號 0–3 人工調整，名單可依「服務優先順序」排序。</li>
    <li><strong>測試資料</strong>：網址加上 <code>?test=1</code> 或在後台開啟測試模式後送出的資料會標記為測試，預設不計入儀表板。</li>
    <li><strong>個資</strong>：當事人請求更正或刪除時，搜尋案件編號後處理；刪除無法復原。行銷同意與服務同意分開記錄。</li>
    <li><strong>通知</strong>：正式版設定 Email（如 Resend）與 LINE Messaging API 憑證後，通知紀錄才會從「待設定」變成「成功／失敗」。</li>
    <li><strong>基地研究</strong>：在「基地研究」分頁更新查證狀態；標為已核實必須附 https 原始來源、查證日與證據，否則系統拒絕。研究樣本不是正式都更案。</li><li><strong>匯出</strong>：只有擁有者可匯出（不含測試資料），每次匯出留操作紀錄；CSV 已防公式注入。</li><li><strong>權限</strong>：資料庫規則限定只有擁有者與編輯者可讀；請勿把本頁分享給非管理人員為編輯者。</li></ol></div>`;

  function login() {
    const box = $('adm');
    box.innerHTML = `<div class="panel" style="max-width:460px"><h2 style="font-size:24px">管理員登入</h2><p class="note">使用 Simon HC 後台密碼（與融資知識研究所後台相同）。密碼只保存在此分頁，關閉即登出。</p>${A.err ? `<div class="err" role="alert">${esc(A.err)}</div>` : ''}
      <form id="lgF"><label class="f"><span>後台密碼</span><input id="lg_pw" type="password" autocomplete="current-password" required></label><button class="btn" type="submit">登入</button></form></div>`;
    $('lgF').onsubmit = async e => { e.preventDefault(); Store.setToken($('lg_pw').value.trim()); A.need = false; A.err = ''; box.innerHTML = '<p>讀取資料中…</p>'; await load(); A.need ? login() : render(); };
  }
  /* 基地研究狀態管理：未附來源、查證日、證據不得標已核實 */
  function sitesTab() {
    const L = A.sites || [], s = A.siteOpen === '__new' ? { elevator: '未知', verification: '待查' } : A.siteOpen ? L.find(x => x.id === A.siteOpen) || null : null, v = (k) => esc(s && s[k] != null ? s[k] : '');
    const sel2 = (id, arr, val) => `<select id="${id}">${arr.map(o => `<option${o === val ? ' selected' : ''}>${o}</option>`).join('')}</select>`;
    return `<p class="note">研究候選非政府認定、非住戶意願。面積請填地籍平方公尺（坪＝㎡÷3.305785）；報載坪數只供排序。</p>
      <div class="scroll"><table class="cards"><thead><tr><th>名稱</th><th>行政區</th><th class="n">面積</th><th>電梯</th><th>查證</th><th>判定</th><th>公開</th></tr></thead><tbody>
      ${L.map(r => `<tr class="leadrow" tabindex="0" data-site="${esc(r.id)}"><td data-l="名稱">${esc(r.name)}</td><td data-l="行政區">${esc(r.district || '待查')}</td><td class="n" data-l="面積">${r.eval.ping != null ? r.eval.ping + ' 坪' : r.reported_area_ping != null ? '報載 ' + r.reported_area_ping : '待查'}</td><td data-l="電梯">${esc(r.elevator)}</td><td data-l="查證">${esc(r.raw_verification || r.verification)}</td><td data-l="判定">${esc(r.eval.result)}</td><td data-l="公開">${r.public === 0 ? '否' : '是'}</td></tr>`).join('')}</tbody></table></div>
      <button class="btn sm line" id="siteNew" style="margin-top:12px">新增候選基地</button>
      ${s ? `<div class="drawer" id="siteForm"><h3>${A.siteOpen !== '__new' ? esc(s.name) : '新增候選基地'}</h3><div class="g3">
        <label class="f"><span>名稱 *</span><input id="s_name" type="text" value="${v('name')}"></label><label class="f"><span>行政區</span>${sel2('s_district', ['', '東區', '北區', '香山區'], s.district || '')}</label><label class="f"><span>地址</span><input id="s_address" type="text" value="${v('address')}"></label>
        <label class="f"><span>地籍基地面積（㎡）</span><input id="s_area_m2" type="number" step="any" value="${v('area_m2')}"></label><label class="f"><span>報載面積（坪，僅排序）</span><input id="s_reported_area_ping" type="number" step="any" value="${v('reported_area_ping')}"></label><label class="f"><span>面積來源</span><input id="s_area_source" type="text" value="${v('area_source')}"></label>
        <label class="f"><span>建造年份（西元）</span><input id="s_built_year" type="number" value="${v('built_year')}"></label><label class="f"><span>地上樓層</span><input id="s_floors_max" type="number" value="${v('floors_max')}"></label><label class="f"><span>戶數</span><input id="s_units" type="number" value="${v('units')}"></label>
        <label class="f"><span>電梯</span>${sel2('s_elevator', ['未知', '無', '有'], s.elevator || '未知')}</label><label class="f"><span>建物型態</span>${sel2('s_building_type', ['', '公寓', '獨立透天', '電梯華廈', '大樓', '已拆除', '混合棟別'], s.building_type || '')}</label><label class="f"><span>都更進度</span><input id="s_ur_status" type="text" value="${v('ur_status')}"></label>
        <label class="f"><span>查證狀態</span>${sel2('s_verification', ['待查', '待核研究樣本', '查核中', '已核實', '排除'], s.raw_verification || s.verification || '待查')}</label><label class="f"><span>原始來源網址（https）</span><input id="s_source_url" type="url" value="${v('source_url')}"></label><label class="f"><span>查證日</span><input id="s_verified_at" type="date" value="${v('verified_at')}"></label></div>
        <label class="f"><span>證據說明（使照字號、地籍謄本、現場查核…）</span><textarea id="s_evidence">${v('evidence')}</textarea></label><label class="f"><span>備註</span><textarea id="s_notes">${v('notes')}</textarea></label>
        <label class="chip"><input type="checkbox" id="s_public"${s.public === 0 ? '' : ' checked'}>公開於研究清冊</label>
        <div id="s_err" class="err" role="alert"></div><div style="display:flex;gap:10px;margin-top:12px"><button class="btn" id="s_save">儲存</button><button class="btn line" id="s_close">取消</button></div></div>` : ''}`;
  }
  function render() {
    const box = $('adm'); if (!box) return;
    const newN = base().filter(l => l.status === '新需求' || l.status === '新名單').length;
    box.innerHTML = `${Store.mode === 'local' ? '<div class="alert bad">本機預覽模式：只顯示這台裝置瀏覽器內的資料。</div>' : ''}${A.err ? `<div class="alert bad">${esc(A.err)}</div>` : ''}
      <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-bottom:12px"><label class="chip"><input type="checkbox" id="incTest"${A.incTest ? ' checked' : ''}>包含測試資料</label><label class="chip"><input type="checkbox" id="testMode"${LS.get('testMode', false) ? ' checked' : ''}>本裝置測試模式（送出的資料標記為測試）</label><button class="btn sm line" id="reload">重新整理</button><button class="btn sm line" id="exportCsv">匯出名單 CSV</button>${Store.mode === 'api' ? '<button class="btn sm line" id="logout">登出</button>' : ''}${newN ? `<span class="tag closed" role="status">站內通知：${newN} 筆新名單待處理</span>` : ''}</div>
      <div class="atabs" role="tablist">${[['dash', '營運儀表板'], ['list', '名單'], ['sites', '基地研究'], ['notify', '通知紀錄'], ['comm', '社區整合'], ['guide', '使用說明']].map(([k, t]) => `<button role="tab" aria-selected="${A.tab === k}" data-tab="${k}">${t}</button>`).join('')}</div>
      <div id="atab">${A.tab === 'dash' ? dash() : A.tab === 'list' ? list() : A.tab === 'sites' ? sitesTab() : A.tab === 'notify' ? notifyTab() : A.tab === 'comm' ? commTab() : guide()}</div>`;
    bind();
  }
  function bind() {
    const box = $('adm');
    box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { A.tab = b.dataset.tab; render(); });
    $('incTest').onchange = e => { A.incTest = e.target.checked; render(); };
    $('testMode').onchange = e => { LS.set('testMode', e.target.checked); UTM.isTest = e.target.checked; toast(e.target.checked ? '已開啟測試模式' : '已關閉測試模式'); };
    $('reload').onclick = async () => { await load(); A.need ? login() : render(); };
    if ($('logout')) $('logout').onclick = () => { Store.setToken(''); A.leads = []; login(); };
    if ($('fq')) { $('fq').oninput = e => { A.q = e.target.value; const pos = e.target.selectionStart; render(); const f = $('fq'); f.focus(); f.setSelectionRange(pos, pos); };
      [['fs', 'fs'], ['fc', 'fc'], ['fco', 'fco'], ['fch', 'fch'], ['fsort', 'sort']].forEach(([id, k]) => $(id).onchange = e => { A[k] = e.target.value; render(); });
      box.querySelectorAll('.leadrow').forEach(r => { const go = () => { A.open = A.open === r.dataset.id ? null : r.dataset.id; render(); $('drawer')?.scrollIntoView({ block: 'nearest' }); }; r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); }; }); }
    if ($('d_save')) {
      const l = A.leads.find(x => x.id === A.open);
      $('d_close').onclick = () => { A.open = null; render(); };
      $('d_save').onclick = async () => {
        const now = new Date().toISOString(), st = $('d_status').value, ow = $('d_owner').value.trim(), pr = +$('d_pri').value, nt = $('d_note').value.trim();
        const hist = (l.history || []).slice(), notes = (l.notes || []).slice();
        if (st !== l.status) hist.push({ at: now, by: 'admin', action: `狀態：${l.status} → ${st}` });
        if (ow !== (l.owner || '')) hist.push({ at: now, by: 'admin', action: `負責人：${ow || '（未指派）'}` });
        if (pr !== l.priority) hist.push({ at: now, by: 'admin', action: `優先順序：${pr}` });
        if (nt) notes.push({ at: now, by: ow || 'admin', text: nt });
        const patch = Store.mode === 'api' ? { status: st, owner: ow, priority: pr, note: nt } : { status: st, owner: ow, priority: pr, history: hist, notes, updated: now };
        try { const item = await Store.patch('service_leads', l.id, patch); Object.assign(l, Store.mode === 'api' && item ? item : patch); toast('已儲存'); render(); } catch (e) { toast('儲存失敗：' + (e.code || e.message)); }
      };
      $('d_del').onclick = async () => { try { await Store.del('service_leads', l.id); await Store.del('notify_log', l.id).catch(() => {}); A.leads = A.leads.filter(x => x.id !== l.id); A.open = null; toast('已刪除'); render(); } catch (e) { toast('刪除失敗：' + (e.code || e.message)); } };
    }
    box.querySelectorAll('[data-site]').forEach(r => { const go = () => { A.siteOpen = r.dataset.site; render(); $('siteForm')?.scrollIntoView({ block: 'nearest' }); }; r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); }; });
    if ($('siteNew')) $('siteNew').onclick = () => { A.siteOpen = '__new'; render(); $('siteForm')?.scrollIntoView({ block: 'nearest' }); };
    if ($('s_save')) { $('s_close').onclick = () => { A.siteOpen = null; render(); };
      $('s_save').onclick = async () => { const g = id => $(id).value.trim(); const n = id => g(id) === '' ? null : Number(g(id));
        const row = { name: g('s_name'), district: g('s_district') || null, address: g('s_address') || null, area_m2: n('s_area_m2'), reported_area_ping: n('s_reported_area_ping'), area_source: g('s_area_source') || null, built_year: n('s_built_year'), floors_max: n('s_floors_max'), units: n('s_units'),
          elevator: g('s_elevator'), building_type: g('s_building_type') || null, ur_status: g('s_ur_status') || null, verification: g('s_verification'), source_url: g('s_source_url') || null, verified_at: g('s_verified_at') || null, evidence: g('s_evidence') || null, notes: g('s_notes') || null, public: $('s_public').checked };
        const id = A.siteOpen !== '__new' ? A.siteOpen : (Store.mode === 'api' ? '' : 'hc-' + Math.random().toString(36).slice(2, 8));
        try { await Store.saveSite(id, row); A.sites = await Store.sites(true); A.siteOpen = null; toast('已儲存'); render(); } catch (e) { $('s_err').textContent = e.message || '儲存失敗'; } }; }
    if ($('exportCsv')) $('exportCsv').onclick = async () => {
      try {
        if (Store.mode === 'api') { const r = await fetch(Store.apiBase + '/api/admin/renewal/export.csv', { headers: { authorization: 'Bearer ' + Store.token() } }); if (r.status === 403) { toast('只有擁有者可以匯出名單'); return; } if (!r.ok) throw new Error(r.status); const url = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = url; a.download = 'old-house-leads.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); return; }
        const rows = A.leads.filter(l => !l.is_test).map(l => [l.id, l.created, l.type, l.county, (l.needs || []).join('、'), l.contact?.name, l.contact?.phone, l.contact?.email, l.status].map(x => '"' + String(x ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"').join(','));
        const csv = ['案件編號,建立時間,類型,縣市,需求,稱呼,手機,Email,狀態', ...rows].join('\n');
        await navigator.clipboard.writeText(csv); toast('預覽環境無法下載檔案，已複製 CSV 到剪貼簿（' + rows.length + ' 筆）');
      } catch (e) { toast('匯出失敗：' + e.message); } };
    if ($('saveSpend')) $('saveSpend').onclick = async () => { const v = {}; box.querySelectorAll('[data-spend]').forEach(i => { if (+i.value > 0) v[i.dataset.spend] = +i.value; }); try { await Store.put('crm_settings', { id: 'spend', values: v, updated: new Date().toISOString() }); A.spend = v; toast('已儲存費用'); render(); } catch (e) { toast('儲存失敗'); } };
  }
  window.bindAdmin = async () => {
    if (!$('adm')) return;
    await Store.whenReady();
    if (Store.mode === 'api' && !Store.token()) { A.err = ''; return login(); }
    await load(); A.need ? login() : render();
  };
})();
