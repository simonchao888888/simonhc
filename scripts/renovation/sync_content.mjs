// 建置前執行（npm run build 會自動跑）：從後台讀「已發布」的案例、筆記、屋主的話和設定，照片轉成網站用的尺寸。
// 產生 src/data/renovation/content.json 與 public/renovation/photos/（兩者都不進 repo）。下架的內容下次建置就會消失。
// 照片編號不會重複使用，所以先向上一版網站（gh-pages）拿已經轉好的檔案，沒有才向後台要原圖，避免用掉免費額度。
// Simon 直接指示公開的案例放在獨立分支 reno-cases（published.json＋photos/，只有網頁尺寸的照片）。後台有同名案例時以後台為準；要下架就從分支拿掉再部署。
// 照片有好幾百個檔，一個一個下載會被限流而漏圖，所以用 git 一次抓回來；測試時（有設 RENO_CONTENT_CASES）或 git 抓不到才用網址。
// 後台暫時連不上時，沿用上一版網站的內容；兩邊都連不上而且確定以前有內容，就停止建置，讓舊網站留在線上。
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
const API = process.env.RENO_CONTENT_API || 'https://finance.simonhc.com', PREV = process.env.RENO_CONTENT_PREV || 'https://raw.githubusercontent.com/simonchao888888/simonhc/gh-pages/renovation', CASES = process.env.RENO_CONTENT_CASES || 'https://raw.githubusercontent.com/simonchao888888/simonhc/reno-cases', root = new URL('../../', import.meta.url);
const base = process.env.RENO_CONTENT_OUT ? new URL(`file://${process.env.RENO_CONTENT_OUT}/`) : root; // 測試時寫到別的資料夾
const OUT = new URL('src/data/renovation/content.json', base), DIR = new URL('public/renovation/photos/', base), COPY = new URL('public/renovation/content.json', base);
const get = async (u, tries = 3) => { let e; for (let i = 0; i < tries; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20e3) }); if (r.ok || r.status === 404) return r; e = new Error(`${r.status}`); } catch (x) { e = x; } await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } throw e; };
let ref = ''; // reno-cases 分支的版本；空的就是改用網址
const git = (...a) => execFileSync('git', a, { cwd: root.pathname, timeout: 180e3, maxBuffer: 2 ** 27, stdio: ['ignore', 'pipe', 'ignore'] });
const file = async (p) => { if (ref) { try { return git('show', `${ref}:${p}`); } catch { return null; } } const r = await get(`${CASES}/${p}`, 2).catch(() => null); return r?.ok ? Buffer.from(await r.arrayBuffer()) : null; };
const EMPTY = { cases: [], notes: [], quotes: [], slots: {}, settings: {} };
/** 只留下預期的欄位形狀；出現不該公開的欄位就中止 */
export function check(j) {
  if (!j || !['cases', 'notes', 'quotes'].every((k) => Array.isArray(j[k])) || typeof j.settings !== 'object') throw new Error('內容格式不對');
  if (/"(evidence\w*|notes_private|private\w*|created_by|consent|photo_rights|disclosure_consent|numbers_verified)"/.test(JSON.stringify(j))) throw new Error('含有不該公開的欄位');
  return { cases: j.cases, notes: j.notes, quotes: j.quotes, slots: j.slots || {}, settings: j.settings || {} };
}
async function load() {
  try { const r = await get(`${API}/api/renovation/content`), j = await r.json().catch(() => null); if (!r.ok || !j?.ok) throw new Error(`後台回應 ${r.status}`); return { ...check(j), from: '後台' }; } catch (e) { console.warn(`老屋價值再造：讀不到後台內容（${e.message}），改用上一版網站的內容`); }
  const r = await get(`${PREV}/content.json`); // 這裡也失敗就讓建置停下來
  if (r.status === 404) return { ...EMPTY, from: '還沒有內容' };
  return { ...check(await r.json()), from: '上一版網站' };
}
/** 併入分支上的案例；分支暫時讀不到就沿用上一版網站的那幾件 */
async function direct(c) {
  if (!process.env.RENO_CONTENT_CASES) try { git('fetch', '-q', '--no-tags', 'origin', 'reno-cases'); ref = String(git('rev-parse', 'FETCH_HEAD')).trim(); } catch { console.warn('老屋價值再造：git 抓不到 reno-cases 分支，改用網址'); }
  let L; try { if (ref) L = JSON.parse(await file('published.json') || '{"cases":[]}').cases; else { const r = await get(`${CASES}/published.json`); L = r.status === 404 ? [] : (await r.json()).cases; } } catch (e) { console.warn(`老屋價值再造：讀不到指示公開的案例（${e.message}），沿用上一版`); const r = await get(`${PREV}/content.json`); L = r.status === 404 ? [] : (await r.json()).cases.filter((x) => x.direct); }
  if (!Array.isArray(L)) throw new Error('指示公開的案例格式不對'); check({ ...EMPTY, cases: L });
  const own = c.cases.filter((x) => !x.direct), has = (x) => own.some((y) => y.slug === x.slug || y.title === x.title);
  c.cases = [...own, ...L.filter((x) => !has(x)).map((x) => ({ ...x, direct: true }))].sort((a, b) => (b.published_at || '').localeCompare(a.published_at || '')); return c;
}
/** 後台打的標題，標題字型（只有網站用到的字）可能沒有：從常用字檔取出缺的字，另外做一個小字型。做不出來就用系統字，不影響建置 */
export async function extraFont(d, dir = DIR) {
  try {
    const has = new Set(readFileSync(new URL('scripts/renovation/serif-chars.txt', root), 'utf8')), t = [...d.cases.flatMap((x) => [x.title, ...x.photos.map((p) => p.room)]), ...d.notes.map((x) => x.title), ...d.quotes.map((x) => x.text || ''), ...(d.settings.plans || []).map((x) => x.price)].join('');
    const need = [...new Set(t)].filter((c) => c.trim() && !has.has(c)).sort().join(''); if (!need) return '';
    const { default: subset } = await import('subset-font'), b = await subset(readFileSync(new URL('scripts/renovation/serif-common.woff2', root)), need, { targetFormat: 'woff2' }), n = `serif-${createHash('sha256').update(need).digest('hex').slice(0, 10)}.woff2`;
    writeFileSync(new URL(n, dir), b); console.log(`老屋價值再造：標題補 ${[...need].length} 個字，${Math.round(b.length / 1024)} KB`); return n;
  } catch (e) { console.warn(`老屋價值再造：標題補字沒有成功（${e.message}），缺的字用系統字型`); return ''; }
}
async function main() {
  mkdirSync(new URL('.', OUT), { recursive: true }); if (process.env.RENO_CONTENT === 'off') { writeFileSync(OUT, JSON.stringify(EMPTY)); return console.log('老屋價值再造：略過同步'); }
  const c = await direct(await load()), mine = new Set(c.cases.filter((x) => x.direct).flatMap((x) => x.photos.map((p) => p.id))), all = [...c.cases.flatMap((x) => x.photos), ...c.notes.map((x) => x.photo), ...c.quotes.map((x) => x.photo), ...Object.values(c.slots)].filter(Boolean);
  rmSync(DIR, { recursive: true, force: true }); mkdirSync(DIR, { recursive: true }); let reused = 0, made = 0; const lost = new Set();
  const one = async (p) => {
    if (!/^[a-f0-9]{16}$/.test(p.id)) throw new Error('照片編號不對');
    // 640 和 1280 每張都要有：案例卡切換照片固定用這兩個檔名（原圖比較小就不放大）
    const names = [640, 1280, 1600].filter((w, i) => i < 2 || w <= p.w * 1.25).map((w) => [`${p.id}-${w}.webp`, w]).concat([[`${p.id}-og.jpg`, 0]]);
    const own = mine.has(p.id), prev = own && ref ? [null] : await Promise.all(names.map(async ([n]) => { const r = await get(`${PREV}/photos/${n}`, 2).catch(() => null); return r?.ok ? Buffer.from(await r.arrayBuffer()) : null; }));
    if (prev.every(Boolean)) { names.forEach(([n], i) => writeFileSync(new URL(n, DIR), prev[i])); reused++; return; }
    if (own) { // 分支上的照片已經是網頁尺寸，直接拿來用
      const got = await Promise.all(names.map(([n]) => file(`photos/${n}`)));
      if (!got.every(Boolean)) { lost.add(p.id); return; } names.forEach(([n], i) => writeFileSync(new URL(n, DIR), got[i])); made++; return;
    }
    const r = await get(`${API}/api/renovation/photo/${p.id}`).catch(() => null); if (!r?.ok) { lost.add(p.id); return; }
    const src = Buffer.from(await r.text(), 'base64');
    for (const [n, w] of names) await (w ? sharp(src).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }) : sharp(src).resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 80, mozjpeg: true })).toFile(new URL(n, DIR).pathname); // 預設不保留任何中繼資料
    made++;
  };
  const Q = [...all]; await Promise.all(Array.from({ length: 6 }, async () => { while (Q.length) await one(Q.shift()); }));
  if (lost.size) { // 拿不到的照片不顯示；少了必要照片的案例，這次先不放
    const ok = (p) => p && !lost.has(p.id); console.warn(`老屋價值再造：${lost.size} 張照片拿不到，先不顯示`);
    c.cases = c.cases.map((x) => ({ ...x, photos: x.photos.filter(ok) })).filter((x) => x.photos.some((a) => (a.kind === 'before' || (x.direct && a.kind === 'during')) && x.photos.some((b) => b.kind === 'after' && b.room === a.room)));
    for (const L of [c.notes, c.quotes]) for (const x of L) if (!ok(x.photo)) delete x.photo; c.quotes = c.quotes.filter((x) => x.text || x.photo); for (const k of Object.keys(c.slots)) if (!ok(c.slots[k])) delete c.slots[k];
  }
  const { from, ...data } = c; const f = await extraFont(data); writeFileSync(COPY, JSON.stringify(data)); if (f) data.font = f; // 公開內容的備份不含字型檔名，每次重做
  writeFileSync(OUT, JSON.stringify(data, null, 1));
  console.log(`老屋價值再造：${from}，案例 ${data.cases.length}、筆記 ${data.notes.length}、屋主的話 ${data.quotes.length}、照片 ${all.length - lost.size}（沿用 ${reused}、新轉 ${made}）`);
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) main().catch((e) => { console.error(`老屋價值再造：內容同步失敗（${e.message}）。這次不部署，舊網站會留在線上`); process.exit(existsSync(OUT) && process.env.RENO_CONTENT_SOFT ? 0 : 1); });
