// B2：進階模式五步驟（本機隱私模式）＋A03 真實 Whisper 轉錄（CER）＋A11 網路檢查（不得上傳影片／聲音）
// 語音模型與 CDN 檔案由本機鏡像提供（ASSETS 目錄），其他行為與正式站相同
// 用法：ASSETS=<模型鏡像目錄> node test/b2/e2e_wizard.cjs <影片.mp4> <對照稿.json> <輸出.mp4> [寬x高]
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const A = process.env.ASSETS.replace(/\/?$/, '/'), BASE = process.env.BASE || 'http://localhost:8791';
const [, , VID, REF, OUT, VP = '390x844'] = process.argv; const [w, h] = VP.split('x').map(Number);
const MIME = { '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json' };
const file = (p) => ({ status: 200, contentType: MIME[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(p), headers: { 'access-control-allow-origin': '*' } });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const cer = (a, b) => { const n = (s) => [...s.replace(/[^\p{Script=Han}A-Za-z0-9]/gu, '')]; a = n(a); b = n(b); let d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length] / b.length; };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.route(/transformers@4\.3\.2\/\+esm/, (r) => r.fulfill(file(A + 'tjs/transformers.bundle.mjs')));
  await ctx.route(/onnxruntime-web@[^/]+\/dist\/(.+)$/, (r) => r.fulfill(file(A + 'pk/node_modules/onnxruntime-web/dist/' + r.request().url().match(/dist\/([^?]+)/)[1])));
  await ctx.route(/huggingface\.co\/Xenova\/.+\/resolve\/main\/.+$/, (r) => { const m = r.request().url().match(/Xenova\/(whisper-[a-z]+)\/resolve\/main\/([^?]+)/), p = A + 'models/all/Xenova/' + m[1] + '/' + m[2]; fs.existsSync(p) ? r.fulfill(file(p)) : r.fulfill({ status: 404, body: '' }); });
  await ctx.route(/opencc-js@1\.4\.2\/dist\/umd\/cn2t\.js/, (r) => r.fulfill(file(A + 'pk/package/dist/umd/cn2t.js')));
  const net = []; ctx.on('request', (r) => { if (!/^(blob|data):/.test(r.url())) net.push({ m: r.method(), u: r.url(), n: (r.postDataBuffer() || '').length }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/app/'); await p.evaluate(() => HL.ready); await p.evaluate(() => { HL.cfg.openAccess = true; HL.isPro = () => true; HLApp.setAsrMode('local'); }); // 本機隱私模式：聲音不離開裝置
  const step = (t) => p.waitForFunction((t) => document.querySelector('.wiz h3')?.textContent.includes(t), t, { timeout: 900000 });
  await p.click('#emptyAdv'); await step('①'); await p.setInputFiles('.wiz input[type=file]', VID);
  await step('②'); const dur0 = await p.evaluate(() => window.__hl.total); ok(dur0 > 10, `匯入完成，原長 ${dur0.toFixed(1)} 秒`);
  if (process.env.WORDS) await p.fill('#wizWords', process.env.WORDS);
  let t0 = Date.now(); await p.click('.wiz [data-a=asr]'); await p.waitForFunction(() => /③/.test(document.querySelector('.wiz h3').textContent) || /失敗/.test(document.querySelector('#wizStat')?.textContent || ''), null, { timeout: 900000 });
  const asrT = (Date.now() - t0) / 1000, stat = await p.textContent('#asrStat'); ok(/完成/.test(stat), `辨識 ${asrT.toFixed(1)} 秒：${stat.slice(0, 40)}`);
  const text = await p.evaluate(() => window.__hl.S.subs.slice().sort((a, b) => a.s - b.s).map((x) => x.text).join('／')); const ref = JSON.parse(fs.readFileSync(REF));
  console.log('  辨識結果：' + text.slice(0, 260)); console.log(`  CER ${(cer(text, ref.ref) * 100).toFixed(1)}%（合成語音，模型 ${await p.evaluate(() => window.__hl.S.asrModel || document.querySelector('#asrModel .on')?.textContent || '')}）`);
  await p.waitForSelector('.wiz [data-a=apply]'); const sug = await p.$$eval('.wsug label', (l) => l.map((x) => x.innerText.replace(/\s+/g, ' ') + (x.querySelector('input').checked ? ' [選]' : ' [不選]'))); console.log('  建議：' + sug.join(' | ').slice(0, 700));
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  await p.click('.wiz [data-a=apply]'); await step('④'); await p.click('.wiz .tpl[data-id="talk"]'); await step('⑤');
  const dur1 = await p.evaluate(() => window.__hl.total); ok(dur1 <= dur0, `套用建議後 ${dur1.toFixed(1)} 秒（剪掉 ${(dur0 - dur1).toFixed(1)} 秒）`);
  await p.evaluate(() => { window.__hl.S.q = 1080; });
  t0 = Date.now(); await p.click('.wiz [data-a=exp]'); await p.waitForSelector('#expDone:not([hidden])', { timeout: 1200000 }); console.log(`  匯出 ${((Date.now() - t0) / 1000).toFixed(1)} 秒：${await p.textContent('#expInfo')}`);
  const mem = await p.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null); console.log('  JS heap', mem, 'MB');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#dlBtn')]); await dl.saveAs(OUT); ok(fs.statSync(OUT).size > 100000, `下載 ${(fs.statSync(OUT).size / 1048576).toFixed(1)} MB，成片 ${dur1.toFixed(2)} 秒`);
  const up = net.filter((x) => x.m !== 'GET' && x.m !== 'HEAD'); ok(!up.length, `A11：${net.length} 個網路請求，非 GET ${up.length} 個 ${JSON.stringify(up.slice(0, 4))}`);
  console.log('  連線主機：' + [...new Set(net.map((x) => new URL(x.u).host))].join(', ')); ok(!errs.length, '沒有頁面錯誤 ' + JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
