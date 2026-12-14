// 統一版本設定：所有頁面的版本號、建置時間與原始碼 commit 都由此讀取。
// __BUILD_TIME__／__SOURCE_COMMIT__ 由 vite.config.ts 在建置時注入（scripts/build.mjs 會讓前端與預渲染使用同一個值）。
declare const __BUILD_TIME__: string;
declare const __SOURCE_COMMIT__: string;

export const VERSION = 'V4.2';
export const VERSION_NAME = '優勢玩家經典案例與德州牌局復刻';
export const BUILD_TIME: string = typeof __BUILD_TIME__ === 'string' ? __BUILD_TIME__ : '';
export const SOURCE_COMMIT: string = typeof __SOURCE_COMMIT__ === 'string' ? __SOURCE_COMMIT__ : '';
export const REPO_URL = 'https://github.com/simonchao888888/simonhc';

/** 以台北時間（UTC+8）格式化，不依賴執行環境的時區設定，確保預渲染與瀏覽器輸出相同。 */
export function taipei(iso: string, withTime = true) {
  if (!iso) return '開發版';
  const d = new Date(Date.parse(iso) + 8 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  const day = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  return withTime ? `${day} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}（台北）` : day;
}
export const buildLabel = () => `${VERSION}・建置 ${taipei(BUILD_TIME)}${SOURCE_COMMIT ? `・原始碼 ${SOURCE_COMMIT.slice(0, 7)}` : ''}`;
