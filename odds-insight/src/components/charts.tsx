// 輕量 SVG 圖表：依容器實際像素繪製（ResizeObserver），附 hover tooltip 與表格檢視。
import { useEffect, useRef, useState, type ReactNode } from 'react';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  // 實際寬度量到之前不繪製 SVG（避免預設寬度撐開手機版面造成版面位移）
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    setW(Math.max(240, Math.floor(ref.current.getBoundingClientRect().width)));
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
const niceTicks = (lo: number, hi: number, n = 5) => {
  if (lo === hi) { lo -= 1; hi += 1; }
  const span = hi - lo, step0 = span / n, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) ?? mag * 10;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
};
const fmt = (v: number) => (Math.abs(v) >= 10000 ? `${(v / 1000).toFixed(0)}k` : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(1).replace(/\.0$/, '') : v.toFixed(2));

export interface LineSeries { name: string; data: number[]; color?: string; dim?: boolean }

export function LineChart({ series, xLabel, yLabel, height = 300, xMax, zero = true, fmtX = (x: number) => String(Math.round(x)), fmtY = fmt, caption }: { series: LineSeries[]; xLabel?: string; yLabel?: string; height?: number; xMax?: number; zero?: boolean; fmtX?: (x: number) => string; fmtY?: (y: number) => string; caption?: ReactNode }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = Math.max(...series.map((s) => s.data.length), 2);
  const all = series.flatMap((s) => s.data).filter(Number.isFinite);
  let lo = Math.min(...all, zero ? 0 : Infinity), hi = Math.max(...all, zero ? 0 : -Infinity);
  if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
  const yt = niceTicks(lo, hi, W < 420 ? 4 : 5);
  lo = Math.min(lo, yt[0]); hi = Math.max(hi, yt[yt.length - 1]);
  const m = { l: W < 420 ? 40 : 52, r: 14, t: 14, b: 34 };
  const iw = W - m.l - m.r, ih = height - m.t - m.b;
  const X = (i: number) => m.l + (i / (n - 1)) * iw;
  const Y = (v: number) => m.t + (1 - (v - lo) / (hi - lo || 1)) * ih;
  const xs = (xMax ?? n - 1);
  const xt = niceTicks(0, xs, W < 420 ? 3 : 6).filter((v) => v <= xs);
  const named = series.filter((s) => !s.dim);
  return (
    <figure className="m-0">
      <div ref={ref} className="relative w-full" style={{ height }}>
        {W > 0 && <svg width={W} height={height} className="block" onMouseLeave={() => setHover(null)}
          onMouseMove={(e) => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const i = Math.round(((e.clientX - r.left - m.l) / iw) * (n - 1)); setHover(i >= 0 && i < n ? i : null); }}>
          {yt.map((v) => <g key={v}><line x1={m.l} x2={W - m.r} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeDasharray={v === 0 ? '' : '2 4'} /><text x={m.l - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--mute)" className="num">{fmtY(v)}</text></g>)}
          {xt.map((v) => <text key={v} x={X((v / xs) * (n - 1))} y={height - 12} textAnchor="middle" fontSize="11" fill="var(--mute)" className="num">{fmtX(v)}</text>)}
          {series.map((s, si) => (
            <path key={si} d={s.data.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')} fill="none" stroke={s.color ?? SERIES[si % 4]} strokeWidth={s.dim ? 1 : 2} strokeOpacity={s.dim ? 0.28 : 1} strokeLinejoin="round" />
          ))}
          {hover !== null && <line x1={X(hover)} x2={X(hover)} y1={m.t} y2={m.t + ih} stroke="var(--mute)" strokeOpacity=".5" />}
          {hover !== null && named.map((s, si) => s.data[hover] !== undefined && <circle key={si} cx={X(hover)} cy={Y(s.data[hover])} r="4.5" fill={s.color ?? SERIES[si % 4]} stroke="var(--panel)" strokeWidth="2" />)}
        </svg>}
        {hover !== null && named.length > 0 && (
          <div className="pointer-events-none absolute top-2 rounded-md border border-line bg-panel2 px-2.5 py-1.5 text-xs shadow-lg" style={{ left: Math.min(W - 170, Math.max(0, X(hover) + 10)) }}>
            <div className="mb-0.5 text-mute">{xLabel ?? 'x'}：<span className="num">{fmtX((hover / (n - 1)) * xs)}</span></div>
            {named.map((s, si) => <div key={si} className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full" style={{ background: s.color ?? SERIES[si % 4] }} />{s.name}<span className="num ml-auto pl-2">{fmtY(s.data[hover])}</span></div>)}
          </div>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-mute">
        {named.length > 1 && named.map((s, si) => <span key={si} className="inline-flex items-center gap-1.5"><span className="inline-block h-[3px] w-4 rounded" style={{ background: s.color ?? SERIES[si % 4] }} />{s.name}</span>)}
        {yLabel && <span>縱軸：{yLabel}</span>}{xLabel && <span>橫軸：{xLabel}</span>}{caption}
      </figcaption>
    </figure>
  );
}

/** Horizontal bars in HTML (always legible on phones). */
export function BarList({ rows, max, format = (v) => fmt(v), unit }: { rows: { label: ReactNode; value: number; tone?: 'gold' | 'red' | 'blue' | 'green' | 'mute'; note?: ReactNode }[]; max?: number; format?: (v: number) => string; unit?: string }) {
  const M = max ?? Math.max(...rows.map((r) => Math.abs(r.value)), 1e-12);
  const c = { gold: 'var(--gold)', red: 'var(--red)', blue: 'var(--s1)', green: 'var(--s3)', mute: 'var(--mute)' };
  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_auto]">
          <div className="truncate" title={typeof r.label === 'string' ? r.label : undefined}>{r.label}</div>
          <div className="h-3 rounded bg-bg2" title={`${format(r.value)}${unit ?? ''}`}>
            <div className="h-3 rounded-r" style={{ width: `${Math.min(100, (Math.abs(r.value) / M) * 100)}%`, background: c[r.tone ?? 'blue'], borderTopLeftRadius: 2, borderBottomLeftRadius: 2 }} />
          </div>
          <div className="num text-right">{format(r.value)}{unit}</div>
          {r.note && <div className="col-span-3 -mt-1 text-xs text-mute">{r.note}</div>}
        </div>
      ))}
    </div>
  );
}

/** Column histogram (bins) with hover. */
export function Histogram({ bins, labels, height = 220, highlight, fmtV = (v: number) => (v * 100).toFixed(2) + '%', caption }: { bins: number[]; labels: string[]; height?: number; highlight?: (i: number) => boolean; fmtV?: (v: number) => string; caption?: ReactNode }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const M = Math.max(...bins, 1e-12);
  const m = { l: 8, r: 8, t: 10, b: 26 };
  const bw = (W - m.l - m.r) / bins.length;
  const ih = height - m.t - m.b;
  const every = Math.ceil(bins.length / Math.max(3, Math.floor(W / 64)));
  return (
    <figure className="m-0">
      <div ref={ref} className="relative w-full" style={{ height }}>
        {W > 0 && <svg width={W} height={height} className="block" onMouseLeave={() => setHover(null)}>
          {bins.map((b, i) => {
            const h = (b / M) * ih;
            return (
              <g key={i} onMouseEnter={() => setHover(i)}>
                <rect x={m.l + i * bw} y={m.t} width={bw} height={ih} fill="transparent" />
                <rect x={m.l + i * bw + Math.min(1, bw * 0.1)} y={m.t + ih - h} width={Math.max(1, bw - Math.min(2, bw * 0.2))} height={h} rx={Math.min(3, bw / 3)} fill={highlight?.(i) ? 'var(--red)' : 'var(--s1)'} opacity={hover === null || hover === i ? 1 : 0.55} />
                {i % every === 0 && <text x={m.l + i * bw + bw / 2} y={height - 8} textAnchor="middle" fontSize="11" fill="var(--mute)" className="num">{labels[i]}</text>}
              </g>
            );
          })}
          <line x1={m.l} x2={W - m.r} y1={m.t + ih} y2={m.t + ih} stroke="var(--line)" />
        </svg>}
        {hover !== null && <div className="pointer-events-none absolute top-1 rounded-md border border-line bg-panel2 px-2.5 py-1 text-xs shadow" style={{ left: Math.min(W - 140, Math.max(0, m.l + hover * bw)) }}>{labels[hover]}：<span className="num">{fmtV(bins[hover])}</span></div>}
      </div>
      {caption && <figcaption className="mt-1 text-xs text-mute">{caption}</figcaption>}
    </figure>
  );
}

/** Single stacked bar for win/loss/push style splits. */
export function SplitBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="flex h-4 w-full gap-[2px] overflow-hidden rounded">
        {parts.map((p) => p.value > 0 && <div key={p.label} title={`${p.label} ${(p.value / total * 100).toFixed(4)}%`} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} />)}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {parts.map((p) => <span key={p.label} className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />{p.label}<span className="num text-mute">{(p.value / total * 100).toFixed(4)}%</span></span>)}
      </div>
    </div>
  );
}
