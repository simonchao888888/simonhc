// 照片：在這台裝置先縮小、重新存成 JPEG（拍照地點等資訊會一起去掉），再上傳。原始檔不會離開裝置
import { h, call, run, say, site, dialog, btn, confirm2, lab, sel, S, can } from './adm-kit.js';
const MAX = 1600, SMALL = 320, LG = 960000, SM = 80000;
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('這張照片讀不出來，請改用 JPG 或 PNG')); i.src = src; });
const b64 = (cv, q) => new Promise((ok, no) => cv.toBlob((b) => { if (!b) return no(new Error('照片轉檔失敗，請再試一次')); const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('照片轉檔失敗，請再試一次')); r.readAsDataURL(b); }, 'image/jpeg', q));
const draw = (im, side, W = im.naturalWidth || im.width, H = im.naturalHeight || im.height) => { const k = Math.min(1, side / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c; };
const fit = async (cv, limit, q) => { let t = await b64(cv, q); while (t.length > limit && q > 0.42) { q -= 0.08; t = await b64(cv, q); } if (t.length > limit) throw new Error('這張照片太複雜，縮小後還是太大，請先裁切再上傳'); return t; };
/** 圖片 → { body: '大圖\n縮圖', w, h } */
export async function pack(im) { const c = draw(im, MAX); if (Math.min(c.width, c.height) < 200) throw new Error('照片太小，長寬至少要 200 像素'); return { w: c.width, h: c.height, body: `${await fit(c, LG, 0.86)}\n${await fit(draw(c, SMALL), SM, 0.72)}` }; }
export async function fromFile(f) { if (f.size > 60e6) throw new Error('檔案超過 60 MB，請先縮小'); const u = URL.createObjectURL(f); try { return await pack(await load(u)); } finally { URL.revokeObjectURL(u); } }
export const thumb = (p, a = {}) => h('img', { src: `data:image/jpeg;base64,${p.sm}`, alt: p.alt || '', width: p.w, height: p.h, ...a });
export const picker = (fn, multiple = true) => h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/heic,image/heif', multiple, className: 'sr', onchange: (e) => { const L = [...e.target.files]; e.target.value = ''; if (L.length) fn(L); } });
/** 一次處理多張；回報進度，單張失敗不影響其他張。回傳成功的照片 */
export async function upload(files, owner, { kind = '', room = '' } = {}, tick = () => {}) {
  const done = [], bad = []; let site1; for (const [i, f] of files.entries()) { tick(i, files.length); try { const x = await fromFile(f), r = await call(`photos?${new URLSearchParams({ owner, kind, room, w: x.w, h: x.h })}`, x.body, true); done.push(r.photo); site1 = r.site; } catch (e) { bad.push(`${f.name}：${e.message}`); if (/最多|已達/.test(e.message)) break; } }
  tick(files.length, files.length); if (bad.length) say(`${done.length ? `上傳了 ${done.length} 張。` : ''}沒有成功：${bad.join('；')}`, true); else site({ site: site1 }, `已上傳 ${done.length} 張`); return done;
}
/** 遮住門牌、人臉：在照片上拖出方塊就變成馬賽克 */
export async function mask(p, after) {
  const im = await load(`data:image/jpeg;base64,${await call(`photos/${p.id}`)}`), cv = h('canvas', { width: im.naturalWidth, height: im.naturalHeight, className: 'mk' }), g = cv.getContext('2d'), L = []; let a = null;
  const area = (r) => { const n = Math.max(3, Math.round(Math.min(r.w, r.h) / 28)), s = document.createElement('canvas'); s.width = Math.max(1, Math.round((r.w / Math.min(r.w, r.h)) * 5)); s.height = Math.max(1, Math.round((r.h / Math.min(r.w, r.h)) * 5)); if (n) { const k = s.getContext('2d'); k.drawImage(im, r.x, r.y, r.w, r.h, 0, 0, s.width, s.height); g.imageSmoothingEnabled = false; g.drawImage(s, 0, 0, s.width, s.height, r.x, r.y, r.w, r.h); g.imageSmoothingEnabled = true; } };
  const paint = (r) => { g.drawImage(im, 0, 0); L.forEach(area); if (r) { g.fillStyle = 'rgba(156,78,27,.35)'; g.strokeStyle = '#9C4E1B'; g.lineWidth = Math.max(2, cv.width / 300); g.fillRect(r.x, r.y, r.w, r.h); g.strokeRect(r.x, r.y, r.w, r.h); } }; paint();
  const at = (e) => { const b = cv.getBoundingClientRect(); return [Math.max(0, Math.min(cv.width, ((e.clientX - b.left) / b.width) * cv.width)), Math.max(0, Math.min(cv.height, ((e.clientY - b.top) / b.height) * cv.height))]; }, rect = ([x, y]) => ({ x: Math.min(a[0], x), y: Math.min(a[1], y), w: Math.abs(x - a[0]), h: Math.abs(y - a[1]) });
  cv.addEventListener('pointerdown', (e) => { a = at(e); cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (a) paint(rect(at(e))); }); cv.addEventListener('pointerup', (e) => { if (!a) return; const r = rect(at(e)); a = null; if (r.w > 8 && r.h > 8) L.push(r); paint(); }); cv.addEventListener('pointercancel', () => { a = null; paint(); });
  const d = dialog('遮住門牌、人臉和文件', [h('p', {}, '在照片上拖出方塊，那一塊就會變成馬賽克。儲存後會蓋掉原本的照片，不能還原。'), cv, h('p', { className: 'acts' }, btn('儲存', async () => { if (!L.length) return d.close(); const x = await pack(cv), r = await call(`photos/${p.id}/image?w=${x.w}&h=${x.h}`, x.body, true); d.close(); site(r, '已遮蔽'); after(r.photo); }), btn('復原上一個', () => { L.pop(); paint(); }, 'line'))], 'wide');
}
/** 單張照片的設定。change(新照片或 null) 會在有變動時呼叫 */
export function photoDialog(p, change, { kinds, rooms, cover, setCover } = {}) {
  const alt = h('input', { value: p.alt || '', maxLength: 60, placeholder: '例如：漏水處理好後重新油漆' }), k = kinds && sel('kind', Object.entries(kinds), p.kind), r = rooms && sel('room', rooms.includes(p.room) ? rooms : [p.room, ...rooms], p.room);
  const save = async (b, t) => { const x = await call(`photos/${p.id}`, b); site(x, t); d.close(); change({ ...p, ...x.photo, sm: p.sm }); };
  const d = dialog('這張照片', [thumb(p, { className: 'pv' }), lab('照片說明（會顯示在照片下面，也讓看不到圖的人知道內容）', alt), k && h('div', { className: 'fg' }, lab('階段', k), lab('空間', r)),
    h('p', { className: 'acts' }, btn('儲存', () => save({ alt: alt.value, ...(k ? { kind: k.value, room: r.value } : {}) }, '已儲存')), btn('遮住門牌或人臉', async () => { await mask(p, (n) => { d.close(); change(n); }); }, 'line')),
    kinds && h('p', { className: 'acts' }, btn('往前移', () => save({ move: -1 }, '已往前移'), 'line sm'), btn('往後移', () => save({ move: 1 }, '已往後移'), 'line sm'), setCover && p.kind === 'after' && btn(cover === p.id ? '已是封面' : '設為封面', async () => { await setCover(p.id); d.close(); }, 'line sm')),
    h('p', { className: 'acts' }, confirm2('刪除這張', '再按一次就刪除，不能復原', async () => { const x = await call(`photos/${p.id}`, { delete: true }); site(x, '已刪除'); d.close(); change(null); }))]);
  return d;
}
/** 只放一張的位置：筆記、屋主的話、首頁圖片 */
export function single(owner, get, set, { empty, name = '照片', demo } = {}) {
  const wrap = h('div', { className: 'one1' }), draw1 = () => { const p = get(), pick = picker(run(async ([f]) => { wrap.classList.add('busy'); try { const [n] = await upload([f], owner); if (n) { set(n); draw1(); } } finally { wrap.classList.remove('busy'); } }), false);
    wrap.replaceChildren(...[p ? h('button', { type: 'button', className: 'pbtn', 'aria-label': `${name}的設定`, onclick: () => photoDialog(p, (n) => { set(n); draw1(); }) }, thumb(p)) : demo ? h('span', { className: 'pbtn demo' }, h('img', { src: demo, alt: '', loading: 'lazy' }), h('i', {}, '示意圖')) : h('span', { className: 'pbtn none' }, empty || '還沒有照片'), can('editor') && h('label', { className: 'btn line sm' }, pick, p ? '換一張' : demo ? '換成我的照片' : '放照片')].filter(Boolean)); }; draw1(); return wrap;
}
export { S };
