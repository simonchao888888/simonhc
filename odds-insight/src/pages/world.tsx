// ODDS INTEL（全球情報、全球文化）與 ODDS TRAVEL（旅遊、會員經濟、酒店、郵輪、航空、成本）
import { useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { Paper, TravelCost as TravelCostFig } from '../components/learn';
import { Art } from '../components/art';
import { Btn, Notice, PageHead, Panel, Section, SourceLinks, StatusPill, Tabs, Wrap } from '../components/ui';
import { ToolShell, toolById } from '../components/tools';
import { LOYALTY, REGIONS, type LoyaltyProgram, type LoyaltyField } from '../data/content';
import { sourceById } from '../data/sources';
import { ArrowRight } from 'lucide-react';

export function Intelligence() {
  useSeo({ title: '全球博弈情報', description: '全球監管機關、法律制度、產業商業模式與消費者保護，附查核狀態與日期。', path: '/intelligence', breadcrumb: [{ name: '全球博弈情報', path: '/intelligence' }] });
  const checked = REGIONS.filter((r) => r.check === '已查核').length;
  return (
    <>
      <PageHead kicker="ODDS INTEL・勝算情報" title="全球博弈情報" lead="法律及監管資訊必須核對最新官方版本。凡未完成核對的項目，一律標示「待查核」。" crumbs={[{ name: '全球博弈情報', path: '/intelligence' }]}>
        <div className="mt-5 flex flex-wrap gap-3 text-sm"><StatusPill s={`${checked} 個地區已查核`} /><StatusPill s={`${REGIONS.length - checked} 個地區待查核`} /></div>
      </PageHead>
      <Wrap className="py-10">
        <h2 className="mb-4 text-2xl font-bold">監管機關一覽</h2>
        <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="stack min-w-[760px] text-sm"><thead><tr><th>地區</th><th>監管機關</th><th>說明</th><th>狀態</th><th>來源</th></tr></thead>
          <tbody>{REGIONS.flatMap((r) => r.regulators.map((g) => (
            <tr key={r.id + g.name}><td data-l="地區" className="font-medium">{r.zh}</td><td data-l="監管機關">{g.name}</td><td data-l="說明" className="text-mute">{g.note}</td><td data-l="狀態"><StatusPill s={g.source ? '已查核' : '待查核'} /></td><td data-l="來源">{g.source ? <a href={sourceById(g.source)?.url} target="_blank" rel="noopener noreferrer" className="text-blue hover:underline">{sourceById(g.source)?.publisher}</a> : '—'}</td></tr>
          )))}</tbody></table></div></div>
        <h2 className="mb-4 mt-12 text-2xl font-bold">產業與商業模式</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[['綜合度假村', '住宿、會展、餐飲、娛樂與博弈收入並存；會員計畫連結各項消費。', 'hotel'], ['郵輪娛樂場', '船上娛樂會員與船艙優惠連動；船艙優惠的稅金與服務費通常另計（待逐項核對）。', 'cruise'], ['公益與運動彩券', '盈餘依法用於公益用途；獎金分配規則決定總返還率。', 'lottery']].map(([t, d, k]) => <Panel key={t} className="overflow-hidden"><Art k={k as 'hotel'} label={t} className="aspect-[16/9]" /><div className="p-4"><div className="font-semibold">{t}</div><p className="mt-1 text-sm text-mute">{d}</p></div></Panel>)}
        </div>
        <div className="mt-10"><Btn to="/global">依地區閱讀全球文化研究<ArrowRight size={16} /></Btn></div>
      </Wrap>
    </>
  );
}

export function Global() {
  useSeo({ title: '全球文化研究', description: '美國、英國、歐洲、澳門、新加坡、日本、韓國與菲律賓、台灣及國際郵輪的地理、歷史、法律、監管、遊戲與消費者保護。', path: '/global', breadcrumb: [{ name: '全球文化研究', path: '/global' }] });
  const [id, setId] = useState(REGIONS[0].id);
  const r = REGIONS.find((x) => x.id === id)!;
  return (
    <>
      <PageHead kicker="ODDS INTEL" title="全球文化研究" lead="不把規則相似的遊戲視為完全相同。每個地區包含地理、歷史、法律、監管機關、遊戲、商業模式、消費者保護、官方資料與查核日期。" crumbs={[{ name: '全球文化研究', path: '/global' }]} />
      <Wrap className="py-8">
        <Tabs label="地區" value={id} onChange={setId} items={REGIONS.map((x) => ({ id: x.id, label: x.zh }))} />
        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div><Art k={r.art} label={`${r.zh}地區圖`} className="aspect-[16/11] rounded-xl border border-line" /><div className="mt-3 flex items-center gap-3"><StatusPill s={r.check} /><span className="text-sm text-mute">資料查核日期 <span className="num">{r.checked}</span></span></div></div>
          <div>
            <h2 className="text-[30px] font-bold">{r.zh} <span className="font-[Inter] text-base font-normal text-mute">{r.en}</span></h2>
            <dl className="mt-5 space-y-4">{[['地理介紹', r.geo], ['歷史發展', r.history], ['法律制度', r.legal], ['遊戲分類', r.games], ['產業商業模式', r.model], ['消費者保護', r.protection]].map(([k, v]) => <div key={k} className="grid gap-1 border-b border-line pb-4 sm:grid-cols-[8rem_minmax(0,1fr)]"><dt className="text-sm font-semibold text-gold">{k}</dt><dd className="m-0">{v}</dd></div>)}
              <div className="grid gap-1 sm:grid-cols-[8rem_minmax(0,1fr)]"><dt className="text-sm font-semibold text-gold">監管機關</dt><dd className="m-0"><ul className="space-y-1">{r.regulators.map((g) => <li key={g.name}><b>{g.name}</b> <span className="text-sm text-mute">— {g.note}</span></li>)}</ul></dd></div>
            </dl>
            <div className="mt-6"><div className="mb-2 text-sm font-semibold">官方資料與來源</div><SourceLinks ids={r.sources} /></div>
          </div>
        </div>
      </Wrap>
    </>
  );
}

/* ---------------------------------- travel ---------------------------------- */
export function Travel() {
  useSeo({ title: '勝算旅遊 ODDS TRAVEL', description: '全球酒店、郵輪、航空與消費點數會員研究，以及真實旅遊成本核算。', path: '/travel', breadcrumb: [{ name: '勝算旅遊', path: '/travel' }] });
  return (
    <>
      <PageHead kicker="ODDS TRAVEL・勝算旅遊" title="全球旅遊會員及消費回饋研究" lead="研究會員制度的官方條款，計算優惠的真實成本。所有制度區分國家、地區、適用資格與版本。" crumbs={[{ name: '勝算旅遊', path: '/travel' }]} />
      <Wrap className="py-10">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[['/travel/hotels', '酒店會員', 'hotel', LOYALTY.filter((l) => l.type === '酒店').length], ['/travel/cruises', '郵輪會員', 'cruise', LOYALTY.filter((l) => l.type === '郵輪娛樂場').length], ['/travel/airlines', '航空哩程', 'airline', LOYALTY.filter((l) => l.type === '航空' || l.type === '信用卡').length], ['/travel/cost', '旅遊成本分析', 'ledger', 1]].map(([to, t, k, n]) => (
            <Link key={to as string} to={to as string} className="group overflow-hidden rounded-xl border border-line bg-panel hover:border-gold"><Art k={k as 'hotel'} label={t as string} className="aspect-[16/10]" /><div className="p-4"><div className="text-lg font-semibold group-hover:text-gold">{t}</div><div className="text-sm text-mute">{to === '/travel/cost' ? '真實成本核算器' : `${n} 個研究項目`}</div></div></Link>
          ))}
        </div>
        <Section className="!px-0" title="旅遊省錢專區（完全不涉及博弈）" lead="一般人最用得到的旅遊點數知識：先算價值、注意效期、只算原本就會買的東西。">
          <div className="grid gap-4 md:grid-cols-3">
            {[['先決定行程，再看點數', '點數與優惠應該服務原本的旅行計畫；為了優惠改變行程，常會產生額外成本。'], ['看「每點價值」而不是點數多寡', '把兌換的現金價格（扣除稅費）除以所需點數，才能比較不同兌換方式。'], ['效期與活動規則', '多數酒店點數在無活動一段期間後到期；實際規則以官方條款為準。'], ['信用卡回饋看上限與通路', '表面回饋率之外，還要看回饋上限、指定通路、年費與兌換比例。'], ['稅金、服務費與燃油附加費', '「免費」兌換常需另付稅費；比較時一律含稅。'], ['把時間成本算進去', '轉機、繞路與額外住宿的時間也是成本。']].map(([t, d]) => <Panel key={t} className="p-5"><div className="font-semibold">{t}</div><p className="mt-1 text-sm text-mute">{d}</p></Panel>)}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Panel className="p-5"><div className="font-semibold">點數會過期：兩家已查核官方條款</div><p className="mt-1 text-sm text-mute">Hilton Honors（條款 General 第 17 條）與 Marriott Bonvoy（條款 Section 1.4）都規定：連續 24 個月沒有符合資格的活動，點數會被沒收。只是把點數轉送給別人，Marriott 不算活動。</p><Link to="/loyalty" className="mt-2 inline-block text-sm text-gold underline underline-offset-2">看會員資料卡與官方來源</Link></Panel>
            <Panel className="p-5"><div className="font-semibold">一個簡單公式：每點值多少錢？</div><p className="formula mt-2 text-[13px]">每點價值 =（兌換的現金價格 − 需另付的稅費）÷ 所需點數</p><p className="mt-2 text-sm text-mute">例：現金價 6,000 元的房間，兌換要 30,000 點、另付 600 元稅費，每點約 (6,000 − 600) ÷ 30,000 = 0.18 元。用同樣方法比較不同兌換方式。</p></Panel>
          </div>
        </Section>
        <Btn to="/loyalty">全球會員經濟資料庫<ArrowRight size={16} /></Btn>
      </Wrap>
    </>
  );
}

/** 官方會員制度研究資料卡：固定五個欄位（福利、資格、條款、效期、額外費用）＋其他已查核欄位；沒有資料就標示待查核。 */
function cardRows(p: LoyaltyProgram): LoyaltyField[] {
  const find = (keys: string[]) => p.fields.find((f) => keys.some((k) => f.label.includes(k)));
  const pick = (label: string, keys: string[]): LoyaltyField => { const f = find(keys); return f ? { ...f, label } : { label, value: '尚未逐項核對官方條款原文', check: '待查核' }; };
  const std = [pick('福利', ['回饋', '權益', '等級', '入會優惠']), pick('資格', ['資格', '年齡']), pick('條款', ['條款', '名稱', '互惠']), pick('效期', ['效期', '期限', '期間']), pick('額外費用', ['稅', '費', '船艙'])];
  const used = new Set(std.map((x) => x.value));
  return [...std, ...p.fields.filter((f) => !used.has(f.value))];
}

function ProgramCard({ p }: { p: LoyaltyProgram }) {
  const counts = { '已查核': 0, '來源分歧': 0, '待查核': 0 };
  p.fields.forEach((f) => counts[f.check]++);
  return (
    <Panel className="overflow-hidden">
      <div className="grid sm:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
        <Art k={p.art} label={`${p.name}主題圖`} className="aspect-[16/10] sm:aspect-auto sm:h-full" />
        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2"><h3 className="text-xl font-bold">{p.name}</h3><StatusPill s={p.type} />{p.gaming ? <StatusPill s="含博弈消費" /> : <StatusPill s="非博弈" />}</div>
          <div className="mt-1 text-sm text-mute">{p.operator}・{p.region}・查核 <span className="num">{p.checked}</span></div>
          <p className="mt-3 text-[15px]">{p.intro}{p.scenario && <span className="mt-2 block rounded-lg bg-bg2 px-3 py-2 text-[14.5px] text-ink"><b className="text-gold">生活情境：</b>{p.scenario}</span>}</p>
          <dl className="mt-4 space-y-2 text-sm">{cardRows(p).map((f) => <div key={f.label} className="grid gap-1 border-t border-line pt-2 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto]"><dt className="text-mute">{f.label}</dt><dd className="m-0">{f.value}</dd><StatusPill s={f.check} /></div>)}</dl>
          <div className="mt-4 text-xs text-mute">已查核 {counts['已查核']}・來源分歧 {counts['來源分歧']}・待查核 {counts['待查核']}</div>
          <div className="mt-3"><SourceLinks ids={p.sources} /></div>
        </div>
      </div>
    </Panel>
  );
}

const STANDARD_FIELDS = ['品牌介紹', '官方條款', '會員資格', '回饋種類', '酒店相關權益', '餐飲相關權益', '交通相關權益', '郵輪相關權益', '一般消費回饋', '點數有效期限', '兌換限制', '個人化優惠限制', '稅金及服務費', '官方來源', '最近查核日期'];

export function Loyalty({ filter, title, path }: { filter?: LoyaltyProgram['type'][]; title?: string; path?: string }) {
  const pth = path ?? '/loyalty';
  useSeo({ title: title ?? '全球會員經濟', description: '賭場度假村、郵輪、酒店、航空與信用卡會員制度研究，逐欄標示已查核、來源分歧或待查核。', path: pth, breadcrumb: [{ name: '勝算旅遊', path: '/travel' }, { name: title ?? '全球會員經濟', path: pth }] });
  const [t, setT] = useState<string>('all');
  const BUCKETS = ['美國', '澳門', '新加坡', '歐洲', '日本', '國際郵輪', '一般酒店', '航空及信用卡'] as const;
  const base = LOYALTY.filter((l) => !filter || filter.includes(l.type));
  const list = base.filter((l) => t === 'all' || l.bucket === t);
  const types: readonly string[] = filter ? [] : BUCKETS;
  return (
    <>
      <PageHead kicker="ODDS TRAVEL" title={title ?? '全球會員經濟'} lead="先從生活情境看懂會員制度，再看官方條款。每一個欄位都標示查核狀態，實際以官方條款為準。" crumbs={[{ name: '勝算旅遊', path: '/travel' }, { name: title ?? '全球會員經濟', path: pth }]} />
      <Wrap className="py-8">
        {!filter && <section className="mb-8 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
          <Paper><h2 className="text-[22px] font-bold">一句話：免費住宿不等於免費旅遊。</h2><p className="mt-2">假設你拿到價值 5,000 元的免費住宿，但為此已經發生 8,000 元的博弈損失，另外支付 1,000 元費用。與原本直接購買住宿相比，實際上多支出了 4,000 元。</p><p>賭場會員回饋通常依你預期會輸的金額計算，所以它不是穩定的免費旅遊，也不是獲利方法。一般酒店、航空與信用卡會員則不涉及博弈，下方分開列出。</p><Btn className="mt-2" to="/lab/travel-cost">用自己的數字算算看<ArrowRight size={16} /></Btn></Paper>
          <TravelCostFig title="「免費」住宿的完整帳本" items={[{ label: '省下的住宿費', amount: -5000 }, { label: '博弈損失', amount: 8000 }, { label: '其他費用', amount: 1000 }]} />
        </section>}
        {types.length > 1 && <div className="mb-6"><Tabs label="地區" value={t} onChange={setT} items={[{ id: 'all', label: `全部 ${base.length}` }, ...types.map((x) => ({ id: x, label: `${x} ${base.filter((l) => l.bucket === x).length}` }))]} /></div>}
        {t === '歐洲' && <div className="mb-5"><Notice title="歐洲：研究中">歐洲賭場多為各國國營或特許經營，會員制度以單一場館為主；尚未取得可逐欄核對的官方條款，因此不建立資料卡。全球連鎖酒店會員（適用歐洲）見「一般酒店」分頁。</Notice></div>}
        {t === '日本' && <div className="mb-5"><Notice title="日本：尚無賭場會員制度">日本首座 IR（大阪）目標 2030 年秋季開業，目前沒有可研究的賭場會員條款。柏青哥與公營競技不屬會員經濟研究範圍。</Notice></div>}
        <Notice tone="warn">本站不提供「如何取得等級」「需要多少博弈消費才能拿到優惠」之類的反推計算或建議。</Notice>
        <div className="mt-6 space-y-5">{list.map((p) => <ProgramCard key={p.id} p={p} />)}</div>
        <Panel className="mt-8 p-5"><div className="mb-2 font-semibold">每個會員制度的標準研究欄位</div><div className="flex flex-wrap gap-2">{STANDARD_FIELDS.map((f) => <span key={f} className="rounded-md border border-line px-2 py-1 text-xs text-mute">{f}</span>)}</div><p className="mt-3 text-xs text-mute">尚未填入的欄位不會以推測值補上。</p></Panel>
      </Wrap>
    </>
  );
}

export function TravelCost() {
  useSeo({ title: '旅遊優惠真實成本核算', description: '只有原本就會購買的服務，才計入有效節省價值。免費住宿不等於免費旅遊。', path: '/travel/cost', breadcrumb: [{ name: '勝算旅遊', path: '/travel' }, { name: '旅遊成本分析', path: '/travel/cost' }] });
  const t = toolById('travel-cost')!;
  return (
    <>
      <PageHead kicker="ODDS TRAVEL・真實旅遊成本核算" title="免費住宿，不等於免費旅遊" lead="輸入原本預算、已確認可使用的優惠、稅金、服務費、額外支出與已發生的博弈淨損益，計算真實成本。" crumbs={[{ name: '勝算旅遊', path: '/travel' }, { name: '旅遊成本分析', path: '/travel/cost' }]} />
      <Wrap className="py-8"><ToolShell meta={t}>{() => <t.C />}</ToolShell></Wrap>
    </>
  );
}

export function Airlines() {
  useSeo({ title: '航空哩程研究', description: '航空哩程與信用卡點數的研究框架：效期類型、兌換稅費與點數價值。', path: '/travel/airlines', breadcrumb: [{ name: '勝算旅遊', path: '/travel' }, { name: '航空哩程', path: '/travel/airlines' }] });
  const [cash, setCash] = useState(18000), [tax, setTax] = useState(3500), [miles, setMiles] = useState(30000);
  const cpm = miles > 0 ? ((cash - tax) / miles) : 0;
  return (
    <>
      <PageHead kicker="ODDS TRAVEL" title="航空哩程與消費點數" lead="各航空公司規則差異大；本頁先提供研究框架與點數價值計算，個別航空公司的條款逐一查核中。" crumbs={[{ name: '勝算旅遊', path: '/travel' }, { name: '航空哩程', path: '/travel/airlines' }]} />
      <Wrap className="grid gap-8 py-10 lg:grid-cols-2">
        <Panel className="space-y-4 p-6">
          <div className="font-semibold">每點價值計算（虛擬數值）</div>
          {[['同一張機票的現金價格（NT$）', cash, setCash], ['兌換時仍需支付的稅費（NT$）', tax, setTax], ['所需哩程', miles, setMiles]].map(([l, v, f]) => (
            <label key={l as string} className="block text-sm">{l as string}<input type="number" min={0} className="num mt-1 w-full text-right" value={v as number} onChange={(e) => (f as (n: number) => void)(Math.max(0, Number(e.target.value) || 0))} /></label>
          ))}
          <div className="rounded-lg border border-gold/50 p-4"><div className="text-sm text-mute">每一哩的現金價值</div><div className="num text-[30px] font-semibold text-gold">NT${cpm.toFixed(3)}</div><div className="text-xs text-mute">=（現金價格 − 稅費）÷ 所需哩程</div></div>
          {tax > cash && <Notice tone="risk">稅費高於現金價格時，兌換沒有省錢。</Notice>}
        </Panel>
        <div className="space-y-4">
          <Panel className="p-5"><div className="mb-2 font-semibold">研究框架</div><ul className="list-disc space-y-1.5 pl-5 text-sm text-mute"><li>效期類型：固定期限，或「無活動一段期間後到期」</li><li>兌換時的稅金、燃油附加費政策</li><li>合作夥伴與聯盟兌換的差異</li><li>信用卡點數轉換比例與上限</li></ul></Panel>
          <Panel className="p-5"><div className="mb-2 font-semibold">已收錄</div>{LOYALTY.filter((l) => l.type === '航空' || l.type === '信用卡').map((l) => <div key={l.id} className="flex items-center justify-between border-t border-line py-2 text-sm"><span>{l.name}</span><StatusPill s="研究中" /></div>)}</Panel>
        </div>
      </Wrap>
    </>
  );
}
