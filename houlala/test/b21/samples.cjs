/* 任何模板都不能把範例文字印到成片，而且第一格就要有完整標題：
   33 套模板逐一套用 → 真的匯出一小段 → 攔下畫到畫面上的每個字來檢查 */
const { open, ok, main, flat } = require('./lib.cjs'); const part = process.argv[2] ? process.argv[2].split('/').map(Number) : [1, 1];
const LINES = ['大家好我是主持人', '現金流比房價更重要', '貸款一千萬每個月要付兩萬多塊', '記得按讚訂閱'];
main(async () => {
  const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(8)); await p.waitForFunction(() => HLApp.vtotal > 7);
  await p.evaluate(() => { window.__draw = []; /* 只記錄匯出用的畫布，不記預覽 */ for (const P of [CanvasRenderingContext2D.prototype, window.OffscreenCanvasRenderingContext2D?.prototype].filter(Boolean)) { const o = P.fillText; P.fillText = function (t, x, y, ...a) { if (window.__on && this.canvas.id !== 'cv') { const m = this.getTransform(), al = this.textAlign, w = this.measureText(t).width, L = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x, X = (k) => (m.a * (L + k) + m.c * y + m.e) / this.canvas.width; __draw.push([String(t), this.globalAlpha, __frame, +Math.min(X(0), X(w)).toFixed(3), +Math.max(X(0), X(w)).toFixed(3)]); } return o.call(this, t, x, y, ...a); }; }
    window.__frame = 0; const VF = window.VideoFrame; window.VideoFrame = new Proxy(VF, { construct(t, a) { __frame++; return new t(...a); } }); });
  await p.evaluate(async () => { const c = HLApp.clips[0]; c.out = .5; HLApp.rebuild(); await HLApp.exportJob(240); c.out = 8; HLApp.rebuild(); }); // 頁面第一次匯出會先試跑幾格，先做掉，格數才準
  const ids = await p.evaluate(() => HLApp.TEMPLATES.map((t) => [t.id, t.n, (t.sample || '').replace(/\*/g, '')])); ok(ids.length === 33, `模板 ${ids.length} 套`); const all = ids.map((x) => x[2]).filter(Boolean); let n = 0, bad = [], first = [], none = [], src = [];
  for (const [i, [id, name]] of ids.entries()) {
    if (i % part[1] !== part[0] - 1) continue; n++;
    const r = await p.evaluate(async ([id, L]) => {
      const S = HLApp.S, c = HLApp.clips[0], flush = async () => { while (HLApp.job?.state === 'run') { HLApp.job.cancel(); await HLApp.job.done; } /* 背景匯出先停掉，格數才會從 0 算起 */ __draw.length = 0; __frame = 0; __on = true; const j = await HLApp.exportJob(240); __on = false; return j.state === 'done' ? __draw.slice() : [['匯出失敗 ' + j.why, 0, 0, 0, 0]]; };
      S.outro.on = false; S.subs = []; S.title.text = ''; HLApp.rebuild(); HLApp.applyTemplate(id, true); const empty = S.title.text;
      c.in = 0; c.out = 8; S.subs = L.map((t, k) => ({ id: 's' + k, clip: c.id, s: k * 2, e: k * 2 + 1.8, text: t, del: false })); HLApp.rebuild(); S.title.text = ''; HLApp.applyTemplate(id, true); const title = S.title.text; if (!title) S.title.text = L[1]; c.out = .5; HLApp.rebuild(); await HLApp.ensureFont(title); const d = await flush(); c.out = 8; HLApp.rebuild(); return { empty, title, used: S.title.text, d };
    }, [id, LINES]);
    const text = r.d.map((x) => x[0]).join(''), t0 = r.used.replace(/\*/g, ''), hit = all.filter((s) => text.includes(s) || r.title.replace(/\*/g, '').includes(s) || r.empty.replace(/\*/g, '').includes(s)); if (hit.length || /匯出失敗/.test(text)) bad.push(`${name}：${hit.join('、') || text.slice(0, 60)}`);
    if (r.empty) none.push(name); const f0 = r.d.filter((x) => x[2] === 0 && x[1] >= .99 && x[3] >= -.001 && x[4] <= 1.001).map((x) => x[0]).join(''), want = [...t0.replace(/\s/g, '')]; let at = 0; for (const ch of f0) if (ch === want[at]) at++; if (at < want.length) first.push(`${name}（${t0}）第一格畫到的字：${f0.slice(0, 40)}`); // 第一格：每個字都要不透明、都在畫面裡
    if (r.title && !LINES.some((l) => l.includes(r.title.replace(/[*，。？！\s]/g, '').slice(0, 5)))) src.push(name + '：' + r.title);
  }
  ok(!bad.length, `${n} 套模板的成片都沒有範例文字 ${bad.join('｜')}`); ok(!none.length, `還沒有字幕時不會自己填標題 ${none.join('、')}`); ok(!first.length, `第一格就有完整、不透明的標題 ${first.join('｜').slice(0, 500)}`); ok(!src.length, `標題都來自逐字稿 ${src.join('｜')}`);
  ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
});
