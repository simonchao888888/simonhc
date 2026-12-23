// 節拍偵測：自己做的鼓聲，速度與起點都已知
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
vm.runInThisContext(fs.readFileSync(new URL('../public/app/beat.js', import.meta.url), 'utf8'), { filename: 'beat.js' }); const { HLB } = globalThis;
const SR = 24000; let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function drums(bpm, off, sec, { noise = .004, drift = 0 } = {}) {
  const x = new Float32Array(SR * sec), hits = []; let t = off, i = 0; while (t < sec - .3) { hits.push([t, i % 4 === 1 || i % 4 === 3 ? 's' : 'k']); hits.push([t + 30 / bpm, 'h']); t += 60 / bpm * (1 + drift * Math.sin(i / 9)); i++; }
  for (const [at, k] of hits) for (let n = 0, p = Math.round(at * SR); n < SR * .22 && p + n < x.length; n++) { const s = n / SR; x[p + n] += k === 'k' ? .8 * Math.exp(-s * 18) * Math.sin(2 * Math.PI * (50 * s + 9 * (1 - Math.exp(-s * 40)))) : k === 's' ? .4 * Math.exp(-s * 28) * rnd() : .12 * Math.exp(-s * 90) * rnd(); }
  for (let n = 0; n < x.length; n++) x[n] += noise * rnd(); return { x, beats: hits.filter((h) => h[1] !== 'h').map((h) => h[0]) };
}
const err = (r, beats) => Math.max(...beats.slice(1, -1).map((t) => { const p = HLB.beatAt(r, t); return Math.abs(p - Math.round(p)) * 60 / r.bpm; }));
for (const [bpm, off] of [[70, .37], [100, .1], [118, .52], [128, 0], [140, .21]]) test(`每分鐘 ${bpm} 拍、從第 ${off} 秒開始`, () => { const { x, beats } = drums(bpm, off, 40), r = HLB.detect(x, SR); assert.ok(r); assert.ok(Math.abs(r.bpm / bpm - 1) < .01, r.bpm + ''); assert.ok(err(r, beats) < .03, '最大誤差 ' + err(r, beats)); });
test('速度略有快慢也跟得上', () => { const { x, beats } = drums(110, .3, 60, { drift: .02 }), r = HLB.detect(x, SR); assert.ok(r); assert.ok(err(r, beats) < .05, '最大誤差 ' + err(r, beats)); });
test('沒有節奏、沒有聲音時不亂猜', () => { assert.equal(HLB.detect(new Float32Array(SR * 20), SR), null); const n = new Float32Array(SR * 30); for (let i = 0; i < n.length; i++) n[i] = .2 * rnd(); assert.equal(HLB.detect(n, SR), null); });
