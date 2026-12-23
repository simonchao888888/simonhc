// 部署後搜尋測試：確認線上索引檔都回 200，並實際搜尋四個關鍵字都有結果。失敗回傳 1，讓部署標示失敗。
// 用法：node tests/e2e/search_live.mjs https://finance.simonhc.com [最多重試次數]
import { chromium } from 'playwright';
const base = (process.argv[2] || 'https://finance.simonhc.com').replace(/\/$/, '');
const tries = Number(process.argv[3] || 1);
const WORDS = ['房貸', '質押', '當舖', '玉山'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function files() {
  const bust = `?t=${Date.now()}`;
  const entry = await fetch(`${base}/pagefind/pagefind-entry.json${bust}`);
  if (!entry.ok) return `pagefind-entry.json 回傳 ${entry.status}`;
  const j = await entry.json();
  const lang = Object.values(j.languages || {})[0];
  if (!lang) return 'pagefind-entry.json 沒有語言索引';
  for (const f of [`pagefind.${lang.hash}.pf_meta`, 'wasm.unknown.pagefind', 'pagefind.js']) {
    const r = await fetch(`${base}/pagefind/${f}`, { redirect: 'manual' });
    if (r.status !== 200) return `${f} 回傳 ${r.status}`;
  }
  return null;
}

async function search() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const bad = [];
  try {
    for (const w of WORDS) {
      await page.goto(`${base}/search/?q=${encodeURIComponent(w)}`, { waitUntil: 'domcontentloaded' });
      const n = await page.waitForFunction(() => document.querySelectorAll('#search .pagefind-ui__result').length, null, { timeout: 15000 }).then((h) => h.jsonValue()).catch(() => 0);
      if (!n) bad.push(`搜尋「${w}」沒有結果`);
      else console.log(`搜尋「${w}」：${n} 筆以上`);
    }
  } finally { await browser.close(); }
  return bad.length ? bad.join('；') : null;
}

for (let i = 1; i <= tries; i++) {
  const err = (await files()) || (await search());
  if (!err) { console.log('搜尋測試通過'); process.exit(0); }
  console.log(`第 ${i} 次：${err}`);
  if (i < tries) await sleep(60000);
}
console.error('搜尋測試失敗');
process.exit(1);
