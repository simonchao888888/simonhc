// 訂閱表單：送到 Worker API；網路或伺服器失敗時明確告知，不假裝成功
(function () {
  if (window.__subInit) return; window.__subInit = true;
  var API = window.FIN_API || '/api';
  var RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  document.querySelectorAll('form.subform').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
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
          else { msg.textContent = (x.j && x.j.error) || '目前無法送出，請稍後再試。'; msg.classList.add('err'); }
        })
        .catch(function () { msg.textContent = '目前連不上訂閱服務，請稍後再試。'; msg.classList.add('err'); })
        .finally(function () { btn.disabled = false; });
    });
  });
})();
