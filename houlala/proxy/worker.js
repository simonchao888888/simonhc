// houlala-edit-proxy：放在 houlala.win 網域所在的 Cloudflare 帳號，綁自訂網域 edit.houlala.win
// 把所有請求轉到剪輯工具本體 houlala-editor
const ORIGIN = 'houlala-editor.simon-chao888.workers.dev';
export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.protocol === 'http:') { url.protocol = 'https:'; return Response.redirect(url.toString(), 301); }
    url.hostname = ORIGIN;
    const r = new Request(url, request);
    r.headers.set('x-hl-client-ip', request.headers.get('cf-connecting-ip') || '');
    const res = await fetch(r, { redirect: 'manual' });
    const loc = res.headers.get('location');
    if (!loc || !loc.includes(ORIGIN)) return res;
    const out = new Response(res.body, res);
    out.headers.set('location', loc.replace(ORIGIN, 'edit.houlala.win'));
    return out;
  },
};
