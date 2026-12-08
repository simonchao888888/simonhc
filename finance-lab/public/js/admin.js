// 管理後台：只呼叫本站 Worker 的 /api/admin/*，token 存在 sessionStorage
(function () {
  var API = window.FIN_API || '/api', K = 'fin_admin_token';
  var $ = function (s) { return document.querySelector(s); };
  var tok = function () { try { return sessionStorage.getItem(K) || ''; } catch (e) { return ''; } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function call(path, opt) {
    opt = opt || {}; opt.headers = Object.assign({ authorization: 'Bearer ' + tok() }, opt.body ? { 'content-type': 'application/json' } : {}, opt.headers || {});
    return fetch(API + '/admin/' + path, opt).then(function (r) { if (r.status === 401) { logout(); throw new Error('未授權'); } return r; });
  }
  function logout() { try { sessionStorage.removeItem(K); } catch (e) {} if ($('#app')) { $('#app').hidden = true; $('#app2') && ($('#app2').hidden = true); $('#login').hidden = false; } }
  var pct = function (a, b) { return b ? (100 * a / b).toFixed(1) + '%' : '—'; };
  function load() {
    if (!$('#kpis')) return;
    call('stats').then(function (r) { return r.json(); }).then(function (s) {
      if (s && s.ok === false) throw new Error(s.error || '後台 API 回傳錯誤');
      $('#login').hidden = true; $('#app').hidden = false; $('#app2') && ($('#app2').hidden = false); $('#role').textContent = '角色：' + s.role + '・郵件服務：' + s.provider;
      var r = s.rates_30d || {}, t = r.total || 0;
      var k = [['有效訂閱人數', s.active], ['待確認', s.pending], ['今日新增訂閱', s.today_confirmed], ['訂閱確認率（30 天）', s.confirm_rate_30d == null ? '—' : (s.confirm_rate_30d * 100).toFixed(1) + '%'],
        ['寄送成功率（30 天）', pct(t - (r.bounced || 0), t)], ['退信率', pct(r.bounced || 0, t)], ['退訂（30 天）', s.unsub_30d], ['垃圾郵件投訴率', pct(r.complained || 0, t)], ['開信率（參考）', pct(r.opened || 0, t)], ['點擊率', pct(r.clicked || 0, t)], ['今日退訂', s.today_unsub], ['未處理錯誤回報', s.new_reports]];
      $('#kpis').innerHTML = k.map(function (x) { return '<div class="kpi"><div class="k">' + x[0] + '</div><div class="v">' + esc(x[1]) + '</div></div>'; }).join('');
      $('#sources').innerHTML = (s.sources || []).map(function (x) { return esc(x.source) + '：' + x.n; }).join('<br>') || '尚無';
      $('#camps').innerHTML = (s.campaigns || []).map(function (c) { return '<tr><td>' + esc(c.issue_date) + '</td><td>' + esc(c.number) + '</td><td>' + esc(c.status) + '</td><td class="num">' + c.total + '</td><td class="num">' + c.sent + '</td><td class="num">' + c.failed + '</td></tr>'; }).join('') || '<tr><td colspan="6">尚無寄送紀錄</td></tr>';
      $('#alerts').innerHTML = (s.alerts || []).map(function (a) { return '<div>［' + esc(a.level) + '］' + esc(a.at) + ' ' + esc(a.message) + '</div>'; }).join('') || '沒有未處理的警示。';
      $('#sw-send').checked = s.settings.send_enabled === 'true'; $('#sw-pause').checked = s.settings.pipeline_paused === 'true';
      loadLogs(); search();
    }).catch(function (e) { var m = $('#login .msg'); m.className = 'msg err'; m.textContent = e.message === '未授權' ? 'Token 錯誤' : /Failed to fetch|NetworkError|Load failed|JSON/.test(e.message) ? '連不上後台 API（Worker 尚未部署或網路問題）' : e.message; });
  }
  function loadLogs() { call('logs').then(function (r) { return r.json(); }).then(function (l) {
    $('#logs').innerHTML = '<h3>內容錯誤回報</h3>' + (l.reports.map(function (x) { return '<div>' + esc(x.at) + '［' + esc(x.category) + '］' + esc(x.page) + '：' + esc(x.message) + '</div>'; }).join('') || '無') +
      '<h3>稽核紀錄</h3>' + (l.audit.slice(0, 30).map(function (x) { return '<div>' + esc(x.at) + ' ' + esc(x.actor) + ' ' + esc(x.action) + ' ' + esc(x.target) + '</div>'; }).join('') || '無'); }); }
  function search() {
    var q = $('#sq').value.trim(), st = $('#ss').value;
    call('subscribers?' + new URLSearchParams(q ? { q: q } : st ? { status: st } : {})).then(function (r) { return r.json(); }).then(function (j) {
      $('#subs').innerHTML = j.items.map(function (s) { return '<tr><td>' + esc(s.email_hint) + '</td><td>' + esc(s.status) + '</td><td>' + esc(s.source) + '</td><td>' + esc((s.created_at || '').slice(0, 10)) + '</td><td>' + esc((s.confirmed_at || '').slice(0, 10)) + '</td><td>' + (s.status === 'active' || s.status === 'pending' ? '<button class="btn ghost" data-un="' + esc(s.id) + '">設為取消訂閱</button>' : '') + '</td></tr>'; }).join('') || '<tr><td colspan="6">沒有資料</td></tr>';
    });
  }
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t.id === 'lg') { try { sessionStorage.setItem(K, $('#tok').value.trim()); } catch (x) {} load(); }
    if (t.id === 'lo') logout();
    if (t.id === 'sb') search();
    if (t.dataset && t.dataset.un && confirm('確定將此訂閱者設為取消訂閱？')) call('subscriber-status', { method: 'POST', body: JSON.stringify({ id: t.dataset.un, status: 'unsubscribed' }) }).then(search);
    if (t.id === 'ex') call('export').then(function (r) { return r.blob(); }).then(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'subscribers.csv'; a.click(); });
    if (t.dataset && t.dataset.d) {
      var box = t.closest('[data-id]'), m = box.querySelector('.msg');
      call('review/decide', { method: 'POST', body: JSON.stringify({ id: box.dataset.id, decision: t.dataset.d }) }).then(function (r) { return r.json(); }).then(function (j) { m.textContent = j.ok ? (t.dataset.d === 'approved' ? '已核准，下次管線執行時發布' : '已標記不發布') : j.error; });
    }
    if (t.id === 'ts') {
      var is = JSON.parse($('#issue').textContent);
      call('newsletter/test', { method: 'POST', body: JSON.stringify({ to: $('#tt').value, subject: is.subject, html: is.html, text: is.text }) }).then(function (r) { return r.json(); }).then(function (j) { $('#tsm').textContent = j.ok ? '已寄出測試信' : (j.error || '寄送失敗'); }).catch(function (x) { $('#tsm').textContent = x.message; });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'sw-send' || e.target.id === 'sw-pause') {
      if (e.target.id === 'sw-send' && e.target.checked && !confirm('開啟後，排程會在每天 07:30 寄送電子報給所有已確認的訂閱者。確定開啟？')) { e.target.checked = false; return; }
      call('settings', { method: 'POST', body: JSON.stringify({ send_enabled: $('#sw-send').checked, pipeline_paused: $('#sw-pause').checked }) }).then(function (r) { return r.json(); }).then(function (j) { $('#sw-msg').textContent = j.ok ? '已更新' : j.error; });
    }
  });
  window.__adminCall = call;
  if (tok()) load();
})();
