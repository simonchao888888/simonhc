// V4.1 圖像化教學元件：每張圖都必須說明「代表什麼、單位、圖例、資料來源、研究假設、核心結論」。
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link } from '../lib/router';
import { useStore, setReading, setPaper, type ReadingLevel } from '../lib/store';
import { fill, row } from '../lib/plain';
import { GLOSSARY } from '../data/glossary';
import { BookOpen, Clock, X } from 'lucide-react';

/* ------------------------------ 閱讀深度切換 ------------------------------ */
export const LEVELS: { id: ReadingLevel; label: string; hint: string }[] = [
  { id: 'r30', label: '30 秒看懂', hint: '一句話、一個例子、一張圖' },
  { id: 'r3', label: '3 分鐘理解', hint: '原理、情境、常見錯誤、小測驗' },
  { id: 'pro', label: '專業研究', hint: '公式、規則版本、程式與來源' },
];
export function ReadingSwitch({ times }: { times?: Partial<Record<ReadingLevel, string>> }) {
  const lv = useStore((s) => s.reading);
  return (
    <div role="tablist" aria-label="閱讀深度" className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-bg2 p-1">
      {LEVELS.map((l) => (
        <button key={l.id} role="tab" aria-selected={lv === l.id} title={l.hint} onClick={() => setReading(l.id)}
          className={`min-h-[44px] rounded-lg px-3.5 text-left text-sm font-medium ${lv === l.id ? 'bg-gold text-[color:var(--on-gold)]' : 'text-mute hover:text-ink'}`}>
          {l.label}{times?.[l.id] && <span className="ml-1.5 text-xs opacity-80">{times[l.id]}</span>}
        </button>
      ))}
    </div>
  );
}
export const useLevel = () => useStore((s) => s.reading);
export const atLeast = (lv: ReadingLevel, min: ReadingLevel) => ['r30', 'r3', 'pro'].indexOf(lv) >= ['r30', 'r3', 'pro'].indexOf(min);

/** 舒適閱讀（淺色紙張）切換＋外框 */
export function Paper({ children, className = '' }: { children: ReactNode; className?: string }) {
  const on = useStore((s) => s.paper);
  return <div className={`${on ? 'paper' : ''} reading ${className}`}>{children}</div>;
}
export function PaperToggle() {
  const on = useStore((s) => s.paper);
  return <button onClick={() => setPaper(!on)} aria-pressed={on} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-mute hover:text-ink"><BookOpen size={15} />{on ? '舒適閱讀：開' : '舒適閱讀：關'}</button>;
}
export const ReadTime = ({ t }: { t: string }) => <span className="inline-flex items-center gap-1 text-xs text-mute"><Clock size={13} />{t}</span>;

/* ------------------------------ 術語彈出說明 ------------------------------ */
export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const t = GLOSSARY.find((x) => x.id === id);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const pid = useId();
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', off);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', off); };
  }, [open]);
  if (!t) return <>{children}</>;
  return (
    <span ref={ref} className="relative inline">
      <button type="button" className="term" aria-expanded={open} aria-controls={pid} onClick={() => setOpen(!open)}>{children ?? t.zh}</button>
      {open && (
        <span id={pid} role="dialog" aria-label={`${t.zh} 的解釋`} className="term-pop">
          <span className="flex items-start justify-between gap-2"><span className="font-semibold">{t.zh} <span className="font-[Inter] text-xs font-normal opacity-70">{t.en}</span></span><button type="button" aria-label="關閉" onClick={() => setOpen(false)} className="shrink-0 opacity-70"><X size={14} /></button></span>
          <span className="mt-1 block">{fill(t.one)}</span>
          <Link to={`/dictionary/${t.id}`} className="mt-1.5 inline-block text-xs underline underline-offset-2">完整解釋與例子 →</Link>
        </span>
      )}
    </span>
  );
}

/** 解析文字：先填入研究數字，再把 [[術語ID|顯示文字]] 轉成可點的術語說明。 */
export function Rich({ text }: { text: string }) {
  const parts = fill(text).split(/(\[\[[^\]]+\]\])/g);
  return <>{parts.map((p, i) => { const m = p.match(/^\[\[([^|\]]+)(?:\|([^\]]+))?\]\]$/); return m ? <Term key={i} id={m[1]}>{m[2]}</Term> : <span key={i}>{p}</span>; })}</>;
}
/** 去掉術語標記的純文字（SEO 描述、搜尋用） */
export const plainText = (s: string) => fill(s).replace(/\[\[([^|\]]+)(?:\|([^\]]+))?\]\]/g, (_m, id: string, label?: string) => label ?? GLOSSARY.find((g) => g.id === id)?.zh ?? id);

/* ------------------------------ 圖表外框 ------------------------------ */
export interface FigMeta { what: string; unit: string; source: string; assume: string; takeaway: string }
export function Figure({ title, meta, legend, children }: { title: string; meta: FigMeta; legend?: { label: string; tone: Tone }[]; children: ReactNode }) {
  return (
    <figure className="rounded-xl border border-line bg-panel p-4 sm:p-5">
      <figcaption className="mb-3"><div className="font-semibold">{title}</div><div className="mt-0.5 text-sm text-mute"><Rich text={meta.what} /></div></figcaption>
      {legend && <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute" aria-label="圖例">{legend.map((l) => <li key={l.label} className="inline-flex items-center gap-1.5"><span className={`inline-block h-2.5 w-2.5 rounded-sm ${TONE[l.tone]}`} />{l.label}</li>)}</ul>}
      {children}
      <div className="mt-3 rounded-lg bg-bg2 px-3 py-2 text-[14px]"><span className="font-semibold text-gold">看懂這張圖：</span><Rich text={meta.takeaway} /></div>
      <dl className="mt-2 grid gap-x-4 gap-y-0.5 text-xs text-mute sm:grid-cols-3"><div><dt className="inline">單位：</dt><dd className="inline">{meta.unit}</dd></div><div><dt className="inline">資料：</dt><dd className="inline"><Rich text={meta.source} /></dd></div><div><dt className="inline">假設：</dt><dd className="inline"><Rich text={meta.assume} /></dd></div></dl>
    </figure>
  );
}
export type Tone = 'gold' | 'red' | 'blue' | 'green' | 'mute' | 'purple';
export const TONE: Record<Tone, string> = { gold: 'bg-[var(--s2)]', red: 'bg-red', blue: 'bg-[var(--s1)]', green: 'bg-[var(--s3)]', mute: 'bg-[color:var(--line)]', purple: 'bg-[var(--s4)]' };

/** 依最大餘數法把比例分配成 100 格 */
export function to100(parts: number[]) {
  const sum = parts.reduce((a, b) => a + b, 0) || 1;
  const raw = parts.map((p) => (p / sum) * 100);
  const out = raw.map(Math.floor);
  let rest = 100 - out.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (rest > 0) { out[i]++; rest--; } });
  return out;
}

export function Grid100({ parts, person }: { parts: { label: string; value: number; tone: Tone }[]; person?: boolean }) {
  const counts = to100(parts.map((p) => p.value));
  const cells = parts.flatMap((p, i) => Array.from({ length: counts[i] }, () => p.tone));
  return (
    <div>
      <div role="img" aria-label={parts.map((p, i) => `${p.label} ${counts[i]} 格`).join('，')} className="grid max-w-[360px] grid-cols-10 gap-[3px]">
        {cells.map((t, i) => person ? <svg key={i} viewBox="0 0 10 14" className="w-full" aria-hidden><circle cx="5" cy="3.2" r="2.6" className={`fill-current ${TXT[t]}`} /><path d="M1 14v-4.5a4 4 0 0 1 8 0V14z" className={`fill-current ${TXT[t]}`} /></svg> : <span key={i} className={`aspect-square rounded-[3px] ${TONE[t]}`} />)}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 text-sm">{parts.map((p, i) => <li key={p.label}><span className={`mr-1 inline-block h-2.5 w-2.5 rounded-sm ${TONE[p.tone]}`} />{p.label} <b className="num">{counts[i]}</b> 格</li>)}</ul>
    </div>
  );
}
const TXT: Record<Tone, string> = { gold: 'text-[var(--s2)]', red: 'text-red', blue: 'text-[var(--s1)]', green: 'text-[var(--s3)]', mute: 'text-line', purple: 'text-[var(--s4)]' };

export function StackBar({ parts }: { parts: { label: string; value: number; tone: Tone; text?: string }[] }) {
  const sum = parts.reduce((a, b) => a + b.value, 0) || 1;
  return (
    <div>
      <div className="flex h-7 w-full overflow-hidden rounded-md" role="img" aria-label={parts.map((p) => `${p.label} ${p.text ?? ''}`).join('，')}>
        {parts.map((p) => <div key={p.label} className={`${TONE[p.tone]} border-r-2 border-[color:var(--panel)] last:border-r-0`} style={{ width: `${(p.value / sum) * 100}%` }} />)}
      </div>
      <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-3">{parts.map((p) => <li key={p.label}><span className={`mr-1.5 inline-block h-2.5 w-2.5 rounded-sm ${TONE[p.tone]}`} />{p.label} <b className="num">{p.text}</b></li>)}</ul>
    </div>
  );
}

/** 每 100 元累計投入的理論平均回收 */
export function Per100({ id, compact }: { id: string; compact?: boolean }) {
  const r = row(id);
  if (!r || r.rtp === null || r.he === null) return null;
  const back = r.rtp * 100, lose = r.he * 100;
  const body = (
    <div>
      <div className="flex h-7 w-full overflow-hidden rounded-md" role="img" aria-label={`每 100 元理論平均回收 ${back.toFixed(2)} 元，平均損失 ${lose.toFixed(2)} 元`}>
        <div className="bg-[var(--s1)]" style={{ width: `${Math.min(back, 100)}%` }} />
        <div className="bg-red" style={{ width: `${Math.max(lose, 0.6)}%` }} />
      </div>
      <p className="mt-2 text-[15px]">每 100 元<b>累計投入</b>，按照這個規則長期平均約回收 <b className="num">{back.toFixed(2)}</b> 元、損失 <b className="num text-red">{lose.toFixed(2)}</b> 元。</p>
      {!compact && <p className="mt-1 text-xs text-mute">「累計投入」是所有下注金額加起來，不是你帶去的本金；這是理論平均，不是單次結果，也不是獲勝機率。分母：{r.unit}</p>}
    </div>
  );
  if (compact) return body;
  return <Figure title={`每 100 元的長期平均：${r.game}・${r.bet}`} meta={{ what: '把複雜的機率換算成「每投入 100 元，長期平均回收多少」。', unit: '新台幣元（虛擬換算，以累計投入計）', source: `本站研究 ${r.id}（${r.grade} 級）`, assume: r.ruleVersion, takeaway: `回收的 ${back.toFixed(2)} 元只是「極長期的平均」。實際玩 100 元，結果可能全輸，也可能贏，但越多次平均越接近這個數字。` }} legend={[{ label: '理論平均回收', tone: 'blue' }, { label: '理論平均損失', tone: 'red' }]}>{body}</Figure>;
}

/** 研究結果的淨贏／淨輸／打平：堆疊橫條＋100 次理論期望次數 */
export function Outcomes({ id }: { id: string }) {
  const r = row(id);
  if (!r || r.pWin === null || r.pLoss === null || r.pPush === null) return null;
  const parts = [{ label: '淨贏', value: r.pWin, tone: 'green' as Tone, text: `${(r.pWin * 100).toFixed(2)}%` }, { label: '淨輸', value: r.pLoss, tone: 'red' as Tone, text: `${(r.pLoss * 100).toFixed(2)}%` }, { label: '打平（退回）', value: r.pPush, tone: 'mute' as Tone, text: `${(r.pPush * 100).toFixed(2)}%` }];
  return (
    <Figure title={`玩 100 局，理論上大約會怎樣：${r.bet}`} meta={{ what: '每一格代表 1 局。顏色表示這一局結算後是淨贏、淨輸或打平。', unit: '局（100 局的理論期望次數，四捨五入到整數格）', source: `本站研究 ${r.id}`, assume: r.ruleVersion, takeaway: '這是「理論上平均」會出現的比例。真的玩 100 局，不會剛好這個數字，可能多幾局也可能少幾局。' }}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,360px)_minmax(0,1fr)] md:items-center"><Grid100 parts={parts} /><StackBar parts={parts} /></div>
    </Figure>
  );
}

/** 正負期望值比較：以 100 次理論期望次數展示 */
export function EvCompare({ cases }: { cases: { label: string; p: number; win: number; lose: number }[] }) {
  return (
    <Figure title="勝率高 ≠ 會賺錢：100 次的理論帳本" meta={{ what: '每種情境重複 100 次，按照機率算出「理論上」贏幾次、輸幾次，再把金額加總。', unit: '新台幣元（虛構案例）', source: '本站教學案例（虛構數字）', assume: '每次結果互相獨立；100 次是理論期望次數，實際結果會有起伏。', takeaway: '真正決定長期結果的是「機率 × 金額」的總和，不是贏的次數。' }} legend={[{ label: '贏得金額', tone: 'green' }, { label: '輸掉金額', tone: 'red' }]}>
      <div className="space-y-4">
        {cases.map((c) => {
          const w = Math.round(c.p * 100), gain = w * c.win, loss = (100 - w) * c.lose, net = gain - loss, max = Math.max(...cases.map((x) => Math.max(Math.round(x.p * 100) * x.win, (100 - Math.round(x.p * 100)) * x.lose)));
          return (
            <div key={c.label}>
              <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm"><span className="font-medium">{c.label}</span><span>合計 <b className={`num ${net < 0 ? 'text-red' : 'text-green'}`}>{net > 0 ? '+' : ''}{net.toLocaleString()} 元</b>（平均每次 {(net / 100).toFixed(0)} 元）</span></div>
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2"><span className="w-28 shrink-0 text-mute">贏 {w} 次 × {c.win.toLocaleString()}</span><div className="h-3 rounded-sm bg-[var(--s3)]" style={{ width: `${(gain / max) * 70}%` }} /><span className="num">{gain.toLocaleString()}</span></div>
                <div className="flex items-center gap-2"><span className="w-28 shrink-0 text-mute">輸 {100 - w} 次 × {c.lose.toLocaleString()}</span><div className="h-3 rounded-sm bg-red" style={{ width: `${(loss / max) * 70}%` }} /><span className="num">{loss.toLocaleString()}</span></div>
              </div>
            </div>
          );
        })}
      </div>
    </Figure>
  );
}

/** 兩顆骰子 36 種結果，依點數和著色 */
export function Dice36({ highlight }: { highlight?: number }) {
  const sums = Array.from({ length: 36 }, (_, i) => Math.floor(i / 6) + (i % 6) + 2);
  return (
    <Figure title="兩顆骰子的 36 種結果" meta={{ what: '橫列是第一顆骰子、直行是第二顆，每格寫的是兩顆加起來的點數。', unit: '種（每格機率 1/36）', source: '純數學列舉', assume: '兩顆都是公正骰子，每一面機率相同。', takeaway: highlight ? `點數和 ${highlight} 共有 ${sums.filter((s) => s === highlight).length} 格，所以機率是 ${sums.filter((s) => s === highlight).length}/36。點數和不是「11 種一樣機率」。` : '點數和 7 有 6 格最多，2 和 12 各只有 1 格。' }}>
      <div className="grid max-w-[300px] grid-cols-6 gap-1" role="img" aria-label="6 乘 6 骰子點數和表">
        {sums.map((s, i) => <span key={i} className={`num flex aspect-square items-center justify-center rounded text-[13px] ${s === (highlight ?? 7) ? 'bg-gold font-bold text-[color:var(--on-gold)]' : 'bg-bg2 text-mute'}`}>{s}</span>)}
      </div>
    </Figure>
  );
}

/** 二項分布：n 次中贏幾次的機率 */
export function Binom({ n, p, title }: { n: number; p: number; title: string }) {
  const pr: number[] = []; let c = 1;
  for (let k = 0; k <= n; k++) { if (k > 0) c = (c * (n - k + 1)) / k; pr.push(c * p ** k * (1 - p) ** (n - k)); }
  const mx = Math.max(...pr), mode = pr.indexOf(mx);
  return (
    <Figure title={title} meta={{ what: `重複 ${n} 次、每次成功機率 ${(p * 100).toFixed(0)}%，「成功次數」各種可能的機率。`, unit: '機率（%）', source: '二項分布公式計算', assume: '每次互相獨立、成功機率固定。', takeaway: `最常見的是 ${mode} 次，但旁邊的次數也很常出現；理論平均不代表一定剛好發生。` }}>
      <div className="flex h-36 items-end gap-[2px]" role="img" aria-label={`二項分布 n=${n}`}>{pr.map((v, k) => <div key={k} title={`${k} 次：${(v * 100).toFixed(2)}%`} className={`flex-1 rounded-t-sm ${k === mode ? 'bg-gold' : 'bg-[var(--s1)]'}`} style={{ height: `${(v / mx) * 100}%`, minHeight: v > 0.0005 ? 1 : 0 }} />)}</div>
      <div className="mt-1 flex justify-between text-xs text-mute"><span>0 次</span><span>{n} 次</span></div>
    </Figure>
  );
}

/** 樣本越大，估計越穩定（Wilson 95% 信賴區間寬度） */
export function SampleError({ p }: { p: number }) {
  const ns = [10, 50, 100, 500, 1000, 10000];
  const w = (n: number) => { const z = 1.96, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d; return [c - h, c + h]; };
  return (
    <Figure title="做越多次實驗，結果越可信" meta={{ what: `真實機率 ${(p * 100).toFixed(0)}% 時，只觀察 n 次所得到的勝率，95% 的情況會落在這個範圍內。`, unit: '勝率（%）', source: 'Wilson 信賴區間公式', assume: '每次獨立、真實機率固定。', takeaway: '玩 10 次看到的勝率，可能和真實機率差很多；樣本越大，範圍越窄。' }}>
      <ul className="space-y-1.5 text-sm">{ns.map((n) => { const [a, b] = w(n); return <li key={n} className="grid grid-cols-[4.5rem_minmax(0,1fr)_7.5rem] items-center gap-2"><span className="num text-mute">{n.toLocaleString()} 次</span><div className="relative h-3 rounded bg-bg2"><div className="absolute h-3 rounded bg-[var(--s1)]" style={{ left: `${a * 100}%`, width: `${(b - a) * 100}%` }} /><div className="absolute h-3 w-0.5 bg-gold" style={{ left: `${p * 100}%` }} /></div><span className="num text-xs">{(a * 100).toFixed(1)}%–{(b * 100).toFixed(1)}%</span></li>; })}</ul>
    </Figure>
  );
}

/** 假性獲勝：派回大於 0 但小於投入 */
export function FalseWin({ bet, back }: { bet: number; back: number }) {
  return (
    <Figure title="「贏了」其實是輸：假性獲勝" meta={{ what: `投入 ${bet} 元，機台派回 ${back} 元，畫面顯示「贏」。`, unit: '新台幣元（虛構案例）', source: '本站教學案例', assume: '單一次轉動。', takeaway: `派回 ${back} 元減掉投入 ${bet} 元，淨損益是 ${back - bet} 元。有聲光、有派回，不等於有獲利。` }} legend={[{ label: '投入', tone: 'red' }, { label: '派回', tone: 'blue' }]}>
      <div className="space-y-2 text-sm"><div className="flex items-center gap-2"><span className="w-12 text-mute">投入</span><div className="h-5 rounded bg-red" style={{ width: '80%' }} /><span className="num">{bet}</span></div><div className="flex items-center gap-2"><span className="w-12 text-mute">派回</span><div className="h-5 rounded bg-[var(--s1)]" style={{ width: `${(back / bet) * 80}%` }} /><span className="num">{back}</span></div><div className="pl-14 font-semibold text-red">淨損益 {back - bet} 元</div></div>
    </Figure>
  );
}

/** 旅遊成本分解（瀑布圖） */
export function TravelCost({ items, title }: { items: { label: string; amount: number }[]; title: string }) {
  let run = 0; const max = items.reduce((m, i) => Math.max(m, Math.abs(run += i.amount), Math.abs(i.amount)), 1); run = 0;
  const total = items.reduce((a, b) => a + b.amount, 0);
  return (
    <Figure title={title} meta={{ what: '把「免費住宿」整趟旅程的每一筆錢攤開來看：正數是你多付的錢，負數是你省下的錢。', unit: '新台幣元（虛構案例）', source: '本站教學案例', assume: '住宿原價以你原本就會付的價格計算；博弈損失以實際發生金額計算。', takeaway: `合計 ${total > 0 ? '多支出' : '節省'} ${Math.abs(total).toLocaleString()} 元。免費住宿不等於免費旅遊。` }} legend={[{ label: '多付的錢', tone: 'red' }, { label: '省下的錢', tone: 'green' }]}>
      <ul className="space-y-1.5 text-sm">{items.map((i) => <li key={i.label} className="grid grid-cols-[8.5rem_minmax(0,1fr)_5.5rem] items-center gap-2"><span className="text-mute">{i.label}</span><div className="h-4"><div className={`h-4 rounded-sm ${i.amount > 0 ? 'bg-red' : 'bg-[var(--s3)]'}`} style={{ width: `${(Math.abs(i.amount) / max) * 100}%` }} /></div><span className="num text-right">{i.amount > 0 ? '+' : ''}{i.amount.toLocaleString()}</span></li>)}
        <li className="grid grid-cols-[8.5rem_minmax(0,1fr)_5.5rem] items-center gap-2 border-t border-line pt-1.5 font-semibold"><span>合計</span><span /><span className={`num text-right ${total > 0 ? 'text-red' : 'text-green'}`}>{total > 0 ? '+' : ''}{total.toLocaleString()}</span></li></ul>
    </Figure>
  );
}

/** 條件機率：知道新資訊前後的機率變化 */
export function CondProb({ before, after, title, meta }: { before: [string, number]; after: [string, number]; title: string; meta: FigMeta }) {
  return (
    <Figure title={title} meta={meta}>
      <div className="space-y-2 text-sm">{[before, after].map(([l, v], i) => <div key={l} className="grid grid-cols-[9rem_minmax(0,1fr)_4.5rem] items-center gap-2"><span className="text-mute">{l}</span><div className="h-5 rounded bg-bg2"><div className={`h-5 rounded ${i ? 'bg-gold' : 'bg-[var(--s1)]'}`} style={{ width: `${v * 100}%` }} /></div><span className="num text-right">{(v * 100).toFixed(1)}%</span></div>)}</div>
    </Figure>
  );
}

/** 撲克牌組合數（橫條） */
export function CardCombos({ rows, total, title, takeaway }: { rows: [string, number][]; total: number; title: string; takeaway: string }) {
  const mx = Math.max(...rows.map((r) => r[1]));
  return (
    <Figure title={title} meta={{ what: `把所有 ${total.toLocaleString()} 種可能的組合分類，看看每一類有幾種。`, unit: '種（組合數）', source: '純數學列舉（本站程式與測試）', assume: '一副 52 張撲克牌、不放回抽取。', takeaway }}>
      <ul className="space-y-1.5 text-sm">{rows.map(([l, n]) => <li key={l} className="grid grid-cols-[6rem_minmax(0,1fr)_8rem] items-center gap-2"><span>{l}</span><div className="h-3.5 rounded-sm bg-[var(--s1)]" style={{ width: `${Math.max((n / mx) * 100, 0.8)}%` }} /><span className="num text-right text-xs">{n.toLocaleString()}（{((n / total) * 100).toFixed(2)}%）</span></li>)}</ul>
    </Figure>
  );
}

/** 數學概念流程圖 */
export function Flow({ steps, title }: { steps: string[]; title: string }) {
  return (
    <Figure title={title} meta={{ what: '由左到右（手機由上到下）依序閱讀。', unit: '—', source: '本站研究方法', assume: '—', takeaway: '每一步都需要前一步的資料，順序不能顛倒。' }}>
      <ol className="grid gap-2 sm:grid-flow-col sm:auto-cols-fr">{steps.map((s, i) => <li key={s} className="rounded-lg border border-line bg-bg2 p-3 text-sm"><span className="num mr-1 text-gold">{i + 1}</span><Rich text={s} /></li>)}</ol>
    </Figure>
  );
}

/* ------------------------------ 通用圖片規格（辭典、問答用） ------------------------------ */
export type Pic =
  | { k: 'per100'; id: string } | { k: 'outcomes'; id: string } | { k: 'dice36'; highlight?: number }
  | { k: 'binom'; n: number; p: number; title: string } | { k: 'sample'; p: number } | { k: 'falsewin'; bet: number; back: number }
  | { k: 'ev'; cases: { label: string; p: number; win: number; lose: number }[] } | { k: 'travel'; title: string; items: { label: string; amount: number }[] }
  | { k: 'flow'; title: string; steps: string[] } | { k: 'grid'; title: string; parts: { label: string; value: number; tone: Tone }[]; meta: FigMeta; person?: boolean }
  | { k: 'cond'; title: string; before: [string, number]; after: [string, number]; meta: FigMeta } | { k: 'cards'; title: string; rows: [string, number][]; total: number; takeaway: string };

export function PicView({ pic }: { pic: Pic }) {
  switch (pic.k) {
    case 'per100': return <Per100 id={pic.id} />;
    case 'outcomes': return <Outcomes id={pic.id} />;
    case 'dice36': return <Dice36 highlight={pic.highlight} />;
    case 'binom': return <Binom n={pic.n} p={pic.p} title={pic.title} />;
    case 'sample': return <SampleError p={pic.p} />;
    case 'falsewin': return <FalseWin bet={pic.bet} back={pic.back} />;
    case 'ev': return <EvCompare cases={pic.cases} />;
    case 'travel': return <TravelCost title={pic.title} items={pic.items} />;
    case 'flow': return <Flow title={pic.title} steps={pic.steps} />;
    case 'grid': return <Figure title={pic.title} meta={pic.meta}><Grid100 parts={pic.parts} person={pic.person} /></Figure>;
    case 'cond': return <CondProb title={pic.title} before={pic.before} after={pic.after} meta={pic.meta} />;
    case 'cards': return <CardCombos title={pic.title} rows={pic.rows} total={pic.total} takeaway={pic.takeaway} />;
  }
}

/* ------------------------------ 小測驗（含錯誤答案解釋） ------------------------------ */
export interface Quiz3 { q: string; options: string[]; answer: number; why: string; wrong?: string[] }
export function MiniQuiz({ id, items }: { id: string; items: Quiz3[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const done = Object.keys(picked).length, right = items.filter((q, i) => picked[i] === q.answer).length;
  return (
    <div className="space-y-4" data-quiz={id}>
      {items.map((q, i) => (
        <fieldset key={q.q} className="rounded-xl border border-line bg-panel p-4">
          <legend className="px-1 text-[15px] font-semibold">第 {i + 1} 題・<Rich text={q.q} /></legend>
          <div className="mt-2 grid gap-2">{q.options.map((o, j) => {
            const sel = picked[i] === j, show = picked[i] !== undefined;
            return <button key={o} type="button" disabled={show} onClick={() => setPicked({ ...picked, [i]: j })} aria-pressed={sel}
              className={`min-h-[44px] rounded-lg border px-3 py-2 text-left text-sm ${show && j === q.answer ? 'border-green bg-green/10' : sel ? 'border-red bg-red/10' : 'border-line hover:border-gold'}`}><Rich text={o} /></button>;
          })}</div>
          {picked[i] !== undefined && <div className="mt-3 text-sm" role="status">{picked[i] === q.answer ? <p><b className="text-green">答對了。</b><Rich text={q.why} /></p> : <p><b className="text-red">再想一下：</b>{q.wrong?.[picked[i]] ? <Rich text={q.wrong[picked[i]]} /> : null} 正確答案是「<Rich text={q.options[q.answer]} />」。<Rich text={q.why} /></p>}</div>}
        </fieldset>
      ))}
      {done === items.length && <p className="rounded-lg bg-bg2 px-3 py-2 text-sm" role="status">完成 {items.length} 題，答對 <b className="num">{right}</b> 題。{right < items.length ? '看一下上面的解釋，再回頭讀一次「3 分鐘理解」。' : '你已經掌握這一頁的核心觀念。'}</p>}
    </div>
  );
}
