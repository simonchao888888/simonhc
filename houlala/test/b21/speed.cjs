/* 影片速度：整支、單段、標記的區間。成片長度、聲音與畫面的位置、音調都要對；預覽能播過變速的地方；能復原、能重新開啟 */
const { open, ok, main, save, pcm, ff, path, T, luma } = require('./lib.cjs');
// 第 1、3、5… 秒：畫面閃白 0.2 秒，同時有一聲 0.2 秒的 1000 Hz；其餘時間是小聲的 300 Hz
const clip = (sec) => { const o = path.join(T, 'sp.mp4'); ff('-f', 'lavfi', '-i', `color=c=0x303030:s=360x640:r=30:d=${sec}`, '-f', 'lavfi', '-i', `aevalsrc='.5*sin(2*PI*1000*t)*between(mod(t,2),1,1.2)+.02*sin(2*PI*300*t)':s=48000:d=${sec}`, '-vf', "drawbox=c=white:t=fill:enable='between(mod(t,2),0.999,1.199)'", '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-g', '60', '-c:a', 'aac', '-b:a', '160k', o); return o; };
const beeps = (f) => { const R = 16000, a = pcm(f, R), W = 32, out = []; let c = null, q = 0; for (let i = 0; i + W < a.length; i += W) { let e = 0; for (let k = 0; k < W; k++) e = Math.max(e, Math.abs(a[i + k])); if (e > .15) { if (!c) { c = { i, z: 0 }; out.push(c); } c.end = i + W; q = 0; } else if (c && ++q > 15) c = null; }
  return out.map((x) => { let z = 0; const s = x.i + 200, e = x.end - 200; for (let k = s + 1; k < e; k++) if (a[k - 1] < 0 && a[k] >= 0) z++; return { t: x.i / R, d: (x.end - x.i) / R, hz: z * R / Math.max(1, e - s) }; }); };
const flashes = (f) => { const l = luma(f), out = []; let on = 0; l.forEach((x, i) => { const v = Array.isArray(x) ? x[1] : x.y ?? x.v ?? x, t = Array.isArray(x) ? x[0] : x.t ?? i / 30; if (v > 140 && !on) out.push(t); on = v > 140; }); return out; };
const plain = (p) => p.evaluate(() => { const S = HLApp.S; S.outro.on = false; S.music.id = ''; S.pk.on = false; HLApp.rebuild(); });
async function check(p, name, want, dur, wid) {
  const j = await p.evaluate(async () => { const j = await HLApp.exportJob(360); return { st: j.state, why: j.why, dur: j.dur }; }); if (!ok(j.st === 'done', `${name}：匯出完成 ${j.why || ''}`)) return; const f = await save(p, 'o' + Date.now()), b = beeps(f), v = flashes(f), err = (a) => (a.length === want.length ? Math.max(...a.map((x, i) => Math.abs(x - want[i]))) : 9);
  ok(Math.abs(j.dur - dur) < .02, `${name}：成片 ${j.dur.toFixed(2)} 秒`); const ea = err(b.map((x) => x.t)), ev = err(v); ok(ea < .035 && ev < .05, `${name}：聲音最多差 ${(ea * 1000).toFixed(0)}、畫面最多差 ${(ev * 1000).toFixed(0)} 毫秒${ea > 1 || ev > 1 ? JSON.stringify([b, v, want]) : ''}`);
  ok(b.every((x) => Math.abs(x.hz - 1000) < 25), `${name}：音調不變（${b.map((x) => x.hz.toFixed(0)).join(' ')} Hz）`); ok(b.every((x, i) => Math.abs(x.d - wid[i]) < .035), `${name}：聲音長短跟著變（${b.map((x) => x.d.toFixed(2)).join(' ')} 秒）`);
}
main(async () => {
  const src = clip(12), start = async (o) => { const x = await open(o); await x.p.setInputFiles('#file', src); await x.p.waitForFunction(() => HLApp.vtotal > 11); await plain(x.p); return x; };
  const od = [1, 3, 5, 7, 9, 11];
  await Promise.all([(async () => {
    const { b, p, errs } = await start(); await p.click('.tab[data-t="clips"]');
    await p.click('#speeds [data-v="2"]'); await check(p, '整支 2 倍', od.map((x) => x / 2), 6, od.map(() => .1));
    await p.click('#speeds [data-v="0.5"]'); await check(p, '整支 0.5 倍', od.map((x) => x * 2), 24, od.map(() => .4)); ok(!errs.length, '沒有程式錯誤 ' + errs.join('|')); await b.close();
  })(), (async () => {
    const { b, p, errs } = await start(); await p.click('.tab[data-t="clips"]');
    await p.evaluate(() => { const c = HLApp.clips[0].id; HLApp.S.subs = [{ id: 'a', clip: c, s: 3, e: 5, text: '前面兩字後面兩字', del: false }]; HLApp.S.trans = 'fade'; HLApp.rebuild(); });
    await p.evaluate(() => HLApp.seek(4)); await p.click('#tlIn'); await p.evaluate(() => HLApp.seek(8)); await p.click('#tlOut'); await p.click('#spScope [data-v="rng"]'); await p.click('#speeds [data-v="0.5"]'); await p.waitForTimeout(500);
    const s = await p.evaluate(() => ({ n: HLApp.clips.map((c) => [c.in, c.out, c.sp || 1]), v: HLApp.vtotal, t: HLApp.S.subs.map((x) => x.text), seg: HLApp.segs.map((g) => HLApp.toTL(g.c.id, (g.s + g.e) / 2)), bk: HLApp.segs.map((g) => { const T = HLApp.toTL(g.c.id, g.s + 1); return HLApp.toSrc(T).st - g.s; }) }));
    ok(s.n.length === 3 && Math.abs(s.v - 16) < .02 && s.n[1][2] === .5 && s.n[0][2] === 1 && s.n[2][2] === 1, `只有標記的區間變慢 ${JSON.stringify(s.n)}`); ok(s.t.join('') === '前面兩字後面兩字' && s.t.length === 2, `跨在切點上的字幕分成兩句 ${s.t.join('｜')}`); ok(s.bk.every((x) => Math.abs(x - 1) < .001), '時間換算來回一致');
    const want = [1, 3, 6, 10, 13, 15]; await check(p, '中間 4～8 秒放慢一半', want, 16, [.2, .2, .4, .4, .2, .2]);
    // 預覽：從變速前 0.7 秒播到變速後
    const pv = await p.evaluate(async () => { HLApp.S.trans = 'none'; HLApp.rebuild(); HLApp.playRange(3.3, 6); const r = [], t = performance.now(); while (performance.now() - t < 6000) { await new Promise((q) => setTimeout(q, 60)); if (!HLApp.playing) break; const v = [...document.querySelectorAll('#vids video')].find((x) => !x.paused); if (v) r.push([HLApp.pos, v.playbackRate]); } return r; });
    ok(pv.length > 8 && pv.filter((x) => x[0] > 4.2).every((x) => x[1] === .5) && pv.filter((x) => x[0] < 3.9).every((x) => x[1] === 1) && pv[pv.length - 1][0] > 5.6, `預覽播到變速的地方會自動換速度（${pv.length} 次取樣，最後在 ${pv.at(-1)?.[0].toFixed(1)} 秒）`);
    await p.click('#undoBtn'); await p.waitForTimeout(300); await p.evaluate(() => { for (let i = 0; i < 6 && HLApp.clips.length > 1; i++) document.querySelector('#undoBtn').click(); }); ok(await p.evaluate(() => HLApp.clips.length === 1 && Math.abs(HLApp.vtotal - 12) < .02), '可以復原'); ok(!errs.length, '沒有程式錯誤 ' + errs.join('|')); await b.close();
  })(), (async () => {
    const { b, p, errs } = await start({ phone: true }); await p.evaluate(() => { HLApp.setTab('clips'); HLApp.seek(6); }); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#splitBtn').click()); await p.evaluate(() => HLApp.seek(8)); await p.waitForTimeout(300);
    await p.tap('#spScope [data-v="clip"]'); await p.tap('#speeds [data-v="3"]'); ok(await p.evaluate(() => (HLApp.clips[0].sp || 1) === 1 && HLApp.clips[1].sp === 3 && Math.abs(HLApp.vtotal - 8) < .02), '手機：只有目前這一段變成 3 倍'); await p.evaluate(() => HLApp.S.trans === 'none');
    await check(p, '後半段 3 倍', [1, 3, 5, 6 + 1 / 3, 7, 6 + 5 / 3], 8, [.2, .2, .2, .067, .067, .067]); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/speed.png' }); ok(!errs.length, '沒有程式錯誤 ' + errs.join('|')); await b.close();
  })()]);
});
