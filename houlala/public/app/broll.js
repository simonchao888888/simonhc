/* 素材軌：在指定的句子上放圖片或影片（全畫面或畫中畫）
   檔案只留在這台裝置：圖片先縮小、影片原樣，和專案一起存在瀏覽器裡；不會上傳，也不會自動去網路找圖
   S.br 每一項：{ id, clip, s, e（來源影片的時間）, k 'img'|'vid', f 檔案代號, fn 存檔名稱, type, name, mode, pos, sz 大小, off 影片從第幾秒開始 } */
'use strict';
(() => {
const A = window.HLApp, { $, fmt, escH, toast, clamp, chips } = A;
const MODES = { cover: '全畫面・填滿', fit: '全畫面・完整', pip: '畫中畫' }, POS = { tl: '左上', tr: '右上', bl: '左下', br: '右下' };
const files = new Map(), uid = () => 'b' + Math.random().toString(36).slice(2, 9), mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const fmtS = (t) => fmt(t).slice(0, 5);

// ---------- 檔案 ----------
const isVid = (f) => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name || '');
async function decodeImg(url) { const im = new Image(); im.src = url; try { await im.decode(); } catch (e) { throw new Error('讀不到這張圖片，請改用 JPG、PNG 或 WebP'); } if (!im.naturalWidth) throw new Error('讀不到這張圖片的大小'); return im; }
// 圖片長邊超過 1920 就先縮小：成片最多 1080p，太大只會佔記憶體
async function shrink(file) {
  const url = URL.createObjectURL(file); try {
    const im = await decodeImg(url), L = Math.max(im.naturalWidth, im.naturalHeight); if (L <= 1920 && file.size < 3e6) return file;
    const k = Math.min(1, 1920 / L), c = mk(Math.round(im.naturalWidth * k), Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const png = /png|webp|gif/.test(file.type), b = await new Promise((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', .9)); return b || file;
  } finally { URL.revokeObjectURL(url); }
}
function load(id, k, blob) { // 準備好之後才會出現在畫面上
  const f = { id, k, blob, url: URL.createObjectURL(blob), ok: false, why: '' }; files.set(id, f);
  f.p = (async () => {
    if (k === 'img') { f.img = await decodeImg(f.url); f.w = f.img.naturalWidth; f.h = f.img.naturalHeight; f.th = f.url; }
    else {
      await A.loadMedia(); f.vd = await HLVD.open(blob).catch(() => null); if (!f.vd && typeof VideoDecoder !== 'undefined') throw new Error('這個瀏覽器沒辦法逐格讀取這支影片，請換成一般的 MP4（H.264）');
      const v = f.el = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = f.url; v.addEventListener('seeked', () => A.touch()); v.addEventListener('loadeddata', () => A.touch());
      await new Promise((r, x) => { v.onloadedmetadata = r; v.onerror = () => x(new Error('讀不到這支影片')); setTimeout(r, 6000); }); const S = f.vd?.samples; f.w = f.vd?.displayW || v.videoWidth; f.h = f.vd?.displayH || v.videoHeight; f.dur = S?.length ? Math.max(...S.slice(-20).map((s) => s.cts + s.dur)) : v.duration || 1;
      if (f.vd) for await (const { frame } of HLVD.stills(f.vd, [0])) { const o = HLVD.oriented(f.vd, frame, mk(2, 2)), c = mk(96, Math.max(1, Math.round(96 * f.h / f.w))); c.getContext('2d').drawImage(o, 0, 0, c.width, c.height); frame.close(); f.th = c.toDataURL('image/jpeg', .7); }
    }
    f.ok = true; A.touch(); return f;
  })();
  f.p.catch((e) => { f.why = e.message || String(e); }); return f;
}
const ready = (list) => Promise.all(list.map((x) => files.get(x.f)?.p.catch(() => {})));
function clear() { files.forEach((f) => { f.el?.removeAttribute('src'); URL.revokeObjectURL(f.url); }); files.clear(); }
async function store(x, blob) { // 和專案一起存，下次開啟還在
  if (!A.pid || !self.HLP) return; x.fn ||= `br_${x.f}`; if (!(await HLP.saveBlob(A.pid, x.fn, blob).catch(() => false))) x.fn = '';
}
async function restore(pid) { for (const x of A.S.br) { if (files.has(x.f)) continue; const b = x.fn && self.HLP ? await HLP.loadBlob(pid, x.fn, x.type).catch(() => null) : null; if (b) load(x.f, x.k, b); } await ready(A.S.br); ui(); A.touch(); const n = missing().length; if (n) toast(`有 ${n} 個素材找不到檔案，請到「素材」重新選擇或移除`, 5000); }
const missing = () => A.S.br.filter((x) => { const f = files.get(x.f); return !f || f.why; });

// ---------- 放到哪一句 ----------
const lines = () => A.liveSubs();
// 從第 i 句開始放 n 句；下一句很快接著就延長到下一句開始，畫面才不會閃一下
function span(ls, i, n) { const a = ls[i]; let j = i; while (j + 1 < ls.length && j - i + 1 < n && ls[j + 1].clip === a.clip) j++; const z = ls[j], nx = ls[j + 1], gap = nx && nx.clip === z.clip ? nx.x.s - z.x.e : 9; return { clip: a.clip, s: a.x.s, e: gap > 0 && gap < .6 ? nx.x.s : z.x.e, n: j - i + 1 }; }
const lineOf = (x) => { const ls = lines(); let i = ls.findIndex((l) => l.clip === x.clip && l.x.s < x.e - .05 && l.x.e > x.s + .05); return { ls, i }; };
function count(x) { const { ls, i } = lineOf(x); if (i < 0) return 0; let n = 0; for (let j = i; j < ls.length && ls[j].clip === x.clip && ls[j].x.s < x.e - .05; j++) n++; return n; }
async function add(list) {
  if (!A.segs.length) { toast('請先加入影片'); return; } const ls = lines(), at = $('#brAt').value; let i = ls.findIndex((l) => l.id === at), err = '';
  for (const file of list) {
    const k = isVid(file) ? 'vid' : 'img'; let blob = file; const id = uid();
    try { if (k === 'img') blob = await shrink(file); await load(id, k, blob).p; } catch (e) { files.delete(id); err = e.message || String(e); continue; }
    let r; if (i >= 0) { r = span(ls, i, 1); i = i + 1 < ls.length ? i + 1 : -2; } else if (i === -2) break; else { const p = A.toSrc(A.pos); if (!p) break; r = { clip: p.c.id, s: p.st, e: Math.min(p.sg.e, p.st + 3) }; }
    const f = files.get(id), [W, H] = [A.cv.width, A.cv.height], ratio = (f.w / f.h) / (W / H), x = { id: uid(), clip: r.clip, s: +r.s.toFixed(3), e: +r.e.toFixed(3), k, f: id, fn: '', type: blob.type || file.type || '', name: (file.name || '素材').slice(0, 40), mode: ratio > 1.45 || ratio < .62 ? 'fit' : 'cover', pos: 'tr', sz: .4, off: 0 };
    A.S.br.push(x); await store(x, blob);
  }
  A.S.br.sort((a, b) => A.clips.findIndex((c) => c.id === a.clip) - A.clips.findIndex((c) => c.id === b.clip) || a.s - b.s); changed(); const l = A.S.br.at(-1); if (err) toast(err, 5000); else if (l) toast('已加入素材'); const t = l && A.subTL(l); if (t) A.seek(t[0] + .35);
}
function changed() { A.rebuild(); A.save(); ui(); A.touch(); }

// ---------- 畫面 ----------
const bgC = mk(18, 32), bgX = bgC.getContext('2d');
/* 畫目前時間的素材。frames：匯出時每支影片素材的這一格（預覽時用 <video>） */
function draw(c, W, H, T, frames) {
  const S = A.S, sp = S.speed, on = []; for (const x of S.br) { const r = A.subTL(x); if (!r || T < r[0] - 1e-6 || T >= r[1] - 1e-6) continue; const f = files.get(x.f); if (!f?.ok) continue; const src = x.k === 'img' ? f.img : frames ? frames.get(x.id) : f.el?.readyState >= 2 ? f.el : null; if (src) on.push({ x, r, f, src }); }
  on.sort((a, b) => (a.x.mode === 'pip') - (b.x.mode === 'pip'));
  const u = Math.min(W, H), safe = S.pk.on && S.pk.safe && H / W > 1.6, ot = T / sp, tb = !S.title.dur || ot < S.title.dur ? A.titleBottom(W, H) : 0, top = Math.max(tb ? tb + H * .014 : 0, (safe ? .165 : .05) * H), bot = (safe ? .535 : S.sub.y > .6 ? S.sub.y - .09 : .93) * H;
  for (const { x, r, f, src } of on) {
    const kd = x.k === 'vid' && f.el ? A.hdrFix(A.hdrOf(f.el))[0] : 1, put = (g, ...q) => { if (kd !== 1) g.filter = `brightness(${kd.toFixed(3)})`; g.drawImage(src, ...q); if (kd !== 1) g.filter = 'none'; }; // HDR 影片素材補回亮度
    const t = (T - r[0]) / sp, D = Math.max(.1, (r[1] - r[0]) / sp), a = Math.min(clamp(t / .18, 0, 1), clamp((D - t) / .14, 0, 1)), g = 1 + (x.k === 'img' ? .07 * t / D : 0); c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (x.mode === 'pip') {
      let w = W * x.sz, h = w * f.h / f.w; const mh = Math.max(H * .12, bot - top); if (h > mh) { w *= mh / h; h = mh; }
      const m = u * .055, px = x.pos[1] === 'l' ? m : W - m - w, py = x.pos[0] === 't' ? top : bot - h, p = clamp(t / .2, 0, 1), z = 1 - .35 * Math.pow(1 - p, 3), R = u * .028, b = Math.max(2, u * .008); c.globalAlpha = a; c.translate(px + w / 2, py + h / 2); c.scale(z, z); c.translate(-w / 2, -h / 2);
      c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = u * .03; c.shadowOffsetY = u * .008; c.fillStyle = '#fff'; A.rr(c, -b, -b, w + b * 2, h + b * 2, R + b); c.fill(); c.shadowColor = 'transparent'; A.rr(c, 0, 0, w, h, R); c.clip(); put(c, (w - w * g) / 2, (h - h * g) / 2, w * g, h * g);
    } else {
      c.globalAlpha = a; if (x.mode === 'fit') {
        bgC.width = 18; bgC.height = Math.max(4, Math.round(18 * H / W)); const k = Math.max(bgC.width / f.w, bgC.height / f.h); put(bgX, (bgC.width - f.w * k) / 2, (bgC.height - f.h * k) / 2, f.w * k, f.h * k); c.drawImage(bgC, 0, 0, W, H); c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(0, 0, W, H);
        const wide = f.w / f.h > W / H, bt = wide ? top : 0, bb = wide ? Math.max(bot, top + H * .2) : H, q = Math.min(W * (wide ? .94 : 1) / f.w, (bb - bt) / f.h) * (1 + (g - 1) * .5), w = f.w * q, h = f.h * q; put(c, (W - w) / 2, (bt + bb - h) / 2, w, h);
      } else { const q = Math.max(W / f.w, H / f.h) * g, w = f.w * q, h = f.h * q; put(c, (W - w) / 2, (H - h) / 2, w, h); }
    }
    c.restore();
  }
}
// 預覽：影片素材跟著時間軸走（靜音）
function sync(T, playing) {
  const sp = A.S.speed; for (const x of A.S.br) {
    if (x.k !== 'vid') continue; const f = files.get(x.f), v = f?.el; if (!v || !f.ok) continue; const r = A.subTL(x), inn = r && T >= r[0] && T < r[1]; if (!r || T < r[0] - .5 * sp || T >= r[1]) { if (!v.paused && !A.S.br.some((y) => y !== x && y.f === x.f)) v.pause(); continue; }
    const want = clamp(x.off + Math.max(0, T - r[0]) / sp, 0, Math.max(0, f.dur - .04)), d = Math.abs(v.currentTime - want);
    if (playing && inn) { if (v.paused && want < f.dur - .06) { if (d > .1) v.currentTime = want; v.play().catch(() => {}); } else if (d > .35 && !v.seeking) v.currentTime = want; } else { if (!v.paused) v.pause(); if (d > .03 && !v.seeking) v.currentTime = want; }
  }
}
// 匯出：影片素材用自己的解碼器逐格讀
const jobStart = () => { const sp = A.S.speed; return { list: A.S.br.map((x) => ({ x, r: A.subTL(x), f: files.get(x.f) })).filter((o) => o.r && o.x.k === 'vid' && o.f?.ok && o.f.vd), map: new Map(), sp }; };
const drop = async (o) => { o.cur?.close(); o.nxt?.close(); o.cur = o.nxt = null; const g = o.g; o.g = null; try { await g?.return(); } catch (e) {} };
async function jobStep(b, T, half) {
  for (const o of b.list) {
    if (T < o.r[0] - 1e-6 || o.fin) continue; if (T >= o.r[1]) { o.fin = 1; await drop(o); b.map.delete(o.x.id); continue; }
    const end = Math.min(o.f.dur, o.x.off + (o.r[1] - o.r[0]) / b.sp + .1), want = Math.min(o.f.dur, o.x.off + (T - o.r[0]) / b.sp) + half; o.g ||= HLVD.frames(o.f.vd, [[o.x.off, end]]);
    for (;;) { if (!o.nxt && !o.end) { const n = await o.g.next(); if (n.done) o.end = 1; else o.nxt = n.value; } if (o.nxt && (!o.cur || o.nxt.timestamp / 1e6 <= want)) { o.cur?.close(); o.cur = o.nxt; o.nxt = null; } else break; }
    if (o.cur) b.map.set(o.x.id, HLVD.oriented(o.f.vd, o.cur, o.cv ||= mk(2, 2)));
  }
  return b.map;
}
async function jobEnd(b) { for (const o of b.list) await drop(o); }

// ---------- 操作介面 ----------
function ui() {
  const n = A.S.br.length; $('#brN').textContent = n ? `${n} 個` : ''; if (A.tab !== 'br') return;
  const sel = $('#brAt'), ls = lines(), keep = sel.value, cur = ls.find((l) => A.pos / A.S.speed >= l.s - .05 && A.pos / A.S.speed < l.e); sel.innerHTML = ls.map((l) => `<option value="${l.id}">${fmtS(l.s)}　${escH(l.text)}</option>`).join('') + `<option value="">目前播放位置起 3 秒</option>`; sel.value = ls.some((l) => l.id === keep) && document.activeElement === sel ? keep : cur?.id ?? ls[0]?.id ?? '';
  $('#brList').innerHTML = n ? A.S.br.map((x) => {
    const f = files.get(x.f), r = A.subTL(x), { ls: L, i } = lineOf(x), c = count(x), bad = !f || f.why;
    return `<div class="bri" data-id="${x.id}"><div class="brh">${f?.th ? `<img src="${f.th}" alt="">` : '<span class="ph0"></span>'}<div><b>${escH(i >= 0 ? L[i].text : x.name)}</b><small>${r ? `${fmtS(r[0] / A.S.speed)}–${fmtS(r[1] / A.S.speed)}` : '這一句已經剪掉，不會出現'}・${x.k === 'vid' ? '影片（不放聲音）' : '圖片'}</small></div><button data-a="go" aria-label="播放這裡">▶</button><button data-a="del" aria-label="移除素材">✕</button></div>
    ${bad ? `<p class="warn">${escH(f?.why || '找不到這個檔案（換了裝置或清除過瀏覽器資料）')}。<label class="btn sm upl" style="margin-top:6px">重新選擇<input type="file" accept="image/*,video/*" data-a="re"></label></p>` : `<div class="chips wrap" data-c="mode"></div>${x.mode === 'pip' ? '<div class="chips wrap" data-c="pos"></div><div class="row"><label>大小</label><input type="range" min="0.2" max="0.85" step="0.01" data-r="sz"><output></output></div>' : ''}${x.k === 'vid' && f.dur > 1 ? `<div class="row"><label>從第幾秒</label><input type="range" min="0" max="${Math.max(.1, f.dur - .5).toFixed(1)}" step="0.1" data-r="off"><output></output></div>` : ''}<div class="brl"><span>${i >= 0 ? `涵蓋 ${c} 句` : `${((x.e - x.s) / A.S.speed).toFixed(1)} 秒`}</span><button class="btn sm" data-a="less" aria-label="縮短">－</button><button class="btn sm" data-a="more" aria-label="加長">＋</button></div>`}</div>`;
  }).join('') : '<p class="note">還沒有素材。</p>';
  document.querySelectorAll('.bri').forEach((el) => { const x = A.S.br.find((y) => y.id === el.dataset.id), q = (s) => el.querySelector(s); if (q('[data-c=mode]')) chips(q('[data-c=mode]'), Object.entries(MODES), x.mode, (v) => { x.mode = v; changed(); }); if (q('[data-c=pos]')) chips(q('[data-c=pos]'), Object.entries(POS), x.pos, (v) => { x.pos = v; changed(); });
    el.querySelectorAll('[data-r]').forEach((r) => { const k = r.dataset.r, o = r.nextElementSibling, sh = () => { o.textContent = k === 'sz' ? Math.round(x[k] * 100) + '%' : x[k].toFixed(1) + ' 秒'; }; r.value = x[k]; sh(); r.oninput = () => { x[k] = +r.value; sh(); A.touch(); A.save(); }; }); });
}
function go(x) { const r = A.subTL(x); if (r) A.playRange(Math.max(0, r[0] - .5), Math.min(A.total - .01, r[1] + .4)); }
$('#brList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'), el = e.target.closest('.bri'); if (!b || !el || b.dataset.a === 're') return; const x = A.S.br.find((y) => y.id === el.dataset.id); if (!x) return;
  if (b.dataset.a === 'go') { go(x); return; } if (b.dataset.a === 'del') { A.S.br = A.S.br.filter((y) => y !== x); changed(); toast('已移除素材（可按復原）'); return; }
  const { ls, i } = lineOf(x), d = b.dataset.a === 'more' ? 1 : -1; if (i >= 0) { const r = span(ls, i, Math.max(1, count(x) + d)); x.s = r.s; x.e = r.e; } else { const c = A.clips.find((c) => c.id === x.clip); x.e = +clamp(x.e + d * A.S.speed, x.s + .5, c ? c.out : x.e + 1).toFixed(3); } changed();
});
$('#brList').addEventListener('change', async (e) => { if (e.target.dataset.a !== 're' || !e.target.files[0]) return; const x = A.S.br.find((y) => y.id === e.target.closest('.bri').dataset.id), file = e.target.files[0], k = isVid(file) ? 'vid' : 'img'; try { const blob = k === 'img' ? await shrink(file) : file; files.delete(x.f); await load(x.f, k, blob).p; x.k = k; x.type = blob.type; x.name = file.name.slice(0, 40); x.v = (x.v || 0) + 1; x.off = 0; await store(x, blob); changed(); } catch (er) { toast(er.message || String(er), 5000); ui(); } });
$('#brIn').addEventListener('change', (e) => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) add(fs); });
$('#brAt').addEventListener('change', (e) => { const l = lines().find((y) => y.id === e.target.value); if (l) A.seek(l.s * A.S.speed + .05); });
$('#auBr').addEventListener('click', () => A.setTab('br'));
const busy = (T) => A.S.br.some((x) => { const r = A.subTL(x); return r && T >= r[0] - 1e-6 && T < r[1] - 1e-6; }); // 這個時間有沒有素材
window.HLBr = { draw, busy, sync, ready, restore, clear, ui, jobStart, jobStep, jobEnd, add, missing, files, go, get list() { return A.S.br; } };
})();
