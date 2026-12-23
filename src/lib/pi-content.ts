// V6 內容行銷引擎：由研究資料庫自動產生社群與電子報「草稿」（規則樣板，不呼叫付費 AI API）。
// 所有輸出皆標示為草稿；必須經 Simon 審核後才可發布，系統不會自動發文。
import { fmtMoney, fmtPct, perMillion } from './pi-calc.mjs';

const pct = (v: number | null | undefined) => (v == null ? '不適用（主要投入不是本金）' : fmtPct(v));

export function drafts(e: any, m: any, src: Record<string, any>) {
  const pm = perMillion(e, m);
  const sc = e.scenario;
  const keyFacts = (e.facts || []).filter((f: any) => ['A', 'B'].includes(src[f.src]?.grade)).slice(0, 3);
  const risk = [e.cons?.[0], e.failures?.[0]].filter(Boolean);
  const url = `https://simonhc.com/passive-income/${e.id}/`;
  const net = m.netAfter ?? m.netPre;
  const hook = pm ? `每 100 萬元本金，一年大約拿回 ${fmtMoney(pm.year)}（${pm.afterTax ? '稅後' : '稅前'}）。` : '收益數據還不足，我們先不估算。';
  const facebook = [
    `【${e.name}：真的是被動收入嗎？】`,
    '',
    hook,
    sc ? `以 ${fmtMoney(sc.capital)} 試算，${m.netAfter != null ? '稅後' : '稅前'}淨現金流 ${fmtMoney(net)}／年，扣本金回收後經濟淨收益率 ${pct(m.yieldEcon)}。` : '',
    `每月要花約 ${e.monthlyHours} 小時；最大風險：${risk[0] ?? '待查證'}。`,
    '',
    '查證數據：',
    ...keyFacts.map((f: any) => `・${f.k}：${f.v}（${src[f.src].title}，${f.date}）`),
    '',
    '看懂價差，先算風險。完整試算與來源 👉 ' + url,
    '#被動收入 #現金流 #Simon被動收入研究所',
  ].filter((x) => x !== '').join('\n');
  const video = [
    { t: '0–5 秒', v: `畫面：${e.name}情境圖`, s: `很多人說「${e.name}」是被動收入，真的嗎？` },
    { t: '5–20 秒', v: '畫面：資金流向圖（研究頁收入流程）', s: `${e.income}。${hook}` },
    { t: '20–35 秒', v: '畫面：成本拆解與瀑布圖', s: sc ? `扣掉成本、稅與本金回收後，經濟淨收益率約 ${pct(m.yieldEcon)}。` : '目前缺少可信的收益數據，研究所先不估算。' },
    { t: '35–50 秒', v: '畫面：風險清單', s: `要注意：${risk.join('；') || '待查證'}。` },
    { t: '50–60 秒', v: '畫面：網址與 Simon', s: '看懂價差，先算風險。完整數據在 Simon 被動收入研究所。' },
  ];
  const newsletter = `${e.name}｜${e.summary} ${hook} 每月管理約 ${e.monthlyHours} 小時，本金風險 ${e.principalRisk}／5。資料查證至 ${e.verified}。`;
  const seo = { title: `${e.name}：真實淨現金流、稅費與風險（${(e.verified || '').slice(0, 4)}）`, description: `${e.name}一年能賺多少？${hook}含成本、稅務、壓力測試與 ${keyFacts.length} 筆查證來源。`.slice(0, 155) };
  const card = { title: e.name, big: pm ? fmtMoney(pm.month) : '待查證', bigLabel: pm ? '每 100 萬元本金／每月' : '收益數據不足', lines: [`經濟淨收益率 ${pct(m.yieldEcon)}`, `每月管理 ${e.monthlyHours} 小時`, `本金風險 ${e.principalRisk}／5`], foot: `來源 ${keyFacts.length} 筆・查證至 ${e.verified}` };
  return { facebook, video, newsletter, seo, card, url, ready: !!sc?.anchored && keyFacts.length > 0 };
}

/** 研究重點圖卡（1080×1350 SVG），可另存為圖片後人工檢查再發布 */
export function cardSvg(c: ReturnType<typeof drafts>['card']) {
  const esc = (s: string) => String(s).replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]!));
  return `<svg viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(c.title)} 研究重點圖卡" font-family="'Noto Sans TC',sans-serif">
<rect width="1080" height="1350" fill="#F7F7F2"/><rect width="1080" height="210" fill="#102C40"/>
<text x="70" y="95" font-size="34" fill="#B99B60" letter-spacing="4">SIMON 被動收入研究所</text><text x="70" y="160" font-size="56" font-weight="700" fill="#fff">${esc(c.title)}</text>
<text x="70" y="380" font-size="40" fill="#5D6C75">${esc(c.bigLabel)}</text><text x="70" y="520" font-size="140" font-weight="700" fill="#102C40">${esc(c.big)}</text>
<line x1="70" x2="1010" y1="600" y2="600" stroke="#B99B60" stroke-width="4"/>
${c.lines.map((l, i) => `<text x="70" y="${720 + i * 110}" font-size="52" fill="#172B3A">${esc(l)}</text>`).join('')}
<text x="70" y="1180" font-size="34" fill="#5D6C75">${esc(c.foot)}</text><text x="70" y="1260" font-size="36" font-weight="700" fill="#B54848">看懂價差，先算風險。・草稿待審核</text></svg>`;
}
