/* 顯示卡合成（glfx.js 的 mix）：33 套模板、三種強度，匯出的每一層都要和原本的畫法一樣。
   NOFILTER=1 模擬 Safari（畫布沒有濾鏡功能）。用匯出工作本身畫：同一個時間點各跑一次 g（顯示卡）和 d（一般畫布），攔截交給編碼器的影格，逐點比 */
const { open, ok, main, flat } = require('./lib.cjs'), fs = require('fs');
const LINES = ['大家好我是*主持人*', '現金流比*房價*更重要', '貸款*一千萬*每個月要付兩萬多塊', '記得按讚訂閱'], FILE = process.argv[2] || flat(8), ONLY = process.argv[3], Q = +(process.argv[4] || 360);
main(async () => {
  const { b, p, errs } = await open({ url: process.env.NOFILTER ? '?nofilter=1' : '' }); await p.setInputFiles('#file', FILE); await p.waitForFunction(() => HLApp.vtotal > 7);
  const r = await p.evaluate(async ([L, ONLY, Q]) => {
    const S = HLApp.S, c = HLApp.clips[0], out = [], VF = window.VideoFrame; let got = null, shots = {}; await HLApp.loadMedia?.();
    window.VideoFrame = new Proxy(VF, { construct(T, a) { const f = new T(...a); if (a[1] && a[0]?.getContext) got = createImageBitmap(f.clone ? a[0] : a[0]); return f; } }); Math.random = () => .37;
    const px = async (bm) => { const x = await bm, k = new OffscreenCanvas(x.width, x.height), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(x, 0, 0); return [g.getImageData(0, 0, x.width, x.height).data, x.width, x.height, k]; };
    const shot = async (path, T) => { got = null; const j = HLApp.startJob(Q, { bench: 1, path, from: T }), gx = j.gx; let used = null; const o = j.gx; await j.done; used = o ? o.hit : false; return got ? { d: await px(got), used, st: j.state, why: j.why, up: o?.uploads } : { st: j.state, why: j.why }; };
    const list = [...HLApp.TEMPLATES.map((t) => [t, null]), ...['bright', 'warm', 'cool', 'bw', 'vivid', 'jp', 'film', 'retro', 'cream', 'food', 'night'].map((f) => [HLApp.TEMPLATES[1], f])];
    for (const [t, flt] of list) { if (ONLY && t.id !== ONLY) continue; for (const lv of flt ? ['mid'] : ['low', 'mid', 'high']) {
      S.outro.on = false; S.trans = 'none'; S.adj.t = 0; S.subs = L.map((x, k) => ({ id: 's' + k, clip: c.id, s: k * 2, e: k * 2 + 1.8, text: x, del: false })); S.title.text = '現金流比\n*房價*更重要'; HLApp.applyTemplate(t.id, true); S.title.text = '現金流比\n*房價*更重要'; S.pk.lv = lv; S.trans = 'none'; S.outro.on = false; if (flt) { S.filter = flt; S.adj.t = flt === 'warm' ? .5 : flt === 'cool' ? -.5 : 0; }
      if (lv === 'high') { S.title.sticker = '🔥'; S.label = '重點'; S.fx.date = true; } await HLApp.ensureFont('現金流比房價更重要重點'); HLApp.rebuild();
      for (const T of flt ? [2.3] : [.1, 2.07, 2.75, 5.2]) {
        const g = await shot('g', T), d = await shot('d', T); if (!g.d || !d.d) { out.push([t.n + (flt || ''), lv, T, 'X', g.st + (g.why || ''), d.st + (d.why || '')]); continue; }
        const [A, W, H] = g.d, B = d.d[0]; let m = 0, s = 0, k = 0; for (let i = 0; i < A.length; i++) { if (i % 4 === 3) continue; const e = Math.abs(A[i] - B[i]); s += e; if (e > m) m = e; if (e > 24) k++; } out.push([t.n + (flt ? '／' + flt : ''), lv, T, g.used ? 1 : 0, +(s / (A.length * .75)).toFixed(3), m, k, g.up]);
        if ((k > W * H * .0006 || s / (A.length * .75) > 1.2) && Object.keys(shots).length < 6) { const u = async (c) => { const bl = await c.convertToBlob({ type: 'image/png' }); return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(bl); }); }; shots[t.id + (flt || '') + '_' + lv + '_' + T] = [await u(g.d[3]), await u(d.d[3])]; }
      } } } window.VideoFrame = VF; return { out, shots };
  }, [LINES, ONLY, Q]);
  if (process.env.SHOTS) for (const [k, [a, d]] of Object.entries(r.shots)) { fs.writeFileSync(`${process.env.SHOTS}/${k}_g.png`, Buffer.from(a.split(',')[1], 'base64')); fs.writeFileSync(`${process.env.SHOTS}/${k}_d.png`, Buffer.from(d.split(',')[1], 'base64')); }
  console.log('差最多的畫面：', [...r.out].sort((x, y) => y[6] - x[6]).slice(0, 8).map((x) => x.join(' ')).join('｜'));
  const R = r.out, no = R.filter((x) => x[3] === 'X'), used = R.filter((x) => x[3] === 1), LIM = Q * Q * 16 / 9 * 3 * .003, bad = used.filter((x) => x[4] > 2.2 || x[6] > LIM); // 影片轉 RGB 時的捨入約 1.3；縮圖的取樣方式不同，表情符號、亮片和高對比的邊緣會有一圈細線
  ok(!no.length, `每個畫面都有畫出來（${R.length} 個） ${no.slice(0, 5).map((x) => x.join(' ')).join('｜')}`); ok(!bad.length, `顯示卡合成 ${used.length} 個畫面，和原本的畫法一樣：平均差最多 ${Math.max(...used.map((x) => x[4]))}／255，差超過 24 的點最多 ${Math.max(...used.map((x) => x[6]))} 個 ${bad.slice(0, 14).map((x) => x.join(' ')).join('｜')}`);
  const names = [...new Set(R.filter((x) => x[3] === 0).map((x) => x[0]))]; console.log('照原本流程畫的模板：', names.join('、') || '無'); ok(names.length <= 3, `33 套裡大部分都能走顯示卡合成（只有 ${names.length} 套不行）`); ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
});
