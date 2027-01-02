// SIMON HC 研究週報：「使用 Google 帳號」一鍵帶入 Email（全品牌共用；finance-lab/public/js/hc-google.js 為同一份）。
// 只在名單服務設定了 Google 用戶端 ID 時才顯示按鈕；只取 Email 帶入欄位，不存姓名、頭像。
// 帶入後仍需使用者自己勾選同意、按送出；Google 已驗證信箱，所以不必再收確認信。
(function () {
  if (window.hcGoogle) return;
  var h = location.hostname, API;
  if (/^(localhost|127\.)/.test(h)) API = 'http://localhost:8787';
  else if (/^finance\./.test(h)) API = '';
  else API = 'https://finance.simonhc.com';
  var SEL = '.hc-lead form, .pi-lead form, form.subform';
  function emailOf(f) { return f.querySelector('input[type=email]'); }
  function fill(f, cred, email) {
    var inp = emailOf(f); if (!inp || !email) return;
    inp.value = email; f.dataset.gcred = cred; f.dataset.gemail = email.toLowerCase();
    var msg = f.querySelector('.hc-msg, .msg');
    var c = f.querySelector('input[name=marketing]');
    if (msg) { msg.className = msg.className.replace(/\b(err|ok)\b/g, '').trim(); msg.textContent = '已帶入 ' + email + '。勾選同意後按「免費訂閱」就完成了（Google 已驗證信箱，不用再收確認信）。'; }
    if (c && !c.checked) try { c.focus(); } catch (e) {}
  }
  function decode(cred) {
    try { var p = cred.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(p + '==='.slice((p.length + 3) % 4))))); } catch (e) { return null; }
  }
  // 送出時取用：Email 沒被改過才附上 Google 憑證
  function credFor(f, email) { return f.dataset.gcred && f.dataset.gemail === String(email || '').trim().toLowerCase() ? f.dataset.gcred : undefined; }
  window.hcGoogle = { fill: fill, credFor: credFor };
  var forms = [].slice.call(document.querySelectorAll(SEL)).filter(emailOf);
  if (!forms.length || !window.fetch) return;
  forms.forEach(function (f) {
    emailOf(f).addEventListener('input', function () { if (f.dataset.gcred && this.value.trim().toLowerCase() !== f.dataset.gemail) { delete f.dataset.gcred; delete f.dataset.gemail; } });
    f.addEventListener('reset', function () { delete f.dataset.gcred; delete f.dataset.gemail; });
  });
  fetch(API + '/api/crm/status', { mode: 'cors' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    var cid = j && j.google_client_id; if (!cid) return;
    var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = function () {
      var g = window.google && google.accounts && google.accounts.id; if (!g) return;
      var target = null;
      // Google 按鈕在跨網域框架裡，點擊事件傳不出來：手機以「畫面上看得到的那個表單」為準
      var pick = function () {
        var best = null, bd = 1e9, mid = innerHeight / 2;
        forms.forEach(function (f) { var b = f.querySelector('.hc-g'); if (!b) return; var r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; var d = Math.abs((r.top + r.bottom) / 2 - mid); if (d < bd) { bd = d; best = f; } });
        return best || forms[0];
      };
      g.initialize({ client_id: cid, auto_select: false, cancel_on_tap_outside: true, callback: function (res) {
        var p = decode(res.credential); var f = target || pick(); if (f && p && p.email) fill(f, res.credential, p.email);
      } });
      forms.forEach(function (f) {
        if (f.querySelector('.hc-g')) return;
        var box = document.createElement('div'); box.className = 'hc-g';
        box.innerHTML = '<div class="hc-g-btn"></div><span class="hc-g-or">或手動輸入 Email</span>';
        box.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:10px;flex-basis:100%;margin:2px 0';
        box.lastChild.style.cssText = 'font-size:13px;color:#6B7785';
        var anchor = emailOf(f).closest('label, .row') || emailOf(f);
        anchor.parentNode.insertBefore(box, anchor);
        box.addEventListener('mouseenter', function () { target = f; });
        g.renderButton(box.firstChild, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', locale: 'zh-TW', logo_alignment: 'left' });
      });
    };
    document.head.appendChild(s);
  }).catch(function () {});
})();
