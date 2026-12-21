'use strict';
(() => {
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const d = (ms) => { if (!ms) return '—'; const t = new Date(ms); return `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; };
const TABS = [['pending', '待審核'], ['approved', '已開通'], ['rejected', '未通過'], ['disabled', '已停用'], ['all', '全部']];
let st = { status: 'pending', q: '', via: '', ver: '', page: 1 }, last = null, sel = new Set(), started = false;

async function load() {
  const p = new URLSearchParams({ status: st.status, q: st.q, via: st.via, verified: st.ver, page: st.page });
  try { last = await HL.api('/api/admin/users?' + p); } catch (e) { $('#rows').innerHTML = `<tr><td colspan="8">${esc(e.message)}</td></tr>`; return; }
  sel.clear(); render();
}
function render() {
  const j = last;
  $('#tabs').innerHTML = TABS.map(([k, n]) => `<button data-t="${k}" class="${st.status === k ? 'on' : ''}">${n}<b>${j.counts[k] ?? 0}</b></button>`).join('');
  $('#rows').innerHTML = j.users.length ? j.users.map((u) => `<tr>
    <td><input type="checkbox" data-sel="${u.id}"></td>
    <td class="em">${esc(u.email)}${u.admin ? ' <span class="sm">（管理員）</span>' : ''}</td>
    <td><span class="pill p-${u.status}">${HL.STATUS[u.status] || u.status}</span></td>
    <td class="hm">${u.google ? 'Google' : 'Email'}</td>
    <td class="hm">${u.email_verified ? '✓ 已確認' : '<span class="sm">未確認</span>'}</td>
    <td class="hm">${d(u.created_at)}</td>
    <td class="hm">${d(u.last_login)}</td>
    <td class="act">${actions(u)}</td></tr>`).join('') : '<tr><td colspan="8" class="sm">沒有符合的會員</td></tr>';
  const pages = Math.max(1, Math.ceil(j.total / j.size));
  $('#pg').textContent = `第 ${j.page}／${pages} 頁・共 ${j.total} 人`;
  $('#prev').disabled = j.page <= 1; $('#next').disabled = j.page >= pages;
  $('#all').checked = false; bulk();
}
function actions(u) {
  const b = (a, t, c = '') => `<button class="${c}" data-a="${a}" data-id="${u.id}">${t}</button>`;
  if (u.status === 'pending') return b('approve', '同意', 'ok') + b('reject', '拒絕', 'no');
  if (u.status === 'approved') return u.admin ? '' : b('disable', '停用');
  if (u.status === 'rejected') return b('approve', '改為同意', 'ok');
  if (u.status === 'disabled') return b('enable', '恢復');
  return '';
}
function bulk() {
  $('#bulk').hidden = !sel.size; $('#selN').textContent = `已選 ${sel.size} 人`;
}
async function review(ids, action) {
  let notify;
  if (action === 'reject') { if (!confirm(`確定拒絕 ${ids.length} 位會員？`)) return; notify = confirm('要寄「申請未通過」通知信給對方嗎？\n\n確定＝寄信，取消＝不寄信'); }
  else if (action === 'disable') notify = confirm('停用後對方會立即登出且無法登入，確定嗎？') ? false : null;
  else notify = action === 'approve';
  if (notify === null) return;
  try { const r = await HL.api('/api/admin/review', { ids, action, notify }); HL.toast(`已更新 ${r.changed} 人${r.mailed ? `，寄出 ${r.mailed} 封通知信` : ''}`); }
  catch (e) { HL.toast(e.message, 4000); }
  load();
}
async function settings(set) {
  let s; try { s = await HL.api('/api/admin/settings', set); } catch (e) { HL.toast(e.message); return; }
  $('#appr').checked = s.approval_required;
  $('#apprNote').textContent = s.approval_required ? '新註冊的人會先進「待審核」，你同意後才能匯出影片、使用自動字幕。' : '新註冊的人會自動開通。';
  $('#mailState').innerHTML = s.mail_ready
    ? `<div class="okm">通知信已啟用（寄件人 ${esc(s.mail_from)}）${s.mail_last_ok ? `・最近一次寄出 ${d(Date.parse(s.mail_last_ok))}` : ''}${s.mail_last_error ? `<br><span class="sm">最近一次錯誤：${esc(s.mail_last_error)}</span>` : ''}</div>`
    : '<div class="warn">通知信尚未啟用：還沒設定寄信金鑰，目前不會寄出確認信、審核通知與開通通知（審核功能照常可用）。</div>';
  if (!s.google_login) $('#mailState').insertAdjacentHTML('beforeend', '<div class="warn">Google 一鍵登入尚未設定。</div>');
}

document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset.t) { st.status = t.dataset.t; st.page = 1; load(); }
  else if (t.dataset.a) review([+t.dataset.id], t.dataset.a);
  else if (t.dataset.bulk) review([...sel], t.dataset.bulk);
  else if (t.dataset.sel) { t.checked ? sel.add(+t.dataset.sel) : sel.delete(+t.dataset.sel); bulk(); }
});
$('#all').onchange = (e) => { document.querySelectorAll('[data-sel]').forEach((c) => { c.checked = e.target.checked; c.checked ? sel.add(+c.dataset.sel) : sel.delete(+c.dataset.sel); }); bulk(); };
let qt; $('#q').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { st.q = e.target.value.trim(); st.page = 1; load(); }, 300); };
$('#via').onchange = (e) => { st.via = e.target.value; st.page = 1; load(); };
$('#ver').onchange = (e) => { st.ver = e.target.value; st.page = 1; load(); };
$('#prev').onclick = () => { st.page--; load(); };
$('#next').onclick = () => { st.page++; load(); };
$('#appr').onchange = (e) => settings({ approval_required: e.target.checked });

HL.onChange((u) => {
  const g = $('#gate');
  if (!u) { $('#main').hidden = true; g.hidden = false; g.innerHTML = '<p>請先用管理員帳號登入。</p><p style="margin-top:10px"><a class="btn pri" href="#" data-hl="login">登入</a></p>'; return; }
  if (!u.is_admin) { $('#main').hidden = true; g.hidden = false; g.innerHTML = `<p>這個帳號（${esc(u.email)}）沒有管理權限。</p><p class="sm" style="margin-top:6px">管理員需用 Google 登入，或先點過 Email 確認信。</p>`; return; }
  g.hidden = true; $('#main').hidden = false;
  if (!started) { started = true; settings(); load(); }
});
})();
