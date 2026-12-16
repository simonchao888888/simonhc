// 產生作品館與每支公開作品的獨立網址頁（/portfolio/、/portfolio/<slug>/）以及 sitemap.xml。
// 用法：在 houlala/ 目錄執行  node tools/gen_pages.mjs
// 每次在 site/data.js 新增或下架作品後執行一次，再推送即可。
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
const SITE = 'https://houlala.win';
const ctx = { window: {}, }; ctx.window.H = {}; ctx.H = ctx.window.H; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'data.js'), 'utf8'), ctx);
const H = ctx.window.H;
const pub = (w) => !w.deleted_at && !w.is_demo && w.status === 'published' && w.visibility === 'public' && w.rights_status === 'cleared' && (w.consent_status === 'cleared' || w.consent_status === 'not_required');
const works = H.SEED_WORKS.filter(pub).sort((a, b) => a.display_order - b.display_order);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const abs = (u) => !u ? '' : /^https:/.test(u) ? u : SITE + '/' + u.replace(/^\//, '');
const tpl = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const crumbs = (arr) => ({ '@type': 'BreadcrumbList', itemListElement: [['首頁', '/']].concat(arr).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x[0], item: SITE + x[1] })) });
function page({ dir, hash, title, desc, img, type, ld, preload }) {
  let h = tpl;
  const rep = (re, v) => { if (!re.test(h)) throw new Error('樣板缺少 ' + re); h = h.replace(re, v); };
  rep(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>\n<base href="/">');
  rep(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="' + SITE + '/' + dir + '/">');
  rep(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">');
  rep(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="' + type + '">');
  rep(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(title) + '">');
  rep(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(desc) + '">');
  rep(/<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="' + SITE + '/' + dir + '/">');
  if (img) { const jpg = img.replace(/\.webp$/, '.jpg'); rep(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + esc(abs(fs.existsSync(path.join(root, jpg)) ? jpg : img)) + '">'); }
  rep(/<link rel="preload" as="image" href="[^"]*" fetchpriority="high">/, preload ? '<link rel="preload" as="image" href="' + esc(preload) + '" fetchpriority="high">' : '');
  rep(/<script>window\.H=\{STATIC:true\};<\/script>/, '<script type="application/ld+json" id="ld">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>\n<script>window.H={STATIC:true};if(!location.hash)history.replaceState(null,"","/"+location.search+"#' + hash + '");</script>');
  const out = path.join(root, dir); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'index.html'), h);
}
// 清掉舊的作品頁，避免下架的作品留著
fs.rmSync(path.join(root, 'portfolio'), { recursive: true, force: true });
const urls = ['/', '/founder/'];
if (works.length) {
  page({ dir: 'portfolio', hash: 'portfolio', type: 'website', title: 'HOULALA ORIGINALS 火辣辣影像作品館｜AI 短影音與品牌影像作品', desc: '每一支影片的背後，都有一個值得被看見的故事。火辣辣 AI 影像工作室的個人品牌短影音、AI 數位人、人物故事、企業品牌影片與活動紀錄作品。', img: works[0].thumbnail_url, preload: works[0].thumbnail_url, ld: { '@context': 'https://schema.org', '@graph': [{ '@type': 'CollectionPage', name: 'HOULALA ORIGINALS 火辣辣影像作品館', url: SITE + '/portfolio/' }, crumbs([['作品館', '/portfolio/']])] } });
  urls.push('/portfolio/');
  for (const w of works) {
    const isFile = /\.(mp4|webm|mov)(\?|$)/i.test(w.video_url || '') || (w.video_url && !/^https:/.test(w.video_url));
    const g = [crumbs([['作品館', '/portfolio/'], [w.title, '/portfolio/' + w.slug + '/']])];
    if (w.video_url) g.unshift({ '@type': 'VideoObject', name: w.title, description: w.seo_description || w.description || w.subtitle || w.title, thumbnailUrl: abs(w.thumbnail_url) || undefined, uploadDate: w.published_at || undefined, duration: w.duration ? 'PT' + Math.floor(w.duration / 60) + 'M' + Math.round(w.duration % 60) + 'S' : undefined, contentUrl: isFile ? abs(w.video_url) : undefined, url: SITE + '/portfolio/' + w.slug + '/' });
    page({ dir: 'portfolio/' + w.slug, hash: 'work-' + w.slug, type: 'video.other', title: w.seo_title || (w.title + '｜火辣辣影像作品館'), desc: w.seo_description || w.description || w.subtitle || w.title, img: w.thumbnail_url, preload: '', ld: { '@context': 'https://schema.org', '@graph': g } });
    urls.push('/portfolio/' + w.slug + '/');
  }
}
fs.writeFileSync(path.join(root, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map(u => '<url><loc>' + SITE + u + '</loc></url>').join('') + '</urlset>\n');
console.log('公開作品 ' + works.length + ' 支；已產生 ' + (urls.length - 2) + ' 個作品館頁面，sitemap 共 ' + urls.length + ' 個網址');
