// 正式建置：前端與預渲染共用同一個建置時間與原始碼 commit，避免 hydration 不一致。
// 用法：OI_COMMIT=<原始碼 commit> npm run build
import { execSync } from 'node:child_process';
const env = { ...process.env, OI_BUILD_TIME: process.env.OI_BUILD_TIME ?? new Date().toISOString() };
const run = (c) => { console.log(`\n$ ${c}`); execSync(c, { stdio: 'inherit', env }); };
run('npx tsc --noEmit');
run('npx vite-node scripts/gen-precomputed.ts');
run('npx vite build');
run('npx vite build --ssr src/entry-server.tsx');
run('node scripts/prerender.mjs');
console.log(`\n建置完成：${env.OI_BUILD_TIME}${env.OI_COMMIT ? `（原始碼 ${env.OI_COMMIT}）` : ''}`);
