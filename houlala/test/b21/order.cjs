/* 有 B 格的影片（iPhone、很多手機拍的都是）：Safari 的解碼器有時照「解碼順序」吐畫面，不是播放順序。
   成片每一格都要是對的那一格，不可以前後顛倒、一頓一頓。畫面上用 8 條黑白直條記錄這是第幾格 */
const { open, ok, main, save, ff, path, T } = require('./lib.cjs'), { spawnSync } = require('child_process'), W = 360, H = 640;
const clip = (sec, bf) => { const o = path.join(T, `b${bf}.mp4`); ff('-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:r=30:d=${sec}`, '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo:d=${sec}`, '-vf', "geq=lum='if(mod(floor(N/pow(2,floor(X/(W/8)))),2),220,30)':cb=128:cr=128", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', '-g', '60', '-bf', '' + bf, '-x264-params', 'b-adapt=0:b-pyramid=normal:scenecut=0', '-c:a', 'aac', '-shortest', o); return o; };
const ids = (f) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-an', '-vf', 'scale=8:1:flags=area,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 26 }).stdout, o = []; for (let i = 0; i + 8 <= r.length; i += 8) { let v = 0; for (let k = 0; k < 8; k++) if (r[i + k] > 120) v |= 1 << k; o.push(v); } return o; };
// 假裝 Safari：把畫面改成照解碼順序交出來
const DECODE_ORDER = () => { const V = window.VideoDecoder; window.__mixed = 0; window.VideoDecoder = class extends V { constructor(o) { const want = [], got = new Map(); let last = -1; super({ error: o.error, output: (f) => { got.set(f.timestamp, f); while (want.length && got.has(want[0])) { const t = want.shift(), x = got.get(t); got.delete(t); if (t < last) window.__mixed++; last = t; o.output(x); } } }); this._want = want; } decode(c) { this._want.push(c.timestamp); super.decode(c); } }; };
main(async () => {
  const run = async (kind, bf, cuts) => {
    const { b, p, errs } = await open(); if (kind) await p.evaluate(DECODE_ORDER); await p.setInputFiles('#file', clip(6, bf)); await p.waitForFunction(() => HLApp.vtotal > 5.9);
    const r = await p.evaluate(async (cuts) => { const S = HLApp.S; S.title.text = ''; S.filter = 'none'; S.outro.on = false; S.music.id = ''; S.pk.on = false; S.trans = 'none'; S.fx = Object.fromEntries(Object.keys(S.fx).map((k) => [k, false])); HLApp.clips[0].cuts = cuts; HLApp.rebuild(); const j = await HLApp.exportJob(360, {}); return { st: j.state, why: j.why || '', mixed: window.__mixed || 0 }; }, cuts);
    const got = ids(await save(p, 'o' + bf + (kind ? 'd' : 'n') + cuts.length)), want = []; for (let t = 0; t < 180; t++) if (!cuts.some((c) => t / 30 >= c.s - 1e-6 && t / 30 < c.e - 1e-6)) want.push(t);
    const bad = want.filter((x, i) => got[i] !== x).length, back = got.filter((x, i) => i && x < got[i - 1]).length; ok(r.st === 'done' && got.length === want.length && !bad && !errs.length && (!kind || r.mixed > 20), `${kind ? '照解碼順序吐畫面的瀏覽器' : '一般瀏覽器'}，${bf ? '有' : '沒有'} B 格${cuts.length ? '、中間剪掉兩段' : ''}：${got.length} 格，錯 ${bad} 格、倒退 ${back} 次${kind ? `（解碼器亂序 ${r.mixed} 次）` : ''} ${r.why}${errs.join('｜')}`); await b.close();
  };
  const cuts = [{ s: 1.5, e: 2.1 }, { s: 3.8, e: 4.6 }]; await Promise.all([run(1, 3, []).then(() => run(0, 3, cuts)), run(1, 3, cuts).then(() => run(0, 0, []))]);
});
