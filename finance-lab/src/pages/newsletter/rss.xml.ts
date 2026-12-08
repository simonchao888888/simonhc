import type { APIRoute } from 'astro';
import { issues } from '../../lib/data';
const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
export const GET: APIRoute = ({ site }) => new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Simon 金融早報</title><link>${site}newsletter/</link><description>每日金融政策與融資知識</description><language>zh-TW</language>
${issues.slice(0, 30).map((i) => `<item><title>${esc(i.subject)}</title><link>${site}newsletter/${i.date}/</link><guid>${site}newsletter/${i.date}/</guid><pubDate>${new Date(i.date + 'T07:30:00+08:00').toUTCString()}</pubDate></item>`).join('\n')}
</channel></rss>`, { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
