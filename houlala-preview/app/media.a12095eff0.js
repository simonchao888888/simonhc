/* Houlala 媒體效果：轉場、片尾、內建音樂與音效（全部即時合成，沒有外部素材、沒有版權問題） */
'use strict';
(() => {
const FONT = '"Noto Sans TC","PingFang TC","Heiti TC","Microsoft JhengHei",sans-serif';
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeIO = (x) => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
// 固定亂數（同一個轉場每次長得一樣）
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ================= 轉場 =================
const TRANS = {
  none: { n: '無', i: '⛔' },
  cross: { n: '溶接', i: '◐' }, black: { n: '黑場', i: '⬛' }, white: { n: '閃白', i: '⬜' }, push: { n: '左推', i: '⬅️' },
  tear: { n: '撕開', i: '📄', pro: 1 }, up: { n: '上滑', i: '⬆️', pro: 1 }, zoom: { n: '縮放衝擊', i: '🔍', pro: 1 }, spin: { n: '旋轉', i: '🌀', pro: 1 },
  circle: { n: '圓形展開', i: '⭕', pro: 1 }, blinds: { n: '百葉窗', i: '🪟', pro: 1 }, glitch: { n: '故障', i: '📺', pro: 1 }, pixel: { n: '馬賽克', i: '🧩', pro: 1 },
  random: { n: '隨機混搭', i: '🎲', pro: 1 },
};
const RANDOM = ['tear', 'zoom', 'push', 'glitch', 'circle', 'spin', 'blinds', 'up', 'pixel', 'cross'];
const tiny = document.createElement('canvas'), tctx = tiny.getContext('2d');
let tearCache = null;
function tearPts(seed) {
  if (tearCache && tearCache.seed === seed) return tearCache.pts;
  const r = rng(seed * 7919 + 13), pts = []; const n = 26;
  for (let i = 0; i <= n; i++) pts.push([.5 + (r() - .5) * .09 + (i % 2 ? .02 : -.02), i / n]);
  tearCache = { seed, pts }; return pts;
}
// A＝上一段最後畫面、B＝下一段畫面、p＝0→1
function composeTrans(ctx, type, A, B, p, W, H, seed = 1) {
  const e = easeIO(clamp(p, 0, 1));
  ctx.save();
  switch (type) {
    case 'cross': ctx.drawImage(B, 0, 0); ctx.globalAlpha = 1 - e; ctx.drawImage(A, 0, 0); break;
    case 'black': case 'white': {
      ctx.drawImage(e < .5 ? A : B, 0, 0); ctx.fillStyle = type === 'black' ? '#000' : '#fff';
      ctx.globalAlpha = e < .5 ? e * 2 : (1 - e) * 2; ctx.fillRect(0, 0, W, H); break;
    }
    case 'push': ctx.drawImage(A, -e * W, 0); ctx.drawImage(B, (1 - e) * W, 0); break;
    case 'up': ctx.drawImage(A, 0, -e * H); ctx.drawImage(B, 0, (1 - e) * H); break;
    case 'zoom': {
      const sb = 1.35 - .35 * e; ctx.drawImage(B, (W - W * sb) / 2, (H - H * sb) / 2, W * sb, H * sb);
      const sa = 1 + e * .8; ctx.globalAlpha = 1 - e; ctx.drawImage(A, (W - W * sa) / 2, (H - H * sa) / 2, W * sa, H * sa); break;
    }
    case 'spin': {
      const sb = .85 + .15 * e; ctx.drawImage(B, (W - W * sb) / 2, (H - H * sb) / 2, W * sb, H * sb);
      ctx.translate(W / 2, H / 2); ctx.rotate(e * Math.PI * .75); const sa = 1 - e * .9; ctx.scale(sa, sa); ctx.globalAlpha = 1 - e * .6; ctx.drawImage(A, -W / 2, -H / 2); break;
    }
    case 'circle': {
      ctx.drawImage(A, 0, 0); ctx.beginPath(); ctx.arc(W / 2, H / 2, Math.max(.01, e * Math.hypot(W, H) / 2), 0, Math.PI * 2); ctx.clip(); ctx.drawImage(B, 0, 0);
      ctx.restore(); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.min(W, H) * .012; ctx.beginPath(); ctx.arc(W / 2, H / 2, e * Math.hypot(W, H) / 2, 0, Math.PI * 2); ctx.stroke(); break;
    }
    case 'blinds': {
      ctx.drawImage(A, 0, 0); const n = 8, sh = H / n;
      for (let i = 0; i < n; i++) { const h = sh * clamp(e * 1.3 - i * .04, 0, 1); if (h > 0) ctx.drawImage(B, 0, i * sh, W, h, 0, i * sh, W, h); }
      break;
    }
    case 'glitch': {
      const src = e < .5 ? A : B, k = 1 - Math.abs(e - .5) * 2, r = rng(Math.floor(p * 30) + seed * 101);
      ctx.drawImage(src, 0, 0);
      for (let i = 0; i < 14; i++) { const y = r() * H, h = H * (.01 + r() * .07), dx = (r() - .5) * W * .25 * k; ctx.drawImage(src, 0, y, W, h, dx, y, W, h); }
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? `rgba(0,255,255,${.35 * k})` : `rgba(255,0,90,${.35 * k})`; ctx.fillRect(0, r() * H, W, H * .02 * (1 + r() * 2)); }
      break;
    }
    case 'pixel': {
      const src = e < .5 ? A : B, k = 1 - Math.abs(e - .5) * 2, bs = Math.max(1, Math.round(Math.min(W, H) / 12 * k));
      if (bs <= 1) { ctx.drawImage(src, 0, 0); break; }
      tiny.width = Math.max(1, Math.round(W / bs)); tiny.height = Math.max(1, Math.round(H / bs));
      tctx.imageSmoothingEnabled = true; tctx.drawImage(src, 0, 0, tiny.width, tiny.height);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(tiny, 0, 0, W, H); ctx.imageSmoothingEnabled = true; break;
    }
    case 'tear': {
      // 像撕紙一樣從中間撕開：左右兩半往外翻開，露出下一段
      ctx.drawImage(B, 0, 0);
      const pts = tearPts(seed), off = e * W * .7, rot = e * .22, edge = Math.min(W, H) * .014;
      const piece = (left) => {
        ctx.save();
        if (left) { ctx.translate(-off, 0); ctx.translate(0, H); ctx.rotate(-rot); ctx.translate(0, -H); }
        else { ctx.translate(off, 0); ctx.translate(W, H); ctx.rotate(rot); ctx.translate(-W, -H); }
        ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = W * .04; ctx.fillStyle = '#f4f1ea';
        ctx.beginPath(); ctx.moveTo(left ? 0 : W, 0); pts.forEach(([x, y]) => ctx.lineTo(x * W + (left ? edge : -edge), y * H)); ctx.lineTo(left ? 0 : W, H); ctx.closePath(); ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.beginPath(); ctx.moveTo(left ? 0 : W, 0); pts.forEach(([x, y]) => ctx.lineTo(x * W, y * H)); ctx.lineTo(left ? 0 : W, H); ctx.closePath(); ctx.clip();
        ctx.drawImage(A, 0, 0); ctx.restore();
      };
      piece(true); piece(false); break;
    }
    default: ctx.drawImage(B, 0, 0);
  }
  ctx.restore();
}

// ================= 片尾 =================
const OUTROS = {
  yt: { n: '經典三連', d: '大頭貼＋三個按鈕依序點擊', bg: 'linear-gradient(160deg,#1c1c1c,#444)', e: '👍' },
  minimal: { n: '簡約白', d: '白底大頭貼＋按鈕清單', bg: 'linear-gradient(160deg,#fff,#efe9df)', e: '🤍' },
  card: { n: '卡片彈出', d: '畫面上滑出個人名片', bg: 'linear-gradient(160deg,#3a7bd5,#00d2ff)', e: '🪪', pro: 1 },
  neon: { n: '霓虹光圈', d: '旋轉光圈＋發光按鈕', bg: 'linear-gradient(160deg,#12002b,#5b0a7a)', e: '💜', pro: 1 },
  thanks: { n: '感謝收看', d: '大字感謝＋下集見', bg: 'linear-gradient(160deg,#ff5f6d,#ffc371)', e: '🙏', pro: 1 },
};
const TAPS = [1.5, 2.1, 2.7]; // 點讚、訂閱、小鈴鐺的點擊時間（秒）
function avatar(c, img, name, x, y, r, ring, ringW) {
  c.save();
  if (ring) { c.beginPath(); c.arc(x, y, r + ringW, 0, Math.PI * 2); c.fillStyle = ring; c.fill(); }
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.closePath(); c.clip();
  if (img && img.complete && img.naturalWidth) { const s = Math.max(2 * r / img.naturalWidth, 2 * r / img.naturalHeight); c.drawImage(img, x - img.naturalWidth * s / 2, y - img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s); }
  else {
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#FFC93C'); g.addColorStop(1, '#FF5A5F'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const ch = (name || '').trim().slice(0, 1);
    if (ch) { c.font = `900 ${r}px ${FONT}`; c.fillText(ch, x, y + r * .05); } else { c.font = `${r}px ${EMOJI}`; c.fillText('🙂', x, y + r * .05); }
  }
  c.restore();
}
function text(c, s, x, y, size, color, weight = 900, align = 'center', extra = {}) {
  if (!s) return; c.save(); c.font = `${weight} ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color;
  if (extra.stroke) { c.lineJoin = 'round'; c.strokeStyle = extra.stroke; c.lineWidth = size * (extra.sw || .18); c.strokeText(s, x, y); }
  if (extra.glow) { c.shadowColor = extra.glow; c.shadowBlur = size * .6; }
  if (extra.shadow) { c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = size * .3; c.shadowOffsetY = size * .06; }
  c.fillText(s, x, y); if (extra.glow) c.fillText(s, x, y); c.restore();
}
// 三個按鈕：狀態隨時間變化（出現 → 被點 → 變成已點）
function buttons(c, t, u, rects, style) {
  const labels = [['👍', '點讚', '已按讚'], ['', '訂閱', '已訂閱'], ['🔔', '開啟小鈴鐺', '已開啟']];
  rects.forEach((r, i) => {
    const appear = clamp((t - .45 - i * .2) / .35, 0, 1); if (!appear) return;
    const tapT = t - TAPS[i], tapped = tapT >= 0, press = tapT >= 0 && tapT < .18 ? .9 : 1;
    const s = easeBack(appear) * press, h = r.h, w = r.w;
    c.save(); c.translate(r.x + w / 2, r.y + h / 2); c.scale(s, s); c.globalAlpha = Math.min(1, appear * 1.5);
    let bg, fg, border = null;
    if (style === 'minimal') { bg = tapped ? '#111' : '#fff'; fg = tapped ? '#fff' : '#111'; border = '#111'; }
    else if (style === 'neon') { bg = 'rgba(10,0,30,.7)'; fg = '#fff'; border = i === 1 ? '#ff3df2' : '#3df2ff'; }
    else if (i === 1) { bg = tapped ? '#3a3a3a' : '#FF0033'; fg = '#fff'; }
    else if (i === 0) { bg = tapped ? '#3EA6FF' : '#fff'; fg = tapped ? '#fff' : '#111'; }
    else { bg = tapped ? '#FFC93C' : '#fff'; fg = '#111'; }
    if (style === 'neon') { c.shadowColor = border; c.shadowBlur = u * .04; }
    else { c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = u * .025; c.shadowOffsetY = u * .006; }
    rr(c, -w / 2, -h / 2, w, h, h / 2); c.fillStyle = bg; c.fill();
    c.shadowColor = 'transparent';
    if (border) { c.lineWidth = u * .006; c.strokeStyle = border; c.stroke(); }
    const [ic, a, b] = labels[i], label = tapped ? b : a, fs = h * .42;
    c.font = `900 ${fs}px ${FONT}`; const tw = c.measureText(label).width, iw = ic ? fs * 1.25 : 0, x0 = -(tw + iw) / 2;
    if (ic) {
      c.save(); c.font = `${fs}px ${EMOJI}`; c.textAlign = 'left'; c.textBaseline = 'middle';
      if (i === 2 && tapT >= 0 && tapT < 1.2) { c.translate(x0 + fs * .5, 0); c.rotate(Math.sin(tapT * 28) * .35 * (1 - tapT / 1.2)); c.fillText(ic, -fs * .5, 0); }
      else c.fillText(ic, x0, 0);
      c.restore();
    }
    c.fillStyle = fg; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(label, x0 + iw, 0);
    c.restore();
  });
  // 手指游標移到按鈕上點擊
  if (t > TAPS[0] - .5 && t < TAPS[2] + .6) {
    let k = 0; while (k < 2 && t > TAPS[k] + .15) k++;
    const from = k === 0 ? { x: rects[0].x + rects[0].w * .9, y: rects[0].y + rects[0].h * 2.2 } : center(rects[k - 1]), to = center(rects[k]);
    const start = k === 0 ? TAPS[0] - .5 : TAPS[k - 1] + .15, m = easeIO(clamp((t - start) / (TAPS[k] - start), 0, 1));
    const x = from.x + (to.x - from.x) * m + rects[k].w * .18, y = from.y + (to.y - from.y) * m + rects[k].h * .25;
    const tap = t - TAPS[k], sc = tap >= 0 && tap < .18 ? .85 : 1;
    c.save(); c.font = `${rects[0].h * .8 * sc}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'top'; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 8; c.fillText('👆', x, y); c.restore();
  }
}
const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
function layoutButtons(W, H, u, cy, column, wScale = 1) {
  const h = u * .1, gap = u * .035;
  if (column) { const w = Math.min(W * .62, u * .62) * wScale; return [0, 1, 2].map((i) => ({ x: W / 2 - w / 2, y: cy + i * (h + gap), w, h })); }
  const w = Math.min(W * .26, u * .5) * wScale, tw = w * 3 + gap * 2; return [0, 1, 2].map((i) => ({ x: W / 2 - tw / 2 + i * (w + gap), y: cy, w, h }));
}
function blurBg(c, bg, W, H, dim, blur = true) {
  if (!bg) return false;
  if (blur) { tiny.width = Math.max(4, Math.round(W / 28)); tiny.height = Math.max(4, Math.round(H / 28)); tctx.drawImage(bg, 0, 0, tiny.width, tiny.height); c.imageSmoothingEnabled = true; c.drawImage(tiny, 0, 0, W, H); }
  else { const s = Math.max(W / bg.width, H / bg.height); c.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) / 2, bg.width * s, bg.height * s); }
  c.fillStyle = `rgba(0,0,0,${dim})`; c.fillRect(0, 0, W, H); return true;
}
/* o: {tpl, name, sub, img, bg(最後畫面), accent} ; t＝片尾開始後秒數 */
function drawOutro(c, W, H, t, o) {
  const u0 = Math.min(W, H), column = H > W * 1.15, u = u0 * (column ? 1.22 : 1), tpl = OUTROS[o.tpl] ? o.tpl : 'yt';
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  const pop = easeBack(clamp(t / .45, 0, 1)), fadeIn = clamp(t / .3, 0, 1);
  if (tpl === 'yt') {
    if (!blurBg(c, o.bg, W, H, .55)) { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c1c1c'); g.addColorStop(1, '#3d3d3d'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    const ay = column ? H * .27 : H * .3, r = u * (column ? .16 : .13);
    c.save(); c.translate(W / 2, ay); c.scale(pop, pop); avatar(c, o.img, o.name, 0, 0, r, '#fff', u * .012); c.restore();
    c.globalAlpha = fadeIn; text(c, o.name, W / 2, ay + r + u * .085, u * .066, '#fff', 900, 'center', { shadow: 1 }); text(c, o.sub, W / 2, ay + r + u * .15, u * .038, 'rgba(255,255,255,.82)', 500, 'center', { shadow: 1 }); c.globalAlpha = 1;
    buttons(c, t, u, layoutButtons(W, H, u, column ? H * .55 : H * .7, column), 'yt');
  } else if (tpl === 'minimal') {
    c.fillStyle = '#F7F4EF'; c.fillRect(0, 0, W, H);
    const ay = column ? H * .26 : H * .3, r = u * (column ? .15 : .12);
    c.save(); c.translate(W / 2, ay); c.scale(pop, pop); c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = u * .05; avatar(c, o.img, o.name, 0, 0, r, '#fff', u * .01); c.restore();
    c.globalAlpha = fadeIn; text(c, o.name, W / 2, ay + r + u * .08, u * .062, '#111'); text(c, o.sub, W / 2, ay + r + u * .14, u * .036, '#6b6b6b', 500);
    text(c, '喜歡的話別忘了', W / 2, column ? H * .5 : H * .63, u * .034, '#8a8a8a', 700); c.globalAlpha = 1;
    buttons(c, t, u, layoutButtons(W, H, u, column ? H * .54 : H * .69, column), 'minimal');
  } else if (tpl === 'card') {
    if (!blurBg(c, o.bg, W, H, .25, false)) { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#3a7bd5'); g.addColorStop(1, '#00d2ff'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    const cw = Math.min(W * .9, u * 1.1), ch = column ? u * .5 : H * .62, slide = easeOut(clamp(t / .5, 0, 1)), cx = (W - cw) / 2, cy = H - ch - u * .06 + (1 - slide) * (ch + u * .1);
    c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = u * .05; rr(c, cx, cy, cw, ch, u * .05); c.fillStyle = '#fff'; c.fill(); c.restore();
    const r = u * .09; avatar(c, o.img, o.name, cx + u * .06 + r, cy + u * .06 + r, r, o.accent || '#FFC93C', u * .008);
    text(c, o.name, cx + u * .09 + r * 2, cy + u * .06 + r * .7, u * .055, '#111', 900, 'left'); text(c, o.sub, cx + u * .09 + r * 2, cy + u * .06 + r * 1.45, u * .032, '#666', 500, 'left');
    const rects = layoutButtons(W, H, u, cy + u * .1 + r * 2.2, false, cw / (Math.min(W * .26, u * .5) * 3.4)).map((b) => ({ ...b, h: b.h * .9 }));
    buttons(c, t - .3, u, rects, 'yt');
  } else if (tpl === 'neon') {
    const g = c.createRadialGradient(W / 2, H * .35, 0, W / 2, H * .35, Math.hypot(W, H) * .6); g.addColorStop(0, '#3b0a5c'); g.addColorStop(1, '#07000f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const ay = column ? H * .27 : H * .3, r = u * (column ? .15 : .12);
    c.save(); c.translate(W / 2, ay); c.rotate(t * 2.2); c.lineWidth = u * .014; c.shadowBlur = u * .05;
    ['#ff3df2', '#3df2ff', '#ffe23d'].forEach((col, i) => { c.strokeStyle = col; c.shadowColor = col; c.beginPath(); c.arc(0, 0, r + u * .03, i * 2.1, i * 2.1 + 1.6); c.stroke(); });
    c.restore();
    c.save(); c.translate(W / 2, ay); c.scale(pop, pop); avatar(c, o.img, o.name, 0, 0, r); c.restore();
    c.globalAlpha = fadeIn; text(c, o.name, W / 2, ay + r + u * .1, u * .066, '#fff', 900, 'center', { glow: '#ff3df2' }); text(c, o.sub, W / 2, ay + r + u * .165, u * .036, '#cfc4ff', 500); c.globalAlpha = 1;
    buttons(c, t, u, layoutButtons(W, H, u, column ? H * .56 : H * .7, column), 'neon');
  } else {
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff5f6d'); g.addColorStop(1, '#ffc371'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2, column ? H * .15 : H * .16); const s2 = easeBack(clamp(t / .5, 0, 1)); c.scale(s2, s2); text(c, '感謝收看', 0, 0, u * .14, '#fff', 900, 'center', { stroke: '#c2185b', sw: .16 }); c.restore();
    const ay = column ? H * .34 : H * .42, r = u * (column ? .12 : .1);
    c.globalAlpha = fadeIn; avatar(c, o.img, o.name, W / 2, ay, r, '#fff', u * .01); text(c, o.name, W / 2, ay + r + u * .07, u * .055, '#fff', 900, 'center', { shadow: 1 }); c.globalAlpha = 1;
    buttons(c, t, u, layoutButtons(W, H, u, column ? H * .52 : H * .66, column), 'yt');
    if (t > 3.1) { c.globalAlpha = clamp((t - 3.1) / .4, 0, 1); text(c, '下集見 👋', W / 2, column ? H * .86 : H * .92, u * .06, '#fff', 900, 'center', { shadow: 1 }); }
  }
  c.restore();
}

// ================= 合成音效與音樂 =================
const SR = 44100;
const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
function noiseBuf(oc, len = 1) { const b = oc.createBuffer(1, Math.ceil(oc.sampleRate * len), oc.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }
function tone(oc, out, f, t, dur, type = 'sine', peak = .3, a = .005, f2 = null) {
  const o = oc.createOscillator(), g = oc.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, a, peak, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + dur + .05);
}
function noise(oc, out, nb, t, dur, peak, type = 'highpass', f = 2000, f2 = null, q = 1) {
  const s = oc.createBufferSource(), flt = oc.createBiquadFilter(), g = oc.createGain(); s.buffer = nb; flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
  if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur); env(g, t, .004, peak, dur); s.connect(flt); flt.connect(g); g.connect(out); s.start(t, Math.random() * .3, dur + .1);
}
const SFX = {
  whoosh: { n: '咻', len: .6, f: (oc, o, nb) => noise(oc, o, nb, 0, .5, .9, 'bandpass', 300, 5000, 1.2) },
  ding: { n: '叮', len: 1.2, f: (oc, o) => { tone(oc, o, 1760, 0, 1, 'sine', .35); tone(oc, o, 2640, 0, .6, 'sine', .12); tone(oc, o, 3520, 0, .3, 'sine', .06); } },
  pop: { n: '啵', len: .2, f: (oc, o) => tone(oc, o, 900, 0, .1, 'sine', .6, .002, 180) },
  boom: { n: '咚', len: .8, f: (oc, o, nb) => { tone(oc, o, 130, 0, .6, 'sine', .9, .003, 38); noise(oc, o, nb, 0, .08, .4, 'lowpass', 1200); } },
  shutter: { n: '喀嚓', len: .3, f: (oc, o, nb) => { noise(oc, o, nb, 0, .03, .8, 'highpass', 3000); noise(oc, o, nb, .09, .05, .7, 'highpass', 2000); } },
  coin: { n: '金幣', len: .6, f: (oc, o) => { tone(oc, o, 988, 0, .08, 'square', .18); tone(oc, o, 1319, .08, .45, 'square', .18); } },
  error: { n: '錯誤', len: .6, f: (oc, o) => { tone(oc, o, 180, 0, .16, 'square', .22); tone(oc, o, 140, .2, .25, 'square', .22); } },
  clap: { n: '掌聲', len: 2, f: (oc, o, nb) => { const r = rng(7); for (let i = 0; i < 60; i++) noise(oc, o, nb, r() * 1.6, .05 + r() * .04, .25 + r() * .3, 'bandpass', 1200 + r() * 1500, null, .8); } },
  type: { n: '打字', len: .9, f: (oc, o, nb) => { const r = rng(3); for (let i = 0; i < 9; i++) noise(oc, o, nb, i * .09 + r() * .02, .02, .5, 'bandpass', 2500 + r() * 1500, null, 3); } },
  rise: { n: '上升', len: .7, f: (oc, o) => tone(oc, o, 300, 0, .6, 'triangle', .3, .02, 1400) },
};
const sfxCache = new Map();
async function genSfx(k) {
  if (sfxCache.has(k)) return sfxCache.get(k);
  const d = SFX[k]; if (!d || !OAC) return null;
  const p = (async () => { const oc = new OAC(1, Math.ceil(SR * d.len), SR), out = oc.createGain(); out.connect(oc.destination); d.f(oc, out, noiseBuf(oc)); return oc.startRendering(); })();
  sfxCache.set(k, p); return p;
}
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const PROG = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]; // C G Am F
const MUSIC = {
  upbeat: { n: '輕快陽光', bpm: 118, bars: 16 },
  lofi: { n: 'Lo-fi 放鬆', bpm: 80, bars: 8 },
  edm: { n: '動感節拍', bpm: 126, bars: 16 },
  chill: { n: '溫暖氛圍', bpm: 88, bars: 8 },
};
async function genMusic(id) {
  const m = MUSIC[id]; if (!m || !OAC) return null;
  const b = 60 / m.bpm, dur = m.bars * 4 * b, oc = new OAC(2, Math.ceil(SR * dur), SR), nb = noiseBuf(oc, 1);
  const master = oc.createGain(); master.gain.value = .55; master.connect(oc.destination);
  const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = id === 'lofi' ? 1400 : 4200; lp.connect(master);
  const kick = (t, v = .9) => tone(oc, master, 150, t, .32, 'sine', v, .002, 42);
  const hat = (t, v = .12) => noise(oc, master, nb, t, .04, v, 'highpass', 7000);
  const snare = (t, v = .35) => { noise(oc, master, nb, t, .16, v, 'bandpass', 1800, null, .7); tone(oc, master, 190, t, .1, 'triangle', v * .5); };
  const pad = (ch, t, len, v = .07, type = 'sawtooth') => ch.forEach((n) => tone(oc, lp, hz(n), t, len, type, v, .25));
  for (let bar = 0; bar < m.bars; bar++) {
    const t0 = bar * 4 * b, ch = PROG[bar % 4];
    if (id === 'upbeat') {
      for (let i = 0; i < 4; i++) { kick(t0 + i * b, i % 2 ? .6 : .85); hat(t0 + i * b + b / 2); }
      snare(t0 + b, .25); snare(t0 + 3 * b, .25);
      for (let i = 0; i < 8; i++) if (i % 2 === 0 || i === 3 || i === 7) ch.forEach((n) => tone(oc, lp, hz(n + 12), t0 + i * b / 2, b * .35, 'triangle', .05));
      tone(oc, lp, hz(ch[0] - 24), t0, b * 1.8, 'triangle', .22); tone(oc, lp, hz(ch[0] - 24), t0 + 2 * b, b * 1.8, 'triangle', .22);
      const mel = [ch[2] + 12, ch[1] + 12, ch[0] + 12, ch[1] + 12]; mel.forEach((n, i) => tone(oc, lp, hz(n), t0 + i * b, b * .6, 'sine', .07));
    } else if (id === 'lofi') {
      kick(t0, .7); kick(t0 + 2.5 * b, .55); snare(t0 + b, .2); snare(t0 + 3 * b, .2);
      for (let i = 0; i < 8; i++) hat(t0 + i * b / 2 + (i % 2 ? b * .08 : 0), .06);
      pad(ch.map((n) => n - 12).concat([ch[0] + 11]), t0, 4 * b, .05, 'triangle');
      tone(oc, lp, hz(ch[0] - 24), t0, 1.5 * b, 'sine', .25); tone(oc, lp, hz(ch[1] - 24), t0 + 2 * b, 1.5 * b, 'sine', .2);
      for (let i = 0; i < 6; i++) noise(oc, master, nb, t0 + Math.random() * 4 * b, .01, .05, 'highpass', 3000);
    } else if (id === 'edm') {
      for (let i = 0; i < 4; i++) { kick(t0 + i * b, .95); hat(t0 + i * b + b / 2, .16); tone(oc, lp, hz(ch[0] - 12), t0 + i * b + b / 2, b * .4, 'sawtooth', .12); }
      snare(t0 + b, .4); snare(t0 + 3 * b, .4);
      if (bar % 2 === 1) for (let i = 0; i < 4; i++) ch.forEach((n) => tone(oc, lp, hz(n + 12), t0 + i * b + b * .75, b * .2, 'square', .03));
    } else {
      pad(ch, t0, 4 * b, .045, 'sine'); pad(ch.map((n) => n + 12), t0, 4 * b, .02, 'triangle');
      tone(oc, lp, hz(ch[0] - 24), t0, 4 * b, 'sine', .16, .4);
      for (let i = 0; i < 8; i++) tone(oc, lp, hz(ch[i % 3] + 24), t0 + i * b / 2, b * 1.2, 'sine', .035);
      if (bar % 2 === 0) kick(t0, .35);
    }
  }
  return oc.startRendering();
}
// 匯入的音訊檔解碼
async function decodeFile(file) {
  const buf = await file.arrayBuffer(); const oc = new OAC(2, 1, SR);
  return new Promise((res, rej) => { const p = oc.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); });
}

window.HLM = { TRANS, RANDOM, composeTrans, OUTROS, TAPS, drawOutro, SFX, genSfx, MUSIC, genMusic, decodeFile };
})();
