// 瀏覽器實測共用的網路設定：正式站（Cloudflare 免費方案）每天只有 10 萬次請求，日誌每天 0.5 GB。
// Playwright 一開攔截就會停用瀏覽器快取，每開一頁都重新下載全部 JS／CSS／圖片：2026-12-24 每跑一次約 4,140 次請求，一個早上就把額度用完。
// 做法：同一個檔案整次測試只向正式站拿一次；統計 API 在本機回覆，不打正式站；其他網站一律擋掉（不把測試點擊送進統計或名單）。
const files = new Map();
export const net = { sent: 0, saved: 0 };
export async function limitNet(ctx, origin) {
  await ctx.route(() => true, async (route) => {
    const q = route.request(), u = new URL(q.url());
    if (!u.protocol.startsWith('http')) return route.continue();
    if (u.origin !== origin) return route.abort();
    if (/^\/api\/(stats|event|hit)$/.test(u.pathname)) { net.saved++; return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"e2e"}' }); }
    if (q.method() !== 'GET' || q.resourceType() === 'document') { net.sent++; return route.continue(); }
    const key = u.origin + u.pathname; // 正式站快取也忽略查詢字串
    if (files.has(key)) net.saved++;
    else {
      net.sent++;
      files.set(key, route.fetch().then(async (r) => {
        const { 'content-encoding': _e, 'content-length': _l, ...headers } = r.headers(); // body 已解壓縮
        return { status: r.status(), headers, body: await r.body() };
      }).catch(() => null));
    }
    const f = await files.get(key);
    if (!f || f.status !== 200) files.delete(key); // 失敗的不留，下次重抓
    // 換頁時瀏覽器可能已取消這個請求，忽略即可
    return (f ? route.fulfill(f) : route.abort()).catch(() => {});
  });
}
