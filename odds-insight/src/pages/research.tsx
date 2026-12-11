import { ApCases } from './advantage';
import { useMemo, useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { ReadingSwitch, useLevel, Rich, plainText, Paper, Per100, PicView, MiniQuiz, Term } from '../components/learn';
import { plainBySlug, type PlainGame } from '../data/plain-games';
import { ASKS } from '../data/faq';
import { LESSON_PLAIN } from '../data/lesson-plain';
import { row } from '../lib/plain';
import { setReading } from '../lib/store';
import { useStore, toggleBookmark } from '../lib/store';
import { Art } from '../components/art';
import { BarList, SplitBar } from '../components/charts';
import { Btn, GradeBadge, Notice, PageHead, Panel, Section, SourceLinks, StatusPill, Wrap, fmtPct, Crumbs } from '../components/ui';
import { CATEGORIES, GAMES, GRADE_INFO, RESULT_META, gameBySlug, type Grade } from '../data/games';
import { LESSONS } from '../data/courses';
import { compute, computeAll, RESULT_SPECS, resultsForGame, type ComputedResult } from '../engine/registry';
import { dealerDistribution, naturalBlackjack, powerLottoTiers, LOTTERY_JACKPOTS, FIVE_CARD_HANDS, HOLDEM_FACTS, C } from '../engine/games';
import py from '../data/python-crosscheck.json';
import { researchRows, type CrossCheck } from '../data/research-db';
import { Q } from '../engine/rational';
import vpData from '../data/vp-solver.json';
const VP = vpData as unknown as Record<'9/6' | '8/5', { rtp: number; house_edge: number }>;
import { NotFound } from './media';
import { Bookmark, BookmarkCheck, CheckCircle2, ArrowRight, ShieldAlert } from 'lucide-react';

const PY = py as Record<string, { exact: string; pct: string }>;
const XC: Record<string, CrossCheck | null> = Object.fromEntries(researchRows().filter((r) => r.formal).map((r) => [r.id, r.crossCheck]));

/* ---------------------------------- /math ---------------------------------- */
export function MathHub() {
  useSeo({ title: '勝算數學 ODDS MATH', description: '核心研究資料庫：玩家淨勝率、淨輸率、打平率、莊家優勢、期望值、RTP 與可重現的數學推導。', path: '/math', breadcrumb: [{ name: '勝算數學', path: '/math' }] });
  const all = computeAll();
  const grades = (['S', 'A', 'B', 'C', 'D'] as Grade[]).map((g) => ({ g, n: all.filter((r) => RESULT_META[r.id].grade === g).length + GAMES.filter((x) => x.resultIds.length === 0 && x.grade === g).length }));
  return (
    <>
      <PageHead kicker="ODDS MATH・勝算數學" title="核心研究資料庫" lead="所有數字由獨立數學引擎即時計算，以精確分數保存，並附規則版本、分母、計算方式與證據評級。" crumbs={[{ name: '勝算數學', path: '/math' }]} />
      <Section title="引擎的五條定義" lead="這五條是全站每一個數字的共同基礎，並由自動化測試保護。">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            ['數學期望值', 'EV = Σ（結果機率 × 完整淨損益）', '淨損益必須扣除全部投入；有派彩不等於有獲利。'],
            ['固定單注莊家優勢', 'House Edge = −EV ÷ 初始下注金額', '分分牌、加倍等追加投入須獨立建模，不混用初始投入與總投入。'],
            ['理論返還率', 'RTP = 1 − House Edge', '僅在相同投入分母時成立。'],
            ['完整結算機率', 'P(淨贏) + P(淨輸) + P(打平) = 1', '每筆資料自動檢查；精確分數下必須「剛好」等於 1。'],
            ['精確 vs 模擬', '精確枚舉以 BigInt 分數計算；模擬一律記錄種子與標準誤', '兩者分開顯示，不以模擬冒充精確值。'],
          ].map(([t, f, n]) => <Panel key={t} className="p-5"><div className="font-semibold">{t}</div><div className="formula mt-3">{f}</div><p className="mt-3 text-sm text-mute">{n}</p></Panel>)}
        </div>
      </Section>
      <Section className="border-t border-line" title="證據評級分布" lead="評級代表證據品質，不代表遊戲的獲利能力。">
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel className="p-5"><BarList rows={grades.map(({ g, n }) => ({ label: <span className="flex items-center gap-2"><GradeBadge g={g} compact />{GRADE_INFO[g].desc}</span>, value: n, tone: g === 'S' ? 'gold' : g === 'D' ? 'red' : 'blue' }))} format={(v) => `${v}`} unit=" 項" /></Panel>
          <div className="grid gap-3 sm:grid-cols-2">
            {[['/games', '全球遊戲百科', `${CATEGORIES.length} 大類、${CATEGORIES.flatMap((c) => c.topics).length} 個研究主題`], ['/rules', '規則版本資料庫', `${RESULT_SPECS.length} 個已計算的規則版本`], ['/research', '數學研究報告', '可重現推導'], ['/compare', '數據比較中心', '規則差異並排'], ['/advantage-play', 'AP 理論研究', '歷史、定義與 12 個經典案例'], ['/holdem-replay', '德州牌局復刻', '世界大賽名局逐街勝率'], ['/methodology', '研究方法', '流程與評級']].map(([to, t, d]) => (
              <Link key={to} to={to} className="group rounded-xl border border-line bg-panel p-4 hover:border-gold"><div className="font-semibold group-hover:text-gold">{t}</div><div className="text-sm text-mute">{d}</div></Link>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}

/* ---------------------------------- /games ---------------------------------- */
export function Games() {
  useSeo({ title: '全球遊戲百科', description: `${CATEGORIES.length} 大類、${CATEGORIES.flatMap((c) => c.topics).length} 個研究主題的全球遊戲數學目錄；${GAMES.filter((g) => g.depth === 'full').length} 份完整研究，並標示每個主題的實際研究狀態。`, path: '/games', breadcrumb: [{ name: '全球遊戲百科', path: '/games' }] });
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [st, setSt] = useState('all');
  const topicsAll = CATEGORIES.flatMap((c) => c.topics);
  const cats = CATEGORIES.filter((c) => cat === 'all' || c.slug === cat);
  const full = GAMES.filter((g) => g.depth === 'full');
  const STATUSES = ['研究完成', '部分完成', '研究中', '目錄'] as const;
  return (
    <>
      <PageHead kicker="ODDS MATH" title="全球遊戲百科" lead={`第一階段目錄：${CATEGORIES.length} 大類、${topicsAll.length} 個研究主題。不為了湊數量而捏造機率、派彩或研究報告——未完成的主題會明確標示。`} crumbs={[{ name: '全球遊戲百科', path: '/games' }]}>
        <div className="mt-5 flex flex-wrap gap-2 text-sm">{STATUSES.map((x) => <StatusPill key={x} s={`${x} ${topicsAll.filter((t) => t.status === x).length}`} />)}</div>
      </PageHead>
      <Wrap className="py-8">
        <section className="mb-12">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><h2 className="text-2xl font-bold">{full.length} 份完整研究報告</h2><Link to="/terminal" className="text-sm text-gold hover:underline">在研究終端查看全部數據 →</Link></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {full.map((g) => (
              <Link key={g.slug} to={`/games/${g.slug}`} className="group overflow-hidden rounded-xl border border-line bg-panel hover:border-gold">
                <Art k={g.art} label={`${g.zh}主題圖`} className="aspect-[16/10]" />
                <div className="p-3"><div className="font-semibold group-hover:text-gold">{g.zh}</div><div className="mt-1.5 flex items-center gap-2"><GradeBadge g={g.grade} compact /><span className="text-xs text-mute">{g.resultIds.length ? `${g.resultIds.length} 個規則版本` : '組合數學'}</span></div></div>
              </Link>
            ))}
          </div>
        </section>
        <h2 className="mb-4 text-2xl font-bold">研究目錄</h2>
        <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
          <input type="text" aria-label="搜尋遊戲" placeholder="搜尋，例如：輪盤、EZ、威力彩" value={q} onChange={(e) => setQ(e.target.value)} />
          <select aria-label="分類" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">全部分類</option>{CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.zh}</option>)}</select>
          <select aria-label="研究狀態" value={st} onChange={(e) => setSt(e.target.value)}><option value="all">全部狀態</option>{STATUSES.map((x) => <option key={x} value={x}>{x}</option>)}</select>
        </div>
        <div className="space-y-10">
          {cats.map((c) => {
            const topics = c.topics.filter((t) => (st === 'all' || t.status === st) && (c.zh + t.name).toLowerCase().includes(q.toLowerCase()));
            if (!topics.length) return null;
            return (
              <section key={c.slug} className="grid gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
                <div><Art k={c.art} label={`${c.zh}主題圖`} className="aspect-[16/10] rounded-xl" /><h3 className="mt-3 text-2xl font-bold">{c.zh} <span className="font-[Inter] text-sm font-normal text-mute">{c.en}</span></h3><p className="mt-1 text-sm text-mute">{c.blurb}</p></div>
                <div className="overflow-hidden rounded-xl border border-line bg-panel">
                  {topics.map((t) => (
                    <div key={t.name} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-line px-4 py-2 last:border-0">
                      {t.slug ? <Link to={`/games/${t.slug}`} className="font-medium hover:text-gold">{t.name}</Link> : <span className="text-mute">{t.name}</span>}
                      <StatusPill s={t.status} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </Wrap>
    </>
  );
}

/* ------------------------------- /games/:slug ------------------------------- */
function ResultCard({ r, mode }: { r: ComputedResult; mode: 'basic' | 'research' }) {
  const m = RESULT_META[r.id];
  const a = r.a;
  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><div className="text-[17px] font-semibold">{r.bet}</div><div className="text-sm text-mute">{r.ruleVersion}</div></div>
        <GradeBadge g={m.grade} compact />
      </div>
      <div className="mt-4"><SplitBar parts={[{ label: '淨贏', value: a.pWin.toNumber(), color: 'var(--s3)' }, { label: '淨輸', value: a.pLoss.toNumber(), color: 'var(--red)' }, { label: '打平', value: a.pPush.toNumber(), color: 'var(--mute)' }]} /></div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        {[['期望值／單位', a.ev.toNumber().toFixed(6)], ['莊家優勢', fmtPct(a.houseEdge.toNumber())], ['RTP', fmtPct(a.rtp.toNumber())], ['標準差', a.sd.toFixed(4)]].map(([k, v]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="num m-0 text-[16px]">{v}</dd></div>)}
      </dl>
      {mode === 'basic' ? (
        <p className="mt-4 text-sm text-mute">白話：每下注 100 元，長期平均約{a.ev.toNumber() < 0 ? '損失' : '獲得'} <b className="num text-ink">{Math.abs(a.ev.toNumber() * 100).toFixed(2)}</b> 元；但單局結果只會是下表的其中一種。</p>
      ) : (
        <div className="scroll-x mt-4"><table className="min-w-[520px] text-[13px]">
          <thead><tr><th>結果</th><th className="r">機率（小數）</th><th className="r">淨損益</th><th className="r">貢獻</th></tr></thead>
          <tbody>{r.outcomes.map((o) => <tr key={o.label}><td>{o.label}</td><td className="r num">{o.p.toNumber().toFixed(10)}</td><td className="r num">{o.net.toString()}</td><td className="r num">{o.p.mul(o.net).toNumber().toFixed(8)}</td></tr>)}</tbody>
        </table>
        <div className="mt-2 text-xs text-mute">精確莊家優勢：<span className="num break-all">{a.houseEdge.toString()}</span>・分母：{r.denominator}・{(r.method === 'exact-enumeration' ? '精確枚舉' : r.method === 'exact-solver' ? '精確求解' : '封閉公式')}</div></div>
      )}
      {m.note && <p className="mt-3 text-xs text-mute">註：{m.note}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs"><StatusPill s={m.status} /><span className="text-mute">審核 {m.audited}</span>{XC[r.id]?.status === '一致' && <span className="inline-flex items-center gap-1 text-green"><CheckCircle2 size={13} />{XC[r.id]!.method} 一致</span>}<Link to={`/evidence/${r.id}`} className="text-gold hover:underline">研究證據 →</Link><Link to={`/rules/${r.id}`} className="ml-auto text-gold hover:underline">規則版本詳細 →</Link></div>
    </Panel>
  );
}

function Special({ slug, mode }: { slug: string; mode: 'basic' | 'research' }) {
  if (slug === 'blackjack') {
    const ups = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1];
    const rows = ups.map((u) => ({ u, s: dealerDistribution(u, false), h: dealerDistribution(u, true) }));
    return (
      <Panel className="p-5">
        <div className="mb-1 font-semibold">莊家最終結果分布（無限副牌近似）</div>
        <p className="mb-4 text-sm text-mute">這是莊家的分布，不是玩家勝率。天生 21 點機率（6 副牌）精確值：<span className="num">{fmtPct(naturalBlackjack(6).toNumber())}</span>。</p>
        <div className="scroll-x"><table className="min-w-[620px] text-[13px]"><thead><tr><th>莊家明牌</th><th className="r">S17 爆牌</th><th className="r">H17 爆牌</th>{mode === 'research' && <><th className="r">S17 17 點</th><th className="r">S17 20 點</th><th className="r">S17 天生 21</th></>}</tr></thead>
          <tbody>{rows.map(({ u, s, h }) => <tr key={u}><td className="num">{u === 1 ? 'A' : u === 10 ? '10/J/Q/K' : u}</td><td className="r num">{fmtPct(s.bust, 2)}</td><td className="r num">{fmtPct(h.bust, 2)}</td>{mode === 'research' && <><td className="r num">{fmtPct(s['17'], 2)}</td><td className="r num">{fmtPct(s['20'], 2)}</td><td className="r num">{fmtPct(s.BJ, 2)}</td></>}</tr>)}</tbody></table></div>
        <p className="mt-3 text-xs text-mute">此表是莊家「未偷看底牌前」的完整分布（含天生 21 點），用來理解規則；上方玩家期望值已依偷看底牌規則做條件化。</p>
      </Panel>
    );
  }
  if (slug === 'lottery-tw') {
    const tiers = powerLottoTiers();
    const fixedEv = tiers.reduce((s, t) => s + (t.prize ? t.p.toNumber() * t.prize : 0), 0);
    return (
      <div className="space-y-4">
        <Panel className="p-5">
          <div className="mb-3 font-semibold">頭獎機率（精確組合數）</div>
          <BarList rows={LOTTERY_JACKPOTS.map((l) => ({ label: `${l.zh}（${l.rule}）`, value: Math.log10(Number(l.denom())), tone: 'blue', note: <span className="num">1 / {l.denom().toLocaleString()}</span> }))} format={(v) => `10^${v.toFixed(2)}`} />
          <p className="mt-2 text-xs text-mute">長條長度為分母的對數（log₁₀），否則無法同時顯示。</p>
        </Panel>
        <Panel className="p-5">
          <div className="mb-3 font-semibold">威力彩各獎項（每注 100 元）</div>
          <div className="scroll-x"><table className="min-w-[560px] text-[13px]"><thead><tr><th>獎項</th><th>對中條件</th><th className="r">機率</th><th className="r">約 1/N</th><th className="r">固定獎金</th></tr></thead>
            <tbody>{tiers.map((t) => <tr key={t.tier}><td>{t.tier}</td><td>{t.rule}</td><td className="r num">{t.p.toNumber().toExponential(4)}</td><td className="r num">{Math.round(1 / t.p.toNumber()).toLocaleString()}</td><td className="r num">{t.prize ? t.prize.toLocaleString() : '浮動（仍未確認）'}</td></tr>)}</tbody></table></div>
          <p className="mt-3 text-sm">固定獎項（參獎至普獎）的期望派彩：每注約 <b className="num">{fixedEv.toFixed(2)}</b> 元，占售價 <b className="num">{(fixedEv).toFixed(2)}%</b>。頭獎與貳獎為浮動獎金，含累積獎金的總返還率<b>仍未確認</b>。</p>
          <p className="mt-1 text-xs text-mute">機率：A 級（組合數學）。獎金金額：C 級（新聞報導，未核對台灣彩券官方規則全文）。</p>
        </Panel>
      </div>
    );
  }
  if (slug === 'video-poker') {
    const h = FIVE_CARD_HANDS();
    const rows: [string, typeof h.royal][] = [['皇家同花順', h.royal], ['同花順', h.straightFlush], ['四條', h.quads], ['葫蘆', h.fullHouse], ['同花', h.flush], ['順子', h.straight], ['三條', h.trips], ['兩對', h.twoPair], ['一對', h.pair], ['無牌型', h.nothing]];
    return (
      <div className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          {(['9/6', '8/5'] as const).map((t) => (
            <Panel key={t} className="p-5">
              <div className="flex items-start justify-between gap-2"><div><div className="text-[17px] font-semibold">Jacks or Better {t}</div><div className="text-sm text-mute">最佳策略・最大投注（皇家同花順 800）</div></div><GradeBadge g="A" compact /></div>
              <dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-xs text-mute">理論返還率</dt><dd className="num m-0 text-[22px] font-semibold">{fmtPct(VP[t].rtp, 4)}</dd></div><div><dt className="text-xs text-mute">莊家優勢</dt><dd className="num m-0 text-[22px] font-semibold">{fmtPct(VP[t].house_edge, 4)}</dd></div></dl>
              <p className="mt-3 text-xs text-mute">本站 C 語言求解器精確計算（2,598,960 手 × 32 種保留）。{t === '9/6' ? '與 DataGenetics 公布的 99.543904% 一致。' : '與常見引用的約 97.30% 一致。'}淨贏／淨輸／打平機率尚未記錄，顯示為仍未確認。</p>
            </Panel>
          ))}
        </div>
        <Panel className="p-5"><div className="mb-3 font-semibold">發牌即成牌型的精確機率（C(52,5) = {C(52, 5).toLocaleString()}）</div>
          <div className="scroll-x"><table className="min-w-[440px] text-[13px]"><thead><tr><th>牌型</th><th className="r">組合數</th><th className="r">機率</th></tr></thead><tbody>{rows.map(([n, q]) => <tr key={n}><td>{n}</td><td className="r num">{q.mul(Q.of(h.total)).toString()}</td><td className="r num">{fmtPct(q.toNumber(), 5)}</td></tr>)}</tbody></table></div>
          {mode === 'research' && <p className="mt-3 text-xs text-mute">求解器原始碼：python/vp_solver.c（C 語言、約 4 秒）。</p>}
        </Panel>
      </div>
    );
  }
  if (slug === 'texas-holdem') {
    const f = HOLDEM_FACTS();
    return <Panel className="p-5"><div className="mb-3 font-semibold">起手牌組合數學</div><dl className="grid gap-3 sm:grid-cols-2">{[['起手牌組合', f.startingHands.toLocaleString()], ['口袋對子', `${f.pocketPair.toString()} ≈ ${fmtPct(f.pocketPair.toNumber(), 2)}`], ['口袋 AA', `${f.pocketAces.toString()} ≈ ${fmtPct(f.pocketAces.toNumber(), 3)}`], ['同花起手', `${f.suited.toString()} ≈ ${fmtPct(f.suited.toNumber(), 2)}`], ['持對子翻牌中三條以上', fmtPct(f.setOnFlop.toNumber(), 2)]].map(([k, v]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="num m-0">{v}</dd></div>)}</dl><div className="mt-4 flex flex-wrap gap-2"><Btn variant="ghost" to="/holdem-replay">德州牌局復刻：世界大賽名局逐街勝率</Btn><Btn variant="quiet" to="/holdem-replay/custom">自己排一手牌</Btn></div></Panel>;
  }
  return null;
}

export function GameDetail({ slug }: { slug: string }) {
  const g = gameBySlug(slug);
  const lv = useLevel();
  const p = plainBySlug(slug);
  const mode: 'basic' | 'research' = !p ? (lv === 'pro' ? 'research' : 'basic') : 'research';
  const bm = useStore((s) => s.bookmarks);
  useSeo({ title: g ? (p ? p.title : `${g.zh}數學研究`) : '找不到遊戲', description: p ? plainText(p.one) : g?.summary ?? '', path: `/games/${slug}`, type: 'Article', modified: g?.audited, noindex: !g, breadcrumb: [{ name: '全球遊戲百科', path: '/games' }, { name: g?.zh ?? '', path: `/games/${slug}` }] });
  const results = useMemo(() => (g ? resultsForGame(g.slug).filter((r) => g.resultIds.includes(r.id)) : []), [g]);
  if (!g) return <NotFound />;
  const cat = CATEGORIES.find((c) => c.slug === g.category);
  const id = `game:${g.slug}`;
  const nav = [['overview', '概覽'], ['rules', '規則與版本'], ['data', '數據'], ['math', '數學推導'], ['myths', '錯誤與限制'], ['sources', '來源與修正']];
  return (
    <>
      <header className="border-b border-line bg-bg2/60">
        <Wrap className="grid gap-8 py-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center">
          <div>
            <Crumbs items={[{ name: '全球遊戲百科', path: '/games' }, { name: cat?.zh ?? '', path: '/games' }, { name: g.zh, path: `/games/${g.slug}` }]} />
            <div className="text-sm tracking-wide text-mute">{g.zh}・<span className="font-[Inter]">{g.en}</span></div>
            <h1 className="mt-1 text-[30px] font-bold leading-tight sm:text-[40px]">{p ? p.title : g.zh}</h1>
            <p className="mt-3 text-[18px] leading-relaxed">{p ? <Rich text={p.one} /> : g.summary}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3"><GradeBadge g={g.grade} /><span className="text-sm text-mute">審核日期 <span className="num">{g.audited}</span></span>{g.depth === 'partial' && <StatusPill s="部分完成" />}</div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <ReadingSwitch times={p?.time} />
              <button onClick={() => toggleBookmark(id)} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm text-gold">{bm.includes(id) ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{bm.includes(id) ? '已收藏' : '收藏研究'}</button>
            </div>
          </div>
          <Art k={g.art} label={`${g.zh}主題圖`} className="aspect-[16/10] rounded-xl border border-line" />
        </Wrap>
        {(!p || lv === 'pro') && <div className="border-t border-line"><Wrap><nav aria-label="頁內導覽" className="scroll-x flex gap-1 py-2">{nav.map(([h, t]) => <a key={h} href={`#${h}`} onClick={(e) => { e.preventDefault(); document.getElementById(h)?.scrollIntoView({ behavior: 'smooth' }); }} className="flex min-h-[40px] shrink-0 items-center rounded-md px-3 text-sm text-mute hover:text-ink">{t}</a>)}</nav></Wrap></div>}
      </header>
      <Wrap className="pt-6"><Conditions g={g} p={p} />{g.slug === 'texas-holdem' && <Link to="/holdem-replay" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-panel p-4 hover:border-gold"><span><span className="block font-semibold">德州牌局復刻：世界大賽名局，一條街一條街算勝率</span><span className="text-sm text-mute">1988 陳強、2003 Moneymaker 詐唬、2005 Hachem 7-3……三套程式逐數驗證</span></span><span className="text-sm text-gold">開始看 →</span></Link>}</Wrap>
      {p && lv !== 'pro' ? <PlainBody p={p} g={g} lv={lv} /> : (

      <Wrap className="space-y-14 py-10">
        <section id="overview" className="grid gap-6 lg:grid-cols-3">
          {[['遊戲起源', g.origin], ['歷史發展', g.history], ['文化脈絡', g.culture]].map(([t, p]) => <div key={t}><h2 className="mb-2 text-lg font-bold">{t}</h2><p className="text-mute">{p}</p></div>)}
        </section>

        <section id="rules" className="grid gap-8 lg:grid-cols-2">
          <div><h2 className="mb-3 text-2xl font-bold">遊戲規則</h2><ol className="list-decimal space-y-2 pl-5">{g.rules.map((r) => <li key={r}>{r}</li>)}</ol>
            <h3 className="mb-2 mt-6 text-lg font-bold">結算方式</h3><p className="text-mute">{g.settlement}</p>
            <p className="mt-3 text-sm"><span className="text-mute">官方規則版本：</span>{g.officialRule}</p></div>
          <div><h2 className="mb-3 text-2xl font-bold">地區及規則版本</h2>
            {g.variants.length ? <div className="overflow-hidden rounded-xl border border-line"><table className="stack text-sm"><thead><tr><th>版本</th><th>地區</th><th>與基準的差異</th></tr></thead><tbody>{g.variants.map((v) => <tr key={v.name}><td data-l="版本" className="font-medium">{v.name}</td><td data-l="地區" className="text-mute">{v.region}</td><td data-l="差異">{v.diff}</td></tr>)}</tbody></table></div> : <p className="text-mute">尚未建立版本比較。</p>}
          </div>
        </section>

        <section id="data">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><h2 className="text-2xl font-bold">淨贏率・淨輸率・打平率・派彩・期望值</h2>{results.length > 1 && <Btn variant="quiet" to="/lab/rule-compare">在規則比較器中查看 →</Btn>}</div>
          {results.length ? (
            <>
              {results.length > 1 && <Panel className="mb-5 p-5"><div className="mb-3 text-sm font-semibold">莊家優勢比較（依規則版本）</div><BarList rows={results.map((r) => ({ label: r.bet, value: r.a.houseEdge.toNumber(), tone: 'blue' }))} format={(v) => fmtPct(v, 3)} /></Panel>}
              <div className="grid gap-4 lg:grid-cols-2">{results.map((r) => <ResultCard key={r.id} r={r} mode={mode} />)}</div>
            </>
          ) : <Notice tone="warn" title="本遊戲尚未發布勝率與莊家優勢">原因與缺少的條件列在下方「仍未確認」。我們不以通用固定勝率填補。</Notice>}
          <div className="mt-5"><Special slug={g.slug} mode={mode} /></div>
        </section>

        <section id="math" className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h2 className="mb-3 text-2xl font-bold">數學推導</h2>
            <p className="mb-4 text-sm"><span className="text-mute">計算分母：</span>{g.denominator}</p>
            {mode === 'research' ? <div className="space-y-4">{g.formulas.map((f) => <div key={f.title}><div className="mb-1.5 font-semibold">{f.title}</div><div className="formula">{f.tex}</div>{f.note && <p className="mt-1.5 text-sm text-mute">{f.note}</p>}</div>)}</div>
              : <Notice>切換到「研究模式」可查看完整公式、精確分數與每個結果的貢獻。{g.formulas[0] && <div className="formula mt-3">{g.formulas[0].tex}</div>}</Notice>}
          </div>
          <Panel className="h-fit p-5"><div className="mb-2 font-semibold">組合枚舉或模擬方式</div><p className="text-sm text-mute">{g.method}</p>
            {results.some((r) => PY[r.id]) && <div className="mt-4 rounded-lg border border-green/40 p-3 text-sm"><div className="mb-1 flex items-center gap-1.5 font-semibold text-green"><CheckCircle2 size={15} />獨立數學核算</div>{results.filter((r) => PY[r.id]).map((r) => <div key={r.id} className="flex justify-between gap-2"><span className="text-mute">{r.bet}</span><span className="num">{PY[r.id].pct}%</span></div>)}<div className="mt-1 text-xs text-mute">Python Fraction 機率樹與 TypeScript BigInt 枚舉，精確分數逐位相同。</div></div>}
          </Panel>
        </section>

        <section id="myths" className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2"><h2 className="mb-3 text-2xl font-bold">常見錯誤及迷思</h2><ul className="space-y-3">{g.mistakes.map((m) => <li key={m} className="rounded-lg border-l-2 border-red bg-panel p-3.5 text-[15px]">{m}</li>)}</ul></div>
          <div><h2 className="mb-3 text-2xl font-bold">研究限制</h2><ul className="list-disc space-y-2 pl-5 text-sm text-mute">{g.limitations.map((l) => <li key={l}>{l}</li>)}</ul></div>
        </section>

        {g.unconfirmed.length > 0 && (
          <section><h2 className="mb-3 text-2xl font-bold">仍未確認</h2>
            <div className="overflow-hidden rounded-xl border border-gold/40"><table className="stack text-sm"><thead><tr><th>項目</th><th>缺少的規則及研究條件</th></tr></thead><tbody>{g.unconfirmed.map((u) => <tr key={u.item}><td data-l="項目" className="font-medium">{u.item}</td><td data-l="缺少條件" className="text-mute">{u.missing}</td></tr>)}</tbody></table></div>
          </section>
        )}

        <Notice tone="warn" title="研究免責聲明">本頁為數學與統計教育內容，所有數字為長期理論值，不構成投注建議。負期望值的玩法不會因任何方法而變成穩定獲利。</Notice>

        <section id="sources" className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2"><h2 className="mb-3 text-2xl font-bold">原始資料與官方規則</h2><SourceLinks ids={g.sources} /></div>
          <div className="space-y-6">
            <div><h3 className="mb-2 font-bold">修正紀錄</h3>{g.corrections.length ? <ul className="space-y-2 text-sm">{g.corrections.map((c) => <li key={c.text}><span className="num text-mute">{c.date}</span>　{c.text}</li>)}</ul> : <p className="text-sm text-mute">尚無修正。</p>}<Link to="/changelog" className="mt-2 inline-block text-sm text-gold hover:underline">全站修正紀錄 →</Link></div>
            <div><h3 className="mb-2 font-bold">相關課程</h3><ul className="space-y-1.5 text-sm">{g.lessons.map((s) => LESSONS.find((l) => l.slug === s)).filter(Boolean).map((l) => <li key={l!.slug}><Link to={`/academy/${l!.slug}`} className="hover:text-gold">第 {l!.no} 堂・{l!.title}</Link> {!l!.published && <span className="text-xs text-mute">（未發布）</span>}</li>)}</ul></div>
          </div>
        </section>
      </Wrap>)}
    </>
  );
}

function Conditions({ g, p }: { g: NonNullable<ReturnType<typeof gameBySlug>>; p?: PlainGame }) {
  const r = p?.per100 ? row(p.per100) : undefined;
  return (
    <div className="flex gap-3 rounded-xl border border-gold/40 bg-gold/5 p-4 text-[14.5px]" role="note" aria-label="成立條件與風險">
      <ShieldAlert size={20} className="mt-0.5 shrink-0 text-gold" />
      <div><b>成立條件與風險：</b>本頁數字都是依指定規則計算的<b>長期理論值</b>，不是單次結果，也不是獲利保證或投注建議。{r && <>主要數字的規則版本：{r.ruleVersion}。</>}{g.unconfirmed.length > 0 && <>另有 {g.unconfirmed.length} 項仍未確認，列在「專業研究」。</>}</div>
    </div>
  );
}

function PlainBody({ p, g, lv }: { p: PlainGame; g: NonNullable<ReturnType<typeof gameBySlug>>; lv: 'r30' | 'r3' | 'pro' }) {
  const asks = p.faq.map((s) => ASKS.find((a) => a.slug === s)).filter(Boolean);
  return (
    <Wrap className="space-y-12 py-8">
      <section className="grid gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)]" aria-labelledby="s30">
        <Paper>
          <h2 id="s30" className="text-[22px] font-bold">30 秒看懂</h2>
          <p className="mt-3 text-[13px] font-semibold tracking-wide text-gold">一個生活故事</p>
          <p><Rich text={p.story} /></p>
          <p className="mt-2 text-[13px] font-semibold tracking-wide text-gold">一個簡單例子</p>
          <p><Rich text={p.example} /></p>
          <div className="mt-4 rounded-xl bg-bg2 p-4"><span className="font-bold text-gold">重要結論：</span><Rich text={p.conclusion} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[14px]"><span className="text-mute">看不懂的詞，點一下：</span>{p.terms.map((t) => <Term key={t} id={t} />)}</div>
        </Paper>
        <div className="space-y-4">{p.per100 ? <Per100 id={p.per100} /> : null}{!p.per100 && <PicView pic={p.pic} />}</div>
      </section>
      {p.per100 && <PicView pic={p.pic} />}

      {lv === 'r30' && <div className="flex flex-wrap items-center gap-3"><Btn onClick={() => setReading('r3')}>想知道為什麼？看 3 分鐘理解<ArrowRight size={16} /></Btn><Btn variant="ghost" to={`/lab/${p.experiment}`}>動手做數學實驗</Btn></div>}

      {lv === 'r3' && (
        <>
          <section aria-labelledby="s3"><h2 id="s3" className="mb-4 text-2xl font-bold">3 分鐘理解</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {([['這是什麼遊戲？', p.whatIs], ['它從哪裡來？', p.origin], ['為什麼結果會有不同機率？', p.whyDifferent], ['賭場的數學收益來自哪裡？', p.houseIncome]] as const).map(([h, t]) => <Panel key={h} className="p-5"><h3 className="font-bold">{h}</h3><p className="mt-1.5 text-[15.5px] leading-relaxed"><Rich text={t} /></p></Panel>)}
              <Panel className="p-5"><h3 className="font-bold">基本規則是什麼？</h3><ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[15.5px]">{p.basics.map((b) => <li key={b}><Rich text={b} /></li>)}</ol></Panel>
              <Panel className="p-5"><h3 className="font-bold">哪些規則會影響研究結果？</h3><ul className="mt-1.5 list-disc space-y-1 pl-5 text-[15.5px]">{p.ruleFactors.map((b) => <li key={b}>{b}</li>)}</ul></Panel>
            </div>
            <div className="mt-4 rounded-xl border-l-2 border-red bg-panel p-4"><b>常見誤解：</b><Rich text={p.myth} /></div>
          </section>
          <section className="grid gap-6 lg:grid-cols-2">
            <div><h2 className="mb-3 text-xl font-bold">完整結算示意</h2><div className="overflow-hidden rounded-xl border border-line"><table className="stack text-[15px]"><thead><tr><th>情況</th><th>結果</th></tr></thead><tbody>{p.settle.map(([a, b]) => <tr key={a}><td data-l="情況">{a}</td><td data-l="結果" className="font-medium">{b}</td></tr>)}</tbody></table></div></div>
            <div><h2 className="mb-3 text-xl font-bold">遊戲歷史時間軸</h2><ol className="relative space-y-3 border-l border-line pl-5">{p.timeline.map(([y, t]) => <li key={y + t}><span className="absolute -left-[5px] mt-2 h-2.5 w-2.5 rounded-full bg-gold" /><div className="num text-sm text-gold">{y}</div><div className="text-[15px]">{t}</div></li>)}</ol></div>
          </section>
          <section className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div><h2 className="mb-3 text-xl font-bold">研究問題與答案</h2><dl className="space-y-3">{p.qa.map(([q, a]) => <div key={q} className="rounded-xl border border-line bg-panel p-4"><dt className="font-semibold">{q}</dt><dd className="mt-1 text-[15px] text-mute"><Rich text={a} /></dd></div>)}</dl></div>
            <div className="space-y-4"><div><h2 className="mb-3 text-xl font-bold">常見術語</h2><ul className="flex flex-wrap gap-2">{p.terms.map((t) => <li key={t} className="rounded-full border border-line px-3 py-1.5 text-sm"><Term id={t} /></li>)}</ul><p className="mt-2 text-xs text-mute">點一下術語，就能看到白話解釋。</p></div>
              <Panel className="p-5"><div className="font-semibold">互動實驗</div><p className="mt-1 text-sm text-mute">先猜答案，再自己動手驗證。</p><Btn className="mt-3" to={`/lab/${p.experiment}`}>開始實驗<ArrowRight size={16} /></Btn></Panel></div>
          </section>
          <section aria-labelledby="quiz"><h2 id="quiz" className="mb-3 text-xl font-bold">小測驗：3 題確認你看懂了</h2><MiniQuiz id={`game-${g.slug}`} items={p.quiz} /></section>
          <section className="grid gap-6 md:grid-cols-2">
            {asks.length > 0 && <div><h2 className="mb-2 text-lg font-bold">相關問答</h2><ul className="space-y-1.5">{asks.map((a) => <li key={a!.slug}><Link to={`/ask/${a!.slug}`} className="text-gold hover:underline">{a!.q}</Link></li>)}</ul></div>}
            <div><h2 className="mb-2 text-lg font-bold">相關課程</h2><ul className="space-y-1.5">{g.lessons.map((s) => LESSONS.find((l) => l.slug === s)).filter(Boolean).map((l) => <li key={l!.slug}><Link to={`/academy/${l!.slug}`} className="hover:text-gold">{LESSON_PLAIN[l!.slug]?.question ?? l!.title}</Link>{!l!.published && <span className="ml-1 text-xs text-mute">（未發布）</span>}</li>)}</ul></div>
          </section>
          <div className="flex flex-wrap gap-3"><Btn onClick={() => setReading('pro')}>看完整專業研究（公式、規則版本、來源）<ArrowRight size={16} /></Btn></div>
        </>
      )}
    </Wrap>
  );
}

/* ---------------------------------- /rules ---------------------------------- */
export function Rules() {
  useSeo({ title: '規則版本資料庫', description: '每一個數字背後的規則版本、分母、計算方式、證據評級與查核日期。', path: '/rules', breadcrumb: [{ name: '規則版本資料庫', path: '/rules' }] });
  const all = computeAll();
  const pending = GAMES.flatMap((g) => g.unconfirmed.map((u) => ({ game: g, ...u })));
  return (
    <>
      <PageHead kicker="ODDS MATH" title="規則版本資料庫" lead="同名遊戲不等於同一數學。每個規則版本都是獨立資料列，附生效依據、分母與審核狀態。" crumbs={[{ name: '規則版本資料庫', path: '/rules' }]} />
      <Wrap className="py-10">
        <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="stack min-w-[880px] text-sm">
          <thead><tr><th>規則版本 ID</th><th>遊戲／玩法</th><th>規則版本</th><th>計算分母</th><th>方法</th><th className="r">莊家優勢</th><th>評級</th></tr></thead>
          <tbody>{all.map((r) => <tr key={r.id}><td data-l="ID"><Link to={`/rules/${r.id}`} className="num text-[13px] text-gold hover:underline">{r.id}</Link></td><td data-l="玩法">{gameBySlug(r.gameSlug)?.zh}・{r.bet}</td><td data-l="版本" className="text-mute">{r.ruleVersion}</td><td data-l="分母" className="text-mute">{r.denominator}</td><td data-l="方法">{(r.method === 'exact-enumeration' ? '精確枚舉' : r.method === 'exact-solver' ? '精確求解' : '封閉公式')}</td><td data-l="莊家優勢" className="r num">{fmtPct(r.a.houseEdge.toNumber())}</td><td data-l="評級"><GradeBadge g={RESULT_META[r.id].grade} compact /></td></tr>)}</tbody>
        </table></div></div>
        <h2 className="mb-3 mt-12 text-2xl font-bold">仍未確認的規則版本（{pending.length}）</h2>
        <div className="grid gap-3 md:grid-cols-2">{pending.map((p) => <Panel key={p.item} className="p-4"><div className="flex items-center justify-between gap-2"><Link to={`/games/${p.game.slug}`} className="font-semibold hover:text-gold">{p.game.zh}・{p.item}</Link><StatusPill s="仍未確認" /></div><p className="mt-1 text-sm text-mute">{p.missing}</p></Panel>)}</div>
      </Wrap>
    </>
  );
}

export function RuleDetail({ id }: { id: string }) {
  const spec = RESULT_SPECS.find((s) => s.id === id);
  useSeo({ title: spec ? `${spec.bet}｜${spec.ruleVersion}` : '找不到規則版本', description: spec ? `${spec.bet} 在 ${spec.ruleVersion} 下的完整結算機率、期望值與莊家優勢。` : '', path: `/rules/${id}`, type: 'Dataset', noindex: !spec, breadcrumb: [{ name: '規則版本資料庫', path: '/rules' }, { name: id, path: `/rules/${id}` }] });
  if (!spec) return <NotFound />;
  const r = compute(id), m = RESULT_META[id], g = gameBySlug(r.gameSlug)!;
  const json = JSON.stringify({ id, game: g.en, bet: r.bet, ruleVersion: r.ruleVersion, denominator: r.denominator, method: r.method, outcomes: r.outcomes.map((o) => ({ label: o.label, p: o.p.toString(), net: o.net.toString() })), houseEdge: r.a.houseEdge.toString(), grade: m.grade, audited: m.audited, sources: m.sources }, null, 2);
  return (
    <>
      <PageHead kicker={`規則版本・${id}`} title={`${g.zh}・${r.bet}`} lead={r.ruleVersion} crumbs={[{ name: '規則版本資料庫', path: '/rules' }, { name: id, path: `/rules/${id}` }]} right={<GradeBadge g={m.grade} />} />
      <Wrap className="grid gap-8 py-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="space-y-6">
          <ResultCard r={r} mode="research" />
          <Panel className="p-5"><div className="mb-2 font-semibold">研究資料欄位</div>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">{[['地區／規則依據', g.officialRule], ['生效／查核日期', m.audited], ['完整結算單位', r.denominator], ['玩家決策假設', ({ blackjack: '最佳策略：每個決策取期望值最高的行動（精確比較）', 'three-card-poker': r.id.startsWith('tcp-ante') ? '最佳跟注策略：Q-6-4 以上跟注（由求解器逐手得出）' : '無玩家決策（固定規則）', 'video-poker': '每手 32 種保留中取期望值最高者' } as Record<string, string>)[g.slug] ?? '無玩家決策（固定規則）'], ['派彩定義', '淨派彩（已扣除本金）'], ['計算方式', r.method === 'exact-enumeration' ? '精確枚舉（BigInt 分數）' : '封閉公式（精確分數）'], ['證據評級', `${m.grade} 級・${m.status}`], ['修正歷史', g.corrections.length ? `${g.corrections.length} 筆` : '無']].map(([k, v]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="m-0">{v}</dd></div>)}</dl>
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel className="p-5"><div className="mb-2 font-semibold">原始來源</div><SourceLinks ids={m.sources} /></Panel>
          <Panel className="p-5"><div className="mb-2 font-semibold">結構化資料（API 預覽）</div><pre className="formula max-h-72 overflow-auto text-[12px]">{json}</pre></Panel>
          <Btn to="/lab/ev" variant="ghost">在期望值計算器中修改<ArrowRight size={16} /></Btn>
        </div>
      </Wrap>
    </>
  );
}

/* --------------------------------- /compare --------------------------------- */
export function Compare() {
  useSeo({ title: '數據比較中心', description: '並排比較不同規則版本的淨贏率、打平率、莊家優勢與波動。', path: '/compare', breadcrumb: [{ name: '數據比較中心', path: '/compare' }] });
  const all = computeAll();
  const [sel, setSel] = useState(['roulette-eu-even', 'roulette-fr-partage', 'roulette-us-even']);
  const rows = sel.map((id) => compute(id));
  const metric: [string, (r: ComputedResult) => string][] = [['規則版本', (r) => r.ruleVersion], ['P(淨贏)', (r) => fmtPct(r.a.pWin.toNumber())], ['P(淨輸)', (r) => fmtPct(r.a.pLoss.toNumber())], ['P(打平)', (r) => fmtPct(r.a.pPush.toNumber())], ['期望值', (r) => r.a.ev.toNumber().toFixed(6)], ['莊家優勢', (r) => fmtPct(r.a.houseEdge.toNumber())], ['RTP', (r) => fmtPct(r.a.rtp.toNumber())], ['單局標準差', (r) => r.a.sd.toFixed(4)], ['證據評級', (r) => RESULT_META[r.id].grade], ['每 1,000 單位投注的期望損失', (r) => (r.a.houseEdge.toNumber() * 1000).toFixed(2)]];
  return (
    <>
      <PageHead kicker="ODDS MATH" title="數據比較中心" lead="選擇最多三個規則版本並排比較。比較的目的是理解規則差異，不是排名或推薦。" crumbs={[{ name: '數據比較中心', path: '/compare' }]} />
      <Wrap className="py-10">
        <div className="mb-6 grid gap-3 sm:grid-cols-3">{sel.map((s, i) => <div key={i}><label htmlFor={`cmp${i}`} className="mb-1 block text-sm font-medium">比較項目 {i + 1}</label><select id={`cmp${i}`} className="w-full" value={s} onChange={(e) => setSel(sel.map((x, j) => (j === i ? e.target.value : x)))}>{all.map((r) => <option key={r.id} value={r.id}>{gameBySlug(r.gameSlug)?.zh}・{r.bet}（{r.ruleVersion}）</option>)}</select></div>)}</div>
        <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="min-w-[640px] text-sm">
          <thead><tr><th>指標</th>{rows.map((r, i) => <th key={i} className="r">{gameBySlug(r.gameSlug)?.zh}・{r.bet}</th>)}</tr></thead>
          <tbody>{metric.map(([k, f]) => <tr key={k}><td className="text-mute">{k}</td>{rows.map((r, i) => <td key={i} className={`r ${k === '規則版本' ? '' : 'num'}`}>{f(r)}</td>)}</tr>)}</tbody>
        </table></div></div>
        <Notice tone="warn">「每 1,000 單位投注的期望損失」是長期平均，不是保證；單次結果可能遠高於或低於此數。</Notice>
      </Wrap>
    </>
  );
}

/* ----------------------------- /advantage-play ----------------------------- */
export function AdvantagePlay() {
  useSeo({ title: 'Advantage Play 歷史與數學研究', description: 'Edward O. Thorp 的研究、正期望值的數學定義，以及規則差異、統計優勢、嚴格套利與未驗證宣稱的分界。', path: '/advantage-play', type: 'Article', breadcrumb: [{ name: 'AP 理論研究', path: '/advantage-play' }] });
  const terms = [
    ['規則差異', '同名遊戲在不同地區、場館的規則不同。', '單零 vs 雙零輪盤', '可查證：官方規則'],
    ['期望值差異', '規則差異造成的 EV 差距。', '和局 8:1（14.36%）vs 9:1（4.84%）', '可計算'],
    ['正期望值', 'EV > 0：大量重複後平均為正。', '理論上的有利情境', '可計算，但仍有波動'],
    ['統計優勢', '以樣本估計得到 EV > 0，且信賴區間不含 0。', '研究文獻中的估計', '需大樣本與信賴區間'],
    ['嚴格套利', '在所有可能結果下都不虧損。', '跨市場價格錯置（金融學概念）', '極少見；需逐一結果驗證'],
    ['短期隨機獲利', '有限樣本內恰好贏錢。', '一個週末的戰績', '不是優勢的證據'],
    ['未驗證宣稱', '沒有規則、分母、樣本或來源的說法。', '「必勝法」「穩賺系統」', '本站一律不採信'],
  ];
  return (
    <>
      <PageHead kicker="ODDS MATH・AP 理論研究" title="優勢玩家理論：歷史、定義與界線" lead="本專區以歷史、數學原理與風險教育呈現。不提供現場漏洞利用、規避監管、操弄設備或任何實際投注最佳化指令。" crumbs={[{ name: 'AP 理論研究', path: '/advantage-play' }]} />
      <Wrap className="grid gap-10 py-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <article className="prose-oi text-[16.5px]">
          <h2>1962：一本數學書改變了賭場規則</h2>
          <p>Edward O. Thorp 在 1961 年於《美國國家科學院院刊》（PNAS）發表研究，隔年出版《Beat the Dealer》，以 IBM 704 計算證明：21 點在牌靴未重洗時，剩餘牌組成分會改變下一手的期望值。這是「有限牌組條件機率」最著名的應用。</p>
          <p>賭場的回應是規則層面的：增加牌副數、提早洗牌、調整派彩。從研究的角度看，這段歷史最重要的意義是「規則決定數學」——規則一變，原本的結論就不再成立。</p>
          <h2>正期望值的數學定義</h2>
          <p>若一筆下注的期望值 EV = Σ P(i)·淨損益(i) &gt; 0，稱為正期望值。但正期望值不等於無風險：在有限資金下，仍可能在優勢顯現之前先輸光（見工具 10「資金耗盡風險」）。Thorp 也是最早把 Kelly 準則（最大化對數財富的期望成長率）帶入實務研究的人之一；在本站，它只作為數學史與風險教育的內容。</p>
          <h2>估計誤差與可重現性</h2>
          <p>許多「優勢」宣稱來自小樣本。若 1,000 局的勝率是 51%，95% 信賴區間大約是 47.9% 到 54.1%——同時包含有優勢與沒有優勢的情況。歷史研究要能被重現，必須公開規則版本、樣本、計算方式與限制。</p>
          <h2>累積獎池理論</h2>
          <p>當累積獎池增加，固定投注的期望值會上升，理論上可能出現 EV &gt; 0 的時點；但頭獎機率極低，任何個人在有生之年都可能遇不到，且多人中獎時需平分。這是「正期望值但極高波動」的典型例子。</p>
        </article>
        <div className="space-y-5">
          <Panel className="p-5"><div className="mb-3 font-semibold">七個必須區分的概念</div>
            <div className="space-y-3">{terms.map(([t, d, e, v]) => <div key={t} className="border-b border-line pb-3 last:border-0"><div className="flex items-center justify-between gap-2"><span className="font-semibold">{t}</span><span className="text-xs text-mute">{v}</span></div><p className="text-sm text-mute">{d}</p><p className="text-xs">例：{e}</p></div>)}</div>
          </Panel>
          <Notice tone="risk" title="本專區不提供">現場漏洞利用、設備操弄、規避監管或身分識別、實際投注最佳化或資金配置建議。</Notice>
          <Panel className="p-5"><div className="mb-2 font-semibold">來源</div><SourceLinks ids={['uci-thorp', 'thorp-kelly']} /></Panel>
        </div>
      </Wrap>
      <Wrap className="pb-14"><ApCases /></Wrap>
    </>
  );
}
