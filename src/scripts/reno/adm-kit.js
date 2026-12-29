// 後台共用：建立畫面元素、呼叫服務、訊息。所有資料都用 textContent 顯示，不組 HTML 字串
export const API = document.body.dataset.api || (/^(localhost|127\.)/.test(location.hostname) ? 'http://localhost:8787' : 'https://finance.simonhc.com');
export const $ = (i) => document.getElementById(i), S = { tok: '', me: {}, out: () => {} };
export const h = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (v === undefined || v === null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v); } e.append(...c.flat(3).filter((x) => x !== null && x !== undefined && x !== false && x !== '')); return e; };
export async function call(p, b, raw) {
  const r = await fetch(`${API}/api/admin/renovation/${p}`, { method: b !== undefined ? 'POST' : 'GET', headers: { authorization: `Bearer ${S.tok}`, ...(b !== undefined ? { 'content-type': raw ? 'text/plain' : 'application/json' } : {}) }, body: b === undefined ? undefined : raw ? b : JSON.stringify(b) });
  if (r.status === 401) { S.out(); throw new Error('密碼不正確，或登入已失效'); } if (p === 'export.csv' && r.ok) return r.blob(); if (/^photos\/[a-f0-9]+$/.test(p) && b === undefined && r.ok) return r.text();
  const j = await r.json(); if (!j.ok) throw Object.assign(new Error(j.error || '操作失敗'), { missing: j.missing }); return j;
}
let timer; export const say = (t, bad) => { const m = $('amsg'); m.textContent = t; m.className = `toast ${bad ? 'warn' : 'ok'}`; m.hidden = !t; clearTimeout(timer); if (t && !bad) timer = setTimeout(() => { m.hidden = true; }, 6000); };
export const run = (fn) => async (...a) => { try { say(''); return await fn(...a); } catch (e) { say(e.message === 'Failed to fetch' ? '連不到服務，請稍後再試' : e.message, true); } };
/** 改了公開的內容以後，網站什麼時候會更新 */
export const site = (r, t = '已儲存') => say(t + ({ sent: '，網站約 3 分鐘後更新', queued: '，剛剛才更新過，約 5 到 8 分鐘後一起更新', off: '。這個環境沒有接自動更新，要手動部署' }[r.site] || ''));
export const when = (t) => (t ? new Date(t).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'short' }) : ''), can = (r) => ({ owner: 3, editor: 2, viewer: 1 })[S.me.role] >= ({ owner: 3, editor: 2 })[r];
export const sel = (name, L, v, any) => h('select', { name }, any !== undefined && h('option', { value: '' }, any), L.map((x) => { const [k, t] = Array.isArray(x) ? x : [x, x]; return h('option', { value: k, selected: k === v }, t); }));
export const lab = (t, c, tip) => h('label', {}, h('span', {}, t), c, tip && h('small', {}, tip));
export const inp = (name, v, a = {}) => h('input', { name, value: v ?? '', ...a }), txt = (name, v, rows = 3, a = {}) => h('textarea', { name, rows, value: v ?? '', ...a }), box = (name, t, v, a = {}) => h('label', { className: 'ckb' }, h('input', { type: 'checkbox', name, checked: !!v, ...a }), h('span', {}, t));
export const btn = (t, fn, c = '') => h('button', { type: 'button', className: `btn ${c}`, onclick: run(fn) }, t);
/** 按兩次才執行，避免手滑 */
export const confirm2 = (text, sure, fn) => { const b = h('button', { type: 'button', className: 'btn line danger' }, text); let a; b.addEventListener('click', () => { if (a) return run(fn)(); a = 1; b.textContent = sure; setTimeout(() => { a = 0; b.textContent = text; }, 5000); }); return b; };
/** 全螢幕小視窗 */
export function dialog(title, body, cls = '') { const d = h('dialog', { className: `dlg ${cls}` }), x = h('button', { type: 'button', className: 'btn line sm', onclick: () => d.close() }, '關閉'); d.append(h('div', { className: 'dlg-h' }, h('b', {}, title), x), h('div', { className: 'dlg-b' }, body)); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d; }
