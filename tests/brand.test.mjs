// V7 SIMON HC 品牌整合驗收：品牌設定、品牌中心、創辦人資料一致、分享圖、統計一致。執行前先 npm run build。
import fs from 'node:fs';
import assert from 'node:assert/strict';
const R = JSON.parse(fs.readFileSync(new URL('../src/data/brand-registry.json', import.meta.url)));
const F = JSON.parse(fs.readFileSync(new URL('../src/data/founder.json', import.meta.url)));
const dist = new URL('../dist/', import.meta.url);
const rd = (p) => fs.readFileSync(new URL(p, dist), 'utf8');
let n = 0; const ok = (name, fn) => { fn(); n++; };
const FIELDS = ['brand_id', 'brand_name', 'english_name', 'category', 'description', 'canonical_url', 'logo', 'cover_image', 'status', 'founder', 'social_links', 'display_order', 'related_brands', 'last_verified_at'];
ok('品牌設定欄位完整', () => R.brands.forEach((b) => { FIELDS.forEach((k) => assert.ok(k in b, b.brand_id + ' 缺 ' + k)); assert.ok(['live', 'beta', 'coming_soon', 'private', 'archived'].includes(b.status)); assert.ok(R.divisions.some((d) => d.id === b.category)); }));
ok('相關品牌指向存在的品牌', () => R.brands.forEach((b) => b.related_brands.forEach((x) => assert.ok(R.brands.some((y) => y.brand_id === x), x))));
ok('獨立品牌不被導流', () => R.brands.forEach((b) => b.related_brands.forEach((x) => assert.ok(!R.brands.find((y) => y.brand_id === x).independent, b.brand_id + '→' + x))));
const live = R.brands.filter((b) => b.status === 'live'), hidden = R.brands.filter((b) => !['live', 'beta'].includes(b.status));
for (const page of ['index.html', 'passive-income/index.html', 'passive-income/high-dividend-etf/index.html', 'brands/index.html']) {
  ok('母品牌導覽與 Footer：' + page, () => { const h = rd(page); assert.ok(h.includes('class="hcbar"') && h.includes('class="hcft"'), page);
    live.forEach((b) => assert.ok(h.includes(b.brand_name), page + ' 缺 ' + b.brand_name));
    const nav = h.split('class="hc-panel"')[1].split('</details>')[0]; hidden.concat(R.brands.filter((b) => b.status === 'beta')).forEach((b) => assert.ok(!nav.includes(b.brand_name), page + ' 導覽不該出現 ' + b.brand_name)); });
}
ok('品牌中心只列 live 與 beta，卡片連到實際網址', () => { const h = rd('brands/index.html'); hidden.forEach((b) => assert.ok(!h.includes(b.brand_name), '不該出現 ' + b.brand_name));
  R.brands.filter((b) => b.status === 'beta').forEach((b) => assert.ok(h.includes('公開測試'))); assert.ok(!/台灣第一|(台灣|全台|業界|國內)最大|最權威/.test(h)); });
ok('創辦人資料一致（2010／2025／250）', () => { const fp = rd('brands/founder/index.html'), ab = rd('about/index.html');
  for (const h of [fp, ab]) { assert.ok(h.includes('2010') && h.includes('2025') && h.includes('250'), '年份或實績缺'); assert.ok(!/大約 15 年|約 15 年/.test(h), '舊年資'); }
  assert.ok(!fp.includes('200 人'), '未確認的學員數不得公開'); assert.ok(fp.includes('/founder.jpg')); });
ok('Facebook 入口一致', () => { for (const p of ['index.html', 'brands/index.html', 'passive-income/index.html']) { const h = rd(p); assert.ok(h.includes(R.social.facebook)); assert.ok(!h.includes('facebook.com/simon591')); } });
ok('分享圖：預設與研究頁', () => {
  const home = rd('passive-income/index.html'); assert.ok(home.includes('content="https://simonhc.com/passive-income/og-launch.jpg"'));
  const ents = JSON.parse(fs.readFileSync(new URL('../src/data/passive_income/entries.json', import.meta.url)));
  ents.forEach((e) => { const h = rd(`passive-income/${e.id}/index.html`); const og = `https://simonhc.com/passive-income/og/${e.id}.jpg`;
    assert.ok(h.includes(`property="og:image" content="${og}"`), e.id); assert.ok(fs.existsSync(new URL(`passive-income/og/${e.id}.jpg`, dist)), e.id + ' 圖檔');
    assert.ok(h.includes(`property="og:url" content="https://simonhc.com/passive-income/${e.id}/"`)); assert.ok(h.includes('og:type" content="article"'));
    assert.ok(h.includes('sharer.php?u=' + encodeURIComponent(`https://simonhc.com/passive-income/${e.id}/`)), e.id + ' 分享網址'); });
  assert.ok(!fs.readdirSync(new URL('passive-income/', dist), { recursive: true }).some((f) => String(f).endsWith('.html') && rd('passive-income/' + f).includes('pi-og.jpg')), '不得引用不存在的 pi-og.jpg');
});
ok('統計數字一致：工具數', () => { const t = rd('passive-income/tools/index.html'), h = rd('passive-income/methodology/index.html'); const n1 = t.match(/現金流試算工具（(\d+) 種）/)[1]; assert.ok(h.includes(`<b>${n1}</b><span>互動試算工具`), '研究方法頁與工具頁不一致'); });
ok('上線公告誠實', () => { const h = rd('passive-income/index.html'); assert.ok(h.includes('不保證任何收益') && h.includes('不構成個人化投資建議') && h.includes('尚未經 Simon 人工審核')); });
console.log(`brand: ok（${n} 項）`);
