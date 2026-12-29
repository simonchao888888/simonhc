// 諮詢表單：只有伺服器回覆「已寫入」才顯示成功。沒有連線、沒有開放或失敗，都照實說沒有送出，填的內容保留。
import { API, source } from './common.js';
const $ = (i) => document.getElementById(i), f = $('lead'), msg = $('msg'), MAIL = 'simon.chao888@gmail.com', opened = Date.now();
const NAME = { phone: ['手機號碼', 'tel', 'tel', 'tel'], line: ['LINE ID', 'text', 'text', 'off'], email: ['Email', 'email', 'email', 'email'] };
const node = (t, s, c) => { const e = document.createElement(t); if (s) e.textContent = s; if (c) e.className = c; return e; };
const say = (el, title, body, cls) => { el.className = `msg ${cls}`; el.replaceChildren(node('b', title), node('p', body)); el.hidden = false; };
async function call(p, b) { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000); try { const r = await fetch(`${API}/api/renovation/${p}`, { method: b ? 'POST' : 'GET', headers: b ? { 'content-type': 'application/json' } : {}, body: b && JSON.stringify(b), signal: ac.signal }); return { http: r.status, ...(await r.json()) }; } finally { clearTimeout(t); } }
f.elements.kind.addEventListener('change', () => { const [n, type, mode, ac] = NAME[f.elements.kind.value], i = f.elements.value; $('l-vl').replaceChildren(n + ' ', node('i', '必填')); i.type = type; i.inputMode = mode; i.autocomplete = ac; i.value = ''; });
if (API) call('status').then((r) => { if (r.lead_capture) $('closed').hidden = true; else throw 0; }).catch(() => say($('closed'), '表單目前沒有開放收件', `請先寫信到 ${MAIL}。`, 'warn'));
// 快速健檢帶來的回答：只有選項文字，沒有金額；用完就從暫存移除
let pre = null; try { pre = JSON.parse(sessionStorage.getItem('rn-check') || 'null'); sessionStorage.removeItem('rn-check'); } catch { /* 沒有就空白 */ }
const fill = (b) => { const r = f.querySelector(`[name=intent][value="${/^[a-z]+$/.test(b.intent) ? b.intent : 'x'}"]`); f.querySelectorAll('[name=intent]').forEach((x) => { x.checked = x === r; }); for (const k of ['building_type', 'condition']) { const e = f.elements[k]; e.value = [...e.options].some((o) => o.value === b[k]) ? b[k] : ''; } f.elements.message.value = String(b.message || '').slice(0, 800); };
if (pre && typeof pre === 'object') { fill(pre); $('pre').hidden = false; f.querySelector('details').open = true; }
$('pre-x').addEventListener('click', () => { fill({}); $('pre').hidden = true; f.querySelector('details').open = false; f.elements.intent[0].focus(); });
const focusOf = { contact: 'value' };
function show(L) { for (const e of f.querySelectorAll('[data-e]')) { const k = e.dataset.e, m = L.find((q) => q[0] === k)?.[1] || '', i = f.elements[focusOf[k] || k]; e.textContent = m; for (const x of i?.length && !i.options ? i : [i]) x?.setAttribute('aria-invalid', String(!!m)); } if (L.length) { const i = f.elements[focusOf[L[0][0]] || L[0][0]]; if (['message'].includes(L[0][0])) f.querySelector('details').open = true; (i?.length && !i.options ? i[0] : i)?.focus(); } }
function check(b) { const E = [], v = b.contact.value.replace(/[\s-]/g, ''); if (!b.intent) E.push(['intent', '請選目前的想法']); if (!b.name) E.push(['name', '請填怎麼稱呼你']); if (!b.district) E.push(['district', '請選房子在哪一區']);
  if (!b.contact.value) E.push(['contact', '請填一種聯絡方式']); else if (b.contact.kind === 'phone' && !/^09\d{8}$/.test(v)) E.push(['contact', '手機是 09 開頭共 10 碼']); else if (b.contact.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(b.contact.value)) E.push(['contact', 'Email 格式不正確']); else if (b.contact.kind === 'line' && !/^[\w.@-]{3,40}$/.test(b.contact.value)) E.push(['contact', 'LINE ID 只有英文、數字和 . _ - @']);
  if (/[A-Z][12]\d{8}/i.test(b.message)) E.push(['message', '請不要填身分證字號']); if (!b.consent) E.push(['consent', '要勾選同意，我們才能聯絡你']); return E; }
f.addEventListener('submit', async (ev) => { ev.preventDefault(); msg.hidden = true;
  const g = (k) => (f.elements[k]?.value || '').trim(), b = { t: opened, website: g('website'), intent: g('intent'), name: g('name'), district: g('district'), contact: { kind: g('kind'), value: g('value') }, building_type: g('building_type'), condition: g('condition'), budget: g('budget'), message: g('message'), consent: f.elements.consent.checked, landing: location.pathname, utm: source(), is_test: new URLSearchParams(location.search).get('test') === '1' };
  const E = check(b); show(E); if (E.length) return;
  if (!API) return say(msg, '沒有送出', `這是預覽版，表單沒有連線，不會有人收到。你填的內容還在畫面上。需要聯絡請寫信到 ${MAIL}。`, 'warn');
  const btn = f.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = '送出中'; let r; try { r = await call('lead', b); } catch { r = { ok: false, error: '連不到收件服務' }; } btn.disabled = false; btn.textContent = '送出諮詢';
  if (!r.ok || !r.id) { if (Array.isArray(r.errors)) show(r.errors); return say(msg, '沒有送出', `${r.error || '系統暫時無法處理'}。你填的內容還在，可以再按一次，或寫信到 ${MAIL}。`, 'warn'); }
  const d = $('done'), dl = node('dl', '', 'kv'); for (const [k, v] of [['編號', r.id], ['查詢碼', r.key]]) { const x = node('div'); x.append(node('dt', k), node('dd', v)); dl.append(x); }
  d.replaceChildren(node('h2', '已收到你的諮詢'), node('p', r.duplicate ? '這筆資料 24 小時內送過了，沒有重複建立。' : `請記下編號和查詢碼，之後可以查詢或刪除。${r.mailed ? '確認信已寄到你的信箱。' : ''}`), dl); d.hidden = false; f.hidden = true; $('closed').hidden = $('pre').hidden = true; $('m-id').value = r.id; $('m-key').value = r.key; d.focus(); });
let armed = false;
$('mine').addEventListener('submit', async (ev) => { ev.preventDefault(); const o = $('mout'), del = ev.submitter?.value === 'delete', id = $('m-id').value.trim(), key = $('m-key').value.trim();
  if (!id || !key) { o.textContent = '請填編號和查詢碼'; return; } if (!API) { o.textContent = '預覽版沒有連線，無法查詢'; return; }
  if (del && !armed) { armed = true; ev.submitter.textContent = '確定刪除'; o.textContent = '刪除後無法復原。再按一次「確定刪除」就會刪除。'; return; }
  const r = await call('mine', { id, key, delete: del }).catch(() => ({ error: '連不到服務，請稍後再試' })); armed = false; f.ownerDocument.querySelector('#mine [value=delete]').textContent = '刪除資料';
  o.textContent = !r.ok ? r.error : r.deleted ? '已刪除，後台也找不到這筆資料了。' : `${r.id}：${r.district}，${r.intent}。目前狀態：${r.status}`; if (r.deleted) $('done').hidden = true; });
