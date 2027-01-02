// 2D 彩色平面配置圖
import { TYPES, floorTexture, floorKey, shade } from './styles.js';
import { greedy, toPing } from './detect.js';

export function render2D(canvas, A, items, P, opt = {}) {
  const m = A.m, b = A.bounds;
  const bw = (b.x1 - b.x0 + 1) * m, bh = (b.y1 - b.y0 + 1) * m, mg = 0.9;
  const ppm = Math.min(1700 / (bw + mg * 2), 1500 / (bh + mg * 2 + 0.9));
  canvas.width = Math.round((bw + mg * 2) * ppm); canvas.height = Math.round((bh + mg * 2 + 0.9) * ppm);
  const x = canvas.getContext('2d'), ox = mg - b.x0 * m, oy = mg - b.y0 * m;
  const T = { ppm, ox, oy };
  x.fillStyle = '#FBFAF7'; x.fillRect(0, 0, canvas.width, canvas.height);
  x.save(); x.translate(ox * ppm, oy * ppm);
  const sz = m * ppm;
  const typeOf = new Map(A.rooms.map((r) => [r.id, r.type]));
  // 地板
  const rects = greedy(A.gw, A.gh, (i) => (A.lab[i] >= 1 ? A.lab[i] : null));
  const paths = new Map();
  for (const r of rects) { if (!paths.has(r.k)) paths.set(r.k, new Path2D()); paths.get(r.k).rect(r.x * sz, r.y * sz, r.w * sz + 0.6, r.h * sz + 0.6); }
  for (const [id, p] of paths) {
    const type = typeOf.get(id);
    const tex = floorTexture(P.floors[floorKey(type, P)]);
    const pat = x.createPattern(tex.canvas, 'repeat');
    pat.setTransform(new DOMMatrix().scale((ppm * tex.T) / tex.canvas.width));
    x.fillStyle = type === 'none' ? '#EEEAE3' : pat; x.fill(p);
    if (opt.selected === id) { x.fillStyle = 'rgba(40,120,181,.22)'; x.fill(p); }
  }
  // 家具
  x.save(); x.scale(ppm, ppm);
  const order = (k) => (k === 'rug' ? 0 : 1);
  for (const it of [...items].sort((a, b2) => order(a.kind) - order(b2.kind))) {
    x.save(); x.translate(it.x, it.y); x.rotate(Math.atan2(-it.fx, it.fy)); x.lineWidth = 0.018; x.lineJoin = 'round';
    draw(x, it, P); x.restore();
  }
  x.restore();
  // 牆
  x.fillStyle = P.wall2D;
  for (const r of greedy(A.gw, A.gh, (i) => (A.walls[i] ? 1 : null))) x.fillRect(r.x * sz - 0.3, r.y * sz - 0.3, r.w * sz + 0.6, r.h * sz + 0.6);
  // 房名與坪數
  const fs = Math.max(13, Math.min(22, ppm * 0.3));
  for (const R of A.rooms) {
    if (R.type === 'none' || R.area < 1.2) continue;
    const cx = (R.rect.x + R.rect.w / 2) * ppm, cy = (R.rect.y + R.rect.h / 2) * ppm;
    const t1 = TYPES[R.type], t2 = `${toPing(R.area).toFixed(1)} 坪`;
    x.font = `700 ${fs}px "Noto Sans TC", sans-serif`; const w1 = x.measureText(t1).width;
    x.font = `500 ${fs * 0.75}px Manrope, "Noto Sans TC", sans-serif`; const w2 = x.measureText(t2).width;
    const bwid = Math.max(w1, w2) + fs * 0.9, bhei = fs * 2.25;
    x.fillStyle = 'rgba(255,255,255,.86)'; x.strokeStyle = 'rgba(18,43,64,.18)'; x.lineWidth = 1;
    rr(x, cx - bwid / 2, cy - bhei / 2, bwid, bhei, 4); x.fill(); x.stroke();
    x.fillStyle = '#122B40'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `700 ${fs}px "Noto Sans TC", sans-serif`; x.fillText(t1, cx, cy - fs * 0.42);
    x.fillStyle = '#5B6B7C'; x.font = `500 ${fs * 0.75}px Manrope, "Noto Sans TC", sans-serif`; x.fillText(t2, cx, cy + fs * 0.6);
  }
  x.restore();
  // 比例尺與圖說
  const by = canvas.height - 0.75 * ppm, bx = mg * ppm;
  x.fillStyle = '#233444'; x.font = `500 ${Math.max(12, ppm * 0.2)}px Manrope, "Noto Sans TC", sans-serif`; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#FBFAF7' : '#233444'; x.fillRect(bx + i * 0.5 * ppm, by, 0.5 * ppm, 0.09 * ppm); }
  x.strokeStyle = '#233444'; x.lineWidth = 1; x.strokeRect(bx, by, 2 * ppm, 0.09 * ppm);
  x.fillStyle = '#233444'; x.fillText('0', bx - 3, by - 6); x.fillText('1', bx + ppm - 3, by - 6); x.fillText('2 m', bx + 2 * ppm - 3, by - 6);
  const total = toPing(A.rooms.reduce((s, r) => s + r.area, 0));
  x.textAlign = 'right'; x.font = `700 ${Math.max(14, ppm * 0.26)}px "Noto Serif TC", serif`;
  x.fillText(`${P.name}｜室內約 ${total.toFixed(1)} 坪`, canvas.width - mg * ppm, by + 0.06 * ppm);
  return T;
}

function rr(x, X, Y, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function box(x, X, Y, w, h, fill, stroke = 'rgba(0,0,0,.45)', r = 0.04) { rr(x, X, Y, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.stroke(); } }
function circ(x, X, Y, r, fill, stroke = 'rgba(0,0,0,.45)') { x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.stroke(); } }

function draw(x, it, P) {
  const { w, d } = it, hw = w / 2, hd = d / 2;
  switch (it.kind) {
    case 'sofa': case 'armchair': {
      box(x, -hw, -hd, w, d, P.fabric, undefined, 0.08);
      box(x, -hw, -hd, w, 0.2, shade(P.fabric, -0.15), null, 0.06);
      box(x, -hw, -hd, 0.16, d, shade(P.fabric, -0.1), null, 0.06); box(x, hw - 0.16, -hd, 0.16, d, shade(P.fabric, -0.1), null, 0.06);
      const n = it.kind === 'armchair' ? 1 : w > 2 ? 3 : 2, cw = (w - 0.32) / n;
      for (let i = 0; i < n; i++) box(x, -hw + 0.16 + i * cw + 0.02, -hd + 0.22, cw - 0.04, d - 0.28, shade(P.fabric, 0.1), 'rgba(0,0,0,.2)', 0.05);
      if (it.kind === 'sofa') { box(x, -hw + 0.22, -hd + 0.16, 0.35, 0.14, P.accent, null, 0.05); box(x, hw - 0.57, -hd + 0.16, 0.35, 0.14, P.accent, null, 0.05); }
      break;
    }
    case 'cushion': box(x, -hw, -hd, w, d, P.fabric2, undefined, 0.1); box(x, -hw + 0.08, -hd + 0.08, w - 0.16, d - 0.16, shade(P.fabric2, 0.12), null, 0.08); break;
    case 'coffee': case 'lowTable': box(x, -hw, -hd, w, d, it.kind === 'coffee' && P.legs === 'metal' ? '#EDEBE7' : P.wood, undefined, P.chandelier ? 0.25 : 0.04); break;
    case 'tv': box(x, -hw, -hd, w, d, P.cabinet === '#F1EADB' ? P.wood : P.cabinet); box(x, -Math.min(0.7, hw * 0.8), -hd + 0.06, Math.min(1.4, w * 0.8), 0.06, '#111', null, 0.01); break;
    case 'fireplace': box(x, -hw, -hd, w, d, P.chandelier ? '#EDE6DA' : '#B0654A'); box(x, -hw * 0.55, -hd + 0.05, w * 0.55, d * 0.55, '#2A2320', null, 0.02); break;
    case 'rug': {
      box(x, -hw, -hd, w, d, P.rug, 'rgba(0,0,0,.15)', 0.03);
      x.strokeStyle = P.rug2; x.lineWidth = 0.05;
      if (P.bookshelf) { x.globalAlpha = 0.5; for (let i = -hw + 0.15; i < hw; i += 0.3) { x.beginPath(); x.moveTo(i, -hd); x.lineTo(i, hd); x.stroke(); } for (let j = -hd + 0.15; j < hd; j += 0.3) { x.beginPath(); x.moveTo(-hw, j); x.lineTo(hw, j); x.stroke(); } x.globalAlpha = 1; }
      else { x.strokeRect(-hw + 0.12, -hd + 0.12, w - 0.24, d - 0.24); }
      break;
    }
    case 'diningTable': box(x, -hw, -hd, w, d, P.legs === 'metal' ? '#EDEBE7' : P.wood, undefined, P.chandelier ? 0.2 : 0.03); break;
    case 'chair': box(x, -hw + 0.03, -hd + 0.03, w - 0.06, d - 0.06, P.chandelier ? P.fabric : P.legs === 'metal' ? P.fabric2 : P.wood, undefined, 0.06); box(x, -hw + 0.03, -hd, w - 0.06, 0.08, shade(P.wood, -0.2), null, 0.03); break;
    case 'bed': {
      box(x, -hw, -hd, w, d, P.wood);
      box(x, -hw + 0.04, -hd + 0.1, w - 0.08, d - 0.14, P.bedding, 'rgba(0,0,0,.2)');
      box(x, -hw + 0.02, -hd + d * 0.36, w - 0.04, d * 0.62, P.duvet, 'rgba(0,0,0,.25)');
      x.strokeStyle = 'rgba(0,0,0,.15)'; x.beginPath(); x.moveTo(-hw + 0.02, -hd + d * 0.5); x.lineTo(hw - 0.02, -hd + d * 0.5); x.stroke();
      const np = w >= 1.2 ? 2 : 1, pw = (w - 0.2) / np;
      for (let i = 0; i < np; i++) box(x, -hw + 0.1 + i * pw + 0.03, -hd + 0.15, pw - 0.06, 0.34, '#FFFFFF', 'rgba(0,0,0,.25)', 0.08);
      box(x, -hw, -hd, w, 0.08, P.low ? P.wood : P.chandelier ? P.fabric : P.woodDark, null, 0.02);
      break;
    }
    case 'nightstand': box(x, -hw, -hd, w, d, P.wood); circ(x, 0, 0, 0.11, '#FFF6DE', 'rgba(0,0,0,.3)'); break;
    case 'wardrobe': {
      box(x, -hw, -hd, w, d, P.shoji ? '#F4EFE6' : P.cabinet === '#3E444A' ? '#D8D6D2' : P.cabinet, undefined, 0.01);
      x.strokeStyle = 'rgba(0,0,0,.3)'; const n = Math.max(2, Math.round(w / 0.6));
      for (let i = 1; i < n; i++) { x.beginPath(); x.moveTo(-hw + (i * w) / n, -hd); x.lineTo(-hw + (i * w) / n, hd); x.stroke(); }
      x.setLineDash([0.06, 0.05]); x.beginPath(); x.moveTo(-hw + 0.05, 0); x.lineTo(hw - 0.05, 0); x.stroke(); x.setLineDash([]);
      break;
    }
    case 'desk': case 'lowDesk': box(x, -hw, -hd, w, d, P.wood); box(x, -0.25, -hd + 0.05, 0.5, 0.04, '#222', null, 0.01); break;
    case 'bookshelf': case 'shelf': {
      box(x, -hw, -hd, w, d, P.wood, undefined, 0.01);
      const cols = ['#B5553C', '#5D7A99', '#E3D3A0', '#6B8A4E', '#3E444A'];
      if (it.kind === 'bookshelf') for (let i = 0, X = -hw + 0.04; X < hw - 0.06; i++, X += 0.07) { x.fillStyle = cols[i % 5]; x.fillRect(X, -hd + 0.04, 0.05, d - 0.08); }
      break;
    }
    case 'counter': {
      box(x, -hw, -hd, w, d, P.counter, undefined, 0.01);
      if (w > 1.4) { box(x, -hw + w * 0.18, -hd + 0.1, 0.55, 0.4, shade(P.counter, -0.15), 'rgba(0,0,0,.4)', 0.05); circ(x, -hw + w * 0.18 + 0.275, -hd + 0.3, 0.03, '#888', null); }
      if (w > 2.0) { box(x, hw - w * 0.3 - 0.3, -hd + 0.07, 0.6, 0.48, '#1F1F1F', null, 0.03); for (const [a, c] of [[0.15, 0.17], [0.45, 0.17], [0.15, 0.4], [0.45, 0.4]]) circ(x, hw - w * 0.3 - 0.3 + a, -hd + 0.07 + c - 0.04, 0.08, null, '#777'); }
      break;
    }
    case 'island': box(x, -hw, -hd, w, d, P.counter, undefined, 0.02); break;
    case 'fridge': box(x, -hw, -hd, w, d, P.fridge); x.strokeStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.moveTo(-hw, -hd); x.lineTo(hw, hd); x.moveTo(hw, -hd); x.lineTo(-hw, hd); x.stroke(); break;
    case 'toilet': box(x, -hw, -hd, w, 0.2, '#FFFFFF'); x.beginPath(); x.ellipse(0, -hd + 0.42, 0.18, 0.24, 0, 0, Math.PI * 2); x.fillStyle = '#FFFFFF'; x.fill(); x.strokeStyle = 'rgba(0,0,0,.45)'; x.stroke(); break;
    case 'vanity': box(x, -hw, -hd, w, d, P.cabinet === '#3E444A' ? '#EEE' : P.cabinet); x.beginPath(); x.ellipse(0, 0, w * 0.3, d * 0.3, 0, 0, Math.PI * 2); x.fillStyle = '#FFF'; x.fill(); x.stroke(); break;
    case 'shower': box(x, -hw, -hd, w, d, 'rgba(190,225,240,.6)', 'rgba(0,0,0,.4)', 0.02); x.strokeStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.moveTo(-hw, -hd); x.lineTo(hw, hd); x.moveTo(hw, -hd); x.lineTo(-hw, hd); x.stroke(); circ(x, 0, 0, 0.04, '#999', null); break;
    case 'tub': box(x, -hw, -hd, w, d, P.low ? '#D8B98C' : '#FFFFFF', undefined, 0.12); box(x, -hw + 0.08, -hd + 0.08, w - 0.16, d - 0.16, '#BFE1EE', 'rgba(0,0,0,.2)', 0.12); break;
    case 'plant': { circ(x, 0, 0, hw * 0.55, P.pot); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; circ(x, Math.cos(a) * hw * 0.5, Math.sin(a) * hw * 0.5, hw * 0.42, shade(P.plant, (i % 3) * 0.08), 'rgba(0,0,0,.2)'); } circ(x, 0, 0, hw * 0.35, shade(P.plant, 0.2), null); break; }
    case 'floorLamp': circ(x, 0, 0, hw * 0.9, '#FFF6DE'); circ(x, 0, 0, hw * 0.25, P.metal); break;
    default: break; // 吊燈、水晶燈不畫在平面圖
  }
}
