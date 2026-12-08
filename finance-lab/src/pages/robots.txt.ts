import type { APIRoute } from 'astro';
export const GET: APIRoute = ({ site }) => new Response(`User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nDisallow: /newsletter/confirm/\nDisallow: /newsletter/preferences/\nDisallow: /newsletter/unsubscribe/\nSitemap: ${new URL('sitemap-index.xml', site).href}\n`, { headers: { 'content-type': 'text/plain' } });
