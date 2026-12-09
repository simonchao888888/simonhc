import { useMemo, useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { Art, HeroArt } from '../components/art';
import { Btn, GradeBadge, Notice, Panel, Section, StatusPill, Wrap, fmtPct } from '../components/ui';
import { CATEGORIES, GAMES, RESULT_META } from '../data/games';
import { compute, computeAll } from '../engine/registry';
import { TOOLS } from '../components/tools';
import { LESSONS } from '../data/courses';
import { ARTICLES, LOYALTY, MYTHS, REGIONS } from '../data/content';
import { NewsletterForm } from './media';
import { researchStats } from '../data/research-db';
import { ArrowRight, Search, FlaskConical, Scale, ShieldCheck } from 'lucide-react';

/** 舊名稱相容：首頁統計一律來自 data/research-db.ts 的 researchStats()。 */
export const siteStats = researchStats;

function EditorialFocus() {
  const bj = compute('blackjack-inf-s17').a, tcp = compute('tcp-ante-A').a, vp96 = compute('video-poker-job-9-6').a;
  const items = [
    { id: 'blackjack-inf-s17', k: '21 點・無限副牌模型', t: '最佳策略下，莊家優勢 0.5704%', d: `淨贏 ${fmtPct(bj.pWin.toNumber(), 2)}、淨輸 ${fmtPct(bj.pLoss.toNumber(), 2)}、打平 ${fmtPct(bj.pPush.toNumber(), 2)}；TypeScript 與 Python 兩套程式逐位一致。` },
    { id: 'tcp-ante-A', k: '三張撲克・Ante/Play', t: `4 億種組合枚舉：莊家優勢 ${fmtPct(tcp.houseEdge.toNumber(), 2)}`, d: '依馬里蘭州官方規則，C 與 Python 雙實作；最佳跟注門檻由程式算出為 Q-6-4。' },
    { id: 'video-poker-job-9-6', k: '電子撲克・9/6 Jacks or Better', t: `返還率 ${fmtPct(vp96.rtp.toNumber(), 4)} 改以精確分數保存`, d: `補齊淨贏 ${fmtPct(vp96.pWin.toNumber(), 2)}、打平 ${fmtPct(vp96.pPush.toNumber(), 2)} 與標準差 ${vp96.sd.toFixed(3)}。` },
  ];
  return (
    <section className="border-b border-line">
      <Wrap className="grid gap-10 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:py-14">
        <div>
          <div className="font-[Inter] text-xs font-semibold tracking-[0.28em] text-gold">RESEARCH FOCUS・V3.1</div>
          <h2 className="mt-3 text-[30px] font-bold leading-tight sm:text-[36px]">從「仍未確認」，<br />到可以自己重算。</h2>
          <p className="mt-4 text-[16px] leading-relaxed text-mute">這一期完成三項研究。每一個數字都附規則版本、原文出處、精確分數與第二套程式的比對結果；研究程式可以下載，在自己的電腦上重跑。</p>
          <div className="mt-6 flex flex-wrap gap-3"><Btn to="/evidence">研究證據中心<ArrowRight size={16} /></Btn><Btn to="/changelog" variant="ghost">本期修正紀錄</Btn></div>
        </div>
        <ol className="divide-y divide-line border-y border-line">
          {items.map((x, i) => (
            <li key={x.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 py-5">
              <span className="num pt-1 text-sm text-gold">{String(i + 1).padStart(2, '0')}</span>
              <div><div className="text-xs tracking-wide text-mute">{x.k}</div>
                <Link to={`/evidence/${x.id}`} className="mt-1 block text-[19px] font-semibold leading-snug hover:text-gold">{x.t}</Link>
                <p className="mt-1.5 text-sm text-mute">{x.d}</p></div>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}

export default function Home() {
  useSeo({ title: '看懂勝算，更要看懂風險', description: '勝算研究室 ODDS INSIGHT：繁體中文博弈數學、統計機率、全球規則與會員經濟知識研究平台。每一個數字都有依據，每一個結論都有條件。', path: '/' });
  const st = useMemo(siteStats, []);
  const banker = compute('baccarat-8d-banker');
  return (
    <>
      {/* 01 Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <Wrap className="grid items-center gap-6 py-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:py-16">
          <div>
            <div className="mb-4 font-[Inter] text-xs font-semibold tracking-[0.28em] text-gold">GLOBAL GAMING INTELLIGENCE</div>
            <h1 className="text-[40px] font-bold leading-[1.08] sm:text-[52px]">勝率很高，<br />為什麼還是會虧？</h1>
            <p className="mt-5 max-w-xl text-[17px] text-mute">透過全球遊戲規則、統計機率、數學研究及會員經濟，理解勝算背後的真相。</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Btn to="/games">探索全球遊戲數學<ArrowRight size={16} /></Btn>
              <Btn to="/lab" variant="ghost"><FlaskConical size={16} />開始免費數學實驗</Btn>
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <Link to="/research" className="text-gold hover:underline">查看研究報告 →</Link>
              <Link to="/about" className="text-mute hover:text-ink">認識勝算研究室 →</Link>
            </div>
            <Panel className="mt-8 grid max-w-xl grid-cols-[auto_minmax(0,1fr)] items-center gap-4 p-4">
              <div className="text-center"><div className="num text-[28px] font-semibold">{fmtPct(banker.a.pWin.toNumber(), 2)}</div><div className="text-xs text-mute">莊注勝率</div></div>
              <div className="border-l border-line pl-4 text-sm">在 8 副牌百家樂的莊、閒、和三個主注中，莊注的勝率最高，但扣除 5% 佣金後，每下注 1 元的長期期望值是 <b className="num text-red">{banker.a.ev.toNumber().toFixed(4)}</b>。<GradeBadge g="S" compact /></div>
            </Panel>
          </div>
          <div className="aspect-[640/520] w-full"><HeroArt /></div>
        </Wrap>
      </section>

      {/* 02 Dashboard */}
      <section className="border-b border-line bg-bg2">
        <Wrap className="py-8">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold">研究資料庫現況 <Link to="/methodology" className="ml-1 align-middle text-xs font-normal text-gold hover:underline">統計口徑說明</Link></h2><span className="text-sm text-mute">即時由資料庫計算・最近更新 <span className="num">{st.lastUpdate}</span></span></div>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['研究主題', `${st.topicsTotal}`, `${st.topicsComplete} 個完成・${st.topicsPartial} 個部分完成（${st.categories} 大分類）`],
              ['研究資料', `${st.records}`, `${st.formalRecords} 筆已計算・${st.unconfirmed} 筆仍未確認`],
              ['完整數學指標', `${st.fullMetrics}`, st.partialMetrics ? `另有 ${st.partialMetrics} 筆只有部分指標` : '已計算的資料全部具備 7 項指標'],
              ['雙實作逐位一致', `${st.dualImpl}/${st.formalRecords}`, `TS×Python ${st.dualTsPy}・C×Python ${st.dualCPy}`],
              ['證據評級 S 級', `${st.grades.S}`, `A 級 ${st.grades.A}・未確認（D）${st.grades.D}`],
              ['互動工具', `${st.tools}`, `已發布課程 ${st.lessonsPublished}／${st.lessonsTotal} 堂`],
            ].map(([l, v, s]) => (
              <div key={l} className="bg-panel p-4"><div className="text-[13px] text-mute">{l}</div><div className="num mt-1 text-[30px] font-semibold text-gold">{v}</div><div className="mt-0.5 text-xs text-mute">{s}</div></div>
            ))}
          </div>
        </Wrap>
      </section>

      <EditorialFocus />

      {/* 03 Categories */}
      <Section kicker="ODDS MATH・全球遊戲數學資料庫" title="十大遊戲研究分類" lead="目錄存在不代表研究已完成。每一類都標示實際完成的主題數與證據狀態。" action={<Btn variant="ghost" to="/games">全部遊戲<ArrowRight size={16} /></Btn>}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
          {CATEGORIES.map((c, i) => {
            const done = c.topics.filter((t) => t.status === '研究完成').length;
            const big = i < 2;
            const target = c.topics.find((t) => t.slug)?.slug;
            return (
              <Link key={c.slug} to={target ? `/games/${target}` : '/games'} className={`group overflow-hidden rounded-xl border border-line bg-panel transition hover:border-gold ${big ? 'lg:col-span-6' : 'lg:col-span-3'}`}>
                <Art k={c.art} label={`${c.zh}主題圖`} className={big ? 'aspect-[16/8]' : 'aspect-[16/10]'} />
                <div className="p-4">
                  <div className="flex items-baseline justify-between gap-2"><h3 className={`${big ? 'text-xl' : 'text-[17px]'} font-bold group-hover:text-gold`}>{c.zh}</h3><span className="font-[Inter] text-[11px] tracking-wider text-mute">{c.en}</span></div>
                  {big && <p className="mt-1.5 text-sm text-mute">{c.blurb}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs"><span className="num text-mute">{c.topics.length} 主題</span><StatusPill s={done ? `${done} 項研究完成` : '研究中'} /></div>
                </div>
              </Link>
            );
          })}
        </div>
      </Section>

      {/* 04 Observatory */}
      <section className="border-y border-line bg-bg2 py-12 sm:py-14">
        <Wrap>
          <div className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
            <div><div className="mb-2 text-sm font-semibold text-gold">勝算數據觀測站</div><h2 className="text-[26px] font-bold sm:text-[32px]">經過驗證的數字，連同它的條件</h2></div>
            <Notice tone="warn">依遊戲排列，不依莊家優勢排序。所有列出的玩法皆為負期望值；這不是投注推薦榜單。</Notice>
          </div>
          <Observatory />
        </Wrap>
      </section>

      {/* Terminal teaser */}
      <section className="border-b border-line">
        <Wrap className="grid gap-6 py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div>
            <div className="font-[Inter] text-xs font-semibold tracking-[0.24em] text-gold">ODDS INTELLIGENCE TERMINAL</div>
            <h2 className="mt-2 text-[26px] font-bold sm:text-[32px]">勝算數據研究終端</h2>
            <p className="mt-3 text-mute">{st.formalRecords} 筆已計算結果與 {st.unconfirmed} 筆仍未確認項目，用同一套 20 個欄位呈現：規則版本、結算單位、淨贏／淨輸／打平、期望值、莊家優勢、RTP、波動率、分母、公式、方法、來源、查核日期、證據評級、研究限制與修正歷史。</p>
            <Btn to="/terminal" className="mt-6">打開研究終端<ArrowRight size={16} /></Btn>
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-[#060b15] p-4 font-mono text-[12.5px] leading-relaxed text-[#c9d4e3]" aria-hidden="true">
            <div className="mb-2 flex justify-between text-[11px] text-[#7d8ba1]"><span>ODDS INSIGHT › TERMINAL</span><span>2026-12-09</span></div>
            {[['baccarat-8d-banker', '45.8597', '1.0579', 'S'], ['roulette-eu-even', '48.6486', '2.7027', 'A'], ['bigsix-co-5', '14.8148', '11.1111', 'S'], ['craps-pass', '49.2929', '1.4141', 'A'], ['video-poker-job-9-6', '—', '0.4561', 'A'], ['blackjack-pending', '仍未確認', '仍未確認', 'D']].map(([id, w, h, g]) => (
              <div key={id} className="grid grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_1.5rem] gap-2 border-t border-[#1b2638] py-1"><span className="truncate">{id}</span><span className="text-right">{w}</span><span className="text-right text-[#e0c88f]">{h}</span><span className="text-right">{g}</span></div>
            ))}
          </div>
        </Wrap>
      </section>

      {/* 05 Myths */}
      <Section kicker="勝算迷思破解" title="五個最常見的數學誤會" action={<Btn variant="ghost" to="/myths">迷思破解專區<ArrowRight size={16} /></Btn>}>
        <MythsInteractive />
      </Section>

      {/* 06 Global */}
      <Section className="border-t border-line" kicker="ODDS INTEL・全球文化及產業研究" title="同樣叫百家樂，規則與制度並不相同" lead="以地區的法律、監管機關、遊戲文化與商業模式為核心。每一筆都標示查核狀態與日期。" action={<Btn variant="ghost" to="/global">全球文化研究<ArrowRight size={16} /></Btn>}>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {REGIONS.filter((r) => ['usa', 'singapore', 'japan', 'taiwan'].includes(r.id)).map((r) => (
            <Link key={r.id} to="/global" className="group overflow-hidden rounded-xl border border-line bg-panel hover:border-gold">
              <Art k={r.art} label={`${r.zh}地區圖`} className="aspect-[16/10]" />
              <div className="p-4"><div className="flex items-center justify-between"><h3 className="text-lg font-bold group-hover:text-gold">{r.zh}</h3><StatusPill s={r.check} /></div><p className="mt-1.5 line-clamp-3 text-sm text-mute">{r.history}</p></div>
            </Link>
          ))}
        </div>
      </Section>

      {/* 07 Travel */}
      <section className="border-y border-line bg-bg2 py-12 sm:py-14">
        <Wrap className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div>
            <div className="mb-2 text-sm font-semibold text-gold">ODDS TRAVEL・全球旅遊會員研究</div>
            <h2 className="text-[26px] font-bold sm:text-[32px]">免費住宿，不等於免費旅遊</h2>
            <p className="mt-3 text-mute">我們研究 {LOYALTY.length} 個酒店、郵輪、航空與消費點數制度的官方條款，並提供真實旅遊成本核算器。只有原本就會購買的服務，才算真正省下的錢。</p>
            <div className="mt-6 flex flex-wrap gap-3"><Btn to="/travel/cost">真實成本核算器</Btn><Btn variant="ghost" to="/loyalty">全球會員經濟</Btn></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[['hotel', '酒店會員', '/travel/hotels'], ['cruise', '郵輪會員', '/travel/cruises'], ['airline', '航空哩程', '/travel/airlines'], ['ledger', '消費點數與成本', '/travel/cost']].map(([k, t, to]) => (
              <Link key={t} to={to} className="group relative overflow-hidden rounded-xl border border-line hover:border-gold">
                <Art k={k as 'hotel'} label={`${t}主題圖`} className="aspect-[4/3]" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10 text-[15px] font-semibold text-[#f5f3ef]">{t}</div>
              </Link>
            ))}
          </div>
        </Wrap>
      </section>

      {/* 08 Lab */}
      <Section kicker="ODDS LAB・勝算實驗室" title="12 個真正可以操作的數學實驗" lead="滑桿、數值輸入、即時計算與動態圖表。所有實驗都使用虛擬數值。" action={<Btn variant="ghost" to="/lab">進入實驗室<ArrowRight size={16} /></Btn>}>
        <div className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {TOOLS.map((t) => (
            <Link key={t.id} to={`/lab/${t.id}`} className="group bg-panel p-5 hover:bg-panel2">
              <div className="num text-xs text-gold">{String(t.no).padStart(2, '0')}</div>
              <div className="mt-1 font-semibold group-hover:text-gold">{t.name}</div>
              <div className="mt-1 text-sm text-mute">{t.short}</div>
            </Link>
          ))}
        </div>
      </Section>

      {/* 09 Audit */}
      <section className="border-y border-line bg-bg2 py-12 sm:py-14">
        <Wrap className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <div className="mb-2 text-sm font-semibold text-gold">獨立研究與數據審核</div>
            <h2 className="text-[26px] font-bold sm:text-[32px]">多數決不是事實驗證</h2>
            <p className="mt-3 text-mute">每一份研究都經過規則正規化、獨立數學核算與官方來源驗證。三份 AI 答案一致但與獨立核算不符，判定仍是錯誤。</p>
            <div className="mt-6 grid grid-cols-3 gap-4">
              <div><div className="num text-[28px] font-semibold text-gold">{st.sources}</div><div className="text-xs text-mute">已登錄原始來源</div></div>
              <div><div className="num text-[28px] font-semibold text-gold">{st.dualImpl}/{st.formalRecords}</div><div className="text-xs text-mute">雙實作逐位一致</div></div>
              <div><div className="num text-[28px] font-semibold text-gold">{st.corrections}</div><div className="text-xs text-mute">公開修正紀錄</div></div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3"><Btn to="/audit"><ShieldCheck size={16} />審核中心</Btn><Btn variant="ghost" to="/methodology">研究方法</Btn><Btn variant="ghost" to="/changelog">修正紀錄</Btn></div>
          </div>
          <ol className="grid gap-2 sm:grid-cols-2">
            {['原始資料', 'AI A／B／C 獨立研究', '規則正規化', '獨立數學核算', '官方來源驗證', '差異裁定', '人工審稿', '正式發布與公開修正'].map((s, i) => (
              <li key={s} className="flex items-center gap-3 rounded-lg border border-line bg-panel p-3"><span className="num grid h-8 w-8 shrink-0 place-items-center rounded-full border border-gold text-sm text-gold">{i + 1}</span><span className="text-[15px]">{s}</span></li>
            ))}
          </ol>
        </Wrap>
      </section>

      {/* 10 Academy */}
      <Section kicker="ODDS ACADEMY・勝算學院" title="六堂完整免費課程，從分母開始" action={<Btn variant="ghost" to="/academy">全部 30 堂課<ArrowRight size={16} /></Btn>}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LESSONS.filter((l) => l.published).map((l) => (
            <Link key={l.slug} to={`/academy/${l.slug}`} className="group overflow-hidden rounded-xl border border-line bg-panel hover:border-gold">
              <Art k={l.art} label={`${l.title}課程封面`} className="aspect-[16/10]" />
              <div className="p-4"><div className="flex items-center gap-2 text-xs"><span className="num text-gold">第 {l.no} 堂</span><StatusPill s={l.level} /><StatusPill s="免費試讀" /></div><div className="mt-2 font-semibold group-hover:text-gold">{l.title}</div><div className="mt-1 line-clamp-2 text-sm text-mute">{l.summary}</div></div>
            </Link>
          ))}
        </div>
      </Section>

      {/* 11 Articles */}
      <section className="border-t border-line py-12 sm:py-14"><Wrap><ArticlesAndNewsletter /></Wrap></section>
    </>
  );
}

function Observatory() {
  const rows = computeAll();
  const [g, setG] = useState<string>('all');
  const [more, setMore] = useState(false);
  const games = [...new Set(rows.map((r) => r.gameSlug))];
  const filtered = rows.filter((r) => g === 'all' || r.gameSlug === g);
  const shown = more || g !== 'all' ? filtered : filtered.filter((r) => ['baccarat-8d-banker', 'baccarat-8d-player', 'baccarat-8d-tie8', 'roulette-eu-even', 'roulette-us-even', 'sicbo-small', 'craps-pass', 'tcp-pairplus-40-30-6-4-1'].includes(r.id));
  const name = (s: string) => GAMES.find((x) => x.slug === s)?.zh ?? s;
  return (
    <>
      <div className="scroll-x mb-4 flex gap-2">{['all', ...games].map((x) => <button key={x} onClick={() => setG(x)} className={`min-h-[40px] shrink-0 rounded-full border px-4 text-sm ${g === x ? 'border-gold text-gold' : 'border-line text-mute hover:text-ink'}`}>{x === 'all' ? '全部' : name(x)}</button>)}</div>
      <div className="overflow-hidden rounded-xl border border-line bg-panel">
        <div className="scroll-x"><table className="stack min-w-[900px] text-[14px]">
          <thead><tr><th>遊戲／玩法</th><th>規則版本與研究條件</th><th className="r">淨贏</th><th className="r">淨輸</th><th className="r">打平</th><th className="r">莊家優勢</th><th className="r">RTP</th><th>審核狀態</th></tr></thead>
          <tbody>{shown.map((r) => (
            <tr key={r.id} className="hover:bg-bg2/60">
              <td data-l="遊戲／玩法"><Link to={`/games/${r.gameSlug}`} className="font-medium hover:text-gold">{name(r.gameSlug)}・{r.bet}</Link></td>
              <td data-l="規則版本" className="text-mute">{r.ruleVersion}<div className="text-xs">{r.method === 'exact-enumeration' ? '精確枚舉' : '封閉公式'}・分母：{r.denominator}</div></td>
              <td data-l="淨贏" className="r num">{fmtPct(r.a.pWin.toNumber())}</td>
              <td data-l="淨輸" className="r num">{fmtPct(r.a.pLoss.toNumber())}</td>
              <td data-l="打平" className="r num">{fmtPct(r.a.pPush.toNumber())}</td>
              <td data-l="莊家優勢" className="r num">{fmtPct(r.a.houseEdge.toNumber())}</td>
              <td data-l="RTP" className="r num">{fmtPct(r.a.rtp.toNumber())}</td>
              <td data-l="審核狀態"><div className="flex flex-col items-start gap-1"><GradeBadge g={RESULT_META[r.id].grade} compact /><span className="text-xs text-mute">{RESULT_META[r.id].status}・{RESULT_META[r.id].audited}</span></div></td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
      {g === 'all' && <div className="mt-4 flex flex-wrap items-center gap-3"><Btn variant="ghost" onClick={() => setMore(!more)}>{more ? '收合為代表性 8 項' : `展開全部 ${rows.length} 項規則版本`}</Btn><Link to="/rules" className="text-sm text-gold hover:underline">前往規則版本資料庫 →</Link></div>}
    </>
  );
}

function MythsInteractive() {
  const [open, setOpen] = useState(MYTHS[0].id);
  const [p, setP] = useState(90);
  const ev = (p / 100) * 1 - (1 - p / 100) * 10;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-2">
        {MYTHS.slice(0, 5).map((m) => (
          <button key={m.id} onClick={() => setOpen(m.id)} aria-expanded={open === m.id} className={`block w-full rounded-xl border p-4 text-left transition ${open === m.id ? 'border-gold bg-panel' : 'border-line hover:border-mute'}`}>
            <div className="flex items-center gap-3"><Scale size={18} className={open === m.id ? 'text-gold' : 'text-mute'} aria-hidden /><span className="text-[17px] font-semibold">{m.myth.replace(' = ', '不等於')}</span></div>
            {open === m.id && <p className="mt-2 pl-8 text-sm text-mute">{m.truth}</p>}
          </button>
        ))}
      </div>
      <Panel className="p-6">
        {open === 'winrate' ? (<>
          <div className="text-sm font-semibold text-gold">互動示範：贏時 +1、輸時 −10</div>
          <label htmlFor="hm-p" className="mt-4 block text-sm">勝率 <span className="num text-[22px] font-semibold">{p}%</span></label>
          <input id="hm-p" type="range" min={50} max={99} value={p} onChange={(e) => setP(Number(e.target.value))} />
          <div className="mt-4 grid grid-cols-2 gap-4"><div><div className="text-xs text-mute">每局期望值</div><div className={`num text-[32px] font-semibold ${ev < 0 ? 'text-red' : 'text-green'}`}>{ev.toFixed(2)}</div></div><div><div className="text-xs text-mute">損益兩平勝率</div><div className="num text-[32px] font-semibold text-gold">90.91%</div></div></div>
          <div className="mt-4 h-3 overflow-hidden rounded bg-bg2"><div className="h-3 rounded-r" style={{ width: `${((p - 50) / 49) * 100}%`, background: ev < 0 ? 'var(--red)' : 'var(--green)' }} /></div>
          <p className="mt-4 text-sm text-mute">勝率要超過 90.91%，期望值才會轉正。在那之前，「大部分時間都在贏」與「長期期望值為負」可以同時成立。</p>
        </>) : (() => { const m = MYTHS.find((x) => x.id === open)!; return (<>
          <div className="text-sm font-semibold text-gold">數學說明</div>
          <p className="mt-3 text-[17px]">{m.truth}</p>
          <p className="mt-3 text-mute">{m.detail}</p>
          <Btn to={`/lab/${m.lab}`} className="mt-6">用實驗驗證<ArrowRight size={16} /></Btn>
        </>); })()}
      </Panel>
    </div>
  );
}

export function ArticlesAndNewsletter() {
  const [q, setQ] = useState('');
  const [col, setCol] = useState('全部');
  const cols = ['全部', ...new Set(ARTICLES.map((a) => a.column))];
  const list = ARTICLES.filter((a) => (col === '全部' || a.column === col) && (a.title + a.dek + a.body.join('')).toLowerCase().includes(q.toLowerCase()));
  const [lead, ...rest] = list;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
      <div>
        <div className="mb-2 text-sm font-semibold text-gold">ODDS WEEKLY・研究文章</div>
        <h2 className="mb-5 text-[26px] font-bold sm:text-[32px]">勝算週報</h2>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1"><span className="sr-only">搜尋文章</span><Search size={16} className="absolute left-3 top-3.5 text-mute" aria-hidden /><input type="text" className="w-full !pl-9" placeholder="搜尋文章，例如：RTP、輪盤" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <select aria-label="欄目" value={col} onChange={(e) => setCol(e.target.value)}>{cols.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        {!lead ? <Notice>沒有符合「{q}」的文章。</Notice> : (
          <div className="grid gap-5 md:grid-cols-2">
            <Link to={`/research/${lead.slug}`} className="group overflow-hidden rounded-xl border border-line bg-panel hover:border-gold md:col-span-2 md:grid md:grid-cols-2">
              <Art k={lead.art} label={lead.title} className="aspect-[16/10] md:aspect-auto md:h-full" />
              <div className="p-5"><div className="text-xs text-gold">{lead.column}</div><h3 className="mt-2 text-[22px] font-bold group-hover:text-gold">{lead.title}</h3><p className="mt-2 text-mute">{lead.dek}</p><div className="mt-4 flex flex-wrap gap-2 text-xs text-mute"><span>{lead.author}</span><span className="num">{lead.date}</span><StatusPill s={lead.status} /></div></div>
            </Link>
            {rest.map((a) => (
              <Link key={a.slug} to={`/research/${a.slug}`} className="group flex gap-4 border-t border-line pt-4">
                <Art k={a.art} label={a.title} className="aspect-square w-24 shrink-0 rounded-lg" />
                <div><div className="text-xs text-gold">{a.column}</div><h3 className="mt-1 font-semibold group-hover:text-gold">{a.title}</h3><div className="mt-1 flex gap-2 text-xs text-mute"><span className="num">{a.date}</span><StatusPill s={a.status} />{a.premium && <StatusPill s="會員內容" />}</div></div>
              </Link>
            ))}
          </div>
        )}
      </div>
      <Panel className="h-fit p-6 lg:sticky lg:top-24"><NewsletterForm compact /></Panel>
    </div>
  );
}
