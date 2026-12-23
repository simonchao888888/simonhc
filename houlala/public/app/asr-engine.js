/* 雲端字幕辨識流程（只傳聲音、不傳影片）：
   在安靜處切成 22～29 秒 → 同時送 6 段 → 失敗重試一次 → 還是失敗，只有那一段改用本機辨識 → 依原始時間合併。
   額度用完（429）時，剩下的段落全部改用本機。伺服器不保存聲音與文字 */
'use strict';
(() => {
const SR = 16000, T1 = 22000, T2 = 16000;
const enc = new TextEncoder();
function body(job, words, f) {
  const wav = HLA.adpcmWav(f), h = enc.encode(JSON.stringify({ job, words })), u = new Uint8Array(4 + h.length + wav.length);
  new DataView(u.buffer).setUint32(0, h.length, true); u.set(h, 4); u.set(wav, 4 + h.length); return u;
}
const err = (kind, message, extra) => Object.assign(new Error(message), { kind }, extra);
async function post(url, u, ms, signal) {
  const ac = new AbortController(), stop = () => ac.abort(), to = setTimeout(stop, ms);
  if (signal) { if (signal.aborted) stop(); else signal.addEventListener('abort', stop, { once: true }); }
  try {
    let r; try { r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: u, signal: ac.signal }); }
    catch (e) { if (signal?.aborted) throw err('cancel', '已停止'); throw err(ac.signal.aborted ? 'timeout' : 'network', ac.signal.aborted ? '雲端辨識太久沒有回應' : '網路連不上'); }
    let j = null; try { j = await r.json(); } catch (e) { if (signal?.aborted) throw err('cancel', '已停止'); if (ac.signal.aborted) throw err('timeout', '雲端辨識太久沒有回應'); }
    if (j && j.ok) return j;
    if (r.status === 429 && j?.quota) throw err('quota', j.error || '雲端辨識額度已用完', { quota: j.quota, resetAt: j.resetAt });
    if (r.status === 503) throw err('off', j?.error || '雲端辨識沒有開啟');
    throw err(r.status >= 500 || r.status === 429 ? 'server' : 'bad', j?.error || `雲端辨識失敗（${r.status}）`);
  } finally { clearTimeout(to); signal?.removeEventListener('abort', stop); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 沒有人聲或很小聲的地方，模型會憑空寫出這些字幕組字樣
const GHOST = /字幕|視聴|ありがとう|作成者|李宗盛|作詞|作曲|編曲|詞曲|[ぁ-ゖァ-ヺ]{2}|[가-힣]{2}/;
const HALLU = /amara|視聴|作成者|[ぁ-ゖァ-ヺ]{3}|[가-힣]{3}|字幕由|字幕提供|字幕志願|請不吝點贊|點贊.{0,4}訂閱.{0,4}轉發|訂閱.{0,4}轉發.{0,4}打賞|打賞支持|明鏡與點點|點點欄目|字幕組|^\s*(謝謝|感謝|多謝)(大家)?(觀看|收看|收聽)[。！!]*\s*$|^\s*[(（\[【].*[)）\]】]\s*$|^\s*(www\.|https?:)/i;

/* a：16 kHz 單聲道。回傳 { parts:[{s,e,cs}], failed:[{s,e,why}], cloudSec, localSec, quota, notes }
   conv：簡轉繁、fix：詞庫校正（文字→文字）；local(f, 起點秒數)：本機辨識一小段，回傳 [[字詞, 起, 訖], …]（相對於這一段的秒數） */
async function run(a, { from = 0, to = a.length / SR, spans, words = [], conv = (x) => x, fix = (x) => x, local = null, cloud = true, conc = 6, url = '/api/asr', signal, onSpan = () => {}, onState = () => {} } = {}) {
  const sp = spans || HLA.cutSpans(a, { from, to }), job = 'j' + Math.random().toString(36).slice(2, 12).padEnd(10, '0') + Date.now().toString(36);
  const e = HLA.energy(a), q = HLA.quietLevel(e), loud = (x, y) => { let n = 0; for (let k = Math.max(0, Math.floor(x / .02)), m = Math.min(e.length, Math.ceil(y / .02)); k < m; k++) if (e[k] >= q.thr) n++; return n * .02; };
  const st = { parts: new Array(sp.length).fill(null), failed: [], fell: [], cloudSec: 0, localSec: 0, quota: '', off: cloud ? '' : 'local', resetAt: 0, holes: 0, total: sp.reduce((x, [s, t]) => x + t - s, 0) };
  const clean = (cs) => { if (!cs.length) return cs; const t = HLT.toText(cs); if (HALLU.test(conv(t)) && cs.length < 40) return []; return HLT.unloop(HLT.retext(cs, fix(conv(t)))); };
  const toWords = (j, s) => { const w = []; for (const g of j.segs || []) { if (g.np > .85 && g.lp < -1) continue; if (g.w && g.w.length) for (const x of g.w) w.push([x[0], s + x[1], s + x[2]]); else if (g.t) w.push([g.t, s + g.s, s + g.e]); } return w; };
  const ask = async (s, t, w = words) => { // 一段送雲端，失敗重試一次
    const f = a.subarray(Math.round(s * SR), Math.round(t * SR)), u = body(job, w, f);
    for (let k = 0; ; k++) {
      try { const j = await post(url, u, k ? T2 : T1, signal); st.cloudSec += t - s; return toWords(j, s); }
      catch (x) { if (x.kind === 'cancel' || x.kind === 'quota' || x.kind === 'off' || x.kind === 'bad' || k) throw x; await wait(500); }
    }
  };
  // 漏聽的地方（人在講話但沒有字）單獨再辨識一次補回來；多聽後面 1.6 秒，用重疊的字接回原本的句子。補不到就維持原樣
  const refill = async (cs, s, t) => {
    const hs = HLT.holes(cs, s, t, loud).slice(0, 4); if (!hs.length) return cs;
    const got = await Promise.all(hs.map(async (h) => { try { return HLT.toChars(await ask(Math.max(s, h.s - .05), Math.min(t, h.e + (h.i < cs.length ? 1.6 : 0)))); } catch (x) { if (x.kind === 'quota') st.quota = x.quota; return []; } }));
    const out = []; let i = 0;
    hs.forEach((h, k) => {
      let g = got[k]; while (i < h.i) out.push(cs[i++]);
      const tx = HLT.plain(g); if (!g.length || GHOST.test(tx) || GHOST.test(conv(tx)) || HLT.wlen(g) > (g[g.length - 1].e - g[0].s) * 10 + 2) return;
      const rest = cs.slice(h.i, h.i + 14), gt = HLT.plain(g).normalize(); let cut = -1;
      for (let L = Math.min(g.length, rest.length); L >= 1 && cut < 0; L--) { // 新辨識的結尾＝原本接下來的字
        for (let z = g.length; z >= Math.max(L, g.length - 3); z--) if (gt.length === g.length && gt.slice(z - L, z) === HLT.plain(rest.slice(0, L)) && (L > 1 || z === g.length)) { cut = z - L; break; }
      }
      if (cut < 0) { const lim = h.drop && cs[h.i] ? cs[h.i].e - .3 : h.e; cut = g.findIndex((x) => x.e > lim + .05); if (cut < 0) cut = g.length; }
      g = g.slice(0, cut); if (!g.length) return; st.holes++;
      out.push(...g); if (h.drop && cs[h.i]) { const x = cs[h.i]; out.push({ ...x, s: Math.max(g[g.length - 1].e, x.e - .35) }); i = h.i + 1; }
    });
    while (i < cs.length) out.push(cs[i++]);
    return out;
  };
  const back = []; let done = 0; // 要改用本機的段落
  const finish = (i, cs, how) => { const [s, t] = sp[i]; st.parts[i] = { s, e: t, cs, how }; done += t - s; onSpan(i, st.parts[i]); onState({ done, total: st.total, how, quota: st.quota }); };
  let next = 0;
  const worker = async () => {
    while (next < sp.length) {
      const i = next++, [s, t] = sp[i];
      if (signal?.aborted) throw err('cancel', '已停止');
      if (st.off || st.quota) { back.push([i, st.quota ? 'quota' : 'off']); continue; }
      try { let cs = HLT.toChars(await ask(s, t)); cs = await refill(cs, s, t); finish(i, clean(cs), 'cloud'); }
      catch (x) {
        if (x.kind === 'cancel') throw x;
        if (x.kind === 'quota') { st.quota = x.quota; st.resetAt = x.resetAt || 0; } else if (x.kind === 'off') st.off = 'off';
        back.push([i, x.kind, x.message]);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(conc, sp.length) }, worker));
  // 本機辨識一次只跑一段（記憶體考量）
  back.sort((x, y) => x[0] - y[0]);
  let localErr = null;
  for (const [i, kind, msg] of back) {
    const [s, t] = sp[i];
    if (signal?.aborted) throw err('cancel', '已停止');
    if (!local || localErr) { st.failed.push({ i, s, e: t, kind, why: msg || (localErr && localErr.message) || '' }); done += t - s; onState({ done, total: st.total, how: 'fail', quota: st.quota }); continue; }
    onState({ done, total: st.total, how: 'local', quota: st.quota, kind });
    try { const w = await local(a.slice(Math.round(s * SR), Math.round(t * SR)), s); st.localSec += t - s; if (kind !== 'off' && kind !== 'quota') st.fell.push({ i, s, e: t, kind }); finish(i, clean(HLT.toChars(w.map(([x, p, q2]) => [x, s + p, s + q2]))).map((c) => ({ ...c, q: 1 })), 'local'); }
    catch (x) { if (x.kind === 'cancel') throw x; localErr = x; st.failed.push({ i, s, e: t, kind: kind === 'off' && !msg ? 'local' : kind, why: msg || x.message, local: x.message, stage: x.stage, detail: x.detail }); done += t - s; onState({ done, total: st.total, how: 'fail', quota: st.quota }); }
  }
  st.parts = st.parts.filter(Boolean); return st;
}
const HLE = { run, HALLU };
if (typeof window !== 'undefined') window.HLE = HLE;
if (typeof globalThis !== 'undefined') globalThis.HLE = HLE;
})();
