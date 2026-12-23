// 量改版前（B2.0，commit 44a34b73）同一支影片的秒數，和 run.mjs 比較用。舊版要一步一步按，這裡每一步都立刻按下去，不算人的反應時間
// 用法：先 python3 -m http.server 8790 -d <44a34b73 的 houlala/public>，再 node old.mjs <影片> <次數> [phone] ；第 1 次含下載語音模型
import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path';
const [, , FILE, N = '1', MODE = ''] = process.argv, BASE = process.env.BASE || 'http://localhost:8790', phone = /phone/.test(MODE), LOCAL = process.env.ASSETS;
const pw = await import(process.env.PW || 'playwright-core'), chromium = pw.chromium || pw.default.chromium, b = await chromium.launch(LOCAL ? {} : { channel: 'chrome', headless: false });
const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' } : { viewport: { width: 1280, height: 800 } });
if (LOCAL) { const MT = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' }, file = (f) => (fs.existsSync(f) ? { status: 200, contentType: MT[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } } : { status: 404 }); // 沒有外網的測試環境：模型由本機提供
  await ctx.route(/transformers@4\.3\.2\/\+esm/, (r) => r.fulfill(file(LOCAL + '/tjs/transformers.bundle.mjs'))); await ctx.route(/onnxruntime-web@[^/]+\/dist\/(.+)$/, (r) => r.fulfill(file(LOCAL + '/pk/node_modules/onnxruntime-web/dist/' + r.request().url().match(/dist\/([^?]+)/)[1]))); await ctx.route(/huggingface\.co\/Xenova\/.+\/resolve\/main\/.+$/, (r) => { const m = r.request().url().match(/Xenova\/(whisper-[a-z]+)\/resolve\/main\/([^?]+)/); r.fulfill(file(LOCAL + '/models/all/Xenova/' + m[1] + '/' + m[2])); }); await ctx.route(/opencc-js@1\.4\.2\/dist\/umd\/cn2t\.js/, (r) => r.fulfill(file(LOCAL + '/pk/package/dist/umd/cn2t.js'))); }
console.log('主機', os.cpus()[0].model, os.cpus().length, '核心', phone ? '手機模式（模擬）' : '電腦模式', '改版前 B2.0');
try {
  for (let k = 1; k <= +N; k++) {
    const p = await ctx.newPage(), T = {}; let t = Date.now(); const t0 = t, lap = (n) => { T[n] = ((Date.now() - t) / 1000).toFixed(1); t = Date.now(); };
    const step = (s) => p.waitForFunction((s) => document.querySelector('.wiz h3')?.textContent.includes(s), s, { timeout: 900000 });
    await p.goto(BASE + '/app/', { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.evaluate(() => HL.ready.catch(() => {})); await p.evaluate(() => { HL.cfg.openAccess = true; HL.isPro = () => true; }); await p.click('#wizBtn'); await step('①');
    t = Date.now(); const s0 = t; await p.setInputFiles('.wiz input[type=file]', FILE); await step('②'); lap('匯入'); const src = await p.evaluate(() => __hl.total);
    await p.click('.wiz [data-a=asr]'); await p.waitForFunction(() => /③/.test(document.querySelector('.wiz h3').textContent) || /失敗/.test(document.querySelector('#wizStat')?.textContent || ''), null, { timeout: 900000 }); lap('抽聲音＋辨識'); if (!(await p.evaluate(() => /③/.test(document.querySelector('.wiz h3').textContent)))) { console.log(`#${k} 辨識失敗`, await p.textContent('#wizStat')); await p.close(); continue; }
    await p.waitForSelector('.wiz [data-a=apply]', { timeout: 60000 }); lap('分析'); await p.click('.wiz [data-a=apply]'); await step('④'); await p.click('.wiz .tpl[data-id="talk"]'); await step('⑤'); await p.evaluate(() => { __hl.S.q = 1080; }); lap('套用'); const out = await p.evaluate(() => __hl.total), subs = await p.evaluate(() => __hl.S.subs.length);
    await p.click('.wiz [data-a=exp]'); await p.waitForSelector('#expDone:not([hidden])', { timeout: 1200000 }); lap('匯出');
    console.log(`#${k} 總計 ${((Date.now() - s0) / 1000).toFixed(1)} 秒｜${Object.entries(T).map(([a, v]) => a + ' ' + v).join('・')}（每秒 ${Math.round(out * 30 / T['匯出'])} 格）｜原片 ${src.toFixed(1)} → ${out.toFixed(1)} 秒・字幕 ${subs} 句｜${(await p.textContent('#expInfo')).slice(0, 80)}`); await p.close();
  }
} catch (e) { console.log('驅動程式錯誤', e.message.slice(0, 300)); } finally { await b.close(); }
process.exit(0);
