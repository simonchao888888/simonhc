// 依房型與房間最大矩形自動擺家具。座標：公尺；家具以「寬 w × 深 d，正面朝向 (fx,fy)」描述。
const FACE = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] };

const FLIP = { E: 'W', W: 'E', N: 'S', S: 'N' };
const SOFT = new Set(['rug', 'pendant', 'chandelier']);
const KEY = { bed: 3, sofa: 3, wardrobe: 3, counter: 3, diningTable: 2, tv: 2, fireplace: 2, bookshelf: 2, desk: 2 };

// 試四種鏡射擺法，選擋到門最少的一種；仍擋住室內門的小家具直接拿掉
export function layoutRoom(room, P, doors = []) {
  const f = LAYOUTS[room.type], r = room.rect;
  if (!f || Math.min(r.w, r.h) < 0.6) return [];
  const zones = doors.map((d) => ({ x0: d.x0 - (d.hor ? 0.05 : 0.75), x1: d.x1 + (d.hor ? 0.05 : 0.75), y0: d.y0 - (d.hor ? 0.75 : 0.05), y1: d.y1 + (d.hor ? 0.75 : 0.05), wgt: d.inner ? 1 : 0.15, inner: d.inner }));
  let best = null;
  for (const [mx, my] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const items = gen(room, P, f, mx, my);
    let score = 0;
    for (const it of items) if (!SOFT.has(it.kind)) for (const z of zones) score += overlap(it, z) * z.wgt * (KEY[it.kind] || 1);
    if (!best || score < best.score - 1e-6) best = { items, score };
    if (score === 0) break;
  }
  return best.items.filter((it) => SOFT.has(it.kind) || !zones.some((z) => z.inner && overlap(it, z) > 0.03));
}
function gen(room, P, f, mx, my) {
  const r = room.rect, swap = r.h > r.w, L = swap ? r.h : r.w, S = swap ? r.w : r.h, out = [];
  const put = (kind, lx, ly, w, d, face, extra = {}) => {
    if (mx) { lx = L - lx; if (face === 'E' || face === 'W') face = FLIP[face]; }
    if (my) { ly = S - ly; if (face === 'N' || face === 'S') face = FLIP[face]; }
    const [a, b] = FACE[face];
    const it = swap ? { x: r.x + ly, y: r.y + lx, fx: b, fy: a } : { x: r.x + lx, y: r.y + ly, fx: a, fy: b };
    out.push({ kind, w, d, ...it, ...extra, room: room.id });
  };
  f(put, L, S, P);
  return out;
}
function overlap(it, z) {
  const side = it.fx !== 0, hx = (side ? it.d : it.w) / 2, hy = (side ? it.w : it.d) / 2;
  const w = Math.min(it.x + hx, z.x1) - Math.max(it.x - hx, z.x0), h = Math.min(it.y + hy, z.y1) - Math.max(it.y - hy, z.y0);
  return w > 0 && h > 0 ? w * h : 0;
}

function living(put, L, S, P, combined) {
  const Lv = combined ? L * 0.58 : L;
  if (P.fireplace && Lv >= 3) put('fireplace', Lv / 2, 0.27, Math.min(1.6, Lv * 0.45), 0.5, 'S');
  else put('tv', Lv / 2, 0.25, Math.min(2.0, Lv * 0.5), 0.45, 'S');
  if (S >= 2.3) {
    const sw = Math.min(2.6, Lv * 0.62), sd = P.low ? 0.85 : 0.92;
    const sy = Math.min(S - sd / 2 - 0.08, 0.5 + 3.0 + sd / 2);
    const gap = sy - sd / 2 - 0.5;
    let side = false;
    if (gap > 1.3) {
      const cw = P.low ? Math.min(1.3, sw * 0.55) : Math.min(1.1, sw * 0.5), cd = P.low ? 0.8 : 0.6;
      const cy = sy - sd / 2 - 0.35 - cd / 2;
      put('rug', Lv / 2, (0.5 + sy) / 2 + 0.1, Math.min(Lv - 0.5, sw + 0.6), Math.min(gap + sd * 0.8, 2.4), 'S');
      put(P.low ? 'lowTable' : 'coffee', Lv / 2, cy, cw, cd, 'S');
      if (Lv >= sw + 1.9) {
        side = true;
        if (P.low) { put('cushion', Lv / 2 + cw / 2 + 0.45, cy, 0.6, 0.6, 'W'); put('cushion', Lv / 2 - cw / 2 - 0.45, cy, 0.6, 0.6, 'E'); }
        else put('armchair', Lv / 2 + sw / 2 + 0.55, cy, 0.8, 0.8, 'W');
      }
      if (P.chandelier) put('chandelier', Lv / 2, cy, 0.8, 0.8, 'S');
    }
    put('sofa', Lv / 2, sy, sw, sd, 'N');
    if (Lv >= sw + 1.0) put('plant', 0.32, S - 0.32, 0.5, 0.5, 'S');
    if (!side && Lv >= sw + 1.0) put('floorLamp', Lv - 0.3, S - 0.3, 0.4, 0.4, 'S');
  }
  if (P.bookshelf && S >= 3.2 && Lv >= 3.2) put('bookshelf', 0.2, S / 2, 1.2, 0.35, 'E');
  if (combined) dining(put, Lv + (L - Lv) / 2, S / 2, L - Lv, S, P);
}

function dining(put, cx, cy, aw, ad, P) {
  const along = aw >= ad, la = along ? aw : ad, sa = along ? ad : aw;
  const tw = Math.min(P.chandelier ? 2.0 : 1.8, la - 1.4), td = sa >= 2.4 ? 0.9 : 0.8;
  if (tw < 0.8 || sa < 1.9) return;
  put('rug', cx, cy, along ? tw + 1.2 : td + 1.2, along ? td + 1.2 : tw + 1.2, 'S', { layer: 'dining' });
  put('diningTable', cx, cy, tw, td, along ? 'S' : 'E');
  const n = tw >= 1.7 ? 3 : tw >= 1.1 ? 2 : 1, o = td / 2 + 0.24;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * (tw / n);
    if (along) { put('chair', cx + off, cy - o, 0.45, 0.45, 'S'); put('chair', cx + off, cy + o, 0.45, 0.45, 'N'); }
    else { put('chair', cx - o, cy + off, 0.45, 0.45, 'E'); put('chair', cx + o, cy + off, 0.45, 0.45, 'W'); }
  }
  if (P.chandelier && la >= tw + 1.7) {
    const e = tw / 2 + 0.3;
    if (along) { put('chair', cx - e, cy, 0.5, 0.5, 'E'); put('chair', cx + e, cy, 0.5, 0.5, 'W'); }
    else { put('chair', cx, cy - e, 0.5, 0.5, 'S'); put('chair', cx, cy + e, 0.5, 0.5, 'N'); }
  }
  put(P.chandelier ? 'chandelier' : 'pendant', cx, cy, 0.6, 0.6, 'S');
}

function kitchen(put, L, S, P) {
  const fr = L >= 2.4, cl = L - 0.1 - (fr ? 0.75 : 0);
  if (cl >= 0.9) put('counter', cl / 2 + 0.05, 0.31, cl, 0.6, 'S');
  if (fr) put('fridge', L - 0.4, 0.38, 0.7, 0.7, 'S');
  const iy = Math.max(2.1, S * 0.55);
  if (L >= 2.8 && iy + 0.43 < S - 0.8) put('island', L / 2, iy, Math.min(1.8, L - 1.4), 0.85, 'N');
  else if (S >= 2.6 && L >= 2.4) dining(put, L / 2, 0.6 + (S - 0.6) / 2 + 0.1, L, S - 0.8, P);
}

function bedroom(put, L, S, P, master) {
  let bw = master ? 1.8 : S >= 2.8 ? 1.5 : 1.05; const bl = 2.0;
  if (S >= bl + 0.55) {
    const ward = L >= bw + 1.6;
    const avail = ward ? L - 0.65 : L;
    if (avail < bw + 0.2) bw = Math.max(0.9, avail - 0.2);
    const bx = avail / 2;
    if (P.rugBed && master) put('rug', bx, bl * 0.72, Math.min(avail - 0.2, bw + 0.9), 1.5, 'S');
    put('bed', bx, bl / 2 + 0.03, bw, bl, 'S');
    for (const s of [-1, 1]) { const nx = bx + s * (bw / 2 + 0.27); if (nx - 0.23 > 0 && nx + 0.23 < avail) put('nightstand', nx, 0.23, 0.45, 0.4, 'S'); }
    if (ward) put('wardrobe', L - 0.31, S / 2, Math.min(2.4, S - 0.3), 0.6, 'W');
    if (bx - bw / 2 > 0.8) put('plant', 0.3, S - 0.3, 0.45, 0.45, 'S');
  } else {
    if (S < bw + 0.3) bw = Math.max(0.9, S - 0.3);
    put('bed', bl / 2 + 0.03, S / 2, bw, bl, 'E');
    for (const s of [-1, 1]) { const ny = S / 2 + s * (bw / 2 + 0.27); if (ny - 0.23 > 0 && ny + 0.23 < S) put('nightstand', 0.23, ny, 0.45, 0.4, 'E'); }
    const rem = L - bl - 0.7;
    if (rem >= 0.9) { const w = Math.min(2.4, rem); put('wardrobe', L - w / 2 - 0.05, 0.31, w, 0.6, 'S'); }
  }
}

function study(put, L, S, P) {
  const dw = Math.min(1.4, L - 0.6);
  if (dw >= 0.8) { put(P.low ? 'lowDesk' : 'desk', dw / 2 + 0.3, 0.34, dw, 0.65, 'S'); put(P.low ? 'cushion' : 'chair', dw / 2 + 0.3, 1.0, 0.5, 0.5, 'N'); }
  if (L >= 2.3 && S >= 1.8) put('bookshelf', L - 0.2, S / 2, Math.min(1.6, S - 0.4), 0.35, 'W');
  if (S >= 2.4) put('plant', 0.3, S - 0.3, 0.45, 0.45, 'S');
}

function bath(put, L, S, P) {
  put('toilet', 0.3, 0.37, 0.42, 0.7, 'S');
  if (L >= 1.7) put('vanity', 1.05, 0.27, 0.7, 0.5, 'S');
  if (L >= 2.8 && S >= 1.6 && (P.chandelier || P.low)) put('tub', L - (P.low ? 0.55 : 0.82), S - 0.42, P.low ? 1.0 : 1.6, 0.8, 'N');
  else if (L >= 2.4) { const s = Math.min(0.9, S - 0.1); put('shower', L - s / 2 - 0.03, s / 2 + 0.03, s, s, 'S'); }
}

const LAYOUTS = {
  living: (p, L, S, P) => living(p, L, S, P, L >= 6.5 && L * S >= 22),
  livdin: (p, L, S, P) => living(p, L, S, P, L >= 5.2),
  dining: (p, L, S, P) => dining(p, L / 2, S / 2, L, S, P),
  kitchen, study, bath,
  master: (p, L, S, P) => bedroom(p, L, S, P, true),
  bedroom: (p, L, S, P) => bedroom(p, L, S, P, false),
  entry: (p, L, S) => { if (L >= 1.2) p('shelf', Math.min(1.2, L - 0.2) / 2 + 0.1, 0.2, Math.min(1.2, L - 0.2), 0.38, 'S', { tall: false }); },
  storage: (p, L) => { if (L >= 1) p('shelf', L / 2, 0.22, L - 0.2, 0.4, 'S', { tall: true }); },
  balcony: (p, L, S) => { p('plant', 0.35, S / 2, 0.5, 0.5, 'S'); if (L > 2.5) p('plant', L - 0.35, S / 2, 0.5, 0.5, 'S'); },
};
