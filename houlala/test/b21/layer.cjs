/* 標題、字幕停下來時只畫一次存成圖層（app.js 的 layer）：33 套模板 × 三種強度，圖層畫面要和每格重畫的一樣 */
const { open, ok, main, flat } = require('./lib.cjs');
const LINES = ['大家好我是*主持人*', '現金流比*房價*更重要', '貸款*一千萬*每個月要付兩萬多塊', '記得按讚訂閱'];
main(async () => {
  const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(8)); await p.waitForFunction(() => HLApp.vtotal > 7);
  const r = await p.evaluate(async (L) => {
    const S = HLApp.S, c = HLApp.clips[0], out = [], frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const grab = async () => { HLApp.touch(); await frame(); const cv = HLApp.cv; return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; };
    for (const t of HLApp.TEMPLATES) for (const lv of ['low', 'mid', 'high']) {
      S.outro.on = false; S.subs = L.map((x, k) => ({ id: 's' + k, clip: c.id, s: k * 2, e: k * 2 + 1.8, text: x, del: false })); S.title.text = '現金流比\n*房價*更重要'; HLApp.applyTemplate(t.id, true); S.title.text = '現金流比\n*房價*更重要'; if (S.pk) S.pk.lv = lv; S.fx.grain = false; await HLApp.ensureFont('現金流比房價更重要'); HLApp.rebuild();
      for (const T of [3.4, 5.2]) { HLApp.seek(T); await frame(); while ([...document.querySelectorAll('#vids video')].some((v) => v.seeking)) await frame(); /* 電腦忙的時候跳轉比較慢，沒等到就會拍到上一套模板的畫面 */ await frame(); await new Promise((r) => setTimeout(r, 25)); HLApp.cv._ly = null; const a = await grab(); await grab(); const n = await grab(); let m = 0, k = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - n[i]); if (d > m) m = d; if (d > 12) k++; } out.push([t.n, lv, T, m, k, Object.values(HLApp.cv._ly || {}).filter((o) => o.y != null).length]); }
    } return out;
  }, LINES);
  const bad = r.filter((x) => x[4] > 40), used = r.filter((x) => x[5] > 0).length; ok(!bad.length, `${r.length} 個畫面，圖層和重畫一樣（最大差 ${Math.max(...r.map((x) => x[3]))}／255） ${bad.slice(0, 12).map((x) => x.join(' ')).join('｜')}`); ok(used > r.length * .8, `真的有用到圖層：${used}／${r.length}`);
  ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
});
