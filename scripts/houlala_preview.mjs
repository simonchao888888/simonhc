// 把 houlala/public 複製到 dist/houlala-preview/，並把 JS／CSS 改成「內容雜湊檔名」（name.<hash>.js）。
// 原因：simonhc.com 的 Worker 快取以路徑為準、忽略 ?v= 查詢字串，JS 會被快取 1 小時；改檔名才能讓手機立刻拿到新版。
import { createHash } from 'node:crypto';
import { cpSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, basename, extname, relative } from 'node:path';

const SRC = 'houlala/public', OUT = process.argv[2] || 'dist/houlala-preview';
rmSync(OUT, { recursive: true, force: true });
cpSync(SRC, OUT, { recursive: true });
for (const f of ['_headers', '404.html']) rmSync(join(OUT, f), { force: true });

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const hash = (buf) => createHash('md5').update(buf).digest('hex').slice(0, 10);
// 依相依順序處理：先葉節點，再引用它們的檔案（app.js 會引用 asr-worker、aac、mp4box）
const order = ['app/vendor/mp4box.min.js', 'app/aac.js', 'app/asr-worker.js', 'app/media.js', 'app/app.css', 'auth.js', 'site.css', 'account/account.js', 'app/app.js'];
const renamed = {}; // 相對 OUT 的舊路徑 → 新檔名
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function rewrite(file) {
  let t = readFileSync(file, 'utf8'); const dir = dirname(file);
  for (const [oldRel, newName] of Object.entries(renamed)) {
    const target = join(OUT, oldRel), relFromFile = relative(dir, target).split('\\').join('/');
    const oldBase = basename(oldRel), newRel = relFromFile.slice(0, relFromFile.length - oldBase.length) + newName;
    // 例如 'app.js?v=10'、"../auth.js"、'vendor/mp4box.min.js'
    t = t.replace(new RegExp(`(["'(=])((?:\\./)?${esc(relFromFile)})(\\?v=[\\w.-]+)?(["')\\s>])`, 'g'), (m, a, _p, _q, z) => `${a}${newRel}${z}`);
  }
  writeFileSync(file, t);
}
for (const rel of order) {
  const f = join(OUT, rel); if (!existsSync(f)) continue;
  rewrite(f);
  const buf = readFileSync(f), ext = extname(f), name = basename(f, ext) + '.' + hash(buf) + ext;
  writeFileSync(join(dirname(f), name), buf); renamed[rel] = name;
}
const html = walk(OUT).filter((f) => f.endsWith('.html'));
html.forEach(rewrite);
console.log('houlala-preview：', Object.entries(renamed).map(([k, v]) => `${k} → ${v}`).join('、'), `（改寫 ${html.length} 個頁面）`);
