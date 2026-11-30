// 3D 立體模型（Three.js）：牆體擠出、各房地板材質、家具組件
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { floorTexture, floorKey, shade } from './styles.js';
import { greedy } from './detect.js';

export const WALL_H = 2.8;

export class Viewer {
  constructor(host) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#E9EDF1');
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true; this.controls.maxPolarAngle = Math.PI * 0.49;
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b9a990', 1.1));
    this.sun = new THREE.DirectionalLight('#fff4e2', 2.0); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);
    this.group = null; this.wallGroup = null; this.size = 10;
    new ResizeObserver(() => this.resize()).observe(host); this.resize();
    const loop = () => { requestAnimationFrame(loop); if (this.host.offsetParent !== null) { this.controls.update(); this.renderer.render(this.scene, this.camera); } };
    loop();
  }
  resize() {
    const w = this.host.clientWidth || 800, h = this.host.clientHeight || 560;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  clear() {
    if (!this.group) return;
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    for (const m of MATS.values()) m.dispose(); MATS.clear();
    for (const t of this.textures || []) t.dispose();
    this.group = null;
  }
  build(A, items, P, wallScale = 1) {
    this.clear(); this.textures = [];
    const g = new THREE.Group(), m = A.m, b = A.bounds;
    const cx = ((b.x0 + b.x1 + 1) / 2) * m, cz = ((b.y0 + b.y1 + 1) / 2) * m;
    const bw = (b.x1 - b.x0 + 1) * m, bd = (b.y1 - b.y0 + 1) * m;
    this.size = Math.max(bw, bd);
    // 地面與樓板
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(this.size * 6, this.size * 6), new THREE.MeshStandardMaterial({ color: '#DDE3E8', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; g.add(ground);
    const slab = new THREE.Mesh(BOX, mat('#CFC8BD')); slab.scale.set(bw + 0.1, 0.06, bd + 0.1); slab.position.set(0, -0.03, 0); slab.receiveShadow = true; g.add(slab);
    // 各房地板（依材質合併成一個網格）
    const typeOf = new Map(A.rooms.map((r) => [r.id, r.type]));
    const byKey = new Map();
    for (const r of greedy(A.gw, A.gh, (i) => (A.lab[i] >= 1 ? A.lab[i] : null))) {
      const k = typeOf.get(r.k) === 'none' ? 'none' : floorKey(typeOf.get(r.k), P);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(r);
    }
    for (const [k, rs] of byKey) {
      const pos = [], uv = [], T = k === 'none' ? 1 : P.floors[k].T;
      for (const r of rs) {
        const x0 = r.x * m, z0 = r.y * m, x1 = (r.x + r.w) * m, z1 = (r.y + r.h) * m;
        for (const [px, pz] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos.push(px - cx, 0.002, pz - cz); uv.push(px / T, -pz / T); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
      let material;
      if (k === 'none') material = new THREE.MeshStandardMaterial({ color: '#E8E3DA', roughness: 0.9 });
      else {
        const tex = new THREE.CanvasTexture(floorTexture(P.floors[k]).canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; this.textures.push(tex);
        material = new THREE.MeshStandardMaterial({ map: tex, roughness: k === 'bath' || k === 'kitchen' ? 0.35 : 0.7 });
      }
      const mesh = new THREE.Mesh(geo, material); mesh.receiveShadow = true; g.add(mesh);
    }
    // 牆（貪婪合併成矩形，用 InstancedMesh）
    const wr = greedy(A.gw, A.gh, (i) => (A.walls[i] ? 1 : null));
    const wg = new THREE.Group();
    const layer = (h, y, grow, color) => {
      const im = new THREE.InstancedMesh(BOX, mat(color, { r: 0.92 }), wr.length), M = new THREE.Matrix4();
      wr.forEach((r, i) => { M.compose(new THREE.Vector3((r.x + r.w / 2) * m - cx, y + h / 2, (r.y + r.h / 2) * m - cz), new THREE.Quaternion(), new THREE.Vector3(r.w * m + grow, h, r.h * m + grow)); im.setMatrixAt(i, M); });
      im.castShadow = true; im.receiveShadow = true; wg.add(im);
    };
    layer(WALL_H, 0, 0, P.wall);
    layer(P.band.h, 0, 0.03, P.band.c);
    if (P.band.h > 0.5) layer(0.05, P.band.h, 0.045, shade(P.band.c, -0.12)); // 腰牆線板
    layer(0.012, WALL_H - 0.006, 0.002, '#5E6670');
    g.add(wg); this.wallGroup = wg; this.setWallScale(wallScale);
    // 家具
    for (const it of items) {
      const f = BUILD[it.kind]; if (!f) continue;
      const o = new THREE.Group(); f(o, it, P);
      o.position.set(it.x - cx, 0, it.y - cz); o.rotation.y = Math.atan2(it.fx, it.fy);
      g.add(o);
    }
    // 人視角：站在最大房間的一端，看向另一端
    const big = [...A.rooms].sort((p, q) => q.area - p.area)[0];
    if (big) {
      const r = big.rect, alongX = r.w >= r.h, mxr = r.x + r.w / 2 - cx, mzr = r.y + r.h / 2 - cz, half = (alongX ? r.w : r.h) / 2 - 0.4;
      this.eye = alongX ? { p: [mxr - half, 1.55, mzr], t: [mxr + half, 1.0, mzr] } : { p: [mxr, 1.55, mzr - half], t: [mxr, 1.0, mzr + half] };
    }
    this.scene.add(g); this.group = g;
    const s = this.size / 2 + 3;
    Object.assign(this.sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: this.size * 4 + 40 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.position.set(this.size * 0.6, this.size * 1.4 + 6, this.size * 0.9);
    if (!this.viewSet) { this.view('angle'); this.viewSet = true; }
  }
  setWallScale(s) { if (this.wallGroup) { this.wallGroup.scale.y = s; } }
  view(kind) {
    const d = this.size;
    if (kind === 'low' && this.eye) { this.camera.position.set(...this.eye.p); this.controls.target.set(...this.eye.t); this.controls.update(); return; }
    if (kind === 'top') this.camera.position.set(0.001, d * 1.55 + 3, 0.01);
    else this.camera.position.set(d * 0.5, d * 1.05 + 2, d * 0.8);
    this.controls.target.set(0, 0, 0); this.controls.update();
  }
  snapshot() { this.controls.update(); this.renderer.render(this.scene, this.camera); return this.renderer.domElement.toDataURL('image/png'); }
}

// ---------- 家具組件 ----------
const BOX = new THREE.BoxGeometry(1, 1, 1); BOX.userData.shared = true;
const GEO = new Map();
const cylGeo = (rt, rb, h, seg = 18) => { const k = `${rt}|${rb}|${h}|${seg}`; if (!GEO.has(k)) { const geo = new THREE.CylinderGeometry(rt, rb, h, seg); geo.userData.shared = true; GEO.set(k, geo); } return GEO.get(k); };
const MATS = new Map();
function mat(color, o = {}) {
  const k = `${color}|${o.r ?? 0.8}|${o.m ?? 0}|${o.op ?? 1}|${o.e ?? ''}`;
  if (!MATS.has(k)) {
    const p = { color, roughness: o.r ?? 0.8, metalness: o.m ?? 0, transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1 };
    if (o.e) Object.assign(p, { emissive: new THREE.Color(o.e), emissiveIntensity: 0.9 });
    MATS.set(k, new THREE.MeshStandardMaterial(p));
  }
  return MATS.get(k);
}
function B(g, w, h, d, x, y, z, color, o) { const ms = new THREE.Mesh(BOX, mat(color, o)); ms.scale.set(w, h, d); ms.position.set(x, y + h / 2, z); ms.castShadow = ms.receiveShadow = true; g.add(ms); return ms; }
function C(g, rt, rb, h, x, y, z, color, o, seg) { const ms = new THREE.Mesh(cylGeo(rt, rb, h, seg), mat(color, o)); ms.position.set(x, y + h / 2, z); ms.castShadow = ms.receiveShadow = true; g.add(ms); return ms; }
function legs(g, w, d, h, P, inset = 0.05) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w / 2 - inset), z = sz * (d / 2 - inset);
    if (P.legs === 'metal') C(g, 0.012, 0.012, h, x, 0, z, P.frame, { r: 0.3, m: 0.7 }, 8);
    else if (P.legs === 'turned') { C(g, 0.03, 0.018, h, x, 0, z, P.woodDark, {}, 10); C(g, 0.02, 0.02, 0.02, x, 0, z, P.metal, { r: 0.3, m: 0.8 }, 8); }
    else if (P.legs === 'chunky') B(g, 0.07, h, 0.07, x, 0, z, P.woodDark);
    else B(g, 0.04, h, 0.04, x, 0, z, P.woodDark);
  }
}
const metalO = { r: 0.35, m: 0.6 };
const BUILD = {
  sofa(g, it, P) {
    const { w, d } = it, legH = P.low ? 0.06 : P.legs === 'turned' ? 0.14 : 0.11, seatH = P.low ? 0.32 : 0.43;
    legs(g, w, d, legH, P, 0.08);
    B(g, w, seatH - legH - 0.1, d, 0, legH, 0, P.fabric);
    const backH = P.legs === 'turned' ? 0.55 : P.low ? 0.3 : 0.42;
    B(g, w, backH + 0.1, 0.2, 0, seatH - 0.1, -d / 2 + 0.1, P.fabric);
    for (const s of [-1, 1]) B(g, 0.16, P.low ? 0.18 : 0.24, d, s * (w / 2 - 0.08), seatH - 0.1, 0, shade(P.fabric, -0.06));
    const n = it.kind === 'armchair' ? 1 : w > 2 ? 3 : 2, cw = (w - 0.32) / n;
    for (let i = 0; i < n; i++) B(g, cw - 0.03, 0.12, d - 0.26, -w / 2 + 0.16 + cw * (i + 0.5), seatH - 0.1, 0.06, shade(P.fabric, 0.08));
    if (it.kind !== 'armchair') for (const s of [-1, 1]) { const p = B(g, 0.4, 0.36, 0.13, s * (w / 2 - 0.42), seatH, -d / 2 + 0.28, P.accent); p.rotation.x = -0.25; }
    if (P.legs === 'turned') for (let i = 0; i < 5; i++) C(g, 0.015, 0.015, 0.01, -w / 2 + 0.3 + i * (w - 0.6) / 4, seatH + backH - 0.2, -d / 2 + 0.205, P.metal, metalO, 8).rotation.x = Math.PI / 2;
  },
  armchair(g, it, P) { BUILD.sofa(g, { ...it, kind: 'armchair' }, P); },
  cushion(g, it, P) { B(g, it.w, 0.08, it.d, 0, 0, 0, P.fabric2); B(g, it.w - 0.12, 0.02, it.d - 0.12, 0, 0.08, 0, shade(P.fabric2, 0.12)); },
  coffee(g, it, P) {
    const h = 0.42, top = P.legs === 'metal' ? '#EDEBE7' : P.wood;
    if (P.chandelier) { const t = C(g, 0.5, 0.5, 0.04, 0, h - 0.04, 0, '#ECE7DF', { r: 0.25 }, 32); t.scale.set(it.w, 1, it.d); C(g, 0.06, 0.12, h - 0.04, 0, 0, 0, P.metal, metalO, 12); return; }
    B(g, it.w, 0.04, it.d, 0, h - 0.04, 0, top, { r: 0.4 }); legs(g, it.w, it.d, h - 0.04, P);
    if (P.legs === 'chunky') B(g, it.w - 0.1, 0.03, it.d - 0.1, 0, 0.12, 0, P.wood);
  },
  lowTable(g, it, P) { B(g, it.w, 0.05, it.d, 0, 0.3, 0, P.wood); legs(g, it.w, it.d, 0.3, P, 0.08); C(g, 0.06, 0.05, 0.08, 0.1, 0.35, 0, '#E9E1D2', {}, 12); },
  tv(g, it, P) {
    const h = P.low ? 0.35 : 0.45, cab = P.cabinet === '#F1EADB' ? P.wood : P.cabinet;
    B(g, it.w, h - 0.05, it.d, 0, 0.05, 0, cab, { r: 0.5 }); B(g, it.w - 0.04, 0.05, it.d - 0.04, 0, 0, 0, shade(cab, -0.3));
    const tw = Math.min(1.4, it.w * 0.8);
    B(g, tw, tw * 0.57, 0.04, 0, h + 0.1, -it.d / 2 + 0.12, '#121417', { r: 0.2, m: 0.3 }); B(g, 0.25, 0.1, 0.12, 0, h, -it.d / 2 + 0.12, '#222');
  },
  fireplace(g, it, P) {
    const stone = P.chandelier ? '#EDE6DA' : '#B0654A', { w, d } = it;
    B(g, w, 1.1, d, 0, 0, 0, stone, { r: 0.6 }); B(g, w * 0.55, 0.62, 0.06, 0, 0.08, d / 2 - 0.02, '#1E1A18');
    B(g, w * 0.4, 0.14, 0.05, 0, 0.1, d / 2 - 0.03, '#FF8A3C', { e: '#FF6A1A' });
    B(g, w + 0.16, 0.08, d + 0.1, 0, 1.1, 0.02, P.woodDark);
    C(g, 0.06, 0.09, 0.3, -w / 2 + 0.2, 1.18, 0, P.metal, metalO, 12); C(g, 0.06, 0.09, 0.3, w / 2 - 0.2, 1.18, 0, P.metal, metalO, 12);
    B(g, 0.7, 0.9, 0.03, 0, 1.4, -d / 2 + 0.03, P.metal, metalO); B(g, 0.6, 0.8, 0.02, 0, 1.45, -d / 2 + 0.05, '#C9D4DA', { r: 0.1, m: 0.6 });
  },
  rug(g, it, P) {
    const { w, d } = it;
    if (P.bookshelf) { B(g, w, 0.01, d, 0, 0.002, 0, P.rug, { r: 1 }); for (let x = -w / 2 + 0.15; x < w / 2; x += 0.3) B(g, 0.05, 0.012, d, x, 0.002, 0, P.rug2, { r: 1 }); for (let z = -d / 2 + 0.15; z < d / 2; z += 0.3) B(g, w, 0.013, 0.05, 0, 0.002, z, P.rug2, { r: 1 }); return; }
    B(g, w, 0.01, d, 0, 0.002, 0, P.rug2, { r: 1 }); B(g, w - 0.2, 0.012, d - 0.2, 0, 0.002, 0, P.rug, { r: 1 });
  },
  diningTable(g, it, P) {
    const h = 0.75, top = P.legs === 'metal' ? '#EDEBE7' : P.wood;
    if (P.chandelier) { const t = C(g, 0.5, 0.5, 0.05, 0, h - 0.05, 0, P.wood, { r: 0.35 }, 32); t.scale.set(it.w, 1, it.d); C(g, 0.08, 0.16, h - 0.05, -it.w * 0.25, 0, 0, P.woodDark, {}, 12); C(g, 0.08, 0.16, h - 0.05, it.w * 0.25, 0, 0, P.woodDark, {}, 12); return; }
    B(g, it.w, P.legs === 'chunky' ? 0.06 : 0.04, it.d, 0, h - 0.05, 0, top, { r: 0.45 }); legs(g, it.w, it.d, h - 0.05, P, 0.08);
  },
  chair(g, it, P) {
    const s = 0.42, seat = P.chandelier ? P.fabric : P.legs === 'metal' ? P.fabric2 : P.wood;
    legs(g, it.w - 0.04, it.d - 0.04, s, P, 0.04);
    B(g, it.w - 0.04, 0.05, it.d - 0.04, 0, s, 0, seat);
    const bh = P.chandelier ? 0.55 : 0.42;
    B(g, it.w - 0.04, bh, 0.05, 0, s + 0.05, -it.d / 2 + 0.045, P.chandelier ? P.fabric : P.legs === 'metal' ? P.fabric2 : P.wood);
    if (P.legs === 'chunky') for (let i = -1; i <= 1; i++) B(g, 0.03, bh, 0.03, i * 0.12, s + 0.05, -it.d / 2 + 0.03, P.woodDark);
  },
  pendant(g, it, P) {
    C(g, 0.004, 0.004, 0.9, 0, 1.85, 0, '#333', {}, 6);
    const col = P.low ? '#F4EBD9' : P.bookshelf ? P.fabric2 : '#1E2124';
    C(g, 0.06, 0.24, 0.22, 0, 1.65, 0, col, { r: 0.5 }, 24); C(g, 0.05, 0.05, 0.02, 0, 1.64, 0, '#FFF3D6', { e: '#FFE2A8' }, 12);
  },
  chandelier(g, it, P) {
    C(g, 0.006, 0.006, 0.45, 0, 2.3, 0, P.metal, metalO, 6);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 8, 32), mat(P.metal, metalO)); ring.rotation.x = Math.PI / 2; ring.position.y = 2.25; g.add(ring);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; C(g, 0.015, 0.015, 0.1, Math.cos(a) * 0.32, 2.26, Math.sin(a) * 0.32, '#FFF6E0', { e: '#FFE3A0' }, 8); }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), mat('#E8F2F7', { r: 0.05, m: 0.2, op: 0.8 })); crystal.position.y = 2.12; g.add(crystal);
  },
  bed(g, it, P) {
    const { w, d } = it, low = P.low;
    const fh = low ? 0.12 : 0.28;
    if (!low) legs(g, w, d, 0.1, P, 0.08);
    B(g, w, low ? fh : fh - 0.1, d, 0, low ? 0 : 0.1, 0, low ? P.wood : P.woodDark);
    B(g, w - 0.06, 0.2, d - 0.12, 0, fh, 0.03, P.bedding, { r: 0.95 });
    B(g, w + 0.02, 0.06, d * 0.62, 0, fh + 0.17, d * 0.19 + 0.03, P.duvet, { r: 0.95 });
    B(g, w + 0.03, 0.04, 0.35, 0, fh + 0.2, d / 2 - 0.25, shade(P.duvet, -0.15), { r: 0.95 });
    const np = w >= 1.2 ? 2 : 1, pw = (w - 0.2) / np;
    for (let i = 0; i < np; i++) B(g, pw - 0.06, 0.12, 0.38, -w / 2 + 0.1 + pw * (i + 0.5), fh + 0.2, -d / 2 + 0.33, '#FFFFFF', { r: 0.95 });
    const hh = low ? 0.45 : P.chandelier ? 1.3 : P.bookshelf ? 1.05 : 0.95;
    B(g, w + 0.1, hh, 0.08, 0, 0, -d / 2 + 0.02, P.chandelier ? P.fabric : P.legs === 'metal' ? P.fabric2 : P.wood);
    if (P.chandelier) B(g, w + 0.18, 0.06, 0.12, 0, hh, -d / 2 + 0.02, P.woodDark);
  },
  nightstand(g, it, P) {
    const h = P.low ? 0.3 : 0.5;
    B(g, it.w, h, it.d, 0, 0, 0, P.wood); B(g, it.w - 0.06, 0.01, 0.005, 0, h * 0.5, it.d / 2, shade(P.wood, -0.35));
    C(g, 0.05, 0.07, 0.22, 0, h, 0, P.chandelier ? P.metal : P.pot, P.chandelier ? metalO : {}, 12);
    C(g, 0.08, 0.12, 0.17, 0, h + 0.22, 0, '#FFF3DA', { e: '#FFE4B0' }, 18);
  },
  wardrobe(g, it, P) {
    const { w, d } = it, h = 2.2;
    const col = P.shoji ? P.wood : P.cabinet === '#3E444A' ? '#D8D6D2' : P.cabinet;
    B(g, w, h, d, 0, 0, 0, col, { r: 0.55 });
    const n = Math.max(2, Math.round(w / 0.6));
    if (P.shoji) {
      B(g, w - 0.08, h - 0.1, 0.01, 0, 0.05, d / 2 + 0.002, '#F6F1E6', { r: 0.95 });
      for (let i = 1; i < n * 2; i++) B(g, 0.015, h - 0.1, 0.012, -w / 2 + (i * w) / (n * 2), 0.05, d / 2 + 0.006, P.wood);
      for (let j = 1; j < 6; j++) B(g, w - 0.08, 0.015, 0.012, 0, 0.05 + (j * (h - 0.1)) / 6, d / 2 + 0.006, P.wood);
      return;
    }
    for (let i = 1; i < n; i++) B(g, 0.008, h - 0.1, 0.006, -w / 2 + (i * w) / n, 0.05, d / 2 + 0.002, shade(col, -0.3));
    for (let i = 0; i < n; i++) B(g, 0.02, 0.25, 0.02, -w / 2 + ((i + (i % 2 ? 0.15 : 0.85)) * w) / n, 1.0, d / 2 + 0.012, P.legs === 'turned' ? P.metal : P.frame, metalO);
    if (P.legs === 'turned' || P.bookshelf) for (let i = 0; i < n; i++) B(g, w / n - 0.12, h * 0.38, 0.01, -w / 2 + ((i + 0.5) * w) / n, 0.15, d / 2 + 0.004, shade(col, -0.08));
  },
  desk(g, it, P) { B(g, it.w, 0.04, it.d, 0, 0.72, 0, P.legs === 'metal' ? '#EDEBE7' : P.wood, { r: 0.45 }); legs(g, it.w, it.d, 0.72, P); B(g, 0.55, 0.33, 0.03, 0, 0.84, -it.d / 2 + 0.12, '#15171A'); B(g, 0.08, 0.1, 0.12, 0, 0.76, -it.d / 2 + 0.12, '#2A2A2A'); },
  lowDesk(g, it, P) { B(g, it.w, 0.04, it.d, 0, 0.32, 0, P.wood); legs(g, it.w, it.d, 0.32, P, 0.06); C(g, 0.08, 0.12, 0.2, -it.w / 2 + 0.2, 0.36, -it.d / 2 + 0.15, '#F4EBD9', { e: '#FFE8C0' }, 4); },
  bookshelf(g, it, P) {
    const { w, d } = it, h = 1.9;
    B(g, w, h, 0.03, 0, 0, -d / 2 + 0.015, P.wood); for (const s of [-1, 1]) B(g, 0.03, h, d, s * (w / 2 - 0.015), 0, 0, P.wood);
    const cols = ['#B5553C', '#5D7A99', '#E3D3A0', '#6B8A4E', '#3E444A', '#C9A24B'];
    for (let k = 0; k < 5; k++) {
      const y = k * 0.38; B(g, w, 0.025, d, 0, y, 0, P.wood);
      if (k < 4) for (let i = 0, x = -w / 2 + 0.06; x < w / 2 - 0.08; i++, x += 0.055) { const bh = 0.22 + ((i * 37 + k * 11) % 9) * 0.012; B(g, 0.045, bh, d * 0.75, x, y + 0.025, 0.02, cols[(i + k) % 6]); }
    }
    B(g, w, 0.025, d, 0, h - 0.025, 0, P.wood);
  },
  shelf(g, it, P) { const h = it.tall ? 1.9 : 0.9; B(g, it.w, h, it.d, 0, 0, 0, P.wood, { r: 0.6 }); for (let k = 1; k < (it.tall ? 5 : 2); k++) B(g, it.w - 0.04, 0.01, 0.005, 0, (k * h) / (it.tall ? 5 : 2), it.d / 2, shade(P.wood, -0.3)); if (!it.tall) C(g, 0.08, 0.06, 0.2, it.w / 2 - 0.2, h, 0, P.plant, {}, 10); },
  counter(g, it, P) {
    const { w, d } = it;
    B(g, w, 0.82, d - 0.02, 0, 0.0, 0.01, P.cabinet, { r: 0.5 }); B(g, w - 0.02, 0.08, d - 0.06, 0, 0, 0.0, shade(P.cabinet, -0.35));
    B(g, w + 0.02, 0.04, d + 0.02, 0, 0.82, 0, P.counter, { r: 0.25 });
    if (w > 1.4) { B(g, 0.55, 0.012, 0.4, -w / 2 + w * 0.18 + 0.275, 0.855, 0, '#9AA1A6', metalO); C(g, 0.012, 0.012, 0.3, -w / 2 + w * 0.18 + 0.275, 0.86, -d / 2 + 0.06, '#B9BEC2', metalO, 8); }
    if (w > 2.0) B(g, 0.6, 0.012, 0.48, w / 2 - w * 0.3, 0.86, 0, '#141414', { r: 0.2 });
    B(g, w, 0.7, 0.34, 0, 1.45, -d / 2 + 0.17, P.cabinet, { r: 0.5 });
    if (w > 2.0) B(g, 0.6, 0.35, 0.45, w / 2 - w * 0.3, 1.45, -d / 2 + 0.22, P.legs === 'metal' ? '#9DA3A8' : shade(P.cabinet, -0.1), metalO);
  },
  island(g, it, P) { B(g, it.w, 0.86, it.d, 0, 0, 0, P.cabinet, { r: 0.5 }); B(g, it.w + 0.1, 0.04, it.d + 0.1, 0, 0.86, 0, P.counter, { r: 0.25 }); },
  fridge(g, it, P) { B(g, it.w, 1.8, it.d, 0, 0, 0, P.fridge, { r: 0.3, m: P.legs === 'metal' ? 0.5 : 0.1 }); B(g, it.w - 0.02, 0.006, 0.004, 0, 1.2, it.d / 2, '#7A7F83'); B(g, 0.02, 0.4, 0.03, -it.w / 2 + 0.08, 1.3, it.d / 2 + 0.015, '#888', metalO); },
  toilet(g, it) { C(g, 0.17, 0.14, 0.38, 0, 0, 0.08, '#FAFAFA', { r: 0.2 }, 24); B(g, 0.4, 0.4, 0.18, 0, 0.36, -0.22, '#FAFAFA', { r: 0.2 }); C(g, 0.19, 0.19, 0.03, 0, 0.38, 0.08, '#F0F0F0', { r: 0.2 }, 24); },
  vanity(g, it, P) {
    const col = P.cabinet === '#3E444A' ? '#E8E8E6' : P.cabinet;
    B(g, it.w, 0.78, it.d, 0, 0, 0, col, { r: 0.5 }); B(g, it.w + 0.02, 0.04, it.d + 0.02, 0, 0.78, 0, P.counter, { r: 0.25 });
    C(g, 0.2, 0.16, 0.12, 0, 0.82, 0.03, '#FFFFFF', { r: 0.15 }, 24);
    B(g, it.w * 0.85, 0.75, 0.02, 0, 1.12, -it.d / 2 + 0.01, '#CBD7DD', { r: 0.05, m: 0.8 });
  },
  shower(g, it) { B(g, it.w, 0.05, it.d, 0, 0, 0, '#F2F2F2', { r: 0.3 }); B(g, it.w, 2.0, 0.012, 0, 0.05, it.d / 2, '#BFE3F0', { r: 0.05, op: 0.28 }); B(g, 0.012, 2.0, it.d, -it.w / 2, 0.05, 0, '#BFE3F0', { r: 0.05, op: 0.28 }); C(g, 0.1, 0.1, 0.015, 0, 1.95, -it.d / 2 + 0.15, '#C0C5C8', metalO, 16); },
  tub(g, it, P) { const col = P.low ? '#D8B98C' : '#FFFFFF'; B(g, it.w, 0.55, it.d, 0, 0, 0, col, { r: 0.25 }); B(g, it.w - 0.12, 0.01, it.d - 0.12, 0, 0.5, 0, '#9FD3E6', { r: 0.05 }); if (!P.low) for (const s of [-1, 1]) for (const t of [-1, 1]) C(g, 0.03, 0.02, 0.05, s * (it.w / 2 - 0.1), -0.0, t * (it.d / 2 - 0.1), P.metal, metalO, 8); },
  plant(g, it, P) {
    const r = it.w / 2;
    C(g, r * 0.55, r * 0.42, 0.38, 0, 0, 0, P.pot, { r: 0.7 }, 18);
    const fol = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.9, 1), mat(P.plant, { r: 0.9 })); fol.position.y = 0.78; fol.scale.y = 1.25; fol.castShadow = true; g.add(fol);
    const f2 = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.6, 1), mat(shade(P.plant, 0.15), { r: 0.9 })); f2.position.set(r * 0.3, 1.15, -r * 0.2); f2.castShadow = true; g.add(f2);
    for (const o of [fol, f2]) o.material.flatShading = true;
  },
  floorLamp(g, it, P) { C(g, 0.14, 0.16, 0.03, 0, 0, 0, P.frame, metalO, 18); C(g, 0.012, 0.012, 1.45, 0, 0.03, 0, P.frame, metalO, 8); C(g, 0.13, 0.2, 0.28, 0, 1.4, 0, '#FFF3DA', { e: '#FFE2A8' }, 24); },
};
