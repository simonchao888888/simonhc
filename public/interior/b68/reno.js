// 裝修前後：由目前的設計推導五種空間狀態。A、B 是模擬屋況，不是實際照片，也不代表這間房子的真實情形。
import { MODELS } from './catalog.js';
import { clash, mk } from './plan.js';
export const RENO = {
  A: { name: '原始屋況', sim: 1, desc: '以常見的老公寓做法模擬：磨石子、泛黃牆面、舊廚衛與日光燈。', list: [] },
  B: { name: '清空家具', sim: 1, desc: '同樣的模擬屋況，移走活動家具，只留廚衛設備。', list: ['活動家具清運', '全室清潔'] },
  C: { name: '輕裝修', desc: '不動隔間與水電管線，重新粉刷、鋪地板、換燈具與窗簾。', list: ['牆面與天花板粉刷', '乾區鋪超耐磨地板', '更換燈具', '窗簾', '基本家具'] },
  D: { name: '完整翻新', desc: '你目前在工作室裡的設計。', list: ['拆除與清運', '水電與防水更新', '泥作與衛浴重做', '廚具更新', '天花板與間接照明', '木作與系統櫃', '地板與油漆', '家具、燈具與窗簾'] },
  E: { name: '高質感精裝', desc: '同一個配置，升級地板、牆面、石材與五金。', list: ['包含完整翻新的所有項目', '人字拼或石材地坪', '特殊塗料牆面', '大理石衛浴與檯面', '金屬五金升級', '設計與監造'] },
};
const PRE = { modern: ['walnut-herring', 'limewash', 'marble'], japanese: ['white-oak-plank', 'limewash', 'travertine'], french: ['oak-herring', 'limewash', 'marble'], country: ['oak-herring', 'sage-wall', 'marble'], nordic: ['oak-herring', 'microcement', 'marble'], cream: ['white-oak-plank', 'limewash', 'travertine'], luxe: ['walnut-herring', 'microcement', 'marble-black'], industrial: ['microcement-floor', 'microcement', 'marble-black'] };
const WET = ['bath', 'kitchen', 'balcony'], kindOf = (i) => MODELS[i.model]?.kind || '';
function fixtures(plan, items) { // 舊廚衛與日光燈，放在現有設備的位置
  const out = [], put = (it, m, s = 1) => { if (!MODELS[m]) return; const base = { ...mk(m, it.x, it.y, it.r, { room: it.room, s }), id: 'o' + it.id }, d0 = MODELS[it.model].d[1] * it.s / 2, d1 = MODELS[m].d[1] * s / 2; base.x += Math.sin(it.r) * (d1 - d0); base.y += Math.cos(it.r) * (d1 - d0); for (const e of [0, .08, -.08, .16, -.16, .26, -.26, .4, -.4]) { const t = { ...base, x: base.x + Math.cos(it.r) * e, y: base.y - Math.sin(it.r) * e }; if (MODELS[m].hang || !clash(plan, t, out)) { out.push(t); return; } } };
  for (const i of items) { const k = kindOf(i); if (k === 'k_sink' || k === 'k_sink_up') put(i, 'old_sink'); else if (k === 'k_hob') put(i, 'old_hob'); else if (k === 'vanity') put(i, 'old_basin'); else if (k === 'toilet') put(i, 'old_toilet'); }
  for (const r of plan.rooms) if (!['balcony', 'none'].includes(r.type)) { const it = mk('old_tube', r.c.x, r.c.y, r.rect.w >= r.rect.h ? 0 : Math.PI / 2, { room: r.id }); it.id = 'ot' + r.id; if (MODELS.old_tube) out.push(it); }
  return out;
}
const fill = (plan, dry, wet, only) => Object.fromEntries(plan.rooms.filter((r) => !only || only(r)).map((r) => [r.id, WET.includes(r.type) ? wet : dry]));
/** 回傳可直接交給 World 的專案；D 就是原專案 */
export function derive(P, plan, k) {
  if (k === 'D') return P; const it = P.items;
  if (k === 'A' || k === 'B') {
    const fx = fixtures(plan, it), old = [];
    if (k === 'A') { const T = { sofa: ['sofa_wood', .95], table: ['table_small', 1], chair: ['chair_wood', 1], wardrobe: ['old_cabinet', 1], cabinet: ['old_cabinet', 1], media: ['old_cabinet', 1], bed: [null, 1], nightstand: [null, 1] }; for (const i of it) { const k2 = kindOf(i), t = T[k2]; if (!t) continue; const m = t[0] && MODELS[t[0]] ? t[0] : i.model, q = { ...i, id: 'a' + i.id, model: m, s: m === i.model ? i.s : t[1], mats: { wood: 'teak-old', fabric: 'linen-sand', fabric2: 'linen-sand', duvet: 'linen-sand', throw: 'grey-weave' } }; if (m !== i.model) { const g = (MODELS[m].d[1] * q.s - MODELS[i.model].d[1] * i.s) / 2; if (!['table', 'chair'].includes(k2)) { q.x += Math.sin(i.r) * g; q.y += Math.cos(i.r) * g; } } if (!clash(plan, q, [...fx, ...old])) old.push(q); } }
    return { ...P, items: [...fx, ...old], mats: { wood: 'teak-old', fabric: 'linen-sand', rug: 'rug-jute' }, floors: fill(plan, 'old-terrazzo', 'old-tile-floor'), walls: { ...fill(plan, 'aged-wall', 'aged-wall'), ...fill(plan, 0, 'old-tile-wall', (r) => r.type === 'bath') }, shell: { flat: 1, bare: 1, door: 'teak-old' } };
  }
  if (k === 'C') { const keep = it.filter((i) => !/^k_/.test(kindOf(i)) && !['vanity', 'toilet', 'shower', 'tub', 'towel', 'armchair', 'bench', 'art', 'mirror'].includes(kindOf(i)) && i.model !== '#panel'), fx = fixtures(plan, it).filter((i) => i.model !== 'old_tube' && !clash(plan, i, keep)); return { ...P, items: [...keep, ...fx], floors: { ...P.floors, ...fill(plan, 'spc-plank', 'old-tile-floor') }, walls: { ...fill(plan, 'warm-white', 'warm-white'), ...fill(plan, 0, 'old-tile-wall', (r) => r.type === 'bath') }, shell: { flat: 1 } }; }
  const [f, w, s] = PRE[P.style]; return { ...P, items: it, mats: { ...P.mats, stone: s, brass: 'champagne' }, floors: fill(plan, f, 'marble-tile'), walls: { ...fill(plan, w, w), ...fill(plan, 0, 'marble-wall', (r) => r.type === 'bath') }, shell: { rich: 1 } };
}
/** 各狀態的預算設定；沿用使用者自填的單價與數量 */
export function budgetOf(b, k) {
  if (k === 'D') return b; const set = (on, level) => ({ ...b, level, over: { ...b.over, ...Object.fromEntries(ALL.map((q) => [q, { ...b.over[q], on: on.includes(q) }])) } });
  if (k === 'A') return set([], b.level); if (k === 'B') return set(['haul', 'other'], b.level); if (k === 'C') return set(['haul', 'paint', 'floor', 'light', 'furn', 'curtain', 'other'], Math.min(b.level, 1));
  return { ...b, level: 2, over: { ...b.over, design: { ...b.over.design, on: true }, pm: { ...b.over.pm, on: true } } };
}
const ALL = ['demo', 'haul', 'mason', 'elec', 'proof', 'wood', 'ceil', 'cab', 'paint', 'floor', 'kitchen', 'bath', 'ac', 'door', 'light', 'furn', 'app', 'curtain', 'design', 'pm', 'other', 'level', 'sash'];
