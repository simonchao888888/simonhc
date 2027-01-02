// 三方案同戶比較：同一戶、同一個鏡頭、同一組光線與曝光，用同一個 3D 引擎輪流算三張圖。
// 一次只存在一個方案的模型，算完就釋放；只讀專案的副本，不會改到使用者的設計。
import { scenes, shot } from './cam.js';
export const TRIO = ['rent', 'flip', 'live'], TW = 720, TH = 480;
const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + s.length.toString(36); };
/** 格局、家具、材質或光線有變，才需要重算 */
export const trioKey = (plan, P, looks) => fnv(JSON.stringify(['b75', plan.rooms.map((r) => [r.id, r.type, r.rect]), plan.openings.map((o) => [o.type, o.x0, o.y0, o.x1, o.y1, o.hinge, o.a, o.b]), P.over?.height, P.time, P.lamps, P.expo, TRIO.map((k) => [looks[k].style, looks[k].mats, looks[k].floors, looks[k].items.map((i) => [i.model, +i.x.toFixed(2), +i.y.toFixed(2), +i.r.toFixed(2), i.s, i.mats, i.room])])]));
/** 三個方案都站得進去、都看得清楚的同一個鏡頭；找不到就回傳 null，改用同角度鳥瞰 */
export function commonShot(plan, looks) {
  const S = scenes(plan, looks.live.items), sc = S.find((s) => s.set === 'living') || S[0]; if (!sc) return null;
  const at = TRIO.map((k) => { const all = []; shot(plan, looks[k].items, sc, TW / TH, all); return new Map(all.filter((c) => !c.door && !c.sec).map((c) => [c.x.toFixed(2) + ',' + c.z.toFixed(2), c])); });
  let best = null; for (const [key, a] of at[0]) { const L = [a, at[1].get(key), at[2].get(key)]; if (L.some((c) => !c)) continue; const yaw = Math.atan2(L.reduce((s, c) => s + Math.sin(c.yaw), 0), L.reduce((s, c) => s + Math.cos(c.yaw), 0)), off = Math.max(...L.map((c) => Math.abs(Math.atan2(Math.sin(c.yaw - yaw), Math.cos(c.yaw - yaw))))), q = Math.min(...L.map((c) => c.q)) - off * .6; if (off < .5 && Math.min(...L.map((c) => c.seen)) > .3 && (!best || q > best.q)) best = { q, m: 'eye', x: a.x, z: a.z, h: a.h, pitch: a.pitch, fov: a.fov, yaw, sec: null, name: sc.name }; }
  return best;
}
/** 依序算圖；stop() 為真時中斷並回傳 null */
export async function renderTrio({ E, V, plan, P, looks, stop, step }) {
  const pose = commonShot(plan, looks), out = {}, keep = { w: V.w, time: V.time, lamps: V.lamps, expo: V.expo, fast: V.fast, mode: V.mode }; let w = null;
  Object.assign(V, { time: P.time, lamps: P.lamps, expo: P.expo, fast: V.soft });
  try {
    for (const [i, k] of TRIO.entries()) {
      if (stop()) return null; step(k, i); const q = { ...structuredClone({ ...P, budget: undefined, invest: undefined, cams: undefined }), ...looks[k], walls: {}, shell: undefined };
      const n = (w = new E.World(plan, q)); n.buildArch(); await n.sync(q); if (n.failed) throw new Error('有模型沒載入'); if (stop()) return null;
      V.setWorld(n); out[k] = await V.shotFine(TW, TH, () => { if (pose) V.eye(pose.x, pose.z, pose.yaw, pose.pitch, pose.fov, pose.h); else V.bird('iso', true); V.relight(); }, V.soft ? 2 : 12); if (V.lost) throw new Error('3D 畫面中斷');
      clearTimeout(V.rt); V.w = null; n.dispose(); w = null;
    }
    return { pics: out, view: pose ? pose.name : '全屋鳥瞰' };
  } finally {
    clearTimeout(V.rt); V.w = null; w?.dispose(); Object.assign(V, { time: keep.time, lamps: keep.lamps, expo: keep.expo, fast: keep.fast }); if (keep.w) V.setWorld(keep.w);
  }
}
