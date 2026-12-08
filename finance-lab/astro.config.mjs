import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// 正式網址 finance.simonhc.com（DNS 由站長設定後生效）；預覽或測試環境用 SITE_URL 覆寫
export default defineConfig({
  site: process.env.SITE_URL || 'https://finance.simonhc.com',
  trailingSlash: 'always',
  build: { format: 'directory', assets: 'assets' },
  // 管理後台、訂閱流程頁、偏好設定等不送搜尋引擎
  integrations: [sitemap({ filter: (p) => !/\/(admin|newsletter\/(confirm|preferences|unsubscribe|thanks))\//.test(p) })],
});
