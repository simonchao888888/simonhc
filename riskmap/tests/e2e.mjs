// V2 功能測試：所有預期值都由公開資料檔計算，與畫面比對（不寫死）
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8766/risk-map/';
const DATA = new URL('../../public/risk-map/data/', import.meta.url);
const idx = JSON.parse(fs.readFileSync(new URL('index.json', DATA)));
const areas = JSON.parse(fs.readFileSync(new URL('areas.json', DATA)));
const agg = JSON.parse(fs.readFileSync(new URL('aggregates.json', DATA)));
const C = {}; idx.columns.forEach((c, i) => C[c] = i);
const rows = idx.rows;
const results = []; const ok = (name, pass, detail = '') => { results.push({ name, pass: !!pass, detail }); };
const num = t => +String(t).replace(/[^\d]/g, '');

const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = async (path, vw = 1440, vh = 900) => {
  const pg = await b.newPage({ viewport: { width: vw, height: vh } });
  pg.errs = []; pg.on('pageerror', e => pg.errs.push(e.message));
  await pg.goto(BASE + path, { waitUntil: 'networkidle' }); await pg.waitForTimeout(800); return pg;
};
const evCount = async pg => num(await pg.locator('#evStatus b').first().textContent());

// 1. 資料一致性
ok('資料：index 筆數 = aggregates.totals.events', rows.length === agg.totals.events, `${rows.length} / ${agg.totals.events}`);
ok('資料：22 縣市、368 鄉鎮市區', areas.counties.length === 22 && areas.towns.length === 368, `${areas.counties.length}/${areas.towns.length}`);
ok('資料：沒有 D 級或未審核事件', rows.every(r => ['A', 'B', 'C'].includes(r[C.level])));
ok('資料：C 級只到縣市（無路段、無鄉鎮）', rows.filter(r => r[C.level] === 'C').every(r => r[C.location_precision] === 'city' && !r[C.district_code]));
const bad = rows.filter(r => /\d+\s*號|\d+\s*樓|\d+\s*[巷弄]/.test(r[C.label] + r[C.summary]));
ok('隱私：公開文字無門牌／樓層／巷弄號', bad.length === 0, bad.slice(0, 3).map(r => r[C.id]).join(','));
const shards = fs.readdirSync(new URL('events/', DATA)).filter(f => f.endsWith('.json'));
let shardN = 0, forb = 0; for (const f of shards) { const j = JSON.parse(fs.readFileSync(new URL('events/' + f, DATA))); const L = Array.isArray(j) ? j : (j.events || Object.values(j)); shardN += L.length; const s = JSON.stringify(j); if (/"(victim|name_of|address|floor|unit|lat|lng|latitude|longitude|phone)"/.test(s)) forb++; }
ok('資料：縣市分檔筆數合計 = 總數', shardN === rows.length, `${shardN}`);
ok('隱私：分檔沒有禁止欄位（姓名、門牌、樓層、座標、電話）', forb === 0, `${forb} 檔`);

// 2. 事件資料庫篩選（每一項與資料計算比對）
{
  const pg = await page('events/');
  ok('事件庫：預設顯示全部', await evCount(pg) === rows.length);
  for (const slug of ['taipei', 'kinmen', 'penghu', 'lienchiang', 'hsinchu-city']) {
    await pg.selectOption('#f-city', slug); await pg.waitForTimeout(300);
    const exp = rows.filter(r => r[C.slug] === slug).length;
    const got = await evCount(pg); ok(`事件庫：縣市 ${slug}`, got === exp, `畫面 ${got}／資料 ${exp}`);
    ok(`網址同步：city=${slug}`, pg.url().includes('city=' + slug));
  }
  await pg.selectOption('#f-city', 'taipei'); await pg.waitForTimeout(300);
  const opts = await pg.locator('#f-district option').count();
  const tp = areas.counties.find(c => c.slug === 'taipei');
  ok('事件庫：台北市鄉鎮市區選單 12 區', opts - 1 === tp.towns.length && tp.towns.length === 12, `${opts - 1}`);
  const dcode = tp.towns[0]; await pg.selectOption('#f-district', dcode); await pg.waitForTimeout(300);
  const expD = rows.filter(r => r[C.district_code] === dcode).length;
  ok('事件庫：鄉鎮市區篩選', await evCount(pg) === expD, `${expD}`);
  await pg.click('#f-reset'); await pg.waitForTimeout(300);
  // 路名搜尋
  await pg.fill('#f-q', '基隆路'); await pg.waitForTimeout(600);
  const expQ = rows.filter(r => (r[C.city] + (r[C.district] || '') + r[C.label]).replace(/臺/g, '台').includes('基隆路')).length;
  const gotQ = await evCount(pg); ok('事件庫：路名搜尋「基隆路」', gotQ === expQ && expQ > 0, `畫面 ${gotQ}／資料 ${expQ}`);
  await pg.click('#f-reset'); await pg.waitForTimeout(300);
  await pg.selectOption('#f-type', 'homicide'); await pg.selectOption('#f-lvl', 'B'); await pg.waitForTimeout(300);
  const expT = rows.filter(r => r[C.type] === 'homicide' && r[C.level] === 'B').length;
  ok('事件庫：類型＋等級組合', await evCount(pg) === expT, `${expT}`);
  await pg.click('#f-reset'); await pg.selectOption('#f-y0', '2020'); await pg.selectOption('#f-y1', '2022'); await pg.waitForTimeout(300);
  ok('事件庫：年份區間 2020–2022', await evCount(pg) === rows.filter(r => r[C.year] >= 2020 && r[C.year] <= 2022).length);
  // 無結果提示
  await pg.click('#f-reset'); await pg.fill('#f-q', '不存在的路名測試'); await pg.waitForTimeout(600);
  ok('事件庫：無結果時顯示「不代表從未發生」', /不代表/.test(await pg.locator('#evList').textContent()));
  // 分頁
  await pg.click('#f-reset'); await pg.waitForTimeout(300);
  ok('事件庫：每頁 30 筆', await pg.locator('#evList .ev').count() === 30);
  ok('事件庫：無 JS 錯誤', pg.errs.length === 0, pg.errs.join(' | '));
  await pg.close();
}
// 直接開啟分享網址
{
  const pg = await page('events/?city=kinmen&type=fire');
  ok('分享網址還原篩選', await evCount(pg) === rows.filter(r => r[C.slug] === 'kinmen' && r[C.type] === 'fire').length && await pg.inputValue('#f-city') === 'kinmen');
  await pg.close();
}
// 2b. V3：資料視圖與事件證據卡
{
  const pg = await page('events/');
  for (const v of ['residential', 'unknown_use', 'non_residential']) {
    await pg.click(`#vtabs [data-view="${v}"]`); await pg.waitForTimeout(250);
    const exp = rows.filter(r => r[C.view] === v).length;
    ok(`資料視圖 ${v}`, await evCount(pg) === exp && pg.url().includes('view=' + v) && exp === agg.totals['view_' + v], `${exp}`);
  }
  await pg.click('#vtabs [data-view=""]'); await pg.waitForTimeout(250);
  const first = await pg.locator('#evList .ev').first().getAttribute('id');
  ok('「全部」預設把已確認住宅相關排最前面', rows.find(r => r[C.id] === first)[C.view] === 'residential', first);
  ok('三個視圖加總 = 全部', ['residential', 'unknown_use', 'non_residential'].reduce((a, v) => a + agg.totals['view_' + v], 0) === rows.length);
  await pg.close();
  const evRoot = new URL('../../public/risk-map/event/', import.meta.url);
  let miss = 0, nosrc = 0, badpriv = 0, idxN = 0;
  for (const r of rows) {
    const f = new URL(encodeURIComponent(r[C.id]) + '/index.html', evRoot);
    if (!fs.existsSync(f)) { miss++; continue; }
    const h = fs.readFileSync(f, 'utf8'); const main = h.slice(h.indexOf('<main'), h.indexOf('</main>'));
    if ((main.match(/class="esrc"[\s\S]*?<\/ul>/) || [''])[0].split('<li>').length - 1 !== r[C.n_sources]) nosrc++;
    if (/\d+\s*號|\d+\s*樓(?!梯)|\d+\s*[巷弄]/.test(main.replace(/<a [^>]*>[\s\S]*?<\/a>/g, ''))) badpriv++;
    if (!/name="robots" content="noindex/.test(h)) { idxN++; if (r[C.level] === 'C') badpriv++; }
  }
  ok('每筆事件都有預先產生的證據卡頁面', miss === 0, `缺 ${miss}`);
  ok('證據卡的來源數與資料一致（不靠 JavaScript）', nosrc === 0, `不符 ${nosrc}`);
  ok('證據卡無門牌／樓層；單一來源事件一律 noindex', badpriv === 0, `可索引 ${idxN} 頁`);
  const ep = await page('event/nfa-D22F15W1/', 360, 740);
  ok('證據卡頁：7 個證據維度、無水平捲動、無 JS 錯誤', await ep.locator('.etbl tbody tr').count() === 7 && await ep.evaluate(() => document.documentElement.scrollWidth) <= 360 && ep.errs.length === 0);
  await ep.close();
}
// 3. 地圖
{
  const pg = await page('map/');
  ok('地圖：WebGL canvas 出現', await pg.locator('canvas.maplibregl-canvas').count() === 1);
  ok('地圖：列表總數', num(await pg.locator('#mstat').textContent()) === rows.length);
  for (const k of ['ph', 'km', 'lj']) {
    const btn = pg.locator(`[data-jump="${k}"]`); const has = await btn.count();
    if (has) { await btn.first().click(); await pg.waitForTimeout(500); }
    ok(`地圖：離島跳轉 ${k}`, has > 0);
  }
  await pg.locator('input[name="layer"][value="district"]').check().catch(() => {}); await pg.waitForTimeout(500);
  ok('地圖：切換鄉鎮圖層並寫入網址', /layer=district/.test(pg.url()), pg.url());
  ok('地圖：無 JS 錯誤', pg.errs.length === 0, pg.errs.join(' | '));
  await pg.close();
  const pg2 = await page('map/?city=hsinchu-city');
  ok('地圖：網址 city 參數還原', num(await pg2.locator('#mstat').textContent()) === rows.filter(r => r[C.slug] === 'hsinchu-city').length);
  await pg2.close();
}
// 4. 縣市頁數字與資料一致
for (const c of areas.counties) {
  const pg = await page(`city/${c.slug}/`);
  const exp = rows.filter(r => r[C.slug] === c.slug).length;
  const k = num(await pg.locator('.kpi b').first().textContent());
  if (k !== exp) ok(`縣市頁 ${c.slug} 數字`, false, `${k}/${exp}`);
  await pg.close();
}
ok('縣市頁：22 頁 KPI 皆與資料一致', !results.some(r => r.name.startsWith('縣市頁 ') && !r.pass));
// 5. 統計頁 368 表
{
  const pg = await page('statistics/');
  ok('統計：368 鄉鎮市區表', await pg.locator('#townTbl tbody tr').count() === 368);
  await pg.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await pg.waitForTimeout(400);
  for (let y = 0; y < 12000; y += 700) { await pg.evaluate(v => window.scrollTo(0, v), y); await pg.waitForTimeout(120); }
  await pg.waitForTimeout(800);
  const n = await pg.locator('.chart svg').count();
  ok('統計：圖表全部繪製', n >= 12, `${n} 張 SVG`);
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.locator('.dl[data-chart="county"]').click()]);
  const txt = fs.readFileSync(await dl.path(), 'utf8');
  ok('統計：CSV 下載（聚合資料）', txt.split('\n').length === 23 && !/路/.test(txt), dl.suggestedFilename());
  ok('統計：無 JS 錯誤', pg.errs.length === 0, pg.errs.join(' | '));
  await pg.close();
}
// 6. 響應式：無水平捲動
for (const [w, h] of [[1920, 1080], [1440, 900], [768, 1024], [390, 844], [360, 740]]) {
  for (const p of ['', 'map/', 'events/', 'statistics/', 'city/taipei/', 'guide/', 'methodology/']) {
    const pg = await page(p, w, h); const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
    if (sw > w) ok(`無水平捲動 ${w} ${p}`, false, `${sw}`); await pg.close();
  }
}
ok('響應式：5 種寬度 × 7 頁無水平捲動', !results.some(r => r.name.startsWith('無水平捲動') && !r.pass));
// 7. V1 舊連結轉址
{
  const pg = await page('#f-D18D08H1'); await pg.waitForTimeout(800);
  ok('V1 舊 #f- 連結轉到新事件頁', /events\/\?id=nfa-D18D08H1/.test(pg.url()), pg.url()); await pg.close();
}
// 8. 深色模式
{
  const pg = await page(''); await pg.click('#themeBtn').catch(() => {}); await pg.waitForTimeout(200);
  ok('深色模式切換', await pg.evaluate(() => document.documentElement.dataset.theme) === 'dark'); await pg.close();
}
await b.close();
const fail = results.filter(r => !r.pass);
console.log(results.map(r => `${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  — ' + r.detail : ''}`).join('\n'));
console.log(`\n${results.length - fail.length}/${results.length} passed`);
fs.writeFileSync(new URL('../audit/e2e_v2.json', import.meta.url), JSON.stringify({ when: new Date().toISOString(), results }, null, 1));
process.exit(fail.length ? 1 : 0);
