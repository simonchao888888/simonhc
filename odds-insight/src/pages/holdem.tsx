// 德州撲克經典牌局復刻（V4.2）：逐街精確勝率、補牌、先猜再看答案，以及自己排牌的復刻工具。
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { Btn, Notice, PageHead, Panel, Pill, SourceLinks, Wrap } from '../components/ui';
import { Figure, ReadingSwitch, Rich, StackBar, Term, useLevel, Paper } from '../components/learn';
import { REPLAYS, replayBySlug, type Replay } from '../data/holdem-replays';
import snapRaw from '../data/holdem-replays.json';
import { card, cardLabel, cardStr, categoryOf, CATEGORY_ZH, equity, equityAsync, evaluate, isRed, riverOuts, RANKS, SUITS, SUIT_SYMBOL, type Equity } from '../engine/holdem';
import { NotFound } from './media';
import { ArrowLeft, ArrowRight, Shuffle, Trophy } from 'lucide-react';

type Snap = { board: number; total: number; win: number[]; tie: number };
const SNAP = snapRaw as Record<string, Snap[]>;
const STREET_ZH = ['翻牌前', '翻牌', '轉牌', '河牌'];
const SUIT_ZH: Record<string, string> = { s: '黑桃', h: '紅心', d: '方塊', c: '梅花' };
const pct = (x: number, d = 2) => `${(x * 100).toFixed(d)}%`;
const share = (s: Snap, i: number) => (s.win[i] + s.tie / 2) / s.total;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const frac = (n: number, d: number) => { const g = gcd(n, d) || 1; return `${(n / g).toLocaleString()}/${(d / g).toLocaleString()}`; };

/* ------------------------------- 撲克牌外觀 ------------------------------- */
export function PCard({ c, size = 'md', hidden }: { c?: string; size?: 'sm' | 'md' | 'lg'; hidden?: boolean }) {
  const dim = size === 'lg' ? 'h-[72px] w-[52px] text-[22px]' : size === 'sm' ? 'h-[42px] w-[30px] text-[14px]' : 'h-[58px] w-[42px] text-[18px]';
  if (!c || hidden) return <span aria-label="尚未發出的牌" className={`${dim} inline-flex shrink-0 items-center justify-center rounded-md border border-line bg-bg2 text-mute`}>?</span>;
  const n = card(c);
  const red = isRed(n);
  const r = RANKS[n >> 2] === 'T' ? '10' : RANKS[n >> 2];
  return (
    <span aria-label={`${SUIT_ZH[c[1]]} ${r}`} className={`${dim} inline-flex shrink-0 flex-col items-center justify-center rounded-md border border-[#d8d2c4] bg-[#fbf8f1] font-semibold leading-none shadow-sm ${red ? 'text-[#b3261e]' : 'text-[#1d1d1f]'}`}>
      <span aria-hidden>{r}</span><span aria-hidden className="mt-0.5">{SUIT_SYMBOL[c[1]]}</span>
    </span>
  );
}
const Cards = ({ cs, size, hideFrom = 99 }: { cs: string[]; size?: 'sm' | 'md' | 'lg'; hideFrom?: number }) => <span className="inline-flex flex-wrap gap-1.5">{cs.map((c, i) => <PCard key={i} c={c} size={size} hidden={i >= hideFrom} />)}</span>;

/** 兩人勝率長條：左＝玩家一獨贏、中＝平分、右＝玩家二獨贏 */
function EqBar({ s, names }: { s: Snap; names: [string, string] }) {
  return <StackBar parts={[
    { label: `${names[0]} 獨贏`, value: s.win[0], tone: 'gold', text: `${pct(s.win[0] / s.total)}（${s.win[0].toLocaleString()} 種）` },
    { label: '平分底池', value: s.tie, tone: 'mute', text: `${pct(s.tie / s.total)}（${s.tie.toLocaleString()} 種）` },
    { label: `${names[1]} 獨贏`, value: s.win[1], tone: 'blue', text: `${pct(s.win[1] / s.total)}（${s.win[1].toLocaleString()} 種）` },
  ]} />;
}

/** 四個時點的勝率變化（同一條座標軸，0–100%） */
function SwingChart({ r }: { r: Replay }) {
  const s = SNAP[r.slug];
  const W = 640, H = 240, L = 44, R = 118, T = 22, B = 36;
  const x = (i: number) => L + (i * (W - L - R)) / 3;
  const y = (v: number) => T + (1 - v) * (H - T - B);
  const names = r.players.map((p) => p.name.split('（')[0].split(' ').pop()!) as [string, string];
  const series = [0, 1].map((p) => s.map((st) => share(st, p)));
  const colors = ['var(--s2)', 'var(--s1)'];
  const endGap = Math.abs(series[0][3] - series[1][3]) < 0.12;
  return (
    <Figure title="勝率怎麼一路變化" meta={{ what: '每一條街發完後，把剩下的公共牌全部列舉一次，算出兩人各自能拿走底池的比例（平分算一半）。', unit: '底池份額（%）', source: '本站德州撲克引擎完整枚舉；C 與 Python 獨立重算一致', assume: '兩人都攤牌到底，不考慮棄牌', takeaway: `翻牌前 ${names[0]} 的勝率是 ${pct(series[0][0], 1)}，到河牌變成 ${pct(series[0][3], 1)}。大落差通常發生在翻牌。` }} legend={[{ label: names[0], tone: 'gold' }, { label: names[1], tone: 'blue' }]}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[760px]" role="img" aria-label={`${names[0]} 四個時點勝率：${series[0].map((v) => pct(v, 1)).join('、')}`}>
        {[0, 0.25, 0.5, 0.75, 1].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={v === 0.5 ? 1 : 0.6} strokeDasharray={v === 0.5 ? '4 4' : undefined} /><text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="var(--mute)">{v * 100}%</text></g>)}
        {STREET_ZH.map((t, i) => <text key={t} x={x(i)} y={H - 12} textAnchor="middle" fontSize="14" fill="var(--mute)">{t}</text>)}
        {series.map((ser, p) => (
          <g key={p}>
            <polyline fill="none" stroke={colors[p]} strokeWidth={2} points={ser.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
            {ser.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={5} fill={colors[p]} stroke="var(--panel)" strokeWidth={2}><title>{`${names[p]}・${STREET_ZH[i]}：${pct(v, 2)}`}</title></circle>)}
            <text x={W - R + 10} y={y(ser[3]) + 4 + (endGap ? (p === 0 ? -8 : 8) : 0)} fontSize="14" fill="var(--ink)">{names[p]} {pct(ser[3], 0)}</text>
          </g>
        ))}
        {series[0].slice(0, 3).map((v, i) => <text key={i} x={x(i)} y={y(v) - 10} textAnchor="middle" fontSize="13" fill="var(--ink)">{pct(v, 1)}</text>)}
      </svg>
      <table className="mt-3 w-full text-sm sm:hidden"><thead><tr><th className="text-left">時點</th><th className="r">{names[0]}</th><th className="r">{names[1]}</th></tr></thead><tbody>{STREET_ZH.map((t, i) => <tr key={t}><td>{t}</td><td className="r num">{pct(series[0][i], 1)}</td><td className="r num">{pct(series[1][i], 1)}</td></tr>)}</tbody></table>
    </Figure>
  );
}

/* ------------------------------- 復刻詳頁 ------------------------------- */
export function HoldemReplay({ slug }: { slug: string }) {
  const r = replayBySlug(slug);
  const lv = useLevel();
  const [step, setStep] = useState(0);
  const [guess, setGuess] = useState<Record<number, number>>({});
  useSeo({ title: r ? `${r.title}｜德州牌局復刻` : '找不到牌局', description: r ? `${r.question}${r.one}` : '', path: `/holdem-replay/${slug}`, type: 'Article', noindex: !r, breadcrumb: [{ name: '德州牌局復刻', path: '/holdem-replay' }, { name: r?.title ?? '', path: `/holdem-replay/${slug}` }] });
  const outs = useMemo(() => {
    if (!r) return null;
    const holes = r.players.map((p) => p.cards.map(card));
    const b4 = r.board.slice(0, 4).map(card);
    const e = equity(holes, b4);
    const trail = e.share[0] < e.share[1] ? 0 : 1;
    return { trail, ...riverOuts(holes, b4, trail) };
  }, [r]);
  if (!r) return <NotFound />;
  const s = SNAP[r.slug];
  const names = r.players.map((p) => p.name.split('（')[0]) as [string, string];
  const keys = ['preflop', 'flop', 'turn', 'river'] as const;
  const shown = [0, 3, 4, 5][step];
  const st = s[step];
  const revealed = guess[step] !== undefined || lv === 'pro';
  const leader = share(st, 0) > share(st, 1) ? 0 : share(st, 1) > share(st, 0) ? 1 : -1;
  const finalHands = r.players.map((p) => CATEGORY_ZH[categoryOf(evaluate([...p.cards, ...r.board].map(card)))]);
  return (
    <>
      <PageHead kicker={`德州牌局復刻・${r.event}`} title={r.title} lead={r.question} crumbs={[{ name: '德州牌局復刻', path: '/holdem-replay' }, { name: String(r.year), path: `/holdem-replay/${r.slug}` }]}>
        <div className="mt-4"><ReadingSwitch /></div>
      </PageHead>
      <Wrap className="space-y-8 py-8">
        <Paper><p className="reading m-0"><Rich text={r.one} /></p></Paper>
        {!r.showdown && <Notice tone="warn" title="這手牌沒有攤牌">實際上一方在河牌棄牌了。下面的河牌勝率是「如果兩人都翻牌比大小」的結果，用來說明牌力與下注結果可以完全不同。</Notice>}

        <div className="grid gap-4 sm:grid-cols-2">
          {r.players.map((p, i) => (
            <Panel key={p.name} className="flex items-center gap-4 p-4">
              <Cards cs={p.cards} size="lg" />
              <div><div className="font-semibold"><span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-sm ${i ? 'bg-[var(--s1)]' : 'bg-[var(--s2)]'}`} />{p.name}</div><div className="text-sm text-mute">{p.note}</div>{step === 3 && <div className="mt-1 text-sm">最後牌型：<b>{finalHands[i]}</b></div>}</div>
            </Panel>
          ))}
        </div>

        {lv === 'r30' ? (
          <>
            <SwingChart r={r} />
            <Panel className="p-5"><div className="mb-1 flex items-center gap-2 font-semibold"><Trophy size={16} className="text-gold" />結果</div><p className="m-0">{r.result}</p><p className="mt-3 mb-0"><b className="text-gold">一句話學到：</b>{r.lesson}</p></Panel>
            <p className="text-sm text-mute">想一條街一條街看牌、先猜再看答案？切換到「3 分鐘理解」。</p>
          </>
        ) : (
          <>
            <section aria-label="逐街復刻">
              <div className="mb-3 flex flex-wrap items-center gap-2" role="tablist" aria-label="選擇街">
                {STREET_ZH.map((t, i) => <button key={t} role="tab" aria-selected={step === i} onClick={() => setStep(i)} className={`min-h-[40px] rounded-md px-3 text-sm ${step === i ? 'bg-gold font-semibold text-bg' : 'border border-line text-mute hover:text-ink'}`}>{i + 1}. {t}</button>)}
              </div>
              <Panel className="space-y-5 p-5">
                <div><div className="mb-2 text-sm text-mute">公共牌（{shown} / 5 張）</div><Cards cs={r.board} size="lg" hideFrom={shown} /></div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div><div className="text-sm font-semibold">場上發生什麼</div><p className="mt-1">{r.streets[keys[step]].action}</p></div>
                  <div><div className="text-sm font-semibold">白話解讀</div><p className="mt-1"><Rich text={r.streets[keys[step]].plain} /></p></div>
                </div>
                {!revealed ? (
                  <div className="rounded-lg bg-bg2 p-4">
                    <div className="font-semibold">先猜猜看：這時候誰領先？</div>
                    <div className="mt-3 flex flex-wrap gap-2">{names.map((n, i) => <Btn key={n} variant="ghost" onClick={() => setGuess({ ...guess, [step]: i })}>{n}</Btn>)}<Btn variant="quiet" onClick={() => setGuess({ ...guess, [step]: -1 })}>直接看答案</Btn></div>
                  </div>
                ) : (
                  <div>
                    {guess[step] !== undefined && guess[step] >= 0 && <p className={`mb-2 font-semibold ${guess[step] === leader ? 'text-green' : 'text-red'}`}>{guess[step] === leader ? '猜對了。' : leader < 0 ? '其實兩人勝率一樣。' : `不是喔，領先的是 ${names[leader as 0 | 1]}。`}</p>}
                    <div className="mb-2 text-sm font-semibold">{STREET_ZH[step]}後的精確勝率（共 {st.total.toLocaleString()} 種剩餘公共牌）</div>
                    <EqBar s={st} names={names} />
                  </div>
                )}
                {step === 2 && outs && revealed && (
                  <div className="rounded-lg border border-line p-4">
                    <div className="font-semibold"><Term id="outs">補牌</Term>：{names[outs.trail]} 還能靠哪幾張河牌？</div>
                    <p className="mt-1 text-sm text-mute">剩下 44 張未知的牌中，能讓落後的 {names[outs.trail]} 獨贏 {outs.wins.length} 張、平分 {outs.ties.length} 張。</p>
                    {outs.wins.length + outs.ties.length > 0 ? (
                      <div className="mt-2 space-y-2">
                        {outs.wins.length > 0 && <div className="flex flex-wrap items-center gap-2"><span className="w-12 text-sm">獨贏</span><Cards cs={outs.wins.map(cardStr)} size="sm" /></div>}
                        {outs.ties.length > 0 && <div className="flex flex-wrap items-center gap-2"><span className="w-12 text-sm">平分</span><Cards cs={outs.ties.map(cardStr)} size="sm" /></div>}
                      </div>
                    ) : <p className="mt-2 font-semibold">一張都沒有：轉牌時勝負已定。</p>}
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <Btn variant="quiet" disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft size={16} />上一條街</Btn>
                  <Btn variant="ghost" disabled={step === 3} onClick={() => setStep(step + 1)}>發下一條街<ArrowRight size={16} /></Btn>
                </div>
              </Panel>
            </section>
            <SwingChart r={r} />
            <div className="grid gap-4 lg:grid-cols-3">
              <Panel className="p-5"><div className="mb-1 font-semibold">結果</div><p className="m-0">{r.result}</p></Panel>
              <Panel className="p-5"><div className="mb-1 font-semibold">學到什麼</div><p className="m-0"><Rich text={r.lesson} /></p></Panel>
              <Panel className="p-5"><div className="mb-1 font-semibold">常見誤解</div><p className="m-0">{r.myth}</p></Panel>
            </div>
          </>
        )}

        {lv === 'pro' && (
          <Panel className="p-5">
            <div className="mb-3 font-semibold">精確計數（專業研究）</div>
            <div className="scroll-x"><table className="min-w-[620px] text-[13px]">
              <thead><tr><th>時點</th><th className="r">剩餘公共牌組合</th><th className="r">{names[0]} 獨贏</th><th className="r">平分</th><th className="r">{names[1]} 獨贏</th><th className="r">{names[0]} 底池份額（分數）</th></tr></thead>
              <tbody>{s.map((x, i) => <tr key={i}><td>{STREET_ZH[i]}</td><td className="r num">{x.total.toLocaleString()}</td><td className="r num">{x.win[0].toLocaleString()}</td><td className="r num">{x.tie.toLocaleString()}</td><td className="r num">{x.win[1].toLocaleString()}</td><td className="r num">{frac(2 * x.win[0] + x.tie, 2 * x.total)}</td></tr>)}</tbody>
            </table></div>
            <p className="mt-3 text-sm text-mute">方法：每個時點把剩下的公共牌全部列舉（翻牌前 C(48,5) = 1,712,304 種），逐一比較 7 張牌的最佳 5 張。網站引擎（TypeScript，位元遮罩直接評估 7 張）、C 求解器（21 組 5 張排序比較）與 Python（Counter 分組）三套寫法結果逐數相同，紀錄見<Link to="/evidence" className="text-gold underline underline-offset-2">研究證據中心</Link>。</p>
          </Panel>
        )}

        <Panel className="p-5"><div className="mb-2 font-semibold">牌面與來源</div><p className="mb-3 text-sm text-mute">{r.cardsSource}</p><SourceLinks ids={r.sources} /></Panel>
        <Notice tone="risk" title="本頁的用途">只復刻已公開的歷史牌局，用來理解機率怎麼隨資訊改變。本站不提供即時牌局建議，也不評論任何人該不該跟注。</Notice>
        <div className="flex flex-wrap gap-2"><Btn variant="ghost" to="/holdem-replay">看其他經典牌局</Btn><Btn variant="quiet" to="/holdem-replay/custom"><Shuffle size={16} />自己排一手牌</Btn></div>
      </Wrap>
    </>
  );
}

/* ------------------------------- 復刻總覽 ------------------------------- */
export function HoldemHub() {
  useSeo({ title: '德州撲克經典牌局復刻：一條街一條街看勝率怎麼翻轉', description: '復刻 1988 陳強 vs. Seidel、2000 Ferguson vs. Cloutier、2003 Moneymaker 詐唬與冠軍手、2005 Hachem 7-3 等世界大賽名局，逐街精確計算勝率與補牌。', path: '/holdem-replay', breadcrumb: [{ name: '德州牌局復刻', path: '/holdem-replay' }] });
  const swings = REPLAYS.map((r) => { const s = SNAP[r.slug]; return { r, pre: share(s[0], 0), flop: share(s[1], 0), win: share(s[3], 0) }; });
  return (
    <>
      <PageHead kicker="德州牌局復刻・HOLD'EM REPLAY" title="世界大賽名局，一條街一條街重新算一次" lead="同樣兩手牌，翻牌前是一個勝率，翻牌後可能完全相反。我們把歷史上最有名的幾手牌重新發一次，每一條街都把剩下的牌全部算完。" crumbs={[{ name: '德州牌局復刻', path: '/holdem-replay' }]} />
      <Wrap className="space-y-8 py-8">
        <Paper><p className="reading m-0">這裡的「勝率」叫做 <Term id="equity">牌局勝率</Term>：假設兩人都不棄牌、把公共牌發完，各自能拿走底池的比例。它不是靠模擬猜的，而是把所有可能的公共牌一張不漏地列出來算。</p></Paper>
        <div className="grid gap-5 lg:grid-cols-2">
          {swings.map(({ r, pre, flop, win }) => (
            <Link key={r.slug} to={`/holdem-replay/${r.slug}`} className="group block rounded-xl border border-line bg-panel p-5 hover:border-gold">
              <div className="flex flex-wrap items-center gap-2 text-sm text-mute"><span className="num">{r.year}</span><span>{r.event}</span>{!r.showdown && <Pill tone="gold">沒有攤牌</Pill>}</div>
              <h2 className="mt-1 text-lg font-bold group-hover:text-gold">{r.title}</h2>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                {r.players.map((p) => <div key={p.name} className="flex items-center gap-2"><Cards cs={p.cards} size="sm" /><span className="text-sm">{p.name.split('（')[0]}</span></div>)}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                <div><dt className="text-xs text-mute">翻牌前</dt><dd className="num m-0 font-semibold">{pct(pre, 1)}</dd></div>
                <div><dt className="text-xs text-mute">翻牌後</dt><dd className="num m-0 font-semibold">{pct(flop, 1)}</dd></div>
                <div><dt className="text-xs text-mute">河牌</dt><dd className="num m-0 font-semibold">{pct(win, 0)}</dd></div>
              </dl>
              <p className="mt-1 text-xs text-mute">以上為 {r.players[0].name.split('（')[0]} 的底池份額</p>
            </Link>
          ))}
        </div>
        <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div><div className="font-semibold">自己排一手牌</div><p className="m-0 text-sm text-mute">選兩人的底牌和任意張公共牌，網站會完整列舉剩下的牌，算出精確勝率。</p></div>
          <Btn to="/holdem-replay/custom"><Shuffle size={16} />開始排牌</Btn>
        </Panel>
        <div className="grid gap-4 sm:grid-cols-2">
          <Notice title="想知道撲克 AI 怎麼打敗職業玩家？">看<Link to="/advantage-play/libratus-2017" className="text-gold underline underline-offset-2">Libratus 與 Pluribus 的故事</Link>，以及其他<Link to="/advantage-play#cases" className="text-gold underline underline-offset-2">優勢玩家經典案例</Link>。</Notice>
          <Notice tone="risk" title="不是牌桌建議">本專區只做歷史復刻與機率教育，不提供即時牌局決策。德州撲克是玩家對玩家，場館收取<Term id="rake">抽水</Term>，所有玩家合計的長期結果為負。</Notice>
        </div>
      </Wrap>
    </>
  );
}

/* ------------------------------- 自己排一手牌 ------------------------------- */
const SLOT_LABEL = ['玩家一 第 1 張', '玩家一 第 2 張', '玩家二 第 1 張', '玩家二 第 2 張', '翻牌 1', '翻牌 2', '翻牌 3', '轉牌', '河牌'];
export function HoldemSandbox() {
  useSeo({ title: '自己排一手德州撲克：精確勝率計算', description: '選擇兩位玩家的底牌與公共牌，完整列舉剩下的公共牌，算出精確勝率、平分機率與最後牌型分布。', path: '/holdem-replay/custom', breadcrumb: [{ name: '德州牌局復刻', path: '/holdem-replay' }, { name: '自己排一手牌', path: '/holdem-replay/custom' }] });
  const [slots, setSlots] = useState<(string | null)[]>(['As', 'Ah', 'Kd', 'Kc', null, null, null, null, null]);
  const [active, setActive] = useState(4);
  const [res, setRes] = useState<Equity | null>(null);
  const [prog, setProg] = useState<number | null>(null);
  const cancel = useRef({ cancelled: false });
  const used = new Set(slots.filter(Boolean) as string[]);
  const holesOk = slots.slice(0, 4).every(Boolean);
  const board = slots.slice(4).filter(Boolean) as string[];
  const boardOk = [0, 3, 4, 5].includes(board.length) && slots.slice(4, 4 + board.length).every(Boolean);
  const key = slots.join(',');
  useEffect(() => { cancel.current.cancelled = true; setRes(null); setProg(null); }, [key]);
  const pick = (c: string) => {
    if (used.has(c)) return;
    const next = slots.slice(); next[active] = c; setSlots(next);
    const empty = next.findIndex((x, i) => !x && i > active);
    if (empty >= 0) setActive(empty);
  };
  const run = async () => {
    if (!holesOk || !boardOk) return;
    const sig = { cancelled: false }; cancel.current = sig;
    const holes = [[card(slots[0]!), card(slots[1]!)], [card(slots[2]!), card(slots[3]!)]];
    setProg(0);
    const e = await equityAsync(holes, board.map(card), (p) => setProg(p), sig);
    if (e && !sig.cancelled) { setRes(e); setProg(null); }
  };
  const loadReplay = (slug: string) => { const r = replayBySlug(slug); if (r) { setSlots([...r.players[0].cards, ...r.players[1].cards, ...r.board.slice(0, 3), null, null]); setActive(7); } };
  const snapLike: Snap | null = res ? { board: board.length, total: res.total, win: res.win, tie: res.tie[0] } : null;
  return (
    <>
      <PageHead kicker="德州牌局復刻・自己排牌" title="自己排一手牌，看精確勝率" lead="先點一個位置，再從下面選牌。公共牌可以留空（翻牌前）、放 3 張（翻牌）、4 張（轉牌）或 5 張（河牌）。" crumbs={[{ name: '德州牌局復刻', path: '/holdem-replay' }, { name: '自己排一手牌', path: '/holdem-replay/custom' }]} />
      <Wrap className="space-y-6 py-8">
        <Panel className="space-y-4 p-5">
          {[[0, 2, '玩家一'], [2, 4, '玩家二'], [4, 9, '公共牌']].map(([a, b, t]) => (
            <div key={t as string} className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-sm font-semibold">{t}</span>
              {slots.slice(a as number, b as number).map((c, k) => {
                const i = (a as number) + k;
                return (
                  <button key={i} type="button" aria-label={`${SLOT_LABEL[i]}：${c ? cardLabel(card(c)) : '空'}`} aria-pressed={active === i} onClick={() => setActive(i)} className={`rounded-lg p-0.5 ${active === i ? 'ring-2 ring-gold' : ''}`}><PCard c={c ?? undefined} /></button>
                );
              })}
              {(t as string) === '公共牌' && <Btn variant="quiet" onClick={() => { const n = slots.slice(); for (let i = 4; i < 9; i++) n[i] = null; setSlots(n); setActive(4); }}>清空公共牌</Btn>}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <Btn variant="quiet" disabled={!slots[active]} onClick={() => { const n = slots.slice(); n[active] = null; setSlots(n); }}>移除選取的牌</Btn>
            <label className="inline-flex items-center gap-2 text-sm"><span className="text-mute">載入經典牌局的翻牌：</span>
              <select className="min-h-[40px] rounded-md border border-line bg-bg2 px-2" onChange={(e) => e.target.value && loadReplay(e.target.value)} defaultValue=""><option value="">選擇</option>{REPLAYS.map((r) => <option key={r.slug} value={r.slug}>{r.year} {r.players.map((p) => p.name.split('（')[0]).join(' vs ')}</option>)}</select>
            </label>
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="mb-2 text-sm text-mute">現在要放：<b className="text-ink">{SLOT_LABEL[active]}</b></div>
          <div className="space-y-1.5">{SUITS.split('').map((su) => (
            <div key={su} className="scroll-x flex gap-1">{RANKS.split('').reverse().map((rk) => { const c = rk + su; const taken = used.has(c); return <button key={c} type="button" disabled={taken} onClick={() => pick(c)} aria-label={`選擇 ${cardLabel(card(c))}`} className={`rounded-md ${taken ? 'opacity-25' : 'hover:-translate-y-0.5'}`}><PCard c={c} size="sm" /></button>; })}</div>
          ))}</div>
        </Panel>

        <div className="flex flex-wrap items-center gap-3">
          <Btn onClick={run} disabled={!holesOk || !boardOk || prog !== null}>計算精確勝率</Btn>
          {!boardOk && <span className="text-sm text-red">公共牌請放 0、3、4 或 5 張，並從翻牌 1 開始依序放。</span>}
          {prog !== null && <span className="text-sm text-mute" role="status">正在列舉全部公共牌… {Math.round(prog * 100)}%</span>}
        </div>

        {snapLike && (
          <Panel className="space-y-3 p-5" >
            <div className="font-semibold">{STREET_ZH[[0, 3, 4, 5].indexOf(board.length)]}的精確勝率（共列舉 {snapLike.total.toLocaleString()} 種剩餘公共牌）</div>
            <EqBar s={snapLike} names={['玩家一', '玩家二']} />
            <p className="m-0 text-sm text-mute">底池份額：玩家一 {pct(share(snapLike, 0))}、玩家二 {pct(share(snapLike, 1))}（平分算一半）。這是完整列舉的精確值，不是模擬估計。</p>
          </Panel>
        )}
        <Notice tone="risk" title="用途說明">這是機率教育工具，幫助理解「資訊越多，勝率怎麼變」。它不知道對手的真實底牌，也不提供任何牌桌上的行動建議。</Notice>
      </Wrap>
    </>
  );
}
