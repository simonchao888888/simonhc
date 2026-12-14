// 收入大全搜尋：中文、英文、縮寫、同義詞共用同一份比對邏輯（library 頁與 tests/search.test.mjs 共用）
export const norm = (s) => String(s || '').toLowerCase().replace(/[\s\-_/／（）()]+/g, '');
export function terms(q, syn) {
  const t = new Set(); const n = norm(q); if (!n) return t; t.add(n);
  for (const s of syn) if (s.keys.some((k) => n === norm(k) || (norm(k).length >= 3 && n.includes(norm(k))))) { if (s.terms.includes('')) return new Set(); s.terms.forEach((x) => t.add(norm(x))); }
  return t;
}
export const hayOf = (x, catName = {}, nature = {}) => norm(x.name + x.en + (catName[x.cat] || '') + x.sum + (nature[x.nature] || '') + (x.alias || ''));
export const matches = (x, T, catName, nature) => { if (!T.size) return true; const h = hayOf(x, catName, nature); return [...T].some((t) => h.includes(t)); };
