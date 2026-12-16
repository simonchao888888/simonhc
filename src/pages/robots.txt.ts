import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\nDisallow: /houlala-preview/\nSitemap: ${new URL('sitemap-index.xml', site).href}\nSitemap: ${new URL('risk-map/sitemap.xml', site).href}\nSitemap: ${new URL('odds/sitemap.xml', site).href}\n`, { headers: { 'Content-Type': 'text/plain' } });
