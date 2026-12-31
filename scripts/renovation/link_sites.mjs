// 建置後步驟：只有 /renovation/ 前台真的輸出時，才在老屋再生研究所與智慧空間設計的頁尾加上連結。
// 只改 dist，不動這兩個網站的原始檔；/renovation/ 下架後，下一次建置連結就會自動消失。
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
const D = process.argv[2] || 'dist'; if (!existsSync(join(D, 'renovation/index.html'))) { console.log('老屋價值再造未發布，不加跨站連結'); process.exit(0); }
let n = 0; const put = (p, a, b) => { const t = readFileSync(p, 'utf8'); if (t.includes(b)) return; if (!t.includes(a)) { console.warn('找不到插入點，略過：' + p); return; } writeFileSync(p, t.replace(a, () => a + b)); n++; };
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f === 'index.html') { if (readFileSync(p, 'utf8').includes('<li><a href="/old-house/partner-application/">專業合作</a></li>')) put(p, '<li><a href="/old-house/partner-application/">專業合作</a></li>', '<li><a href="/renovation/">老屋價值再造：留、租、改、賣評估</a></li>'); } } };
if (existsSync(join(D, 'old-house'))) walk(join(D, 'old-house'));
const v = (readFileSync(join(D, 'interior/index.html'), 'utf8').match(/\bb\d+(?=\/app\.js)/) || [])[0];
put(join(D, 'interior/index.html'), '<a href="/old-house/">台灣老屋再生研究所</a>', '<a href="/renovation/">老屋價值再造：資產健檢與委託</a>');
if (v) put(join(D, `interior/${v}/site.js`), "['/old-house/', '台灣老屋再生研究所'], ", "['/renovation/', '老屋價值再造：資產健檢與委託'], ");
// 老屋前台的互動程式用低優先權下載，先讓文字和主照片出來
const low = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) { if (f !== 'admin') low(p); } else if (f === 'index.html') { const t = readFileSync(p, 'utf8'), u = t.replaceAll('<script type="module" src="/_astro/', '<script type="module" fetchpriority="low" src="/_astro/'); if (u !== t) writeFileSync(p, u); } } }; low(join(D, 'renovation'));
console.log(`跨站連結：更新 ${n} 個檔案`);
