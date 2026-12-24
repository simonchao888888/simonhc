/* iPhone 的空間音訊：一支影片有兩條聲音軌（一般 AAC＋空間音訊 apac），只有 AAC 那條讀得了。不管排在前面或後面，辨識和成片都要用到 AAC 那條，不可以變成沒有聲音 */
const { open, ok, main, ff, fs, path, T, exportNow, pcm } = require('./lib.cjs');
const tone = (x, f, sr) => { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { a += x[i] * Math.cos(2 * Math.PI * f * i / sr); b += x[i] * Math.sin(2 * Math.PI * f * i / sr); } return Math.hypot(a, b) / x.length * 2; }; // 某個頻率有多大聲
main(async () => {
  const mk = (first) => { // AAC 那條是 440 Hz，另一條是 1000 Hz；再把另一條的格式代號改成 apac
    const f = path.join(T, `two${first ? 1 : 0}.mov`), a = ['-f', 'lavfi', '-i', 'sine=f=440:r=48000:d=8'], x = ['-f', 'lavfi', '-i', 'sine=f=1000:r=48000:d=8']; ff('-f', 'lavfi', '-i', 'color=c=gray:s=360x640:r=30:d=8', ...(first ? [...x, ...a] : [...a, ...x]), '-map', '0:v', '-map', '1:a', '-map', '2:a', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ac', '2', f);
    const b = fs.readFileSync(f), at = []; for (let i = b.indexOf('stsd'); i >= 0; i = b.indexOf('stsd', i + 4)) if (b.toString('latin1', i + 16, i + 20) === 'mp4a') at.push(i + 16); if (at.length !== 2) throw new Error('測試影片不對 ' + at.length); b.write('apac', at[first ? 0 : 1], 'latin1'); fs.writeFileSync(f, b); return f; };
  for (const first of [0, 1]) for (const full of [0, 1]) {
    const name = `空間音訊排在${first ? '前面' : '後面'}・${full ? '完整讀取（備援）' : '快速讀取'}`, { b, p, errs } = await open(); if (full) await p.evaluate(async () => { await HLApp.loadMedia(); const o = HLVD.parse; HLVD.parse = async (f) => { const r = await o(f); return r && window.__full ? { ...r, info: { ...r.info, isFragmented: true } } : r; }; window.__full = 1; });
    await p.setInputFiles('#file', mk(first)); await p.waitForFunction(() => HLApp.vtotal > 7.5, null, { timeout: 20000 });
    const a = Float32Array.from(await p.evaluate(async () => Array.from((await HLApp.decode16k(HLApp.clips[0])).slice(16000, 32000)))), k = [tone(a, 440, 16000), tone(a, 1000, 16000)]; await p.evaluate(() => { window.__full = 0; HLApp.S.outro.on = false; HLApp.rebuild(); });
    const o = pcm(await exportNow(p, 360, 'two')).slice(8000, 16000), m = [tone(o, 440, 8000), tone(o, 1000, 8000)]; ok(k[0] > .05 && k[1] < k[0] * .05 && m[0] > .05 && m[1] < m[0] * .05, `${name}：辨識用的聲音 ${k.map((v) => v.toFixed(3)).join('／')}，成片的聲音 ${m.map((v) => v.toFixed(3)).join('／')}（AAC／另一條）`); ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
  }
});
