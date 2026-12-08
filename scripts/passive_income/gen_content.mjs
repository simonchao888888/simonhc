// 內容生產系統：由研究資料庫產生各通路「草稿」（不自動發布）。用法：node scripts/passive_income/gen_content.mjs
// 只用資料庫內已查證／已標示假設的內容組稿，不新增任何數字；每份草稿狀態皆為「待審核」。
import fs from 'node:fs';
import { metrics, fmtMoney, fmtPct } from '../../src/lib/pi-calc.mjs';
const root = new URL('../../', import.meta.url);
const E = JSON.parse(fs.readFileSync(new URL('src/data/passive_income/entries.json', root)));
const S = Object.fromEntries(JSON.parse(fs.readFileSync(new URL('src/data/passive_income/sources.json', root))).map((s) => [s.id, s]));
const out = new URL('content/passive-income/drafts/', root); fs.mkdirSync(out, { recursive: true });
const schedule = [];
const start = new Date('2026-12-14T00:00:00+08:00');
E.forEach((e, i) => {
  const m = metrics(e); const sc = e.scenario;
  const key = sc ? `以 ${fmtMoney(sc.capital)} 試算，經濟淨收益率 ${fmtPct(m.yieldEcon)}${m.netAfter != null ? `、稅後每年約 ${fmtMoney(m.netAfter)}` : ''}${sc.anchored ? '' : '（含假設）'}` : '目前缺乏可查證的收益數據，本站不估算';
  const fact = e.facts[0] ? `${e.facts[0].k}：${e.facts[0].v}（${S[e.facts[0].src].title}）` : e.tw;
  const url = `https://simonhc.com/passive-income/${e.id}/`;
  const md = `---
id: ${e.id}
title: ${e.name}：真實淨現金流、稅費與風險
status: 待審核
reviewer: Simon
generated: 2026-12-07
---

> 本檔由研究資料庫自動組稿，只引用資料庫已有的數據；發布前需 Simon 審核文字與數字。

## 研究摘要
${e.summary} ${key}。主要風險：${e.cons.slice(0, 2).join('；')}。

## SEO 網站文章（大綱）
- H1：${e.name}是什麼？台灣真實淨現金流與風險一次看
- 導言：${e.summary}
- H2 運作原理：${e.how}
- H2 台灣現況：${e.tw}
- H2 真實收益試算：${key}
- H2 稅務與法規：${e.tax} ${e.law}
- H2 常見失敗原因：${e.failures.join('；')}
- H2 操作步驟：${e.steps.join(' → ')}
- H2 FAQ（見下）
- 內文連結：${url}

## 30 秒短影音腳本
- 0–3 秒（鉤子）：「${e.name}真的是被動收入嗎？」
- 3–20 秒：${fact}。${key}。
- 20–27 秒：最大風險是「${e.cons[0]}」。
- 27–30 秒：完整試算在 Simon 被動收入研究所。

## 60 秒短影音腳本
- 0–5 秒：「很多人說${e.name}可以躺著賺，我們把稅和成本扣掉算一次。」
- 5–20 秒：運作原理——${e.how}
- 20–35 秒：數據——${fact}；${key}。
- 35–50 秒：三個風險——${e.cons.slice(0, 3).join('、')}。
- 50–60 秒：看懂價差，先算風險。完整研究與試算器：${url}

## Facebook 圖文
${e.name}，到底能不能當被動收入？
✅ ${e.pros[0]}
⚠️ ${e.cons[0]}
📊 ${key}
我們把來源、公式和假設全部公開：${url}
#被動收入 #Simon被動收入研究所 #看懂價差先算風險

## LINE 內容
【被動收入研究】${e.name}
重點：${key}。
最常見的失敗：${e.failures[0]}。
看完整研究 👉 ${url}

## 電子報摘要（Simon 現金流研究週報）
**本週研究：${e.name}**（${e.status}）
${e.summary}
- 重點數字：${key}
- 風險提醒：${e.cons[0]}；${e.failures[0]}
- 用自己的數字算：${url}
（以上為研究初稿，待 Simon 審核後才可寄出）

## FAQ
${e.faq.map(([q, a]) => `- **${q}** ${a}`).join('\n')}

## 教學案例（試算練習）
${sc ? `題目：用 ${fmtMoney(sc.capital)} 投入「${e.name}」，毛收入依據「${sc.grossBasis}」，成本 ${sc.costs.map((c) => `${c.k} ${fmtMoney(c.v)}`).join('、') || '無'}。請算出稅前與稅後淨現金流，再套用壓力情境「${e.stress.label}」。\n解答：稅前 ${fmtMoney(m.netPre)}；壓力情境 ${fmtMoney(m.stressedNet)}；CSI ${m.csi.toFixed(0)}。` : '本模式尚無可查證收益數據，教學案例待訪談資料補齊。'}

## 來源
${[...new Set(e.sources)].map((s) => `- ${S[s].title}：${S[s].url}`).join('\n') || '- 待補'}
`;
  fs.writeFileSync(new URL(`${e.id}.md`, out), md);
  const d = new Date(start.getTime() + Math.floor(i / 3) * 7 * 864e5 + (i % 3) * 2 * 864e5);
  schedule.push({ id: e.id, name: e.name, plannedDate: d.toISOString().slice(0, 10), channels: ['網站', 'FB', 'LINE', '電子報', '短影音30', '短影音60'], status: '待審核' });
});
fs.writeFileSync(new URL('content/passive-income/schedule.json', root), JSON.stringify({ _說明: '每週 3 篇；狀態流程：待審核 → 已審核 → 已排程 → 已發布。未審核不得發布。', items: schedule }, null, 1));
console.log('drafts', E.length);
