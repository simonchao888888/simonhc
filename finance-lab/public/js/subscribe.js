// 訂閱表單：2026-12-15 起送到 SIMON HC 中央名單服務（/api/crm/lead，全品牌共用「SIMON HC 研究週報」）。
// 網路或伺服器失敗時明確告知，不假裝成功；名單服務尚未設定（not_ready）時改成「即將開放」。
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
      .then(function (j) { if (j && j.features && j.features.crm === false) forms.forEach(soon); })
      .catch(function () { /* 查不到狀態就維持原表單，送出時會顯示伺服器訊息 */ });
  }
  var T0 = Date.now();
  var MSG = { confirm_sent: '確認信已寄出，請到信箱點擊確認連結（也請檢查垃圾郵件匣）。確認前不會寄任何電子報。', pending_email_service: '已收到你的訂閱申請。寄信服務開通中，開通後會寄確認信給你；你點確認前不會收到任何電子報。', already_active: '這個 Email 已經在訂閱中，不會重複寄送。', confirmed_google: '訂閱完成！Google 已驗證你的信箱，不用再收確認信；研究週報開始寄送後會寄到這個信箱。' };
  forms.forEach(function (f) {
    if (f.marketing) f.marketing.addEventListener('change', function () { var ce = f.querySelector('.consent-err'); if (ce && f.marketing.checked) ce.hidden = true; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.dataset.soon) return;
      var msg = f.querySelector('.msg'), btn = f.querySelector('button');
      var email = (f.email.value || '').trim().toLowerCase();
      msg.className = 'msg';
      if (!RE.test(email) || email.length > 254) { msg.textContent = '請輸入正確的 Email。'; msg.classList.add('err'); f.email.focus(); return; }
      var ce = f.querySelector('.consent-err');
      if (f.marketing && !f.marketing.checked) { if (ce) ce.hidden = false; msg.textContent = ''; f.marketing.focus(); return; }
      if (ce) ce.hidden = true;
      if (window.FIN_PREVIEW) { msg.textContent = '這是預覽版：正式上線後，這裡會寄出確認信（雙重確認）。'; msg.classList.add('ok'); return; }
      btn.disabled = true; msg.textContent = '送出中…';
      fetch(API + '/crm/lead', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, brand: 'finance', form: 'newsletter', marketing: true, interests: ['financing'], page: location.pathname, website: f.website.value, t: T0, google_credential: window.hcGoogle ? window.hcGoogle.credFor(f, email) : undefined })
      }).then(function (r) { return r.json().catch(function () { return { ok: false }; }).then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (x) {
          if (x.j && x.j.ok) { msg.textContent = MSG[x.j.marketing] || '已收到你的訂閱申請。'; msg.classList.add('ok'); f.reset(); }
          else if (x.j && x.j.code === 'not_ready') { soon(f); }
          else { msg.textContent = (x.j && x.j.error) || '目前無法送出，請稍後再試。'; msg.classList.add('err'); }
        })
        .catch(function () { msg.textContent = '目前連不上訂閱服務，請稍後再試。'; msg.classList.add('err'); })
        .finally(function () { if (!f.dataset.soon) btn.disabled = false; });
    });
  });
})();
