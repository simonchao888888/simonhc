import { useState } from 'react';
import { useSeo } from '../lib/router';
import { LogoFull, LogoMark } from '../components/art';
import { Btn, GradeBadge, Notice, PageHead, Panel, Section, StatusPill, Wrap } from '../components/ui';
import { SOURCES, SOURCE_SUPPORT, type SourceType } from '../data/sources';
import { researchStats } from '../data/research-db';
import { CHANGELOG } from '../data/content';
import { GRADE_INFO, type Grade } from '../data/games';
import { ExternalLink } from 'lucide-react';

export function Methodology() {
  useSeo({ title: '研究方法', description: '勝算研究室的研究流程、數學引擎、證據評級、驗證狀態與公開修正制度。', path: '/methodology', breadcrumb: [{ name: '研究方法', path: '/methodology' }] });
  const steps = [
    ['原始資料', '優先取得官方規則文件（司法管轄區公告的 Rules of the Game）、官方會員條款與官方機關公告。'],
    ['AI A／B／C 獨立研究', '多個模型各自研究；不互相參考、不以多數決當成事實。（目前為本地 Demo，未串接 API。）'],
    ['規則正規化', '把每個說法轉成同一格式：地區、規則版本、生效日期、完整結算單位、玩家決策假設、派彩定義、計算分母。'],
    ['獨立數學核算', 'TypeScript BigInt 精確枚舉＋Python Fraction 機率樹兩套獨立實作；大型枚舉（電子撲克、三張撲克 Ante/Play）使用 C 語言求解器，並盡可能以 Python 再算一次。結果必須逐位相同。'],
    ['來源原文核對', '讀取來源原文，記錄「哪一章節寫了什麼」，再與數學引擎比對；只有網址存在不算通過。'],
    ['差異裁定', '一致／版本不同均可能成立／公式或分類錯誤／來源不支持／仍未確認。'],
    ['人工審稿', '確認條件、措辭與限制。本站不冒稱具名審稿或學術背書。'],
    ['正式發布與公開修正', '發布後若發現錯誤，於修正紀錄公開前後差異與原因；重大修正不放在付費牆後。'],
  ];
  return (
    <>
      <PageHead kicker="TRUST" title="研究方法" lead="每一個數字都有依據，每一個結論都有條件，每一份研究都可以被驗證。" crumbs={[{ name: '研究方法', path: '/methodology' }]} />
      <Wrap className="py-10">
        <ol className="grid gap-3 md:grid-cols-2">{steps.map(([t, d], i) => <li key={t} className="flex gap-4 rounded-xl border border-line bg-panel p-5"><span className="num grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold text-gold">{i + 1}</span><div><div className="font-semibold">{t}</div><p className="mt-1 text-sm text-mute">{d}</p></div></li>)}</ol>
      </Wrap>
      <StatsBlock />
      <Section className="border-t border-line" title="研究證據評級" lead="評級代表證據品質，不代表遊戲獲利能力。">
        <div className="grid gap-3 md:grid-cols-5">{(Object.keys(GRADE_INFO) as Grade[]).map((g) => <Panel key={g} className="p-5"><GradeBadge g={g} compact /><p className="mt-3 text-sm">{GRADE_INFO[g].desc}</p></Panel>)}</div>
      </Section>
      <Section className="border-t border-line" title="每筆研究資料的必要欄位">
        <div className="flex flex-wrap gap-2">{['地區', '規則版本', '生效日期', '完整結算單位', '玩家決策假設', '派彩定義', '計算分母', '計算方式', '原始資料來源', '證據評級', '驗證狀態', '查核時間', '修正歷史'].map((f) => <span key={f} className="rounded-md border border-line bg-panel px-3 py-1.5 text-sm">{f}</span>)}</div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Panel className="p-5"><div className="mb-2 font-semibold">數學引擎的保護措施</div><ul className="list-disc space-y-1 pl-5 text-sm text-mute"><li>淨損益扣除全部投入；有派彩 ≠ 有獲利</li><li>不混用初始投入與總投入；追加投入獨立建模</li><li>精確枚舉與模擬估計分開顯示</li><li>保留原始計算精度（分數），最後才轉小數</li><li>蒙地卡羅一律記錄隨機種子與標準誤</li><li>36 項自動化測試（Vitest）＋ 6 項 Python 測試（Pytest），另有 Playwright 端對端測試</li><li>全部已發布結果皆有 Python 第二實作逐位比對；電子撲克由 C 語言求解器獨立計算</li></ul></Panel>
          <Panel className="p-5"><div className="mb-2 font-semibold">我們不做的事</div><ul className="list-disc space-y-1 pl-5 text-sm text-mute"><li>不為湊數量捏造機率、派彩或研究報告</li><li>不把不同遊戲的數字做成投注推薦榜單</li><li>不為依賴決策或派彩表的遊戲（21 點、電子撲克、老虎機）填入通用固定勝率</li><li>不把未來目標冒充現有成果</li></ul></Panel>
        </div>
      </Section>
    </>
  );
}

function StatsBlock() {
  const st = researchStats();
  const items: [string, string, string][] = [
    ['研究主題總數', `${st.topicsTotal}`, `${st.categories} 大分類的研究目錄；目錄存在不代表已完成。`],
    ['完整研究主題', `${st.topicsComplete}`, `狀態為「研究完成」的主題；另有 ${st.topicsPartial} 個部分完成、${st.topicsInProgress} 個研究中、${st.topicsCatalog} 個只在目錄。`],
    ['研究資料筆數', `${st.records}`, `研究終端的每一列：${st.formalRecords} 筆已計算＋${st.unconfirmed} 筆仍未確認。`],
    ['完成全部數學指標', `${st.fullMetrics}`, '淨贏、淨輸、打平、期望值、莊家優勢、RTP、標準差 7 項都有值。'],
    ['僅完成部分指標', `${st.partialMetrics}`, '有部分指標但不完整的資料。'],
    ['雙實作逐位一致', `${st.dualImpl}`, `第二套獨立程式的精確分數完全相同：TypeScript × Python ${st.dualTsPy} 筆、C × Python ${st.dualCPy} 筆。`],
    ['C 語言求解器', `${st.cSolver}`, '以 C 求解器完成大型枚舉的資料筆數（與上一項可重疊）。'],
    ['證據評級 S／A／B／C／D', `${st.grades.S}／${st.grades.A}／${st.grades.B}／${st.grades.C}／${st.grades.D}`, 'D 級即仍未確認的項目。'],
    ['仍未確認', `${st.unconfirmed}`, '缺少規則、來源或模型的項目，不以推測值填補。'],
  ];
  return (
    <Section id="stats" className="border-t border-line" title="統計口徑" lead="首頁、研究終端、研究證據中心與後台都使用同一份統計函式（src/data/research-db.ts 的 researchStats），數字不會各說各話。">
      <div className="overflow-hidden rounded-xl border border-line bg-panel"><table className="stack text-sm"><thead><tr><th>統計項目</th><th className="r">目前數值</th><th>定義</th></tr></thead>
        <tbody>{items.map(([a, b, c]) => <tr key={a}><td data-l="項目" className="font-medium">{a}</td><td data-l="數值" className="r num text-gold">{b}</td><td data-l="定義" className="text-mute">{c}</td></tr>)}</tbody></table></div>
    </Section>
  );
}

export function Sources() {
  useSeo({ title: '原始資料來源', description: '勝算研究室引用的全部原始資料來源、類型、用途、狀態與查核日期。', path: '/sources', breadcrumb: [{ name: '原始資料來源', path: '/sources' }] });
  const [t, setT] = useState<'全部' | SourceType>('全部');
  const types = ['全部', ...new Set(SOURCES.map((s) => s.type))] as ('全部' | SourceType)[];
  const list = SOURCES.filter((s) => t === '全部' || s.type === t);
  return (
    <>
      <PageHead kicker="TRUST" title="原始資料來源" lead={`共 ${SOURCES.length} 筆。「原文支持」欄記錄本站讀取原文後，確認哪一章節支持哪個規則或數字（${Object.keys(SOURCE_SUPPORT).length} 筆）；其餘只確認網址存在，尚未逐段核對。「已被官方來源取代」的第三方文章只保留為歷史紀錄。`} crumbs={[{ name: '原始資料來源', path: '/sources' }]} />
      <Wrap className="py-8">
        <div className="mb-5 flex flex-wrap gap-2">{types.map((x) => <button key={x} onClick={() => setT(x)} className={`min-h-[40px] rounded-full border px-4 text-sm ${t === x ? 'border-gold text-gold' : 'border-line text-mute'}`}>{x}</button>)}</div>
        <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="stack min-w-[860px] text-sm"><thead><tr><th>來源</th><th>類型</th><th>用途</th><th>狀態</th><th>原文支持</th><th>查核</th></tr></thead>
          <tbody>{list.map((s) => <tr key={s.id}><td data-l="來源"><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-blue hover:underline">{s.title}<ExternalLink size={12} /></a><div className="text-xs text-mute">{s.publisher}</div></td><td data-l="類型">{s.type}</td><td data-l="用途" className="text-mute">{s.usedFor}</td><td data-l="狀態"><StatusPill s={s.status} /></td><td data-l="原文支持">{SOURCE_SUPPORT[s.id] ? <><StatusPill s={`原文${SOURCE_SUPPORT[s.id].verdict}`} /><div className="mt-1 text-xs text-mute">{SOURCE_SUPPORT[s.id].locator}</div></> : <span className="text-xs text-mute">尚未逐段核對</span>}</td><td data-l="查核" className="num">{s.accessed}</td></tr>)}</tbody></table></div></div>
        <div className="mt-6"><Notice title="資料引用政策">歡迎研究者、媒體與教育者引用本站資料，請註明「勝算研究室 ODDS INSIGHT」、資料 ID（例如 baccarat-8d-banker）與查核日期，並連結回原始研究頁。</Notice></div>
      </Wrap>
    </>
  );
}

export function Changelog() {
  useSeo({ title: '公開修正紀錄', description: '所有研究數據的修正、規則版本拆分與來源分歧，公開前後差異與原因。', path: '/changelog', breadcrumb: [{ name: '公開修正紀錄', path: '/changelog' }] });
  return (
    <>
      <PageHead kicker="TRUST" title="公開修正紀錄" lead="每次更新都保留原數據、修正數據、修正原因、來源、查核日期與版本。重大修正紀錄永遠不放在付費牆後。" crumbs={[{ name: '公開修正紀錄', path: '/changelog' }]} />
      <Wrap className="max-w-[920px] py-10">
        <ol className="relative border-l border-line pl-6">
          {CHANGELOG.map((c) => (
            <li key={c.scope + c.after} className="mb-8">
              <span className={`absolute -left-[7px] mt-1.5 h-3.5 w-3.5 rounded-full border-2 ${c.severity === '重大' ? 'border-red bg-red' : 'border-gold bg-bg'}`} />
              <div className="flex flex-wrap items-center gap-2 text-sm"><span className="num text-mute">{c.date}</span><span className="num rounded border border-line px-1.5 text-xs">{c.version}</span><StatusPill s={c.severity === '重大' ? '重大修正' : '一般修正'} /><span className="font-semibold">{c.scope}</span></div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2"><div className="rounded-lg border border-line p-3 text-sm"><div className="text-xs text-mute">修正前</div>{c.before}</div><div className="rounded-lg border border-gold/40 p-3 text-sm"><div className="text-xs text-gold">修正後</div>{c.after}</div></div>
              <p className="mt-2 text-sm text-mute">原因：{c.reason}</p>
              {c.sources.length > 0 && <div className="mt-1 text-xs text-mute">來源：{c.sources.map((id) => SOURCES.find((s) => s.id === id)).filter(Boolean).map((s) => <a key={s!.id} href={s!.url} target="_blank" rel="noopener noreferrer" className="mr-3 text-blue hover:underline">{s!.publisher}</a>)}</div>}
            </li>
          ))}
        </ol>
      </Wrap>
    </>
  );
}

export function About() {
  useSeo({ title: '關於勝算研究室與品牌系統', description: '品牌使命、願景、承諾、核心價值與 ODDS INSIGHT 設計系統：Logo、配色與字體。', path: '/about', breadcrumb: [{ name: '關於我們', path: '/about' }] });
  const palette = [['Midnight Navy 深海黑藍', '#080F1C'], ['Research Navy 研究深藍', '#152336'], ['Champagne Gold 香檳金', '#C8AD75'], ['Ivory White 象牙白', '#F5F3EF'], ['Data Blue 數據藍', '#4D8ED8'], ['Analytical Green 理性青綠', '#329D91'], ['Risk Red 風險紅', '#C85D5D'], ['Slate Gray 次要文字', '#94A3B8']];
  const values = [['Mathematics', '數學'], ['Evidence', '證據'], ['Independence', '獨立'], ['Intelligence', '研究'], ['Discipline', '紀律'], ['Education', '教育']];
  const lines = [['ODDS MATH', '勝算數學', '核心研究資料庫'], ['ODDS INTEL', '勝算情報', '全球產業及文化研究'], ['ODDS LAB', '勝算實驗室', '數學工具與數據審核'], ['ODDS TRAVEL', '勝算旅遊', '全球旅遊會員研究'], ['ODDS ACADEMY', '勝算學院', '知識付費教育'], ['ODDS WEEKLY', '勝算週報', '研究媒體與流量入口']];
  return (
    <>
      <PageHead kicker="ABOUT・KNOWLEDGE OVER LUCK." title="看懂勝算，更要看懂風險。" lead="勝算研究室透過數學、統計、公開來源、獨立研究及知識教育，降低博弈市場的資訊不對稱。原品牌 AP04 已全面更名為勝算研究室 ODDS INSIGHT。" crumbs={[{ name: '關於我們', path: '/about' }]} />
      <Wrap className="grid gap-6 py-10 md:grid-cols-3">
        {[['品牌使命', '透過數學、統計、公開來源、獨立研究及知識教育，降低博弈市場的資訊不對稱。'], ['品牌願景', '成為繁體中文市場具有代表性的全球博弈數學與會員經濟研究平台。（目前為發展目標，尚未具備市場證據，不對外宣稱第一。）'], ['品牌承諾', '每一個數字都有依據，每一個結論都有條件，每一份研究都可以被驗證。']].map(([t, d]) => <Panel key={t} className="p-6"><div className="text-sm font-semibold text-gold">{t}</div><p className="mt-2 text-[16px]">{d}</p></Panel>)}
      </Wrap>
      <Section className="border-t border-line" title="核心價值與品牌人格" lead="專業數學研究者、理性分析師、獨立審稿人、全球知識教育者。">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{values.map(([e, z], i) => <Panel key={e} className="p-5"><div className="num text-gold">{String(i + 1).padStart(2, '0')}</div><div className="mt-2 font-[Inter] font-semibold">{e}</div><div className="text-sm text-mute">{z}</div></Panel>)}</div>
      </Section>
      <Section className="border-t border-line" title="Logo 系統" lead="以 O 與 I 的幾何結構為靈感：O 是收在圓中的機率分布曲線，I 是一條數學座標軸。不使用撲克花色、金幣、皇冠或彩金意象。">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Panel className="grid min-h-[180px] place-items-center p-6"><div><LogoFull size={44} /><div className="mt-3 text-center text-xs text-mute">橫式完整 Logo</div></div></Panel>
          <Panel className="grid min-h-[180px] place-items-center p-6"><div><LogoFull stacked size={36} /><div className="mt-3 text-center text-xs text-mute">直式 Logo</div></div></Panel>
          <Panel className="grid min-h-[180px] place-items-center p-6"><div className="text-center"><LogoMark size={88} /><div className="mt-3 text-xs text-mute">OI 品牌圖標</div></div></Panel>
          <div className="grid min-h-[180px] place-items-center rounded-xl p-6" style={{ background: '#080F1C', color: '#F5F3EF' }} data-theme="dark"><div className="text-center"><div className="flex items-center gap-2.5"><svg width="40" height="40" viewBox="0 0 48 48"><circle cx="19" cy="24" r="15" fill="none" stroke="#C8AD75" strokeWidth="3" /><path d="M7.5 29.5 C 12 29.5, 13.5 14, 19 14 S 26 29.5, 30.5 29.5" fill="none" stroke="#F5F3EF" strokeWidth="2.2" strokeLinecap="round" /><rect x="39" y="9" width="3.4" height="30" rx="1.2" fill="#C8AD75" /><rect x="36.5" y="9" width="8.4" height="2.4" rx="1" fill="#C8AD75" /><rect x="36.5" y="36.6" width="8.4" height="2.4" rx="1" fill="#C8AD75" /></svg><div className="text-left leading-none"><div className="text-[17px] font-bold">勝算研究室</div><div className="mt-1 text-[10px] font-semibold tracking-[0.26em]" style={{ color: '#C8AD75' }}>ODDS INSIGHT</div></div></div><div className="mt-3 text-xs" style={{ color: '#94A3B8' }}>深色版本</div></div></div>
          <div className="grid min-h-[180px] place-items-center rounded-xl border border-line p-6" style={{ background: '#F5F3EF', color: '#0B1424' }}><div className="text-center"><div className="flex items-center gap-2.5"><svg width="40" height="40" viewBox="0 0 48 48"><circle cx="19" cy="24" r="15" fill="none" stroke="#8A6A2C" strokeWidth="3" /><path d="M7.5 29.5 C 12 29.5, 13.5 14, 19 14 S 26 29.5, 30.5 29.5" fill="none" stroke="#0B1424" strokeWidth="2.2" strokeLinecap="round" /><rect x="39" y="9" width="3.4" height="30" rx="1.2" fill="#8A6A2C" /><rect x="36.5" y="9" width="8.4" height="2.4" rx="1" fill="#8A6A2C" /><rect x="36.5" y="36.6" width="8.4" height="2.4" rx="1" fill="#8A6A2C" /></svg><div className="text-left leading-none"><div className="text-[17px] font-bold">勝算研究室</div><div className="mt-1 text-[10px] font-semibold tracking-[0.26em]" style={{ color: '#8A6A2C' }}>ODDS INSIGHT</div></div></div><div className="mt-3 text-xs" style={{ color: '#566174' }}>淺色版本</div></div></div>
          <Panel className="grid min-h-[180px] place-items-center p-6"><div className="flex items-end gap-6"><div className="text-center"><div className="grid h-24 w-24 place-items-center rounded-full" style={{ background: '#152336' }}><LogoMark size={60} /></div><div className="mt-2 text-xs text-mute">社群頭像</div></div><div className="text-center"><div className="grid h-8 w-8 place-items-center rounded-md" style={{ background: '#080F1C' }}><LogoMark size={24} /></div><div className="mt-2 text-xs text-mute">Favicon</div></div></div></Panel>
        </div>
      </Section>
      <Section className="border-t border-line" title="配色與字體">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{palette.map(([n, h]) => <div key={h} className="overflow-hidden rounded-xl border border-line"><div className="h-20" style={{ background: h }} /><div className="bg-panel p-3"><div className="text-sm">{n}</div><div className="num text-xs text-mute">{h}</div></div></div>)}</div>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <Panel className="p-5"><div className="text-xs text-mute">中文</div><div className="mt-1 text-2xl font-bold" style={{ fontFamily: "'Noto Sans TC'" }}>Noto Sans TC 勝算研究室</div></Panel>
          <Panel className="p-5"><div className="text-xs text-mute">英文</div><div className="mt-1 font-[Inter] text-2xl font-semibold">Inter — Odds Insight</div></Panel>
          <Panel className="p-5"><div className="text-xs text-mute">數據</div><div className="mt-1 font-mono text-2xl">IBM Plex Mono 1.0579%</div></Panel>
        </div>
        <p className="mt-4 text-xs text-mute">圖表系列色經 CVD（色覺差異）驗證器檢查：深色 #5B9BE6 / #C9902C / #2FB5A4 / #A97FE0，淺色 #2F6FBF / #B07D1F / #00897B / #7B55B5。風險紅只用於風險，不作為一般資料系列；深色底上的風險紅文字使用提亮版 #D66A6A，以符合 WCAG AA 對比。</p>
      </Section>
      <Section className="border-t border-line" title="母品牌與六大產品線">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{lines.map(([e, z, d]) => <Panel key={e} className="p-5"><div className="font-[Inter] text-xs font-semibold tracking-[0.2em] text-gold">{e}</div><div className="mt-1 text-lg font-bold">{z}</div><div className="text-sm text-mute">{d}</div></Panel>)}</div>
      </Section>
    </>
  );
}

export function Responsible() {
  useSeo({ title: '責任遊戲', description: '風險揭露、自我檢查與求助資源。勝算研究室不提供真實金錢博弈。', path: '/responsible-gaming', breadcrumb: [{ name: '責任遊戲', path: '/responsible-gaming' }] });
  const checks = ['花在博弈上的時間或金錢超出原本的計畫', '為了贏回輸掉的錢而繼續下注', '對家人或朋友隱瞞博弈行為', '借錢或動用生活必要開支參與博弈', '停止時感到煩躁或不安'];
  const [c, setC] = useState<boolean[]>(checks.map(() => false));
  const n = c.filter(Boolean).length;
  return (
    <>
      <PageHead kicker="RESPONSIBLE GAMING" title="責任遊戲" lead="本站是成人數學教育與研究平台，不提供真實金錢博弈。所有研究都指向同一個結論：長期而言，負期望值的玩法不會因為任何方法而變成穩定獲利。" crumbs={[{ name: '責任遊戲', path: '/responsible-gaming' }]} />
      <Wrap className="grid gap-8 py-10 lg:grid-cols-2">
        <div className="space-y-4">
          <Panel className="p-6"><h2 className="text-xl font-bold">需要聊聊嗎？</h2><p className="mt-2">衛生福利部安心專線：<span className="num text-[26px] font-semibold text-gold">1925</span></p><p className="text-sm text-mute">24 小時、全年無休、免付費心理諮詢。以市話或手機直接撥打。若遇緊急危險，請撥 110 或 119。</p><a href="https://mohw.gov.tw/cp-16-50587-1.html" target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-blue hover:underline">衛福部公告<ExternalLink size={12} /></a></Panel>
          <Panel className="p-6"><h2 className="text-xl font-bold">風險揭露</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-[15px]"><li>博弈不是投資、被動收入或穩定獲利來源。</li><li>本站任何數據都不構成投注建議。</li><li>短期贏錢通常是波動，不是能力。</li><li>任何「必勝」「穩賺」「零風險」說法都缺乏數學依據。</li></ul></Panel>
        </div>
        <Panel className="p-6"><h2 className="text-xl font-bold">自我檢查（不保存、不上傳）</h2><p className="mt-1 text-sm text-mute">過去 12 個月，是否有以下情況？這不是診斷工具。</p>
          <div className="mt-4 space-y-2">{checks.map((q, i) => <label key={q} className="flex min-h-[44px] items-center gap-3 rounded-lg border border-line px-3"><input type="checkbox" checked={c[i]} onChange={(e) => setC(c.map((x, j) => (j === i ? e.target.checked : x)))} /><span className="text-[15px]">{q}</span></label>)}</div>
          {n > 0 && <div className="mt-4"><Notice tone="warn">你勾選了 {n} 項。可以考慮和信任的人聊聊，或撥打 1925 與專業人員談談。</Notice></div>}
        </Panel>
      </Wrap>
    </>
  );
}

export function Legal() {
  useSeo({ title: '法律及利益揭露', description: '服務條款、隱私權政策、利益衝突揭露、研究修正政策、資料引用政策與台灣適用法律說明。', path: '/legal', breadcrumb: [{ name: '法律及利益揭露', path: '/legal' }] });
  const items: [string, string[]][] = [
    ['網站定位', ['本站為成人數學教育及研究平台。', '不提供真實金錢博弈、儲值提款、代客投注、賭場開戶導流、設備漏洞利用及保證獲利方法。', '所有知識教育內容不將博弈描述成可靠的投資、被動收入或穩定獲利來源。']],
    ['利益衝突揭露', ['本站目前沒有任何賭場、博弈營運商或會員計畫的合作、贊助或導流佣金。', '本站不設計娛樂城代理、依玩家投注量分潤或任何博弈導流的營收模式。', '未來若有任何商業合作，將在相關頁面與本頁同步揭露。']],
    ['台灣適用法律及地區差異', ['台灣對賭博行為設有刑事規範，合法形式以依法發行的公益彩券與運動彩券為主；離島觀光賭場依《離島建設條例》須經地方公投，且相關管理法律尚未完成立法。', '以上為一般性說明，條文以全國法規資料庫最新版本為準；本站逐條核對中。', '其他國家與地區的規定差異見「全球文化研究」。']],
    ['隱私權政策（Demo）', ['Demo 版本不設伺服器端帳號，模擬登入、收藏、學習進度與電子報 Email 只保存在你的瀏覽器 localStorage。', '你可以在個人研究中心一鍵清除，或清除瀏覽器網站資料。', '正式營運前將另行公告完整隱私權政策。']],
    ['服務條款', ['本站內容僅供教育與研究用途，不構成法律、財務或投注建議。', '數據可能因規則版本、地區與時間而不同，請以官方規則為準。']],
    ['研究修正政策', ['發現錯誤時，於「公開修正紀錄」記錄修正前後差異、原因與日期。', '重大修正不放在付費牆後。']],
    ['資料引用政策', ['歡迎引用；請註明來源、資料 ID 與查核日期，並連結回原始研究頁。']],
    ['正式營運前', ['正式營運及收費前，應完成台灣法律專業審查。', '本站不冒稱法律認證、學術背書、官方合作或具名人工審稿。']],
  ];
  return (
    <>
      <PageHead kicker="LEGAL" title="法律及利益揭露" lead="以下內容為 Demo 版本的說明，正式營運前須經台灣法律專業審查。本站不是法律顧問。" crumbs={[{ name: '法律及利益揭露', path: '/legal' }]} />
      <Wrap className="grid gap-4 py-10 md:grid-cols-2">{items.map(([t, ps]) => <Panel key={t} className="p-6"><h2 className="text-lg font-bold">{t}</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] text-mute">{ps.map((p) => <li key={p}>{p}</li>)}</ul></Panel>)}</Wrap>
      <Wrap className="pb-10"><Btn variant="ghost" to="/responsible-gaming">責任遊戲與求助資源</Btn></Wrap>
    </>
  );
}
