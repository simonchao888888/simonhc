import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// SINGLE=1 builds one self-contained HTML file (used for the hosted preview).
// Without it, a normal multi-asset build is produced for regular hosting.
const single = process.env.SINGLE === '1';

export default defineConfig({
  plugins: [react(), tailwindcss(), ...(single ? [viteSingleFile()] : [])],
  base: './',
  build: { outDir: single ? 'dist-single' : 'dist', chunkSizeWarningLimit: 2000 },
  test: { include: ['src/**/*.test.ts'] },
});
