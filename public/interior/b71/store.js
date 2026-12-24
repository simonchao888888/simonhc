// 專案只存在這個瀏覽器的 IndexedDB；無法使用時退回記憶體
const mem = { projects: new Map(), files: new Map(), versions: new Map() }; let dbp, ok = true;
const open = () => (dbp ||= new Promise((res) => { try { const o = indexedDB.open('shc50', 1); o.onupgradeneeded = () => { for (const s of ['projects', 'files', 'versions']) o.result.createObjectStore(s); }; o.onsuccess = () => res(o.result); o.onerror = o.onblocked = () => { ok = false; res(null); }; } catch { ok = false; res(null); } }));
const run = async (s, mode, f, m) => { const d = await open(); if (!d) return m(mem[s]); return new Promise((res, rej) => { const t = d.transaction(s, mode), r = f(t.objectStore(s)); t.oncomplete = () => res(r.result); t.onerror = t.onabort = () => rej(t.error || new Error('儲存空間不足')); }); };
export const persistent = async () => { await open(); return ok; };
export const get = (s, k) => run(s, 'readonly', (o) => o.get(k), (m) => m.get(k));
export const put = (s, k, v) => run(s, 'readwrite', (o) => o.put(v, k), (m) => { m.set(k, v); });
export const del = (s, k) => run(s, 'readwrite', (o) => o.delete(k), (m) => { m.delete(k); });
export const clear = (s) => run(s, 'readwrite', (o) => o.clear(), (m) => { m.clear(); });
export const all = (s) => run(s, 'readonly', (o) => o.getAll(), (m) => [...m.values()]);
export const blobUrl = (b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
export const urlBlob = (u) => { const [h, d] = u.split(','), s = atob(d), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: h.slice(5, h.indexOf(';')) }); };
