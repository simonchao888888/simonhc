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
ok('資料：C 級（單一來源）最細到路段、不得有門牌，且註明單一新聞來源', rows.filter(r => r[C.level] === 'C').every(r => r[C.location_precision] !== 'address' && /單一/.test(r[C.caveat] || '')));
const isReg = r => r[C.source_type] === 'registry';
const bad = rows.filter(r => !isReg(r) && /\d+\s*號|\d+\s*樓|\d+\s*[巷弄]/.test(r[C.label] + r[C.summary]));
ok('隱私：實價登錄以外的公開文字無門牌／樓層／巷弄號', bad.length === 0, bad.slice(0, 3).map(r => r[C.id]).join(','));
const regRows = rows.filter(isReg);
ok('實價登錄：只有 registry 來源使用門牌精度，且不列入事件年份', regRows.length > 0 && rows.every(r => (r[C.location_precision] === 'address') === isReg(r)) && regRows.every(r => r[C.year] === null && r[C.date_precision] === 'transaction_date' && r[C.type] === 'disclosed'), `${regRows.length} 筆`);
const shards = fs.readdirSync(new URL('events/', DATA)).filter(f => f.endsWith('.json'));
let shardN = 0, forb = 0; for (const f of shards) { const j = JSON.parse(fs.readFileSync(new URL('events/' + f, DATA))); const L = Array.isArray(j) ? j : (j.events || Object.values(j)); shardN += L.length; const s = JSON.stringify(L.map(e => ({ ...e, registry: undefined }))); if (/"(victim|name_of|address|floor|unit|lat|lng|latitude|longitude|phone)":/.test(s)) forb++;
  if (L.some(e => (e.registry || []).some(x => /燒炭|上吊|自縊|跳樓|仰藥|喝農藥/.test(x.note)) || (e.registry && e.source_type !== 'registry'))) forb++; }
ok('資料：縣市分檔筆數合計 = 總數', shardN === rows.length, `${shardN}`);
ok('隱私：分檔沒有禁止欄位（姓名、座標、電話；門牌樓層只在實價登錄紀錄內），自殺方式用語已遮蔽', forb === 0, `${forb} 檔`);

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
    if (!isReg(r) && /\d+\s*號|\d+\s*樓(?!梯)|\d+\s*[巷弄]/.test(main.replace(/<a [^>]*>[\s\S]*?<\/a>/g, ''))) badpriv++;
    if (isReg(r) && (!/實價登錄紀錄/.test(main) || !/1925/.test(main) || !/name="robots" content="noindex/.test(h))) badpriv++;
    if (!/name="robots" content="noindex/.test(h)) { idxN++; if (r[C.level] === 'C') badpriv++; }
  }
  ok('每筆事件都有預先產生的證據卡頁面', miss === 0, `缺 ${miss}`);
  ok('證據卡的來源數與資料一致（不靠 JavaScript）', nosrc === 0, `不符 ${nosrc}`);
  ok('證據卡：非實價登錄無門牌／樓層；實價登錄卡有登錄表與求助資訊且 noindex；單一來源一律 noindex', badpriv === 0, `可索引 ${idxN} 頁`);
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
  const L = txt.split('\n');
  ok('統計：CSV 下載（聚合資料＋篩選條件與版本）', L.length === 26 && !/路/.test(L.slice(0, 23).join('')) && /篩選條件.*全部已公開事件/.test(L[24]) && /資料版本/.test(L[25]), dl.suggestedFilename());
  ok('統計：四大研究分類、20 張圖表卡', await pg.locator('.sgroup[id^="g-"]:not(#g-towns)').count() === 4 && await pg.locator('.card[id^="c-"]').count() === 20, `${await pg.locator('.card[id^="c-"]').count()}`);
  // 瀏覽器端重算的統計必須與 pipeline 產生的 aggregates.json 一致
  const mism = await pg.evaluate(async () => {
    const A = await RM.json('aggregates.json'), D = RM.statsDerive(), out = [], srt = o => Object.fromEntries(Object.entries(o).sort());
    const eq = (n, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) out.push(n); };
    ['by_type', 'by_source', 'by_precision', 'by_relevance', 'by_view', 'by_verification', 'by_cause'].forEach(k => eq(k, srt(A[k]), srt(D[k])));
    eq('year', A.by_year, D.by_year);
    ['events', 'verified', 'A', 'B', 'C', 'official', 'news', 'registry', 'districts_with_events', 'located_road'].forEach(k => eq('T.' + k, A.totals[k], D.totals[k]));
    const c = n => srt(Object.fromEntries(n.map(x => [x.name, [x.total, x.A, x.B, x.C]]))); eq('city', c(A.by_city), c(D.by_city));
    const t = n => srt(Object.fromEntries(n.map(x => [x.code, [x.total, x.A, x.B, x.news, x.road]]))); eq('town', t(A.by_town), t(D.by_town));
    Object.keys(A.by_evidence).forEach(k => eq('ev.' + k, srt(A.by_evidence[k]), srt(D.by_evidence[k])));
    return out;
  });
  ok('統計：瀏覽器重算結果 = pipeline 統計（交叉驗證）', mism.length === 0, mism.join(','));
  const kpi0 = async () => num(await pg.locator('[data-chart="kpi"] .kpi b').first().textContent());
  await pg.selectOption('#sf-city', '新竹市'); await pg.waitForTimeout(500);
  const hc = rows.filter(r => r[C.city] === '新竹市');
  ok('統計：交叉篩選 縣市', await kpi0() === hc.length && /city=/.test(pg.url()), `${hc.length}`);
  await pg.selectOption('#sf-view', 'residential'); await pg.waitForTimeout(500);
  const hcr = hc.filter(r => r[C.view] === 'residential').length;
  ok('統計：交叉篩選 縣市×資料視圖', await kpi0() === hcr && (await pg.locator('#c-county .fcond').textContent()).includes('新竹市・已確認住宅相關'), `${hcr}`);
  ok('統計：全站區塊標示不隨篩選變動', (await pg.locator('#c-progress .fcond').textContent()).includes('不適用'));
  await pg.selectOption('#sf-type', 'other'); await pg.selectOption('#sf-city', '連江縣'); await pg.waitForTimeout(500);
  ok('統計：篩選無結果時顯示「不代表沒有發生」', /不代表沒有發生/.test(await pg.locator('.chart[data-chart="county"]').textContent()));
  await pg.click('#sf-reset'); await pg.waitForTimeout(500);
  ok('統計：清除篩選還原', await kpi0() === rows.length && !/city=/.test(pg.url()));
  ok('統計：無 JS 錯誤', pg.errs.length === 0, pg.errs.join(' | '));
  await pg.close();
  const pg2 = await page('statistics/?city=' + encodeURIComponent('台北市') + '&view=unknown_use');
  const tp = rows.filter(r => r[C.city] === '台北市' && r[C.view] === 'unknown_use').length;
  ok('統計：篩選網址可還原', num(await pg2.locator('[data-chart="kpi"] .kpi b').first().textContent()) === tp && await pg2.inputValue('#sf-city') === '台北市', `${tp}`); await pg2.close();
}
// 5a. 實價登錄備註
{
  const pg = await page('events/?src=registry');
  ok('事件庫：資料來源＝實價登錄備註', await evCount(pg) === regRows.length && (await pg.locator('#evStatus').textContent()).includes('實價登錄備註'), `${regRows.length}`); await pg.close();
  const multi = JSON.parse(fs.readFileSync(new URL('events/taipei.json', DATA))).find(e => (e.registry || []).length > 1);
  const ep = await page('event/' + multi.event_id + '/');
  ok('證據卡：實價登錄紀錄表列數 = 交易筆數、來源數相同', await ep.locator('h2:has-text("實價登錄紀錄") ~ .tbl-wrap >> nth=0 >> tbody tr').count() === multi.registry.length && await ep.locator('.esrc li').count() === multi.registry.length, `${multi.registry.length}`);
  ok('證據卡：交易日期標示、未列事件日期', (await ep.locator('.efacts dt').first().textContent()) === '交易日期' && /事件發生日期沒有記載/.test(await ep.locator('.efacts dd').first().textContent())); await ep.close();
  const cp = await page('event/nfa-D24E26W1/');
  ok('證據卡：新聞有寫社區名稱時顯示並附依據', /晴空匯/.test(await cp.locator('.efacts').textContent()) && /依據：中央社/.test(await cp.locator('.efacts').textContent())); await cp.close();
}
// 5b. 首頁、縣市頁與新頁面
{
  const pg = await page('');
  const fb = await pg.locator('.factband b').allTextContents();
  ok('首頁：事實列數字與資料一致', num(fb[0]) === rows.length && num(fb[1]) === agg.totals.view_residential && fb[2].replace(/\s/g, '') === `${agg.totals.districts_with_events}/${agg.totals.districts}`, fb.join(' | '));
  ok('首頁：22 縣市卡片', await pg.locator('.ccard').count() === 22);
  const hv = await pg.locator('.hviews a b').allTextContents();
  ok('首頁：分類入口數字與資料一致', num(hv[0]) === agg.totals.view_residential && num(hv[1]) === agg.totals.view_unknown_use && num(hv[2]) === agg.totals.view_non_residential && num(hv[3]) === agg.totals.registry && num(hv[4]) === 0, hv.join('|'));
  ok('首頁：無 JS 錯誤', pg.errs.length === 0, pg.errs.join(' | ')); await pg.close();
  const cp = await page('city/hsinchu-city/');
  const k2 = num(await cp.locator('.kpi b').nth(1).textContent()), v3 = (await cp.locator('.vgrid.v3 .vcell b').allTextContents()).map(num);
  const hc = rows.filter(r => r[C.slug] === 'hsinchu-city'), cnt = v => hc.filter(r => r[C.view] === v).length;
  ok('縣市頁：住宅相關與三類數字', k2 === cnt('residential') && v3.join() === [cnt('residential'), cnt('unknown_use'), cnt('non_residential')].join() && v3.reduce((a, b) => a + b, 0) === hc.length, v3.join('+')); await cp.close();
  const mp = await page('map/?view=residential'); await mp.waitForTimeout(1500);
  ok('地圖：資料視圖篩選', num(await mp.locator('#mstat').textContent()) === agg.totals.view_residential, `${agg.totals.view_residential}`); await mp.close();
  const fires = rows.filter(r => r[C.type] === 'fire' && r[C.year] >= 2013 && r[C.year] <= 2024 && r[C.source_type].includes('official') && r[C.id].startsWith('nfa-'));
  const rp = await page('research/fatal-fires-2013-2024/');
  const tot = (await rp.locator('.tbl tbody tr:last-child td').allTextContents()).map(num);
  ok('研究報告：致死火災合計與資料一致', tot[0] === fires.length && tot[1] === fires.reduce((a, r) => a + (r[C.deaths] || 0), 0) && await rp.locator('.cite').count() === 1, tot.join('/')); await rp.close();
  for (const [p, sel, n, name] of [['research/', '.rlist a', 2, '研究報告中心 2 份報告'], ['legal/', '.tbl >> nth=0 >> tbody tr', 9, '司法研究 9 個主題'], ['policy/', 'h2', 5, '政策頁 5 個章節'], ['report/', '.tbl tbody tr', 7, '回報頁 7 種通報類型']]) {
    const x = await page(p); const c = await x.locator(sel).count(); ok(`新頁面：${name}`, c >= n && x.errs.length === 0, `${c}`); await x.close();
  }
  const lg = await page('legal/'); ok('司法研究：尚無資料時不可索引、明示 0 筆', /noindex/.test(await lg.locator('meta[name="robots"]').getAttribute('content') || '') && /目前 0 筆/.test(await lg.locator('main').textContent())); await lg.close();
}
// 5c. 站內連結（事件證據卡以外的所有頁面）
{
  const root = new URL('../../public/risk-map/', import.meta.url); const pages = []; const seen = new Set(); let broken = [];
  const walk = d => fs.readdirSync(new URL(d, root), { withFileTypes: true }).forEach(e => { if (e.isDirectory()) { if (!['data', 'assets', 'geo', 'event'].includes(e.name) || d) walk(d + e.name + '/'); } else if (e.name === 'index.html') pages.push(d); });
  walk('');
  for (const d of pages) {
    const h = fs.readFileSync(new URL(d + 'index.html', root), 'utf8');
    for (const m of h.matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
      const u = m[1]; if (/^(https?:|mailto:|data:|\/\/)/.test(u) || u.startsWith('/')) continue;
      const t = new URL(u, new URL(d, root)); const f = t.pathname.endsWith('/') ? new URL('index.html', t) : t; const key = f.pathname;
      if (seen.has(key)) continue; seen.add(key); if (!fs.existsSync(f)) broken.push(d + ' → ' + u);
    }
  }
  ok(`站內連結：${pages.length} 頁、${seen.size} 個連結目標全部存在`, broken.length === 0, broken.slice(0, 5).join(' ; '));
}
// 6. 響應式：無水平捲動
for (const [w, h] of [[1920, 1080], [1440, 900], [768, 1024], [390, 844], [360, 740]]) {
  for (const p of ['', 'map/', 'events/', 'statistics/', 'city/taipei/', 'guide/', 'methodology/', 'research/', 'research/fatal-fires-2013-2024/', 'research/data-quality-2026-12/', 'policy/', 'legal/', 'report/', 'updates/', 'city/']) {
    const pg = await page(p, w, h); const sw = await pg.evaluate(() => document.documentElement.scrollWidth);
    if (sw > w) ok(`無水平捲動 ${w} ${p}`, false, `${sw}`); await pg.close();
  }
}
ok('響應式：5 種寬度 × 15 頁無水平捲動', !results.some(r => r.name.startsWith('無水平捲動') && !r.pass));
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
