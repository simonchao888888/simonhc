// 建置時同步後台內容：正常、沿用已轉好的照片、後台斷線改用上一版、兩邊都斷線就停止建置、照片拿不到、不該公開的欄位、標題補字
import { test, before, after } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, existsSync } from 'node:fs'; import { tmpdir } from 'node:os'; import sharp from 'sharp';
const S = new URL('../scripts/renovation/sync_content.mjs', import.meta.url).pathname, A = 'a'.repeat(16), B = 'b'.repeat(16), C = 'c'.repeat(16); let srv, port, jpg, st;
const P = (id, kind) => ({ id, kind, room: '廚房', alt: '', w: 1600, h: 1200 }), full = () => ({ ok: true, cases: [{ slug: 'x-1', title: '齉齾測試', goal: 'g', photos: [P(A, 'before'), P(B, 'after'), P(C, 'during')] }], notes: [], quotes: [], slots: {}, settings: { line_id: '' } });
before(async () => {
  jpg = (await sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#a86' } }).withExif({ IFD0: { Artist: 'SECRET-GPS' } }).jpeg().toBuffer()).toString('base64');
  srv = http.createServer((q, r) => { st.log.push(q.url); const f = q.url.startsWith('/pub') ? st.pub(q.url.slice(4)) : q.url.startsWith('/prev') ? st.prev(q.url.slice(5)) : st.api(q.url); r.writeHead(f ? f[0] : 404, {}); r.end(f ? f[1] : ''); }).listen(0); port = await new Promise((ok) => srv.on('listening', () => ok(srv.address().port)));
});
after(() => srv.close());
const run = (o = {}) => new Promise((ok) => { const dir = mkdtempSync(`${tmpdir()}/rn-`); st = { log: [], api: (u) => (u.endsWith('/content') ? [200, JSON.stringify(full())] : u.includes('/photo/') ? [200, jpg] : null), prev: () => null, pub: () => null, ...o }; const c = spawn('node', [S], { env: { ...process.env, RENO_CONTENT: '', RENO_CONTENT_OUT: dir, RENO_CONTENT_API: `http://127.0.0.1:${port}`, RENO_CONTENT_PREV: `http://127.0.0.1:${port}/prev`, RENO_CONTENT_CASES: `http://127.0.0.1:${port}/pub` } }); let t = ''; c.stdout.on('data', (d) => { t += d; }); c.stderr.on('data', (d) => { t += d; }); c.on('close', (code) => { const f = `${dir}/src/data/renovation/content.json`; ok({ code, t, dir, j: existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null, pics: existsSync(`${dir}/public/renovation/photos`) ? readdirSync(`${dir}/public/renovation/photos`).sort() : [] }); }); });
test('正常：每張照片轉成 3 種尺寸和分享圖，不留拍照資訊；標題缺的字另外做字型', async () => { const r = await run(); assert.equal(r.code, 0, r.t); assert.equal(r.pics.filter((x) => x.startsWith(A)).length, 4); assert.ok(!readFileSync(`${r.dir}/public/renovation/photos/${A}-1280.webp`).includes('SECRET-GPS')); assert.match(r.t, /新轉 3/); const copy = JSON.parse(readFileSync(`${r.dir}/public/renovation/content.json`, 'utf8')); assert.ok(!copy.font); });
test('標題補字：常用字檔裡有的字才補得到', async () => { const r = await run({ api: (u) => (u.endsWith('/content') ? [200, JSON.stringify({ ...full(), notes: [{ id: '1', title: '鷹架與鋼筋', text: 'x' }] })] : [200, jpg]) }); assert.match(r.j.font, /^serif-[a-f0-9]{10}\.woff2$/); assert.ok(r.pics.includes(r.j.font)); });
test('上一版網站已經有的照片直接沿用，不再向後台要原圖', async () => { const r = await run({ prev: (u) => (u.startsWith('/photos/') ? [200, 'OLD'] : null) }); assert.equal(r.code, 0, r.t); assert.match(r.t, /沿用 3、新轉 0/); assert.ok(!st.log.some((u) => u.includes('/photo/'))); });
test('後台斷線：改用上一版網站的內容', async () => { const r = await run({ api: () => [500, 'x'], prev: (u) => (u === '/content.json' ? [200, JSON.stringify(full())] : [200, 'OLD']) }); assert.equal(r.code, 0, r.t); assert.equal(r.j.cases.length, 1); });
test('後台斷線、以前也沒有內容：當作還沒有內容', async () => { const r = await run({ api: () => [500, 'x'] }); assert.equal(r.code, 0, r.t); assert.equal(r.j.cases.length, 0); });
test('兩邊都斷線：停止建置，舊網站留在線上', async () => { const r = await run({ api: () => [500, 'x'], prev: () => [503, 'x'] }); assert.equal(r.code, 1); });
test('必要的照片拿不到：這次先不放那個案例；施工照拿不到：只少那一張', async () => { let r = await run({ api: (u) => (u.endsWith('/content') ? [200, JSON.stringify(full())] : u.includes(B) ? null : [200, jpg]) }); assert.equal(r.code, 0, r.t); assert.equal(r.j.cases.length, 0); r = await run({ api: (u) => (u.endsWith('/content') ? [200, JSON.stringify(full())] : u.includes(C) ? null : [200, jpg]) }); assert.equal(r.j.cases[0].photos.length, 2); });
test('混進不該公開的欄位就中止', async () => { const j = full(); j.cases[0].evidence_ref_private = '抽屜'; const r = await run({ api: (u) => (u.endsWith('/content') ? [200, JSON.stringify(j)] : [200, jpg]), prev: () => [503, ''] }); assert.equal(r.code, 1); });
const D = 'd'.repeat(16), E = 'e'.repeat(16), pub = (o = {}) => (u) => (u === '/published.json' ? [200, JSON.stringify({ cases: [{ slug: 'd-1', title: '直接公開', goal: 'g', published_at: '2026-12-30', photos: [P(D, 'before'), P(E, 'after')], ...o }] })] : [200, 'WEB']);
test('指示公開的案例：併進來、照片用分支上的檔案；後台有同名案例就用後台的', async () => {
  let r = await run({ pub: pub() }); assert.equal(r.code, 0, r.t); assert.deepEqual(r.j.cases.map((x) => x.slug).sort(), ['d-1', 'x-1']); assert.equal(readFileSync(`${r.dir}/public/renovation/photos/${D}-640.webp`, 'utf8'), 'WEB'); assert.ok(!st.log.some((u) => u.includes(`/photo/${D}`)));
  r = await run({ pub: pub({ title: '齉齾測試' }) }); assert.deepEqual(r.j.cases.map((x) => x.slug), ['x-1']);
});
test('指示公開的案例：從分支拿掉就下架；分支暫時讀不到就沿用上一版；混進不該公開的欄位就中止', async () => {
  const old = { ...full(), cases: [{ slug: 'd-1', title: '直接公開', direct: true, photos: [P(D, 'before'), P(E, 'after')] }] }, prev = (u) => (u === '/content.json' ? [200, JSON.stringify(old)] : [200, 'OLD']);
  let r = await run({ prev, api: () => [500, 'x'] }); assert.equal(r.j.cases.length, 0, r.t);
  r = await run({ prev, pub: () => [503, 'x'] }); assert.ok(r.j.cases.some((x) => x.slug === 'd-1'), r.t);
  r = await run({ pub: pub({ evidence_ref_private: 'x' }) }); assert.equal(r.code, 1);
});
test('比較窄的照片也一定有 1280 的檔案，案例卡切換才不會空白', async () => { const j = full(); j.cases[0].photos.forEach((p) => { p.w = 900; p.h = 1200; }); const r = await run({ api: (u) => (u.endsWith('/content') ? [200, JSON.stringify(j)] : [200, jpg]) }); assert.ok(r.pics.includes(`${A}-1280.webp`) && !r.pics.includes(`${A}-1600.webp`)); });
test('指示公開的案例：只有施工中和完工後也算完整；完工照拿不到就整件先不放', async () => {
  const F = 'f'.repeat(16), o = { photos: [P(D, 'during'), P(E, 'after'), P(F, 'during')] }; let r = await run({ pub: (u) => (u.includes(F) ? null : pub(o)(u)) }); assert.equal(r.j.cases.find((x) => x.slug === 'd-1').photos.length, 2, r.t);
  r = await run({ pub: (u) => (u.includes(E) ? null : pub(o)(u)) }); assert.ok(!r.j.cases.some((x) => x.slug === 'd-1'), r.t);
});
