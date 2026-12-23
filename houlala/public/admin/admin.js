'use strict';
(() => {
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const d = (ms) => { if (!ms) return '—'; const t = new Date(ms); return `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; };
const dt = (ms) => (ms ? `${d(ms)} ${String(new Date(ms).getHours()).padStart(2, '0')}:${String(new Date(ms).getMinutes()).padStart(2, '0')}` : '—');
const DAY = 864e5;
let started = false;

// ---------- 學員會員 ----------
const MT = [['all', '全部'], ['active', '使用中'], ['expiring', '30 天內到期'], ['expired', '未開通／已到期'], ['disabled', '已停用']];
const ms = { status: 'all', q: '', page: 1 }; let mlast = null; const msel = new Set();
function memberState(u) {
  if (u.status === 'disabled') return ['已停用', 'p-off'];
  if (!u.pro_until) return ['未開通', 'p-new'];
  const left = Math.ceil((u.pro_until - Date.now()) / DAY);
  if (left <= 0) return ['已到期', 'p-exp'];
  return left <= 30 ? [`剩 ${left} 天`, 'p-soon'] : ['使用中', 'p-ok'];
}
async function loadMembers() {
  try { mlast = await HL.api('/api/admin/users?' + new URLSearchParams(ms)); } catch (e) { $('#mrows').innerHTML = `<tr><td colspan="9">${esc(e.message)}</td></tr>`; return; }
  msel.clear(); const j = mlast;
  $('#mtabs').innerHTML = MT.map(([k, n]) => `<button data-mt="${k}" class="${ms.status === k ? 'on' : ''}">${n}<b>${j.counts[k] ?? 0}</b></button>`).join('');
  $('#mrows').innerHTML = j.users.length ? j.users.map((u) => { const [t, c] = memberState(u); return `<tr>
    <td><input type="checkbox" data-msel="${u.id}"></td>
    <td class="em">${esc(u.email)}${u.admin ? ' <span class="sm">（管理員）</span>' : ''}</td>
    <td><span class="pill ${c}">${t}</span></td>
    <td>${d(u.pro_until)}</td>
    <td class="hm">${u.code ? `<span class="mono">${esc(u.code)}</span><br><span class="sm">${esc(u.batch)}</span>` : '<span class="sm">—</span>'}</td>
    <td class="hm">${u.google ? 'Google' : 'Email'}</td>
    <td class="hm">${d(u.created_at)}</td>
    <td class="hm">${dt(u.last_login)}</td>
    <td class="act"><button data-ext="${u.id}">加天數</button>${u.admin ? '' : u.status === 'disabled' ? `<button class="ok" data-en="${u.id}">恢復</button>` : `<button class="no" data-dis="${u.id}">停用</button>`}</td></tr>`; }).join('') : '<tr><td colspan="9" class="sm">沒有符合的會員</td></tr>';
  const pages = Math.max(1, Math.ceil(j.total / j.size));
  $('#pg').textContent = `第 ${j.page}／${pages} 頁・共 ${j.total} 人`; $('#prev').disabled = j.page <= 1; $('#next').disabled = j.page >= pages;
  $('#mall').checked = false; mbulk();
}
function mbulk() { $('#mbulk').hidden = !msel.size; $('#mselN').textContent = `已選 ${msel.size} 人`; }
async function members(ids, action, days) {
  try { const r = await HL.api('/api/admin/members', { ids, action, days }); HL.toast(`已更新 ${r.changed} 人`); } catch (e) { HL.toast(e.message, 4000); }
  loadMembers();
}
function askDays(ids) {
  const v = prompt(`要幫 ${ids.length} 位會員增加幾天？（365＝一年，負數＝減少）`, '365'); if (v === null) return;
  const n = Math.round(+v); if (!n) { HL.toast('天數不正確'); return; }
  members(ids, 'extend', n);
}

// ---------- 開通碼 ----------
const CT = [['all', '全部'], ['unused', '未使用'], ['used', '已使用'], ['expired', '逾期未用'], ['revoked', '已作廢']];
const cs = { state: 'all', batch: '', q: '' }; let clast = null; const csel = new Set();
function codeState(c) {
  if (c.revoked) return ['已作廢', 'p-off'];
  if (c.used_by) return ['已使用', 'p-ok'];
  if (c.expires_at && c.expires_at <= Date.now()) return ['逾期未用', 'p-exp'];
  return ['未使用', 'p-new'];
}
async function loadCodes() {
  try { clast = await HL.api('/api/admin/codes?' + new URLSearchParams(cs)); } catch (e) { $('#crows').innerHTML = `<tr><td colspan="9">${esc(e.message)}</td></tr>`; return; }
  csel.clear(); const j = clast;
  $('#ctabs').innerHTML = CT.map(([k, n]) => `<button data-ct="${k}" class="${cs.state === k ? 'on' : ''}">${n}</button>`).join('');
  const cur = cs.batch;
  $('#cbatch').innerHTML = '<option value="">全部批次</option>' + j.batches.map((b) => `<option value="${esc(b.batch)}"${b.batch === cur ? ' selected' : ''}>${esc(b.batch)}（已用 ${b.used}／${b.n}）</option>`).join('');
  $('#crows').innerHTML = j.codes.length ? j.codes.map((c) => { const [t, k] = codeState(c); return `<tr>
    <td>${!c.used_by && !c.revoked ? `<input type="checkbox" data-csel="${esc(c.key || c.code)}">` : ''}</td>
    <td class="mono">${esc(c.code)}</td><td><span class="pill ${k}">${t}</span></td><td>${esc(c.batch)}</td><td class="hm">${c.days}</td>
    <td class="em">${c.email ? esc(c.email) : '<span class="sm">—</span>'}</td><td class="hm">${d(c.used_at)}</td>
    <td class="hm">${c.expires_at ? `${d(c.expires_at)} 前` : '不限'}</td><td class="hm">${d(c.created_at)}</td></tr>`; }).join('') : '<tr><td colspan="9" class="sm">還沒有開通碼，先在上方產生一批</td></tr>';
  $('#call').checked = false; cbulk();
}
function cbulk() { $('#cbulk').hidden = !csel.size; $('#cselN').textContent = `已選 ${csel.size} 組`; }
const copy = async (t) => { try { await navigator.clipboard.writeText(t); HL.toast('已複製'); } catch (e) { HL.toast('複製失敗，請手動選取'); } };
$('#gGo').onclick = async () => {
  const body = { batch: $('#gBatch').value, count: +$('#gCount').value, days: +$('#gDays').value, valid_days: +$('#gValid').value };
  const btn = $('#gGo'); btn.disabled = true;
  try {
    const r = await HL.api('/api/admin/codes', body);
    const text = r.codes.join('\n');
    $('#gOut').innerHTML = `<p class="sm" style="margin-top:10px">已產生 ${r.codes.length} 組（${esc(r.batch)}，開通 ${r.days} 天${r.expires_at ? `，${d(r.expires_at)} 前要使用` : ''}）。一人一組發給學員：</p><div class="out mono">${esc(text)}</div><p style="margin-top:8px"><button class="btn" id="gCopy">全部複製</button></p>`;
    $('#gCopy').onclick = () => copy(text);
    cs.batch = r.batch; cs.state = 'all'; loadCodes();
  } catch (e) { HL.toast(e.message, 4000); }
  btn.disabled = false;
};
$('#cexport').onclick = () => {
  if (!clast?.codes.length) return HL.toast('清單是空的');
  const rows = [['開通碼', '狀態', '批次', '開通天數', '使用者 Email', '使用日', '兌換期限', '建立日']].concat(clast.codes.map((c) => [c.code, codeState(c)[0], c.batch, c.days, c.email || '', d(c.used_at), c.expires_at ? d(c.expires_at) : '不限', d(c.created_at)]));
  const csv = '\ufeff' + rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `houlala-codes${cs.batch ? '-' + cs.batch : ''}.csv`; a.click();
};

// ---------- 共用 ----------
document.addEventListener('click', async (e) => {
  const t = e.target, ds = t.dataset;
  if (ds.view) { document.querySelectorAll('.top button').forEach((b) => b.classList.toggle('on', b === t)); $('#v-members').hidden = ds.view !== 'members'; $('#v-codes').hidden = ds.view !== 'codes'; ds.view === 'codes' ? loadCodes() : loadMembers(); }
  else if (ds.mt) { ms.status = ds.mt; ms.page = 1; loadMembers(); }
  else if (ds.ct) { cs.state = ds.ct; loadCodes(); }
  else if (ds.ext) askDays([+ds.ext]);
  else if (ds.dis) { if (confirm('停用後對方會立即登出且無法登入，確定嗎？')) members([+ds.dis], 'disable'); }
  else if (ds.en) members([+ds.en], 'enable');
  else if (ds.mbulk) askDays([...msel]);
  else if (ds.msel) { t.checked ? msel.add(+ds.msel) : msel.delete(+ds.msel); mbulk(); }
  else if (ds.csel) { t.checked ? csel.add(ds.csel) : csel.delete(ds.csel); cbulk(); }
  else if (ds.cbulk === 'copy') copy([...csel].join('\n'));
  else if (ds.cbulk === 'revoke') {
    if (!confirm(`確定作廢 ${csel.size} 組開通碼？作廢後就不能再使用。`)) return;
    try { const r = await HL.api('/api/admin/codes/revoke', { keys: [...csel] }); HL.toast(`已作廢 ${r.changed} 組`); } catch (err) { HL.toast(err.message); }
    loadCodes();
  }
});
$('#mall').onchange = (e) => { document.querySelectorAll('[data-msel]').forEach((c) => { c.checked = e.target.checked; c.checked ? msel.add(+c.dataset.msel) : msel.delete(+c.dataset.msel); }); mbulk(); };
$('#call').onchange = (e) => { document.querySelectorAll('[data-csel]').forEach((c) => { c.checked = e.target.checked; c.checked ? csel.add(c.dataset.csel) : csel.delete(c.dataset.csel); }); cbulk(); };
let qt; $('#mq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { ms.q = e.target.value.trim(); ms.page = 1; loadMembers(); }, 300); };
let cqt; $('#cq').oninput = (e) => { clearTimeout(cqt); cqt = setTimeout(() => { cs.q = e.target.value.trim(); loadCodes(); }, 300); };
$('#cbatch').onchange = (e) => { cs.batch = e.target.value; loadCodes(); };
$('#prev').onclick = () => { ms.page--; loadMembers(); };
$('#next').onclick = () => { ms.page++; loadMembers(); };

HL.onChange(async (u) => {
  const g = $('#gate');
  if (!u) { $('#main').hidden = true; g.hidden = false; g.innerHTML = '<p>請先用管理員帳號登入（建議用 Google 登入）。</p><p style="margin-top:10px"><a class="btn pri" href="#" data-hl="login">登入</a></p>'; return; }
  if (!u.is_admin) { $('#main').hidden = true; g.hidden = false; g.innerHTML = `<p>這個帳號（${esc(u.email)}）沒有管理權限。</p>`; return; }
  g.hidden = true; $('#main').hidden = false;
  if (started) return; started = true; loadMembers();
  const showOpen = (on) => { $('#openAcc').checked = on; $('#openNote').textContent = on ? '開啟中：任何人不用登入、不用開通碼就能使用全部功能。要鎖回學員專屬，取消勾選即可。' : '關閉中：只有輸入開通碼的學員可以使用。'; };
  $('#openAcc').onchange = async (e) => {
    const on = e.target.checked;
    if (!confirm(on ? '開啟後任何人不用登入就能使用全部功能，確定嗎？' : '關閉後只有學員（開通碼）可以使用，確定嗎？')) { e.target.checked = !on; return; }
    try { showOpen((await HL.api('/api/admin/settings', { open_access: on })).open_access); HL.toast(on ? '已開啟全開放模式' : '已鎖回學員專屬'); } catch (err) { HL.toast(err.message); e.target.checked = !on; }
  };
  try { const s = await HL.api('/api/admin/settings'); showOpen(s.open_access); if (!s.mail_ready) $('#notes').innerHTML = '<div class="warn">通知信（Email 確認、忘記密碼、到期提醒）尚未啟用，下一版設定。</div>'; } catch (e) {}
});
})();
