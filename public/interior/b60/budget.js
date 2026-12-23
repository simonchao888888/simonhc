// 裝修預算 2.0：數量由平面與家具計算，單價為可修改的示範值（非市場行情、非報價）
import { MODELS } from './catalog.js';
import { dimOf } from './plan.js';
const PING = 3.305785, r1 = (v) => Math.round(v * 10) / 10;
export const DEMO_DATE = '2026-12-23', LEVELS = ['經濟型', '標準型', '高質感型', '自訂預算型'], FACTOR = [.7, 1, 1.45];
// 20 類；第 20 類「預備金」由比例計算
export const GROUPS = [['拆除工程', '#5b6b76'], ['清運工程', '#7d8b93'], ['泥作工程', '#a08a72'], ['水電工程', '#29465a'], ['防水工程', '#47748c'], ['木作工程', '#ad7860'], ['系統櫃', '#c49a7a'], ['油漆工程', '#c9bfa8'], ['地板工程', '#8f7355'], ['廚房設備', '#5c7f6d'], ['衛浴設備', '#86a596'], ['空調設備', '#6d86a8'], ['門窗工程', '#3f5f55'], ['燈具', '#c9a24f'], ['家具', '#af946d'], ['家電', '#8289a1'], ['窗簾軟裝', '#c7a7a0'], ['設計費', '#192c3d'], ['工程管理費', '#4b5a66'], ['預備金', '#d8d2c5']];
const w = (its, f) => its.filter((i) => f(MODELS[i.model]?.kind || '')).reduce((s, i) => s + dimOf(i)[0], 0) / .303, n = (its, f) => its.filter((i) => f(MODELS[i.model]?.kind || '')).length;
const CAB = ['cabinet', 'sideboard', 'shoe', 'wardrobe', 'media'], LAMP = ['pendant', 'lamp', 'tlamp'], NOT = [...CAB, ...LAMP, 'fridge', 'toilet', 'vanity', 'shower', 'tub', 'towel', 'washer', 'ac', 'setting', 'decor', 'old_sink', 'old_hob', 'old_basin', ''];
// [代碼, 名稱, 類別, 單位, 標準單價（元）, 數量, 計算方式與適用範圍, 必要1／選配0, 預設納入]
export const ITEMS = [
  ['demo', '拆除', 0, '坪', 1500, (c) => c.gross, '含牆面積；既有隔間、地坪與櫃體', 1], ['haul', '廢棄物清運', 1, '坪', 900, (c) => c.gross, '含牆面積；不含特殊廢棄物', 1],
  ['mason', '泥作', 2, '坪', 16000, (c) => c.wet, '衛浴、廚房、陽台地坪', 1], ['elec', '水電', 3, '坪', 3600, (c) => c.gross, '含牆面積；管線與插座更新', 1], ['proof', '防水', 4, '坪', 3500, (c) => c.proof, '衛浴地坪加牆面 1.8 公尺', 1],
  ['wood', '木作造型', 5, '坪', 2400, (c) => c.dry, '乾區淨面積；不含櫃體與天花板', 0], ['ceil', '天花板', 5, '坪', 3200, (c) => c.net, '室內淨面積', 0], ['cab', '系統櫃', 6, '尺', 4200, (c) => w(c.items, (k) => CAB.includes(k)), '依目前擺放的收納櫃寬度；不含廚具', 0],
  ['paint', '油漆', 7, '坪', 800, (c) => c.paint, '乾區牆面與天花板', 1], ['floor', '地板', 8, '坪', 4200, (c) => c.dry, '乾區淨面積；濕區算在泥作', 1],
  ['kitchen', '廚具', 9, '尺', 5800, (c) => w(c.items, (k) => k.startsWith('k_')), '依目前廚具寬度；不含冰箱', 1], ['bath', '衛浴設備', 10, '間', 75000, (c) => c.baths, '面盆、馬桶與淋浴拉門', 1],
  ['ac', '空調', 11, '台', 30000, (c) => c.ac, '客廳與各臥室各一台', 1], ['door', '室內門與窗', 12, '樘', 12000, (c) => c.doors, '室內門數；更換窗戶請自行加計', 0], ['light', '燈具', 13, '盞', 2600, (c) => n(c.items, (k) => LAMP.includes(k)), '依目前擺放的燈具', 0],
  ['furn', '活動家具', 14, '件', 7500, (c) => n(c.items, (k) => !NOT.includes(k) && !k.startsWith('k_')), '不含櫃體、廚具與燈具', 0], ['app', '家電', 15, '式', 80000, () => 1, '冰箱、洗衣機等，多半另購', 0, false],
  ['curtain', '窗簾', 16, '窗', 6500, (c) => c.windows, '室內窗戶數', 0], ['design', '設計', 17, '坪', 3500, (c) => c.gross, '含牆面積', 0, false], ['pm', '工地管理', 18, '坪', 1200, (c) => c.gross, '含牆面積', 0], ['other', '清潔與保護', 18, '式', 15000, () => 1, '搬運、保護工程與完工清潔', 1],
];
export function context(plan, items) { const a = (f) => plan.rooms.filter((r) => f(r.type)).reduce((s, r) => s + r.area, 0) / PING, WET = ['bath', 'kitchen', 'balcony'], baths = plan.rooms.filter((r) => r.type === 'bath'), per = (r) => 2 * (r.rect.w + r.rect.h), dryR = plan.rooms.filter((r) => !WET.includes(r.type) && r.type !== 'none'), out = new Set(plan.rooms.filter((r) => r.type === 'balcony').map((r) => r.id));
  return { items, gross: plan.area.gross / PING, net: a((t) => t !== 'balcony' && t !== 'none'), wet: a((t) => WET.includes(t)), dry: a((t) => !WET.includes(t) && t !== 'none'), proof: baths.reduce((s, r) => s + r.area + per(r) * 1.8, 0) / PING, paint: dryR.reduce((s, r) => s + per(r) * 2.4 + r.area, 0) / PING, baths: baths.length, ac: plan.rooms.filter((r) => ['livdin', 'living', 'studio', 'master', 'bedroom', 'study'].includes(r.type)).length, windows: plan.openings.filter((o) => o.type === 'window' && !(out.has(o.a) && out.has(o.b))).length, doors: plan.openings.filter((o) => o.type === 'door' && o.inner).length }; }
export const freshBudget = () => ({ v: 6, level: 1, over: {}, reserve: 10, limit: 120 });
/** B5.0 的預算沒有清運與門窗兩項：升級時預設不納入，舊專案的總額才不會變 */
export const upgradeBudget = (b) => (!b ? freshBudget() : b.v ? { ...freshBudget(), ...b } : { ...freshBudget(), ...b, v: 6, over: { haul: { on: false }, door: { on: false }, ...b.over } });
export function rows(b, plan, items) {
  const c = context(plan, items), base = ITEMS.map(([k, name, g, unit, price, q, note, need, on = true]) => { const o = b.over[k] || {}, auto = r1(q(c)); return { k, name, g, unit, qty: o.qty ?? auto, std: price, note, need, on: o.on ?? on, auto: o.qty === undefined, own: o.price, date: o.price !== undefined ? o.date || DEMO_DATE : DEMO_DATE }; });
  let F = FACTOR[b.level]; if (F === undefined) { const S = (f) => base.filter((r) => r.on && f(r)).reduce((s, r) => s + r.qty * (r.own ?? r.std), 0), fix = S((r) => r.own !== undefined), fl = S((r) => r.own === undefined), cap = b.limit * 1e4 / (1 + b.reserve / 100); F = fl ? Math.max(.6, Math.min(1.9, (cap - fix) / fl)) : 1; } // 自訂：由預算上限回推單價等級，限制在 0.6–1.9 倍
  return base.map((r) => { const price = r.own ?? Math.floor(r.std * F / 50) * 50; return { ...r, price, own: r.own !== undefined, sum: r.qty * price / 1e4 }; });
}
export function totals(b, plan, items) { const R = rows(b, plan, items), on = R.filter((r) => r.on), sub = on.reduce((s, r) => s + r.sum, 0), res = sub * b.reserve / 100, total = sub + res, G = GROUPS.map(([nm, c], i) => ({ n: nm, c, v: i === 19 ? res : on.filter((r) => r.g === i).reduce((s, r) => s + r.sum, 0) }));
  return { rows: R, sub, res, total, groups: G, per: total / (plan.area.gross / PING), left: b.limit - total, rate: b.limit ? total / b.limit : 0, need: on.filter((r) => r.need).reduce((s, r) => s + r.sum, 0), cuts: on.filter((r) => !r.need && r.sum > 0).sort((a, c) => c.sum - a.sum) }; }
/** 瀑布圖：由零累加到總額 */
export function waterfall(t, W = 760) {
  const G = t.groups.filter((g) => g.v > .005), rh = 26, H = G.length * rh + 40, X = (v) => 104 + v / (t.total || 1) * (W - 190); let a = 0;
  return `<svg class="wf" viewBox="0 0 ${W} ${H}" role="img" aria-label="裝修費用累加圖，合計 ${t.total.toFixed(1)} 萬元">${G.map((g, i) => { const y = i * rh + 4, x0 = X(a), x1 = X(a + g.v); a += g.v; return `<text x="96" y="${y + 14}" text-anchor="end">${g.n}</text><rect x="${x0}" y="${y}" width="${Math.max(2, x1 - x0)}" height="18" rx="3" fill="${g.c}"/>${i < G.length - 1 ? `<path d="M${x1} ${y + 18}v${rh - 18}" stroke="#b9b3a6"/>` : ''}<text x="${x1 + 6}" y="${y + 14}" class="v">${g.v.toFixed(1)}</text>`; }).join('')}<text x="96" y="${H - 12}" text-anchor="end" font-weight="700">合計</text><rect x="104" y="${H - 27}" width="${W - 190}" height="20" rx="3" fill="#192c3d"/><text x="${W - 80}" y="${H - 12}" class="v" font-weight="700">${t.total.toFixed(1)} 萬</text></svg>`;
}
export function csv(t, name, area) { const q = (v) => `"${String(v).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`, L = [['專案', name], ['面積', area], ['說明', '示範單價非市場行情或工程報價；自填單價由使用者輸入'], [], ['類別', '項目', '必要或選配', '納入', '數量', '計價單位', '單價（元）', '小計（萬元）', '價格性質', '更新日期', '數量來源', '適用範圍']]; for (const r of t.rows) L.push([GROUPS[r.g][0], r.name, r.need ? '必要' : '選配', r.on ? '是' : '否', r.qty, r.unit, r.price, r.on ? r.sum.toFixed(2) : 0, r.own ? '自填' : '示範價格', r.date, r.auto ? '依模型計算' : '自填', r.note]); L.push(['預備金', '', '', '', '', '', '', t.res.toFixed(2)], ['合計', '', '', '', '', '', '', t.total.toFixed(2)]); return new Blob(['\ufeff' + L.map((r) => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }); }
