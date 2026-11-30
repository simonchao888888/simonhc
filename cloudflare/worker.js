// simonhc.com 的 Cloudflare Worker：直接讀 GitHub gh-pages 分支（由 deploy.yml 每次更新後自動產生）的檔案回給訪客。
// 網站更新流程：main 有新 commit → deploy.yml 建置並推到 gh-pages → 這個 Worker 5 分鐘內讀到新版本。
const ORIGIN = 'https://raw.githubusercontent.com/simonchao888888/simonhc/gh-pages';
const TYPES = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  ico: 'image/x-icon', avif: 'image/avif', woff2: 'font/woff2', woff: 'font/woff', webmanifest: 'application/manifest+json',
};

// ---- 公開造訪統計（需要綁定 D1 資料庫 DB；沒綁定時回 503，網頁會顯示「暫未取得」，不影響其他功能）----
// 資料表見 cloudflare/visits.sql。計數用單一 SQL 的 +1 更新（原子操作），同時有人造訪也不會漏算。
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|linespider|preview|headless|lighthouse|pagespeed|curl|wget|python|httpclient|axios|node-fetch|go-http|java\//i;
const SRC = new Set(['facebook', 'instagram', 'line', 'threads', 'google', 'other-search', 'other', 'direct']);
const CLICK = new Set(['facebook', 'instagram', 'youtube', 'threads', 'line', 'email', 'share', 'feedback', 'leju']);
const FB_CATS = ['房價資料錯誤', '新聞及政策補充', '重大建設補充', '社區建案補充', '生活圈資訊補充', '網站操作問題', '希望新增的功能', '其他建議'];
const NOTIFY = 'https://formsubmit.co/ajax/simonchao888@gmail.com'; // 新回饋寄信通知站長（失敗不影響儲存）
const cleanPath = (p) => (typeof p === 'string' && /^\/[\w\-./%~]*$/.test(p) && p.length < 120 ? p : '');
const taipei = (d = new Date()) => new Date(d.getTime() + 8 * 3600e3).toISOString(); // Asia/Taipei 無夏令時間
const json = (o, status = 200, cc = 'no-store') => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cc } });

async function ipHash(request, salt) {
  const ip = request.headers.get('cf-connecting-ip') || '';
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + salt)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}
// 用 Cache API 暫存的計數做限流（只存雜湊，不寫資料庫，時間到自動消失）
async function limited(ctx, origin, key, max, ttl) {
  const k = new Request(`${origin}/__rl/${key}`);
  const prev = await caches.default.match(k);
  const n = prev ? +(await prev.text()) + 1 : 1;
  ctx.waitUntil(caches.default.put(k, new Response(String(n), { headers: { 'cache-control': `max-age=${ttl}` } })));
  return n > max;
}
let ready = false;
async function ensureTables(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, cat TEXT NOT NULL, msg TEXT NOT NULL, email TEXT, page TEXT, status TEXT NOT NULL DEFAULT \'new\')'),
  ]);
  ready = true;
}
const bump = (env, k, v = 1, w = 0) => env.DB.prepare('INSERT INTO counters (k, visits, views) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET visits = visits + ?2, views = views + ?3').bind(k, v, w);

// ---- LINE Pay 線上付款（AI 短影音幼幼班 /ai-video/pay/）----
// 需要在 Cloudflare 後台 simonhc Worker → 設定 → 變數和機密 加上：
//   LINEPAY_CHANNEL_ID（文字）、LINEPAY_CHANNEL_SECRET（機密）、LINEPAY_SANDBOX = 1（測試用，正式上線時刪掉）
// 付款紀錄存在 D1（DB）的 linepay_orders 表；每筆付款成功也會寄信通知站長。
const LP = { amount: 200, cap: 20, event: 'AI 短影音生成與教學｜幼幼班 12/12（六）', page: '/ai-video/' };
let lpReady = false;
async function lpTables(env) {
  if (lpReady) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS linepay_orders (order_id TEXT PRIMARY KEY, at TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL, txn TEXT, paid_at TEXT)').run();
  lpReady = true;
}
async function lpCall(env, path, body) {
  const host = env.LINEPAY_SANDBOX ? 'https://sandbox-api-pay.line.me' : 'https://api-pay.line.me';
  const nonce = crypto.randomUUID();
  const raw = JSON.stringify(body);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.LINEPAY_CHANNEL_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(env.LINEPAY_CHANNEL_SECRET + path + raw + nonce)));
  const res = await fetch(host + path, {
    method: 'POST', body: raw,
    headers: { 'content-type': 'application/json', 'X-LINE-ChannelId': String(env.LINEPAY_CHANNEL_ID), 'X-LINE-Authorization-Nonce': nonce, 'X-LINE-Authorization': btoa(String.fromCharCode(...sig)) },
  });
  const text = await res.text();
  // transactionId 是 19 位數字，超過 JavaScript 數字精度，直接從原始文字取出
  const txn = (text.match(/"transactionId"\s*:\s*"?(\d+)/) || [])[1] || '';
  let data = {}; try { data = JSON.parse(text); } catch {}
  return { code: data.returnCode || 'http' + res.status, msg: data.returnMessage || '', info: data.info || {}, txn };
}
// LINE 官方帳號推播通知站長（Messaging API）。需要 Worker 變數：
//   LINE_NOTIFY_TOKEN（機密：Channel access token (long-lived)）、LINE_NOTIFY_TO（文字：Your user ID，U 開頭）
// 沒設定或推播失敗都不影響付款流程。
async function lineNotify(env, text) {
  if (!env.LINE_NOTIFY_TOKEN || !env.LINE_NOTIFY_TO) return;
  try {
    await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.LINE_NOTIFY_TOKEN },
      body: JSON.stringify({ to: env.LINE_NOTIFY_TO, messages: [{ type: 'text', text: text.slice(0, 4900) }] }),
    });
  } catch {}
}

async function linepay(request, env, ctx, url) {
  const back = (q) => Response.redirect(url.origin + LP.page + 'pay/?' + q, 302);
  if (!env.DB || !env.LINEPAY_CHANNEL_ID || !env.LINEPAY_CHANNEL_SECRET) {
    return url.pathname === '/api/linepay/confirm' ? back('err=off') : json({ ok: false, error: 'LINE Pay 付款尚未開通，請改用現場付款' }, 503);
  }
  await lpTables(env);
  const t = taipei();
  if (url.pathname === '/api/linepay/request' && request.method === 'POST') {
    if (await limited(ctx, url.origin, 'lp/' + (await ipHash(request, t.slice(0, 10))) + '/' + t.slice(0, 15), 5, 600)) return json({ ok: false, error: '操作太頻繁，請 10 分鐘後再試' }, 429);
    let b; try { b = await request.json(); } catch { return json({ ok: false, error: '格式錯誤' }, 400); }
    const name = String(b.name || '').trim().slice(0, 40);
    const phone = String(b.phone || '').replace(/[\s-]/g, '');
    if (name.length < 1 || !/^09\d{8}$/.test(phone)) return json({ ok: false, error: '請填寫姓名與 09 開頭的 10 碼手機號碼（要和報名表填的一樣）' }, 400);
    const paid = await env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(phone = ?1), 0) AS mine FROM linepay_orders WHERE status = 'paid'").bind(phone).first();
    if (paid.mine) return json({ ok: false, error: '這支手機號碼已經付款完成，不用重複付款囉！' }, 409);
    if (paid.n >= LP.cap) return json({ ok: false, error: '名額已滿，謝謝你的支持！' }, 409);
    const orderId = 'AIV' + t.slice(0, 10).replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
    const r = await lpCall(env, '/v3/payments/request', {
      amount: LP.amount, currency: 'TWD', orderId,
      packages: [{ id: 'aiv', amount: LP.amount, name: 'AI 短影音幼幼班', products: [{ name: LP.event + ' 場地費', quantity: 1, price: LP.amount, imageUrl: url.origin + LP.page + 'og.jpg' }] }],
      redirectUrls: { confirmUrl: url.origin + '/api/linepay/confirm', cancelUrl: url.origin + LP.page + 'pay/?cancel=1' },
    });
    if (r.code !== '0000' || !r.txn) return json({ ok: false, error: `LINE Pay 暫時無法使用（${r.code}），請稍後再試或改用現場付款` }, 502);
    await env.DB.prepare("INSERT INTO linepay_orders (order_id, at, name, phone, amount, status, txn) VALUES (?1, ?2, ?3, ?4, ?5, 'pending', ?6)").bind(orderId, t.slice(0, 19), name, phone, LP.amount, r.txn).run();
    const mobile = /Android|iPhone|iPad/i.test(request.headers.get('user-agent') || '');
    return json({ ok: true, url: (mobile && r.info.paymentUrl?.app) || r.info.paymentUrl?.web });
  }
  if (url.pathname === '/api/linepay/confirm' && request.method === 'GET') {
    const orderId = url.searchParams.get('orderId') || '', txn = url.searchParams.get('transactionId') || '';
    const o = await env.DB.prepare('SELECT * FROM linepay_orders WHERE order_id = ?1').bind(orderId).first();
    if (!o || o.txn !== txn) return back('err=order');
    if (o.status === 'paid') return Response.redirect(url.origin + LP.page + 'paid/?o=' + orderId, 302);
    const r = await lpCall(env, `/v3/payments/${txn}/confirm`, { amount: o.amount, currency: 'TWD' });
    if (r.code !== '0000') {
      await env.DB.prepare('UPDATE linepay_orders SET status = ?2 WHERE order_id = ?1').bind(orderId, 'failed:' + r.code).run();
      return back('err=' + encodeURIComponent(r.code));
    }
    await env.DB.prepare("UPDATE linepay_orders SET status = 'paid', paid_at = ?2 WHERE order_id = ?1").bind(orderId, t.slice(0, 19)).run();
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM linepay_orders WHERE status = 'paid'").first('n');
    ctx.waitUntil(lineNotify(env, `💰 LINE Pay 收款成功\n${LP.event}\n\n姓名：${o.name}\n手機：${o.phone}\n金額：$${o.amount}\n訂單：${orderId}\n時間：${t.slice(5, 16).replace('T', ' ')}\n\n已線上付款：${n} / ${LP.cap} 人`));
    ctx.waitUntil(fetch(NOTIFY, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', referer: url.origin + LP.page, origin: url.origin },
      body: JSON.stringify({ _subject: `【LINE Pay 收款】${o.name} 已付 $${o.amount}（${LP.event}）`, _template: 'table', 活動: LP.event, 姓名: o.name, 手機: o.phone, 金額: o.amount, 訂單編號: orderId, LINE_Pay交易序號: txn, 付款時間: t.slice(0, 16).replace('T', ' ') }),
    }).catch(() => {}));
    return Response.redirect(url.origin + LP.page + 'paid/?o=' + orderId, 302);
  }
  if (url.pathname === '/api/linepay/orders' && request.method === 'GET') {
    if (!env.ADMIN_TOKEN || request.headers.get('authorization') !== 'Bearer ' + env.ADMIN_TOKEN) return json({ error: 'forbidden' }, 403);
    return json({ orders: (await env.DB.prepare('SELECT * FROM linepay_orders ORDER BY at DESC').all()).results });
  }
  return json({ error: 'not-found' }, 404);
}

async function api(request, env, ctx, url) {
  if (!env.DB) return json({ error: 'stats-unavailable' }, 503);
  const t = taipei(), day = t.slice(0, 10), month = t.slice(0, 7);
  if (url.pathname === '/api/hit' && request.method === 'POST') {
    const ua = request.headers.get('user-agent') || '';
    const site = request.headers.get('sec-fetch-site');
    if (BOT.test(ua) || (site && site !== 'same-origin') || request.headers.get('purpose') === 'prefetch') return json({ ok: false, reason: 'filtered' }, 202);
    // 限流：同一 IP 每分鐘最多 30 次
    if (await limited(ctx, url.origin, 'hit/' + (await ipHash(request, day)) + '/' + t.slice(0, 16), 30, 60)) return json({ ok: false, reason: 'rate-limited' }, 429);
    let b;
    try { b = await request.json(); } catch { return json({ ok: false }, 400); }
    const v = b.v === 1 ? 1 : 0;
    const up = 'INSERT INTO counters (k, visits, views) VALUES (?1, ?2, 1) ON CONFLICT(k) DO UPDATE SET visits = visits + ?2, views = views + 1';
    const q = ['all', 'd:' + day, 'm:' + month].map((k) => env.DB.prepare(up).bind(k, v));
    const p = cleanPath(b.p);
    if (p) q.push(bump(env, `p:${month}:${p}`, v, 1));                       // 熱門頁面（瀏覽）與著陸頁（造訪）
    if (v) {
      const src = SRC.has(b.s) ? b.s : 'other';
      q.push(bump(env, `s:${day}:${src}`), bump(env, `s:${month}:${src}`));  // 來源（每次造訪算一次）
      q.push(bump(env, `r:${month}:${b.r === 1 ? 'return' : 'new'}`));       // 新訪客／回訪
    }
    await env.DB.batch(q);
    return json({ ok: true });
  }
  if (url.pathname === '/api/event' && request.method === 'POST') {
    const ua = request.headers.get('user-agent') || '';
    if (BOT.test(ua)) return json({ ok: false }, 202);
    if (await limited(ctx, url.origin, 'ev/' + (await ipHash(request, day)) + '/' + t.slice(0, 16), 20, 60)) return json({ ok: false }, 429);
    let b; try { b = await request.json(); } catch { return json({ ok: false }, 400); }
    if (!CLICK.has(b.c)) return json({ ok: false }, 400);
    await env.DB.batch([bump(env, `c:${month}:${b.c}`)]);
    return json({ ok: true });
  }
  if (url.pathname === '/api/feedback' && request.method === 'POST') {
    let b; try { b = await request.json(); } catch { return json({ ok: false, error: '格式錯誤' }, 400); }
    const ua = request.headers.get('user-agent') || '';
    // 防垃圾：機器人 UA、填了隱藏欄位、送出太快（少於 3 秒）、內容含 3 個以上網址 → 直接回成功但不儲存
    const elapsed = Date.now() - Number(b.t || 0);
    const links = ((b.msg || '').match(/https?:\/\//g) || []).length;
    if (BOT.test(ua) || b.hp || !(elapsed > 3000 && elapsed < 864e5) || links >= 3) return json({ ok: true });
    const cat = FB_CATS.includes(b.cat) ? b.cat : '';
    const msg = String(b.msg || '').trim().slice(0, 2000);
    const email = String(b.email || '').trim().slice(0, 120);
    if (!cat || msg.length < 5) return json({ ok: false, error: '請選擇分類並填寫至少 5 個字' }, 400);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'Email 格式不正確' }, 400);
    // 限流：同一 IP 10 分鐘內最多 3 則、一天最多 10 則
    const h = await ipHash(request, day);
    if (await limited(ctx, url.origin, 'fb10/' + h + '/' + t.slice(0, 15), 3, 600) || await limited(ctx, url.origin, 'fbday/' + h, 10, 86400)) return json({ ok: false, error: '送出太頻繁，請稍後再試' }, 429);
    await ensureTables(env);
    const page = cleanPath(b.page);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO feedback (at, cat, msg, email, page) VALUES (?1, ?2, ?3, ?4, ?5)').bind(t.slice(0, 19), cat, msg, email || null, page || null),
      bump(env, `f:${month}:${cat}`),
    ]);
    ctx.waitUntil(fetch(NOTIFY, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json', referer: url.origin + '/feedback/', origin: url.origin },
      body: JSON.stringify({ _subject: `【新竹房產情報站】網站建議：${cat}`, _template: 'table', 分類: cat, 內容: msg, 回覆Email: email || '（未填）', 來自頁面: page || '（未填）', 時間: t.slice(0, 16).replace('T', ' ') }),
    }).catch(() => {}));
    return json({ ok: true });
  }
  if (url.pathname === '/api/stats' && request.method === 'GET') {
    const key = new Request(url.origin + '/api/stats#' + t.slice(0, 15)); // 約 1 分鐘快取
    const hit = await caches.default.match(key);
    if (hit) return hit;
    const { results } = await env.DB.prepare('SELECT k, visits, views FROM counters WHERE k IN (?1, ?2, ?3)').bind('all', 'd:' + day, 'm:' + month).all();
    const g = (k) => results.find((r) => r.k === k) || { visits: 0, views: 0 };
    const since = await env.DB.prepare("SELECT v FROM meta WHERE k = 'since'").first('v');
    const res = json({ visits: g('all').visits, views: g('all').views, today: g('d:' + day).visits, month: g('m:' + month).visits, since, asOf: t.slice(0, 19) }, 200, 'public, max-age=60');
    ctx.waitUntil(caches.default.put(key, res.clone()));
    return res;
  }
  if (url.pathname === '/api/admin/summary' && request.method === 'GET') {
    if (!env.ADMIN_TOKEN || request.headers.get('authorization') !== 'Bearer ' + env.ADMIN_TOKEN) return json({ error: 'forbidden' }, 403);
    await ensureTables(env);
    const m = url.searchParams.get('m') || month;
    const rows = (await env.DB.prepare("SELECT k, visits, views FROM counters WHERE k LIKE ?1 OR k LIKE ?2 OR k LIKE ?3 OR k LIKE ?4 OR k LIKE ?5").bind(`s:${m}%`, `p:${m}:%`, `r:${m}:%`, `c:${m}:%`, `f:${m}:%`).all()).results;
    const fb = (await env.DB.prepare('SELECT id, at, cat, msg, email, page, status FROM feedback ORDER BY id DESC LIMIT 100').all()).results;
    return json({ month: m, rows, feedback: fb });
  }
  if (url.pathname === '/api/stats/reset' && request.method === 'POST') {
    if (!env.ADMIN_TOKEN || request.headers.get('authorization') !== 'Bearer ' + env.ADMIN_TOKEN) return json({ error: 'forbidden' }, 403);
    await env.DB.batch([env.DB.prepare('DELETE FROM counters'), env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('since', ?1)").bind(day)]);
    return json({ ok: true, since: day });
  }
  return json({ error: 'not-found' }, 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/linepay/')) {
      try { return await linepay(request, env, ctx, url); } catch (e) { return json({ ok: false, error: '系統忙碌，請稍後再試或改用現場付款' }, 503); }
    }
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env, ctx, url); } catch (e) { return json({ error: 'stats-error' }, 503); }
    }
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.toString(), 301);
    }
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { path = url.pathname; }
    if (path.endsWith('/')) path += 'index.html';
    else if (!/\.[a-z0-9]+$/i.test(path)) return Response.redirect(url.origin + url.pathname + '/' + url.search, 301);

    const cache = caches.default;
    const key = new Request(url.origin + encodeURI(path));
    const hit = await cache.match(key);
    if (hit) return hit;

    let upstream = await fetch(ORIGIN + encodeURI(path), { cf: { cacheTtl: 300, cacheEverything: true } });
    let status = upstream.status;
    if (status !== 200) {
      upstream = await fetch(ORIGIN + '/404.html', { cf: { cacheTtl: 300, cacheEverything: true } });
      status = 404;
      path = '/404.html';
    }
    const ext = (path.split('.').pop() || '').toLowerCase();
    const res = new Response(upstream.body, {
      status,
      headers: {
        'content-type': TYPES[ext] || 'application/octet-stream',
        'cache-control': ext === 'html' ? 'public, max-age=300' : /^(avif|webp|jpg|png)$/.test(ext) ? 'public, max-age=604800' : 'public, max-age=3600',
        'x-content-type-options': 'nosniff',
      },
    });
    if (status === 200) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  },
};
