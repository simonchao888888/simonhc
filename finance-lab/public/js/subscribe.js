// 訂閱表單：送到 Worker API；網路或伺服器失敗時明確告知，不假裝成功
// 寄信服務尚未開放時（/api/health 的 features.subscribe 為 false），表單改成「即將開放」，不讓訪客白填 Email。
(function () {
  if (window.__subInit) return; window.__subInit = true;
  var API = window.FIN_API || '/api';
  var RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var forms = document.querySelectorAll('form.subform');
  var SOON = '電子報即將開放：正式開始寄送前，會在這裡與網站公告。';
  function soon(f) {
    var msg = f.querySelector('.msg'), btn = f.querySelector('button');
    if (f.email) f.email.disabled = true;
    if (btn) { btn.disabled = true; btn.textContent = '即將開放'; }
    if (msg) { msg.className = 'msg'; msg.textContent = SOON; }
    f.dataset.soon = '1';
  }
  if (forms.length && !window.FIN_PREVIEW && window.fetch) {
    fetch(API + '/health', { headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.features && j.features.subscribe === false) forms.forEach(soon); })
      .catch(function () { /* 查不到狀態就維持原表單，送出時會顯示伺服器訊息 */ });
  }
  forms.forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.dataset.soon) return;
      var msg = f.querySelector('.msg'), btn = f.querySelector('button');
      var email = (f.email.value || '').trim().toLowerCase();
      msg.className = 'msg';
      if (!RE.test(email) || email.length > 254) { msg.textContent = '請輸入正確的 Email。'; msg.classList.add('err'); f.email.focus(); return; }
      var ts = f.querySelector('[name="cf-turnstile-response"]');
      if (window.FIN_PREVIEW) { msg.textContent = '這是預覽版：正式上線後，這裡會寄出確認信（雙重確認）。'; msg.classList.add('ok'); return; }
      btn.disabled = true; msg.textContent = '送出中…';
      fetch(API + '/subscribe', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, source: f.dataset.source || 'unknown', website: f.website.value, turnstile: ts ? ts.value : '' })
      }).then(function (r) { return r.json().catch(function () { return { ok: false }; }).then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (x) {
          if (x.j && x.j.ok) { msg.textContent = x.j.message || '確認信已寄出，請到信箱點擊確認連結（也請檢查垃圾郵件匣）。'; msg.classList.add('ok'); f.reset(); }
          else if (x.j && x.j.code === 'not_ready') { soon(f); }
          else { msg.textContent = (x.j && x.j.error) || '目前無法送出，請稍後再試。'; msg.classList.add('err'); }
        })
        .catch(function () { msg.textContent = '目前連不上訂閱服務，請稍後再試。'; msg.classList.add('err'); })
        .finally(function () { if (!f.dataset.soon) btn.disabled = false; });
    });
  });
})();
