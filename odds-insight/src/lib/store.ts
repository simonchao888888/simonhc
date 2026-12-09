// 本地 Demo 儲存：只存非敏感資料（模擬登入名稱、收藏、學習進度、訂閱 Email）。
// 預渲染的 HTML 以「初始狀態」產生；瀏覽器在 hydrate 完成後才讀取 localStorage，避免畫面不一致。
// localStorage 可能不可用（隱私模式、沙盒），所有讀寫都包在 try/catch，失敗時退回記憶體。
import { useSyncExternalStore } from 'react';

export interface State {
  ready: boolean;
  theme: 'dark' | 'light';
  user: { name: string; plan: 'free' | 'plus' | 'pro'; role: 'member' | 'admin' } | null;
  bookmarks: string[];
  progress: Record<string, { done: boolean; score?: number; at: string }>;
  newsletter: { email: string; topics: string[]; at: string }[];
  ageOk: boolean;
  adminEdits: { at: string; what: string }[];
}
const KEY = 'odds-insight:v2';
const initial: State = { ready: false, theme: 'dark', user: null, bookmarks: [], progress: {}, newsletter: [], ageOk: false, adminEdits: [] };

function load(): State {
  let s: State = { ...initial, ready: true };
  try {
    const t = document.documentElement.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') s.theme = t;
  } catch { /* ignore */ }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) s = { ...s, ...JSON.parse(raw), ready: true };
  } catch { /* storage unavailable */ }
  return s;
}

let state: State = initial;
const subs = new Set<() => void>();
export const getState = () => state;
export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
  if (state.ready) {
    try { const { ready: _r, ...rest } = state; localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* memory only */ }
  }
  subs.forEach((f) => f());
}
/** Call once after hydration. */
export function hydrateStore() { if (!state.ready) { state = load(); subs.forEach((f) => f()); } }
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => sel(state), () => sel(initial));
}
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const toggleBookmark = (id: string) => setState((s) => ({ bookmarks: s.bookmarks.includes(id) ? s.bookmarks.filter((b) => b !== id) : [...s.bookmarks, id] }));
