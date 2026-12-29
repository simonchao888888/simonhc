// 後台：首頁版面、現場筆記、屋主的話、網站設定
import { h, call, run, say, site, sel, lab, inp, txt, box, btn, confirm2, when, can, S } from './adm-kit.js';
import { single } from './adm-photo.js';
import { mergeHome, SLOT } from '../../lib/reno-home.mjs';
import M from '../../data/renovation/modules.json';
const demo = (k) => `/renovation/3d/${k}-${/^iso/.test(k) ? 700 : 640}.webp`;

export async function homeView() {
  const c = await call('content'), slots = c.slots || {}, wrap = h('ol', { className: 'mods' }), bar = h('div', { className: 'ebar' }); let L = mergeHome(c.settings.home, M), dirty = false;
  const pic = (k) => h('div', { className: 'slot' }, single(`slot:${k}`, () => slots[k] || null, (p) => { slots[k] = p; }, { demo: demo(SLOT[k][2]), name: SLOT[k][1] }), h('span', {}, SLOT[k][1])), slotsOf = (id) => Object.keys(SLOT).filter((k) => SLOT[k][0] === id);
  const pics = Object.fromEntries(['', ...M.map((m) => m.id)].map((id) => [id, slotsOf(id).length ? h('div', { className: 'slots' }, slotsOf(id).map(pic)) : null]));
  const fixed = (t, d, p) => h('li', { className: 'mod fix' }, h('div', { className: 'mod-h' }, h('div', {}, h('b', {}, t), h('small', {}, d))), p);
  const draw = (focus) => { wrap.replaceChildren(fixed('首屏', '固定在最上面。案例裡勾「放在首頁最上面」，就會換成你的前後照片'), ...L.map((x, i) => { const m = M.find((q) => q.id === x.id), mv = (d) => { [L[i], L[i + d]] = [L[i + d], L[i]]; dirty = true; draw([x.id, d]); }; return h('li', { className: `mod${x.on ? '' : ' off'}` }, h('div', { className: 'mod-h' }, h('label', { className: 'sw' }, h('input', { type: 'checkbox', checked: x.on, disabled: !can('owner'), 'aria-label': `顯示「${m.name}」`, onchange: (e) => { x.on = e.target.checked; dirty = true; draw(); } }), h('i', {})), h('div', {}, h('b', {}, m.name), h('small', {}, m.desc)), h('span', { className: 'mv' }, h('button', { type: 'button', disabled: !i, 'data-m': `${x.id}-1`, 'aria-label': `「${m.name}」往上移`, onclick: () => mv(-1) }, '↑'), h('button', { type: 'button', disabled: i === L.length - 1, 'data-m': `${x.id}1`, 'aria-label': `「${m.name}」往下移`, onclick: () => mv(1) }, '↓'))), pics[x.id]); }), fixed('結尾', '固定在最下面', pics['']));
    bar.replaceChildren(...[h('small', { className: 'asv' }, dirty ? '順序有改，還沒儲存' : '照片換好就會直接更新網站'), can('owner') && btn('恢復預設順序', () => { L = mergeHome([], M); dirty = true; draw(); }, 'line'), can('owner') && btn('儲存順序', async () => { const r = await call('settings', { home: L }); dirty = false; draw(); site(r); })].filter(Boolean)); if (focus) wrap.querySelector(`[data-m="${focus[0]}${focus[1]}"]`)?.focus(); };
  draw(); return [h('h2', {}, '首頁版面'), h('p', { className: 'fine' }, '每一塊都可以開關、調順序。標「示意圖」的位置，換成你自己拍的照片會更好。'), wrap, bar];
}

/** 筆記和屋主的話：同一種清單 */
function entries(type, items, form, head, blank) {
  const rows = h('div', { className: 'rows' }), T = { note: '筆記', quote: '見證' }[type];
  const card = (x, open) => { const f = h('form', { onsubmit: run(async (e) => { e.preventDefault(); const on = e.submitter?.value, r = await call(`${type}s/${x.id}`, { ...form.read(f), on: on === 'on' ? true : on === 'off' ? false : x.on === true }); const n = card({ ...r.item, photo: x.photo }, true); d.replaceWith(n); site(r, on === 'on' ? '已公開' : on === 'off' ? '已下架' : '已儲存'); }) }, form.fields(x), h('div', { className: 'ph0' }, h('span', {}, form.photo), single(`${type}:${x.id}`, () => x.photo, (p) => { x.photo = p; })),
      x.missing?.length > 0 && h('p', { className: 'msg warn' }, `公開前還缺：${x.missing.join('、')}`), can('editor') && h('p', { className: 'acts' }, h('button', { className: `btn${x.on ? '' : ' line'}`, value: 'save' }, x.on ? '更新網站' : '存成草稿'), can('owner') && (x.on ? h('button', { className: 'btn line', value: 'off' }, '下架') : h('button', { className: 'btn', value: 'on' }, '公開')), confirm2('刪除', '再按一次就刪除，不能復原', async () => { const r = await call(`${type}s/${x.id}`, { delete: true }); d.remove(); site(r, '已刪除'); })));
    const d = h('details', { className: 'arow', open }, h('summary', {}, h('b', {}, form.title(x)), h('span', { className: `tag t-${x.on ? 'published' : 'draft'}` }, x.on ? '公開中' : '草稿'), h('small', {}, when(x.updated_at))), f); return d; };
  rows.append(...items.map((x) => card(x))); if (!items.length) rows.append(h('p', { className: 'none' }, `還沒有${T}。`));
  return [h('h2', {}, head[0]), h('p', { className: 'fine' }, head[1]), can('editor') && h('p', {}, btn(`新增${T}`, async () => { const r = await call(`${type}s`, blank); rows.querySelector('.none')?.remove(); rows.prepend(card(r.item, true)); })), rows];
}
const vals = (f, L) => Object.fromEntries(L.map((n) => [n, f.elements[n].type === 'checkbox' ? f.elements[n].checked : f.elements[n].value.trim()]));
export async function notesView() {
  const { notes } = await call('content');
  return entries('note', notes, { title: (x) => x.title || '新的筆記', photo: '照片（1 張，可以不放）', read: (f) => vals(f, ['date', 'tag', 'title', 'text', 'take', 'href']), fields: (x) => [h('div', { className: 'fg' }, lab('日期', inp('date', x.date, { type: 'date' })), lab('分類', sel('tag', S.me.note_tags, x.tag, '請選擇'))), lab('標題', inp('title', x.title, { maxLength: 40, placeholder: '例如：頂樓漏水，先找到裂縫再談油漆' })), lab('發生什麼事', txt('text', x.text, 3, { maxLength: 300 })), lab('給屋主的一句話', inp('take', x.take, { maxLength: 80 })), lab('原文連結（臉書、IG、Threads、YouTube）', inp('href', x.href, { type: 'url', placeholder: 'https://' }))] },
    ['現場筆記', '把臉書上寫過的現場狀況摘成短短一則。首頁會放最新的 6 則，網站原本的 3 則會排在一起。'], { title: '', on: false });
}
export async function quotesView() {
  const [{ quotes }, { items }] = await Promise.all([call('content'), call('cases')]), C = items.filter((x) => x.status === 'published').map((x) => [x.slug, x.title]);
  return entries('quote', quotes, { title: (x) => x.by || '新的見證', photo: '截圖或照片（1 張，可以不放；先遮住姓名和頭像）', read: (f) => vals(f, ['text', 'by', 'date', 'case_slug', 'consent']), fields: (x) => [lab('內容', txt('text', x.text, 4, { maxLength: 500 }), '每一行都用「屋主：」或「Simon：」開頭，網站會排成對話。只放真的說過的話，不要改寫。'), h('div', { className: 'fg' }, lab('怎麼稱呼', inp('by', x.by, { maxLength: 30, placeholder: '例如：東區屋主 陳小姐' })), lab('年月', inp('date', x.date, { type: 'month', placeholder: '2026-03' })), lab('是哪一件案例', sel('case_slug', C, x.case_slug, '不指定'))), box('consent', '本人同意公開這段話', x.consent)] },
    ['屋主的話', '有公開的內容，首頁和案例頁才會出現這一塊。'], { text: '', on: false });
}

export async function settingsView() {
  const { settings: s, photos } = await call('content'), v = s.service || {}, r = s.reviewer || {}, V = await fetch('/renovation/admin/defaults.json').then((x) => (x.ok ? x.json() : {})).catch(() => ({})), d = V.service || {};
  const list = (items, make) => { const b = h('div', { className: 'rows2' }); b.append(...items.map(make)); return b; }, del = (row) => h('button', { type: 'button', className: 'btn line sm', 'aria-label': '刪除這一列', onclick: () => row().remove() }, '✕');
  const plan = (p = {}) => { const w = h('div', { className: 'rw rw3' }, inp('pn', p.name, { maxLength: 20, placeholder: '名稱，例如：現場評估', 'aria-label': '方案名稱' }), inp('pp', p.price, { maxLength: 30, placeholder: '價格，例如：3,000 元起', 'aria-label': '價格' }), inp('pt', p.text, { maxLength: 160, placeholder: '包含什麼', 'aria-label': '包含什麼' }), del(() => w)); return w; }, plans = list(s.plans || [], plan);
  const partner = (p = {}) => { const w = h('div', { className: 'rw rw3' }, inp('an', p.name, { maxLength: 40, placeholder: '公司名稱', 'aria-label': '公司名稱' }), Object.assign(sel('ak', S.me.partner_kinds, p.kind, '類別'), { ariaLabel: '類別' }), inp('al', p.license, { maxLength: 60, placeholder: '登記證字號', 'aria-label': '登記證字號' }), h('label', { className: 'ckb' }, h('input', { type: 'checkbox', name: 'ac', checked: !!p.consent }), h('span', {}, '對方同意公開')), del(() => w)); return w; }, partners = list(s.partners || [], partner);
  const g = (row, n) => row.querySelector(`[name=${n}]`).value.trim(), add = (b, make) => h('p', {}, h('button', { type: 'button', className: 'btn line sm', onclick: () => { b.append(make()); b.lastChild.querySelector('input').focus(); } }, '加一列'));
  const f = h('form', { className: 'ed', onsubmit: run(async (e) => { e.preventDefault(); const q = (n) => f.elements[n].value.trim(); const x = await call('settings', { line_id: q('line_id'), service: { area: q('area'), fee: q('fee'), reply: q('reply'), partners: q('partners') }, plans: [...plans.children].map((w) => ({ name: g(w, 'pn'), price: g(w, 'pp'), text: g(w, 'pt') })), partners: [...partners.children].map((w) => ({ name: g(w, 'an'), kind: g(w, 'ak'), license: g(w, 'al'), consent: w.querySelector('[name=ac]').checked })), reviewer: { name: q('rn'), title: q('rt'), license: q('rl'), date: q('rd'), consent: f.elements.rc.checked } }); site(x); }) },
    h('section', { className: 'es' }, h('h3', {}, 'LINE 官方帳號'), lab('LINE ID', inp('line_id', s.line_id, { placeholder: '@ 開頭，例如 @simonhc', autocapitalize: 'none', autocorrect: 'off', spellcheck: false }), '填好以後，全站的「聯絡諮詢」會改成「加 LINE 問 Simon」。清空就改回表單。')),
    h('section', { className: 'es' }, h('h3', {}, '服務條件'), h('p', { className: 'fine' }, '空著就用網站目前的寫法（灰字）。'), [['area', '服務區域'], ['fee', '收費方式'], ['reply', '多久回覆'], ['partners', '工程由誰做']].map(([k, t]) => lab(t, txt(k, v[k], 2, { placeholder: d[k] || '' })))),
    h('section', { className: 'es' }, h('h3', {}, '服務方案和價格'), h('p', { className: 'fine' }, '有填才會出現在「五種做法」頁。'), plans, add(plans, plan)),
    h('section', { className: 'es' }, h('h3', {}, '合作業者'), h('p', { className: 'fine' }, '只有勾「對方同意公開」的才會出現在網站上。'), partners, add(partners, partner)),
    h('section', { className: 'es' }, h('h3', {}, '指南核對者'), h('p', { className: 'fine' }, '請建築師或室內裝修專業人員看過 6 篇指南以後再填。填好並勾同意，指南下面的「還沒有經過專業人員核對」會換成他的名字。'), h('div', { className: 'fg' }, lab('姓名', inp('rn', r.name, { maxLength: 30 })), lab('職稱', inp('rt', r.title, { maxLength: 30, placeholder: '例如：開業建築師' })), lab('證書字號', inp('rl', r.license, { maxLength: 60 })), lab('核對日期', inp('rd', r.date, { type: 'date' }))), box('rc', '本人同意公開姓名和字號', r.consent)),
    can('owner') && h('p', { className: 'acts' }, h('button', { className: 'btn' }, '儲存設定')), h('p', { className: 'fine' }, `照片用量：${photos.n} 張，共 ${(photos.bytes / 1e6).toFixed(1)} MB（上限 ${photos.max} 張）`));
  return [h('h2', {}, '網站設定'), f];
}
