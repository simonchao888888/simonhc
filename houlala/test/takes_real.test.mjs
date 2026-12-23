/* 用真正的雲端辨識結果檢查重講、口吃、語助詞（test/fixtures/*.json）
   內容是自己寫的測試講稿＋合成語音；ref 是原稿與每句的時間，tag：ng＝故意重講、mk＝「我重講一次」之類的口令、fil＝語助詞。env 是每 0.02 秒的音量曲線（沒有原始聲音） */
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
for (const f of ['asr-audio.js', 'text.js', 'talk.js', 'takes.js', 'vendor/pinyin-pro.min.js']) vm.runInThisContext(fs.readFileSync(new URL('../public/app/' + f, import.meta.url), 'utf8'), { filename: f });
const { HLT, pinyinPro } = globalThis, py = (t) => pinyinPro.pinyin(t, { toneType: 'none', type: 'array' });
const load = (n) => { const r = JSON.parse(fs.readFileSync(new URL(`./fixtures/${n}.json`, import.meta.url), 'utf8')), e = Buffer.from(r.env, 'base64'), a = new Float32Array(e.length * 320); for (let i = 0; i < e.length; i++) { const v = 10 ** (e[i] / 42 - 6); for (let k = 0; k < 320; k++) a[i * 320 + k] = k & 1 ? v : -v; } return { ...r, a }; };
for (const [n, must] of [['fin180', 5], ['house60', 1], ['ng75', 9], ['ng75b', 9]]) {
  const r = load(n), raw = HLT.charsOf(r.lines.map((x, i) => ({ ...x, id: i }))), cs = HLT.refine(raw, r.a), cuts = HLT.takes(cs, { a: r.a, py }), on = cuts.filter((c) => !c.off);
  const hit = (x) => on.reduce((s, c) => s + Math.max(0, Math.min(c.e, x.e - .04) - Math.max(c.s, x.s + .02)), 0) / (x.e - x.s - .06), isCut = (x) => /^(ng|mk)$/.test(x.tag) || (x.tag === 'fil' && /^(嗯|呃|就是)，$/.test(x.text));
  test(`${n}：刻意重講與語助詞全部找到`, () => { const miss = r.ref.filter((x) => isCut(x) && hit(x) < .85); assert.equal(r.ref.filter(isCut).length, must); assert.deepEqual(miss.map((x) => x.text), []); });
  test(`${n}：沒有誤刪有意義的句子`, () => assert.deepEqual(r.ref.filter((x) => !x.tag && hit(x) > .03).map((x) => x.text), []));
  test(`${n}：剪接處留有呼吸，沒有吃字`, () => {
    const V = HLT.voice(r.a), loud = (t) => !V.q.some(([a, b]) => t >= a && t <= b), keep = r.ref.filter((x) => !isCut(x) && x.tag !== 'fil');
    for (const c of on) for (const x of keep) { assert.ok(Math.min(c.e, x.e - .05) - Math.max(c.s, x.s + .03) <= .02, `${x.text} 被剪到 ${c.s}–${c.e}`); }
    for (const c of on.filter((y) => y.k === 'rep')) assert.ok(!loud(c.s) || !loud(c.e), `${c.txt} 的剪接點落在說話聲裡`);
  });
  test(`${n}：剪掉的字不會留在字幕`, () => { const t = HLT.relines(cs, cuts).filter((l) => !on.some((c) => c.s <= l.s + .02 && c.e >= l.e - .02)).map((l) => l.text).join(''); assert.ok(!/重講一次|我重來|[嗯呃]/.test(t), t); });
}
