/* 成片的聲音：每台裝置都要有聲音、而且和畫面對得上。
   為什麼要測：Safari 內建的 AAC 編碼器會給錯誤的聲音設定（WebKit 302253），照著寫進 MP4，成片在 iPhone 上就沒有聲音 */
const { open, ok, main, save, pcm, ff, path, T, SAFARI } = require('./lib.cjs'), { spawnSync } = require('child_process');
// 每 2 秒一聲短音（第 1、3、5… 秒），聲音最前面也有一聲
const beeps = (sec, n) => { const o = path.join(T, n + '.mp4'); ff('-f', 'lavfi', '-i', `color=c=gray:s=360x640:r=30:d=${sec}`, '-f', 'lavfi', '-i', `aevalsrc='.5*sin(2*PI*1000*t)*(between(mod(t,2),1,1.04)+lt(t,.03))':s=48000:d=${sec}`, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-g', '60', '-c:a', 'aac', '-b:a', '160k', '-ac', '2', '-shortest', o); return o; };
const onsets = (f) => { const a = pcm(f, 48000), W = 48, out = []; let on = 0; for (let i = 0; i + W < a.length; i += W) { let e = 0; for (let k = 0; k < W; k++) e = Math.max(e, Math.abs(a[i + k])); if (e > .12 && !on) out.push(i / 48000); on = e > .12 ? 30 : Math.max(0, on - 1); } return out; };
const probe = (f) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-f', 'null', '-']), p = JSON.parse(ff('-version') && spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_streams', '-show_data', '-of', 'json', f]).stdout).streams[0] || {}; return { err: String(r.stderr).trim().slice(0, 160), codec: p.codec_name, sr: p.sample_rate, ch: p.channels, asc: ((p.extradata || '').match(/: ((?:[0-9a-f]{4} ?)+)/) || [])[1]?.trim() }; };
// 各聲短音的位置和原片差多少（編碼器暖機會吃掉最前面 0.021 秒，之後的位置不受影響）
const off = (f, sec) => { const a = onsets(f), want = [0]; for (let t = 1; t < sec - .1; t += 2) want.push(t); return { n: a.length === want.length, max: a.length === want.length ? Math.max(...a.map((x, i) => Math.abs(x - want[i]) - (i ? 0 : .0213))) * 1000 : 999, a }; };
const good = (f, sec, k, extra = '') => { const p = probe(f), o = off(f, sec); return ok(!p.err && p.codec === 'aac' && p.sr === '48000' && p.ch === 2 && p.asc?.startsWith('1190') && o.n && o.max < 8, `${k}：成片有聲音，位置最多差 ${o.max.toFixed(1)} 毫秒${extra}（設定 ${p.asc}）${p.err ? ' ' + p.err : ''}`); };
const plain = (p) => p.evaluate(() => { const S = HLApp.S; S.outro.on = false; S.music.id = ''; S.pk.on = false; HLApp.rebuild(); });
const run = (p, q = 360) => p.evaluate(async (q) => { const j = await HLApp.exportJob(q, {}); return { st: j.state, why: j.why || '', aenc: localStorage['hl:aenc'] || '', native: window.__native || 0 }; }, q);
main(async () => {
  const src = beeps(12, 'beep');
  const start = async (f) => { const x = await open(); if (f) await f(x); await x.p.setInputFiles('#file', src); await x.p.waitForFunction(() => HLApp.vtotal > 11); await plain(x.p); return x; };
  const cases = [
    async () => { const { b, p } = await start(({ p }) => p.evaluate(SAFARI)), r = await run(p); ok(r.st === 'done' && !r.native, `像 Safari 的瀏覽器：用自己的編碼器，不用內建的 ${r.why}`); good(await save(p, 's1'), 12, '像 Safari 的瀏覽器'); await b.close(); },
    async () => { const { b, p, errs } = await start(async ({ ctx, p }) => { await ctx.route(/aac-enc\.js\?v=/, (r) => r.abort()); await p.evaluate(SAFARI); }), r = await run(p); ok(r.st === 'done' && r.native && !r.aenc, `自己的編碼器載不進來：改用內建的，下次還是先試自己的 ${r.why}`); good(await save(p, 's2'), 12, '內建編碼器給錯誤的設定'); ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close(); },
    async () => { const { b, p, ctx } = await start(); await p.evaluate(async () => { await HLApp.loadMedia(); await HLApp.fastSupport(360); await HLApp.warmAac(); }); await ctx.setOffline(true); const r = await run(p); await ctx.setOffline(false); ok(r.st === 'done', `選好影片後斷網：照樣匯出 ${r.why}`); good(await save(p, 's3'), 12, '斷網匯出'); await b.close(); },
    async () => { const { b, p } = await start(); await p.evaluate(async () => { HLApp.S.speed = .5; HLApp.rebuild(); const d = HLApp.exportJob(360, {}); await new Promise((r) => { const t = setInterval(() => { if (HLApp.job.p > .15) { clearInterval(t); r(); } }, 20); }); HLApp.job.cancel(); await d; HLApp.S.speed = 1; HLApp.rebuild(); }); const r = await run(p); good(await save(p, 's4'), 12, '取消後馬上重做', `，${r.st}`); const r2 = await run(p, 540); good(await save(p, 's5'), 12, '同一頁再匯出一次', `，${r2.st}`); await b.close(); },
  ];
  await Promise.all([cases[0]().then(cases[2]), cases[1]().then(cases[3])]);
});
