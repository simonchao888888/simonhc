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
// ---- 程式作曲的配樂庫（80 首，全部原創合成，沒有版權問題）----
const CHORD = { M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], D7: [0, 4, 7, 10], sus: [0, 5, 7], add9: [0, 4, 7, 14] };
const PROGS = {
  pop: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], sad: [[9, 'm'], [5, 'M'], [0, 'M'], [7, 'M']], fifties: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']],
  jazz: [[2, 'm7'], [7, 'D7'], [0, 'M7'], [9, 'm7']], royal: [[5, 'M7'], [7, 'D7'], [4, 'm7'], [9, 'm7']], dream: [[0, 'M7'], [5, 'M7'], [0, 'M7'], [5, 'M7']],
  happy: [[0, 'M'], [5, 'M'], [0, 'M'], [7, 'M']], lift: [[5, 'M'], [7, 'M'], [9, 'm'], [0, 'add9']], warm: [[0, 'add9'], [4, 'm'], [5, 'M7'], [7, 'sus']],
  minor: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], dark: [[0, 'm'], [5, 'm'], [7, 'm'], [0, 'm']], epic: [[0, 'm'], [10, 'M'], [8, 'M'], [10, 'M']],
  tense: [[0, 'm'], [1, 'M'], [0, 'm'], [6, 'M']], cyber: [[0, 'm7'], [10, 'M'], [8, 'M7'], [7, 'm']], lofi: [[2, 'm7'], [7, 'D7'], [0, 'M7'], [0, 'M7']],
};
const MINOR = new Set(['minor', 'dark', 'epic', 'tense', 'cyber']);
const DRUMS = {
  pop: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  four: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', clap: 1 },
  hiphop: { k: 'x......x..x.....', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', sw: .12 },
  trap: { k: 'x.........x..x..', s: '........x.......', h: 'x.x.xxx.x.x.xxxx' },
  lofi: { k: 'x.........x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', sw: .16, soft: 1 },
  rock: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', loud: 1 },
  dembow: { k: 'x...x...x...x...', s: '...x..x....x..x.', h: 'x.x.x.x.x.x.x.x.' },
  funk: { k: 'x..x....x.x.....', s: '....x..o....x..o', h: 'xxxxxxxxxxxxxxxx', sw: .06 },
  half: { k: 'x.........x.....', s: '........x.......', h: 'x...x...x...x...' },
  march: { k: 'x.......x.......', s: '..x...x.x.x...x.', tom: 'x.......x...x.x.', h: '' },
  tick: { k: 'x...............', s: '', h: '..x...x...x...x.', soft: 1 },
  shuffle: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x..x..x.x..x..x.', soft: 1 },
};
// 音色：波形、濾波、起音、餘音、音量
const INST = {
  piano: { w: 'triangle', f: 3200, a: .005, d: .9, v: .2, h: .35 }, epiano: { w: 'sine', f: 2600, a: .01, d: 1.1, v: .22, h: .5 },
  synth: { w: 'sawtooth', f: 2600, a: .01, d: .35, v: .08 }, pluck: { w: 'square', f: 2200, a: .003, d: .22, v: .07 },
  bell: { w: 'sine', f: 8000, a: .002, d: 1.2, v: .13, bell: 1 }, pad: { w: 'sawtooth', f: 1100, a: .5, d: 2.4, v: .045, det: 1 },
  string: { w: 'sawtooth', f: 1800, a: .35, d: 1.8, v: .05, det: 1 }, brass: { w: 'sawtooth', f: 1600, a: .05, d: .5, v: .08 },
  chip: { w: 'square', f: 6000, a: .002, d: .14, v: .06 }, marimba: { w: 'sine', f: 5000, a: .002, d: .35, v: .2, h: .25 },
  guitar: { w: 'triangle', f: 2400, a: .003, d: .6, v: .16, h: .3 }, organ: { w: 'square', f: 1400, a: .02, d: .6, v: .05 },
  whistle: { w: 'sine', f: 6000, a: .04, d: .4, v: .12 }, glass: { w: 'triangle', f: 7000, a: .002, d: 1.6, v: .1, bell: 1 },
};
// 80 首的名單。正式的音檔是 tools/music/（真實樂器取樣＋電音合成）算好的 music/<id>.m4a；下面的 p、k… 只有音檔載不到時，現場合成簡單版才會用到。
// id 與 bpm 要和 tools/music/songs.py 一致。p＝和弦進行、k＝調、d＝鼓、b＝貝斯、t＝上層［樂句, 音色］
const MUSIC_LIST = [
  ['vlove', '深情告白', '小提琴', 76, 'pop', 2, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vsky', '電音小提琴', '小提琴', 128, 'minor', 9, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vmoon', '月光', '小提琴', 72, 'dark', 0, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vfolk', '鄉村小提琴', '小提琴', 116, 'happy', 7, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vstorm', '暴風弦樂', '小提琴', 140, 'epic', 5, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vtango', '探戈之夜', '小提琴', 120, 'tense', 10, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vspring', '春日圓舞', '小提琴', 104, 'warm', 7, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vhero', '弦樂英雄', '小提琴', 100, 'epic', 3, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vnight', '夜色溫柔', '小提琴', 96, 'royal', 5, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['vfarewell', '離別', '小提琴', 68, 'sad', 9, 'half', 'rootq', [['pad', 'string'], ['lead', 'string']]],
  ['neon', '霓虹大舞台', '電音', 128, 'epic', 2, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['fbass', '未來低音', '電音', 150, 'royal', 5, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['trap', '陷阱節拍', '電音', 140, 'dark', 0, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['dnb', '極速鼓打貝斯', '電音', 174, 'minor', 5, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['synthwave', '復古合成器', '電音', 100, 'minor', 0, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['tropical', '熱帶海岸', '電音', 104, 'lift', 9, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['techno', '地下鐵客', '電音', 132, 'cyber', 7, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['dubstep', '重低音轟炸', '電音', 140, 'dark', 3, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['hardstyle', '全場沸騰', '電音', 150, 'epic', 10, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['deephouse', '深夜浩室', '電音', 120, 'jazz', 5, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['rockon', '搖滾開場', '搖滾', 132, 'minor', 0, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['punk', '龐克衝刺', '搖滾', 172, 'pop', 2, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['hardrock', '硬式搖滾', '搖滾', 112, 'minor', 7, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['metal', '金屬風暴', '搖滾', 160, 'epic', 4, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['rockballad', '搖滾抒情', '搖滾', 76, 'pop', 7, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['blues', '藍調吉他', '搖滾', 104, 'fifties', 9, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['indie', '獨立樂團', '搖滾', 124, 'lift', 5, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['rocknroll', '老派搖滾', '搖滾', 168, 'fifties', 9, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['stadium', '萬人體育場', '搖滾', 92, 'epic', 10, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['garage', '車庫樂團', '搖滾', 144, 'minor', 2, 'rock', 'root8', [['stab', 'organ'], ['lead', 'synth']]],
  ['upbeat', '輕快陽光', '輕快', 118, 'pop', 0, 'pop', 'root8', [['stab', 'piano'], ['lead', 'whistle']]],
  ['sunny', '早安晴天', '輕快', 112, 'happy', 7, 'pop', 'rootq', [['pluck', 'guitar'], ['bell', 'marimba']]],
  ['soda', '夏日汽水', '輕快', 124, 'lift', 2, 'four', 'off', [['arp16', 'pluck'], ['lead', 'chip']]],
  ['stroll', '散步去', '輕快', 100, 'fifties', 5, 'shuffle', 'walk', [['piano', 'piano'], ['bell', 'glass']]],
  ['bike', '單車小旅行', '輕快', 128, 'pop', 9, 'pop', 'root8', [['arp8', 'guitar'], ['lead', 'whistle']]],
  ['picnic', '野餐日', '輕快', 108, 'happy', 4, 'tick', 'bounce', [['pizz', 'pluck'], ['bell', 'marimba']]],
  ['chill', '溫暖氛圍', '溫馨', 88, 'warm', 0, 'tick', 'sub', [['pad', 'pad'], ['arp8', 'glass']]],
  ['home', '回家的路', '溫馨', 80, 'sad', 2, 'tick', 'rootq', [['piano', 'piano'], ['pad', 'string']]],
  ['letter', '寫給你的信', '溫馨', 72, 'royal', 5, null, 'sub', [['piano', 'epiano'], ['bell', 'glass']]],
  ['morning', '慢慢早晨', '溫馨', 92, 'dream', 7, 'lofi', 'rootq', [['pluck', 'guitar'], ['pad', 'pad']]],
  ['family', '一家人', '溫馨', 96, 'fifties', 0, 'shuffle', 'walk', [['piano', 'piano'], ['lead', 'whistle']]],
  ['edm', '動感節拍', '動感', 126, 'minor', 9, 'four', 'off', [['stab', 'synth'], ['arp16', 'pluck']]],
  ['party', '派對開始', '動感', 124, 'pop', 2, 'four', 'off', [['stab', 'organ'], ['lead', 'synth']]],
  ['drop', '能量爆發', '動感', 128, 'epic', 4, 'four', 'root8', [['arp16', 'synth'], ['pad', 'pad']]],
  ['house', '午夜浩室', '動感', 122, 'jazz', 5, 'four', 'off', [['stab', 'epiano'], ['pad', 'pad']]],
  ['rave', '霓虹舞池', '動感', 130, 'cyber', 7, 'four', 'root8', [['arp16', 'chip'], ['stab', 'synth']]],
  ['dance', '一起跳', '動感', 100, 'minor', 0, 'dembow', 'reggae', [['pluck', 'pluck'], ['lead', 'whistle']]],
  ['lofi', 'Lo-fi 放鬆', 'Lo-fi', 80, 'lofi', 0, 'lofi', 'rootq', [['piano', 'epiano'], ['pad', 'pad']]],
  ['study', '讀書時光', 'Lo-fi', 76, 'jazz', 3, 'lofi', 'walk', [['piano', 'epiano'], ['bell', 'glass']]],
  ['rain', '雨天咖啡', 'Lo-fi', 72, 'royal', 8, 'lofi', 'sub', [['piano', 'piano'], ['pad', 'pad']]],
  ['desk', '深夜書桌', 'Lo-fi', 84, 'dream', 10, 'hiphop', 'rootq', [['pluck', 'guitar'], ['pad', 'pad']]],
  ['tape', '舊卡帶', 'Lo-fi', 78, 'lofi', 5, 'lofi', 'walk', [['stab', 'organ'], ['bell', 'marimba']]],
  ['epic', '史詩序章', '電影感', 90, 'epic', 2, 'march', 'sub', [['pad', 'string'], ['stab', 'brass']]],
  ['hope', '希望之光', '電影感', 84, 'lift', 0, 'half', 'rootq', [['piano', 'piano'], ['pad', 'string']]],
  ['journey', '遠方旅程', '電影感', 96, 'sad', 7, 'march', 'root8', [['arp8', 'pluck'], ['pad', 'string']]],
  ['hero', '英雄登場', '電影感', 100, 'minor', 5, 'march', 'root8', [['stab', 'brass'], ['pad', 'string']]],
  ['dawn', '黎明', '電影感', 70, 'warm', 9, null, 'sub', [['pad', 'string'], ['bell', 'glass']]],
  ['cute', '小可愛', '可愛搞笑', 116, 'happy', 0, 'tick', 'bounce', [['pizz', 'marimba'], ['bell', 'glass']]],
  ['funny', '搞笑日常', '可愛搞笑', 112, 'fifties', 5, 'shuffle', 'bounce', [['pizz', 'pluck'], ['lead', 'chip']]],
  ['oops', '出包了', '可愛搞笑', 104, 'tense', 7, 'tick', 'bounce', [['pizz', 'marimba']]],
  ['boing', '彈跳彈跳', '可愛搞笑', 124, 'happy', 2, 'pop', 'bounce', [['arp8', 'chip'], ['bell', 'marimba']]],
  ['toy', '玩具盒', '可愛搞笑', 98, 'dream', 9, null, 'bounce', [['arp16', 'glass'], ['pizz', 'marimba']]],
  ['runway', '伸展台', '時尚', 120, 'cyber', 2, 'four', 'off', [['stab', 'synth'], ['pad', 'pad']]],
  ['vogue', '時尚週', '時尚', 116, 'minor', 4, 'four', 'funk', [['pluck', 'pluck'], ['stab', 'organ']]],
  ['citypop', '城市流行', '時尚', 108, 'royal', 0, 'funk', 'funk', [['stab', 'epiano'], ['lead', 'synth']]],
  ['tipsy', '微醺時刻', '時尚', 92, 'jazz', 7, 'hiphop', 'walk', [['piano', 'epiano'], ['pad', 'pad']]],
  ['tech', '未來科技', '科技', 120, 'cyber', 9, 'half', 'off', [['arp16', 'pluck'], ['pad', 'pad']]],
  ['data', '數據流', '科技', 128, 'dark', 2, 'four', 'root8', [['arp16', 'chip'], ['pad', 'pad']]],
  ['pulse', '脈衝', '科技', 110, 'minor', 5, 'tick', 'root8', [['arp8', 'synth'], ['bell', 'glass']]],
  ['cyber', '賽博城市', '科技', 100, 'cyber', 0, 'trap', 'sub', [['arp16', 'synth'], ['pad', 'pad']]],
  ['heart', '心動', '浪漫', 88, 'royal', 2, 'lofi', 'rootq', [['piano', 'epiano'], ['bell', 'glass']]],
  ['slow', '慢舞', '浪漫', 76, 'sad', 5, 'shuffle', 'sub', [['pad', 'string'], ['piano', 'piano']]],
  ['sweet', '甜甜的', '浪漫', 100, 'lift', 9, 'pop', 'rootq', [['pluck', 'guitar'], ['bell', 'marimba']]],
  ['stars', '星空下', '浪漫', 68, 'dream', 4, null, 'sub', [['arp8', 'glass'], ['pad', 'pad']]],
  ['mystery', '懸疑追查', '懸疑', 96, 'dark', 2, 'tick', 'sub', [['arp8', 'pluck'], ['pad', 'pad']]],
  ['tense', '緊張時刻', '懸疑', 120, 'tense', 4, 'half', 'root8', [['arp16', 'synth'], ['pad', 'string']]],
  ['shadow', '暗影', '懸疑', 80, 'tense', 7, 'march', 'sub', [['pad', 'string'], ['bell', 'glass']]],
  ['sport', '熱血運動', '運動', 140, 'epic', 9, 'rock', 'root8', [['stab', 'brass'], ['arp8', 'synth']]],
  ['sprint', '衝刺', '運動', 150, 'minor', 2, 'rock', 'root8', [['arp16', 'synth'], ['stab', 'organ']]],
  ['victory', '勝利時刻', '運動', 132, 'lift', 0, 'pop', 'root8', [['stab', 'brass'], ['lead', 'synth']]],
];
const MUSIC = Object.fromEntries(MUSIC_LIST.map(([id, n, cat, bpm, p, k, d, b, t]) => [id, { n, cat, bpm, p, k, d, b, t }]));
const MUSIC_CATS = [...new Set(MUSIC_LIST.map((x) => x[2]))];
function seedOf(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
const barsOf = (m) => Math.max(8, Math.min(24, Math.round(m.bpm / 32) * 4)); // 每首約 30 秒，取整數個 4 小節
const musicSec = (id) => barsOf(MUSIC[id]) * 240 / MUSIC[id].bpm; // 音檔尾端多留 0.05 秒，循環要接在這裡拍子才不會跑掉
async function genMusic(id) {
  const m = MUSIC[id]; if (!m || !OAC) return null;
  const beat = 60 / m.bpm, bar = beat * 4, bars = barsOf(m), dur = bars * bar;
  const oc = new OAC(2, Math.ceil(SR * (dur + .05)), SR), nb = noiseBuf(oc, 1), r = rng(seedOf(id));
  const comp = oc.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(oc.destination);
  const master = oc.createGain(); master.gain.value = .6; master.connect(comp);
  const bus = (f) => { const lp = oc.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f; lp.connect(master); return lp; };
  const prog = PROGS[m.p], minor = MINOR.has(m.p), root = 48 + m.k, scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const d = m.d && DRUMS[m.d], st = bar / 16, sw = d?.sw || 0, at = (bi, s) => bi * bar + s * st + (s % 2 ? sw * st : 0);
  const vol = d?.soft ? .55 : d?.loud ? 1.1 : .85;
  const note = (inst, midi, t, len, vel = 1) => {
    const I = INST[inst], out = bus(I.f), f = hz(midi), peak = I.v * vel, dec = Math.min(I.d, Math.max(.08, len * 1.6));
    const mk = (type, fr, pk) => { const o = oc.createOscillator(), g = oc.createGain(); o.type = type; o.frequency.value = fr; env(g, t, I.a, pk, dec); o.connect(g); g.connect(out); o.start(t); o.stop(t + I.a + dec + .05); return o; };
    mk(I.w, f, peak); if (I.det) { mk(I.w, f * 1.006, peak * .8); mk(I.w, f * .994, peak * .8); }
    if (I.h) mk('sine', f * 2, peak * I.h); if (I.bell) mk('sine', f * 2.76, peak * .35);
  };
  // 簡單旋律：每兩小節一個動機，B 段移到新和弦
  const motif = Array.from({ length: 8 }, () => (r() < .72 ? Math.floor(r() * 5) : null));
  for (let bi = 0; bi < bars; bi++) {
    const [deg, q] = prog[bi % prog.length], cr = root + deg, tones = CHORD[q].map((x) => cr + 12 + x), t0 = bi * bar;
    // 鼓
    if (d) {
      for (let s = 0; s < 16; s++) {
        const t = at(bi, s);
        if (d.k[s] === 'x') tone(oc, master, 150, t, .3, 'sine', .9 * vol, .002, 42);
        if (d.s && d.s[s] && d.s[s] !== '.') { const v = (d.s[s] === 'o' ? .12 : .32) * vol; if (d.clap) { for (let c = 0; c < 3; c++) noise(oc, master, nb, t + c * .008, .1, v, 'bandpass', 1500, null, .9); } else { noise(oc, master, nb, t, .15, v, 'bandpass', 1900, null, .7); tone(oc, master, 190, t, .08, 'triangle', v * .5); } }
        if (d.h && d.h[s] === 'x') noise(oc, master, nb, t, d.h === 'x...x...x...x...' ? .12 : .035, (s % 4 === 2 ? .12 : .08) * vol, 'highpass', 7500);
        if (d.tom && d.tom[s] === 'x') tone(oc, master, 110, t, .4, 'sine', .55, .003, 60);
      }
      if (bi % 8 === 7) noise(oc, master, nb, t0 + bar - beat, beat, .08, 'highpass', 2500, 9000); // 每 8 小節一個過門
    }
    // 貝斯
    const bp = { root8: [0, 2, 4, 6, 8, 10, 12, 14], rootq: [0, 4, 8, 12], off: [2, 6, 10, 14], sub: [0], walk: [0, 4, 8, 12], funk: [0, 3, 6, 8, 10, 13], bounce: [0, 4, 8, 12], reggae: [0, 3, 6, 8, 11, 14] }[m.b] || [0];
    bp.forEach((s, i) => {
      let n = cr - 12;
      if (m.b === 'walk') n += [0, CHORD[q][1], 7, i === 3 ? 9 : 5][i] ?? 0;
      if (m.b === 'funk') n += [0, 12, 0, 0, 12, 7][i];
      if (m.b === 'bounce') n += i % 2 ? 7 : 0;
      const len = m.b === 'sub' ? bar * .95 : m.b === 'bounce' ? st * 1.2 : st * (m.b === 'rootq' ? 3.5 : 1.7);
      tone(oc, bus(m.b === 'sub' ? 600 : 900), hz(n), at(bi, s), len, m.b === 'sub' || m.b === 'walk' ? 'sine' : 'triangle', .3, .006);
    });
    // 上層
    for (const [pat, inst] of m.t) {
      if (pat === 'pad') tones.forEach((n) => note(inst, n, t0, bar * .98, .9));
      else if (pat === 'stab') [2, 6, 10, 14].forEach((s) => tones.forEach((n) => note(inst, n, at(bi, s), st * 1.2, .9)));
      else if (pat === 'piano') { note(inst, cr, t0, bar * .5); [4, 8, 12].forEach((s, i) => tones.forEach((n, j) => note(inst, n, at(bi, s) + j * .012, st * 3, i === 1 ? .9 : .7))); }
      else if (pat === 'pluck') [0, 3, 6, 8, 11, 14].forEach((s, i) => note(inst, tones[i % tones.length] + (i === 3 ? 12 : 0), at(bi, s), st * 1.5));
      else if (pat === 'pizz') [0, 2, 4, 6, 8, 10, 12, 14].forEach((s, i) => note(inst, tones[[0, 2, 1, 2][i % 4]] + 12, at(bi, s), st * .6, .9));
      else if (pat === 'arp16' || pat === 'arp8') { const step = pat === 'arp16' ? 1 : 2, seq = [...tones, ...tones.slice(1, -1).reverse()]; for (let s = 0, i = 0; s < 16; s += step, i++) note(inst, seq[i % seq.length] + 12, at(bi, s), st * step * .9, .8); }
      else if (pat === 'bell' || pat === 'lead') {
        const half = bi % 2, sec = Math.floor(bi / 4) % 2, step = pat === 'lead' ? 2 : 4;
        for (let s = 0, i = 0; s < 16; s += step, i++) {
          const mi = motif[(half * (16 / step) + i) % motif.length]; if (mi == null) continue;
          const sd = (mi + (sec ? 2 : 0)) % scale.length, n = root + 24 + scale[sd] + (CHORD[q].includes(scale[sd] - deg) ? 0 : 0);
          note(inst, n, at(bi, s), st * step * .85, pat === 'lead' ? .9 : 1);
        }
      }
    }
  }
  return oc.startRendering();
}
// 匯入的音訊檔解碼
async function decodeFile(file) {
  const buf = await file.arrayBuffer(); const oc = new OAC(2, 1, SR);
  return new Promise((res, rej) => { const p = oc.decodeAudioData(buf, res, rej); if (p && p.then) p.then(res, rej); });
}

window.HLM = { TRANS, RANDOM, composeTrans, OUTROS, TAPS, drawOutro, SFX, genSfx, MUSIC, MUSIC_CATS, genMusic, musicSec, decodeFile };
})();
