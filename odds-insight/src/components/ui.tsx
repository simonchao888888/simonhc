import { useState, type ReactNode } from 'react';
import { Link } from '../lib/router';
import { GRADE_INFO, type Grade } from '../data/games';
import { sourceById } from '../data/sources';
import { ChevronRight, ExternalLink, Info, AlertTriangle, Copy, Check } from 'lucide-react';

export const Wrap = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`mx-auto w-full max-w-[1240px] px-4 sm:px-6 ${className}`}>{children}</div>
);

export function PageHead({ kicker, title, lead, crumbs, right, children }: { kicker?: string; title: string; lead?: string; crumbs?: { name: string; path: string }[]; right?: ReactNode; children?: ReactNode }) {
  return (
    <header className="border-b border-line bg-bg2/60">
      <Wrap className="py-8 sm:py-12">
        {crumbs && <Crumbs items={crumbs} />}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="max-w-3xl">
            {kicker && <div className="mb-3 text-sm font-semibold text-gold">{kicker}</div>}
            <h1 className="text-[32px] font-bold sm:text-[44px]">{title}</h1>
            {lead && <p className="mt-4 text-[17px] text-mute">{lead}</p>}
            {children}
          </div>
          {right}
        </div>
      </Wrap>
    </header>
  );
}

export function Crumbs({ items }: { items: { name: string; path: string }[] }) {
  return (
    <nav aria-label="麵包屑" className="mb-5 flex flex-wrap items-center gap-1 text-[13px] text-mute">
      <Link to="/" className="hover:text-ink">首頁</Link>
      {items.map((c, i) => (
        <span key={c.path} className="flex items-center gap-1">
          <ChevronRight size={13} aria-hidden />
          {i === items.length - 1 ? <span className="text-ink">{c.name}</span> : <Link to={c.path} className="hover:text-ink">{c.name}</Link>}
        </span>
      ))}
    </nav>
  );
}

export function Section({ title, kicker, lead, children, action, id, className = '' }: { title: string; kicker?: string; lead?: string; children: ReactNode; action?: ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={`py-10 sm:py-14 ${className}`}>
      <Wrap>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            {kicker && <div className="mb-2 text-sm font-semibold text-gold">{kicker}</div>}
            <h2 className="text-[26px] font-bold sm:text-[32px]">{title}</h2>
            {lead && <p className="mt-2 text-mute">{lead}</p>}
          </div>
          {action}
        </div>
        {children}
      </Wrap>
    </section>
  );
}

export const Panel = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-xl border border-line bg-panel ${className}`}>{children}</div>
);

export function GradeBadge({ g, compact = false }: { g: Grade; compact?: boolean }) {
  const color = { S: 'var(--gold)', A: 'var(--green)', B: 'var(--blue)', C: 'var(--mute)', D: 'var(--red)' }[g];
  return (
    <span title={`${GRADE_INFO[g].name}：${GRADE_INFO[g].desc}（評級代表證據品質，不代表獲利能力）`} className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap" style={{ borderColor: color, color }}>
      <span className="num">{g}</span>{!compact && <span className="font-normal">{GRADE_INFO[g].desc}</span>}
    </span>
  );
}

export function Pill({ children, tone = 'mute' }: { children: ReactNode; tone?: 'mute' | 'gold' | 'green' | 'red' | 'blue' }) {
  const c = { mute: 'var(--mute)', gold: 'var(--gold)', green: 'var(--green)', red: 'var(--red)', blue: 'var(--blue)' }[tone];
  return <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap" style={{ borderColor: `color-mix(in srgb, ${c} 50%, transparent)`, color: c }}>{children}</span>;
}

export function StatusPill({ s }: { s: string }) {
  const tone = /完成|已查核|已發布|一致|有效|官方規則/.test(s) ? 'green' : /分歧|錯誤|疑義|不支持/.test(s) ? 'red' : /部分|條件|版本/.test(s) ? 'blue' : /研究中|待|開發中/.test(s) ? 'gold' : 'mute';
  return <Pill tone={tone}>{s}</Pill>;
}

export function Btn({ children, to, onClick, variant = 'primary', className = '', type = 'button', disabled, ariaLabel }: { children: ReactNode; to?: string; onClick?: () => void; variant?: 'primary' | 'ghost' | 'quiet'; className?: string; type?: 'button' | 'submit'; disabled?: boolean; ariaLabel?: string }) {
  const cls = `inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-4 text-[15px] font-semibold transition disabled:opacity-40 ${variant === 'primary' ? 'bg-gold text-[var(--on-gold)] hover:brightness-110' : variant === 'ghost' ? 'border border-line bg-transparent text-ink hover:border-gold' : 'text-gold hover:underline px-1'} ${className}`;
  if (to) return <Link to={to} className={cls}>{children}</Link>;
  return <button type={type} onClick={onClick} className={cls} disabled={disabled} aria-label={ariaLabel}>{children}</button>;
}

export function Notice({ children, tone = 'info', title }: { children: ReactNode; tone?: 'info' | 'warn' | 'risk'; title?: string }) {
  const c = tone === 'risk' ? 'var(--red)' : tone === 'warn' ? 'var(--gold)' : 'var(--blue)';
  const Icon = tone === 'info' ? Info : AlertTriangle;
  return (
    <div className="flex gap-3 rounded-lg border p-3.5 text-[14.5px]" style={{ borderColor: `color-mix(in srgb, ${c} 45%, transparent)`, background: `color-mix(in srgb, ${c} 8%, transparent)` }}>
      <Icon size={18} style={{ color: c }} className="mt-0.5 shrink-0" aria-hidden />
      <div>{title && <div className="mb-0.5 font-semibold">{title}</div>}{children}</div>
    </div>
  );
}

export function SourceLinks({ ids, className = '' }: { ids: string[]; className?: string }) {
  if (!ids.length) return <span className="text-sm text-mute">尚無外部來源（純數學推導，條件如上）</span>;
  return (
    <ul className={`space-y-1.5 text-sm ${className}`}>
      {ids.map((id) => {
        const s = sourceById(id);
        if (!s) return null;
        return (
          <li key={id} className="flex flex-wrap items-baseline gap-x-2">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-blue hover:underline">{s.title}<ExternalLink size={12} aria-hidden /></a>
            <span className="text-mute">— {s.publisher}・{s.type}・查核 {s.accessed}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'gold' | 'red' | 'green' }) {
  return (
    <div>
      <div className="text-[13px] text-mute">{label}</div>
      <div className={`num mt-1 text-[28px] font-semibold leading-tight ${tone === 'red' ? 'text-red' : tone === 'green' ? 'text-green' : tone === 'gold' ? 'text-gold' : ''}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[13px] text-mute">{sub}</div>}
    </div>
  );
}

/** Slider + numeric input pair, with validation message. */
export function NumField({ label, value, onChange, min, max, step = 1, unit, hint, slider = true, id }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string; hint?: string; slider?: boolean; id: string }) {
  const [raw, setRaw] = useState<string | null>(null);
  const shown = raw ?? String(value);
  const invalid = raw !== null && (raw.trim() === '' || !Number.isFinite(Number(raw)) || Number(raw) < min || Number(raw) > max);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {unit && <span className="text-xs text-mute">{unit}</span>}
      </div>
      <div className="flex items-center gap-3">
        {slider && <input aria-label={`${label}滑桿`} type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => { setRaw(null); onChange(Number(e.target.value)); }} />}
        <input id={id} type="number" inputMode="decimal" className={`num w-[120px] shrink-0 text-right ${invalid ? '!border-red' : ''}`} value={shown} min={min} max={max} step={step}
          onChange={(e) => { setRaw(e.target.value); const v = Number(e.target.value); if (e.target.value.trim() !== '' && Number.isFinite(v) && v >= min && v <= max) onChange(v); }}
          onBlur={() => setRaw(null)} aria-invalid={invalid} aria-describedby={`${id}-h`} />
      </div>
      <div id={`${id}-h`} className={`mt-1 text-xs ${invalid ? 'text-red' : 'text-mute'}`}>{invalid ? `請輸入 ${min} 到 ${max} 之間的數字` : hint}</div>
    </div>
  );
}

export function CopyBtn({ text, label = '複製' }: { text: string; label?: string }) {
  const [ok, setOk] = useState<null | boolean>(null);
  return (
    <Btn variant="ghost" onClick={async () => { try { await navigator.clipboard.writeText(text); setOk(true); } catch { setOk(false); } setTimeout(() => setOk(null), 1800); }}>
      {ok ? <Check size={16} /> : <Copy size={16} />}{ok === null ? label : ok ? '已複製' : '瀏覽器拒絕複製，請手動選取'}
    </Btn>
  );
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="scroll-x flex gap-1 rounded-lg border border-line bg-bg2 p-1">
      {items.map((it) => (
        <button key={it.id} role="tab" aria-selected={value === it.id} onClick={() => onChange(it.id)}
          className={`min-h-[40px] shrink-0 rounded-md px-3.5 text-sm font-medium whitespace-nowrap ${value === it.id ? 'bg-panel2 text-ink shadow-sm ring-1 ring-gold/50' : 'text-mute hover:text-ink'}`}>{it.label}</button>
      ))}
    </div>
  );
}

export const fmtPct = (x: number, d = 4) => `${(x * 100).toFixed(d)}%`;
export const fmtNum = (x: number, d = 2) => x.toLocaleString('zh-TW', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtNT = (x: number) => `NT$${Math.round(x).toLocaleString('zh-TW')}`;

export function DevStatus({ title, items }: { title: string; items: string[] }) {
  return (
    <Panel className="p-6">
      <div className="mb-2 flex items-center gap-2"><StatusPill s="開發中" /><span className="font-semibold">{title}</span></div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-mute">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </Panel>
  );
}
