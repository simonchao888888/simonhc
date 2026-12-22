import { STYLES, TYPES, floorTexture } from './styles.js';
import { analyze, classify, toPing, CS } from './detect.js';
import { layoutRoom } from './layout.js';
import { render2D } from './plan2d.js';

const $ = (s) => document.querySelector(s);
const st = { src: null, srcName: '', A: null, items: [], style: 'modern', selected: null, viewer: null, wall: 1, T: null };

// ---------- 範例平面圖（3房2廳2衛，約 44 坪含牆） ----------
function samplePlan() {
  const s = 80, o = 70, c = document.createElement('canvas');
  c.width = 14 * s + o * 2; c.height = 10 * s + o * 2;
  const x = c.getContext('2d'), P = (v) => o + v * s;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#111';
  const H = (y, a, b, t, gaps = []) => { const ht = (t * s) / 2; let cur = a; for (const [g0, g1] of [...gaps, [b, b]]) { if (g0 > cur) x.fillRect(P(cur) - ht, P(y) - ht, (g0 - cur) * s + ht * 2, ht * 2); cur = g1; } };
  const V = (X, a, b, t, gaps = []) => { const ht = (t * s) / 2; let cur = a; for (const [g0, g1] of [...gaps, [b, b]]) { if (g0 > cur) x.fillRect(P(X) - ht, P(cur) - ht, ht * 2, (g0 - cur) * s + ht * 2); cur = g1; } };
  H(0, 0, 14, 0.2, [[1, 3], [7.2, 9], [11, 13]]); H(10, 0, 14, 0.2, [[1.5, 6.5], [12, 13.3]]);
  V(0, 0, 10, 0.2, [[6, 8.5]]); V(14, 0, 10, 0.2, [[1, 3], [4.6, 5.6]]);
  H(4, 0, 14, 0.12, [[3.3, 4.2], [4.85, 5.65], [6.6, 7.5], [10.3, 11.2]]);
  V(4.5, 0, 4, 0.12, [[0.7, 1.5]]); V(6.3, 0, 4, 0.12); H(2.3, 4.5, 6.3, 0.12); V(10, 0, 4, 0.12);
  H(7, 11.2, 14, 0.12, [[12.9, 13.8]]); V(11.2, 7, 10, 0.12);
  // 窗（細三線）
  x.strokeStyle = '#333'; x.lineWidth = 1.5;
  const win = (x0, y0, x1, y1) => { for (const k of [-0.06, 0, 0.06]) { x.beginPath(); if (y0 === y1) { x.moveTo(P(x0), P(y0 + k)); x.lineTo(P(x1), P(y1 + k)); } else { x.moveTo(P(x0 + k), P(y0)); x.lineTo(P(x1 + k), P(y1)); } x.stroke(); } };
  win(1, 0, 3, 0); win(7.2, 0, 9, 0); win(11, 0, 13, 0); win(1.5, 10, 6.5, 10); win(12, 10, 13.3, 10); win(0, 6, 0, 8.5); win(14, 1, 14, 3);
  // 門片與開門弧線
  x.lineWidth = 3; x.strokeStyle = '#222';
  const door = (hx, hy, r, a0, a1) => { x.beginPath(); x.moveTo(P(hx), P(hy)); x.lineTo(P(hx) + Math.cos(a0) * r * s, P(hy) + Math.sin(a0) * r * s); x.stroke(); x.beginPath(); x.arc(P(hx), P(hy), r * s, Math.min(a0, a1), Math.max(a0, a1)); x.stroke(); };
  const U = -Math.PI / 2;
  door(3.3, 4, 0.9, U, 0); door(4.85, 4, 0.8, U, 0); door(6.6, 4, 0.9, U, 0); door(10.3, 4, 0.9, U, 0);
  door(4.5, 0.7, 0.8, 0, Math.PI / 2); door(13.8, 7, 0.9, Math.PI / 2, Math.PI); door(14, 4.6, 1.0, Math.PI / 2, Math.PI);
  // 文字與尺寸
  x.fillStyle = '#555'; x.font = '26px "Noto Sans TC", sans-serif'; x.textAlign = 'center';
  for (const [t, a, b] of [['主臥室', 2.2, 2], ['浴室', 5.4, 1.2], ['浴室', 5.4, 3.2], ['臥室', 8.2, 2], ['臥室', 12, 2], ['客廳', 3.5, 7.5], ['餐廳', 8.5, 7.5], ['廚房', 12.6, 8.6], ['玄關', 12.6, 5.6]]) x.fillText(t, P(a), P(b));
  x.strokeStyle = '#666'; x.lineWidth = 1; x.font = '18px Manrope, sans-serif'; x.fillStyle = '#666';
  const dy = -0.45; x.beginPath(); x.moveTo(P(0), P(dy)); x.lineTo(P(14), P(dy)); x.stroke();
  let prev = 0; for (const v of [4.5, 6.3, 10, 14]) { x.beginPath(); x.moveTo(P(v), P(dy - 0.1)); x.lineTo(P(v), P(dy + 0.1)); x.stroke(); x.fillText(String(Math.round((v - prev) * 1000)), P((v + prev) / 2), P(dy - 0.12)); prev = v; }
  return c;
}

// ---------- 讀檔 ----------
async function loadFile(file) {
  status(`讀取「${file.name}」…`);
  try {
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) st.src = await pdfToCanvas(file);
    else st.src = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('圖片格式無法讀取（請用 JPG／PNG／PDF）')); im.src = URL.createObjectURL(file); });
    st.srcName = file.name.replace(/\.[^.]+$/, '');
    $('#ping').value = ''; $('#ping').placeholder = '請輸入坪數';
    run(true);
    if (!$('#ping').value && $('#scaleMode').value === 'area') status('已辨識。請在「實際尺寸」填入這戶的坪數（含牆），房間大小與家具比例才會準確。', 'warn');
  } catch (e) { status(e.message || String(e), 'err'); }
}
async function pdfToCanvas(file) {
  if (!window.pdfjsLib) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/pdf.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('PDF 模組載入失敗')); document.head.appendChild(sc); });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, page = await pdf.getPage(1);
  const vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 1800 / Math.max(vp0.width, vp0.height) });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return c;
}

// ---------- 主流程 ----------
function opts() {
  return {
    autoThr: $('#autoThr').checked, thr: +$('#thr').value, open: +$('#open').value, fill: +$('#fill').value,
    gap: +$('#gap').value, useThin: $('#useThin').checked, scaleMode: $('#scaleMode').value,
    ping: +$('#ping').value || 30, widthM: +$('#widthM').value || 0,
  };
}
function run(fresh) {
  if (!st.src) return;
  const t0 = performance.now();
  try {
    const keep = !fresh && st.A ? new Map(st.A.rooms.map((r) => [r.id, r.type])) : null;
    st.A = analyze(st.src, opts());
    if (keep && st.A.rooms.length === keep.size) for (const r of st.A.rooms) if (keep.has(r.id)) r.type = keep.get(r.id);
    if ($('#autoThr').checked) { $('#thr').value = st.A.thr; $('#thrV').textContent = st.A.thr; }
    if (!st.A.rooms.length) { status('找不到封閉的房間。請試著調整「黑線門檻」或「門洞閉合」，或確認平面圖的牆是深色實線。', 'err'); }
    else status(`辨識完成：${st.A.rooms.filter((r) => r.type !== 'none').length} 個空間（${Math.round(performance.now() - t0)} ms）。點平面圖上的房間可更改房型。`, 'ok');
    st.selected = null;
    refresh();
  } catch (e) { console.error(e); status('辨識失敗：' + e.message, 'err'); }
}
function refresh() {
  if (!st.A) return;
  const P = STYLES[st.style];
  st.items = st.A.rooms.flatMap((r) => layoutRoom(r, P, st.A.doors));
  st.T = render2D($('#c2d'), st.A, st.items, P, { selected: st.selected });
  drawDetect(); roomList(); styleInfo();
  if (st.viewer) st.viewer.build(st.A, st.items, P, st.wall);
  $('#empty').hidden = true;
}

function drawDetect() {
  const A = st.A, c = $('#cdet'); c.width = A.W; c.height = A.H;
  const x = c.getContext('2d'); x.drawImage(A.proc, 0, 0);
  const img = x.getImageData(0, 0, A.W, A.H), d = img.data;
  const pal = A.rooms.map((r, i) => hsl((i * 137.5) % 360));
  for (let y = 0; y < A.H; y++) for (let xx = 0; xx < A.W; xx++) {
    const gi = ((y / CS) | 0) * A.gw + ((xx / CS) | 0), p = (y * A.W + xx) * 4, v = A.lab[gi];
    if (A.walls[gi]) { d[p] = 220; d[p + 1] = 40; d[p + 2] = 40; }
    else if (v >= 1) { const [r, g, b] = pal[v - 1]; d[p] = d[p] * 0.55 + r * 0.45; d[p + 1] = d[p + 1] * 0.55 + g * 0.45; d[p + 2] = d[p + 2] * 0.55 + b * 0.45; }
  }
  x.putImageData(img, 0, 0);
}
function hsl(h, s = 0.65, l = 0.55) { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }

function roomList() {
  const ul = $('#rooms'); ul.innerHTML = '';
  const rooms = [...st.A.rooms].filter((r) => r.area >= 0.6).sort((a, b) => b.area - a.area);
  for (const r of rooms) {
    const li = document.createElement('li'); li.className = r.id === st.selected ? 'sel' : '';
    const sel = document.createElement('select'); sel.setAttribute('aria-label', `第 ${r.id} 區房型`);
    for (const [k, v] of Object.entries(TYPES)) { const o = document.createElement('option'); o.value = k; o.textContent = v; if (k === r.type) o.selected = true; sel.appendChild(o); }
    sel.onchange = () => { r.type = sel.value; st.selected = r.id; refresh(); };
    sel.onfocus = () => { if (st.selected !== r.id) { st.selected = r.id; render2D($('#c2d'), st.A, st.items, STYLES[st.style], { selected: r.id }); markSel(); } };
    li.dataset.id = r.id;
    li.innerHTML = `<span class="dim">${r.bL.toFixed(1)}×${r.bS.toFixed(1)} m</span><b>${toPing(r.area).toFixed(1)} 坪</b>`;
    li.prepend(sel); ul.appendChild(li);
  }
  const tot = st.A.rooms.reduce((s, r) => s + r.area, 0);
  $('#roomSum').textContent = `室內 ${toPing(tot).toFixed(1)} 坪（${tot.toFixed(1)} m²）`;
}
function markSel() { for (const li of document.querySelectorAll('#rooms li')) li.classList.toggle('sel', +li.dataset.id === st.selected); }

function styleInfo() {
  const P = STYLES[st.style];
  $('#styleName').textContent = `${P.name}｜${P.en}`; $('#styleDesc').textContent = P.desc;
  $('#styleMat').innerHTML = P.materials.map(([k, v]) => `<li><span>${k}</span>${v}</li>`).join('');
  $('#styleSw').innerHTML = [['牆面', P.wall], ['地板', P.floors.main.base], ['布料', P.fabric], ['木作', P.wood], ['點綴', P.accent], ['輔色', P.fabric2]]
    .map(([k, c]) => `<span class="sw"><i style="background:${c}"></i>${k}<small>${c}</small></span>`).join('');
}

function status(msg, kind = '') { const el = $('#status'); el.textContent = msg; el.className = 'status ' + kind; }

// ---------- 介面 ----------
function buildStyleCards() {
  const wrap = $('#styles');
  for (const [k, P] of Object.entries(STYLES)) {
    const lab = document.createElement('label'); lab.className = 'scard';
    const prev = document.createElement('canvas'); prev.width = 120; prev.height = 54;
    const x = prev.getContext('2d'), tex = floorTexture(P.floors.main);
    x.fillStyle = P.wall; x.fillRect(0, 0, 120, 22); x.fillStyle = P.band.c; x.fillRect(0, 22 - Math.min(10, P.band.h * 10), 120, Math.min(10, P.band.h * 10));
    x.drawImage(tex.canvas, 0, 0, 260, 140, 0, 22, 120, 32);
    for (const [i, c] of [P.fabric, P.wood, P.accent].entries()) { x.fillStyle = c; x.fillRect(70 + i * 16, 6, 13, 13); }
    lab.innerHTML = `<input type="radio" name="style" value="${k}" ${k === st.style ? 'checked' : ''}><span class="nm">${P.name}</span>`;
    lab.insertBefore(prev, lab.querySelector('.nm'));
    lab.querySelector('input').onchange = () => { st.style = k; refresh(); };
    wrap.appendChild(lab);
  }
}
function tabs() {
  for (const b of document.querySelectorAll('[role=tab]')) b.onclick = async () => {
    for (const o of document.querySelectorAll('[role=tab]')) { o.setAttribute('aria-selected', o === b); document.getElementById(o.getAttribute('aria-controls')).hidden = o !== b; }
    if (b.id === 't3d') await ensureViewer();
  };
}
async function ensureViewer() {
  if (st.viewer) { st.viewer.resize(); return; }
  status('載入 3D 引擎…');
  try {
    const { Viewer } = await import('./scene3d.js');
    st.viewer = new Viewer($('#v3d'));
    if (st.A) st.viewer.build(st.A, st.items, STYLES[st.style], st.wall);
    status('3D 模型：拖曳旋轉、滾輪或雙指縮放、右鍵平移。', 'ok');
  } catch (e) { console.error(e); status('此瀏覽器無法顯示 3D（需要 WebGL）。2D 配置圖仍可使用。', 'err'); }
}
function download(url, name) { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }

function init() {
  buildStyleCards(); tabs();
  const fi = $('#file'), dz = $('#drop');
  fi.onchange = () => fi.files[0] && loadFile(fi.files[0]);
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('over'); };
  dz.ondragleave = () => dz.classList.remove('over');
  dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) loadFile(f); };
  window.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) loadFile(f); });
  $('#sample').onclick = () => { st.src = samplePlan(); st.srcName = '範例平面圖'; $('#ping').value = 44; $('#scaleMode').value = 'area'; syncScale(); run(true); };
  for (const id of ['thr', 'open', 'fill', 'gap']) { const el = $('#' + id); el.oninput = () => { $('#' + id + 'V').textContent = el.value; }; el.onchange = () => { if (id === 'thr') $('#autoThr').checked = false; run(true); }; }
  $('#autoThr').onchange = $('#useThin').onchange = () => run(true);
  const syncScale = () => { const w = $('#scaleMode').value === 'width'; $('#areaRow').hidden = w; $('#widthRow').hidden = !w; };
  $('#scaleMode').onchange = () => { syncScale(); run(false); };
  $('#ping').onchange = $('#widthM').onchange = () => run(false);
  $('#c2d').onclick = (e) => {
    if (!st.A || !st.T) return;
    const c = e.currentTarget, rc = c.getBoundingClientRect();
    const px = ((e.clientX - rc.left) / rc.width) * c.width, py = ((e.clientY - rc.top) / rc.height) * c.height;
    const mx = px / st.T.ppm - st.T.ox, my = py / st.T.ppm - st.T.oy;
    const gx = Math.floor(mx / st.A.m), gy = Math.floor(my / st.A.m);
    if (gx < 0 || gy < 0 || gx >= st.A.gw || gy >= st.A.gh) return;
    const id = st.A.lab[gy * st.A.gw + gx];
    st.selected = id >= 1 ? id : null;
    render2D(c, st.A, st.items, STYLES[st.style], { selected: st.selected }); markSel();
    const sel = document.querySelector(`#rooms li[data-id="${id}"] select`); if (sel) { sel.focus(); sel.scrollIntoView({ block: 'nearest' }); }
  };
  $('#reclass').onclick = () => { if (st.A) { classify(st.A.rooms); refresh(); } };
  $('#dl2d').onclick = () => st.A && download($('#c2d').toDataURL('image/png'), `${st.srcName}-${STYLES[st.style].name}-2D配置圖.png`);
  $('#dl3d').onclick = async () => { if (!st.A) return; await ensureViewer(); if (st.viewer) download(st.viewer.snapshot(), `${st.srcName}-${STYLES[st.style].name}-3D.png`); };
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => st.viewer && st.viewer.view(b.dataset.view);
  $('#wallH').oninput = (e) => { st.wall = +e.target.value; st.viewer && st.viewer.setWallScale(st.wall); };
  syncScale();
  $('#sample').click();
}
init();
