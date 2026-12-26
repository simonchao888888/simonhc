/* 資料層：優先使用 Artifact db（雲端、具存取規則）；無法使用時退回本機預覽（localStorage，明確標示）。
   集合：service_leads（名單，含同意紀錄）、notify_log（通知紀錄）、events（轉換事件，不含個資）。
   存取規則（發布時宣告）：三個集合 read=admin（僅擁有者/編輯者可讀），write=interact。 */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.esc = esc;
  const LS = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  window.LS = LS;

  /* ---------- UTM / 來源分類 ---------- */
  function readParams() {
    const p = new URLSearchParams(location.search);
    const h = location.hash.split('?')[1]; if (h) new URLSearchParams(h).forEach((v, k) => p.set(k, v));
    return p;
  }
  function classify(src, med, ref) {
    src = (src || '').toLowerCase(); med = (med || '').toLowerCase();
    if (/facebook|fb/.test(src)) return 'facebook';
    if (/instagram|ig/.test(src)) return 'instagram';
    if (/line/.test(src)) return 'line';
    if (/google/.test(src) && /cpc|ads|paid/.test(med)) return 'google_ads';
    if (/google/.test(src)) return 'google_organic';
    if (/tiktok|reels|shorts|youtube|short/.test(src) || /short_video/.test(med)) return 'short_video';
    if (/simonhc/.test(src)) return 'simonhc';
    if (src) return 'other';
    if (ref && /google\./.test(ref)) return 'google_organic';
    if (ref && /simonhc\.com/.test(ref)) return 'simonhc';
    if (ref && /facebook|instagram|line\.me/.test(ref)) return /instagram/.test(ref) ? 'instagram' : /line/.test(ref) ? 'line' : 'facebook';
    return 'direct';
  }
  const UTM = (() => {
    let saved = null; try { saved = JSON.parse(sessionStorage.getItem('utm')); } catch (e) {}
    const p = readParams();
    if (p.get('utm_source') || !saved) {
      saved = { source: p.get('utm_source') || '', medium: p.get('utm_medium') || '', campaign: p.get('utm_campaign') || '', content: p.get('utm_content') || '', referrer: document.referrer ? new URL(document.referrer).hostname : '' };
      saved.channel = classify(saved.source, saved.medium, saved.referrer);
      try { sessionStorage.setItem('utm', JSON.stringify(saved)); } catch (e) {}
    }
    let st = false; try { if (p.get('test') === '1') sessionStorage.setItem('testSess', '1'); st = sessionStorage.getItem('testSess') === '1'; } catch (e) {}
    saved.isTest = st || p.get('test') === '1' || LS.get('testMode', false);
    return saved;
  })();
  window.UTM = UTM; window.classifyChannel = classify;

  /* ---------- Store ---------- */
  const S = { mode: 'pending', db: null, writable: true, listeners: [] };
  S.onReady = fn => S.mode === 'pending' ? S.listeners.push(fn) : fn(S);
  const ready = m => { S.mode = m; S.listeners.splice(0).forEach(f => f(S)); window.dispatchEvent(new Event('store-ready')); };
  /* 正式站（simonhc.com/old-house/）：寫入 Simon HC 中央名單服務（finance.simonhc.com，D1 加密保存） */
  const API_HOSTS = /(^|\.)simonhc\.com$|^localhost$|^127\.0\.0\.1$/;
  S.apiBase = /^(localhost|127\.)/.test(location.hostname) ? (window.OH_API || 'http://localhost:8787') : 'https://finance.simonhc.com';
  const API_MODE = API_HOSTS.test(location.hostname) && location.port !== '8765';
  if (API_MODE) { S.mode = 'api'; setTimeout(() => ready('api'), 0); }
  if (!API_MODE) (async () => {
    const t = setTimeout(() => S.mode === 'pending' && ready('local'), 8000);
    try {
      const db = window.claude && window.claude.use ? await window.claude.use('db') : null;
      let uid = null;
      if (db) { try { const u = await window.claude.use('user'); uid = u ? await u.id() : null; } catch (e) {} }
      clearTimeout(t);
      if (db && uid) { S.db = db; S.uid = uid; ready('db'); } else ready('local');
    } catch (e) { clearTimeout(t); ready('local'); }
  })();

  const local = (k) => ({ all: () => LS.get('v7_' + k, []), put(doc) { const a = LS.get('v7_' + k, []); const i = a.findIndex(x => x.id === doc.id); i >= 0 ? a[i] = doc : a.push(doc); LS.set('v7_' + k, a); } });
  S.whenReady = () => new Promise(r => S.onReady(r));
  /* 雲端結構：<集合>/<帳號 id> = { items: [...] }。規則：本人可寫自己的文件；擁有者／編輯者可讀寫全部。
     crm_settings/<id> 為一般文件（僅擁有者／編輯者）。 */
  const PER = c => c !== 'crm_settings' && c !== 'renewal_sites';
  const ownDoc = async (col, owner) => { const ref = S.db.collection(col).doc(owner || S.uid); const snap = await ref.get(); return [ref, snap.exists ? (snap.data().items || []).map(x => Object.assign({}, x)) : []]; };
  const findOwner = async (col, id) => { const snap = await S.db.collection(col).get(); for (const d of snap.docs) if ((d.data().items || []).some(x => x.id === id)) return d.id; return null; };
  const plain = o => JSON.parse(JSON.stringify(o));

  S.token = () => { try { return sessionStorage.getItem('oh_admin') || ''; } catch (e) { return ''; } };
  S.setToken = v => { try { v ? sessionStorage.setItem('oh_admin', v) : sessionStorage.removeItem('oh_admin'); } catch (e) {} };
  S.api = async (path, body, admin) => {
    const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), 15000);
    const h = { 'content-type': 'application/json' }; if (admin) h.authorization = 'Bearer ' + S.token();
    try {
      const r = await fetch(S.apiBase + path, { method: body === undefined ? 'GET' : 'POST', mode: 'cors', headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ac.signal });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error(j.error || (r.status === 401 ? '密碼錯誤或已登出' : '服務暫時無法使用（' + r.status + '）')); e.status = r.status; throw e; }
      return j;
    } catch (e) { if (e.name === 'AbortError') throw new Error('連線逾時，資料未送出，請稍後再按一次送出。'); if (e.status) throw e; throw new Error('無法連線名單服務，資料未送出。請檢查網路後再按一次送出。'); }
    finally { clearTimeout(timer); }
  };
  const ADM = '/api/admin/renewal/';
  S.put = async (col, doc) => {
    if (S.mode === 'api') {
      if (col === 'crm_settings') return S.api(ADM + 'spend', { values: doc.values }, true);
      return; // 名單由 submitLead 走 /api/renewal/lead；通知與事件由伺服器端記錄
    }
    await S.whenReady();
    if (S.mode !== 'db') return local(col).put(doc);
    if (!PER(col)) return S.db.collection(col).doc(doc.id).set(plain(doc));
    const [ref, items] = await ownDoc(col); const i = items.findIndex(x => x.id === doc.id); i >= 0 ? items[i] = doc : items.push(doc);
    await ref.set(plain({ items: items.slice(-300), updated: new Date().toISOString() }));
  };
  S.patch = async (col, id, patch) => {
    await S.whenReady();
    if (S.mode === 'api') return (await S.api(ADM + 'leads/' + id, patch, true)).item;
    if (S.mode !== 'db') { const a = local(col).all(); const d = a.find(x => x.id === id); if (d) { Object.assign(d, patch); local(col).put(d); } return; }
    const owner = await findOwner(col, id); if (!owner) throw new Error('找不到資料');
    const [ref, items] = await ownDoc(col, owner); const d = items.find(x => x.id === id); Object.assign(d, patch);
    await ref.set(plain({ items, updated: new Date().toISOString() }));
  };
  S.del = async (col, id) => {
    await S.whenReady();
    if (S.mode === 'api') { if (col === 'service_leads') await S.api(ADM + 'leads/' + id, { delete: true }, true); return; }
    if (S.mode !== 'db') return LS.set('v7_' + col, local(col).all().filter(x => x.id !== id));
    const owner = await findOwner(col, id); if (!owner) return;
    const [ref, items] = await ownDoc(col, owner); await ref.set(plain({ items: items.filter(x => x.id !== id), updated: new Date().toISOString() }));
  };
  S.list = async (col) => {
    await S.whenReady();
    if (S.mode === 'api') {
      if (col === 'service_leads') return (await S.api(ADM + 'leads', undefined, true)).items;
      if (col === 'notify_log') { const g = {}; (await S.api(ADM + 'notify', undefined, true)).items.forEach(r => { (g[r.lead_id] = g[r.lead_id] || { id: r.lead_id, lead_id: r.lead_id, at: r.at, is_test: !!r.is_test, entries: [] }).entries.push({ to: r.target, channel: r.channel, status: r.status, detail: r.detail }); }); return Object.values(g); }
      if (col === 'events') return [{ id: 'agg', agg: (await S.api(ADM + 'events', undefined, true)).items }];
      if (col === 'crm_settings') return [{ id: 'spend', values: (await S.api(ADM + 'spend', undefined, true)).values }];
      return [];
    }
    if (S.mode !== 'db') return local(col).all();
    const snap = await S.db.collection(col).limit(1000).get();
    return PER(col) ? snap.docs.flatMap(d => (d.data().items || []).map(x => Object.assign({}, x))) : snap.docs.map(d => Object.assign({}, d.data(), { id: d.id }));
  };
  /* 潛力基地研究清冊：正式站讀中央服務；預覽讀 Artifact db（僅管理者可寫）；都失敗時用內建研究樣本 */
  const withEval = r => Object.assign({}, r, { eval: window.SITE.evaluate(r) });
  const mergeSeed = over => { const m = new Map(window.SITE.sitesSeed.map(x => [x.id, x])); over.forEach(o => m.set(o.id, Object.assign({}, m.get(o.id) || {}, o))); return [...m.values()].map(withEval); };
  S.sites = async (admin) => {
    await S.whenReady();
    if (S.mode === 'api') { try { const j = await S.api(admin ? ADM + 'sites' : '/api/renewal/sites', undefined, admin); if (!Array.isArray(j.items)) throw new Error('bad'); return j.items; } catch (e) { if (admin) throw e; return window.SITE.sitesSeed.map(withEval); } }
    if (S.mode === 'db') { try { const snap = await S.db.collection('renewal_sites').limit(1000).get(); return mergeSeed(snap.docs.map(d => Object.assign({}, d.data(), { id: d.id }))); } catch (e) { return window.SITE.sitesSeed.map(withEval); } }
    return mergeSeed(LS.get('v7_renewal_sites', []));
  };
  S.saveSite = async (id, row) => {
    await S.whenReady();
    if (S.mode === 'api') return (await S.api(ADM + 'sites' + (id ? '/' + id : ''), row, true)).item;
    const v = window.SITE.validateSite(row); if (v.length) { const e = new Error(v.join('、')); throw e; }
    const clean = JSON.parse(JSON.stringify(Object.assign({}, row, { id, updated_at: new Date().toISOString() }))); delete clean.eval;
    if (S.mode === 'db') { await S.db.collection('renewal_sites').doc(id).set(clean); return withEval(clean); }
    const a = LS.get('v7_renewal_sites', []).filter(x => x.id !== id); a.push(clean); LS.set('v7_renewal_sites', a); return withEval(clean);
  };
  window.Store = S;

  /* ---------- 轉換事件（不含姓名、電話、Email、完整地址） ---------- */
  const PII = /name|phone|mobile|email|line_id|address|contact/i;
  const sess = { list: [], t: 0 };
  window.track = function (event, params = {}) {
    const clean = {}; Object.keys(params).forEach(k => { if (!PII.test(k)) clean[k] = params[k]; });
    const e = { id: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), event, at: new Date().toISOString(), channel: UTM.channel, source: UTM.source, medium: UTM.medium, campaign: UTM.campaign, page: (location.hash || '#home').slice(1).split('?')[0], is_test: UTM.isTest, ...clean };
    (window.dataLayer = window.dataLayer || []).push(Object.assign({ event }, clean)); // 供日後接 GA4/Meta：僅非個資欄位
    if (S.mode === 'api' || API_MODE) {
      const ALLOW = ['page_view', 'view_interest_page', 'start_assessment', 'complete_assessment', 'start_lead_form', 'submit_lead_success', 'subscribe_policy_updates', 'request_consultation', 'map_county_click', 'address_search'];
      if (ALLOW.includes(event) && event !== 'submit_lead_success' && !UTM.isTest) { // 成功事件由伺服器在寫入後記錄
        try { fetch(S.apiBase + '/api/renewal/event', { method: 'POST', mode: 'cors', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ e: event, ch: UTM.channel }) }).catch(() => {}); } catch (x) {}
      }
      return e;
    }
    // 依造訪工作階段彙整成一份文件（避免每個事件一份文件）
    let sid; try { sid = sessionStorage.getItem('sid') || ('s' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)); sessionStorage.setItem('sid', sid); } catch (x) { sid = 's' + Date.now().toString(36); }
    sess.list.push(e); sess.list = sess.list.slice(-200);
    clearTimeout(sess.t); sess.t = setTimeout(() => {
      S.put('events', { id: sid, channel: UTM.channel, source: UTM.source, medium: UTM.medium, campaign: UTM.campaign, is_test: UTM.isTest, updated: new Date().toISOString(), events: sess.list.map(x => ({ event: x.event, at: x.at, page: x.page, need: x.need || '', step: x.step || '' })) }).catch(() => {});
    }, 600);
    return e;
  };
})();
