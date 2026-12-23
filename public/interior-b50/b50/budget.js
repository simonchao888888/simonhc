// 裝修預算：數量由平面與家具計算，單價為可修改的示範值（非市場行情、非報價）
import { MODELS } from './catalog.js';
import { dimOf } from './plan.js';
const PING = 3.305785, r1 = (v) => Math.round(v * 10) / 10;
export const DEMO_DATE = '2026-12-22', LEVELS = ['經濟型', '標準型', '高質感型'], FACTOR = [.7, 1, 1.45];
export const GROUPS = [['拆除與基礎', '#29465a'], ['水電與防水', '#b4936a'], ['廚房與衛浴', '#779383'], ['木作與收納', '#ad7860'], ['油漆與地板', '#8289a1'], ['家具與燈具', '#ccbaa0'], ['設計與管理', '#5f6b73']];
const w = (its, f) => its.filter((i) => f(MODELS[i.model]?.kind || '')).reduce((s, i) => s + dimOf(i)[0], 0) / .303, n = (its, f) => its.filter((i) => f(MODELS[i.model]?.kind || '')).length;
const CAB = ['cabinet', 'sideboard', 'shoe', 'wardrobe', 'media'], LAMP = ['pendant', 'lamp', 'tlamp'], NOT = [...CAB, ...LAMP, 'fridge', 'toilet', 'vanity', 'shower', 'tub', 'towel', ''];
// [代碼, 名稱, 群組, 單位, 標準單價（元）, 數量, 說明, 預設納入]
export const ITEMS = [
  ['demo', '拆除', 0, '坪', 1500, (c) => c.gross, '含牆面積'], ['mason', '泥作', 0, '坪', 16000, (c) => c.wet, '衛浴、廚房、陽台地坪'],
  ['elec', '水電', 1, '坪', 3600, (c) => c.gross, '含牆面積'], ['proof', '防水', 1, '坪', 3500, (c) => c.proof, '衛浴地坪加牆面 1.8 公尺'],
  ['wood', '木作', 3, '坪', 2400, (c) => c.dry, '乾區淨面積，不含櫃體與天花板'], ['ceil', '天花板', 3, '坪', 3200, (c) => c.net, '室內淨面積'], ['cab', '櫃體', 3, '尺', 4200, (c) => w(c.items, (k) => CAB.includes(k)), '依目前擺放的收納櫃寬度，不含廚具'],
  ['paint', '油漆', 4, '坪', 800, (c) => c.paint, '乾區牆面與天花板'], ['floor', '地板', 4, '坪', 4200, (c) => c.dry, '乾區淨面積，濕區算在泥作'],
  ['kitchen', '廚房', 2, '尺', 5800, (c) => w(c.items, (k) => k.startsWith('k_')), '依目前廚具寬度，不含冰箱'], ['bath', '衛浴', 2, '間', 75000, (c) => c.baths, '衛浴設備與淋浴拉門'],
  ['light', '照明', 5, '盞', 2600, (c) => n(c.items, (k) => LAMP.includes(k)), '依目前擺放的燈具'], ['ac', '空調', 1, '台', 30000, (c) => c.ac, '客廳與各臥室各一台'],
  ['furn', '家具', 5, '件', 7500, (c) => n(c.items, (k) => !NOT.includes(k) && !k.startsWith('k_')), '不含櫃體、廚具與燈具'], ['app', '家電', 5, '式', 80000, () => 1, '冰箱、洗衣機等，多半另購', false],
  ['curtain', '窗簾', 4, '窗', 6500, (c) => c.windows, '室內窗戶數'], ['design', '設計', 6, '坪', 3500, (c) => c.gross, '含牆面積', false], ['pm', '管理', 6, '坪', 1200, (c) => c.gross, '工地管理'], ['other', '其他', 6, '式', 15000, () => 1, '清潔、搬運、保護工程'],
];
export function context(plan, items) { const a = (f) => plan.rooms.filter((r) => f(r.type)).reduce((s, r) => s + r.area, 0) / PING, WET = ['bath', 'kitchen', 'balcony'], baths = plan.rooms.filter((r) => r.type === 'bath'), per = (r) => 2 * (r.rect.w + r.rect.h), dryR = plan.rooms.filter((r) => !WET.includes(r.type) && r.type !== 'none'), out = new Set(plan.rooms.filter((r) => r.type === 'balcony').map((r) => r.id));
  return { items, gross: plan.area.gross / PING, net: a((t) => t !== 'balcony' && t !== 'none'), wet: a((t) => WET.includes(t)), dry: a((t) => !WET.includes(t) && t !== 'none'), proof: baths.reduce((s, r) => s + r.area + per(r) * 1.8, 0) / PING, paint: dryR.reduce((s, r) => s + per(r) * 2.4 + r.area, 0) / PING, baths: baths.length, ac: plan.rooms.filter((r) => ['livdin', 'living', 'studio', 'master', 'bedroom', 'study'].includes(r.type)).length, windows: plan.openings.filter((o) => o.type === 'window' && !(out.has(o.a) && out.has(o.b))).length }; }
export const freshBudget = () => ({ level: 1, over: {}, reserve: 10, limit: 120 });
export function rows(b, plan, items) { const c = context(plan, items); return ITEMS.map(([k, name, g, unit, price, q, note, on = true]) => { const o = b.over[k] || {}, auto = r1(q(c)), p0 = Math.round(price * FACTOR[b.level] / 100) * 100, qty = o.qty ?? auto, pr = o.price ?? p0; return { k, name, g, unit, qty, price: pr, note, on: o.on ?? on, sum: qty * pr / 1e4, auto: o.qty === undefined, own: o.price !== undefined, date: o.date || DEMO_DATE }; }); }
export function totals(b, plan, items) { const R = rows(b, plan, items), sub = R.filter((r) => r.on).reduce((s, r) => s + r.sum, 0), res = sub * b.reserve / 100; return { rows: R, sub, res, total: sub + res, groups: GROUPS.map(([n, c], i) => ({ n, c, v: R.filter((r) => r.on && r.g === i).reduce((s, r) => s + r.sum, 0) })), per: (sub + res) / (plan.area.gross / PING), left: b.limit - sub - res }; }
