/* 一鍵成片：影片選好就自動跑完，中途不用按任何按鈕
   抽聲音 → 辨識字幕（同時找停頓、載入字型與匯出程式、量匯出速度）→ 剪掉停頓 → 標題／模板／音樂 → 直接播放成片 → 背景匯出
   網址加 ?perf=1 會顯示各階段秒數（只記秒數，不記錄影片、聲音或字幕內容） */
'use strict';
(() => {
const A = window.HLApp, { $, fmt, escH, toast, secTxt } = A;
const now = () => performance.now();

// ---------- 各階段秒數（?perf=1） ----------
const PERF = /[?&]perf=1/.test(location.search), pd = {}, sc = (ms) => (ms / 1000).toFixed(1);
const LAB = { import: '匯入並看到畫面', audio: '抽出聲音', asr: '辨識字幕', plan: '找停頓、重複句、重點詞與標題', style: '套模板、音樂', preview: '選好影片 → 看到成片', export: '匯出', total: '總計（選好影片 → 可下載）' };
function perf(k, ms) {
  pd[k] = Math.round(ms); if (!PERF) return; let b = $('#perfBox'); if (!b) { b = document.createElement('div'); b.id = 'perfBox'; document.body.appendChild(b); }
  const j = A.job; b.innerHTML = `<b>各階段秒數</b>${Object.entries(LAB).filter(([x]) => pd[x] != null).map(([x, n]) => `<div${x === 'total' ? ' class="t"' : ''}><span>${n}</span><i>${(pd[x] / 1000).toFixed(1)}</i></div>`).join('')}<small>${pd.sec ? `影片 ${pd.sec} 秒・` : ''}${pd.mode || ''}${j?.fps ? `・匯出每秒 ${Math.round(j.fps)} 格` : ''}・${navigator.hardwareConcurrency || '?'} 核心${j?.state === 'done' && j.tm ? `<br>匯出 ${j.H > j.W ? j.W : j.H}p（畫法 ${j.gx ? 'g' : j.path}）：等解碼 ${sc(j.tm.dec)}、畫面 ${sc(j.tm.draw)}、等編碼 ${sc(j.tm.enc)}、等聲音 ${sc(j.tm.aud)}` : ''}</small>`;
}

// ---------- 預估時間 ----------
const srcSec = () => A.clips.reduce((s, c) => s + c.out - c.in, 0);
const localSpeed = () => +A.lsGet('hl:lspeed') || (A.IS_MOBILE ? .95 : 9); // 本機辨識是影片長度的幾倍速（用過之後改用這台裝置的實際值）
const cloudSec = (sec) => 3 + Math.ceil(sec / 25 / 6) * 4;
// 匯出要幾秒：這個畫質跑過就用實際值；沒有就用高一級的實際值換算
const expSec = (q, sec) => { const up = +Object.keys(A.FASTER).find((k) => A.FASTER[k][0] === q); return A.exportEta(q, sec) ?? (up ? expSec(up, sec) * A.FASTER[up][1] : sec * (A.IS_MOBILE ? .35 : .12)); };
function estimate(sec = srcSec()) {
  return { audio: (A.IS_MOBILE ? 1.5 : .6) + sec * .006, asr: A.asrMode() === 'cloud' ? cloudSec(sec) : sec / localSpeed() + (A.lsGet('hl:lspeed') ? 0 : 15), plan: A.asrMode() === 'cloud' ? 4 : 1, style: .5, exp: expSec(A.S.q, sec / A.S.speed) };
}
const STEPS = { audio: '抽出影片的聲音', asr: '辨識字幕', plan: '找停頓、重點詞與標題', style: '套用模板與音樂', exp: '匯出成片' };

// ---------- 進度（只有一條） ----------
let R = null, idleNote = '';
function remain(r) {
  let s = 0; const t = now();
  for (const k of Object.keys(STEPS)) {
    const p = r.p[k] || 0; if (p >= 1) continue; let left = r.est[k] * (1 - p);
    if (k === r.step && p > .15) { const el = (t - r.ts) / 1000; left = Math.min(left * 3 + 5, el * (1 - p) / p); }
    if (k === 'exp' && A.job?.state === 'run' && A.job.eta != null) left = A.job.eta;
    s += left;
  }
  return s;
}
function step(r, k) { r.step = k; r.ts = now(); paint(); tipCheck(r); }
const going = () => A.job?.state === 'run' && !A.job.stop, halting = (r) => !!r?.ctl.signal.aborted; // 按了停止就當作停了，最後一格讓它自己收尾
function paint() {
  const r = R, j = A.job, off = halting(r), run = r ? !(off && r.step === 'exp') : going() && j.bg; $('#auProg').hidden = !run; $('#auStop').disabled = off; if (!run) return;
  if (off) { $('#auStep').textContent = '正在停止…'; $('#auEta').textContent = ''; return; }
  let p, left, title;
  if (r) { left = remain(r); const el = (now() - r.t0) / 1000; r.best = Math.max(r.best, Math.min(.995, el / (el + left))); p = r.best; title = STEPS[r.step]; if (r.sub) title = r.sub; }
  else { p = j.p; left = j.eta; title = '更新成片（設定有變，重新匯出）'; }
  $('#auStep').textContent = title; $('#auEta').textContent = left == null ? '' : `約剩 ${secTxt(left)}`; $('#auBar').style.width = (p * 100).toFixed(1) + '%'; $('#auPct').textContent = Math.floor(p * 100) + '%';
  $('#auLines').hidden = !r || r.step === 'exp' || !r.n;
}
function addLines(r, ls, clip) {
  const box = $('#auLines'); r.n = (r.n || 0) + ls.length; box.hidden = false;
  ls.forEach((l, i) => {
    const T = A.clips.findIndex((c) => c.id === clip) * 1e5 + l.s, el = document.createElement('p'); el.dataset.t = T; el.innerHTML = `<i>${fmt(l.s).slice(0, 5)}</i>${escH(l.text)}`; el.style.animationDelay = Math.min(1.2, i * .07) + 's';
    const nx = [...box.children].find((x) => +x.dataset.t > T); box.insertBefore(el, nx || null); if (i === ls.length - 1) box.scrollTop = el.offsetTop - box.clientHeight + 30;
  });
}
// 提醒：這台裝置比較慢時，先說要多久、給更快的選項
function tip(txt, btns = []) {
  $('#auTip').hidden = !txt; $('#auTipTxt').textContent = txt || ''; const b = $('#auTipBtns'); b.innerHTML = '';
  for (const [t, f] of btns) { const x = document.createElement('button'); x.className = 'btn sm'; x.textContent = t; x.onclick = f; b.appendChild(x); }
}
function tipCheck(r) {
  if (!r || R !== r) return; const sec = srcSec(), left = remain(r), all = (now() - r.t0) / 1000 + left, noSub = ['先不要字幕，直接完成', () => { r.skip.abort(); tip(''); }];
  if (r.localWhy && r.step === 'asr') { const l = (1 - r.p.asr) * r.est.asr; if (l > 20) tip(`${r.localWhy}，在這台裝置上大約還要 ${secTxt(l)}。可以先跳過，影片照樣完成，之後再到「字幕」補辨識。`, [['略過剩下的字幕，先完成', noSub[1]]]); else tip(''); return; }
  if (r.step === 'audio' || r.step === 'asr') {
    if (A.asrMode() === 'local' && r.est.asr > 60) { tip(`本機隱私模式在這台裝置上，整支大約要 ${secTxt(all)}。改用雲端快速辨識大約 ${secTxt(all - r.est.asr + cloudSec(sec))}（影片不上傳；只傳送聲音和字幕文字做辨識與分析，我們不保存）。`, [['改用雲端快速辨識', () => { r.again = 'cloud'; r.ctl.abort(); }], noSub]); return; }
  }
  const up = r.tipA && !$('#auTip').hidden; // 已經顯示時，差很多才改數字，不要一直跳
  const e = A.job?.state === 'run' && A.job.eta != null ? A.job.eta / Math.max(.02, 1 - A.job.p) : r.est.exp;
  const q = A.S.q, dn = A.FASTER[q]; // 1080p 太慢建議 720p，720p 還是超過 2 分鐘建議 540p；沒有更快的選項時至少說清楚要多久
  if ((r.known || (A.job?.state === 'run' && A.job.eta != null)) && r.p.exp < .5 && (all > (up ? 105 : 120) || (q >= 1080 && A.IS_MOBILE && e > (up ? 52 : 60)))) {
    if (up && Math.abs(all - r.tipA) < Math.max(20, r.tipA * .2)) return; r.tipA = all; const t = `這台裝置匯出 ${q}p 大約要 ${secTxt(e)}，全部完成大約 ${secTxt(all)}。`;
    if (dn) tip(`${t}改用 ${dn[0]}p 匯出大約 ${secTxt(e * dn[1])}，${dn[2]}。`, [[`改用 ${dn[0]}p`, () => faster(r, dn)]]); else tip(`${t}可以先看預覽，完成後就能下載。`); return;
  }
  tip('');
}
function faster(r, [q, k]) { A.S.q = q; A.S.qPicked = true; r.est.exp = A.exportEta(q, srcSec() / A.S.speed) ?? r.est.exp * k; r.tipA = 0; tip(''); A.syncUI(); A.save(); if (A.job?.state === 'run') { r.redo = true; A.job.cancel(); } toast(`改用 ${q}p 匯出`); if (R === r) setTimeout(() => tipCheck(r), 300); }

// ---------- 標題、主題 ----------
const curSents = () => HLT.sentences(A.S.subs.filter((x) => !x.del).map((x) => ({ ...x, text: A.subText(x), t: A.subTL(x)?.[0] })).filter((x) => x.t != null && x.text).sort((a, b) => a.t - b.t));
const lexAll = () => [...HLT.LEX.house, ...HLT.LEX.finance, ...HLT.parseWords(A.S.asrWords)];
function titles() { return HLT.titles(curSents(), lexAll()); }
const TALKVOL = .5; // 沒有人說話時的配樂音量；說話時會再降 12 dB
const moodOf = (tpl) => A.TEMPLATES.find((t) => t.id === tpl)?.mood || 'Lo-fi';

// ---------- 內容分析：標題、重點詞、開場／轉折／結論、模板與配樂情緒 ----------
/* 雲端：把字幕文字交給 /api/analyze，最多等 6 秒；本機模式不呼叫。沒有結果就用規則。late：超過 6 秒才回來的結果（最多再等 24 秒），只拿來多給幾個標題選項 */
async function askCloud(lines, sig) {
  if (A.asrMode() !== 'cloud' || !lines.length) return { d: null, why: '' };
  const send = []; let n = 0; for (const t of lines) { const x = [...t].slice(0, 60).join(''); if (send.length >= 500 || (n += x.length) > 9000) break; send.push(x); }
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), 30000), st = () => ac.abort(); sig?.addEventListener('abort', st);
  const req = (async () => { try {
    const r = await fetch(HL.url('/api/analyze'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ job: Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join(''), lines: send }), signal: ac.signal });
    const d = await r.json().catch(() => null); return r.ok && d?.ok ? { d } : { d: null, why: d?.quota ? '今天的雲端額度用完了' : '雲端分析沒有成功' };
  } catch (e) { return { d: null, why: '網路連不上' }; } finally { clearTimeout(to); sig?.removeEventListener('abort', st); } })();
  return Promise.race([req, new Promise((x) => setTimeout(() => x({ d: null, why: '雲端分析超過 6 秒沒有回應', late: req }), 6000))]);
}
/* 分析目前的字幕並標出重點詞。cloud 為 false 時只用規則。回傳 { titles, template, mood, src, why } */
async function analyze({ cloud = true, sig, mark = true } = {}) {
  const live = A.liveSubs(), lines = live.map((l) => l.text), sents = HLT.sentences(live), sent = []; sents.forEach((q, i) => q.subs.forEach(() => sent.push(i)));
  const own = HLT.parseWords(A.S.asrWords), lex = [...HLT.LEX.house, ...HLT.LEX.finance], topic = HLT.topic(sents.map((x) => x.text).join('')), back = HLT.titles(curSents(), [...lex, ...own]);
  const tw = async (d) => { const [conv, fix] = await Promise.all([A.loadOpenCC(), A.textFixer()]), f = (t) => fix(conv ? conv(t) : t); return { ...d, titles: (d.titles || []).map(f), keys: (d.keys || []).map(([i, w]) => [i, f(w)]) }; };
  let { d, why, late } = cloud ? await askCloud(lines, sig) : { d: null, why: '' }; if (d) d = await tw(d);
  const r = HLK.analyze(d, { lines, sent, titles: back, own, lex, topic }), id = (i) => live[i]?.id || '';
  if (mark) for (const k of r.keys) { const l = live[k.i], x = l.x; if (/\*/.test(x.text)) continue; if (x.text === l.text) x.text = HLK.mark(x.text, k); else { const i = x.text.indexOf(k.w); if (i >= 0) x.text = HLK.mark(x.text, { a: i, b: i + k.w.length }); } }
  A.S.pk.m = { hook: id(r.hook), turn: r.turn.map(id).filter(Boolean), end: id(r.end) };
  return { ...r, why, late: late?.then(async (x) => (x.d ? HLK.pickTitles((await tw(x.d)).titles, lines, []) : [])).catch(() => []) };
}
// 標題裡的數字或重點詞用重點色；成片分頁的輸入框不顯示星號
const plain = (t) => String(t).replace(/\*/g, ''), starTitle = (t) => { t = plain(t); const n = HLK.numSpans(t)[0]; let a = n?.[0], b = n?.[1]; if (!n) for (const w of new Set([...(A.S.auto?.keys || []), ...HLT.parseWords(A.S.asrWords), ...HLT.LEX.house, ...HLT.LEX.finance])) { const i = w.length > 1 ? t.indexOf(w) : -1; if (i >= 0 && w.length < [...t].length * .7) { a = i; b = i + w.length; break; } } return a == null || (a === 0 && b >= t.length) ? t : t.slice(0, a) + '*' + t.slice(a, b) + '*' + t.slice(b); };

// ---------- 主流程 ----------
async function start(o = {}) {
  if (R && R.step !== 'exp') { A.setTab('auto'); return; }
  if (R) { clearInterval(R.timer); R.ctl.abort(); R = null; } // 成片已經好了、只剩背景匯出：停掉匯出，重新來過
  if (!A.segs.length) { toast('請先選擇影片'); return; }
  if (A.asrBusy) { toast('字幕辨識中，請先等它完成或按停止'); return; }
  if (HL.needActive('一鍵成片')) return;
  const sec = srcSec(), r = R = { t0: o.t0 || now(), ts: now(), ctl: new AbortController(), skip: new AbortController(), est: estimate(sec), p: { audio: 0, asr: 0, plan: 0, style: 0, exp: 0 }, step: 'audio', best: 0, n: 0, known: A.exportEta(A.S.q) != null && !!A.lsGet('hl:path') };
  Object.assign(pd, { audio: null, asr: null, plan: null, style: null, preview: null, export: null, total: null, sec: Math.round(sec), mode: A.asrMode() === 'cloud' ? '雲端辨識' : '本機辨識' });
  A.asrBusy = true; idleNote = ''; A.stopPlay(); A.stopJob(); A.histPush(true); $('#auLines').innerHTML = ''; tip(''); A.setTab('auto'); r.timer = setInterval(paint, 250); step(r, 'audio'); draw();
  try { await work(r); }
  catch (e) {
    if (r.again) A.setAsrMode(r.again); else if (e.kind === 'cancel' || r.ctl.signal.aborted) idleNote = '已停止。已經辨識好的字幕會保留，可以按「開始一鍵成片」再做一次，或自己剪輯。';
    else { console.error(e); idleNote = '一鍵成片沒有完成：' + (e.message || e) + '。影片和已完成的部分都還在，可以再試一次。'; }
  }
  clearInterval(r.timer); if (R && R !== r) return; A.asrBusy = false; R = null; tip(''); refresh();
  if (r.again) return start({ t0: r.t0, later: o.later });
  o.later?.();
}
async function work(r) {
  const S = () => A.S, sig = r.ctl.signal, clips = A.clips.slice(), stop = () => { if (sig.aborted) throw Object.assign(new Error('已停止'), { kind: 'cancel' }); };
  // 重做時清掉上次自動剪的地方；手動剪的保留
  clips.forEach((c) => { c.cuts = c.cuts.filter((x) => x.man); }); S().subs = S().subs.filter((x) => !x.auto); A.rebuild();
  const tA = now(), sil = new Map(); let tB = tA;
  const audio = Promise.all(clips.map((c) => A.decode16k(c).then((a) => { sil.set(c.id, a); }, () => {}))).then(() => { tB = now(); perf('audio', tB - tA); r.p.audio = 1; if (r.step === 'audio') step(r, 'asr'); });
  // 等辨識的同時：載入匯出程式、字型，並量一下這台裝置的匯出速度
  const pre = Promise.all([A.loadMedia(), A.loadScript('vendor/mp4-muxer.min.js?v=2'), A.warmAac(), A.loadOpenCC(), A.textFixer(), A.ensureFont('的一是在不了有和人這中大為上個國我以要他時來用們生到作地於出就分對成會可主發年動同工也能下過子說產種面而方後多定行學法所民得經')]).catch((e) => console.warn('預先載入', e));
  const bench = Promise.all([audio, pre]).then(async () => { if (sig.aborted) return; if (!r.known || !A.benchDone()) await A.benchExport(S().q); const e = A.exportEta(S().q, srcSec() / S().speed); if (e != null) { r.est.exp = e; r.known = true; } tipCheck(r); }).catch(() => {});
  // 找臉（推近時以臉為中心）排在量速度之後，兩件事都要用到解碼器
  const faces = bench.then(async () => { for (const c of clips) { if (sig.aborted) return; await A.findFaces(c, sig); } }).catch(() => {});
  const T = await A.transcribe({ signal: sig, skip: r.skip.signal, onStat: (x) => {
    if (x.k === 'audio') r.p.audio = Math.max(r.p.audio, x.p * .98);
    else if (x.k === 'sub') addLines(r, x.lines, x.clip);
    else if (x.k === 'model') { r.sub = `下載語音模型 ${Math.round(x.p * 100)}%（只有第一次需要）`; }
    else if (x.k === 'ready') r.sub = '';
    else if (x.k === 'asr') {
      if (r.step === 'audio') step(r, 'asr'); r.p.asr = Math.min(1, x.p);
      if (x.how === 'local' && !r.localT) { r.localT = now(); r.localP = x.p; if (A.asrMode() === 'cloud') { r.localWhy = x.quota ? '雲端辨識額度用完，改用本機辨識' : x.kind === 'network' ? '網路中斷，改用本機辨識' : '有一段雲端辨識失敗，改用本機辨識'; r.est.asr = Math.max(r.est.asr, srcSec() / localSpeed()); } tipCheck(r); }
    }
  } });
  r.sub = ''; stop(); r.p.asr = 1; await audio; perf('asr', now() - tB); r.T = T;
  if (T.localSec > 20) A.lsSet('hl:lspeed', (T.localSec / Math.max(1, (now() - (r.localT || tB)) / 1000)).toFixed(2));
  // 找停頓、語助詞；標題依逐字稿產生
  step(r, 'plan'); const t1 = now(); let cutN = 0;
  for (const c of clips) {
    const a = sil.get(c.id); if (!a) continue; const cs = T.chars.get(c.id); let tk = [];
    if (cs?.length) { const { cuts } = await A.takeCuts(c, cs); tk = cuts.map(A.asCut); S().subs = S().subs.filter((x) => !(x.clip === c.id && x.auto)).concat(HLT.relines(cs, cuts).map((l) => A.mkSub(l, c))); }
    const quiet = A.findSilence(a, c.in, c.out, .6).filter((x) => !tk.some((y) => !y.off && y.s <= x.s + .03 && y.e >= x.e - .03)).map((x) => ({ ...x, k: 'sil', txt: `${(x.e - x.s).toFixed(1)} 秒沒有講話` }));
    c.cuts = [...c.cuts, ...quiet, ...tk].sort((x, y) => x.s - y.s); cutN += c.cuts.filter((x) => !x.off).length;
  }
  A.rebuild();
  // 內容分析的同時載入字型
  const fonts = A.ensureFont(S().subs.map((x) => x.text).join('')).catch(() => {}), an = await analyze({ cloud: !T.quota && !T.off && !T.fell.some((x) => x.kind === 'network'), sig }); stop(); r.p.plan = 1; perf('plan', now() - t1);
  // 模板、標題、音樂
  step(r, 'style'); const t2 = now(), notes = T.notes.concat(an.why ? [`${an.why}，標題和重點詞改用規則挑選`] : []);
  S().auto = { done: 0, titles: an.titles, keys: [...new Set(an.keys.map((k) => k.w))].slice(0, 30) }; S().title.text = starTitle(an.titles[0] || ''); A.applyTemplate(an.template, true); const mk = A.moodMusic(an.mood || moodOf(an.template));
  const buf = await Promise.race([A.musicBufFor(mk).catch(() => null), new Promise((x) => setTimeout(() => x(null), 4000))]); stop();
  S().music.vol = TALKVOL; if (buf) A.setMusic(mk, buf, A.MUSIC[mk].n, 1);
  Object.assign(S().auto, { done: 1, src: an.src, notes: notes.concat(buf ? [] : ['配樂載入失敗，這支影片先不放音樂']), cut: cutN, sec: +srcSec().toFixed(1) }); const pid = A.pid; an.late?.then((ts) => { if (A.pid === pid) lateTitles(ts, r); });
  await Promise.race([Promise.all([fonts, faces, A.ensureFont(S().title.text + S().label)]), new Promise((x) => setTimeout(x, 2500))]); clips.forEach((c) => { c.face ||= []; }); // 還沒找完就不等了，推近改以畫面中間偏上為準
  A.rebuild(); A.syncUI(); A.save(); A.histPush(true); r.p.style = 1; perf('style', now() - t2);
  // 直接播放成片，同時在背景匯出
  await Promise.race([bench, new Promise((x) => setTimeout(x, 6000))]); stop(); if (A.tab === 'auto') refresh(); A.startPreview(); /* 編碼器很慢或沒有回應時不要讓人一直等，先播預覽，試跑在背景繼續 */ perf('preview', now() - r.t0);
  step(r, 'exp'); A.asrBusy = false;
  const bg = await A.bgAllowed(); if (sig.aborted) return; if (!bg) { idleNote = A.proUsed().length ? '' : A.bgWhy; return; }
  tipCheck(r); let j = await A.exportJob(S().q, { bg: true }); while (r.redo && !sig.aborted) { r.redo = false; j = await A.exportJob(S().q, { bg: true }); }
  if (j.state === 'done' && A.jobFresh()) { r.p.exp = 1; perf('export', j.took * 1000); perf('total', now() - r.t0); }
  else if (j.state === 'fail') idleNote = j.error?.unsupported ? `${j.why}，要用「即時錄製」匯出：影片多長就要錄多久，按「匯出」開始。` : `背景匯出沒有成功（${j.why}），按「匯出」再試一次。`;
}
// 雲端分析晚到：成片已經照規則做好，不自動改動，只把標題放進選項
function lateTitles(ts, r) {
  const a = A.S.auto; if (!ts.length || r.ctl.signal.aborted || !a?.done || a.src !== 'rule') return; const have = new Set((a.titles || []).map(plain)), add = ts.filter((t) => !have.has(plain(t))); if (!add.length) return;
  a.titles = [...a.titles, ...add]; a.notes = (a.notes || []).map((n) => (/超過 6 秒/.test(n) ? `雲端分析晚了幾秒才回來：重點詞用規則挑選，標題多了 ${add.length} 個選項可以點` : n)); A.save(); refresh();
}
function stopRun() { const r = R, exp = !r || r.step === 'exp'; if (exp) idleNote = '已停止匯出，要做成片時按「匯出成片」。'; r?.ctl.abort(); if (exp) A.stopJob(); clearTimeout(refT); draw(); }

// ---------- 成片分頁 ----------
const KN = A.KN;
// 有標重點詞的字幕：[{ id, w }]
const keyLines = () => A.liveSubs().map((l) => ({ id: l.id, w: l.v.g.filter((q) => q.hl).map((q) => q.ch).join('') })).filter((k) => k.w);
const allCuts = () => A.clips.flatMap((c) => c.cuts.map((x) => ({ c, x }))).sort((a, b) => A.clips.indexOf(a.c) - A.clips.indexOf(b.c) || a.x.s - b.x.s);
function getBtn() {
  const g = $('#auGet'), fr = A.jobFresh(), run = going();
  g.textContent = fr ? (navigator.canShare && A.IS_MOBILE ? '存到手機／分享' : '下載成片') : run ? '匯出中…' : '匯出成片'; g.disabled = false; g.classList.toggle('wait', run && !fr);
  $('#auGetInfo').textContent = fr ? `${fr.W}×${fr.H}・${fmt(fr.dur)}・${(fr.blob.size / 1048576).toFixed(1)} MB・MP4` : run ? (A.IS_MOBILE ? (A.wakeNo ? '這支手機可能會自動鎖定（例如低耗電模式）。完成前請留在這一頁，偶爾點一下螢幕' : '完成前請留在這一頁，不要切到其他 App；可以先看預覽、改標題或模板') : '完成後就能下載，可以先看預覽、改標題或模板') : idleNote;
}
let refT = 0; const refresh = () => { clearTimeout(refT); refT = setTimeout(draw, 60); };
function draw() {
  paint(); if (A.tab !== 'auto') return; const S = A.S, has = A.segs.length > 0, done = has && !!S.auto?.done && !(R && R.step !== 'exp');
  $('#auIdle').hidden = !!(R && R.step !== 'exp') || done; $('#auDone').hidden = !done; $('#auPick').hidden = has; $('#auGo').hidden = !has; $('#auIdleNote').textContent = idleNote; $('#auIdleNote').hidden = !idleNote;
  if (!done) return;
  getBtn();
  const src = srcSec() / S.speed, out = A.total / S.speed; $('#auLen').textContent = `原片 ${fmt(src)} → 成片 ${fmt(out)}`;
  $('#auNotes').innerHTML = (S.auto.notes || []).map((n) => `<li>${escH(n)}</li>`).join(''); $('#auNotes').hidden = !(S.auto.notes || []).length;
  const ti = $('#auTitle'); if (document.activeElement !== ti) ti.value = plain(S.title.text).replace(/\n/g, ' ');
  A.chips($('#auTitles'), [...(S.auto.titles || []).map((t) => [t, escH(t)]), ['', '不要標題']], plain(S.title.text), (v) => { S.title.text = starTitle(v); A.ensureFont(v); A.syncTitle(); A.save(); refresh(); });
  A.syncPack(); const ks = keyLines(); $('#auKeyBox').hidden = !A.S.subs.length; $('#auKeyN').textContent = ks.length ? `${ks.length} 個` : '沒有'; $('#auKeys').innerHTML = ks.map((k) => `<button class="chip" data-id="${k.id}" aria-label="拿掉重點詞 ${escH(k.w)}">${escH(k.w)}</button>`).join('');
  $('#auTpls').innerHTML = A.WIZ_TPLS.map((id) => A.TEMPLATES.find((t) => t.id === id)).filter(Boolean).map((t) => `<button class="tpl${S.tpl === t.id ? ' on' : ''}" data-id="${t.id}"><div class="th" style="background:${t.bg}">${t.e}</div><b>${escH(t.n)}</b></button>`).join('');
  const m = S.music.id, sug = [...new Set([m && m !== 'file' ? m : '', ...Object.keys(A.MUSIC).filter((k) => A.MUSIC[k].cat === (A.MUSIC[m]?.cat || moodOf(S.tpl))).slice(0, 4), ...['小提琴', '電音', '搖滾'].map((c) => Object.keys(A.MUSIC).find((k) => A.MUSIC[k].cat === c))])].filter(Boolean);
  A.chips($('#auMusic'), [...(m === 'file' ? [['file', escH(S.music.name || '我的音樂')]] : []), ...sug.map((k) => [k, escH(A.MUSIC[k].n)]), ['', '不要音樂'], ['more', '更多…']], m, async (k) => {
    if (k === 'more') { A.setTab('audio'); return; } if (k === 'file' || k === m) return; if (!k) { A.setMusic('', null, ''); refresh(); return; }
    try { const b = await A.musicBufFor(k); A.S.music.vol = A.S.pk.on && A.S.pk.duck ? TALKVOL : Math.min(A.S.music.vol, .3); A.setMusic(k, b, A.MUSIC[k].n); refresh(); } catch (e) { toast('配樂載入失敗'); }
  });
  const cs = allCuts(), on = cs.filter((o) => !o.x.off); $('#auCutH').textContent = on.length ? `剪掉 ${on.length} 處，共 ${Math.max(0, srcSec() - A.segs.reduce((n, g) => n + g.e - g.s, 0)).toFixed(1)} 秒` : cs.length ? '目前沒有剪掉任何地方' : '沒有找到需要剪掉的地方'; const mb = cs.filter((o) => o.x.maybe && o.x.off).length; $('#auCutMaybe').hidden = !mb; $('#auCutMaybe').textContent = `有 ${mb} 處像重講或語助詞、但不確定，先幫你留著；勾選就會剪掉。`;
  $('#auCuts').innerHTML = cs.map((o, i) => `<div class="cutr${o.x.off ? ' off' : ''}"><label><input type="checkbox" data-i="${i}"${o.x.off ? '' : ' checked'}><span class="wtag">${A.cutName(o.x)}</span><small>${fmt(o.x.s)}</small> ${escH(o.x.txt || `${(o.x.e - o.x.s).toFixed(1)} 秒`)}</label><button data-i="${i}" aria-label="播放這裡前後">▶</button></div>`).join('');
  $('#auCutBtns').hidden = !cs.length;
}
$('#auCuts').addEventListener('change', (e) => { const o = allCuts()[+e.target.dataset.i]; if (!o) return; o.x.off = e.target.checked ? undefined : 1; A.rebuild(); A.renderClips(); A.save(); draw(); });
$('#auCuts').addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; const o = allCuts()[+b.dataset.i]; if (!o) return; const t = A.toTL(o.c.id, o.x.off ? o.x.s : o.x.s - .05) ?? A.toTL(o.c.id, o.x.e + .05); if (t != null) A.playRange(Math.max(0, t - 1.5), Math.min(A.total - .01, t + (o.x.off ? o.x.e - o.x.s : 0) + 1.5)); });
$('#auCutNone').addEventListener('click', () => { allCuts().forEach((o) => { if (o.x.k !== 'man' && !o.x.man) o.x.off = 1; }); A.rebuild(); A.renderClips(); A.save(); draw(); toast('已全部還原'); });
$('#auCutAll').addEventListener('click', () => { allCuts().forEach((o) => { if (!o.x.maybe) delete o.x.off; }); A.rebuild(); A.renderClips(); A.save(); draw(); });
$('#auKeys').addEventListener('click', (e) => { const b = e.target.closest('.chip'), x = b && A.S.subs.find((y) => y.id === b.dataset.id); if (!x) return; x.text = plain(x.text); A.rebuild(); if (A.tab === 'sub') A.renderSubList(); A.save(); draw(); });
$('#keyBtn').addEventListener('click', async (e) => {
  if (!A.liveSubs().length) { toast('先辨識字幕或加入字幕，才能標重點詞'); return; } const b = e.currentTarget; b.disabled = true; b.textContent = '分析中…';
  try { A.S.subs.forEach((x) => { x.text = plain(x.text); }); A.rebuild(); const r = await analyze(); A.S.pk.on = 1; A.S.pk.key = true; A.rebuild(); A.syncUI(); A.save(); A.histPush(true); toast(`標出 ${r.keys.length} 個重點詞${r.why ? `（${r.why}，改用規則挑選）` : ''}`); } catch (x) { toast('沒有標成功：' + (x.message || x)); }
  b.disabled = false; b.textContent = '自動標出重點詞';
});
$('#auTitle').addEventListener('input', (e) => { A.S.title.text = starTitle(e.target.value); A.ensureFont(e.target.value); A.syncTitle(); A.save(); });
$('#auTpls').addEventListener('click', (e) => { const b = e.target.closest('.tpl'); if (b) { A.applyTemplate(b.dataset.id); refresh(); } });
$('#auMoreTpl').addEventListener('click', () => A.setTab('tpl'));
$('#auPlay').addEventListener('click', () => { if (A.playing) A.stopPlay(); A.startPreview(); });
$('#auStop').addEventListener('click', stopRun);
$('#auPick').addEventListener('click', () => { A.warmUp(); $('#file').click(); });
for (const id of ['#auGo', '#auAgain']) $(id).addEventListener('click', () => { if (id === '#auAgain' && !confirm('重新辨識字幕並重新自動剪輯？字幕、標題和自動剪掉的地方會重做；做完可以按「復原」回到現在的樣子。')) return; start(); });
for (const id of ['#auAdv', '#auAdv2']) $(id).addEventListener('click', () => A.wizOpen());
$('#auGet').addEventListener('click', async () => {
  const j = A.jobFresh(); if (!j) { A.openExport(); return; }
  const { name, f } = A.resultFile(j.blob, 'video/mp4');
  if (A.IS_MOBILE && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(j.blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  if (A.IN_APP) A.toast(`如果沒有開始下載，是因為 ${A.IN_APP} 裡面的瀏覽器不支援。請改用手機的瀏覽器打開這個網頁`, 7000);
});
A.jobHooks.push((j) => { if (R) { if (j?.state === 'run') { R.p.exp = Math.max(R.p.exp, j.p * .99); if (!R.tipT || now() - R.tipT > 2000) { R.tipT = now(); tipCheck(R); } } } paint(); if (A.tab === 'auto' && !$('#auDone').hidden) getBtn(); });

// 匯入單一影片後由剪輯器呼叫；同一支影片剪過就還原上次的結果，不自動重做
function imported({ t0, restored, later }) {
  const S = A.S, edited = restored && (S.auto?.done || S.subs.length || A.clips.some((c) => c.cuts.length));
  if (edited) { idleNote = '已還原這支影片上次的編輯。要重新來過，按「開始一鍵成片」。'; A.setTab(S.auto?.done ? 'auto' : A.tab); refresh(); later(); return; }
  start({ t0, later });
}
window.HLAuto = { start, imported, titles, analyze, starTitle, perf, refresh, draw, reset() { R?.ctl.abort(); idleNote = ''; for (const k of Object.keys(pd)) delete pd[k]; refresh(); }, get running() { return !!R && R.step !== 'exp'; }, get data() { return pd; }, get run() { return R; } };
draw();
})();
