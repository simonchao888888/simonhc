// 被動收入研究所事件追蹤：不用 Cookie、不收個資；送到站上既有的 /api/event（只記事件名稱計數），並在本機 localStorage 累計供驗收儀表板查看。
(function () {
  var KEY = 'pi_events_v1';
  function local(name) {
    try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); o[name] = (o[name] || 0) + 1; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
  }
  window.piTrack = function (name) {
    local(name);
    try {
      var body = JSON.stringify({ c: name });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/event', new Blob([body], { type: 'application/json' }));
      else fetch('/api/event', { method: 'POST', body: body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(function () {});
    } catch (e) {}
  };
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest && ev.target.closest('[data-pi-ev]');
    if (el) window.piTrack(el.getAttribute('data-pi-ev'));
  });
})();
