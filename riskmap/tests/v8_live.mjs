// 凶宅研究所：部署後實測正式站（由 .github/workflows/riskmap-postdeploy.yml 執行，也可以手動跑）。
// 用法：node riskmap/tests/v8_live.mjs [網址，預設 https://simonhc.com/risk-map/]
// 只做真人會走的主要動作；完整的功能測試在 v8_e2e.cjs，對本機建置結果跑。
// 正式站每天只有 10 萬次請求：同一個檔案整次只向正式站拿一次（tests/e2e-net.mjs），一輪大約 40 次；統計 API 在本機回覆，不會算進訪客數。
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { limitNet, net } from '../../tests/e2e-net.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.argv[2] || 'https://simonhc.com/risk-map/', ORIGIN = new URL(BASE).origin, LOCAL = new URL('../../public/risk-map/', import.meta.url);
const J = f => JSON.parse(fs.readFileSync(new URL(f, LOCAL), 'utf8')), man = J('data/manifest.json'), K = J('data/v4.json').kpi, idx = J('data/index.json');
const C = Object.fromEntries(idx.columns.map((c, i) => [c, i])), rows = idx.rows, fmt = n => n.toLocaleString('en-US'), num = t => +String(t).replace(/[^\d]/g, '');
let bad = 0; const errs = [], wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (name, pass, info = '') => { bad += !pass; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${info === '' ? '' : '  — ' + (typeof info === 'string' ? info : JSON.stringify(info))}`); };

const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async o => {
  const c = await b.newContext({ locale: 'zh-TW', timezoneId: 'Asia/Taipei', ...o }); await limitNet(c, ORIGIN);
  await c.route(/^https:\/\/tiles\.openfreemap\.org\//, r => r.continue());      // 街道底圖的圖磚不經過正式站，照常向圖磚網站拿
  const p = await c.newPage(); p.on('pageerror', e => errs.push(`${p.url()} ${e.message}`)); return p;
};
const go = async (p, u, ms = 900) => { const r = await p.goto(BASE + u, { waitUntil: 'load' }); await wait(ms); return r.status(); };

const p = await open({ viewport: { width: 1440, height: 900 } });
// ---- 首頁 ----
let s = await go(p, ''), r = await p.evaluate(() => ({ v: RM.v, h1: document.querySelector('h1').textContent, robots: !!document.querySelector('meta[name=robots][content*=noindex]'), can: document.querySelector('link[rel=canonical]').href, kpi: [...document.querySelectorAll('.kp8 b')].map(x => parseInt(x.firstChild.textContent.replace(/,/g, ''))), li: document.querySelectorAll('#ll .li8').length, ct: document.querySelectorAll('.m8 .ct path').length }));
ok('首頁打得開，資料版本等於這次發布的版本', s === 200 && r.v === man.version, [s, r.v, man.version]);
ok('首頁開放搜尋引擎收錄，標準網址正確', !r.robots && r.can === 'https://simonhc.com/risk-map/', r.can);
ok('四項數字等於資料檔', JSON.stringify(r.kpi) === JSON.stringify([K.incidents, K.registry_units, K.residential, K.judicial_cases]), r.kpi);
ok('地圖和列表都有 22 縣市', r.li === 22 && r.ct === 22, [r.li, r.ct]);
await p.locator('.m8 .mk[data-c="65000"] .mb').click(); await wait(1500);
r = await p.evaluate(() => [location.search, document.querySelector('.rs-n').textContent, document.querySelector('.rs-v').textContent, document.querySelectorAll('#ll .li8').length, document.querySelectorAll('.m8 .tn path').length]);
ok('點地圖上的新北市：網址、摘要、列表與行政區界一起更新', r[0].includes('city=new-taipei') && r[1] === '新北市' && r[2].startsWith(fmt(rows.filter(q => q[C.slug] === 'new-taipei').length)) && r[3] === 29 && r[4] === 29, r);
await p.locator('#q8').fill('林森北路'); await wait(1200); r = await p.$$eval('#sg8 a', e => e.map(x => x.innerText.replace(/\s+/g, ' ').trim())); ok('搜尋路名有建議', r.some(x => x.includes('林森北路')), r[0] || '沒有建議');
// ---- 歷史事件 → 事件證據卡 ----
s = await go(p, 'events/?city=hsinchu-city', 1500); r = await p.evaluate(() => document.getElementById('evN').innerText); const nh = rows.filter(q => q[C.slug] === 'hsinchu-city').length; ok('歷史事件：新竹市的筆數等於資料檔', s === 200 && r.startsWith(fmt(nh)), [r, nh]);
await go(p, 'events/?mode=choropleth&type=fire&y0=2015&y1=2020', 1500); r = await p.evaluate(() => document.getElementById('evN').innerText); const nf = rows.filter(q => q[C.type] === 'fire' && q[C.year] >= 2015 && q[C.year] <= 2020).length; ok('舊的分享連結參數照樣有效', num(r.split('筆')[0]) === nf, [r, nf]);
const inc = rows.find(q => q[C.source_type] !== 'registry' && q[C.level] === 'B')[C.id], reg = rows.find(q => q[C.source_type] === 'registry')[C.id];
s = await go(p, `event/${inc}/`, 300); r = await p.evaluate(() => [document.querySelector('h1').textContent, document.querySelectorAll('.so8 a').length]); ok('事件證據卡：有位置與來源', s === 200 && r[1] >= 2, r);
s = await go(p, `event/${reg}/`, 300); r = await p.evaluate(() => document.querySelector('main').innerText.replace(/公寓\(5樓含以下無電梯\)/g, '')); const leak = r.match(/\d+(之\d+)?號|\d+樓|\d+[巷弄]/); ok('實價登錄紀錄只到路段，沒有門牌與樓層', s === 200 && !leak, leak ? leak[0] : '');
r = await p.evaluate(async u => { const d = await (await fetch(u)).json(), i = d.columns.indexOf('location_precision'); return [d.rows.length, d.rows.filter(x => x[i] === 'address').length]; }, BASE + 'data/index.json'); ok('公開的資料檔：筆數正確，沒有門牌精度的紀錄', r[0] === rows.length && r[1] === 0, r);
// ---- 完整地圖 ----
s = await go(p, 'map/?city=hsinchu-city', 1000); await p.waitForFunction(() => document.querySelector('#wsM.gl') || /重試/.test((document.getElementById('glN') || {}).innerText || ''), null, { timeout: 45000 }).catch(() => { }); await wait(1500);
r = await p.evaluate(() => ({ gl: !!document.querySelector('#wsM.gl'), note: (document.getElementById('glN') || {}).innerText || '', at: (document.querySelector('.maplibregl-ctrl-attrib') || {}).innerText || '', n: document.querySelector('.rs-n').textContent, tn: document.querySelectorAll('.m8 .tn path').length }));
ok(r.gl ? '完整地圖：街道底圖載入，出處有標示' : '完整地圖：底圖載入不了時退回行政區地圖，有說明', s === 200 && r.n === '新竹市' && (r.gl ? /OpenStreetMap/.test(r.at) : /重試/.test(r.note) && r.tn === 3), r);
// ---- 統計、司法、更新紀錄 ----
s = await go(p, 'statistics/', 2500); r = await p.evaluate(() => [document.querySelector('.kg8 .f b').textContent, document.querySelectorAll('.chart canvas, .chart svg').length]); ok('統計研究：預設只算事故，圖表有畫出來', s === 200 && r[0] === fmt(K.incidents) && r[1] >= 1, r);
s = await go(p, 'legal/', 300); r = await p.evaluate(() => [document.querySelectorAll('.lc8').length, document.body.innerText.includes('尚未經法律專業人員審查'), !!document.querySelector('meta[name=robots][content*=noindex]')]); ok('司法實證：標示研究初稿，律師審查前不開放收錄', s === 200 && r[0] === K.judicial_cases && r[1] && r[2], r);
s = await go(p, 'updates/', 300); r = await p.evaluate(async () => { const a = document.querySelector('a[href$="corrections.csv"]'), x = await fetch(a.href); return [x.status, (await x.text()).trim().split('\n').length]; }); ok('更新紀錄：更正紀錄可以下載', s === 200 && r[0] === 200 && r[1] > 1, r);
const gone = Object.keys(JSON.parse(fs.readFileSync(new URL('../data/withdrawn.json', import.meta.url), 'utf8'))).find(x => !rows.some(q => q[C.id] === x));
if (gone) { s = await go(p, `event/${gone}/`, 200); r = await p.evaluate(() => [!!document.querySelector('[data-tombstone]'), document.querySelector('h1').textContent]); ok('撤下的紀錄只剩說明頁', s === 200 && r[0], r); }
r = await p.evaluate(async u => { const x = await fetch(u), t = await x.text(); return [x.status, (t.match(/<loc>/g) || []).length]; }, BASE + 'sitemap.xml'); const nl = (fs.readFileSync(new URL('sitemap.xml', LOCAL), 'utf8').match(/<loc>/g) || []).length; ok('網站地圖和這次發布的相同', r[0] === 200 && r[1] === nl, [...r, nl]);
// ---- 手機 ----
const m = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); s = await go(m, '', 1200);
r = await m.evaluate(() => { const g = document.querySelector('#wsM').getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, iw: innerWidth, vis: Math.round(Math.min(innerHeight, g.bottom) - g.top) }; }); ok('手機首頁：沒有橫向捲動，第一個畫面就看得到地圖', s === 200 && r.sw <= r.iw && r.vis >= 260, r);
await m.locator('#wsPk').tap(); await wait(600); await m.locator('#ll [data-c="10004"]').tap(); await wait(1200); r = await m.evaluate(() => [document.querySelector('.rs-n').textContent, location.search]); ok('手機：打開面板、點新竹縣，摘要跟著換', r[0] === '新竹縣' && r[1].includes('hsinchu-county'), r);
ok('所有頁面沒有 JavaScript 錯誤', !errs.length, errs.slice(0, 4)); await b.close();
console.log(`\n${bad ? bad + ' 項失敗' : '全部通過'}；向正式站發出 ${net.sent} 次請求，重複使用 ${net.saved} 次`); process.exit(bad ? 1 : 0);
