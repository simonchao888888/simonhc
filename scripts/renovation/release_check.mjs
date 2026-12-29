// 老屋價值再造發布閘門檢查：node scripts/renovation/release_check.mjs
// 全部通過才回傳 0。前台是否輸出由 src/lib/renovation.ts 用相同條件決定，這支只負責列出缺什麼。
import { readFileSync, existsSync } from 'node:fs';
const J = (p) => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8')), s = J('src/data/renovation/site.json'), c = J('src/data/renovation/cases.json').filter((x) => x.status === 'published'), toml = readFileSync(new URL('../../finance-lab/worker/wrangler.toml', import.meta.url), 'utf8').split('[env.dev]')[0];
const file = (p) => !!p && existsSync(new URL('../../public' + p, import.meta.url)), sv = s.service;
const facts = {
  hero: [!!s.hero.src && [640, 1280, 1920].every((w) => file(`${s.hero.src}-${w}.webp`)), 'hero 圖檔存在'],
  cases: [c.length >= s.cases_min || !!s.cases_waiver, `已發布 ${c.length} 件，門檻 ${s.cases_min} 件`],
  founder: [file('/founder.jpg'), 'founder.jpg 存在'], service: [!!(sv.area && sv.fee && sv.reply && sv.partners), '區域、收費、回覆時間、合作方都有內容'],
  contact: [/RENOVATION_LEADS = "on"/.test(toml), 'wrangler.toml 的 RENOVATION_LEADS 為 on'],
  privacy: [!!s.privacy.retention_months && toml.includes(`RENOVATION_RETENTION_MONTHS = "${s.privacy.retention_months}"`), '保存期已填，且與 Worker 設定相同'],
  guide: [!!s.guide_reviewer, '核對者已填'], approval: [s.release === 'live', 'release 為 live'],
};
const missing = c.flatMap((x) => [...x.before_images, ...x.after_images]).filter((i) => ![640, 1280].every((w) => file(`${i.src}-${w}.webp`)));
let bad = missing.length; for (const [k, g] of Object.entries(s.gates)) { const [ok, t] = facts[k], pass = ok && g.ok === true; if (!pass) bad++; console.log(`${pass ? '通過' : '未過'}  ${k.padEnd(9)}${g.need}\n        檢查：${t} → ${ok ? '是' : '否'}；Simon 核准 → ${g.ok ? '是' : '否'}`); }
if (missing.length) console.log('案例缺圖檔：', missing.map((i) => i.src).join('、'));
console.log(bad ? `\n尚有 ${bad} 項未過：正式建置不會輸出 /renovation/ 前台頁面。` : '\n全部通過，可以正式發布。'); process.exit(bad ? 1 : 0);
