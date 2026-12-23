/* 專案儲存：剪輯設定存 IndexedDB、原始影片複本存瀏覽器私有檔案空間（OPFS）。全部只在這台裝置，不上傳。
   清除瀏覽器網站資料會一併刪除這些專案。 */
'use strict';
(() => {
const DB = 'houlala', STORE = 'projects';
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!('indexedDB' in self)) return rej(new Error('這個瀏覽器不支援 IndexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), st = t.objectStore(STORE); const out = fn(st); t.oncomplete = () => res(out && 'result' in out ? out.result : out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('儲存被中止（可能是空間不足）')); }); };
async function list() { const all = await tx('readonly', (s) => s.getAll()); return (all || []).filter((x) => !String(x.id).startsWith('br:')).sort((a, b) => b.updatedAt - a.updatedAt).map(({ state, ...m }) => m); }
const get = (id) => tx('readonly', (s) => s.get(id));
const put = (rec) => tx('readwrite', (s) => s.put(rec));
async function dir(pid, create) {
  if (!navigator.storage?.getDirectory) return null;
  const root = await navigator.storage.getDirectory();
  const projects = await root.getDirectoryHandle('projects', { create });
  return projects.getDirectoryHandle(pid, { create });
}
async function del(id) {
  await tx('readwrite', (s) => s.delete(id)); await tx('readwrite', (s) => s.delete(IDBKeyRange.bound(`br:${id}:`, `br:${id}:\uffff`)));
  try { const root = await navigator.storage.getDirectory(), projects = await root.getDirectoryHandle('projects'); await projects.removeEntry(id, { recursive: true }); } catch (e) {}
}
const canCopy = () => !!(navigator.storage?.getDirectory && self.FileSystemFileHandle && 'createWritable' in FileSystemFileHandle.prototype);
async function estimate() { try { const e = await navigator.storage.estimate(); return { usage: e.usage || 0, quota: e.quota || 0 }; } catch (e) { return { usage: 0, quota: 0 }; } }
// 把原始影片複製一份到專案資料夾；空間不足或不支援時回傳 { ok:false, why }
async function saveFile(pid, name, file, onProgress) {
  if (!canCopy()) return { ok: false, why: 'unsupported' };
  const { usage, quota } = await estimate();
  if (quota && usage + file.size > quota * .9) return { ok: false, why: 'quota' };
  try { await navigator.storage.persist?.(); } catch (e) {}
  const d = await dir(pid, true), fh = await d.getFileHandle(name, { create: true }), w = await fh.createWritable();
  try {
    const CH = 8 << 20;
    for (let off = 0; off < file.size; off += CH) { await w.write(await file.slice(off, Math.min(file.size, off + CH)).arrayBuffer()); onProgress && onProgress(Math.min(1, (off + CH) / file.size)); }
    await w.close(); return { ok: true };
  } catch (e) { try { await w.abort(); } catch (x) {} try { await d.removeEntry(name); } catch (x) {} return { ok: false, why: /quota/i.test(e.name + e.message) ? 'quota' : 'error', err: e }; }
}
async function loadFile(pid, name, type) {
  try { const d = await dir(pid, false), fh = await d.getFileHandle(name), f = await fh.getFile(); return new File([f], name.replace(/^\d+_/, ''), { type: type || f.type, lastModified: f.lastModified }); } catch (e) { return null; }
}
// 素材（圖片、短影片）：優先放私有檔案空間；不支援的瀏覽器（例如部分 Safari）改存 IndexedDB，太大的就不存
async function saveBlob(pid, name, blob) { if (canCopy()) return (await saveFile(pid, name, blob)).ok; if (blob.size > 60e6) return false; try { await put({ id: `br:${pid}:${name}`, buf: await blob.arrayBuffer(), type: blob.type, updatedAt: 0 }); return true; } catch (e) { return false; } }
async function loadBlob(pid, name, type) { const f = await loadFile(pid, name, type); if (f) return f; const r = await get(`br:${pid}:${name}`); return r ? new Blob([r.buf], { type: r.type || type }) : null; }
self.HLP = { list, get, put, del, saveFile, loadFile, saveBlob, loadBlob, estimate, canCopy };
})();
