// 讀取 dist/index.html 樣板，為每個路由寫出 dist/<path>/index.html（含完整內容與 SEO head）、
// 並產生 sitemap.xml（只列可索引的已發布頁面）。
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const DIST = 'dist';
const { render, allPaths } = await import(pathToFileURL(join(process.cwd(), 'dist-ssr', 'entry-server.js')).href);
const tpl = readFileSync(join(DIST, 'index.html'), 'utf8')
  .replace(/<title>[\s\S]*?<\/title>/, '')
  .replace(/<meta name="(description|robots)"[^>]*>/g, '');

const SITE = 'https://simonhc.com/odds';
const index = [];
let n = 0;
for (const p of allPaths()) {
  const { html, head, indexable, seo } = render(p);
  const page = tpl
    .replace('<!--head-->', head)
    .replace(/<div id="root">[\s\S]*?<!--\/fallback-->/, `<div id="root" data-ssr>${html}`);
  if (!page.includes('data-ssr')) throw new Error('樣板缺少 root 標記');
  const out = p === '/' ? join(DIST, 'index.html') : join(DIST, p, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page);
  if (indexable) index.push({ loc: p === '/' ? `${SITE}/` : `${SITE}${p}/`, mod: seo.modified ?? '2026-12-09' });
  n++;
}
writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${index.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.mod}</lastmod></url>`).join('\n')}\n</urlset>\n`);
rmSync('dist-ssr', { recursive: true, force: true });
console.log(`預渲染 ${n} 頁，sitemap 收錄 ${index.length} 頁`);
