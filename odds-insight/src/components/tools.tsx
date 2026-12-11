// 勝算實驗室：12 個互動數學工具。全部使用虛擬數值，不提供真實投注指令。
import { useMemo, useState, type ReactNode } from 'react';
import { analyzeFloat, type FOutcome } from '../engine/core';
import { computeAll, compute } from '../engine/registry';
import { monteCarlo, binomialPmf, wilson, sampleSizeForMean, streakProbability, ruinProbability, mulberry32 } from '../engine/stats';
import { travelCost, type CompItem } from '../engine/travel';
import { LineChart, BarList, Histogram, SplitBar } from './charts';
import { Btn, NumField, Notice, Panel, Stat, fmtPct, fmtNum, fmtNT, Pill } from './ui';
import { RotateCcw, Plus, Trash2, Shuffle } from 'lucide-react';

/* ------------------------------- shared shell ------------------------------- */
export interface ToolMeta { id: string; no: number; name: string; short: string; formula: string; assumptions: string[]; limits: string[] }

export function ToolShell({ meta, children, between }: { meta: ToolMeta; children: (key: number) => ReactNode; between?: ReactNode }) {
  const [k, setK] = useState(0);
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2"><Pill tone="green">已上線・虛擬數值</Pill><span className="text-sm text-mute">工具 {String(meta.no).padStart(2, '0')}／12</span></div>
        <Btn variant="ghost" onClick={() => setK(k + 1)}><RotateCcw size={16} />重設</Btn>
      </div>
      <div key={k}>{children(k)}</div>
      {between}
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <Panel className="p-5"><div className="mb-2 text-sm font-semibold text-gold">公式解說</div><pre className="formula">{meta.formula}</pre></Panel>
        <Panel className="p-5"><div className="mb-2 text-sm font-semibold text-gold">模型假設</div><ul className="list-disc space-y-1 pl-5 text-sm text-mute">{meta.assumptions.map((a) => <li key={a}>{a}</li>)}</ul></Panel>
        <Panel className="p-5"><div className="mb-2 text-sm font-semibold text-gold">研究限制</div><ul className="list-disc space-y-1 pl-5 text-sm text-mute">{meta.limits.map((a) => <li key={a}>{a}</li>)}</ul></Panel>
      </div>
    </div>
  );
}

const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">{children}</div>;
const Controls = ({ children }: { children: ReactNode }) => <Panel className="space-y-5 p-5">{children}</Panel>;
const Result = ({ children }: { children: ReactNode }) => <Panel className="space-y-6 p-5">{children}</Panel>;

export function parseProb(s: string): number {
  const t = s.trim().replace(/\s/g, '');
  if (!t) return NaN;
  if (t.endsWith('%')) return Number(t.slice(0, -1)) / 100;
  if (t.includes('/')) { const [a, b] = t.split('/').map(Number); return b ? a / b : NaN; }
  return Number(t);
}

const BETS = computeAll();
function BetSelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">從研究資料庫載入玩法</label>
      <select id={id} className="w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        {BETS.map((b) => <option key={b.id} value={b.id}>{b.bet}｜{b.ruleVersion}</option>)}
      </select>
    </div>
  );
}
const specOf = (id: string) => { const r = compute(id); return { p: r.outcomes.map((o) => o.p.toNumber()), net: r.outcomes.map((o) => o.net.toNumber()), a: r.a, r }; };

/* ------------------------------ 01 機率合計驗證器 ------------------------------ */
const PC_PRESETS: Record<string, { label: string; p: string }[]> = {
  '百家樂莊注（8 副牌）': [{ label: '莊勝', p: '45.8597%' }, { label: '閒勝', p: '44.6247%' }, { label: '和局', p: '9.5156%' }],
  '歐式輪盤紅黑': [{ label: '淨贏', p: '18/37' }, { label: '淨輸', p: '19/37' }, { label: '打平', p: '0' }],
  '錯誤示例：網路流傳數字': [{ label: '淨贏', p: '48%' }, { label: '淨輸', p: '50%' }, { label: '打平', p: '5%' }],
};
export function ProbabilityCheck() {
  const [rows, setRows] = useState(PC_PRESETS['錯誤示例：網路流傳數字']);
  const vals = rows.map((r) => parseProb(r.p));
  const bad = vals.map((v) => !Number.isFinite(v) || v < 0 || v > 1);
  const sum = vals.reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
  const ok = !bad.some(Boolean) && Math.abs(sum - 1) < 5e-5;
  return (
    <Grid>
      <Controls>
        <div className="flex flex-wrap gap-2">{Object.keys(PC_PRESETS).map((k) => <Btn key={k} variant="ghost" onClick={() => setRows(PC_PRESETS[k])} className="!min-h-[38px] text-sm">{k}</Btn>)}</div>
        <p className="text-sm text-mute">可輸入分數（18/37）、百分比（48.65%）或小數（0.4865）。</p>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2">
            <input aria-label={`結果 ${i + 1} 名稱`} type="text" value={r.label} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <div><input aria-label={`結果 ${i + 1} 機率`} type="text" className={`num w-full text-right ${bad[i] ? '!border-red' : ''}`} value={r.p} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, p: e.target.value } : x)))} />{bad[i] && <div className="mt-1 text-xs text-red">需為 0–1 之間</div>}</div>
            <button aria-label="刪除此列" className="grid h-[42px] w-10 place-items-center text-mute hover:text-red disabled:opacity-30" disabled={rows.length <= 2} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
          </div>
        ))}
        <Btn variant="ghost" onClick={() => setRows([...rows, { label: `結果 ${rows.length + 1}`, p: '0' }])} disabled={rows.length >= 12}><Plus size={16} />新增結果</Btn>
      </Controls>
      <Result>
        <div className="grid grid-cols-2 gap-6">
          <Stat label="機率合計" value={fmtPct(sum, 4)} tone={ok ? 'green' : 'red'} />
          <Stat label="與 100% 的差距" value={`${sum >= 1 ? '+' : ''}${((sum - 1) * 100).toFixed(4)} pp`} tone={ok ? 'green' : 'red'} />
        </div>
        {ok ? <Notice title="通過">三種結果的機率合計為 1（容許四捨五入誤差 ±0.005 個百分點）。這只代表資料「內部一致」，不代表數字正確。</Notice>
          : <Notice tone="risk" title="未通過">{bad.some(Boolean) ? '有機率不是 0 到 1 之間的有效數字。' : `合計為 ${fmtPct(sum, 4)}，資料至少有一處錯誤，或漏列／重複計算了某個結果。`}</Notice>}
        <SplitBar parts={rows.map((r, i) => ({ label: r.label || `結果 ${i + 1}`, value: Number.isFinite(vals[i]) && vals[i] > 0 ? vals[i] : 0, color: ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'][i % 4] }))} />
      </Result>
    </Grid>
  );
}

/* ------------------------------ 02 期望值計算器 ------------------------------ */
export function EvCalculator() {
  const [src, setSrc] = useState('baccarat-8d-banker');
  const load = (id: string) => compute(id).outcomes.map((o) => ({ label: o.label, p: o.p.toNumber().toFixed(8), net: String(+o.net.toNumber().toFixed(6)) }));
  const [rows, setRows] = useState(() => load('baccarat-8d-banker'));
  const [stake, setStake] = useState(100);
  const parsed: FOutcome[] = rows.map((r) => ({ label: r.label, p: parseProb(r.p), net: Number(r.net) }));
  let res: ReturnType<typeof analyzeFloat> | null = null, err = '';
  try { res = analyzeFloat(parsed); } catch (e) { err = (e as Error).message; }
  return (
    <Grid>
      <Controls>
        <BetSelect id="ev-src" value={src} onChange={(v) => { setSrc(v); setRows(load(v)); }} />
        <div className="text-sm text-mute">淨損益以「每 1 單位初始下注」表示，必須已扣除全部投入（輸掉為 −1，和局退回為 0）。</div>
        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] gap-2 text-xs text-mute"><span>結果</span><span>機率</span><span>淨損益</span><span /></div>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] gap-2">
              <input type="text" aria-label="結果名稱" value={r.label} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              <input type="text" aria-label="機率" className="num text-right" value={r.p} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, p: e.target.value } : x)))} />
              <input type="text" aria-label="淨損益" className="num text-right" value={r.net} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, net: e.target.value } : x)))} />
              <button aria-label="刪除此列" className="grid w-9 place-items-center text-mute hover:text-red disabled:opacity-30" disabled={rows.length <= 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
            </div>
          ))}
          <Btn variant="ghost" onClick={() => setRows([...rows, { label: '新結果', p: '0', net: '0' }])}><Plus size={16} />新增結果</Btn>
        </div>
        <NumField id="ev-stake" label="虛擬下注金額" value={stake} onChange={setStake} min={1} max={100000} step={1} unit="虛擬單位" hint="僅用來把百分比換算成金額" />
      </Controls>
      <Result>
        {err ? <Notice tone="risk" title="無法計算">{err}</Notice> : res && (<>
          {!res.probSumOk && <Notice tone="warn" title="機率合計不等於 1">目前合計 {fmtPct(res.probSum, 6)}；結果僅供參考。</Notice>}
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            <Stat label="期望值 EV（每單位）" value={res.ev.toFixed(6)} tone={res.ev < 0 ? 'red' : 'green'} />
            <Stat label="莊家優勢" value={fmtPct(res.houseEdge, 4)} />
            <Stat label="RTP" value={fmtPct(res.rtp, 4)} />
            <Stat label="單局標準差" value={res.sd.toFixed(4)} />
          </div>
          <p className="text-[15px]">下注 <span className="num">{stake}</span> 虛擬單位，長期平均每局結果為 <b className={`num ${res.ev < 0 ? 'text-red' : 'text-green'}`}>{(res.ev * stake).toFixed(2)}</b>；單局的實際結果則落在各結果的淨損益之一。</p>
          <SplitBar parts={[{ label: '淨贏', value: res.pWin, color: 'var(--s3)' }, { label: '淨輸', value: res.pLoss, color: 'var(--red)' }, { label: '打平', value: res.pPush, color: 'var(--mute)' }]} />
          <div><div className="mb-3 text-sm font-semibold">各結果對期望值的貢獻（機率 × 淨損益）</div>
            <BarList rows={parsed.map((o) => ({ label: o.label, value: o.p * o.net, tone: o.p * o.net < 0 ? 'red' : 'green' }))} format={(v) => v.toFixed(5)} /></div>
        </>)}
      </Result>
    </Grid>
  );
}

/* ------------------------------ 03 RTP 工具 ------------------------------ */
type PayRow = { label: string; p: string; pay: string };
const RTP_PRESETS: Record<string, PayRow[]> = {
  '虛擬機台 A：高命中、低波動': [{ label: '小獎（派回 0.5 倍）', p: '0.20', pay: '0.5' }, { label: '平手獎（派回 1 倍）', p: '0.15', pay: '1' }, { label: '中獎（派回 2 倍）', p: '0.15', pay: '2' }, { label: '大獎（派回 10 倍）', p: '0.04', pay: '10' }, { label: '未中', p: '0.46', pay: '0' }],
  '虛擬機台 B：低命中、高波動': [{ label: '中獎（派回 5 倍）', p: '0.04', pay: '5' }, { label: '大獎（派回 50 倍）', p: '0.005', pay: '50' }, { label: '頭獎（派回 1000 倍）', p: '0.0005', pay: '1000' }, { label: '未中', p: '0.9545', pay: '0' }],
};
export function RtpTool() {
  const [rows, setRows] = useState(RTP_PRESETS['虛擬機台 A：高命中、低波動']);
  const ps = rows.map((r) => parseProb(r.p)), pays = rows.map((r) => Number(r.pay));
  const valid = ps.every((p) => p >= 0 && p <= 1) && pays.every((x) => Number.isFinite(x) && x >= 0);
  const sum = ps.reduce((a, b) => a + b, 0);
  const rtp = ps.reduce((s, p, i) => s + p * pays[i], 0);
  const hit = ps.reduce((s, p, i) => s + (pays[i] > 0 ? p : 0), 0);
  const ldw = ps.reduce((s, p, i) => s + (pays[i] > 0 && pays[i] < 1 ? p : 0), 0);
  const sd = Math.sqrt(ps.reduce((s, p, i) => s + p * (pays[i] - rtp) ** 2, 0));
  return (
    <Grid>
      <Controls>
        <div className="flex flex-wrap gap-2">{Object.keys(RTP_PRESETS).map((k) => <Btn key={k} variant="ghost" className="!min-h-[38px] text-sm" onClick={() => setRows(RTP_PRESETS[k])}>{k}</Btn>)}</div>
        <p className="text-sm text-mute">「派回倍數」是包含本金的總派彩（投 1 拿回 0.5，倍數就是 0.5）。兩台預設機台的 RTP 都是 95%。</p>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)_minmax(0,0.8fr)] gap-2">
            <input type="text" aria-label="結果" value={r.label} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input type="text" aria-label="機率" className="num text-right" value={r.p} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, p: e.target.value } : x)))} />
            <input type="text" aria-label="派回倍數" className="num text-right" value={r.pay} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, pay: e.target.value } : x)))} />
          </div>
        ))}
      </Controls>
      <Result>
        {!valid ? <Notice tone="risk" title="輸入錯誤">機率需介於 0–1，派回倍數需為 0 以上的數字。</Notice> : (<>
          {Math.abs(sum - 1) > 1e-6 && <Notice tone="warn" title="機率合計不等於 1">目前合計 {fmtPct(sum, 4)}。</Notice>}
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            <Stat label="理論 RTP" value={fmtPct(rtp, 2)} tone="gold" />
            <Stat label="命中率（有派彩）" value={fmtPct(hit, 2)} />
            <Stat label="假性獲勝占比" value={fmtPct(ldw, 2)} tone={ldw > 0 ? 'red' : undefined} sub="派彩 < 投注" />
            <Stat label="每轉標準差" value={sd.toFixed(2)} />
          </div>
          <Notice>RTP {fmtPct(rtp, 2)} 代表極長期每投入 100 單位平均拿回約 {(rtp * 100).toFixed(1)} 單位；但有 {fmtPct(1 - hit, 1)} 的旋轉什麼都沒有拿回。命中率與 RTP 是兩個不同的數字。</Notice>
          <div><div className="mb-3 text-sm font-semibold">各結果對 RTP 的貢獻</div><BarList rows={rows.map((r, i) => ({ label: r.label, value: ps[i] * pays[i], tone: pays[i] > 0 && pays[i] < 1 ? 'red' : 'blue' }))} format={(v) => fmtPct(v, 2)} /></div>
        </>)}
      </Result>
    </Grid>
  );
}

/* --------------------------- 04 勝率與期望值差異 --------------------------- */
export function WinRateVsEv() {
  const [p, setP] = useState(90), [a, setA] = useState(1), [b, setB] = useState(10);
  const ev = (p / 100) * a - (1 - p / 100) * b;
  const be = b / (a + b);
  const curve = Array.from({ length: 101 }, (_, i) => (i / 100) * a - (1 - i / 100) * b);
  return (
    <Grid>
      <Controls>
        <NumField id="wr-p" label="勝率" value={p} onChange={setP} min={0} max={100} step={0.5} unit="%" />
        <NumField id="wr-a" label="贏時淨賺" value={a} onChange={setA} min={0.1} max={100} step={0.1} unit="單位" />
        <NumField id="wr-b" label="輸時淨賠" value={b} onChange={setB} min={0.1} max={100} step={0.1} unit="單位" />
      </Controls>
      <Result>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <Stat label="勝率" value={`${p.toFixed(1)}%`} />
          <Stat label="期望值 EV" value={ev.toFixed(4)} tone={ev < 0 ? 'red' : 'green'} />
          <Stat label="損益兩平所需勝率" value={fmtPct(be, 2)} tone="gold" />
        </div>
        <p className="text-[15px]">{ev < 0 ? `勝率 ${p}% 看起來很高，但每次輸掉的 ${b} 單位，需要 ${(b / a).toFixed(1)} 次勝利才能補回。這是「高勝率、負期望值」。` : ev > 0 ? '在這組假設下期望值為正；但正期望值仍有波動與破產風險（見工具 10）。' : '期望值剛好為 0。'}</p>
        <LineChart height={260} series={[{ name: '期望值', data: curve }]} xLabel="勝率（%）" yLabel="每局期望值（單位）" xMax={100} fmtX={(x) => `${Math.round(x)}%`} caption={<span>損益兩平點 <span className="num">{fmtPct(be, 1)}</span>；目前位置 <span className="num">{p}%</span></span>} />
      </Result>
    </Grid>
  );
}

/* ------------------------------ 05 規則版本比較器 ------------------------------ */
const GROUPS: Record<string, string[]> = {
  '輪盤：紅黑注的五種規則': ['roulette-fr-partage', 'roulette-fr-prison', 'roulette-eu-even', 'roulette-us-even', 'roulette-3z-even'],
  '百家樂：主注與旁注': ['baccarat-8d-ezBanker', 'baccarat-8d-banker', 'baccarat-8d-player', 'baccarat-8d-tie9', 'baccarat-8d-dragon7', 'baccarat-8d-panda8', 'baccarat-8d-playerPair', 'baccarat-8d-tie8'],
  '三張撲克：Pair Plus 派彩表': ['tcp-pairplus-40-30-6-4-1', 'tcp-pairplus-40-30-6-3-1'],
  '骰子遊戲：同一張桌子、不同注型': ['sicbo-small', 'craps-dontpass', 'craps-pass', 'sicbo-single', 'sicbo-anytriple30', 'craps-any7'],
};
export function RuleCompare() {
  const [g, setG] = useState(Object.keys(GROUPS)[0]);
  const rows = GROUPS[g].map((id) => compute(id));
  return (
    <div className="space-y-5">
      <Panel className="p-5"><label htmlFor="rc-g" className="mb-1 block text-sm font-medium">選擇比較組</label>
        <select id="rc-g" className="w-full sm:w-auto" value={g} onChange={(e) => setG(e.target.value)}>{Object.keys(GROUPS).map((k) => <option key={k}>{k}</option>)}</select>
        <p className="mt-3 text-sm text-mute">以下為規則差異造成的莊家優勢差異（證據條件見各列）。這不是投注推薦榜單：所有列出的玩法皆為負期望值。</p></Panel>
      <Panel className="p-5"><BarList rows={rows.map((r) => ({ label: `${r.bet}`, value: r.a.houseEdge.toNumber(), tone: 'blue', note: r.ruleVersion }))} format={(v) => fmtPct(v, 4)} /></Panel>
      <div className="scroll-x"><table className="stack min-w-[640px] text-sm"><thead><tr><th>玩法</th><th>規則版本</th><th className="r">P(淨贏)</th><th className="r">P(打平)</th><th className="r">莊家優勢</th><th className="r">精確值</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td data-l="玩法">{r.bet}</td><td data-l="規則版本" className="text-mute">{r.ruleVersion}</td><td data-l="P(淨贏)" className="r num">{fmtPct(r.a.pWin.toNumber())}</td><td data-l="P(打平)" className="r num">{fmtPct(r.a.pPush.toNumber())}</td><td data-l="莊家優勢" className="r num">{fmtPct(r.a.houseEdge.toNumber())}</td><td data-l="精確值" className="r num text-mute">{r.a.houseEdge.toString().length > 24 ? '見研究頁' : r.a.houseEdge.toString()}</td></tr>)}</tbody></table></div>
    </div>
  );
}

/* ------------------------------ 06 隨機事件機率分布 ------------------------------ */
export function DistributionTool() {
  const [n, setN] = useState(100), [p, setP] = useState(48.65);
  const pmf = useMemo(() => binomialPmf(n, p / 100), [n, p]);
  const half = Math.floor(n / 2);
  const ahead = pmf.slice(half + 1).reduce((a, b) => a + b, 0);
  const mean = n * p / 100, sd = Math.sqrt(n * (p / 100) * (1 - p / 100));
  const step = Math.max(1, Math.ceil((n + 1) / 60));
  const bins: number[] = [], labels: string[] = [];
  for (let i = 0; i <= n; i += step) { bins.push(pmf.slice(i, i + step).reduce((a, b) => a + b, 0)); labels.push(step === 1 ? String(i) : `${i}`); }
  return (
    <Grid>
      <Controls>
        <NumField id="d-n" label="局數 n" value={n} onChange={(v) => setN(Math.round(v))} min={1} max={5000} step={1} />
        <NumField id="d-p" label="單局淨贏機率" value={p} onChange={setP} min={0} max={100} step={0.01} unit="%" hint="預設 18/37 ≈ 48.65%（歐式紅黑注）" />
      </Controls>
      <Result>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <Stat label="平均淨贏局數" value={mean.toFixed(2)} />
          <Stat label="標準差" value={sd.toFixed(2)} />
          <Stat label="結束時淨贏的機率" value={fmtPct(ahead, 2)} sub="1:1 注、贏局數 > n/2" tone="gold" />
        </div>
        <Histogram bins={bins} labels={labels} highlight={(i) => i * step > half} caption={`二項分布 B(${n}, ${(p / 100).toFixed(4)})；紅色為最後處於淨贏的區域。`} />
      </Result>
    </Grid>
  );
}

/* ------------------------------ 07 蒙地卡羅模擬 ------------------------------ */
export function MonteCarloTool() {
  const [src, setSrc] = useState('roulette-eu-even');
  const [rounds, setRounds] = useState(1000), [paths, setPaths] = useState(200), [seed, setSeed] = useState(20261209);
  const s = specOf(src);
  let res: ReturnType<typeof monteCarlo> | null = null, err = '';
  try { res = monteCarlo({ p: s.p, net: s.net }, rounds, paths, seed); } catch (e) { err = (e as Error).message; }
  const ev = s.a.ev.toNumber();
  return (
    <Grid>
      <Controls>
        <BetSelect id="mc-src" value={src} onChange={setSrc} />
        <NumField id="mc-r" label="每條路徑局數" value={rounds} onChange={(v) => setRounds(Math.round(v))} min={10} max={10000} step={10} />
        <NumField id="mc-p" label="模擬路徑數" value={paths} onChange={(v) => setPaths(Math.round(v))} min={1} max={2000} step={1} hint="局數 × 路徑上限 5,000,000" />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <NumField id="mc-s" label="隨機種子" value={seed} onChange={(v) => setSeed(Math.round(v))} min={1} max={4294967295} slider={false} hint="相同種子＝相同結果，可重現" />
          <Btn variant="ghost" className="mb-5" onClick={() => setSeed(Math.floor(Math.random() * 1e9) + 1)} ariaLabel="隨機產生新種子"><Shuffle size={16} />新種子</Btn>
        </div>
      </Controls>
      <Result>
        {err ? <Notice tone="risk" title="無法模擬">{err}</Notice> : res && (<>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            <Stat label="理論 EV／局" value={ev.toFixed(5)} />
            <Stat label="模擬平均／局" value={res.meanPerRound.toFixed(5)} tone={res.meanPerRound < 0 ? 'red' : 'green'} />
            <Stat label="標準誤" value={res.stdError.toFixed(5)} />
            <Stat label="路徑最終淨贏比例" value={fmtPct(res.finals.filter((f) => f > 0).length / res.paths, 1)} tone="gold" />
          </div>
          <p className="text-sm text-mute">95% 信賴區間 [<span className="num">{res.ci95[0].toFixed(5)}</span>, <span className="num">{res.ci95[1].toFixed(5)}</span>]，{res.ci95[0] <= ev && ev <= res.ci95[1] ? '涵蓋' : '未涵蓋'}理論值。種子 <span className="num">{res.seed}</span>，共 <span className="num">{(res.rounds * res.paths).toLocaleString()}</span> 局。</p>
          <LineChart height={300} series={[...res.samplePaths.map((d, i) => ({ name: `路徑 ${i + 1}`, data: d, dim: true, color: 'var(--s1)' })), { name: '理論期望', data: res.samplePaths[0].map((_, i) => ev * i * res!.pathEvery), color: 'var(--red)' }]} xLabel="局數" yLabel="累積淨損益（單位）" xMax={rounds} caption="淡藍色為前 30 條模擬路徑；紅線為理論期望值。" />
        </>)}
      </Result>
    </Grid>
  );
}

/* ---------------------------- 08 樣本數及信賴區間 ---------------------------- */
export function ConfidenceTool() {
  const [k, setK] = useState(54), [n, setN] = useState(100), [src, setSrc] = useState('baccarat-8d-banker'), [margin, setMargin] = useState(0.5);
  const valid = k <= n && n > 0;
  const [lo, hi] = valid ? wilson(k, n) : [0, 0];
  const s = specOf(src);
  const need = sampleSizeForMean(s.a.sd, margin / 100);
  const ns = Array.from({ length: 60 }, (_, i) => Math.round(10 ** (1 + (i / 59) * 5)));
  return (
    <Grid>
      <Controls>
        <div className="text-sm font-semibold">A. 我觀察到的勝率可信嗎？</div>
        <NumField id="ci-k" label="觀察到的淨贏局數" value={k} onChange={(v) => setK(Math.round(v))} min={0} max={100000} step={1} slider={false} />
        <NumField id="ci-n" label="總局數（不含打平）" value={n} onChange={(v) => setN(Math.round(v))} min={1} max={100000} step={1} slider={false} />
        <div className="border-t border-line pt-5 text-sm font-semibold">B. 要多少局才能估準期望值？</div>
        <BetSelect id="ci-src" value={src} onChange={setSrc} />
        <NumField id="ci-m" label="可接受誤差（±）" value={margin} onChange={setMargin} min={0.01} max={10} step={0.01} unit="個百分點" />
      </Controls>
      <Result>
        {!valid ? <Notice tone="risk" title="輸入錯誤">淨贏局數不可大於總局數。</Notice> : (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
            <Stat label="觀察勝率" value={fmtPct(k / n, 2)} />
            <Stat label="95% 信賴區間（Wilson）" value={<span className="text-[20px]">{fmtPct(lo, 1)} – {fmtPct(hi, 1)}</span>} />
            <Stat label="區間寬度" value={`${((hi - lo) * 100).toFixed(1)} pp`} />
          </div>
        )}
        <Notice>在 {n} 局中贏 {k} 局，真實勝率可能落在 {fmtPct(lo, 1)} 到 {fmtPct(hi, 1)} 之間——這個區間通常同時包含「有優勢」與「沒有優勢」的情況，因此短期戰績無法證明任何方法有效。</Notice>
        <div className="grid grid-cols-2 gap-6"><Stat label={`估計「${s.r.bet}」EV 至 ±${margin}pp`} value={`${need.toLocaleString()} 局`} tone="gold" sub={`單局標準差 ${s.a.sd.toFixed(4)}`} /></div>
        <LineChart height={240} series={[{ name: '95% 區間半寬（pp）', data: ns.map((m) => 196 * s.a.sd / Math.sqrt(m)) }]} xLabel="局數（對數刻度示意，10 → 1,000,000）" yLabel="EV 估計誤差 ±pp" xMax={59} fmtX={(i) => ns[Math.round(i)]?.toLocaleString() ?? ''} />
      </Result>
    </Grid>
  );
}

/* ------------------------------ 09 連續虧損機率 ------------------------------ */
export function StreakTool() {
  const [n, setN] = useState(1000), [q, setQ] = useState(51.35), [k, setK] = useState(10);
  const p = useMemo(() => streakProbability(n, k, q / 100), [n, k, q]);
  const curve = useMemo(() => Array.from({ length: 20 }, (_, i) => streakProbability(n, i + 1, q / 100)), [n, q]);
  return (
    <Grid>
      <Controls>
        <NumField id="s-n" label="總局數" value={n} onChange={(v) => setN(Math.round(v))} min={1} max={20000} step={1} />
        <NumField id="s-q" label="單局淨輸機率" value={q} onChange={setQ} min={0.01} max={99.99} step={0.01} unit="%" hint="預設 19/37 ≈ 51.35%（歐式紅黑注）" />
        <NumField id="s-k" label="連續虧損長度" value={k} onChange={(v) => setK(Math.round(v))} min={1} max={60} step={1} unit="局" />
      </Controls>
      <Result>
        <div className="grid grid-cols-2 gap-6"><Stat label={`${n.toLocaleString()} 局中至少出現一次 ${k} 連敗`} value={fmtPct(p, 2)} tone="red" /><Stat label="單次連敗起點機率" value={fmtPct((q / 100) ** k, 6)} sub="直覺常以為的數字" /></div>
        <Notice>直覺常把「連續 {k} 次輸的機率」想成 {fmtPct((q / 100) ** k, 4)}，但在 {n.toLocaleString()} 局裡，連敗可以從任何一局開始，所以實際機率是 {fmtPct(p, 2)}。倍投法在長連敗面前需要的資金呈指數成長：{k} 連敗後下一注是起始注的 {(2 ** k).toLocaleString()} 倍。</Notice>
        <LineChart height={240} series={[{ name: 'P(最長連敗 ≥ k)', data: curve }]} xLabel="連敗長度 k" yLabel="機率" xMax={19} fmtX={(x) => String(Math.round(x) + 1)} fmtY={(v) => `${Math.round(v * 100)}%`} />
      </Result>
    </Grid>
  );
}

/* ------------------------------ 10 資金耗盡風險 ------------------------------ */
export function RuinTool() {
  const [src, setSrc] = useState('baccarat-8d-banker');
  const [a, setA] = useState(50), [target, setTarget] = useState(100), [custom, setCustom] = useState(false), [pw, setPw] = useState(51);
  const s = specOf(src);
  const isEven = s.net.every((x) => x === 0 || Math.abs(Math.abs(x) - 1) < 1e-9);
  const pWin = custom ? pw / 100 : s.a.pWin.toNumber(), pLoss = custom ? 1 - pw / 100 : s.a.pLoss.toNumber();
  let r = NaN, err = '';
  try { r = ruinProbability(pWin, pLoss, a, target); } catch (e) { err = (e as Error).message; }
  const curve = Array.from({ length: 40 }, (_, i) => { const aa = Math.max(1, Math.round(((i + 1) / 41) * target)); try { return ruinProbability(pWin, pLoss, aa, target); } catch { return NaN; } });
  return (
    <Grid>
      <Controls>
        <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} />使用自訂勝率（用來觀察「正期望值仍可能破產」）</label>
        {custom ? <NumField id="r-pw" label="每局勝率（1:1、無平手）" value={pw} onChange={setPw} min={1} max={99} step={0.1} unit="%" /> : <BetSelect id="r-src" value={src} onChange={setSrc} />}
        {!custom && !isEven && <Notice tone="warn">此模型假設每局 ±1 單位；所選玩法的派彩不是 1:1，結果僅為近似。</Notice>}
        <NumField id="r-a" label="起始資金" value={a} onChange={(v) => setA(Math.round(v))} min={1} max={1000} step={1} unit="單位" />
        <NumField id="r-t" label="停利目標（達到即停止）" value={target} onChange={(v) => setTarget(Math.round(v))} min={2} max={2000} step={1} unit="單位" />
      </Controls>
      <Result>
        {err ? <Notice tone="risk" title="無法計算">{err}</Notice> : (<>
          <div className="grid grid-cols-2 gap-6"><Stat label="先輸光的機率" value={fmtPct(r, 2)} tone="red" /><Stat label="先達成目標的機率" value={fmtPct(1 - r, 2)} tone="green" /></div>
          <p className="text-[15px]">{pWin > pLoss ? '即使每局期望值為正，資金有限時仍可能在優勢顯現之前就先輸光。正期望值 ≠ 無風險。' : '期望值為負時，目標設得越遠，先輸光的機率越接近 100%。'}</p>
          <LineChart height={240} series={[{ name: '破產機率', data: curve }]} xLabel={`起始資金（占目標 ${target} 單位的比例）`} yLabel="先輸光的機率" xMax={100} fmtX={(x) => `${Math.round(x)}%`} fmtY={(v) => `${Math.round(v * 100)}%`} />
        </>)}
      </Result>
    </Grid>
  );
}

/* --------------------------- 11 假性獲勝與極端事件 --------------------------- */
export function TailTool() {
  const [spins, setSpins] = useState(500), [players, setPlayers] = useState(2000), [seed, setSeed] = useState(7);
  const table = RTP_PRESETS['虛擬機台 B：低命中、高波動'];
  const ps = table.map((r) => Number(r.p)), pays = table.map((r) => Number(r.pay));
  const res = useMemo(() => {
    const rng = mulberry32(seed);
    const finals: number[] = [];
    for (let k = 0; k < players; k++) {
      let bank = 0;
      for (let i = 0; i < spins; i++) { const u = rng(); let c = 0, j = 0; for (; j < ps.length; j++) { c += ps[j]; if (u < c) break; } bank += (pays[Math.min(j, ps.length - 1)] ?? 0) - 1; }
      finals.push(bank / spins);
    }
    finals.sort((a, b) => a - b);
    return finals;
  }, [spins, players, seed]); // eslint-disable-line
  const mean = res.reduce((a, b) => a + b, 0) / res.length;
  const median = res[Math.floor(res.length / 2)];
  const ahead = res.filter((x) => x > 0).length / res.length;
  const lo = -1, hi = 1.5, nb = 25;
  const bins = Array(nb).fill(0);
  res.forEach((x) => { const i = Math.min(nb - 1, Math.max(0, Math.floor(((x - lo) / (hi - lo)) * nb))); bins[i]++; });
  return (
    <Grid>
      <Controls>
        <p className="text-sm text-mute">使用工具 03 的「虛擬機台 B」（RTP 95%）。每位虛擬玩家各轉 n 次，觀察個人實際返還率的分布。</p>
        <NumField id="t-s" label="每人旋轉次數" value={spins} onChange={(v) => setSpins(Math.round(v))} min={10} max={5000} step={10} />
        <NumField id="t-p" label="虛擬玩家數" value={players} onChange={(v) => setPlayers(Math.round(v))} min={100} max={5000} step={100} />
        <NumField id="t-seed" label="隨機種子" value={seed} onChange={(v) => setSeed(Math.round(v))} min={1} max={999999} slider={false} />
      </Controls>
      <Result>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <Stat label="平均個人結果（每轉）" value={mean.toFixed(3)} sub="理論 −0.050" />
          <Stat label="中位數玩家（每轉）" value={median.toFixed(3)} tone="red" />
          <Stat label="最後淨贏的玩家比例" value={fmtPct(ahead, 1)} tone="gold" />
        </div>
        <Notice tone="warn">平均值被少數中頭獎的玩家拉高；大多數玩家（中位數）的實際結果比平均差得多。極端事件讓「平均」不能代表「一般人」。</Notice>
        <Histogram bins={bins.map((b) => b / res.length)} labels={bins.map((_, i) => (lo + (i * (hi - lo)) / nb).toFixed(1))} highlight={(i) => lo + (i * (hi - lo)) / nb >= 0} caption={`個人每轉平均淨損益分布（−1 = 全部輸光；大於 1.5 的極端值併入最右欄）。模擬資料，種子 ${seed}。`} />
      </Result>
    </Grid>
  );
}

/* ---------------------------- 12 旅遊優惠真實成本 ---------------------------- */
const DEFAULT_COMPS: CompItem[] = [
  { id: 'c1', label: '招待住宿 3 晚', category: '住宿', value: 18000, wouldBuy: true },
  { id: 'c2', label: '餐廳折抵', category: '餐飲', value: 4000, wouldBuy: true },
  { id: 'c3', label: '套房升等（原本不會買）', category: '住宿', value: 12000, wouldBuy: false },
  { id: 'c4', label: '機場接送', category: '交通', value: 2500, wouldBuy: false },
];
export function TravelCostTool() {
  const [budget, setBudget] = useState(45000), [tax, setTax] = useState(2400), [fee, setFee] = useState(1800), [extra, setExtra] = useState(3000), [gaming, setGaming] = useState(-20000);
  const [comps, setComps] = useState(DEFAULT_COMPS);
  let r: ReturnType<typeof travelCost> | null = null, err = '';
  try { r = travelCost({ baselineBudget: budget, taxes: tax, serviceFees: fee, extras: extra, gamingNet: gaming, comps }); } catch (e) { err = (e as Error).message; }
  return (
    <Grid>
      <Controls>
        <NumField id="tc-b" label="原本旅遊預算（一般付費旅遊）" value={budget} onChange={setBudget} min={0} max={1000000} step={500} unit="NT$" />
        <div>
          <div className="mb-2 text-sm font-medium">已確認可使用的優惠</div>
          <div className="space-y-2">
            {comps.map((c, i) => (
              <div key={c.id} className="rounded-lg border border-line p-2.5">
                <div className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2">
                  <input type="text" aria-label="優惠名稱" value={c.label} onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <input type="number" aria-label="面額" className="num text-right" min={0} value={c.value} onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, value: Number(e.target.value) } : x)))} />
                  <button aria-label="刪除優惠" className="grid h-10 w-9 place-items-center text-mute hover:text-red" onClick={() => setComps(comps.filter((_, j) => j !== i))}><Trash2 size={16} /></button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  <select aria-label="類別" className="!min-h-[36px] !py-1" value={c.category} onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, category: e.target.value as CompItem['category'] } : x)))}>{['住宿', '餐飲', '交通', '其他'].map((o) => <option key={o}>{o}</option>)}</select>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={c.wouldBuy} onChange={(e) => setComps(comps.map((x, j) => (j === i ? { ...x, wouldBuy: e.target.checked } : x)))} />原本就會購買</label>
                </div>
              </div>
            ))}
            <Btn variant="ghost" onClick={() => setComps([...comps, { id: `c${Date.now()}`, label: '新優惠', category: '其他', value: 0, wouldBuy: false }])}><Plus size={16} />新增優惠</Btn>
          </div>
        </div>
        <NumField id="tc-g" label="已發生的博弈淨損益（贏為正、輸為負）" value={gaming} onChange={setGaming} min={-1000000} max={1000000} step={500} unit="NT$" slider={false} />
        <div className="grid gap-4 sm:grid-cols-3">
          <NumField id="tc-t" label="稅金" value={tax} onChange={setTax} min={0} max={200000} step={100} slider={false} />
          <NumField id="tc-f" label="服務費" value={fee} onChange={setFee} min={0} max={200000} step={100} slider={false} />
          <NumField id="tc-e" label="額外支出" value={extra} onChange={setExtra} min={0} max={500000} step={100} slider={false} />
        </div>
      </Controls>
      <Result>
        {err ? <Notice tone="risk" title="無法計算">{err}</Notice> : r && (<>
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            <Stat label="優惠面額" value={fmtNT(r.faceValue)} />
            <Stat label="有效優惠價值" value={fmtNT(r.effectiveValue)} tone="gold" />
            <Stat label="實際總成本" value={fmtNT(r.totalCost)} />
            <Stat label="與一般付費旅遊相比" value={`${r.diffVsBaseline > 0 ? '+' : ''}${fmtNT(r.diffVsBaseline).replace('NT$-', '−NT$')}`} tone={r.saved ? 'green' : 'red'} />
          </div>
          <div className={`rounded-lg border p-4 text-[17px] font-semibold ${r.saved ? 'border-green/50 text-green' : 'border-red/50 text-red'}`}>{r.saved ? `真正節省 ${fmtNT(-r.diffVsBaseline)}` : r.diffVsBaseline === 0 ? '與一般付費旅遊相同，沒有節省' : `沒有省錢：比一般付費旅遊多花 ${fmtNT(r.diffVsBaseline)}`}</div>
          {r.warnings.map((w) => <Notice key={w} tone="warn">{w}</Notice>)}
          <div><div className="mb-3 text-sm font-semibold">完整成本分布</div><BarList rows={r.breakdown.map((b) => ({ label: b.label, value: b.value, tone: b.label === '博弈淨損' ? 'red' : 'blue' }))} format={(v) => fmtNT(v)} /></div>
          <p className="text-xs text-mute">本工具只核算已發生的成本，不會反向推算「為取得優惠或會員資格需要多少博弈支出」。</p>
        </>)}
      </Result>
    </Grid>
  );
}

/* ------------------------------ registry ------------------------------ */
export const TOOLS: (ToolMeta & { C: () => JSX.Element; lesson?: string })[] = [
  { id: 'probability-check', no: 1, name: '機率合計驗證器', short: '任何研究數字的第一道檢查。', C: ProbabilityCheck, formula: 'P(淨贏) + P(淨輸) + P(打平) = 1', assumptions: ['結果之間互斥且窮盡', '容許 ±0.005 個百分點的四捨五入誤差'], limits: ['合計為 1 只代表內部一致，不代表數字正確'] },
  { id: 'ev', no: 2, name: '數學期望值計算器', short: '從研究資料庫載入任一玩法並修改。', C: EvCalculator, formula: 'EV = Σ P(i) × 淨損益(i)\nHouse Edge = −EV ÷ 初始下注\nRTP = 1 − House Edge\nσ = √Σ P(i)(淨損益(i) − EV)²', assumptions: ['淨損益已扣除全部投入', '以初始下注 1 單位為分母'], limits: ['使用者修改後的數字未經審核', '浮點運算；研究頁使用精確分數'] },
  { id: 'rtp', no: 3, name: 'RTP 理論返還率工具', short: '看見 RTP 與命中率的分離。', C: RtpTool, formula: 'RTP = Σ P(i) × 派回倍數(i)\n命中率 = Σ P(i | 派回 > 0)\n假性獲勝 = P(0 < 派回 < 1)', assumptions: ['虛擬機台、公開且固定的派彩表', '每轉投注 1 單位'], limits: ['不代表任何真實機台'] },
  { id: 'winrate-vs-ev', no: 4, name: '勝率與期望值差異展示', short: '高勝率為什麼可以是負期望值。', C: WinRateVsEv, formula: 'EV = p·a − (1 − p)·b\n損益兩平勝率 = b ÷ (a + b)', assumptions: ['只有贏、輸兩種結果'], limits: ['未包含打平'] },
  { id: 'rule-compare', no: 5, name: '規則版本比較器', short: '同名遊戲、不同規則、不同數學。', C: RuleCompare, formula: 'HE(版本) = −EV(版本) ÷ 初始下注', assumptions: ['資料來自研究資料庫的精確計算'], limits: ['不是投注推薦榜單'] },
  { id: 'distribution', no: 6, name: '隨機事件機率分布', short: 'n 局之後，淨贏局數的完整分布。', C: DistributionTool, formula: 'P(K = k) = C(n,k) p^k (1−p)^(n−k)', assumptions: ['每局獨立、勝率固定'], limits: ['只適用 1:1 派彩的淨贏判斷'] },
  { id: 'monte-carlo', no: 7, name: '蒙地卡羅模擬', short: '可重現的隨機模擬，附種子與估計誤差。', C: MonteCarloTool, formula: 'x̄ = Σxᵢ / N\nSE = s / √N\n95% CI = x̄ ± 1.96·SE', assumptions: ['mulberry32 偽隨機數，種子可重現', '每局獨立'], limits: ['模擬估計有誤差；精確值以研究頁為準'] },
  { id: 'confidence', no: 8, name: '樣本數及信賴區間', short: '短期戰績能證明什麼？', C: ConfidenceTool, formula: 'Wilson 區間：(p̂ + z²/2n ± z√(p̂(1−p̂)/n + z²/4n²)) / (1 + z²/n)\n所需局數 n = (z·σ / E)²', assumptions: ['z = 1.96（95%）', '獨立同分布'], limits: ['未處理多重比較與選擇性回報'] },
  { id: 'streak', no: 9, name: '連續虧損機率', short: '長連敗比直覺常見得多。', C: StreakTool, formula: '動態規劃：dp[i][j] = 第 i 局後、目前連敗 j 局且尚未達 k 的機率', assumptions: ['每局獨立、輸的機率固定'], limits: ['打平視為中斷連敗前的「不輸」'] },
  { id: 'ruin', no: 10, name: '資金耗盡風險', short: '正期望值也可能先輸光。', C: RuinTool, formula: 'r = q/p\nP(破產) = (rᵃ − rᴺ) / (1 − rᴺ)', assumptions: ['每局 ±1 單位、平手忽略', '達到目標即停止'], limits: ['非 1:1 派彩時為近似'] },
  { id: 'tail', no: 11, name: '假性獲勝與極端事件', short: '平均值與「一般人」的差距。', C: TailTool, formula: '個人結果 = Σ(派回 − 1) / n\n比較平均數與中位數', assumptions: ['虛擬機台 B、RTP 95%', '種子可重現'], limits: ['模擬資料，非真實機台'] },
  { id: 'travel-cost', no: 12, name: '旅遊優惠真實成本核算器', short: '免費住宿不等於免費旅遊。', C: TravelCostTool, formula: '實際總成本 = 預算 − 有效優惠 + 稅金 + 服務費 + 額外支出 + 博弈淨損 − 博弈淨贏\n有效優惠 = Σ 原本就會購買的優惠面額（上限為預算）', assumptions: ['只有原本就會購買的服務計入節省', '博弈結果為已發生的實際數字'], limits: ['不反推取得優惠所需的博弈支出', '不含機會成本與時間成本'] },
];
/** 每個工具的簡明使用說明（3 步）；模型限制見 TOOLS[].limits 與 assumptions。 */
export const HOW_TO: Record<string, string[]> = {
  'probability-check': ['輸入一個研究數字的淨贏、淨輸、打平機率（百分比）。', '看合計是否等於 100%（容許四捨五入誤差）。', '不等於 100% 時，回頭檢查分母或是否漏了某種結果。'],
  ev: ['從研究資料庫載入一個玩法，或自己輸入每種結果的機率與淨損益。', '淨損益要先扣掉全部投入（輸了填負數、退回填 0）。', '看期望值、莊家優勢與標準差；修改後的數字未經審核，只供學習。'],
  rtp: ['設定虛擬機台每種派回倍數的機率。', '比較 RTP（長期返還）與命中率（有派回的機率）。', '注意「假性獲勝」：派回大於 0 但小於投入，其實是輸。'],
  'winrate-vs-ev': ['拉動勝率滑桿，設定贏時的淨贏與輸時的淨輸。', '觀察期望值何時由負轉正。', '記住：勝率高不代表期望值為正。'],
  'rule-compare': ['選一個遊戲。', '比較不同規則版本的莊家優勢與勝率。', '這是規則差異的教學對照，不是投注推薦榜單。'],
  distribution: ['輸入局數 n 與每局勝率 p。', '看淨贏局數的完整機率分布。', '只適用每局獨立、1:1 派彩的情境。'],
  'monte-carlo': ['選玩法、局數與隨機種子（同一種子可重現同樣結果）。', '執行模擬，看平均值與 95% 信賴區間。', '模擬有誤差；精確值以研究頁的精確計算為準。'],
  confidence: ['輸入樣本局數與觀察到的勝率。', '看 Wilson 信賴區間有多寬。', '用「所需局數」估算要多少樣本才能分辨微小差異。'],
  streak: ['輸入每局輸的機率、總局數與連敗長度 k。', '看至少出現一次 k 連敗的機率。', '長連敗比直覺常見；這不代表下一局比較容易贏。'],
  ruin: ['輸入勝率、起始資金與目標金額（以單位計）。', '看先輸光的機率。', '模型假設每局 ±1 單位；其他派彩結構只能視為近似。'],
  tail: ['設定模擬玩家數與每人局數。', '比較平均結果與中位數（一般人的結果）。', '少數大獎拉高平均值，多數人的結果低於平均。'],
  'travel-cost': ['輸入旅遊預算、取得的優惠與其他支出。', '只把「原本就會花錢買」的優惠算成節省。', '看實際總成本；本工具不反推需要投注多少才能取得優惠。'],
};

export const toolById = (id: string) => TOOLS.find((t) => t.id === id);
export { fmtNum };
