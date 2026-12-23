// B2 A04／A06：匯入 30 秒測試片 → 刪除 5–10 秒與 20–23 秒 → 精準匯出 MP4 → 交給 verify_export.py 驗證
// 執行：在 houlala/public 開本機伺服器（python3 -m http.server 8791 -d houlala/public），再 node test/b2/e2e_export.cjs
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8791', OUT = process.env.OUT || '/tmp/houlala-b2-export.mp4';
const FIX = path.join(__dirname, 'fixtures', 't30.mp4');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push(m.text()); });
  await p.goto(BASE + '/app/'); await p.evaluate(() => HL.ready); await p.evaluate(() => { HL.cfg.openAccess = true; HL.isPro = () => true; HLAuto.imported = ({ later }) => later(); }); // 這裡測手動剪輯：不讓一鍵成片自動開始
  await p.setInputFiles('#file', FIX); await p.waitForFunction(() => window.__hl.clips.length === 1 && window.__hl.total > 29, null, { timeout: 30000 });
  await p.evaluate(() => { const h = window.__hl; h.S.q = 1080; h.S.aspect = '9:16'; h.S.fit = 'cover'; h.S.title.text = ''; h.S.fx = Object.fromEntries(Object.keys(h.S.fx).map((k) => [k, false])); h.S.filter = 'none'; h.S.trans = 'none'; h.clips[0].cuts = [{ s: 5, e: 10 }, { s: 20, e: 23 }]; h.rebuild(); });
  const total = await p.evaluate(() => window.__hl.total); console.log('timeline after cuts', total.toFixed(2));
  const t0 = Date.now(); await p.click('#exportBtn');
  await p.waitForSelector('#expDone:not([hidden])', { timeout: 300000 });
  const info = await p.textContent('#expInfo'); console.log('export', ((Date.now() - t0) / 1000).toFixed(1) + 's', info);
  const href = await p.getAttribute('#dlBtn', 'href');
  const b64 = await p.evaluate(async (h) => { const u8 = new Uint8Array(await (await fetch(h)).arrayBuffer()); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }, href);
  fs.writeFileSync(OUT, Buffer.from(b64, 'base64')); console.log('saved', OUT, fs.statSync(OUT).size);
  console.log('errs', JSON.stringify(errs)); await b.close();
})();
