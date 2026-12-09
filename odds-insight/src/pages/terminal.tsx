// ODDS INTELLIGENCE TERMINAL｜勝算數據研究終端
// 每一列研究資料都以同一格式呈現 20 個欄位；未確認的數值一律顯示「仍未確認」，不以推測值填補。
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSeo } from '../lib/router';
import { GradeBadge, PageHead, Panel, SourceLinks, StatusPill, Tabs, Wrap, fmtPct } from '../components/ui';
import { SplitBar } from '../components/charts';
import { GAMES } from '../data/games';
import { researchRows, researchStats, claimMatches, U, type ResearchRow } from '../data/research-db';
import { sourceById } from '../data/sources';
import { Search } from 'lucide-react';

type TerminalRow = ResearchRow;
export { researchRows as terminalRows };

const num = (x: number | null, f: (v: number) => ReactNode) => (x === null ? <span className="text-mute">{U}</span> : f(x));

export default function Terminal() {
  useSeo({ title: 'ODDS INTELLIGENCE TERMINAL 勝算數據研究終端', description: '所有遊戲研究資料的統一格式：規則版本、結算單位、淨贏率、淨輸率、打平率、期望值、莊家優勢、RTP、波動率、分母、公式、方法、來源、查核日期與證據評級。', path: '/terminal', type: 'Dataset', breadcrumb: [{ name: '勝算數據研究終端', path: '/terminal' }] });
  const rows = useMemo(researchRows, []);
  const st = useMemo(researchStats, []);
  const [mode, setMode] = useState<'pro' | 'basic'>('pro');
  const [q, setQ] = useState('');
  const [game, setGame] = useState('all');
  const [grade, setGrade] = useState('all');
  const [sel, setSel] = useState(rows[0].id);
  const shown = rows.filter((r) => (game === 'all' || r.gameSlug === game) && (grade === 'all' || r.grade === grade) && (r.game + r.bet + r.ruleVersion + r.id).toLowerCase().includes(q.toLowerCase()));
  const cur = rows.find((r) => r.id === sel) ?? shown[0];
  const pick = (id: string) => { setSel(id); if (window.innerWidth < 1280) setTimeout(() => document.getElementById('terminal-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); };
  return (
    <>
      <PageHead kicker="ODDS INTELLIGENCE TERMINAL" title="勝算數據研究終端" lead="每一列研究資料都用同一套 20 個欄位呈現，未確認的數值一律標示「仍未確認」。依遊戲排列，不是投注推薦榜單。" crumbs={[{ name: '勝算數據研究終端', path: '/terminal' }]}
        right={<div className="grid grid-cols-4 gap-px overflow-hidden rounded-xl border border-line bg-line text-center">{[[st.records, '研究資料'], [st.formalRecords, '已計算'], [st.grades.S, 'S 級'], [st.unconfirmed, '仍未確認']].map(([v, l]) => <div key={l} className="bg-panel px-3 py-3"><div className="num text-2xl text-gold">{v}</div><div className="text-xs text-mute">{l}</div></div>)}</div>} />
      <Wrap className="py-6">
        <div className="mb-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto]">
          <label className="relative"><span className="sr-only">搜尋研究資料</span><Search size={16} className="absolute left-3 top-3.5 text-mute" aria-hidden /><input type="text" className="w-full !pl-9" placeholder="搜尋遊戲、玩法、規則版本或 ID" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <select aria-label="遊戲" value={game} onChange={(e) => setGame(e.target.value)}><option value="all">全部遊戲</option>{GAMES.map((g) => <option key={g.slug} value={g.slug}>{g.zh}</option>)}</select>
          <select aria-label="證據評級" value={grade} onChange={(e) => setGrade(e.target.value)}><option value="all">全部評級</option>{['S', 'A', 'B', 'C', 'D'].map((g) => <option key={g} value={g}>{g} 級</option>)}</select>
          <Tabs label="顯示模式" value={mode} onChange={setMode} items={[{ id: 'basic', label: '初學者' }, { id: 'pro', label: '專業研究' }]} />
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,7.5fr)_minmax(0,4.5fr)]">
          <ul className="space-y-2 sm:hidden" aria-label="研究資料（手機版）">
            {shown.map((r) => (
              <li key={r.id}><button onClick={() => pick(r.id)} aria-pressed={cur?.id === r.id} className={`w-full rounded-xl border p-3 text-left ${cur?.id === r.id ? 'border-gold bg-gold/10' : 'border-line bg-panel'}`}>
                <div className="flex items-start justify-between gap-2"><div className="font-medium">{r.game}・{r.bet}</div><GradeBadge g={r.grade} compact /></div>
                {mode === 'pro' && <div className="mt-0.5 text-[11.5px] text-mute">{r.ruleVersion}</div>}
                <div className="mt-2 grid grid-cols-4 gap-1 text-center text-[12px]">{([['淨贏', r.pWin], ['淨輸', r.pLoss], ['打平', r.pPush], ['莊家優勢', r.he]] as const).map(([l, v]) => <div key={l}><div className="text-mute">{l}</div><div className="num">{v === null ? '未確認' : fmtPct(v, 2)}</div></div>)}</div>
              </button></li>
            ))}
            {!shown.length && <li className="py-8 text-center text-mute">沒有符合條件的研究資料。</li>}
          </ul>
          <div className="hidden overflow-hidden rounded-xl border border-line bg-panel sm:block">
            <div className="scroll-x max-h-[70vh] overflow-y-auto">
              <table className="min-w-[600px] text-[13px]">
                <thead className="sticky top-0 z-10 bg-panel2"><tr><th>遊戲・玩法・規則版本</th><th className="r">淨贏</th><th className="r">淨輸</th><th className="r">打平</th><th className="r">莊家優勢</th>{mode === 'pro' && <><th className="r">RTP</th><th className="r">σ</th></>}<th>評級</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id} onClick={() => pick(r.id)} aria-selected={cur?.id === r.id} className={`cursor-pointer ${cur?.id === r.id ? 'bg-gold/10' : 'hover:bg-bg2/70'}`}>
                      <td><button className="text-left font-medium hover:text-gold" onClick={(e) => { e.stopPropagation(); pick(r.id); }}>{r.game}・{r.bet}</button>{mode === 'pro' && <div className="text-[11.5px] leading-snug text-mute">{r.ruleVersion}</div>}</td>
                      <td className="r num">{num(r.pWin, (v) => fmtPct(v, 2))}</td><td className="r num">{num(r.pLoss, (v) => fmtPct(v, 2))}</td><td className="r num">{num(r.pPush, (v) => fmtPct(v, 2))}</td>
                      <td className="r num">{num(r.he, (v) => fmtPct(v, mode === 'pro' ? 4 : 2))}</td>
                      {mode === 'pro' && <><td className="r num">{num(r.rtp, (v) => fmtPct(v, 4))}</td><td className="r num">{num(r.sd, (v) => v.toFixed(3))}</td></>}
                      <td><GradeBadge g={r.grade} compact /></td>
                    </tr>
                  ))}
                  {!shown.length && <tr><td colSpan={9} className="py-8 text-center text-mute">沒有符合條件的研究資料。</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          {cur && <Detail r={cur} mode={mode} />}
        </div>
      </Wrap>
    </>
  );
}

function Detail({ r, mode }: { r: TerminalRow; mode: 'pro' | 'basic' }) {
  const field = (k: string, v: ReactNode) => <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2 border-t border-line py-2 text-[13.5px]"><dt className="text-mute">{k}</dt><dd className="m-0">{v}</dd></div>;
  return (
    <Panel className="h-fit scroll-mt-24 p-5 xl:sticky xl:top-24"><div id="terminal-detail" className="scroll-mt-24" />
      <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="text-xs text-gold">{r.game}</div><h2 className="text-xl font-bold">{r.bet}</h2></div><GradeBadge g={r.grade} /></div>
      {r.pWin !== null && <div className="mt-4"><SplitBar parts={[{ label: '淨贏', value: r.pWin, color: 'var(--s3)' }, { label: '淨輸', value: r.pLoss ?? 0, color: 'var(--red)' }, { label: '打平', value: r.pPush ?? 0, color: 'var(--mute)' }]} /></div>}
      {mode === 'basic' && r.ev !== null && <p className="mt-4 text-[15px]">白話：每下注 100 元，長期平均約{r.ev < 0 ? '損失' : '獲得'} <b className="num">{Math.abs(r.ev * 100).toFixed(2)}</b> 元。單局結果只會是其中一種，短期內任何結果都可能出現。</p>}
      <dl className="mt-4">
        {field('遊戲名稱', <Link to={`/games/${r.gameSlug}`} className="text-gold hover:underline">{r.game}</Link>)}
        {field('地區', r.region)}
        {field('規則版本', r.ruleVersion)}
        {field('完整結算單位', r.unit)}
        {field('玩家淨贏率', num(r.pWin, (v) => fmtPct(v)))}
        {field('玩家淨輸率', num(r.pLoss, (v) => fmtPct(v)))}
        {field('打平率', num(r.pPush, (v) => fmtPct(v)))}
        {field('數學期望值', num(r.ev, (v) => <span className="num whitespace-normal break-all">{v.toFixed(6)} ／單位</span>))}
        {field('莊家優勢', num(r.he, (v) => <span className="num whitespace-normal break-all">{fmtPct(v)}{mode === 'pro' && r.exact && r.exact.length < 28 ? `（${r.exact}）` : ''}</span>))}
        {field('RTP', num(r.rtp, (v) => <span className="num whitespace-normal break-all">{fmtPct(v)}（以初始投入為分母）</span>))}
        {field('派彩方式', r.payout)}
        {field('波動率（單局 σ）', num(r.sd, (v) => <span className="num whitespace-normal break-all">{v.toFixed(4)}</span>))}
        {field('計算分母', r.denominator)}
        {mode === 'pro' && field('數學公式', <span className="formula block !py-1.5 text-[12px]">{r.formula}</span>)}
        {field('計算方法', <>{r.methodKind !== '—' && <StatusPill s={r.methodKind} />} <span className="text-mute">{mode === 'pro' ? r.method : ''}</span></>)}
        {field('獨立核算', r.crossCheck ? <><StatusPill s={r.crossCheck.status} /> <span className="text-mute">{r.crossCheck.method}</span>{mode === 'pro' && <div className="mt-1 break-all text-[12px] text-mute">{r.crossCheck.detail}</div>}</> : <span className="text-mute">{r.formal ? '未核算' : U}</span>)}
        {r.claims.length > 0 && field('第三方對照', <ul className="space-y-1">{r.claims.map((c) => { const m = claimMatches(r, c); return <li key={c.sourceId + c.locator}>{sourceById(c.sourceId)?.publisher}：{c.metric} {c.claimedPct}% → 本站 {m?.ours}%（{m?.match ? '一致' : '不一致'}）</li>; })}</ul>)}
        {field('原始資料來源', r.sources.length ? <SourceLinks ids={r.sources.filter((s) => sourceById(s))} /> : <span className="text-mute">純數學推導（條件如上）</span>)}
        {field('查核日期', <span className="num whitespace-normal break-all">{r.audited}</span>)}
        {field('證據評級', <>{r.grade} 級・{r.status}</>)}
        {field('研究限制', <ul className="list-disc pl-4 text-mute">{r.limits.map((l) => <li key={l}>{l}</li>)}{r.note && <li>{r.note}</li>}</ul>)}
        {field('修正歷史', r.corrections.length ? <ul className="space-y-1">{r.corrections.map((c) => <li key={c.text}><span className="num text-mute">{c.date}</span> {c.text}</li>)}</ul> : <span className="text-mute">無</span>)}
      </dl>
      <div className="mt-3 flex flex-wrap gap-3 text-sm">{r.formal && <><Link to={`/evidence/${r.id}`} className="text-gold hover:underline">研究證據 →</Link><Link to={`/rules/${r.id}`} className="text-gold hover:underline">規則版本頁 →</Link></>}<Link to="/changelog" className="text-mute hover:text-ink">全站修正紀錄 →</Link></div>
    </Panel>
  );
}
