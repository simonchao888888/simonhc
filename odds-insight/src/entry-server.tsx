// 預渲染入口：在 Node 中把每個路由渲染成靜態 HTML（scripts/prerender.mjs 使用）
import { renderToString } from 'react-dom/server';
import App from './App';
import { setServerPath, seoSink, jsonLd, canonical, fullTitle, OG_IMAGE, isIndexable, type Seo } from './lib/router';

export { allPaths } from './lib/paths';
export { evidenceExport } from './data/evidence-export';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function render(path: string): { html: string; head: string; seo: Seo; indexable: boolean } {
  setServerPath(path);
  seoSink.current = null;
  const html = renderToString(<App />);
  const seo: Seo = seoSink.current ?? { title: '勝算研究室', description: '', path };
  const indexable = isIndexable(seo) && path !== '/404';
  const t = esc(fullTitle(seo.title)), d = esc(seo.description), c = canonical(seo.path);
  const head = [
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<meta name="robots" content="${indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow'}" />`,
    `<link rel="canonical" href="${c}" />`,
    `<meta property="og:site_name" content="勝算研究室 ODDS INSIGHT" />`,
    `<meta property="og:locale" content="zh_TW" />`,
    `<meta property="og:type" content="${seo.type === 'Article' ? 'article' : 'website'}" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${c}" />`,
    `<meta property="og:image" content="${seo.image ?? OG_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="勝算研究室 ODDS INSIGHT｜看懂勝算，更要看懂風險" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${t}" /><meta name="twitter:description" content="${d}" />`,
    seo.type === 'Article' ? `<meta property="article:modified_time" content="${seo.modified ?? '2026-12-09'}" />` : '',
    `<script type="application/ld+json" id="ld-json">${JSON.stringify(jsonLd(seo)).replace(/</g, '\\u003c')}</script>`,
  ].filter(Boolean).join('\n    ');
  return { html, head, seo, indexable };
}
