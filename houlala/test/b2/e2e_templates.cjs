// B2 A08：8 套模板經由介面套用 → 匯出 → ffprobe／像素比對；復原套用；搜尋、收藏。A02 壞檔。A06 取消與重試。VTT／SRT 匯出
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const os = require('os'); const { execFileSync } = require('child_process');
const BASE = process.env.BASE || 'http://localhost:8791', T = fs.mkdtempSync(path.join(os.tmpdir(), 'hlb2-')), SRC = path.join(T, 'src.mp4');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '0', '-i', path.join(__dirname, 'fixtures/t30.mp4'), '-t', '3', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', SRC]);
const gray = (f) => execFileSync('ffmpeg', ['-loglevel', 'error', '-ss', '1.5', '-i', f, '-frames:v', '1', '-vf', 'scale=90:160', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1e7 });
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept());
  await p.goto(BASE + '/app/'); await p.evaluate(() => HL.ready); await p.evaluate(() => { HL.cfg.openAccess = true; HL.isPro = () => true; HLAuto.imported = ({ later }) => later(); }); // 這裡測手動剪輯：不讓一鍵成片自動開始
  // A02 壞檔
  const badF = path.join(T, 'bad.mp4'); fs.writeFileSync(badF, 'not a video'); await p.setInputFiles('#file', badF); await p.waitForTimeout(2500);
  const msg = await p.evaluate(() => document.querySelector('#hl-toast')?.textContent || ''); ok(/讀|開|支援|無法/.test(msg) && (await p.evaluate(() => window.__hl.clips.length)) === 0, `A02 壞檔有錯誤訊息：「${msg}」`);
  await p.setInputFiles('#file', SRC); await p.waitForFunction(() => window.__hl.total > 2.5, null, { timeout: 30000 });
  await p.evaluate(() => { const h = window.__hl; h.S.subs = [{ id: 'a', clip: h.clips[0].id, s: .2, e: 2.8, text: '這是*字幕*測試', del: false }]; h.S.title.text = '模板*測試*'; h.S.q = 720; h.rebuild(); });
  await p.click('.tab[data-t="tpl"]');
  const exp = async (name) => { await p.click('#exportBtn'); await p.waitForSelector('#expDone:not([hidden])', { timeout: 180000 }); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#dlBtn')]); const f = path.join(T, name + '.mp4'); await d.saveAs(f); await p.click('#expClose'); return f; };
  const pr = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height:format=duration', '-of', 'json', f]));
  const base = gray(await exp('none')); const seen = [];
  for (const id of ['talk', 'house', 'deal', 'market', 'vlog', 'cinema', 'kstyle', 'news']) {
    await p.click(`#tpls .tpl[data-id="${id}"]`); await p.waitForTimeout(200); const f = await exp(id), g = gray(f), j = pr(f), d = diff(g, base), u = seen.every((x) => diff(x, g) > .5); seen.push(g);
    const v = j.streams.find((x) => x.width); ok(v.codec_name === 'h264' && v.width === 720 && v.height === 1280 && j.streams.length === 2 && Math.abs(j.format.duration - 3) < .25 && d > .5 && u, `A08 ${id}：h264 ${v.width}x${v.height} ${(+j.format.duration).toFixed(2)}s，與原片畫面差 ${d.toFixed(1)}`);
  }
  // 復原套用
  const now = () => p.evaluate(() => { const S = window.__hl.S; return JSON.stringify([S.tpl, S.filter, S.sub?.style ?? S.subStyle, S.fx]); });
  await p.click('#tpls .tpl[data-id="cinema"]'); await p.waitForTimeout(600); const s1 = await now(); await p.click('#tpls .tpl[data-id="talk"]'); await p.waitForTimeout(600); const s2 = await now(); await p.click('#tplUndoBtn'); await p.waitForTimeout(400); const s3 = await now(); ok(s1 !== s2 && s1 === s3, 'A08 復原模板套用回到前一個樣式');
  await p.fill('#tplSearch', '房產'); ok((await p.locator('#tpls .tpl').count()) >= 4, `搜尋「房產」：${await p.locator('#tpls .tpl').count()} 套`); await p.fill('#tplSearch', '');
  await p.click('#tpls [data-fav="deal"]'); await p.click('#tplCats :text("收藏")'); ok((await p.locator('#tpls .tpl').count()) === 1, '收藏分類只顯示收藏的模板');
  // 字幕檔
  await p.click('.tab[data-t="sub"]'); for (const k of ['srt', 'vtt']) { const [d] = await Promise.all([p.waitForEvent('download'), p.click(`#${k}Out`)]); const f = path.join(T, 's.' + k); await d.saveAs(f); const t = fs.readFileSync(f, 'utf8'); ok(k === 'vtt' ? /^WEBVTT\n\n1\n00:00:00\.200 --> 00:00:02\.800\n這是字幕測試/.test(t) : /^1\n00:00:00,200 --> 00:00:02,800\n這是字幕測試/.test(t), `匯出 ${k.toUpperCase()} 格式正確`); }
  // A06 取消與重試
  await p.evaluate(() => { window.__hl.S.q = 1080; }); await p.click('#exportBtn'); await p.waitForTimeout(400); await p.click('#expCancel'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => document.querySelector('#expDone').hidden || document.querySelector('#exp').hidden), 'A06 取消後不顯示完成'); const f2 = await exp('retry'); ok(pr(f2).streams.some((x) => x.width === 1080 && x.height === 1920), 'A06 取消後重試成功 1080x1920');
  ok(!errs.length, '沒有頁面錯誤 ' + JSON.stringify(errs)); await b.close(); fs.rmSync(T, { recursive: true });
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
