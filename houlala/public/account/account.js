'use strict';
(() => {
const $ = (s) => document.querySelector(s);
const d = (ms) => { const t = new Date(ms); return `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; };
const qs = new URLSearchParams(location.search), q = qs.get('pay'), vq = qs.get('verify');
if (vq) {
  $('#payMsg').innerHTML = vq === 'ok' ? '<div class="box" style="background:#173b2a;color:#8ff0bf;border:0">Email 確認完成！</div>' : '<div class="box" style="background:#3a1717;color:#ffb4b4;border:0">確認連結無效或已過期，請登入後重寄確認信。</div>';
  history.replaceState(null, '', location.pathname);
}
const MSG = {
  ok: ['付款成功，付費會員已開通！', '#173b2a', '#8ff0bf'],
  waiting: ['已取得繳費資訊（ATM／超商），完成繳費後會自動開通。', '#13283a', '#9fd0ff'],
  fail: ['付款未完成，沒有扣款。可以再試一次。', '#3a1717', '#ffb4b4'],
  error: ['付款結果驗證失敗，若已扣款請來信，我們會盡快處理。', '#3a1717', '#ffb4b4'],
};
if (q && MSG[q]) {
  const [m, bg, c] = MSG[q];
  $('#payMsg').innerHTML = `<div class="box" style="background:${bg};color:${c};border:0">${m}</div>`;
  history.replaceState(null, '', location.pathname);
}
async function orders() {
  try {
    const j = await HL.api('/api/orders');
    const ST = { paid: '已付款', pending: '待付款', failed: '未完成' };
    $('#orders').innerHTML = j.orders.length
      ? `<table class="tbl" style="margin:0"><tr><th>日期</th><th>金額</th><th>狀態</th></tr>${j.orders.map((o) => `<tr><td>${d(o.created_at)}${o.mode === 'stage' ? '（測試）' : ''}</td><td>NT$${o.amount}</td><td>${ST[o.status] || o.status}</td></tr>`).join('')}</table>`
      : '還沒有付款紀錄。';
  } catch (e) { $('#orders').textContent = e.message; }
}
HL.onChange((u) => {
  if (!u) return;
  $('#adminLink').hidden = !u.is_admin;
  const st = { approved: ['已開通，可以匯出影片、使用自動字幕', '#8ff0bf'], pending: ['審核中：管理員同意後會寄 Email 通知你，審核前可以先試剪', '#f3d48a'], rejected: ['會員申請未通過，如有疑問請來信聯絡', '#ffb4b4'] }[u.status] || ['', '#fff'];
  $('#stBox').innerHTML = `<p style="font-size:16px;font-weight:800;color:${st[1]}">${HL.STATUS[u.status] || ''}</p><p class="note">${st[0]}</p>` +
    (u.email_verified ? '<p class="note">Email：已確認</p>' : '<p class="note">Email：尚未確認，請到信箱點開確認信（也看一下垃圾郵件匣）。 <button class="btn" id="resend" style="margin-top:6px">重寄確認信</button></p>');
  const rs = document.getElementById('resend'); if (rs) rs.onclick = async () => { rs.disabled = true; try { await HL.api('/api/verify/resend', {}); rs.textContent = '已重寄，請查看信箱'; } catch (e) { rs.textContent = e.message; } };
  $('#planName').textContent = u.plan === 'pro' ? '付費會員' : '免費會員';
  $('#planUntil').textContent = u.plan === 'pro' ? `有效期限到 ${d(u.pro_until)}（到期不會自動扣款）` : (HL.payOff() ? '目前開放免費功能，進階功能尚未開放。' : '升級後可合併 20 分鐘影片、文字快剪、1080p 無浮水印匯出等功能。');
  $('#pwOld').hidden = !u.has_password;
  $('#pwTitle').textContent = u.has_password ? '變更密碼' : '設定密碼（之後也能用 Email 登入）';
  orders();
});
HL.ready.then(() => {
  document.querySelectorAll('.price').forEach((el) => (el.textContent = HL.cfg.price));
  $('#testNote').hidden = !['stage', 'demo'].includes(HL.cfg.payMode); if (HL.cfg.payMode === 'demo') $('#testNote').textContent = '預覽版：付款為模擬，不會扣款。';
});
$('#renew').onclick = () => HL.upgrade('續約會從目前到期日往後加一年。', true);
$('#pw').onsubmit = async (e) => {
  e.preventDefault(); const f = e.target;
  try { await HL.api('/api/password', { old: f.old.value, password: f.password.value }); $('#pwMsg').textContent = '已更新密碼，其他裝置需要重新登入。'; f.reset(); HL.refresh(); }
  catch (err) { $('#pwMsg').textContent = err.message; }
};
})();
