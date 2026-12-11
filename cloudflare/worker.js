// simonhc.com 的 Cloudflare Worker：直接讀 GitHub gh-pages 分支（由 deploy.yml 每次更新後自動產生）的檔案回給訪客。
// 網站更新流程：main 有新 commit → deploy.yml 建置並推到 gh-pages → 這個 Worker 5 分鐘內讀到新版本。
const ORIGIN = 'https://raw.githubusercontent.com/simonchao888888/simonhc/gh-pages';
const MIRROR = 'https://cdn.jsdelivr.net/gh/simonchao888888/simonhc@gh-pages';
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
const CLICK = new Set(['facebook', 'instagram', 'youtube', 'threads', 'line', 'email', 'share', 'feedback', 'leju',
  // 被動收入研究所（/passive-income/）轉換事件
  'pi_quiz', 'pi_line', 'pi_compare', 'pi_fire', 'pi_sim', 'pi_view', 'pi_want_report', 'pi_want_course', 'pi_want_consult', 'pi_search', 'pi_newsletter',
  // V6 事件（需在 Cloudflare 後台重新部署 worker 後生效）
  'pi_cat_view', 'pi_search_empty', 'pi_calc', 'pi_fav', 'pi_return', 'pi_activation_req', 'pi_case_submit', 'pi_form', 'pi_pay_intent', 'pi_pay_299', 'pi_pay_699', 'pi_million', 'pi_goal', 'pi_scale', 'pi_dash', 'pi_assetmap', 'pi_market',
  // V7 跨品牌事件（brand_switch、calculator_complete；其他標準名稱由 pi-track.js 對應到上列既有名稱）
  'brand_switch', 'calculator_complete']);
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


// ===== 每小時新聞快訊（Cron Trigger）=====
// GitHub 的排程常延遲，改由 Cloudflare 每小時抓 Google 新聞 RSS 標題，篩選後存進 D1。
// 免費方案每次執行 CPU 上限 10 毫秒：這裡只做抓取、擷取標題、分類（便宜的字串處理）；
// 「同一事件合併」比較耗運算，交給新聞頁在讀者瀏覽器做。規則與 scripts/fetch_news.py 相同。
// Google 新聞會擋 Cloudflare 的請求（429/503），改用新聞網站自己的 RSS＋Bing 新聞關鍵字搜尋
const NEWS_FEEDS = [
  ['https://feeds.feedburner.com/ettoday/house', 'ETtoday房產雲'],
  ['https://feeds.feedburner.com/ettoday/finance', 'ETtoday財經'],
  ['https://feeds.feedburner.com/rsscna/finance', '中央社'],
  ['https://feeds.feedburner.com/rsscna/local', '中央社'],
  ['https://news.ltn.com.tw/rss/business.xml', '自由財經'],
  ['https://news.ltn.com.tw/rss/local.xml', '自由時報'],
];
const NEWS_BING = ['新竹 房市', '竹北 房價', '新竹 預售屋', '房貸 利率', '青安 貸款', '央行 房市'];
const N_HC = /新竹|竹北|竹科|竹東|湖口|新豐|寶山|關埔|芎林|竹縣|竹市|頭前溪|台元|臺元|高鐵特區|縣治|巨城|竹苗|桃竹|二重埔|香山/;
const N_POLICY = /央行|理監事|信用管制|限貸|青安|新青安|房貸|首購|囤房稅|房屋稅|地價稅|平均地權|房地合一|實價登錄|內政部|金管會|升息|降息|利率|預售屋合約|銀行.*(放款|撥款)|社會住宅|包租代管|打炒房|建築貸款|撥款|申貸|核貸|貸款成數|購屋成本/;
const N_HOUSING = /房市|房價|房貸|房屋|房地|房產|購屋|買房|囤房|青安|地價|平均地權|實價登錄|建商|建案|住宅|不動產|預售|中古屋|租屋|社宅/;
const N_MARKET = /房市|房價|預售|中古屋|建商|成交量|買氣|購屋|房產|不動產|住宅/;
const N_OVERSEAS = /美國|美房|聯準會|Fed|韓國|日本|東京|中國|大陸|香港|加拿大|澳洲|英國|倫敦|新加坡|越南|泰國|杜拜|惠譽|穆迪|歐洲|德國|冰島|紐西蘭|法國|義大利|西班牙|荷蘭|瑞士|瑞典|挪威|丹麥|芬蘭|愛爾蘭|葡萄牙|奧地利|比利時|俄羅斯|印度|馬來西亞|菲律賓|印尼|柬埔寨|墨西哥|巴西|海外|國外|全球/;
const N_OTHER = /台北|臺北|北市|新北|桃園|台中|臺中|台南|臺南|高雄|基隆|宜蘭|苗栗|彰化|雲林|嘉義|屏東|花蓮|台東|臺東|澎湖|金門|汐止|淡水|三重|板橋|林口|北士科|士林|內湖|南港|信義區|大安|沙鹿|清水|雙屯|大園|龍潭|中壢|青埔|萬大線|捷運[^\s]{0,4}線|六都|五都|雙北|北北基/;

function newsClass(t) {
  const hc = N_HC.test(t.replace(/不是.{0,4}新竹|雙北新竹以外/g, ''));
  if (N_OVERSEAS.test(t) && !hc) return null;
  if (N_OTHER.test(t) && !hc) return null;
  if (hc && (N_MARKET.test(t) || N_HOUSING.test(t) || /重劃|都更|捷運|輕軌|生活圈|交通建設|[0-9一二三四]房|大樓|透天|公寓|華廈|新案|推案|成交|單價|總價|每坪/.test(t))) return ['hsinchu', '新竹房市'];
  if (N_POLICY.test(t) && N_HOUSING.test(t)) return ['national', /央行|理監事|信用管制|限貸|升息|降息/.test(t) ? '央行' : t.includes('青安') ? '青安貸款'
    : /稅|平均地權|房地合一|實價登錄|內政部|合約/.test(t) ? '稅制與法規' : '房貸利率'];
  return null;
}
const unx = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
const between = (s, a, b, from = 0) => { const i = s.indexOf(a, from); if (i < 0) return ''; const j = s.indexOf(b, i + a.length); return j < 0 ? '' : s.slice(i + a.length, j); };

function parseRss(xml, defSource) {
  const out = [];
  let i = 0;
  while ((i = xml.indexOf('<item>', i)) >= 0) {
    const j = xml.indexOf('</item>', i);
    if (j < 0) break;
    const it = xml.slice(i, j);
    i = j;
    let title = unx(between(it, '<title>', '</title>'));
    let link = unx(between(it, '<link>', '</link>'));
    const m = link.indexOf('apiclick.aspx') > 0 && /[?&]url=([^&]+)/.exec(link);
    if (m) { try { link = decodeURIComponent(m[1]); } catch (e) {} }
    const srcTag = between(it, '<source', '</source>');
    const source = unx(srcTag ? srcTag.slice(srcTag.indexOf('>') + 1) : between(it, '<News:Source>', '</News:Source>')) || defSource || '';
    const ts = Date.parse(between(it, '<pubDate>', '</pubDate>'));
    if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
    if (title && link && ts) out.push({ title, link, source, ts });
  }
  return out;
}

async function newsTables(env) {
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS news (link TEXT PRIMARY KEY, title TEXT NOT NULL, source TEXT, ts INTEGER NOT NULL, scope TEXT NOT NULL, topic TEXT)'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS news_ts ON news (ts)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS news_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, fetched INTEGER, kept INTEGER, added INTEGER, errors INTEGER)'),
  ]);
  try { await env.DB.prepare('ALTER TABLE news_runs ADD COLUMN note TEXT').run(); } catch (e) { /* 已有欄位 */ }
}

async function refreshNews(env) {
  await newsTables(env);
  const since = Date.now() - 3 * 864e5;
  const UA = { 'user-agent': 'Mozilla/5.0 (compatible; simonhc-news/1.0; +https://simonhc.com/)', 'accept-language': 'zh-TW,zh;q=0.9' };
  const codes = [];
  const get = async (u, tag) => {
    try { const r = await fetch(u, { headers: UA }); if (r.ok) return await r.text(); codes.push(tag + ':' + r.status); } catch (e) { codes.push(tag + ':x'); }
    return null;
  };
  const got = await Promise.all(NEWS_FEEDS.map(([u, src], i) => get(u, 'f' + i).then((x) => [x, src])));
  for (const q of NEWS_BING) {
    got.push([await get('https://www.bing.com/news/search?q=' + encodeURIComponent(q) + '&format=rss&setlang=zh-TW&cc=TW', 'b'), '']);
    await new Promise((r) => setTimeout(r, 300));
  }
  const seen = new Set(), rows = [];
  let fetched = 0, errors = 0;
  for (const [xml, src] of got) {
    if (!xml) { errors++; continue; }
    for (const x of parseRss(xml, src)) {
      fetched++;
      if (x.ts < since || seen.has(x.link)) continue;
      seen.add(x.link);
      const c = newsClass(x.title);
      if (c) rows.push([x.link, x.title, x.source, x.ts, c[0], c[1]]);
    }
  }
  const ins = env.DB.prepare('INSERT INTO news (link, title, source, ts, scope, topic) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(link) DO NOTHING');
  const q = rows.map((r) => ins.bind(...r));
  q.push(env.DB.prepare('DELETE FROM news WHERE ts < ?1').bind(Date.now() - 14 * 864e5));
  const res = await env.DB.batch(q);
  const added = res.slice(0, rows.length).reduce((n, r) => n + (r.meta?.changes || 0), 0);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO news_runs (at, fetched, kept, added, errors, note) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(taipei().slice(0, 16).replace('T', ' '), fetched, rows.length, added, errors, codes.join(',') || null),
    env.DB.prepare('DELETE FROM news_runs WHERE id < (SELECT MAX(id) - 200 FROM news_runs)'),
  ]);
  return { fetched, kept: rows.length, added, errors };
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
  // ---- Simon 現金流研究週報：雙重確認訂閱（資料表見 cloudflare/newsletter.sql）----
  // 寄信需要 RESEND_API_KEY 與 NEWSLETTER_FROM（wrangler secret）；未設定時只保存申請、回 mail:'not_configured'，不假裝已寄出。
  if (url.pathname === '/api/subscribe' && request.method === 'POST') {
    if (await limited(ctx, url.origin, 'nl/' + (await ipHash(request, day)) + '/' + t.slice(0, 13), 5, 3600)) return json({ ok: false, error: 'rate-limited' }, 429);
    let b; try { b = await request.json(); } catch { return json({ ok: false, error: 'bad-json' }, 400); }
    const email = String(b.email || '').trim().toLowerCase();
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || email.length > 254) return json({ ok: false, error: 'invalid-email' }, 400);
    if (b.consent !== true) return json({ ok: false, error: 'consent-required' }, 400);
    const token = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const prev = await env.DB.prepare('SELECT status FROM nl_subscribers WHERE email = ?1').bind(email).first();
    if (prev?.status === 'confirmed') return json({ ok: true, mail: 'already' });
    await env.DB.prepare('INSERT INTO nl_subscribers (email, status, token, consent_at, src) VALUES (?1, \'pending\', ?2, ?3, ?4) ON CONFLICT(email) DO UPDATE SET status = \'pending\', token = ?2, consent_at = ?3, src = ?4').bind(email, token, t, cleanPath(b.src) || null).run();
    let mail = 'not_configured';
    if (env.RESEND_API_KEY && env.NEWSLETTER_FROM) {
      const link = `${url.origin}/api/subscribe/confirm?token=${token}`;
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: env.NEWSLETTER_FROM, to: email, subject: '請確認訂閱 Simon 現金流研究週報', html: `<p>請點下方連結完成訂閱（7 天內有效）：</p><p><a href="${link}">確認訂閱</a></p><p>如果不是你本人申請，請忽略這封信。</p>` }) }).catch(() => null);
      mail = r && r.ok ? 'sent' : 'failed';
      await env.DB.prepare('INSERT INTO nl_sends (at, email, kind, ok) VALUES (?1, ?2, \'confirm\', ?3)').bind(t, email, mail === 'sent' ? 1 : 0).run();
    }
    return json({ ok: true, mail });
  }
  if (url.pathname === '/api/subscribe/confirm' && request.method === 'GET') {
    const tok = url.searchParams.get('token') || '';
    const r = await env.DB.prepare('UPDATE nl_subscribers SET status = \'confirmed\', confirmed_at = ?2 WHERE token = ?1 AND status = \'pending\'').bind(tok, t).run();
    return Response.redirect(`${url.origin}/passive-income/newsletter/?s=${r.meta?.changes ? 'confirmed' : 'invalid'}`, 302);
  }
  if (url.pathname === '/api/unsubscribe' && (request.method === 'GET' || request.method === 'POST')) {
    const tok = url.searchParams.get('token') || '';
    const r = await env.DB.prepare('UPDATE nl_subscribers SET status = \'unsubscribed\', unsubscribed_at = ?2 WHERE token = ?1').bind(tok, t).run();
    return Response.redirect(`${url.origin}/passive-income/newsletter/?s=${r.meta?.changes ? 'unsubscribed' : 'invalid'}`, 302);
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
  if (url.pathname === '/api/news' && request.method === 'GET') {
    const key = new Request(url.origin + '/api/news#' + t.slice(0, 15));   // 邊緣快取 10 分鐘內共用
    const hit = await caches.default.match(key);
    if (hit) return hit;
    await newsTables(env);
    const items = (await env.DB.prepare('SELECT title, link, source, ts, scope, topic FROM news WHERE ts >= ?1 ORDER BY ts DESC LIMIT 400').bind(Date.now() - 10 * 864e5).all()).results;
    const runs = (await env.DB.prepare('SELECT at, fetched, kept, added, errors, note FROM news_runs ORDER BY id DESC LIMIT 24').all()).results;
    const res = json({ items, runs }, 200, 'public, max-age=300');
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
  if (url.pathname === '/api/news/probe' && request.method === 'GET') {
    const key = new Request(url.origin + '/api/news/probe#' + t.slice(0, 15));
    const hit = await caches.default.match(key);
    if (hit) return hit;
    const list = NEWS_FEEDS.map(([u, s]) => [u, s]).concat([['https://www.bing.com/news/search?q=' + encodeURIComponent('新竹 房市') + '&format=rss&setlang=zh-TW&cc=TW', 'Bing'],
      ['https://news.google.com/rss/search?q=' + encodeURIComponent('新竹 房市') + '&hl=zh-TW&gl=TW&ceid=TW:zh-Hant', 'Google']]);
    const res = await Promise.all(list.map(async ([u, s]) => {
      try { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; simonhc-news/1.0; +https://simonhc.com/)' } }); const x = r.ok ? await r.text() : ''; const items = x ? parseRss(x, s) : [];
        return { source: s, status: r.status, items: items.length, kept: items.filter((i) => newsClass(i.title)).length }; } catch (e) { return { source: s, status: 'error' }; }
    }));
    const out = json({ at: t.slice(0, 16), res }, 200, 'public, max-age=600');
    ctx.waitUntil(caches.default.put(key, out.clone()));
    return out;
  }
  if (url.pathname === '/api/news/refresh' && request.method === 'POST') {
    if (!env.ADMIN_TOKEN || request.headers.get('authorization') !== 'Bearer ' + env.ADMIN_TOKEN) return json({ error: 'forbidden' }, 403);
    return json(await refreshNews(env));
  }
  if (url.pathname === '/api/stats/reset' && request.method === 'POST') {
    if (!env.ADMIN_TOKEN || request.headers.get('authorization') !== 'Bearer ' + env.ADMIN_TOKEN) return json({ error: 'forbidden' }, 403);
    await env.DB.batch([env.DB.prepare('DELETE FROM counters'), env.DB.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('since', ?1)").bind(day)]);
    return json({ ok: true, since: day });
  }
  return json({ error: 'not-found' }, 404);
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshNews(env));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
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

    const staleKey = new Request(url.origin + '/__stale' + encodeURI(path));
    const get = (base, p) => fetch(base + encodeURI(p), { cf: { cacheTtlByStatus: { '200-299': 300, '404': 60, '400-599': 0 }, cacheEverything: true } }).catch(() => null);
    let upstream = await get(ORIGIN, path);
    let status = upstream ? upstream.status : 0;
    if (status !== 200) {
      // raw.githubusercontent 偶爾對 Cloudflare 回 404/429/5xx（例如部署切換中或限流）：先改走 jsDelivr，再退回最後一次成功的副本
      const alt = await get(MIRROR, path);
      if (alt && alt.status === 200) { upstream = alt; status = 200; }
      else {
        const stale = await cache.match(staleKey);
        if (stale) { const h = new Headers(stale.headers); h.set('x-served', 'stale'); return new Response(stale.body, { status: 200, headers: h }); }
        if (status !== 404 && (!alt || alt.status !== 404)) return new Response('網站暫時連不上資料來源，請稍後再重新整理。', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '60', 'x-upstream': String(status) } });
        status = 404;
      }
    }
    if (status !== 200) {
      upstream = (await get(ORIGIN, '/404.html')) || (await get(MIRROR, '/404.html'));
      status = 404;
      path = '/404.html';
    }
    const ext = (path.split('.').pop() || '').toLowerCase();
    const res = new Response(upstream ? upstream.body : '找不到這個頁面', {
      status,
      headers: {
        'content-type': TYPES[ext] || 'application/octet-stream',
        'cache-control': ext === 'html' ? 'public, max-age=300' : /^(avif|webp|jpg|png)$/.test(ext) ? 'public, max-age=604800' : 'public, max-age=3600',
        'x-content-type-options': 'nosniff',
      },
    });
    if (status === 200) {
      const keep = res.clone(); const h = new Headers(keep.headers); h.set('cache-control', 'public, max-age=2592000');
      ctx.waitUntil(cache.put(staleKey, new Response(keep.body, { status: 200, headers: h })));
    }
    if (status === 200) ctx.waitUntil(cache.put(key, res.clone()));
    return res;
  },
};
