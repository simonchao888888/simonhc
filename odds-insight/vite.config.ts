import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 三種建置：
//   npm run build          → dist/：正式網站（base /odds/），再由 scripts/prerender.mjs 產生每頁靜態 HTML
//   SINGLE=1 npx vite build → dist-single/index.html：單檔預覽（hash 路由，可放在 Claude Artifact）
//   vite build --ssr        → dist-ssr/：預渲染用的 Node 端程式
const single = process.env.SINGLE === '1';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), ...(single ? [viteSingleFile()] : [])],
  base: single ? './' : '/odds/',
  define: {
    __BUILD_TIME__: JSON.stringify(process.env.OI_BUILD_TIME ?? new Date().toISOString()),
    __SOURCE_COMMIT__: JSON.stringify(process.env.OI_COMMIT ?? ''),
  },
  build: isSsrBuild
    ? { outDir: 'dist-ssr', emptyOutDir: true }
    : { outDir: single ? 'dist-single' : 'dist', chunkSizeWarningLimit: 2000, emptyOutDir: true },
  test: { include: ['src/**/*.test.ts'] },
}));
