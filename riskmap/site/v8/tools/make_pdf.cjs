// 產生《SimonHC 買房前房屋歷史查證清單》PDF：開啟建好的 checklist 頁面，用 Chromium 列印成 A4 PDF。
// 用法：node site/v8/tools/make_pdf.cjs <public 資料夾> <站點子路徑，例 risk-map-preview>
// 找不到瀏覽器時保留既有 PDF，不讓建置失敗。
const path = require('path'), fs = require('fs'), http = require('http'), crypto = require('crypto');
let chromium; try { ({ chromium } = require('playwright')); } catch (e) { try { ({ chromium } = require('playwright-core')); } catch (e2) { console.log('pdf: 找不到 playwright，略過'); process.exit(0); } }
const [root, sub] = process.argv.slice(2);
// 清單內容和樣式都沒變就沿用上次的 PDF：PDF 每次列印都會不同，重印只會讓 repo 每天多一份 1 MB 的檔案
const page = fs.readFileSync(path.join(root, sub, 'checklist', 'index.html'), 'utf8'), key = crypto.createHash('sha256').update((page.match(/<main[\s\S]*?<\/main>/) || [''])[0] + (page.match(/assets\/v8\.[0-9a-f]+\.css/) || [''])[0] + fs.readFileSync(__filename)).digest('hex').slice(0, 16), keyFile = path.join(__dirname, '..', 'assets', 'checklist-pdf.key');
if (fs.existsSync(keyFile) && fs.readFileSync(keyFile, 'utf8').trim() === key && fs.existsSync(path.join(root, sub, 'assets', 'simonhc-house-history-checklist.pdf'))) { console.log('pdf: 清單沒有變，沿用上次的 PDF'); process.exit(0); }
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
      displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#64748B">SimonHC 買房前房屋歷史查證清單｜凶宅研究所 by SIMON HC ASSET｜第 <span class="pageNumber"></span> 頁</div>' });
    await b.close(); console.log('pdf:', out, fs.statSync(out).size, 'bytes');
    fs.copyFileSync(out, path.join(__dirname, '..', 'assets', path.basename(out)));   // 放回 V8 資產，之後單獨重建網站也會帶上
    fs.writeFileSync(keyFile, key + '\n');
  } catch (e) { console.log('pdf: 產生失敗，保留既有檔案：', String(e).slice(0, 160)); }
  srv.close();
});
