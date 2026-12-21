// V4／V7 預覽版瀏覽器測試（Chromium）。用法：node tests/v4_e2e.cjs [base]（預設 http://127.0.0.1:8765/risk-map-preview/）
// 先在 simonhc/public 啟動靜態伺服器：python3 -m http.server 8765 --bind 127.0.0.1
// 外部資源（Google Fonts、OpenFreeMap 圖磚）在測試環境連不到，屬預期；只記錄、不算失敗。
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.argv[2] || 'http://127.0.0.1:8765/risk-map-preview/';
const ROOT = path.resolve(__dirname, '../../public/risk-map-preview');
const V4 = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/v4.json'), 'utf8'));
const WIDTHS = [[1920, 1080], [1440, 900], [768, 1024], [390, 844], [360, 740]];
const PAGES = ['', 'map/', 'statistics/', 'city/taipei/', 'events/', 'event/tw-2024-10-zhonghe-zhongshan2-landlord/', 'legal/', 'legal/jud-tpsv-115-taishang-65/', 'disclosures/', 'checklist/', 'guide/stigma-vs-defect/', 'about/', 'updates/', 'methodology/'];
const external = t => /fonts\.g|openfreemap|ERR_TUNNEL|ERR_NAME|net::ERR|visits\.js|favicon|status of 404/.test(t);
let pass = 0, fail = 0; const out = [];
const ok = (c, name, info = '') => { c ? pass++ : fail++; out.push(`${c ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); };
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of WIDTHS) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    for (const p of PAGES) {
      const pg = await ctx.newPage(); const errs = [];
      pg.on('pageerror', e => errs.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !external(m.text())) errs.push(m.text()); });
      const r = await pg.goto(BASE + p, { waitUntil: 'load' }); await pg.waitForTimeout(p === 'map/' ? 2500 : 600);
      const ox = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      const brand = await pg.evaluate(() => !!document.querySelector('.hdr .byhc[href="/brands/"]') && /by SIMON HC ASSET/.test(document.querySelector('.hdr').textContent));
      ok(r.status() === 200 && ox <= 0 && !errs.length && brand, `${w}px ${p || '首頁'}`, ox > 0 ? `橫向溢出 ${ox}px` : errs.slice(0, 2).join(' | '));
      await pg.close();
    }
    await ctx.close();
  }
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const pg = await ctx.newPage();
  // 首頁：KPI 數字與資料一致、搜尋建議、母品牌選單
  await pg.goto(BASE, { waitUntil: 'load' });
  // V7 四項核心統計
  const k = await pg.$$eval('.kgrid .kc .kv b', els => els.map(e => e.textContent.trim()));
  ok(k.length === 4 && k[0] === V4.kpi.records.toLocaleString('en-US') && k[1] === V4.kpi.residential.toLocaleString('en-US') && k[2] === V4.kpi.registry_units.toLocaleString('en-US') && k[3] === '22', '首頁四項核心統計與 v4.json 一致', k.join(','));
  await pg.fill('#hq', '中和'); await pg.waitForTimeout(800);
  ok(await pg.$$eval('#hsugg a', a => a.length) > 1, '首頁搜尋建議');
  const brands = await pg.$$eval('.ftr .fbrands a', a => a.map(x => x.getAttribute('href')));
  ok(brands.includes('/passive-income/') && brands.includes('/') && brands.includes('/brands/'), '頁尾列出 SIMON HC 旗下上線品牌與品牌中心', brands.join(' '));
  // V7 首屏地圖：22 縣市界與統計標記；點選縣市更新摘要；模式切換；縮放
  const HD = await pg.evaluate(() => JSON.parse(document.getElementById('hmapData').textContent));
  ok(await pg.$$eval('#homeMap .cty', a => a.length) === 22 && await pg.$$eval('#homeMap .mk', a => a.length) === 22, '首頁地圖：22 縣市界與統計標記');
  const tp = Object.keys(HD.c).find(c => HD.c[c][4] === '台北市');
  await pg.click(`#homeMap .mk[data-code="${tp}"] circle`); await pg.waitForTimeout(300);
  ok(await pg.isVisible('#hmSel') && /台北市/.test(await pg.textContent('#hmSel')) && (await pg.textContent('#cdetail .ct')).trim() === '台北市', '首頁地圖：點選縣市更新摘要', await pg.textContent('#hmSel'));
  await pg.click('#homeMap [data-mode=dis]'); await pg.waitForTimeout(200);
  ok((await pg.textContent('#cdNum')).trim() === HD.c[tp][2].toLocaleString('zh-TW') && /交易揭露/.test(await pg.textContent('#cdMode')), '首頁地圖：模式切換（交易揭露）', await pg.textContent('#cdNum'));
  const vb0 = await pg.getAttribute('#tw7', 'viewBox'); await pg.click('#homeMap [data-z=in]'); await pg.waitForTimeout(500);
  const vb1 = await pg.getAttribute('#tw7', 'viewBox');
  ok(+vb1.split(' ')[2] < +vb0.split(' ')[2], '首頁地圖：放大', vb0 + ' → ' + vb1);
  await pg.click('#homeMap [data-isl=km]'); await pg.waitForTimeout(500);
  ok((await pg.textContent('#cdetail .ct')).trim() === '金門縣', '首頁地圖：離島快速切換（金門）');
  // 地圖
  await pg.goto(BASE + 'map/', { waitUntil: 'load' }); await pg.waitForTimeout(3000);
  ok(await pg.$('#map canvas') !== null, '地圖畫布載入');
  ok(await pg.$('#mph') === null, '靜態預覽圖在互動地圖畫好後移除');
  ok(await pg.$$eval('#mlist .mitem', a => a.length) > 10, '地圖列表同步');
  // V6 地圖模式：淺色街道（測試環境連不到圖磚時，要自動退回行政區分色並顯示一行說明）、年份時間軸、2.5D 立體行政區
  ok(await pg.$$eval('input[name=mode]', a => a.map(x => x.value).join()) === 'choropleth,street,dark,timeline,extrude', '地圖五種模式', '');
  await pg.click('.mchip:has(input[value=street])'); await pg.waitForTimeout(2500);
  const note = await pg.textContent('#m-attr');
  ok(/街道底圖暫時無法載入|底圖：/.test(note) && await pg.$('#map canvas') !== null, '淺色街道模式（連不到圖磚時自動退回行政區分色並說明）', note);
  ok(await pg.$('#m-bm option[value=nlsc]') !== null && /OpenFreeMap/.test(await pg.innerHTML('#m-bm')), '底圖來源：OpenFreeMap／國土測繪中心');
  await pg.click('.mchip:has(input[value=timeline])'); await pg.waitForTimeout(400); ok(await pg.isVisible('#mtime'), '年度時間軸');
  await pg.click('.mchip:has(input[value=extrude])'); await pg.waitForTimeout(1500);
  ok(/高度代表已收錄紀錄數，不代表危險程度/.test(await pg.textContent('#mlegend')) && /mode=extrude/.test(pg.url()), '2.5D 立體行政區（圖例說明、分享網址帶模式）', pg.url());
  // 統計中心：圖表實際繪製
  await pg.goto(BASE + 'statistics/', { waitUntil: 'load' });
  const tabs = await pg.$$eval('.tabs7 [role=tab]', a => a.map(x => x.id));
  ok(tabs.length === 4, '統計中心四大頁籤', tabs.join(','));
  for (const t of tabs) {
    await pg.click('#' + t); await pg.waitForTimeout(200);
    for (let y = 0; y < 9000; y += 900) { await pg.mouse.wheel(0, 900); await pg.waitForTimeout(120); }
    await pg.evaluate(() => scrollTo(0, 0)); await pg.waitForTimeout(300);
  }
  await pg.waitForTimeout(800);
  const charts = await pg.$$eval('.chart canvas, .chart svg', a => a.length), pending = await pg.$$eval('.chart .sk', a => a.length), cards = await pg.$$eval('.chart', a => a.length);
  ok(charts >= 13 && pending === 0, '統計圖表全部繪製（圖表＋表格）', `${cards} 個區塊、${charts} 張圖、未完成 ${pending}`);
  ok(/年份未知/.test(await pg.textContent('#g-v4')), '統計中心：事故年份未知');
  // 司法、交易揭露、清單、證據卡
  await pg.goto(BASE + 'legal/', { waitUntil: 'load' });
  ok(await pg.$$eval('.jcase', a => a.length) === JSON.parse(fs.readFileSync(path.join(ROOT, 'data/judicial.json'), 'utf8')).cases.length, '司法研究列表件數');
  await pg.goto(BASE + 'legal/jud-tpsv-115-taishang-65/', { waitUntil: 'load' });
  ok(await pg.$$eval('.jfields dt', a => a.length) === 15 && /研究初稿/.test(await pg.textContent('main')), '裁判研究欄位完整並標示研究初稿');
  await pg.goto(BASE + 'disclosures/', { waitUntil: 'load' });
  ok(await pg.$$eval('table:last-of-type tbody tr', a => a.length) >= V4.kpi.registry_units, '交易揭露全部紀錄');
  await pg.goto(BASE + 'checklist/', { waitUntil: 'load' });
  ok(await pg.$$eval('.cl-sec', a => a.length) === 8, '查證清單 8 節');
  const pdf = await pg.request.get(BASE + 'assets/simonhc-house-history-checklist.pdf'); ok(pdf.status() === 200 && (await pdf.body()).length > 10000, '清單 PDF 可下載');
  await pg.goto(BASE + 'event/lvr-RPVOMLPLQHMFFBF56CA/', { waitUntil: 'load' });
  ok(await pg.$('.factcls') !== null && /相關紀錄/.test(await pg.textContent('main')) && /資料版本/.test(await pg.textContent('main')), '證據卡：事實分類、相關紀錄、資料版本');
  // 深色模式
  await pg.goto(BASE, { waitUntil: 'load' }); await pg.click('#themeBtn'); ok(await pg.evaluate(() => document.documentElement.dataset.theme) === 'dark', '深色模式切換');
  await b.close();
  console.log(out.join('\n')); console.log(`\n${pass} passed, ${fail} failed`);
  fs.writeFileSync(path.join(__dirname, '..', 'docs', 'V4_E2E_RESULT.txt'), out.join('\n') + `\n\n${pass} passed, ${fail} failed（${new Date().toISOString()}，Chromium；WebKit 無法在此環境安裝，見 BLOCKERS）\n`);
  process.exit(fail ? 1 : 0);
})();
