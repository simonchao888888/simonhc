// 本地 Demo 儲存：只存非敏感資料（模擬登入名稱、收藏、學習進度、訂閱 Email）。
// localStorage 可能不可用（隱私模式、沙盒），所有讀寫都包在 try/catch，失敗時退回記憶體。
import { useSyncExternalStore } from 'react';

export interface State {
  theme: 'dark' | 'light';
  user: { name: string; plan: 'free' | 'plus' | 'pro'; role: 'member' | 'admin' } | null;
  bookmarks: string[];
  progress: Record<string, { done: boolean; score?: number; at: string }>;
  newsletter: { email: string; topics: string[]; at: string }[];
  ageOk: boolean;
  adminEdits: { at: string; what: string }[];
}
const KEY = 'odds-insight:v2';
const initial: State = { theme: 'dark', user: null, bookmarks: [], progress: {}, newsletter: [], ageOk: false, adminEdits: [] };

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...initial, ...JSON.parse(raw) };
  } catch { /* storage unavailable */ }
  try {
    const t = document.documentElement.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return { ...initial, theme: t };
  } catch { /* ignore */ }
  return initial;
}

let state: State = load();
const subs = new Set<() => void>();
export const getState = () => state;
export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* memory only */ }
  subs.forEach((f) => f());
}
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => sel(state));
}
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const toggleBookmark = (id: string) => setState((s) => ({ bookmarks: s.bookmarks.includes(id) ? s.bookmarks.filter((b) => b !== id) : [...s.bookmarks, id] }));
