// 6 個獨立頁面用的預算數字：和 /interior/ 工具用同一套公式與單價。單價有改就重跑：node scripts/interior/guide_numbers.mjs
// 加 --check 只比對，不寫檔（tests 會用）。
import fs from 'node:fs';
const root = new URL('../../', import.meta.url), ver = fs.readFileSync(new URL('public/interior/index.html', root), 'utf8').match(/src="(b\d+)\/app\.js"/)[1], R = new URL(`public/interior/${ver}/`, root).href;
globalThis.document ??= { createElement: () => ({ getContext: () => ({}) }) };
const B = await import(R + 'budget.js'), { HOUSES } = await import(R + 'houses.js'), { buildHouse, autoLayout, areaRows } = await import(R + 'plan.js'), { HOUSE_COND, COND, SRC } = await import(R + 'prices.js');
const calc = (id, cond, level) => { const p = buildHouse(id), it = autoLayout(p, 'modern'), t = B.totals({ ...B.freshBudget(cond), level }, p, it); return { t, p }; }, w = (v) => Math.round(v * 10) / 10;
const houses = Object.fromEntries(HOUSES.map((h) => { const c = HOUSE_COND[h.id] || 'used'; return [h.id, { name: h.name, tag: h.tag, ping: h.ping, cond: c, condName: COND[c].name, rg: [0, 1, 2].map((l) => B.rgN(calc(h.id, c, l).t)), rooms: buildHouse(h.id).rooms.filter((r) => r.type !== 'none').length, ...(({ on, off }) => ({ on, off }))(B.scope(calc(h.id, c, 1).t)) }]; }));
const table = (id, cond) => { const { t } = calc(id, cond, 1), S = B.scope(t); return { rg: B.rgN(t), rows: t.rows.filter((r) => r.on && r.qty > 0 && r.lo > 0).map((r) => ({ k: r.k, name: r.name, qty: r.qty, unit: r.unit, lo: r.lo, hi: r.hi, a: w(r.qty * r.lo / 1e4), b: w(r.qty * r.hi / 1e4), src: SRC[r.src]?.u ? r.src : '' })), on: S.on, off: S.off }; };
const out = JSON.stringify({ ver, houses, standard: { used: table('standard', 'used'), old: table('standard', 'old'), new: table('standard', 'new') }, narrow: { old: table('narrow', 'old') }, cond: COND, src: SRC }, null, 1) + '\n', f = new URL('src/data/interior_numbers.json', root);
if (process.argv.includes('--check')) { // 首頁預寫的金額也要一致
  const home = fs.readFileSync(new URL('public/interior/index.html', root), 'utf8'), pre = [...home.matchAll(/data-cost="([a-z]+)"[^>]*>([^<]*)</g)].map((m) => [m[1], m[2]]), bad = pre.filter(([id, v]) => !v.includes(houses[id].rg[1])), q = home.match(/id="qv"[^>]*>([^<]*)</)?.[1];
  if (!pre.length || bad.length || q !== houses.standard.rg[1]) { console.log('FAIL 首頁預寫金額和計算不同，請重跑 prerender.cjs', bad.join(' '), q); process.exit(1); } const same = fs.readFileSync(f, 'utf8') === out; console.log(same ? 'PASS 獨立頁面的數字和工具一致' : 'FAIL 單價有變，請重跑 node scripts/interior/guide_numbers.mjs'); process.exit(same ? 0 : 1); }
fs.writeFileSync(f, out); console.log('ok', ver, houses.standard.rg.join(' / '), JSON.parse(out).narrow.old.rows.length);
