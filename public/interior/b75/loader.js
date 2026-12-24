// 模型載入（按需、快取）與縮圖渲染
import * as T from '../vendor/three.bundle.js';
import { MODELS } from './catalog.js';
import { MATS, pbr, fixed, texReady } from './materials.js';
const gl = new T.GLTFLoader(), cache = new Map();
const V65 = new Set(['fridge', 'outdoor_set']); // B6.5 重做的模型：換檔名，避開正式站 7 天快取
export function load(id) {
  if (!cache.has(id)) cache.set(id, fetch(`models60/${id}${V65.has(id) ? '65' : ''}.bin`).then((r) => { if (!r.ok) throw new Error(r.status); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }).then((b) => gl.parseAsync(b, '')).then((g) => { const o = g.scene; o.updateMatrixWorld(true); return o; }).catch((e) => { cache.delete(id); throw e; }));
  return cache.get(id);
}
const NOSHADOW = new Set(['sheer', 'glass', 'glasspot', 'light', 'paperlight', 'shade']);
/** mats: {材質槽: 材質 id}，未指定的槽用固定材質 */
export async function instance(id, mats) {
  const o = (await load(id)).clone(true);
  o.traverse((n) => { if (!n.isMesh) return; const s = n.material.name; n.userData.slot = s; const ao = !!n.geometry.attributes.color; if (!s.startsWith('own_')) n.material = mats[s] && MATS[mats[s]] ? pbr(mats[s], ao) : fixed(s, ao); n.castShadow = !NOSHADOW.has(s); n.receiveShadow = true; });
  return o;
}
let R = null;
export async function thumb(id, mats, mode = 'persp', px = 320) {
  if (!R) {
    R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.sc = new T.Scene(); R.sc.environment = studioEnv(R); R.sc.environmentIntensity = .55; const s = new T.DirectionalLight('#fff3e2', 2.6); s.position.set(-2.4, 4, 3); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); s.shadow.radius = 4; s.shadow.normalBias = .01; R.sc.add(s);
  }
  const o = await instance(id, mats); await texReady(); const d = MODELS[id]?.d || [1, 1, 1], b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()); R.sc.add(o); let cam;
  if (mode === 'top') { const w = d[0], h = d[1]; R.setSize(Math.round(px * Math.min(1, w / h)), Math.round(px * Math.min(1, h / w)), false); cam = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, .01, 20); cam.position.set(0, 10, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); }
  else { R.setSize(px, Math.round(px * .75), false); cam = new T.PerspectiveCamera(24, 4 / 3, .1, 60); const r = Math.max(z.length() / 2, .2), q = new T.Vector3(.55, .42, 1).normalize().multiplyScalar(r / Math.sin(.21) * .98); cam.position.copy(c).add(q); cam.lookAt(c); }
  R.render(R.sc, cam); const url = R.domElement.toDataURL('image/webp', .86); R.sc.remove(o); return url;
}
export function studioEnv(r) { // 柔和棚光環境（原創，無外部 HDR）
  const s = new T.Scene(), box = new T.BoxGeometry(), add = (c, i, p, z) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); m.scale.set(...z); s.add(m); };
  add('#b9ab98', .55, [0, 0, 0], [12, 6, 12]); add('#fff6e8', 1.1, [0, 2.95, 0], [11, .05, 11]); add('#eaf2ff', 7, [-5.8, .4, 0], [.1, 3.6, 7]); add('#fff0dc', 3, [2, .2, 5.8], [5, 3, .1]); add('#7d6a55', .5, [0, -2.9, 0], [11, .1, 11]);
  const p = new T.PMREMGenerator(r), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}
