// SIMON HC 中央名單服務前端（被動收入研究所）：首次來源（UTM）只存在本分頁 sessionStorage；
// 只送「事件名稱、品牌、來源類別」到 finance.simonhc.com/api/crm/event，絕不送 Email、姓名、金額或任何試算輸入值。
(function () {
  var API = 'https://finance.simonhc.com';
  if (/^(localhost|127\.)/.test(location.hostname)) API = 'http://localhost:8787';
  var KEY = 'pi_ft_v1';
  // 品牌依網址判斷（各網站共用同一支程式）
  var BRAND = /^\/passive-income\//.test(location.pathname) ? 'passive-income' : /^\/risk-map/.test(location.pathname) ? 'risk-map' : /^finance\./.test(location.hostname) ? 'finance' : 'hsinchu';
  function firstTouch() {
    try {
      var s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (s) return s;
      var q = new URLSearchParams(location.search), ref = '';
      try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
      s = { source: (q.get('utm_source') || '').slice(0, 40), medium: (q.get('utm_medium') || '').slice(0, 40), campaign: (q.get('utm_campaign') || '').slice(0, 60), ref: ref.slice(0, 80), page: location.pathname.slice(0, 150) };
      sessionStorage.setItem(KEY, JSON.stringify(s));
      return s;
    } catch (e) { return { source: '', medium: '', campaign: '', ref: '', page: location.pathname }; }
  }
  var ft = firstTouch();
  var EVENTS = { research_view: 1, calculator_start: 1, calculator_complete: 1, asset_checkup_start: 1, asset_checkup_complete: 1, guide_download: 1, guide_view: 1, newsletter_submit: 1,
    line_click: 1, brand_switch: 1, consultation_request: 1, facebook_click: 1, unsubscribe: 1, landlord_checkup_complete: 1, fire_complete: 1, cta_click: 1 };
  function post(path, body, ms) {
    // 逾時即放棄（事件 4 秒、表單 15 秒），避免名單服務無回應時拖住頁面
    var ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (ac) setTimeout(function () { ac.abort(); }, ms || 15000);
    return fetch(API + path, { method: 'POST', mode: 'cors', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac ? ac.signal : undefined });
  }
  window.piCrm = {
    api: API,
    firstTouch: ft,
    event: function (e, brand) {
      if (!EVENTS[e]) return;
      // 簡單請求（text/plain、無預檢）＋ sendBeacon：離開頁面也能送出，不拖住頁面
      var data = JSON.stringify({ e: e, brand: brand || BRAND, src: ft.source, ref: ft.ref });
      try { if (navigator.sendBeacon && navigator.sendBeacon(API + '/api/crm/event', new Blob([data], { type: 'text/plain' }))) return; } catch (x) {}
      try { fetch(API + '/api/crm/event', { method: 'POST', mode: 'cors', headers: { 'content-type': 'text/plain' }, body: data }).catch(function () {}); } catch (x) {}
    },
    lead: function (body, brand) { body.brand = brand || BRAND; body.utm = { source: ft.source, medium: ft.medium, campaign: ft.campaign }; body.ref = ft.ref; return post('/api/crm/lead', body); },
    consult: function (body, brand) { body.brand = brand || BRAND; body.utm = { source: ft.source }; body.ref = ft.ref; return post('/api/crm/consult', body); },
    status: function () { return fetch(API + '/api/crm/status', { mode: 'cors' }).then(function (r) { return r.json(); }); },
  };
})();
