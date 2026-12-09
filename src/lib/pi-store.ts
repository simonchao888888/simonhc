// 收藏與比較清單（只存在使用者自己的瀏覽器 localStorage，不上傳）
const FK = 'pi5-fav', CK = 'pi5-cmp';
const read = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 無痕模式等情況略過 */ } };
export const favs = () => read(FK);
export const favCount = () => favs().length;
export const isFav = (id: string) => favs().includes(id);
export function toggleFav(id: string) { const f = favs(); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); write(FK, f); dispatchEvent(new Event('pi:fav')); return i < 0; }
export const cmps = () => read(CK).slice(0, 4);
export function toggleCmp(id: string) { const c = cmps(); const i = c.indexOf(id); if (i >= 0) c.splice(i, 1); else { if (c.length >= 4) return { ok: false, list: c }; c.push(id); } write(CK, c); dispatchEvent(new Event('pi:cmp')); return { ok: true, list: c }; }
export function setCmp(list: string[]) { write(CK, list.slice(0, 4)); dispatchEvent(new Event('pi:cmp')); }
