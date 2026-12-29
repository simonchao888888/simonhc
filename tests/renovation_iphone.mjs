// 老屋價值再造：iPhone 模擬器的 Safari 實測。用 simctl 開網址，頁面裡的測試程式一頁接一頁做完並回報（GitHub 主機的 safaridriver 連不到模擬器裡的 Safari）。
// 測試程式只由這支本機伺服器在回應時加上，不會寫進網站檔案；不需要後端，也不會送出任何資料。
// 模擬器用的是電腦的處理器，也沒有真的手指（拖曳用模擬事件），不可當成真機測試結果。
// 執行：node tests/renovation_iphone.mjs <DIR> <LINE_DIR>（建置方式見 renovation_browsers.mjs；SHOT=資料夾 會存截圖並拼成 iphone.jpg；NOSIM=1 不開模擬器，自己用瀏覽器開印出來的網址）
import http from 'node:http'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { readFileSync, existsSync, statSync, readdirSync, mkdirSync } from 'node:fs';
const [, , DIR, LINE] = process.argv, OUT = process.env.SHOT, R = new Map(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (n, c, info = '') => { R.set(n, !!c && R.get(n) !== false); /* 開網址重試時，前幾項會再跑一次，同一項只算一次 */ console.log(c ? 'PASS' : 'FAIL', n, c ? '' : JSON.stringify(info)); if (!c && process.env.GITHUB_ACTIONS) console.log(`::warning title=iphone::${n} ${JSON.stringify(info).slice(0, 300)}`); };
const walk = (d, p = '') => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), p + e.name + '/') : e.name === 'index.html' ? [p] : [])), PAGES = walk(path.join(DIR, 'renovation')).filter((p) => !p.startsWith('admin'));

// ---- 在頁面裡執行。進度放在 sessionStorage 的 __s；換到另一個埠（LINE 版）時用網址帶過去
const inPage = async (PAGES, LINE) => {
  const s = new URLSearchParams(location.search).get('__s') || sessionStorage.getItem('__s'), B = '/renovation/', BAD = /\bnull\b|undefined|\bNaN\b|\[object/; if (!s) return;
  const post = (u, o) => fetch(u, { method: 'POST', body: JSON.stringify(o) }).catch(() => {}), ok = (n, c, info) => post('/__r', { n, c: !!c, info }), shot = (n) => post('/__shot', { n }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  addEventListener('error', (e) => ok('頁面程式錯誤', false, `${location.pathname} ${e.message}`)); addEventListener('unhandledrejection', (e) => ok('頁面程式錯誤', false, `${location.pathname} ${e.reason}`));
  const $ = (q) => document.querySelector(q), next = (n, url) => { sessionStorage.setItem('__s', n); if (url) location.href = url; }, until = async (f, n = 60) => { for (let i = 0; i < n; i++) { try { if (f()) return true; } catch { /* 還沒出現 */ } await wait(150); } return false; };
  const quiz = async () => { const k = async (t) => { const f = () => [...document.querySelectorAll('#q-o button')].find((b) => b.textContent.includes(t)); await until(f); f().click(); await wait(120); }, n = async () => { $('#q-next').click(); await wait(120); }; await k('公寓'); await k('漏水'); await n(); await k('增加浴室'); await n(); await k('自己一個人'); await k('想出租'); return until(() => $('#qr-t')); };
  const [name, i = '0'] = s.split(':'), run = {
    async page() {
      const d = +i ? JSON.parse(sessionStorage.getItem('__d')) : { over: [], font: [], zoom: [], img: [], junk: [] }, p = PAGES[+i], w = document.documentElement.scrollWidth; if (w > innerWidth + 1 || Math.abs(visualViewport.scale - 1) > 0.01) d.over.push([p, w, innerWidth, visualViewport.scale]);
      if (![...document.fonts].some((f) => /RN Serif/.test(f.family) && f.status === 'loaded')) d.font.push(p);
      for (const e of document.querySelectorAll('input:not([type=range],[type=checkbox],[type=radio]),select,textarea')) if (e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16) d.zoom.push([p, e.id || e.name]);
      for (const e of document.images) if (e.complete && !e.naturalWidth) d.img.push([p, e.getAttribute('src')]);
      if (BAD.test(document.body.innerText)) d.junk.push(p);
      sessionStorage.setItem('__d', JSON.stringify(d)); if (+i + 1 < PAGES.length) return next(`page:${+i + 1}`, B + PAGES[+i + 1]);
      await ok(`${PAGES.length} 頁都沒有橫向溢出`, !d.over.length, d.over); await ok('標題字型有載入', !d.font.length, d.font); await ok('輸入框字級夠大，點下去畫面不會自動放大', !d.zoom.length, d.zoom); await ok('沒有破圖', !d.img.length, d.img); await ok('各頁文字沒有 null、undefined、NaN', !d.junk.length, d.junk); next('home', B);
    },
    async home() {
      await post('/__r', { ua: `${navigator.userAgent} ${innerWidth}x${innerHeight}` }); await ok('支援用到的 CSS（subgrid、:has、clip-path、touch-action）', CSS.supports('grid-template-rows', 'subgrid') && CSS.supports('selector(:has(a))') && CSS.supports('clip-path', 'inset(0 50% 0 0)') && /pan-y/.test(getComputedStyle($('.cmp')).touchAction), getComputedStyle($('.cmp')).touchAction); await wait(600); await shot('home');
      document.documentElement.style.scrollBehavior = 'auto'; const c = $('.cmp'); c.scrollIntoView({ block: 'center' }); await wait(500); const b = c.getBoundingClientRect(), ev = (t, x) => c.querySelector('.cmp-b > *').dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: b.x + b.width * x, clientY: b.y + b.height * 0.25 })), pct = () => parseInt(c.style.getPropertyValue('--p'), 10);
      ev('pointerdown', 0.7); ev('pointermove', 0.5); ev('pointermove', 0.3); ev('pointerup', 0.3); await ok('前後對照：觸控事件拖得動', Math.abs(pct() - 30) <= 2, pct()); await wait(300); await shot('compare'); next('quiz', B + 'assessment/#empty');
    },
    async quiz() { const f = await quiz(); await ok('快速健檢可以做完', f && $('#qr').innerText.includes('先確認裝修許可')); await ok('健檢結果沒有 null，標題也沒有多出外框', !BAD.test($('#qr').innerText) && getComputedStyle($('#qr-t')).outlineStyle === 'none', getComputedStyle($('#qr-t')).outlineStyle); await wait(400); await shot('result'); next('lead'); [...document.querySelectorAll('#qr a')].find((a) => a.textContent === '帶著回答去諮詢').click(); },
    async lead() { const f = await until(() => $('[name=intent][value=rent]').checked); await ok('回答帶進諮詢表單', f && $('#l-type').value === '公寓（無電梯）'); next('calc', B + 'assessment/#calc'); },
    async calc() { const f = await until(() => !$('#calc').hidden), e = $('#f-rentNew'); e.value = '30000'; e.dispatchEvent(new Event('input', { bubbles: true })); await wait(200); const v = $('#o-after').innerText; await ok('數字試算會跟著改', f && /\d/.test(v) && v !== '277,200 元', v); next('tick', B + 'guide/checklist/'); },
    async tick() { const c = $('#ck-3'); if (!c.checked) c.click(); await wait(200); next('kept'); location.reload(); },
    async kept() { await ok('檢查表打勾會記住', $('#ck-3').checked); location.href = `${LINE}assessment/?__s=lquiz#empty`; },
    async lquiz() { await quiz(); const a = $('#qr a[href*=oaMessage]'), h = a ? a.getAttribute('href') : ''; await ok('LINE 版：iPhone 會出現「把結果傳到 LINE」', /^https:\/\/line\.me\/R\/oaMessage\/%40simonhc-test\/\?.{40,}/.test(h), h.slice(0, 90)); if (a) a.scrollIntoView({ block: 'center' }); await wait(500); await shot('line'); next('lcontact', B + 'contact/'); },
    async lcontact() { await ok('LINE 版：聯絡頁兩種方式都在', $('.contact').innerText.includes('@simonhc-test') && $('#lead')); await wait(400); await shot('contact'); sessionStorage.removeItem('__s'); await post('/__r', { end: 1 }); },
  };
  await document.fonts.ready; if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true })); await wait(150);
  try { await run[name](); } catch (e) { await ok(`測試中斷：${s}`, false, String(e)); await post('/__r', { end: 1 }); }
};

// ---- 本機伺服器與模擬器
const cmd = (ms, ...a) => new Promise((done) => { let out = '', err = ''; const c = spawn('xcrun', ['simctl', ...a], { stdio: ['ignore', 'pipe', 'pipe'] }), k = setTimeout(() => { c.kill('SIGKILL'); done({ code: -1, out, err: err + `超過 ${ms / 1000} 秒沒有回應` }); }, ms); c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { err += d; }); c.on('error', (e) => { clearTimeout(k); done({ code: -1, out, err: e.message }); }); c.on('close', (code) => { clearTimeout(k); done({ code, out, err }); }); });
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml', json: 'application/json' }, B = 'http://localhost:8821/renovation/', L = 'http://localhost:8822/renovation/', shots = [];
let last = Date.now(), udid = '', os = '', finish; const done = new Promise((r) => { finish = r; });
// 主機很慢，畫面會晚好幾秒才更新：和上一張幾乎一樣就等一下再拍
let prev = null; const small = async (f) => { const { default: sharp } = await import('sharp'); return sharp(f).extract({ left: 0, top: 200, width: 1100, height: 1500 }).resize(44, 60, { fit: 'fill' }).greyscale().raw().toBuffer(); };
const snap = async (n) => {
  if (!OUT || !udid) return; mkdirSync(OUT, { recursive: true }); const f = path.join(OUT, `iphone-${n}.png`); await wait(1500);
  for (let i = 0; i < 8; i++) { const r = await cmd(60e3, 'io', udid, 'screenshot', f); last = Date.now(); if (r.code) { console.log('截圖失敗', n, r.err.slice(0, 160)); continue; } const s = await small(f), d = prev ? s.reduce((a, v, k) => a + Math.abs(v - prev[k]), 0) / s.length : 99; if (d > 3 || i === 7) { prev = s; shots.push(f); if (d <= 3) console.log('畫面沒有更新', n); return; } await wait(3e3); }
};
const serve = (root, port) => http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'); last = Date.now();
  if (q.method === 'POST') { let b = ''; for await (const c of q) b += c; const o = JSON.parse(b || '{}'); if (u.pathname === '/__shot') await snap(o.n); else if (o.ua) console.log(o.ua); else if (o.n) ok(o.n, o.c, o.info); r.writeHead(204); r.end(); last = Date.now(); if (o.end) finish('ok'); return; }
  if (u.pathname === '/__t.js') { r.writeHead(200, { 'content-type': TYPE.js, 'cache-control': 'no-store' }); return r.end(`(${inPage})(${JSON.stringify(PAGES)},${JSON.stringify(L)})`); }
  let f = path.join(root, decodeURIComponent(u.pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!f.startsWith(root) || !existsSync(f)) { r.writeHead(404); return r.end(); }
  const ext = f.split('.').pop(), d = readFileSync(f); r.writeHead(200, { 'content-type': TYPE[ext] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(ext === 'html' ? String(d).replace('</body>', '<script src="/__t.js"></script></body>') : d);
}).listen(port);
serve(path.resolve(DIR), 8821); serve(path.resolve(LINE), 8822); const START = `${B}${PAGES[0]}?__s=page:0`;
if (process.env.NOSIM) console.log('請用瀏覽器開啟', START); else {
  const l = await cmd(120e3, 'list', 'devices', 'available', '-j'), dev = Object.entries(JSON.parse(l.out).devices).filter(([k]) => /iOS/.test(k)).sort((a, b) => b[0].localeCompare(a[0], 'en', { numeric: true })).flatMap(([k, v]) => v.filter((x) => /^iPhone 1\d$/.test(x.name)).map((x) => ({ ...x, os: k.split('.').pop() })))[0]; ({ udid, os } = dev); console.log('模擬器', dev.name, os);
  await cmd(180e3, 'boot', udid); const st = await cmd(600e3, 'bootstatus', udid); console.log(st.code ? '模擬器沒有回報開好，仍繼續試' : '模擬器開好了'); let open = false;
  for (let i = 0; i < 6 && !open; i++) { const r = await cmd(90e3, 'openurl', udid, START); open = !r.code; if (!open) { console.log('開網址失敗，重試', r.err.slice(0, 160)); await wait(15e3); } } last = Date.now();
}
const dog = setInterval(() => { if (Date.now() - last > 180e3) finish('停住了'); }, 5e3), why = await done; clearInterval(dog); if (why !== 'ok') { ok('測試跑到最後', false, why); await snap('stuck'); }
if (shots.length) { const { default: sharp } = await import('sharp'), W = 380, im = await Promise.all(shots.map((f) => sharp(f).resize({ width: W }).toBuffer({ resolveWithObject: true }))), H = Math.max(...im.map((x) => x.info.height)); await sharp({ create: { width: (W + 16) * im.length, height: H, channels: 3, background: '#888' } }).composite(im.map((x, k) => ({ input: x.data, left: k * (W + 16) + 8, top: 0 }))).jpeg({ quality: 72 }).toFile(path.join(OUT, 'iphone.jpg')); }
const V = [...R.values()], line = `iPhone 模擬器 ${V.filter(Boolean).length}/${V.length}`; console.log(line); if (process.env.GITHUB_ACTIONS) console.log(`::notice title=${os}::${line}`); if (udid) await cmd(60e3, 'shutdown', udid); process.exit(V.every(Boolean) ? 0 : 1);
