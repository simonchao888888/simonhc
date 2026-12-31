// 老屋價值再造發布閘門檢查：node scripts/renovation/release_check.mjs
// 沒有「未過」才回傳 0。前台是否輸出由 src/lib/renovation.ts 用相同條件決定，這支只負責列出缺什麼。
// 「先上線」＝還沒完成，但 Simon 指示先上線（waived 寫明日期和前台怎麼標示）；服務條件、個資、收件測試、核准不能這樣處理。
import { readFileSync, existsSync } from 'node:fs';
const J = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8')), s = J('src/data/renovation/site.json'), X = existsSync(new URL('../../src/data/renovation/content.json', import.meta.url)) ? J('src/data/renovation/content.json') : { cases: [], settings: {} }, c = X.cases, toml = readFileSync(new URL('../../finance-lab/worker/wrangler.toml', import.meta.url), 'utf8').split('[env.dev]')[0];
const file = (p) => !!p && existsSync(new URL('../../public' + p, import.meta.url)), sv = s.service;
const facts = {
  hero: [c.length > 0, '有已發布的案例可以當首圖'],
  cases: [c.length >= s.cases_min, `已發布 ${c.length} 件，門檻 ${s.cases_min} 件`],
  founder: [file('/founder.jpg'), 'founder.jpg 存在'], service: [!!(sv.area && sv.fee && sv.reply && sv.partners), '區域、收費、回覆時間、合作方都有內容'],
  contact: [/RENOVATION_LEADS = "on"/.test(toml), 'wrangler.toml 的 RENOVATION_LEADS 為 on'],
  privacy: [!!s.privacy.retention_months && toml.includes(`RENOVATION_RETENTION_MONTHS = "${s.privacy.retention_months}"`), '保存期已填，且與 Worker 設定相同'],
  guide: [!!(s.guide_reviewer || X.settings?.reviewer), '核對者已填'], approval: [s.release === 'live', 'release 為 live'],
};
const missing = c.flatMap((x) => x.photos).filter((i) => !file(`/renovation/photos/${i.id}-640.webp`));
for (const [k, g] of Object.entries(s.b6 || {})) if (g.need) console.log(`B6.0 上線阻擋 ${k}：${(k === 'line' ? s.line_id || X?.settings?.line_id : g.done) ? '完成' : g.waived ? `先上線（${g.waived}）` : '還沒完成'}　${g.need}`);
let bad = missing.length, wait = 0; for (const [k, g] of Object.entries(s.gates)) { const [ok, t] = facts[k], pass = ok && g.ok === true, soft = !pass && !!g.waived && ['hero', 'cases', 'guide'].includes(k); if (soft) wait++; else if (!pass) bad++; console.log(`${pass ? '通過' : soft ? '先上線' : '未過'}  ${k.padEnd(9)}${g.need}\n        檢查：${t} → ${ok ? '是' : '否'}${g.waived && !pass ? `\n        ${g.waived}` : ''}`); }
if (missing.length) console.log('案例缺圖檔：', missing.map((i) => i.id).join('、'));
console.log(bad ? `\n尚有 ${bad} 項未過：正式建置不會輸出 /renovation/ 前台頁面。` : `\n可以正式發布${wait ? `；${wait} 項先上線，之後要補` : ''}。`); process.exit(bad ? 1 : 0);
