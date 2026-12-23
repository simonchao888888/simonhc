/* Houlala 會員：登入／註冊／升級視窗（首頁、會員頁、剪輯器共用） */
'use strict';
(() => {
const HL = (window.HL = { user: null, cfg: null, demo: false });
HL.base = new URL('.', document.currentScript ? document.currentScript.src : location.href);
HL.url = (p) => new URL(String(p).replace(/^\//, ''), HL.base).href;
const subs = [];
HL.onChange = (f) => { subs.push(f); if (HL.loaded) f(HL.user); };
const emit = () => subs.forEach((f) => { try { f(HL.user); } catch (e) { console.error(e); } });
HL.open = () => !!HL.cfg?.openAccess; // 全開放模式
HL.isPro = () => HL.open() || HL.user?.plan === 'pro';
// 學員專屬：開通期限內（active）才能使用剪輯器
const fmtD = (ms) => { const t = new Date(ms); return `${t.getFullYear()}/${t.getMonth() + 1}/${t.getDate()}`; };
HL.fmtDate = fmtD;
HL.daysLeft = () => (HL.user?.active ? Math.ceil((HL.user.expires - Date.now()) / 864e5) : 0);
HL.redeemForm = (sel, after) => {
  const box = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!box) return;
  box.innerHTML = `<form class="hl-rd" style="display:flex;gap:8px;flex-wrap:wrap"><input name="code" placeholder="開通碼，例如 HL-AB12-CD34" autocomplete="off" autocapitalize="characters" style="flex:1;min-width:200px;background:#22252C;border:1px solid #2E323A;border-radius:12px;padding:11px 12px;font-size:16px;color:#F2F3F5;letter-spacing:.05em"><button class="btn pri" type="submit" style="border:0;cursor:pointer">開通</button><p class="hl-rdm" style="width:100%;margin:4px 0 0;font-size:13px;color:#FF7A7E;min-height:18px"></p></form>`;
  const f = box.querySelector('form');
  f.onsubmit = async (e) => {
    e.preventDefault(); const msg = f.querySelector('.hl-rdm'), btn = f.querySelector('button'); msg.textContent = ''; btn.disabled = true;
    try { const j = await api('/api/redeem', { code: f.code.value }); HL.user = j.user; emit(); HL.toast(`開通成功！使用期限到 ${fmtD(j.user.expires)}`, 3500); if (after) after(); }
    catch (err) { msg.textContent = err.message; btn.disabled = false; }
  };
};
HL.needActive = (what = '剪輯器') => {
  if (HL.open()) return false;
  if (!HL.user) { HL.openAuth('register', `使用${what}請先註冊（需要開通碼）或登入。`); return true; }
  if (HL.user.active) return false;
  const expired = !!HL.user.expires;
  const m = open(`<h3>${expired ? '使用期限已到' : '帳號尚未開通'}</h3>
    <p>${expired ? `你的使用期限已在 ${fmtD(HL.user.expires)} 到期。` : ''}Houlala 網感剪輯是火辣辣學員專屬工具，輸入開通碼即可使用${esc(what)}。</p>
    <div id="hl-rdbox"></div>
    <p style="margin-top:8px">還沒有開通碼？請洽詢<a href="https://houlala.win/" target="_blank">火辣辣 AI 影像工作室</a>的進階課程。</p>`);
  HL.redeemForm(m.querySelector('#hl-rdbox'), close);
  return true;
};
HL.payOff = () => HL.cfg?.payMode === 'unavailable'; // 付費方案未開放：隱藏價格與升級入口

// 預覽模式：網站還沒有後端（例如放在 simonhc.com 預覽）時，會員與付款在這支手機上模擬
const DKEY = 'hl:demo-user';
function demoApi(path, data) {
  const get = () => { try { return JSON.parse(localStorage.getItem(DKEY) || 'null'); } catch (e) { return null; } };
  const set = (u) => { if (u) localStorage.setItem(DKEY, JSON.stringify(u)); else localStorage.removeItem(DKEY); return u; };
  if (path === '/api/me') return { ok: true, user: get() };
  if (path === '/api/register' || path === '/api/login') {
    const email = String(data.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Email 格式不正確');
    if (String(data.password || '').length < 8) throw new Error('密碼至少 8 個字元');
    return { ok: true, user: set({ email, plan: 'free', pro_until: null, has_password: true }) };
  }
  if (path === '/api/logout') { set(null); return { ok: true }; }
  if (path === '/api/orders') return { ok: true, orders: [] };
  if (path === '/api/password') return { ok: true };
  if (path === '/api/pay/checkout') { const u = get(); if (u) set({ ...u, plan: 'pro', pro_until: Date.now() + 365 * 864e5 }); return { ok: true, demo: true }; }
  throw new Error('預覽版不支援這個功能');
}
async function api(path, data) {
  if (HL.demo) return demoApi(path, data);
  const opt = data === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) };
  const r = await fetch(HL.url(path), opt);
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (!r.ok || j.ok === false) throw new Error(j.error || `連線失敗（${r.status}）`);
  return j;
}
HL.api = api;
HL.refresh = async () => { try { HL.user = (await api('/api/me')).user; } catch (e) { HL.user = null; } HL.loaded = true; emit(); return HL.user; };
HL.ready = fetch(HL.url('/api/config'), { credentials: 'same-origin' })
  .then((r) => (r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : Promise.reject(0)))
  .then((j) => (HL.cfg = j))
  .catch(() => { HL.demo = true; HL.cfg = { price: 888, days: 365, payMode: 'demo', googleClientId: '', contact: '', operator: '' }; demoBanner(); })
  .then(() => { document.querySelectorAll('[data-open]').forEach((el) => (el.hidden = (el.dataset.open === 'on') !== HL.open()));
    const on = !HL.payOff(); document.querySelectorAll('[data-pay]').forEach((el) => (el.hidden = (el.dataset.pay === 'on') !== on)); return HL.refresh(); });
function demoBanner() {
  const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
  const go = () => { const b = document.createElement('div'); b.id = 'hl-demo'; b.style.cssText = 'flex:none;background:#2f6fd6;color:#fff;font:700 11.5px/1.4 "Noto Sans TC",system-ui,sans-serif;text-align:center;padding:calc(env(safe-area-inset-top) + 3px) 8px 3px'; b.textContent = '預覽版：會員與付款為模擬，正式站 edit.houlala.win 上線後才會真的註冊、收款'; (document.querySelector('.app') || document.body).prepend(b); };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
}

// 免費 vs 付費功能對照（首頁價目表與升級視窗共用）
HL.FEATURES = [
  ['影片合併', '最多 3 段、總長 3 分鐘', '最多 20 段、總長 20 分鐘'],
  ['匯出畫質', '720p', '720p／1080p'],
  ['匯出影片浮水印', '角落有 houlala.win 小字', '無浮水印'],
  ['網感模板', '6 套基本模板', '全部 30 套'],
  ['自動辨識字幕', '每支影片前 1 分鐘', '不限長度＋高精準模式'],
  ['文字快剪（刪字就剪片）', '可試用預覽', '可匯出'],
  ['一鍵刪除停頓', '可試用預覽', '可匯出'],
  ['去浮水印', '1 個框（模糊／馬賽克）', '不限框數＋智慧填補'],
  ['濾鏡與修片', '6 款濾鏡', '全部 12 款＋美顏磨皮、美白'],
  ['轉場效果', '4 種', '全部 12 種（含撕開、故障、旋轉）'],
  ['片尾（大頭貼＋點讚訂閱小鈴鐺）', '2 個模板', '全部 5 個模板'],
  ['背景音樂、音效、匯入自己的音樂', '✓', '✓'],
  ['字幕樣式、大標題、比例、速度', '✓', '✓'],
];

// ---------- 樣式 ----------
const css = `
.hlm{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center;font:15px/1.55 "Noto Sans TC","PingFang TC",system-ui,sans-serif;color:#F2F3F5}
@media(min-width:640px){.hlm{align-items:center}}
.hlm-s{width:100%;max-width:440px;background:#17191E;border-radius:20px 20px 0 0;padding:20px 18px calc(env(safe-area-inset-bottom) + 20px);max-height:92dvh;overflow-y:auto;position:relative;box-shadow:0 20px 60px rgba(0,0,0,.5)}
@media(min-width:640px){.hlm-s{border-radius:20px}}
.hlm-x{position:absolute;right:10px;top:10px;width:34px;height:34px;border-radius:50%;background:#22252C;color:#F2F3F5;border:0;font-size:18px;cursor:pointer}
.hlm h3{font-size:19px;margin:0 0 4px}
.hlm p{margin:0 0 10px;color:#9AA1AC;font-size:13px}
.hlm label.f{display:block;font-size:13px;color:#9AA1AC;margin:10px 0 4px}
.hlm input[type=email],.hlm input[type=password]{width:100%;box-sizing:border-box;background:#22252C;border:1px solid #2E323A;border-radius:12px;padding:11px 12px;font-size:16px;color:#F2F3F5;outline:none}
.hlm input:focus{border-color:#FFC93C}
.hlm .ck{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;color:#C9CED6;margin:12px 0 4px;line-height:1.5}
.hlm .ck input{margin-top:3px;accent-color:#FFC93C;width:16px;height:16px;flex:none}
.hlm a{color:#FFC93C}
.hlm .b{width:100%;height:46px;border-radius:999px;border:0;background:#FFC93C;color:#1a1300;font-weight:800;font-size:16px;margin-top:14px;cursor:pointer;font-family:inherit}
.hlm .b:disabled{opacity:.5}
.hlm .b2{background:#22252C;color:#F2F3F5}
.hlm .sw{text-align:center;font-size:13px;color:#9AA1AC;margin-top:12px}
.hlm .sw button{background:none;border:0;color:#FFC93C;font:inherit;font-weight:700;cursor:pointer}
#hl-g{overflow:hidden;display:flex;justify-content:center}
.hlm-s{overflow-x:hidden}
.hlm .er{color:#FF7A7E;font-size:13px;min-height:18px;margin-top:8px}
.hlm .or{display:flex;align-items:center;gap:10px;color:#6b7280;font-size:12px;margin:14px 0 6px}.hlm .or::before,.hlm .or::after{content:"";flex:1;height:1px;background:#2E323A}
.hlm table{width:100%;border-collapse:collapse;font-size:12.5px;margin:10px 0}
.hlm th,.hlm td{padding:7px 6px;border-bottom:1px solid #2E323A;text-align:left;vertical-align:top}
.hlm th{color:#9AA1AC;font-weight:600}
.hlm td:last-child,.hlm th:last-child{color:#FFC93C}
.hlm .price{font-size:30px;font-weight:900;color:#FFC93C;margin:6px 0 0}
.hlm .price small{font-size:13px;color:#9AA1AC;font-weight:500}
.hlm .why{background:#2a2412;color:#f3d48a;border-radius:10px;padding:8px 10px;font-size:13px;margin:8px 0}
.hlm .test{background:#13283a;color:#9fd0ff;border-radius:10px;padding:8px 10px;font-size:12px;margin:8px 0}
`;
function injectCss() { if (document.getElementById('hl-css')) return; const s = document.createElement('style'); s.id = 'hl-css'; s.textContent = css; document.head.appendChild(s); }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let modal = null;
function open(html) {
  injectCss(); close();
  modal = document.createElement('div'); modal.className = 'hlm';
  modal.innerHTML = `<div class="hlm-s" role="dialog" aria-modal="true"><button class="hlm-x" aria-label="關閉">✕</button>${html}</div>`;
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.classList.contains('hlm-x')) close(); });
  document.body.appendChild(modal);
  return modal;
}
function close() { if (modal) { modal.remove(); modal = null; } }
HL.close = close;

// ---------- 登入／註冊 ----------
let afterAuth = null;
HL.openAuth = (mode = 'login', why = '', then = null) => {
  afterAuth = then;
  const reg = mode === 'register';
  const m = open(`
    <h3>${reg ? '學員註冊' : '登入'} Houlala</h3>
    <p>${reg ? 'Houlala 網感剪輯是火辣辣學員專屬工具，請先輸入你的開通碼。' : '歡迎回來！'}</p>
    ${why ? `<div class="why">${esc(why)}</div>` : ''}
    ${reg ? '<label class="f">開通碼</label><input id="hl-code" name="code" placeholder="例如 HL-AB12-CD34" autocomplete="off" autocapitalize="characters" style="width:100%;box-sizing:border-box;background:#22252C;border:1px solid #2E323A;border-radius:12px;padding:11px 12px;font-size:16px;color:#F2F3F5;letter-spacing:.05em;margin-bottom:12px">' : ''}
    <div id="hl-g"></div>
    <form id="hl-f" novalidate>
      <label class="f">Email</label><input type="email" name="email" autocomplete="email" required>
      <label class="f">密碼${reg ? '（至少 8 個字元）' : ''}</label><input type="password" name="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="8">
      ${reg ? `<label class="ck"><input type="checkbox" name="agree">我已閱讀並同意 <a href="${HL.url('/terms/')}" target="_blank">服務條款</a> 與 <a href="${HL.url('/privacy/')}" target="_blank">隱私權政策</a></label>` : ''}
      <div class="er" id="hl-er"></div>
      <button class="b" type="submit">${reg ? '註冊並登入' : '登入'}</button>
    </form>
    <div class="sw">${reg ? '已經有帳號？<button data-sw="login">登入</button>' : '還沒有帳號？<button data-sw="register">學員註冊（需開通碼）</button>'}</div>
    ${reg ? '' : '<p style="margin-top:10px;text-align:center;font-size:12px">忘記密碼？請來信 <a href="mailto:' + esc(HL.cfg?.contact || 'simon.chao888@gmail.com') + '">聯絡我們</a> 協助重設。</p>'}
  `);
  m.querySelector('[data-sw]').onclick = (e) => HL.openAuth(e.target.dataset.sw, why, then);
  const f = m.querySelector('#hl-f');
  f.onsubmit = async (e) => {
    e.preventDefault(); const er = m.querySelector('#hl-er'), btn = f.querySelector('button'); er.textContent = '';
    const data = { email: f.email.value.trim(), password: f.password.value, agree: reg ? f.agree.checked : undefined, code: reg ? m.querySelector('#hl-code').value : undefined };
    if (reg && !data.code.trim()) { er.textContent = '請先輸入開通碼'; return; }
    if (reg && !data.agree) { er.textContent = '請先勾選同意服務條款與隱私權政策'; return; }
    btn.disabled = true;
    try { const j = await api(reg ? '/api/register' : '/api/login', data); HL.user = j.user; done(reg ? (j.user.active ? `註冊成功！使用期限到 ${fmtD(j.user.expires)}` : '註冊成功') : '已登入'); }
    catch (err) { er.textContent = err.message; btn.disabled = false; }
  };
  if (HL.cfg?.googleClientId) googleButton(m.querySelector('#hl-g'), reg ? () => m.querySelector('#hl-code').value : null);
  setTimeout(() => f.email.focus(), 50);
};
function done(msg) {
  close(); HL.loaded = true; emit(); HL.toast(msg);
  const t = afterAuth; afterAuth = null; if (t) t(HL.user);
}
function googleButton(el, getCode) {
  const render = () => {
    window.google.accounts.id.initialize({ client_id: HL.cfg.googleClientId, callback: async (r) => {
      const code = getCode ? getCode().trim() : undefined;
      if (getCode && !code) { const er = document.getElementById('hl-er'); if (er) er.textContent = '請先在上方輸入開通碼，再按 Google 繼續'; return; }
      try { const j = await api('/api/google', { credential: r.credential, code }); HL.user = j.user; done(j.user.active ? `已用 Google 登入・使用期限到 ${fmtD(j.user.expires)}` : '已用 Google 登入'); } catch (e) { const er = document.getElementById('hl-er'); if (er) er.textContent = e.message; }
    } });
    window.google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', width: Math.min(360, Math.max(200, (el.clientWidth || 320) - 8)), text: 'continue_with', locale: 'zh-TW' });
    el.insertAdjacentHTML('afterend', `<p style="margin:6px 0 0;font-size:11.5px;text-align:center">使用 Google 繼續，即表示你同意<a href="${HL.url('/terms/')}" target="_blank">服務條款</a>與<a href="${HL.url('/privacy/')}" target="_blank">隱私權政策</a></p><div class="or">或用 Email</div>`);
  };
  if (window.google?.accounts?.id) return render();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = render; document.head.appendChild(s);
}

// ---------- 升級 ----------
HL.featureTable = () => `<table><tr><th>功能</th><th>免費會員</th><th>付費會員</th></tr>${HL.FEATURES.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</table>`;
HL.upgrade = (why = '', renew = false) => {
  const price = HL.cfg?.price || 888, days = HL.cfg?.days || 365;
  if (HL.isPro() && !renew) { HL.toast('你已經是付費會員'); return; }
  if (HL.payOff()) { // 未開放時只說明，不出現價格與付款
    const m = open(`<h3>進階功能尚未開放</h3><p>${why ? esc(why) + '<br>' : ''}目前先開放免費功能，進階功能開放時間會公布在網站上。</p><button class="b" id="hl-ok">知道了</button>`);
    m.querySelector('#hl-ok').onclick = close; return;
  }
  const m = open(`
    <h3>${renew ? '續約付費會員' : '升級付費會員'}</h3>
    ${why ? `<div class="why">${esc(why)}</div>` : ''}
    <div class="price">NT$${price} <small>／年（${days} 天），平均每月約 ${Math.round(price / 12)} 元，不自動續扣</small></div>
    ${HL.featureTable()}
    ${HL.cfg?.payMode === 'stage' ? '<div class="test">付款系統目前是測試模式：會進入綠界測試頁，不會真的扣款。</div>' : ''}
    ${HL.cfg?.payMode === 'unavailable' ? '<div class="why">付款系統尚未開通，請稍後再試。</div>' : ''}
    ${HL.cfg?.payMode === 'demo' ? '<div class="test">預覽版尚未串接金流：按下付款會直接模擬成付費會員，讓你看付費功能，不會扣款。</div>' : ''}
    <label class="ck"><input type="checkbox" id="hl-ag">我同意 <a href="${HL.url('/terms/')}" target="_blank">服務條款</a>，了解付款後立即開通數位服務，依法不適用七天猶豫期（服務無法使用時可申請退款，見條款）。</label>
    <div class="er" id="hl-er"></div>
    <button class="b" id="hl-pay"${HL.cfg?.payMode === 'unavailable' ? ' disabled' : ''}>${HL.user ? `付款 NT$${price}` : '先免費註冊，再付款'}</button>
    <p style="margin-top:10px;text-align:center">可用信用卡、ATM 轉帳、超商代碼（綠界 ECPay 安全付款）</p>
  `);
  m.querySelector('#hl-pay').onclick = () => {
    if (!m.querySelector('#hl-ag').checked) { m.querySelector('#hl-er').textContent = '請先勾選同意條款'; return; }
    if (!HL.user) { HL.openAuth('register', '註冊後會直接帶你到付款頁。', () => HL.checkout()); return; }
    HL.checkout();
  };
};
HL.checkout = async () => {
  try {
    const j = await api('/api/pay/checkout', {});
    if (j.demo) { close(); await HL.refresh(); HL.toast('（預覽）已模擬成付費會員'); return; }
    const f = document.createElement('form'); f.method = 'POST'; f.action = j.action; f.style.display = 'none';
    for (const [k, v] of Object.entries(j.params)) { const i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); }
    document.body.appendChild(f); f.submit();
  } catch (e) { const er = document.getElementById('hl-er'); if (er) er.textContent = e.message; else HL.toast(e.message); }
};
HL.logout = async () => { try { await api('/api/logout', {}); } catch (e) {} HL.user = null; emit(); HL.toast('已登出'); };

// ---------- 提示 ----------
let tt = 0;
HL.toast = (msg, ms = 2400) => {
  injectCss(); let el = document.getElementById('hl-toast');
  if (!el) { el = document.createElement('div'); el.id = 'hl-toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.style.cssText = 'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 90px);transform:translateX(-50%);background:#fff;color:#111;padding:9px 16px;border-radius:999px;font:700 13px/1.4 "Noto Sans TC",system-ui,sans-serif;z-index:1100;box-shadow:0 6px 24px rgba(0,0,0,.4);max-width:90vw;text-align:center'; document.body.appendChild(el); }
  el.textContent = msg; el.hidden = false; clearTimeout(tt); tt = setTimeout(() => (el.hidden = true), ms);
};

// 頁面上的會員區塊：data-hl="login|register|upgrade|logout"、data-hl-show="guest|user|free|pro"、data-hl-email
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-hl]'); if (!b) return; e.preventDefault();
  const a = b.dataset.hl;
  if (a === 'login' || a === 'register') HL.openAuth(a); else if (a === 'upgrade') HL.upgrade(); else if (a === 'logout') HL.logout();
});
HL.onChange((u) => {
  document.querySelectorAll('[data-hl-show]').forEach((el) => {
    const s = el.dataset.hlShow, st = !u ? 'guest' : u.plan;
    el.hidden = !(s === st || (s === 'user' && u)) || (el.dataset.hl === 'login' && HL.open()); // 免登入開放時不顯示登入
  });
  document.querySelectorAll('[data-hl-email]').forEach((el) => (el.textContent = u?.email || ''));
});
})();
