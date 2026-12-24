// B5.0 平面圖辨識（原樣保留）：已儲存的 B5.0 專案（opt 沒有 alg:6）一律走這一支，結果與正式版相同。
export const CS = 3; // 每個格子 3px（處理圖長邊 900px）
const PING = 3.305785;

export function otsu(gray) {
  const hist = new Float64Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length; let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (!wB) continue; const wF = total - wB; if (!wF) break;
    sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2;
    if (v > best) { best = v; thr = t; }
  }
  return Math.min(235, Math.max(40, thr + 8));
}

function windowCount(bin, W, H, r) {
  const W1 = W + 1, I = new Int32Array(W1 * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += bin[y * W + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + row; } }
  const out = new Int32Array(W * H), area = new Int32Array(W * H);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(H - 1, y + r);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W - 1, x + r);
      out[y * W + x] = I[(y1 + 1) * W1 + x1 + 1] - I[y0 * W1 + x1 + 1] - I[(y1 + 1) * W1 + x0] + I[y0 * W1 + x0];
      area[y * W + x] = (x1 - x0 + 1) * (y1 - y0 + 1);
    }
  }
  return [out, area];
}
export function erode(bin, W, H, r) { if (r <= 0) return bin; const [c, a] = windowCount(bin, W, H, r); const o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = c[i] === a[i] ? 1 : 0; return o; }
export function dilate(bin, W, H, r) { if (r <= 0) return bin; const [c] = windowCount(bin, W, H, r); const o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = c[i] > 0 ? 1 : 0; return o; }

function components(mask, gw, gh) {
  const lab = new Int32Array(gw * gh).fill(-1), sizes = [], st = new Int32Array(gw * gh);
  let id = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || lab[i] >= 0) continue;
    let sp = 0, n = 0; st[sp++] = i; lab[i] = id;
    while (sp) {
      const j = st[--sp]; n++; const x = j % gw, y = (j / gw) | 0;
      if (x > 0 && mask[j - 1] && lab[j - 1] < 0) { lab[j - 1] = id; st[sp++] = j - 1; }
      if (x < gw - 1 && mask[j + 1] && lab[j + 1] < 0) { lab[j + 1] = id; st[sp++] = j + 1; }
      if (y > 0 && mask[j - gw] && lab[j - gw] < 0) { lab[j - gw] = id; st[sp++] = j - gw; }
      if (y < gh - 1 && mask[j + gw] && lab[j + gw] < 0) { lab[j + gw] = id; st[sp++] = j + gw; }
    }
    sizes.push(n); id++;
  }
  return { lab, sizes };
}

const WALL = -4, BAR = -2, TINY = -3, OUT = -1, BRIDGE = -5;
function segment(wallG, thinG, gw, gh, g, useThin, bridge, minC = 0) {
  const n = gw * gh, dil = dilate(wallG, gw, gh, g), lab = new Int32Array(n);
  for (let i = 0; i < n; i++) lab[i] = wallG[i] ? WALL : bridge && bridge[i] ? BRIDGE : (dil[i] || (useThin && thinG[i])) ? BAR : 0;
  const st = new Int32Array(n), minCells = Math.max(40, Math.round(n * 0.0015), minC);
  let id = 0;
  for (let i = 0; i < n; i++) {
    if (lab[i] !== 0) continue;
    const cells = []; let border = false, sp = 0; st[sp++] = i; lab[i] = -9;
    while (sp) {
      const j = st[--sp]; cells.push(j); const x = j % gw, y = (j / gw) | 0;
      if (x === 0 || y === 0 || x === gw - 1 || y === gh - 1) border = true;
      const nb = [x > 0 ? j - 1 : -1, x < gw - 1 ? j + 1 : -1, y > 0 ? j - gw : -1, y < gh - 1 ? j + gw : -1];
      for (const k of nb) if (k >= 0 && lab[k] === 0) { lab[k] = -9; st[sp++] = k; }
    }
    const v = border ? OUT : cells.length >= minCells ? ++id : TINY;
    for (const j of cells) lab[j] = v;
  }
  // 把門片線、牆邊緣、文字與小碎塊分配給最近的房間（多源 BFS）。
  // 第一輪不穿過門洞連線，所以門片開啟範圍會歸給門開進去的那一間。
  const spread = (ok) => {
    let qh = 0, qt = 0;
    for (let i = 0; i < n; i++) if (lab[i] >= 1 || lab[i] === OUT) st[qt++] = i;
    while (qh < qt) {
      const j = st[qh++], x = j % gw, y = (j / gw) | 0, v = lab[j];
      const nb = [x > 0 ? j - 1 : -1, x < gw - 1 ? j + 1 : -1, y > 0 ? j - gw : -1, y < gh - 1 ? j + gw : -1];
      for (const k of nb) if (k >= 0 && ok(lab[k])) { lab[k] = v; st[qt++] = k; }
    }
  };
  spread((v) => v === BAR || v === TINY);
  spread((v) => v === BAR || v === TINY || v === BRIDGE);
  for (let i = 0; i < n; i++) if (lab[i] < 0 && lab[i] !== WALL) lab[i] = OUT;
  return { lab, count: id };
}

// 門洞連線：同一直線上兩段牆之間缺口 ≤ 1.25 m 時補一條虛擬線（只用來分房間，不會畫成牆）
function bridges(walls, gw, gh, m) {
  const out = new Uint8Array(gw * gh), maxGap = Math.round(1.25 / m), minRun = Math.max(3, Math.round(0.3 / m));
  const scan = (len, lines, at) => {
    for (let a = 0; a < lines; a++) {
      let run = 0, prevEnd = -1, prevLen = 0;
      for (let b = 0; b <= len; b++) {
        if (b < len && walls[at(a, b)]) { run++; continue; }
        if (!run) continue;
        const start = b - run, gap = start - prevEnd - 1;
        if (prevLen >= minRun && run >= minRun && gap > 0 && gap <= maxGap) for (let k = prevEnd + 1; k < start; k++) out[at(a, k)] = 1;
        prevEnd = b - 1; prevLen = run; run = 0;
      }
    }
  };
  scan(gw, gh, (y, x) => y * gw + x);
  scan(gh, gw, (x, y) => y * gw + x);
  return out;
}

// 門洞位置：兩側都是房間 → 室內門；一側是戶外 → 窗或大門
function doorsOf(br, lab, gw, gh, m) {
  const { lab: cl, sizes } = components(br, gw, gh), boxes = sizes.map(() => ({ x0: gw, y0: gh, x1: -1, y1: -1 }));
  for (let i = 0; i < br.length; i++) if (br[i]) { const b = boxes[cl[i]], x = i % gw, y = (i / gw) | 0; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
  const at = (x, y) => (x < 0 || y < 0 || x >= gw || y >= gh ? -1 : lab[y * gw + x]);
  return boxes.filter((b) => b.x1 >= 0).map((b) => {
    const hor = b.x1 - b.x0 >= b.y1 - b.y0, cx = (b.x0 + b.x1) >> 1, cy = (b.y0 + b.y1) >> 1;
    const a = hor ? at(cx, b.y0 - 2) : at(b.x0 - 2, cy), c = hor ? at(cx, b.y1 + 2) : at(b.x1 + 2, cy);
    return { x0: b.x0 * m, y0: b.y0 * m, x1: (b.x1 + 1) * m, y1: (b.y1 + 1) * m, hor, inner: a >= 1 && c >= 1 };
  });
}

export function maxRect(lab, gw, id, b) {
  const w = b.x1 - b.x0 + 1, h = new Int32Array(w); let best = { a: 0, x: b.x0, y: b.y0, w: 1, h: 1 };
  const st = new Int32Array(w + 1);
  for (let y = b.y0; y <= b.y1; y++) {
    for (let i = 0; i < w; i++) h[i] = lab[y * gw + b.x0 + i] === id ? h[i] + 1 : 0;
    let sp = 0;
    for (let i = 0; i <= w; i++) {
      const cur = i < w ? h[i] : 0;
      while (sp && h[st[sp - 1]] >= cur) {
        const top = st[--sp], height = h[top], left = sp ? st[sp - 1] + 1 : 0, width = i - left, a = height * width;
        if (a > best.a) best = { a, x: b.x0 + left, y: y - height + 1, w: width, h: height };
      }
      st[sp++] = i;
    }
  }
  return best;
}

export function greedy(gw, gh, keyOf) {
  const used = new Uint8Array(gw * gh), rects = [];
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, k = keyOf(i); if (k === null || used[i]) continue;
    let w = 1; while (x + w < gw && !used[i + w] && keyOf(i + w) === k) w++;
    let h = 1;
    grow: while (y + h < gh) { for (let q = 0; q < w; q++) { const j = (y + h) * gw + x + q; if (used[j] || keyOf(j) !== k) break grow; } h++; }
    for (let a = 0; a < h; a++) for (let q = 0; q < w; q++) used[(y + a) * gw + x + q] = 1;
    rects.push({ x, y, w, h, k });
  }
  return rects;
}

export function analyze(src, opt) {
  const long = 900, sc = long / Math.max(src.width, src.height);
  const W = Math.max(1, Math.round(src.width * sc)), H = Math.max(1, Math.round(src.height * sc));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(src, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, gray = new Uint8Array(W * H);
  for (let i = 0; i < gray.length; i++) gray[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) | 0;
  const thr = opt.autoThr ? otsu(gray) : opt.thr;
  let bin = new Uint8Array(W * H);
  for (let i = 0; i < bin.length; i++) bin[i] = gray[i] < thr ? 1 : 0;
  let wb = bin;
  if (opt.fill > 0) wb = erode(dilate(wb, W, H, opt.fill), W, H, opt.fill);
  wb = dilate(erode(wb, W, H, opt.open), W, H, opt.open);

  const gw = Math.ceil(W / CS), gh = Math.ceil(H / CS), n = gw * gh;
  let wallG = new Uint8Array(n); const thinG = new Uint8Array(n);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
    let a = 0, t = 0, tot = 0;
    for (let yy = gy * CS; yy < Math.min(H, gy * CS + CS); yy++) for (let xx = gx * CS; xx < Math.min(W, gx * CS + CS); xx++) { const p = yy * W + xx; a += wb[p]; t += bin[p]; tot++; }
    wallG[gy * gw + gx] = a / tot >= 0.4 ? 1 : 0; thinG[gy * gw + gx] = t / tot >= 0.12 ? 1 : 0;
  }
  { const { lab, sizes } = components(wallG, gw, gh); for (let i = 0; i < n; i++) if (wallG[i] && sizes[lab[i]] < 14) wallG[i] = 0; }

  opt.mod?.(wallG, gw, gh, W, H); // B6.0 掛鉤：使用者手動補牆／擦牆（沒有修改時不作用）
  // 房間分割；若入口沒畫門片導致室內被判成戶外，自動加大門洞閉合重試
  let g = opt.gap, seg; const wallBox = bbox(wallG, gw, gh, (v) => v);
  for (;;) {
    seg = segment(wallG, thinG, gw, gh, g, opt.useThin);
    let inner = 0; for (let i = 0; i < n; i++) if (seg.lab[i] >= 1) inner++;
    const boxA = wallBox ? (wallBox.x1 - wallBox.x0 + 1) * (wallBox.y1 - wallBox.y0 + 1) : n;
    if ((seg.count > 0 && inner / boxA > 0.3) || g >= 26) break;
    g += 3;
  }
  let res = finish(seg.lab, seg.count, wallG, gw, gh, opt);
  // 第二輪：用估出的比例補上門洞連線，門片開啟範圍才會歸到正確房間
  // V3.1：若有空間因大門沒畫門片而漏到戶外，第一輪比例會偏大；改用外框面積估的比例再試，取室內較完整者。
  if (res.rooms.length) {
    const inner = (r) => r.rooms.reduce((s, q) => s + q.cells, 0), bx = wallBox, boxCells = (bx.x1 - bx.x0 + 1) * (bx.y1 - bx.y0 + 1), ms = [[res.m, res.walls]];
    if (inner(res) / boxCells < 0.82) { const mb = Math.sqrt(Math.max(1, opt.ping) * PING / boxCells); ms.push([res.m, wallG]); if (opt.scaleMode !== 'width') ms.push([mb, wallG], [mb * 0.72, wallG]); }
    let best = null;
    for (const [m0, wl] of ms) {
      const br = bridges(wl, gw, gh, m0), seg2 = segment(wallG, thinG, gw, gh, g, opt.useThin, br, Math.round(0.75 / m0 ** 2)); // 小於約 0.75 m² 的碎塊併入相鄰房間
      if (!seg2.count) continue; const r2 = finish(seg2.lab, seg2.count, wallG, gw, gh, opt); if (!r2.rooms.length) continue;
      if (!best || inner(r2) > inner(best) * 1.08) { best = r2; best.doors = doorsOf(br, r2.lab, gw, gh, r2.m); }
    }
    if (best) res = best;
  }
  res.doors ||= [];
  classify(res.rooms);
  return { W, H, gray, bin, wb, thr, gw, gh, ...res, gapUsed: g, proc: c };
}

function finish(lab, count, wallG, gw, gh, opt) {
  const n = gw * gh;
  // 只保留跟房間相鄰的牆（去掉圖框、標題、尺寸線）
  const wc = components(wallG, gw, gh), keep = new Uint8Array(wc.sizes.length);
  for (let i = 0; i < n; i++) if (wallG[i]) {
    const xx = i % gw, yy = (i / gw) | 0;
    for (const k of [xx > 0 ? i - 1 : -1, xx < gw - 1 ? i + 1 : -1, yy > 0 ? i - gw : -1, yy < gh - 1 ? i + gw : -1]) if (k >= 0 && lab[k] >= 1) keep[wc.lab[i]] = 1;
  }
  const walls = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (wallG[i] && keep[wc.lab[i]]) walls[i] = 1;

  // 房間統計
  const rooms = [];
  for (let r = 1; r <= count; r++) rooms.push({ id: r, cells: 0, b: { x0: gw, y0: gh, x1: -1, y1: -1 } });
  for (let i = 0; i < n; i++) {
    const v = lab[i]; if (v < 1) continue; const R = rooms[v - 1], xx = i % gw, yy = (i / gw) | 0;
    R.cells++; if (xx < R.b.x0) R.b.x0 = xx; if (xx > R.b.x1) R.b.x1 = xx; if (yy < R.b.y0) R.b.y0 = yy; if (yy > R.b.y1) R.b.y1 = yy;
  }
  let wallCells = 0; for (let i = 0; i < n; i++) wallCells += walls[i];
  const roomCells = rooms.reduce((s, r) => s + r.cells, 0);
  const all = bbox(walls, gw, gh, (v) => v) || { x0: 0, y0: 0, x1: gw - 1, y1: gh - 1 };
  let m;
  if (opt.scaleMode === 'width' && opt.widthM > 0) m = opt.widthM / (all.x1 - all.x0 + 1);
  else m = Math.sqrt(Math.max(1, opt.ping) * PING / Math.max(1, roomCells + wallCells));
  for (const R of rooms) {
    R.area = R.cells * m * m;
    const mr = maxRect(lab, gw, R.id, R.b);
    R.rect = { x: mr.x * m, y: mr.y * m, w: mr.w * m, h: mr.h * m };
    R.L = Math.max(R.rect.w, R.rect.h); R.S = Math.min(R.rect.w, R.rect.h);
    const bw = (R.b.x1 - R.b.x0 + 1) * m, bh = (R.b.y1 - R.b.y0 + 1) * m;
    R.bL = Math.max(bw, bh); R.bS = Math.min(bw, bh);
  }
  return { lab, walls, rooms, m, bounds: all };
}

function bbox(arr, gw, gh, f) {
  let x0 = gw, y0 = gh, x1 = -1, y1 = -1;
  for (let i = 0; i < arr.length; i++) if (f(arr[i])) { const x = i % gw, y = (i / gw) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

export function classify(rooms) {
  const order = [...rooms].sort((a, b) => b.area - a.area);
  let living = false, kitchen = false, master = false, mid = 0;
  for (const R of order) {
    const a = R.area;
    if (a < 0.6) R.type = 'none';
    else if (a < 1.6) R.type = 'storage';
    else if (R.bS < 1.4 && R.bL / R.bS > 2.3) R.type = 'corridor';
    else if (!living && a >= 9) { R.type = a >= 22 ? 'livdin' : 'living'; living = true; }
    else if (a < 4.8) R.type = 'bath';
    else if (a < 9) { R.type = !kitchen ? 'kitchen' : mid++ === 0 && a >= 6 ? 'study' : 'bath'; kitchen = true; }
    else if (!master) { R.type = 'master'; master = true; }
    else R.type = 'bedroom';
  }
}
export const toPing = (m2) => m2 / PING;
