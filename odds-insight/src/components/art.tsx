// 原創 SVG 圖像系統：每個遊戲與旅遊分類都有專屬主題圖，不依賴外部圖片，
// 因此不會出現圖片失效；若未來改用點陣圖，<Photo> 元件會在載入失敗時退回 SVG。
import { useState, type ReactNode } from 'react';

export type ArtKey =
  | 'baccarat' | 'blackjack' | 'roulette' | 'dice' | 'poker' | 'electronic' | 'pachinko' | 'lottery' | 'sports' | 'asian'
  | 'hotel' | 'cruise' | 'airline' | 'audit' | 'region-usa' | 'region-europe' | 'region-asia' | 'region-taiwan'
  | 'curve' | 'grid' | 'cards' | 'wheel' | 'ledger' | 'bigsix';

const G = 'var(--gold)', IV = 'var(--art-ink)', BL = 'var(--blue)', GR = 'var(--green)', RD = 'var(--red)';

const HOTEL_WIN = (() => {
  const d = ['', ''];
  [[60, 90, 60], [130, 50, 70], [210, 70, 55], [275, 30, 75]].forEach(([x, top, w], i) => {
    for (let r = 0; r < Math.floor((210 - top) / 18); r++) for (let c = 0; c < Math.floor(w / 15); c++) d[(r * 7 + c * 3 + i) % 5 === 0 ? 1 : 0] += `M${x + 6 + c * 15} ${top + 10 + r * 18}h8v9h-8z`;
  });
  return d;
})();
const GRID = [...Array.from({ length: 9 }, (_, i) => `M${i * 50} 0V250`), ...Array.from({ length: 6 }, (_, i) => `M0 ${i * 50}H400`)].join('');

function Frame({ children, label, tone = 0 }: { children: ReactNode; label: string; tone?: number }) {
  const id = `g${tone}`;
  return (
    <svg viewBox="0 0 400 250" role="img" aria-label={label} className="block h-full w-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--art-bg1)" />
          <stop offset="1" stopColor="var(--art-bg2)" />
        </linearGradient>
        <radialGradient id={`${id}l`} cx="0.75" cy="0.2" r="0.8">
          <stop offset="0" stopColor="var(--gold)" stopOpacity="0.16" />
          <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="250" fill={`url(#${id})`} />
      <rect width="400" height="250" fill={`url(#${id}l)`} />
      <path d={GRID} stroke="var(--art-grid)" strokeWidth="1" fill="none" />
      {children}
    </svg>
  );
}

const bell = (cx: number, base: number, w: number, h: number) => {
  let d = '';
  for (let i = 0; i <= 60; i++) {
    const x = -3 + (6 * i) / 60;
    const y = Math.exp(-(x * x) / 2);
    d += `${i ? 'L' : 'M'}${(cx + (x * w) / 6).toFixed(1)},${(base - y * h).toFixed(1)}`;
  }
  return d;
};

const Card = ({ x, y, r = 0, n, accent = false }: { x: number; y: number; r?: number; n: string; accent?: boolean }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <rect x="-34" y="-50" width="68" height="100" rx="7" fill="rgba(0,0,0,.25)" transform="translate(4 5)" />
    <rect x="-34" y="-50" width="68" height="100" rx="7" fill="var(--art-card)" stroke={accent ? G : 'var(--art-line)'} strokeWidth="1.5" />
    <text x="0" y="12" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="38" fontWeight="600" fill={accent ? G : 'var(--art-card-ink)'}>{n}</text>
    <text x="-24" y="-32" fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="var(--art-card-ink)" opacity=".6">{n}</text>
  </g>
);

const Die = ({ x, y, s = 46, pips, tilt = 0 }: { x: number; y: number; s?: number; pips: number; tilt?: number }) => {
  const P: Record<number, [number, number][]> = { 1: [[.5, .5]], 2: [[.27, .27], [.73, .73]], 3: [[.25, .25], [.5, .5], [.75, .75]], 4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], 5: [[.25, .25], [.75, .25], [.5, .5], [.25, .75], [.75, .75]], 6: [[.27, .22], [.73, .22], [.27, .5], [.73, .5], [.27, .78], [.73, .78]] };
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt})`}>
      <rect x={-s / 2 + 4} y={-s / 2 + 6} width={s} height={s} rx={s * 0.2} fill="rgba(0,0,0,.28)" />
      <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={s * 0.2} fill="var(--art-card)" stroke="var(--art-line)" />
      {P[pips].map(([a, b], i) => <circle key={i} cx={-s / 2 + a * s} cy={-s / 2 + b * s} r={s * 0.075} fill={pips === 1 || pips === 4 ? RD : 'var(--art-card-ink)'} />)}
    </g>
  );
};

function Roulette({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const n = 37;
  const seg = (i: number) => {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    const ri = r * 0.68;
    const p = (a: number, rr: number) => `${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`;
    return `M${p(a0, ri)}L${p(a0, r)}A${r},${r} 0 0 1 ${p(a1, r)}L${p(a1, ri)}A${ri},${ri} 0 0 0 ${p(a0, ri)}Z`;
  };
  return (
    <g>
      <circle cx={cx + 5} cy={cy + 7} r={r + 10} fill="rgba(0,0,0,.3)" />
      <circle cx={cx} cy={cy} r={r + 10} fill="var(--art-card)" stroke={G} strokeWidth="2" />
      {Array.from({ length: n }, (_, i) => <path key={i} d={seg(i)} fill={i === 0 ? GR : i % 2 ? 'var(--art-bg1)' : RD} stroke="var(--art-card)" strokeWidth=".8" opacity={i === 0 ? 1 : 0.92} />)}
      <circle cx={cx} cy={cy} r={r * 0.66} fill="var(--art-bg2)" stroke={G} strokeWidth="1.5" />
      <circle cx={cx} cy={cy} r={r * 0.3} fill="none" stroke={G} strokeWidth="1" opacity=".6" />
      {Array.from({ length: 4 }, (_, i) => <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(i * Math.PI / 2) * r * 0.6} y2={cy + Math.sin(i * Math.PI / 2) * r * 0.6} stroke={G} strokeWidth="2.5" strokeLinecap="round" />)}
      <circle cx={cx} cy={cy} r="6" fill={G} />
      <circle cx={cx + r * 0.82} cy={cy - r * 0.36} r="5" fill="#F5F3EF" stroke="rgba(0,0,0,.3)" />
    </g>
  );
}

const ART: Record<ArtKey, () => ReactNode> = {
  baccarat: () => (<>
    <path d="M-20 250 Q200 150 420 250" fill="var(--art-felt)" opacity=".55" />
    <path d={bell(300, 210, 190, 120)} fill="none" stroke={G} strokeWidth="2" opacity=".55" />
    <Card x={130} y={118} r={-12} n="9" accent /><Card x={188} y={112} r={6} n="0" />
    <text x="150" y="215" fontFamily="IBM Plex Mono" fontSize="13" fill={IV} opacity=".8">P(莊) 45.86%  P(閒) 44.62%</text>
  </>),
  blackjack: () => (<>
    <Card x={110} y={125} r={-10} n="A" accent /><Card x={160} y={120} r={7} n="10" />
    <g stroke={G} strokeWidth="1.6" fill="none" opacity=".85"><path d="M235 125 L290 80 M235 125 L290 125 M235 125 L290 170 M290 80 L340 60 M290 80 L340 100" /></g>
    {[[235, 125], [290, 80], [290, 125], [290, 170], [340, 60], [340, 100]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill={i ? BL : G} />)}
    <text x="300" y="215" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill={IV} opacity=".75">決策樹 · 仍未確認</text>
  </>),
  roulette: () => (<><Roulette cx={150} cy={128} r={88} /><path d={bell(320, 215, 120, 90)} fill="none" stroke={G} strokeWidth="2" opacity=".6" /><text x="320" y="238" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill={IV} opacity=".8">1/37 · 2/38 · 3/39</text></>),
  dice: () => (<><Die x={130} y={120} pips={5} tilt={-12} s={58} /><Die x={200} y={150} pips={3} tilt={8} s={58} /><Die x={260} y={100} pips={6} tilt={-4} s={58} />
    <g fill={BL} opacity=".85">{[1, 3, 6, 10, 15, 21, 25, 27, 27, 25, 21, 15, 10, 6, 3, 1].map((h, i) => <rect key={i} x={40 + i * 20} y={240 - h * 2.2} width="14" height={h * 2.2} rx="2" />)}</g></>),
  poker: () => (<><Card x={150} y={120} r={-16} n="Q" /><Card x={200} y={110} r={0} n="K" /><Card x={250} y={120} r={16} n="A" accent />
    <text x="200" y="222" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="13" fill={IV} opacity=".8">C(52,3) = 22,100</text></>),
  electronic: () => (<>
    <rect x="95" y="40" width="210" height="160" rx="14" fill="var(--art-card)" stroke={G} strokeWidth="1.5" />
    <rect x="112" y="58" width="176" height="74" rx="6" fill="var(--art-bg2)" />
    {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={120 + i * 34} y="68" width="28" height="54" rx="4" fill="var(--art-card)" stroke={i === 2 ? G : 'var(--art-line)'} />)}
    {[0.3, 0.55, 0.42, 0.8, 0.65].map((h, i) => <rect key={i} x={122 + i * 34} y={188 - h * 44} width="24" height={h * 44} rx="2" fill={i === 3 ? G : BL} opacity=".85" />)}
    <text x="200" y="230" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill={IV} opacity=".8">RTP ≠ 命中率</text></>),
  pachinko: () => (<>
    <rect x="120" y="20" width="160" height="210" rx="16" fill="var(--art-card)" stroke={G} strokeWidth="1.5" />
    <path fill="var(--art-card-ink)" opacity=".55" d={Array.from({ length: 56 }, (_, k) => { const r = Math.floor(k / 7), c = k % 7, x = 140 + c * 20 + (r % 2) * 10, y = 50 + r * 20; return `M${x - 2.2} ${y}a2.2 2.2 0 1 0 4.4 0a2.2 2.2 0 1 0 -4.4 0`; }).join('')} />
    <path d="M200 40 C 215 70, 185 100, 205 130 S 190 180, 200 200" fill="none" stroke={G} strokeWidth="2" strokeDasharray="3 4" />
    <circle cx="200" cy="200" r="7" fill="#F5F3EF" stroke={G} /></>),
  lottery: () => (<>{[3, 12, 19, 24, 31, 38].map((n, i) => (
    <g key={n} transform={`translate(${70 + i * 52} ${105 + (i % 2) * 22})`}><circle r="22" fill="rgba(0,0,0,.25)" cx="3" cy="4" /><circle r="22" fill="var(--art-card)" stroke={i === 5 ? G : 'var(--art-line)'} /><text y="6" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="16" fontWeight="600" fill={i === 5 ? G : 'var(--art-card-ink)'}>{n}</text></g>))}
    <text x="200" y="210" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="13" fill={IV} opacity=".8">1 / 22,085,448</text></>),
  sports: () => (<>
    <ellipse cx="200" cy="130" rx="150" ry="70" fill="none" stroke={G} strokeWidth="2" /><ellipse cx="200" cy="130" rx="118" ry="46" fill="none" stroke="var(--art-line)" strokeWidth="1.5" />
    <polyline points="70,190 120,160 170,172 220,120 270,135 330,80" fill="none" stroke={BL} strokeWidth="2.5" />
    {[[120, 160], [220, 120], [330, 80]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill={G} />)}
    <text x="200" y="232" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill={IV} opacity=".8">Σ 1/oᵢ − 1 = overround</text></>),
  asian: () => (<>{['中', '發', '東', '南'].map((c, i) => (
    <g key={c} transform={`translate(${110 + i * 60} ${120}) rotate(${(i - 1.5) * 5})`}><rect x="-24" y="-36" width="48" height="72" rx="6" fill="rgba(0,0,0,.25)" transform="translate(3 5)" /><rect x="-24" y="-36" width="48" height="72" rx="6" fill="var(--art-card)" stroke="var(--art-line)" /><text y="10" textAnchor="middle" fontSize="28" fontWeight="700" fill={i === 0 ? RD : i === 1 ? GR : 'var(--art-card-ink)'}>{c}</text></g>))}
    <text x="200" y="215" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill={IV} opacity=".8">17 / 216 ≈ 7.87%</text></>),
  hotel: () => (<>
    <path d={bell(200, 238, 400, 60)} fill="var(--art-felt)" opacity=".35" />
    {[[60, 90, 60], [130, 50, 70], [210, 70, 55], [275, 30, 75]].map(([x, top, w]) => <rect key={x} x={x} y={top} width={w} height={230 - top} fill="var(--art-card)" stroke="var(--art-line)" />)}
    <path d={HOTEL_WIN[0]} fill="var(--art-bg2)" opacity=".9" /><path d={HOTEL_WIN[1]} fill={G} opacity=".9" />
    <line x1="0" y1="230" x2="400" y2="230" stroke={G} strokeWidth="1.5" /></>),
  cruise: () => (<>
    <circle cx="320" cy="60" r="26" fill={G} opacity=".8" />
    <path d="M70 160 L330 160 L300 195 L95 195 Z" fill="var(--art-card)" stroke={G} strokeWidth="1.5" />
    <rect x="110" y="128" width="170" height="32" rx="4" fill="var(--art-card)" stroke="var(--art-line)" /><rect x="140" y="104" width="110" height="24" rx="4" fill="var(--art-card)" stroke="var(--art-line)" />
    {Array.from({ length: 10 }, (_, i) => <circle key={i} cx={122 + i * 16} cy="144" r="3" fill={BL} />)}
    <path d="M0 210 Q50 200 100 210 T200 210 T300 210 T400 210 V250 H0Z" fill={BL} opacity=".35" /><path d="M0 225 Q50 215 100 225 T200 225 T300 225 T400 225 V250 H0Z" fill={BL} opacity=".5" /></>),
  airline: () => (<>
    <circle cx="200" cy="300" r="230" fill="none" stroke="var(--art-line)" strokeWidth="1.5" />
    <path d="M60 190 Q200 40 340 150" fill="none" stroke={G} strokeWidth="2" strokeDasharray="6 6" />
    <circle cx="60" cy="190" r="6" fill={BL} /><circle cx="340" cy="150" r="6" fill={BL} />
    <g transform="translate(205 88) rotate(12)"><path d="M-30 0 L30 0 M-6 0 L-18 -20 M-6 0 L-18 20 M22 0 L14 -8 M22 0 L14 8" stroke={IV} strokeWidth="5" strokeLinecap="round" /></g></>),
  audit: () => (<>
    {['A', 'B', 'C'].map((t, i) => (<g key={t} transform={`translate(${70 + i * 70} ${50 + i * 8})`}><rect width="56" height="72" rx="5" fill="var(--art-card)" stroke="var(--art-line)" /><text x="28" y="24" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="14" fill={G}>AI {t}</text>{[36, 46, 56].map((y) => <rect key={y} x="10" y={y} width="36" height="4" rx="2" fill="var(--art-card-ink)" opacity=".3" />)}</g>))}
    <path d="M98 128 C 110 175, 200 160, 300 175 M168 136 C 180 170, 240 165, 300 175 M238 144 C 250 170, 270 170, 300 175" fill="none" stroke={G} strokeWidth="1.5" opacity=".7" />
    <circle cx="315" cy="175" r="28" fill="var(--art-card)" stroke={GR} strokeWidth="2.5" /><path d="M302 176 L312 186 L330 164" fill="none" stroke={GR} strokeWidth="4" strokeLinecap="round" /></>),
  'region-usa': () => <Globe lon={-100} lat={38} label="AMERICAS" />,
  'region-europe': () => <Globe lon={5} lat={48} label="EUROPE" />,
  'region-asia': () => <Globe lon={115} lat={22} label="ASIA" />,
  'region-taiwan': () => <Globe lon={121} lat={24} label="TAIWAN" />,
  curve: () => (<><path d={bell(200, 215, 330, 160)} fill="var(--art-felt)" opacity=".45" stroke={G} strokeWidth="2" /><line x1="200" y1="50" x2="200" y2="215" stroke={BL} strokeWidth="1.5" strokeDasharray="4 4" /><text x="206" y="62" fontFamily="IBM Plex Mono" fontSize="12" fill={IV}>E[X]</text></>),
  grid: () => (<>{Array.from({ length: 6 }, (_, r) => Array.from({ length: 6 }, (_, c) => <rect key={`${r}${c}`} x={110 + c * 30} y={35 + r * 30} width="26" height="26" rx="4" fill={r + c === 5 ? G : 'var(--art-card)'} stroke="var(--art-line)" opacity={r + c === 5 ? 1 : 0.8} />))}<text x="200" y="232" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill={IV} opacity=".8">6 / 36 = 1/6</text></>),
  cards: () => (<><Card x={150} y={120} r={-8} n="4" /><Card x={210} y={118} r={6} n="5" accent /><text x="200" y="222" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="12" fill={IV} opacity=".8">128/416 · 127/415 · …</text></>),
  wheel: () => <Roulette cx={200} cy={125} r={92} />,
  bigsix: () => <BigSix />,
  ledger: () => (<><rect x="110" y="40" width="180" height="170" rx="8" fill="var(--art-card)" stroke="var(--art-line)" />{[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><rect x="126" y={62 + i * 22} width={70 + ((i * 37) % 50)} height="6" rx="3" fill="var(--art-card-ink)" opacity=".35" /><rect x="236" y={62 + i * 22} width="38" height="6" rx="3" fill={i === 5 ? G : BL} opacity=".8" /></g>)}<line x1="126" y1="190" x2="274" y2="190" stroke={G} strokeWidth="1.5" /></>),
};

// 大六輪：直立轉輪、54 格（依馬里蘭官方排列順序），頂端指針
const BIGSIX_ORDER = 'J 1 2 1 5 2 1 10 1 5 1 2 1 20 1 2 1 5 2 1 10 1 2 5 1 2 1 L 2 5 2 1 2 1 10 1 5 1 2 1 20 1 2 1 5 2 1 10 1 2 5 1 2 1'.split(' ');
const BIGSIX_COLOR: Record<string, string> = { '1': 'var(--art-card)', '2': '#4D8ED8', '5': '#329D91', '10': '#C8AD75', '20': '#A97FE0', J: '#C85D5D', L: '#C85D5D' };
function BigSix() {
  const cx = 200, cy = 132, R = 104, r0 = 58, n = 54;
  const pt = (a: number, rr: number) => `${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`;
  return (
    <g>
      <rect x="194" y="128" width="12" height="118" rx="3" fill="var(--art-bg1)" stroke="var(--art-line)" />
      <circle cx={cx + 5} cy={cy + 7} r={R + 8} fill="rgba(0,0,0,.3)" />
      <circle cx={cx} cy={cy} r={R + 8} fill="var(--art-bg2)" stroke={G} strokeWidth="2" />
      {BIGSIX_ORDER.map((v, i) => {
        const a0 = (i / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n, a1 = a0 + (Math.PI * 2) / n;
        return <path key={i} d={`M${pt(a0, r0)}L${pt(a0, R)}A${R},${R} 0 0 1 ${pt(a1, R)}L${pt(a1, r0)}A${r0},${r0} 0 0 0 ${pt(a0, r0)}Z`} fill={BIGSIX_COLOR[v]} stroke="var(--art-bg2)" strokeWidth="1" />;
      })}
      <circle cx={cx} cy={cy} r={r0 - 2} fill="var(--art-bg1)" stroke={G} strokeWidth="1.5" />
      <text x={cx} y={cy - 4} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="15" fill={IV}>54</text>
      <text x={cx} y={cy + 14} textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="10" fill={IV} opacity=".7">23·15·8·4·2·1·1</text>
      <path d={`M${cx - 9} 14 L${cx + 9} 14 L${cx} 32 Z`} fill={G} />
    </g>
  );
}

function Globe({ lon, lat, label }: { lon: number; lat: number; label: string }) {
  const R = 95, cx = 200, cy = 128;
  const rad = Math.PI / 180;
  const proj = (lo: number, la: number) => {
    const l = (lo - lon) * rad, p = la * rad, p0 = lat * rad;
    const x = Math.cos(p) * Math.sin(l);
    const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l);
    const vis = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l) > 0;
    return { x: cx + x * R, y: cy - y * R, vis };
  };
  const line = (pts: { x: number; y: number; vis: boolean }[]) => pts.reduce((d, p, i) => d + (p.vis ? `${i && pts[i - 1].vis ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}` : ''), '');
  return (
    <g>
      <circle cx={cx + 5} cy={cy + 7} r={R} fill="rgba(0,0,0,.3)" />
      <circle cx={cx} cy={cy} r={R} fill="var(--art-card)" stroke={G} strokeWidth="1.5" />
      <path fill="none" stroke="var(--art-line)" strokeWidth=".9" d={[...[-60, -30, 0, 30, 60].map((la) => line(Array.from({ length: 73 }, (_, i) => proj(-180 + i * 5, la)))), ...Array.from({ length: 12 }, (_, k) => line(Array.from({ length: 37 }, (_, i) => proj(-180 + k * 30, -90 + i * 5))))].join('')} />
      <circle cx={cx} cy={cy} r="9" fill={G} opacity=".35" /><circle cx={cx} cy={cy} r="4.5" fill={G} />
      <text x="200" y="244" textAnchor="middle" fontFamily="IBM Plex Mono" fontSize="11" letterSpacing="3" fill={IV} opacity=".7">{label}</text>
    </g>
  );
}

export function Art({ k, label, className = '' }: { k: ArtKey; label: string; className?: string }) {
  const tone = ['baccarat', 'roulette', 'hotel', 'audit', 'curve'].includes(k) ? 1 : 0;
  return <div className={`overflow-hidden ${className}`}><Frame label={label} tone={tone}>{ART[k]()}</Frame></div>;
}

/** Raster image with automatic fallback to the matching SVG plate if loading fails. */
export function Photo({ src, alt, fallback, className = '' }: { src: string; alt: string; fallback: ArtKey; className?: string }) {
  const [bad, setBad] = useState(false);
  if (bad || !src) return <Art k={fallback} label={alt} className={className} />;
  return <img src={src} alt={alt} className={`object-cover ${className}`} onError={() => setBad(true)} loading="lazy" />;
}

/* ------------------------------- Hero visual ------------------------------- */
export function HeroArt() {
  const pts = Array.from({ length: 41 }, (_, i) => {
    const x = -4 + (8 * i) / 40;
    return [x, Math.exp(-((x + 0.35) ** 2) / 2)];
  });
  const W = 640, H = 520;
  const sx = (x: number) => 40 + ((x + 4) / 8) * (W - 80);
  const sy = (y: number) => 470 - y * 250;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-full w-full" role="img" aria-label="機率分布曲線、輪盤與骰子組成的研究主視覺">
      <defs>
        <radialGradient id="hglow" cx="0.62" cy="0.38" r="0.6"><stop offset="0" stopColor="var(--gold)" stopOpacity=".22" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></radialGradient>
        <linearGradient id="harea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--gold)" stopOpacity=".35" /><stop offset="1" stopColor="var(--gold)" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#hglow)" />
      <path stroke="var(--line)" strokeOpacity=".5" fill="none" d={[...Array.from({ length: 13 }, (_, i) => `M${(40 + i * 46.6).toFixed(1)} 40V470`), ...Array.from({ length: 10 }, (_, i) => `M40 ${(40 + i * 47.8).toFixed(1)}H${W - 40}`)].join('')} />
      <g transform="translate(486 150)" opacity=".95"><Roulette cx={0} cy={0} r={100} /></g>
      <path d={`M${sx(-4)},${sy(0)} ` + pts.map(([x, y]) => `L${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ') + ` L${sx(4)},${sy(0)} Z`} fill="url(#harea)" />
      <path d={pts.map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(' ')} fill="none" stroke="var(--gold)" strokeWidth="2.5" />
      <line x1={sx(0)} y1="200" x2={sx(0)} y2="470" stroke="var(--ink)" strokeOpacity=".5" strokeDasharray="5 6" />
      <line x1={sx(-0.35)} y1="205" x2={sx(-0.35)} y2="470" stroke="var(--red)" strokeWidth="2" />
      <text x={sx(-0.35) - 8} y="198" textAnchor="end" fontFamily="IBM Plex Mono" fontSize="14" fill="var(--red)">E[X] &lt; 0</text>
      <text x={sx(0) + 8} y="214" fontFamily="IBM Plex Mono" fontSize="14" fill="var(--ink)" opacity=".7">0</text>
      <g transform="translate(110 120)"><Die x={0} y={0} pips={3} tilt={-14} s={62} /></g>
      <g transform="translate(190 92)"><Die x={0} y={0} pips={5} tilt={9} s={52} /></g>
      <line x1="40" y1="470" x2={W - 40} y2="470" stroke="var(--ink)" strokeOpacity=".5" />
      <text x={W - 40} y="496" textAnchor="end" fontFamily="IBM Plex Mono" fontSize="13" fill="var(--ink)" opacity=".7">淨損益分布 · n 局</text>
    </svg>
  );
}

/* ---------------------------------- Logo ---------------------------------- */
// O：機率分布曲線被收在圓中；I：一條數學座標軸。兩者構成 OI 圖標。
export function LogoMark({ size = 36, mono = false }: { size?: number; mono?: boolean }) {
  const c = mono ? 'currentColor' : 'var(--gold)';
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="19" cy="24" r="15" fill="none" stroke={c} strokeWidth="3" />
      <path d="M7.5 29.5 C 12 29.5, 13.5 14, 19 14 S 26 29.5, 30.5 29.5" fill="none" stroke={mono ? 'currentColor' : 'var(--ink)'} strokeWidth="2.2" strokeLinecap="round" />
      <line x1="7" y1="30.5" x2="31" y2="30.5" stroke={c} strokeWidth="1.4" opacity=".7" />
      <rect x="39" y="9" width="3.4" height="30" rx="1.2" fill={c} />
      <rect x="36.5" y="9" width="8.4" height="2.4" rx="1" fill={c} />
      <rect x="36.5" y="36.6" width="8.4" height="2.4" rx="1" fill={c} />
    </svg>
  );
}

export function LogoFull({ stacked = false, size = 34 }: { stacked?: boolean; size?: number }) {
  if (stacked)
    return (
      <div className="flex flex-col items-center gap-2 text-center">
        <LogoMark size={size * 1.8} />
        <div className="text-xl font-bold tracking-wide text-ink">勝算研究室</div>
        <div className="font-[Inter] text-xs font-semibold tracking-[0.28em] text-gold">ODDS INSIGHT</div>
      </div>
    );
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <div className="leading-none">
        <div className="text-[17px] font-bold tracking-wide text-ink">勝算研究室</div>
        <div className="mt-1 font-[Inter] text-[10px] font-semibold tracking-[0.26em] text-gold">ODDS INSIGHT</div>
      </div>
    </div>
  );
}
