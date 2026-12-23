/* 卡點驗收：匯出真正的影片，量「閃一下」出現的畫格和音樂拍點差多少。
   內建配樂 70／100／140 拍、起始位置不是 0、加速播放、循環之後，以及自己匯入的音樂（先偵測拍點） */
const { open, ok, main, flat, exportNow, pcm, luma, ff, path, T } = require('./lib.cjs'); const APP = path.join(__dirname, '../../public/app/music/'), only = process.argv[2];
const lagOf = (a, b, sr, at, max) => { let best = -1, bl = 0; const n = Math.min(a.length, sr * 6); for (let l = -Math.round(max * sr); l <= max * sr; l++) { let s = 0; for (let i = 0; i < n; i += 2) s += a[i] * (b[i + Math.round(at * sr) - l] || 0); if (s > best) { best = s; bl = l; } } return bl / sr; };
const CASES = [ // [名稱, 曲子, 每分鐘幾拍, 從第幾秒, 速度, 影片長度]
  ['70 拍', 'dawn', 70, 0, 1, 8], ['100 拍', 'stroll', 100, 0, 1, 8], ['140 拍', 'sport', 140, 0, 1, 8], ['140 拍、從第 2.5 秒開始、1.5 倍速', 'sport', 140, 2.5, 1.5, 12], ['100 拍、循環之後', 'dance', 100, 24, 1, 9], ['匯入的音樂', 'file', 140, 0, 1, 8],
];
main(async () => {
  const { b, p, errs } = await open(); const src = { 8: flat(8, 'f8'), 9: flat(9, 'f9'), 12: flat(12, 'f12') };
  const imp = path.join(T, 'my.mp3'); ff('-ss', '0.23', '-i', APP + 'sport.m4a', '-b:a', '160k', imp);
  for (const [name, id, bpm, off, speed, sec] of CASES.filter((c, i) => !only || only.split(',').includes('' + i))) {
    await p.evaluate(() => { HLApp.clips.length = 0; HLApp.rebuild(); }); await p.setInputFiles('#file', src[sec]); await p.waitForFunction((s) => HLApp.vtotal > s - .2, sec);
    if (id === 'file') { await p.evaluate(() => HLApp.setTab('audio')); await p.setInputFiles('#musicIn', imp); await p.waitForFunction(() => HLApp.S.music.bpm > 0, null, { timeout: 20000 }); ok(/偵測到每分鐘約 (70|140) 拍/.test(await p.textContent('#musBeatT')), await p.textContent('#musBeatT')); }
    else await p.evaluate(async (id) => HLApp.setMusic(id, await HLApp.musicBufFor(id), id), id);
    await p.evaluate(([off, speed]) => { const S = HLApp.S; S.speed = speed; S.music.offset = off; S.music.vol = .8; S.music.fade = false; S.music.loop = true; S.title.text = ''; S.subs = []; Object.keys(S.fx).forEach((k) => (S.fx[k] = k === 'flash')); HLApp.rebuild(); }, [off, speed]);
    const f = await exportNow(p, 360, 'o' + id + off), L = luma(f), base = [...L].map((x) => x[1]).sort((x, y) => x - y)[L.length >> 1], on = L.filter((x, i) => x[1] > base + 6 && !(i && L[i - 1][1] > base + 6)).map((x) => x[0]);
    // 實際聲音裡的拍點：先量匯出的音樂和原曲差多少，再用原曲的樂譜換算
    const srcF = id === 'file' ? imp : APP + id + '.m4a', S = pcm(srcF), A = pcm(f), lag = lagOf(A, S, 8000, off, .12), beat = 60 / bpm, start = id === 'file' ? .23 : 0, loop = Math.round(bpm / 32) * 4 * 240 / bpm, dur = sec / speed, beats = [];
    for (let k = 0; k < 400; k++) for (const rep of [0, 1]) { const t = k * beat - start + (rep ? loop : 0) - off + lag; if ((rep ? k * beat < loop : k * beat < loop - .01 || id === 'file') && t >= -.001 && t < dur - .05 && !beats.some((x) => Math.abs(x - t) < .01)) beats.push(t); } beats.sort((x, y) => x - y);
    const err = on.map((t) => beats.map((x) => t - x).sort((x, y) => Math.abs(x) - Math.abs(y))[0]), miss = beats.filter((x) => !on.some((t) => Math.abs(t - x) < .06)).length, w = Math.max(...err.map(Math.abs)) * 1000;
    ok(on.length > 5 && w <= 45 && miss <= (id === 'file' ? beats.length / 2 : 1), `${name}：${on.length} 次閃動、${beats.length} 個拍點，最大誤差 ${w.toFixed(0)} 毫秒，漏掉 ${miss}，音樂位置誤差 ${(lag * 1000).toFixed(1)} 毫秒`);
  }
  ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
});
