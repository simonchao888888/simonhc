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
  const left = HL.daysLeft();
  $('#stBox').innerHTML = u.is_admin && !(u.expires > Date.now()) ? '<p style="font-size:18px;font-weight:900;color:#8ff0bf">管理員</p><p class="note">管理員帳號不需開通碼，可以使用全部功能。</p>' : u.active
    ? `<p style="font-size:18px;font-weight:900;color:#8ff0bf">使用中</p><p class="note">使用期限到 <b style="color:#F2F3F5">${HL.fmtDate(u.expires)}</b>（剩 ${left} 天）${left <= 30 ? '・快到期了，可以輸入新的開通碼延長一年' : ''}</p>`
    : `<p style="font-size:18px;font-weight:900;color:#f3d48a">${u.expires ? '使用期限已到' : '尚未開通'}</p><p class="note">${u.expires ? `已在 ${HL.fmtDate(u.expires)} 到期。` : ''}輸入開通碼即可使用剪輯器。</p>`;
  $('#rdTitle').textContent = u.active ? '有新的開通碼？輸入後再延長' : '輸入開通碼';
  HL.redeemForm('#rdBox');
  $('#planName').textContent = ''; $('#planUntil').textContent = '';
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

// ---------- B2：本機用量、清除專案、刪除帳號 ----------
(async () => {
  const el = document.getElementById('localUse'); if (!el || !window.HLP) return;
  const mb = (n) => (n / 1048576).toFixed(n > 1048576 * 100 ? 0 : 1) + ' MB';
  async function show() {
    const [list, est] = await Promise.all([HLP.list().catch(() => []), HLP.estimate()]);
    el.textContent = `${list.length} 個專案・已用 ${mb(est.usage || 0)}${est.quota ? `／可用約 ${mb(est.quota)}` : ''}`;
  }
  show();
  document.getElementById('clearLocal').addEventListener('click', async () => {
    const list = await HLP.list().catch(() => []); if (!list.length) { HL.toast('這台裝置沒有專案'); return; }
    if (!confirm(`清除這台裝置的 ${list.length} 個專案？影片複本與剪輯設定都會刪除，原始影片不受影響。`)) return;
    for (const p of list) await HLP.del(p.id); HL.toast('已清除'); show();
  });
})();
document.getElementById('delForm')?.addEventListener('submit', async (e) => {
  e.preventDefault(); const msg = document.getElementById('delMsg');
  if (document.getElementById('delConfirm').value.trim() !== '刪除帳號') { msg.textContent = '請輸入「刪除帳號」四個字確認'; return; }
  if (!confirm('確定要永久刪除帳號嗎？這個動作無法復原。')) return;
  try { await HL.api('/api/account/delete', { confirm: '刪除帳號', password: document.getElementById('delPw').value }); alert('帳號已刪除。'); location.href = '../'; }
  catch (err) { msg.textContent = err.message; }
});
