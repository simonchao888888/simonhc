// 產生《SimonHC 買房前房屋歷史查證清單》PDF：開啟建好的 checklist 頁面，用 Chromium 列印成 A4 PDF。
// 用法：node site/v4/tools/make_pdf.cjs <public 資料夾> <站點子路徑，例 risk-map-preview>
// 找不到瀏覽器時保留既有 PDF，不讓建置失敗。
const path = require('path'), fs = require('fs'), http = require('http');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require('playwright-core')); } catch (e2) { console.log('pdf: 找不到 playwright，略過'); process.exit(0); } }
const [root, sub] = process.argv.slice(2);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (err, b) => { if (err) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(b); }); });
srv.listen(0, '127.0.0.1', async () => {
  const port = srv.address().port, out = path.join(root, sub, 'assets', 'simonhc-house-history-checklist.pdf');
  try {
    const b = await chromium.launch(); const p = await b.newPage();
    await p.route(/fonts\.(googleapis|gstatic)\.com|visits\.js/, r => r.abort());
    await p.goto(`http://127.0.0.1:${port}/${sub}/checklist/`, { waitUntil: 'load' });
    await p.emulateMedia({ media: 'print' });
    await p.pdf({ path: out, format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '12mm', right: '12mm' },
      displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#64748B">SimonHC 買房前房屋歷史查證清單｜台灣凶宅資料研究所 by SimonHC Asset｜第 <span class="pageNumber"></span> 頁</div>' });
    await b.close(); console.log('pdf:', out, fs.statSync(out).size, 'bytes');
    fs.copyFileSync(out, path.join(__dirname, '..', 'assets', path.basename(out)));   // 放回 V4 資產，之後單獨重建網站也會帶上
  } catch (e) { console.log('pdf: 產生失敗，保留既有檔案：', String(e).slice(0, 160)); }
  srv.close();
});
