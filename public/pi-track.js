// 被動收入研究所事件追蹤：不用 Cookie、不收個資；送到站上既有的 /api/event（只記事件名稱計數），並在本機 localStorage 累計供驗收儀表板查看。
(function () {
  var KEY = 'pi_events_v1';
  function local(name) {
    try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); o[name] = (o[name] || 0) + 1; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  // V7 跨品牌標準事件名稱 → 伺服器既有計數名稱（避免同一事件被記兩次）；本機以標準名稱累計。
  // 只送事件名稱，絕不送金額、貸款、Email 等個人財務資料。
  var ALIAS = { research_view: 'pi_view', calculator_start: 'pi_calc', compare_start: 'pi_compare', newsletter_signup: 'pi_newsletter',
    facebook_click: 'facebook', line_click: 'pi_line', consultation_request: 'pi_want_consult', pi_view: 'pi_view', pi_calc: 'pi_calc', pi_compare: 'pi_compare' };
  var STD = { pi_view: 'research_view', pi_calc: 'calculator_start', pi_compare: 'compare_start' };
  window.piTrack = function (name) {
    if (!/^[a-z_]{2,40}$/.test(name)) return;
    local(STD[name] || name);
    if (window.piCrm) window.piCrm.event(STD[name] || name); // 中央名單服務匿名事件計數（白名單外的名稱會被略過）
    try {
      var body = JSON.stringify({ c: ALIAS[name] || name });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/event', new Blob([body], { type: 'application/json' }));
      else fetch('/api/event', { method: 'POST', body: body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(function () {});
    } catch (e) {}
  };
  // 回訪：距離上次造訪超過 12 小時記一次（只存時間戳於本機）
  try { var LV = 'pi_last_visit', now = Date.now(), last = +localStorage.getItem(LV) || 0; if (last && now - last > 432e5) window.piTrack('pi_return'); localStorage.setItem(LV, String(now)); } catch (e) {}
  window.addEventListener('pi:fav', function () { window.piTrack('pi_fav'); });
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-pi-ev],[data-ev]');
    if (el) window.piTrack(el.getAttribute('data-ev') || el.getAttribute('data-pi-ev'));
  });
})();
