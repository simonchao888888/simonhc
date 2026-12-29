// 快速健檢：一次一題。單選按下就到下一題，複選要按「下一題」。結果用 textContent 顯示。
import { QUESTIONS as Q, evaluate, valid, toLead, toLine, toText } from '../../lib/reno-check.mjs';
import { STRATEGY_NAMES as N } from './names.js';
import { track } from './common.js';
const $ = (i) => document.getElementById(i), box = $('quick'), calc = $('calc'), how = $('how'), base = box.dataset.base;
const h = (t, a = {}, ...c) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'onclick') e.addEventListener('click', v); else if (k in e) e[k] = v; else e.setAttribute(k, v); } e.append(...c.flat().filter((x) => x !== null && x !== false && x !== undefined)); return e; };
let a = {}, n = 0;
const page = (p) => { const u = base.endsWith('/') ? base + p : base + '/' + p; return document.querySelector('meta[name="rn-static"]') ? u.replace(/\/(#|$)/, '/index.html$1') : u; };
const LINK = { calc: null, 'old-house': '/old-house/', checklist: 'guide/checklist/' };
function mode(m, focus) { document.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m))); box.hidden = m !== 'quick'; calc.hidden = how.hidden = m !== 'calc'; if (focus) (m === 'calc' ? $('f-value') : $('q-t')).focus({ preventScroll: false }); }
function draw(focus) {
  const q = Q[n], v = a[q.id]; $('qz').hidden = false; $('qr').hidden = true; $('q-n').textContent = `第 ${n + 1} 題，共 ${Q.length} 題`; $('q-b').style.width = `${(n / Q.length) * 100}%`; $('q-t').textContent = q.t; $('q-h').hidden = !q.multi; $('q-h').textContent = '可以選很多個'; $('q-back').hidden = n === 0; $('q-next').hidden = !q.multi; $('q-next').textContent = n === Q.length - 1 ? '看結果' : '下一題';
  const sync = () => { $('q-next').disabled = q.multi && !(a[q.id] || []).length; }, set = (k, b) => { if (!q.multi) { a[q.id] = k; return go(1); }
    let L = a[q.id] || []; L = L.includes(k) ? L.filter((x) => x !== k) : q.alone.includes(k) ? [k] : [...L.filter((x) => !q.alone.includes(x)), k]; a[q.id] = L; $('q-o').querySelectorAll('button').forEach((e) => e.setAttribute('aria-pressed', String(L.includes(e.dataset.k)))); sync(); };
  $('q-o').replaceChildren(...q.opts.map(([k, t]) => h('button', { type: 'button', 'data-k': k, 'aria-pressed': String(q.multi ? (v || []).includes(k) : v === k), onclick: () => set(k) }, t))); $('q-o').classList.toggle('multi', !!q.multi); sync(); if (focus) { $('q-t').focus({ preventScroll: true }); $('qz').scrollIntoView({ block: 'start' }); }
}
function go(d) { if (d > 0 && n === 0 && !box.dataset.on) { box.dataset.on = '1'; track('assessment_start'); } n += d; if (n >= Q.length) return valid(a) ? result() : (n = 0, draw(true)); draw(true); }
function result() {
  track('assessment_complete'); const r = evaluate(a), out = $('qr'), sec = (t, L, c = '') => L.length ? h('section', { className: c }, h('h3', {}, t), h('dl', {}, L.map(([x, y]) => h('div', {}, h('dt', {}, x), h('dd', {}, y))))) : null;
  const copy = h('button', { type: 'button', className: 'btn line', onclick: async () => { const t = toText(a); try { await navigator.clipboard.writeText(t); copy.textContent = '已複製'; setTimeout(() => { copy.textContent = '複製結果'; }, 1800); } catch { area.hidden = false; area.value = t; area.focus(); area.select(); } } }, '複製結果'), area = h('textarea', { hidden: true, readOnly: true, rows: 8, 'aria-label': '健檢結果' });
  const ask = h('a', { className: 'btn', href: page('contact/'), onclick: () => { track('consult_click'); try { sessionStorage.setItem('rn-check', JSON.stringify(toLead(a))); } catch { /* 帶不過去就空白表單 */ } } }, '帶著回答去諮詢');
  // 手機而且有 LINE 官方帳號：打開對話框並先填好健檢結果，由屋主自己按傳送。結果只有選項文字，沒有金額
  const viaLine = box.dataset.line && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? h('a', { className: 'btn', href: box.dataset.line + encodeURIComponent(toLine(a)), onclick: () => track('consult_click') }, '把結果傳到 LINE 問 Simon') : null; if (viaLine) ask.classList.add('line');
  out.replaceChildren(...[h('h2', { id: 'qr-t', tabIndex: -1 }, r.title), sec('馬上處理', r.urgent, 'urg'), sec('動工前先做', r.first),
    h('section', {}, h('h3', {}, '先比較這兩種做法'), h('div', { className: 'pair' }, r.compare.map(([k, w]) => h('a', { href: page('services/') + '#' + k }, h('b', { 'aria-hidden': 'true' }, N[k][0]), h('strong', {}, N[k][1]), h('span', {}, w))))),
    h('section', {}, h('h3', {}, '先不要做'), h('ul', {}, r.avoid.map((x) => h('li', {}, x)))),
    h('section', {}, h('h3', {}, '接著看'), h('ul', { className: 'nx' }, r.links.map(([k, t]) => h('li', {}, k === 'calc' ? h('button', { type: 'button', className: 'more', onclick: () => { mode('calc', true); } }, t) : h('a', { className: 'more', href: k === 'old-house' ? box.dataset.old || '/old-house/' : page(LINK[k] || `guide/${k}/`) }, t))))),
    h('p', { className: 'acts' }, viaLine, ask, copy, h('button', { type: 'button', className: 'btn line', onclick: () => { a = {}; n = 0; draw(true); } }, '重新回答')), area].filter(Boolean)); // 沒有內容的段落要先拿掉，不然畫面會出現「null」
  $('qz').hidden = true; out.hidden = false; $('qr-t').focus({ preventScroll: true }); out.scrollIntoView({ block: 'start' });
}
$('q-back').addEventListener('click', () => go(-1)); $('q-next').addEventListener('click', () => go(1));
document.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => mode(b.dataset.m)));
function fromHash(first) { const k = location.hash.slice(1); if (['calc', 'out', 'how'].includes(k)) { mode('calc'); if (first) document.getElementById(k).scrollIntoView(); } else { if (first || Q[0].opts.some((o) => o[0] === k)) mode('quick'); if (Q[0].opts.some((o) => o[0] === k)) { a = { use: k }; n = 1; track('assessment_start'); box.dataset.on = '1'; } if (first || n === 1) draw(!!k); } }
window.addEventListener('hashchange', () => fromHash(false)); draw(false); fromHash(true);
