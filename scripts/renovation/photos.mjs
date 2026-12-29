// 案例照片處理：清除 EXIF／GPS、依方向轉正、產生多尺寸 WebP（另存 1280 JPG 供社群分享）。原始檔不會被更動，也不可放進 repo。
// 用法：node scripts/renovation/photos.mjs <案例代稱> before <原始照片...>    （第二個參數：before、after 或 hero）
// 住戶、門牌、車牌要先自行遮蔽；這支工具不會自動偵測。還沒核准公開的照片，先設定 RENO_DRAFT=<repo 外的資料夾>，會改輸出到那裡。
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const [slug, kind, ...files] = process.argv.slice(2);
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug || '') || !['before', 'after', 'hero'].includes(kind) || !files.length) { console.error('用法：photos.mjs <案例代稱> before|after|hero <照片...>'); process.exit(2); }
const dir = process.env.RENO_DRAFT ? `${process.env.RENO_DRAFT}/cases/${slug}/` : new URL(`../../public/renovation/cases/${slug}/`, import.meta.url).pathname; mkdirSync(dir, { recursive: true });
for (const [i, f] of files.entries()) {
  const base = `${kind}-${i + 1}`, src = await sharp(f).rotate().toBuffer({ resolveWithObject: true }); // sharp 預設不保留任何中繼資料
  for (const w of [640, 1280, 1920]) await sharp(src.data).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`${dir}${base}-${w}.webp`);
  await sharp(src.data).resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toFile(`${dir}${base}-1280.jpg`);
  const m = await sharp(`${dir}${base}-1920.webp`).metadata(); if (m.exif || m.xmp || m.iptc) throw new Error('仍有中繼資料：' + base);
  console.log(`/renovation/cases/${slug}/${base} | 請填照片說明 | ${m.width} | ${m.height}`);
}
