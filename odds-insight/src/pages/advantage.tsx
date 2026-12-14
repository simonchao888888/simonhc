// 優勢玩家經典案例（V4.2）：時間軸總覽與案例詳頁。只呈現歷史、數學原理與後果，不提供可重複操作的步驟。
import { useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { Btn, Notice, PageHead, Panel, Pill, SourceLinks, Wrap } from '../components/ui';
import { ReadingSwitch, Rich, Term, useLevel, atLeast, Paper, plainText } from '../components/learn';
import { AP_CASES, CASE_KINDS, caseBySlug, type CaseKind } from '../data/ap-cases';
import { sourceById } from '../data/sources';
import { NotFound } from './media';
import { ArrowRight, Scale } from 'lucide-react';

export const KIND_TONE: Record<CaseKind, 'mute' | 'gold' | 'green' | 'red' | 'blue'> = {
  '合法的數學優勢': 'green', '規則或促銷漏洞': 'gold', '設備（現已立法禁止）': 'red', '法院判定作弊': 'red', '主動通報': 'blue', '撲克與 AI': 'blue',
};

/** 嵌入 /advantage-play 的案例時間軸 */
export function ApCases() {
  const [kind, setKind] = useState<CaseKind | '全部'>('全部');
  const list = AP_CASES.slice().sort((a, b) => a.sortYear - b.sortYear).filter((c) => kind === '全部' || c.kind === kind);
  return (
    <section id="cases" className="scroll-mt-24">
      <div className="mb-2 text-sm tracking-wide text-gold">世界經典案例</div>
      <h2 className="text-2xl font-bold sm:text-3xl">有人真的用數學贏過嗎？{AP_CASES.length} 個真實故事</h2>
      <p className="mt-2 max-w-3xl text-mute">從 1961 年的穿戴式電腦，到 2017 年打敗職業玩家的撲克 AI。每個故事都寫「後來怎麼了」：有的被法院承認，有的被判定作弊，有的讓遊戲停辦，也有人選擇通報漏洞。</p>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="依類型篩選">
        {(['全部', ...CASE_KINDS] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`min-h-[40px] rounded-full px-3 text-sm ${kind === k ? 'bg-gold font-semibold text-bg' : 'border border-line text-mute hover:text-ink'}`}>{k}</button>)}
      </div>
      <ol className="relative mt-6 space-y-4 border-l border-line pl-5">
        {list.map((c) => (
          <li key={c.slug} className="relative">
            <span aria-hidden className="absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-[color:var(--panel)] bg-gold" />
            <Link to={`/advantage-play/${c.slug}`} className="group block rounded-xl border border-line bg-panel p-4 hover:border-gold sm:p-5">
              <div className="flex flex-wrap items-center gap-2 text-sm"><span className="num font-semibold">{c.year}</span><span className="text-mute">{c.place}・{c.game}</span><Pill tone={KIND_TONE[c.kind]}>{c.kind}</Pill></div>
              <h3 className="mt-1 text-lg font-bold group-hover:text-gold">{c.title}</h3>
              <p className="mt-1 mb-0 text-mute">{plainText(c.one)}</p>
              <div className="mt-2 text-sm text-gold">{c.name}・看完整故事 →</div>
            </Link>
          </li>
        ))}
      </ol>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Notice tone="warn" title="為什麼你只聽過成功的人？"><Rich text="這叫[[survivorship|倖存者偏差]]：失敗的嘗試很少被寫成書或拍成電影。上面的 Eudaemons 是少數留下紀錄的失敗案例；更多嘗試過的人，結果從來沒有被記錄。成功故事的共同點是大量資本、長時間研究，以及規則剛好留下空間——而規則通常很快就被修正。" /></Notice>
        <Notice tone="risk" title="本專區不提供">現場操作步驟、設備、規避監管或身分識別的方法，也不提供投注、積分或資金配置建議。案例中的方法多已被規則修正、遊戲停辦或法律禁止。</Notice>
      </div>
    </section>
  );
}

/** /advantage-play/:slug 案例詳頁 */
export function ApCaseDetail({ slug }: { slug: string }) {
  const c = caseBySlug(slug);
  const lv = useLevel();
  useSeo({ title: c ? `${c.title}｜優勢玩家經典案例` : '找不到案例', description: c ? `${c.year}・${c.name}：${plainText(c.one)}` : '', path: `/advantage-play/${slug}`, type: 'Article', noindex: !c, breadcrumb: [{ name: 'AP 理論研究', path: '/advantage-play' }, { name: c?.name ?? '', path: `/advantage-play/${slug}` }] });
  if (!c) return <NotFound />;
  const sorted = AP_CASES.slice().sort((a, b) => a.sortYear - b.sortYear);
  const idx = sorted.findIndex((x) => x.slug === c.slug);
  const prev = sorted[idx - 1], next = sorted[idx + 1];
  return (
    <>
      <PageHead kicker={`優勢玩家經典案例・${c.year}`} title={c.title} lead={`${c.name}｜${c.place}｜${c.game}`} crumbs={[{ name: 'AP 理論研究', path: '/advantage-play' }, { name: c.name, path: `/advantage-play/${c.slug}` }]}>
        <div className="mt-4 flex flex-wrap items-center gap-3"><Pill tone={KIND_TONE[c.kind]}>{c.kind}</Pill><ReadingSwitch times={{ r30: '30 秒', r3: '3 分鐘', pro: '5 分鐘' }} /></div>
      </PageHead>
      <Wrap className="grid gap-8 py-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
        <div className="space-y-6">
          <Paper>
            <p className="reading m-0 text-[18px] font-semibold"><Rich text={c.one} /></p>
            {atLeast(lv, 'r3') && (
              <div className="reading mt-5 space-y-5">
                <div><h2 className="text-lg font-bold">發生了什麼</h2><p><Rich text={c.story} /></p></div>
                <div><h2 className="text-lg font-bold">背後的數學</h2><p><Rich text={c.math} /></p></div>
                <div><h2 className="text-lg font-bold">後來怎麼了</h2><p><Rich text={c.ending} /></p></div>
              </div>
            )}
            {!atLeast(lv, 'r3') && <p className="reading mt-4 mb-0"><b>後來：</b><Rich text={c.ending} /></p>}
          </Paper>
          <Panel className="p-5"><div className="mb-1 flex items-center gap-2 font-semibold"><Scale size={16} className="text-gold" />給一般人的一句話</div><p className="m-0"><Rich text={c.lesson} /></p></Panel>
          {lv === 'pro' && (
            <Panel className="p-5">
              <div className="mb-3 font-semibold">關鍵數字與出處</div>
              <div className="overflow-hidden rounded-lg border border-line"><table className="stack text-sm"><thead><tr><th>項目</th><th>數字</th><th>出處</th></tr></thead><tbody>
                {c.facts.map((f) => <tr key={f.label}><td data-l="項目" className="font-medium">{f.label}</td><td data-l="數字">{f.value}</td><td data-l="出處" className="text-mute">{sourceById(f.source)?.publisher ?? f.source}</td></tr>)}
              </tbody></table></div>
              <p className="mt-3 mb-0 text-sm text-mute">金額多為媒體或當事人公開的數字，未經稽核；本站不把它們當成「可複製的報酬率」。法院判決以判決書為準。</p>
            </Panel>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            {prev ? <Btn variant="quiet" to={`/advantage-play/${prev.slug}`}>← {prev.year} {prev.name.split('（')[0]}</Btn> : <span />}
            {next && <Btn variant="quiet" to={`/advantage-play/${next.slug}`}>{next.year} {next.name.split('（')[0]} →</Btn>}
          </div>
        </div>
        <aside className="space-y-5">
          <Panel className="p-5"><div className="mb-2 font-semibold">這個故事用到的概念</div><div className="flex flex-wrap gap-2">{c.terms.map((t) => <Term key={t} id={t} />)}</div></Panel>
          {c.game === '德州撲克' && <Panel className="p-5"><div className="mb-1 font-semibold">看人類名局怎麼翻盤</div><p className="text-sm text-mute">逐街復刻 1988–2005 年世界大賽的經典牌局。</p><Btn variant="ghost" to="/holdem-replay">德州牌局復刻<ArrowRight size={16} /></Btn></Panel>}
          <Panel className="p-5"><div className="mb-2 font-semibold">來源</div><SourceLinks ids={c.sources} /></Panel>
          <Notice tone="risk" title="本頁不提供">任何可在現場重複操作的步驟、裝置或投注建議。這是歷史與數學教育。</Notice>
          <Btn variant="ghost" to="/advantage-play#cases">看全部 {AP_CASES.length} 個案例</Btn>
        </aside>
      </Wrap>
    </>
  );
}
