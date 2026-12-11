// Research Evidence Center 研究證據中心：每一份正式研究的規則、來源章節、公式、輸入、精確結果、交叉驗證、測試紀錄與修正歷史。
import { useMemo, useState, type ReactNode } from 'react';
import { ReadingSwitch, useLevel, Per100, Outcomes } from '../components/learn';
import { Link, useSeo, BASE } from '../lib/router';
import { GradeBadge, Notice, PageHead, Panel, StatusPill, Wrap, fmtPct } from '../components/ui';
import { researchRows, researchStats } from '../data/research-db';
import { evidenceRecord, EVIDENCE_PROGRAMS } from '../data/evidence-export';
import { sourceById, SOURCE_SUPPORT } from '../data/sources';
import { REPO_URL, SOURCE_COMMIT, buildLabel, taipei } from '../lib/version';
import { TESTS as tests } from '../data/test-evidence';
import { Download, FileCode2 } from 'lucide-react';

const dl = (p: string) => `${BASE}/evidence/${p}`;
const fileName = (p: string) => p.split('/').pop()!;

function TestRun() {
  if (!tests.runAt) return <Notice tone="warn">此版本建置前沒有執行測試紀錄腳本，因此不顯示任何測試結果。</Notice>;
  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold">最近一次實際執行的測試</h2><span className="num text-sm text-mute">{taipei(tests.runAt)}・{tests.passed}/{tests.total} 項通過</span></div>
      <p className="mt-1 text-xs text-mute">由 scripts/run-evidence.mjs 在建置前實際執行並寫入；失敗會如實顯示為失敗。執行環境：{Object.values(tests.environment).join('／')}</p>
      <ul className="mt-3 divide-y divide-line text-sm">
        {tests.results.map((t) => (
          <li key={t.name} className="flex flex-wrap items-start justify-between gap-2 py-2">
            <div className="min-w-0"><div className="font-medium">{t.name}</div><div className="num break-all text-xs text-mute" style={{ whiteSpace: 'normal' }}>{t.command}</div></div>
            <div className="text-right"><StatusPill s={t.passed ? '通過' : '失敗'} /><div className="mt-0.5 text-xs text-mute">{t.detail}（{(t.durationMs / 1000).toFixed(1)} 秒）</div></div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function EvidenceCenter() {
  useSeo({ title: '研究證據中心 Research Evidence Center', description: '每一份正式研究的 Research ID、規則版本、原始來源章節、計算程式、公式、精確結果、交叉驗證、測試紀錄與修正歷史，並提供 JSON／CSV 與研究程式下載。', path: '/evidence', type: 'Dataset', breadcrumb: [{ name: '研究證據中心', path: '/evidence' }] });
  const st = useMemo(researchStats, []);
  const rows = useMemo(() => researchRows().filter((r) => r.formal), []);
  const [g, setG] = useState('all');
  const games = [...new Map(rows.map((r) => [r.gameSlug, r.game])).entries()];
  const shown = rows.filter((r) => g === 'all' || r.gameSlug === g);
  return (
    <>
      <PageHead kicker="RESEARCH EVIDENCE CENTER" title="研究證據中心" lead="每一個公開的研究數字，都可以在這裡找到它的規則版本、原文出處、計算程式、精確分數、第二套實作的比對結果與實際測試紀錄。可以下載資料或程式自行重算。" crumbs={[{ name: '研究證據中心', path: '/evidence' }]} />
      <Wrap className="space-y-6 py-8">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
          {[[`${st.formalRecords}`, '正式研究資料'], [`${st.dualImpl}/${st.formalRecords}`, '第二套實作逐位一致'], [`${st.claimsMatched}/${st.claimsChecked}`, '第三方公布值對照一致'], [`${st.sourcesTextChecked}/${st.sources}`, '來源已逐段核對原文']].map(([v, l]) => (
            <div key={l} className="bg-panel p-4"><div className="num text-[28px] font-semibold text-gold">{v}</div><div className="text-xs text-mute">{l}</div></div>
          ))}
        </div>
        <Panel className="flex flex-wrap items-center gap-3 p-5 text-sm">
          <span className="font-semibold">下載：</span>
          <a className="inline-flex items-center gap-1 text-gold hover:underline" href={dl('research.json')} download><Download size={15} />全部研究（JSON）</a>
          <a className="inline-flex items-center gap-1 text-gold hover:underline" href={dl('research.csv')} download><Download size={15} />研究總表（CSV）</a>
          <span className="text-mute">｜目前版本 {buildLabel()}{SOURCE_COMMIT && <>・<a className="text-gold underline underline-offset-2" href={`${REPO_URL}/tree/${SOURCE_COMMIT}/odds-insight`} rel="noopener" target="_blank">在 GitHub 查看該版原始碼</a></>}</span>
        </Panel>
        <TestRun />
        <section>
          <h2 className="mb-3 text-lg font-semibold">可獨立執行的研究程式</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {EVIDENCE_PROGRAMS.map((p) => <a key={p} href={dl(`code/${fileName(p)}`)} className="flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-sm hover:border-gold" download><FileCode2 size={16} className="text-gold" /><span className="num break-all">{p}</span></a>)}
          </div>
          <p className="mt-2 text-xs text-mute">Python 需要 3.10 以上（三張撲克比對另需 numpy）；C 程式以 cc -O2 編譯即可執行。TypeScript 引擎在完整原始碼中以 npx vitest run 執行。</p>
        </section>
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">研究清單</h2>
            <select aria-label="篩選遊戲" value={g} onChange={(e) => setG(e.target.value)}><option value="all">全部遊戲（{rows.length}）</option>{games.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select></div>
          <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="stack min-w-[720px] text-sm">
            <thead><tr><th>Research ID</th><th>研究</th><th className="r">莊家優勢</th><th>第二實作</th><th>評級</th></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id}>
                <td data-l="Research ID"><Link to={`/evidence/${r.id}`} className="num text-xs text-gold hover:underline">{r.id}</Link></td>
                <td data-l="研究">{r.game}・{r.bet}<div className="text-xs text-mute">{r.ruleVersion}</div></td>
                <td data-l="莊家優勢" className="r num">{r.he === null ? '—' : fmtPct(r.he, 4)}</td>
                <td data-l="第二實作">{r.crossCheck ? <StatusPill s={r.crossCheck.status} /> : '—'}</td>
                <td data-l="評級"><GradeBadge g={r.grade} compact /></td>
              </tr>))}
            </tbody></table></div></div>
        </section>
        <Notice title="這裡沒有的東西">本站沒有人工審稿紀錄、AI 審核紀錄或任何官方認證，因此不顯示這些欄位。所有「一致」都是程式比對的結果，詳細條件寫在每一筆研究裡。</Notice>
      </Wrap>
    </>
  );
}

export function EvidenceDetail({ id }: { id: string }) {
  const rec = useMemo(() => evidenceRecord(id), [id]);
  const row = useMemo(() => researchRows().find((r) => r.id === id), [id]);
  useSeo({ title: rec ? `研究證據：${rec.game}・${rec.bet}` : '找不到研究證據', description: rec ? `${rec.researchId}｜${rec.ruleVersion}｜精確結果、公式、來源章節、交叉驗證與測試紀錄。` : '', path: `/evidence/${id}`, type: 'Dataset', noindex: !rec, breadcrumb: [{ name: '研究證據中心', path: '/evidence' }, { name: id, path: `/evidence/${id}` }] });
  const lv = useLevel();
  const view: 'basic' | 'pro' = lv === 'pro' ? 'pro' : 'basic';
  if (!rec || !row) return <Wrap className="py-16"><h1 className="text-2xl font-bold">找不到這筆研究證據</h1><p className="mt-2 text-mute"><Link to="/evidence" className="text-gold">回研究證據中心</Link></p></Wrap>;
  const F = ({ k, children }: { k: string; children: ReactNode }) => <div className="grid gap-1 border-t border-line py-3 text-[14.5px] sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-3"><dt className="text-mute">{k}</dt><dd className="m-0 min-w-0">{children}</dd></div>;
  const pct = (v: number | null, d = 4) => (v === null ? '仍未確認' : fmtPct(v, d));
  return (
    <>
      <PageHead kicker={`RESEARCH ID・${rec.researchId}`} title={`${rec.game}・${rec.bet}`} lead={rec.ruleVersion} crumbs={[{ name: '研究證據中心', path: '/evidence' }, { name: rec.researchId, path: `/evidence/${id}` }]} right={<GradeBadge g={rec.grade} />} />
      <Wrap className="grid gap-6 py-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><ReadingSwitch />
            <a className="inline-flex items-center gap-1 text-sm text-gold hover:underline" href={dl(`data/${rec.researchId}.json`)} download><Download size={15} />下載本研究 JSON</a></div>
          {view === 'basic' && <div className="mb-4"><Per100 id={rec.researchId} /></div>}
          {lv === 'r3' && <div className="mb-4"><Outcomes id={rec.researchId} /></div>}
          {view === 'basic' && <Notice>白話：在「{rec.ruleVersion}」這個規則版本下，每下注 100 元，長期平均約{(rec.results.ev ?? 0) < 0 ? '損失' : '獲得'} <b className="num">{Math.abs((rec.results.ev ?? 0) * 100).toFixed(2)}</b> 元。這是長期平均，不是單次結果；規則一變，數字就不同。</Notice>}
          <dl className="mt-2">
            <F k="Research ID"><span className="num">{rec.researchId}</span></F>
            <F k="規則版本">{rec.ruleVersion}<ul className="mt-2 list-disc space-y-1 pl-5 text-mute">{rec.rules.map((x) => <li key={x}>{x}</li>)}</ul><div className="mt-1 text-xs text-mute">依據：{rec.officialRule}</div></F>
            <F k="結算單位與分母">{rec.settlementUnit}<div className="text-mute">{rec.denominator}</div></F>
            <F k="精確計算結果">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{([['淨贏', rec.results.pWin], ['淨輸', rec.results.pLoss], ['打平', rec.results.pPush], ['莊家優勢', rec.results.houseEdge]] as const).map(([l, v]) => <div key={l} className="rounded-lg border border-line p-2"><div className="text-xs text-mute">{l}</div><div className="num">{pct(v)}</div></div>)}</div>
              <div className="mt-2 text-sm">RTP <span className="num">{pct(rec.results.rtp)}</span>・單局標準差 <span className="num">{rec.results.sd?.toFixed(4)}</span></div>
              {view === 'pro' && <div className="mt-2 space-y-1 text-xs"><div>期望值（精確分數）<span className="num block break-all text-mute">{rec.results.evExact}</span></div><div>莊家優勢（精確分數）<span className="num block break-all text-mute">{rec.results.houseEdgeExact}</span></div></div>}
            </F>
            <F k="原始輸入資料">
              <div className="scroll-x"><table className="min-w-[420px] text-[13px]"><thead><tr><th>結果</th><th className="r">淨損益</th><th className="r">機率</th>{view === 'pro' && <th>精確分數</th>}</tr></thead>
                <tbody>{row.outcomes.map((o) => <tr key={o.label}><td>{o.label}</td><td className="r num">{o.net}</td><td className="r num">{o.pct.toFixed(6)}%</td>{view === 'pro' && <td className="num max-w-[16rem] break-all text-xs text-mute">{o.p}</td>}</tr>)}</tbody></table></div>
            </F>
            <F k="數學公式"><ul className="space-y-2">{rec.formulas.map((f) => <li key={f.title}><div className="text-sm font-medium">{f.title}</div><div className="formula mt-1 text-[12.5px]">{f.tex}</div>{'note' in f && f.note && <div className="mt-1 text-xs text-mute">{f.note}</div>}</li>)}</ul></F>
            <F k="計算方法"><StatusPill s={rec.methodKind} /> <span className="text-mute">{rec.method}</span></F>
            <F k="計算程式版本"><ul className="space-y-1">{rec.programs.map((p) => <li key={p}><a href={dl(`code/${fileName(p)}`)} className="num text-gold underline underline-offset-2" download>{p}</a></li>)}</ul><div className="mt-1 text-xs text-mute">{buildLabel()}{SOURCE_COMMIT ? '' : '（此建置未記錄原始碼 commit）'}</div></F>
            <F k="交叉驗證結果">{rec.crossCheck ? <><StatusPill s={rec.crossCheck.status} /> {rec.crossCheck.method}<div className="mt-1 break-all text-xs text-mute">{rec.crossCheck.detail}</div></> : '未核算'}
              {rec.publishedComparisons.length > 0 && <ul className="mt-2 space-y-1 text-sm">{rec.publishedComparisons.map((c) => <li key={c.locator}>第三方公布值：{sourceById(c.sourceId)?.publisher}「{c.locator}」{c.metric} {c.claimedPct}% → 本站四捨五入 {c.ours}%（{c.match ? '一致' : '不一致'}）</li>)}</ul>}</F>
            <F k="原始來源與章節">{rec.sources.length ? <ul className="space-y-2">{rec.sources.map((s) => s && <li key={s.id}><a href={s.url} target="_blank" rel="noopener" className="text-gold underline underline-offset-2">{s.title}</a> <span className="text-xs text-mute">（{s.publisher}・{s.type}・查閱 {s.accessed}）</span>
              {s.support ? <div className="mt-0.5 text-xs"><StatusPill s={`原文${s.support.verdict}`} /> {s.support.locator}：{s.support.claim}</div> : <div className="mt-0.5 text-xs text-mute">原文支持度尚未逐段核對</div>}</li>)}</ul> : <span className="text-mute">純數學推導（規則條件如上），沒有外部來源。</span>}</F>
            <F k="測試執行時間">{tests.runAt ? <><span className="num">{taipei(tests.runAt)}</span>・{tests.passed}/{tests.total} 項通過<div className="text-xs text-mute">見研究證據中心的完整測試清單。</div></> : '此版本未附測試紀錄'}</F>
            <F k="Git Commit ID">{SOURCE_COMMIT ? <a className="num text-gold underline underline-offset-2" href={`${REPO_URL}/commit/${SOURCE_COMMIT}`} target="_blank" rel="noopener">{SOURCE_COMMIT.slice(0, 12)}</a> : <span className="text-mute">未記錄</span>}</F>
            <F k="研究限制"><ul className="list-disc space-y-1 pl-5 text-mute">{rec.limitations.map((l) => <li key={l}>{l}</li>)}</ul></F>
            <F k="修正歷史">{rec.corrections.length ? <ul className="space-y-1 text-sm">{rec.corrections.map((c) => <li key={c.text}><span className="num text-mute">{c.date}</span> {c.text}</li>)}</ul> : <span className="text-mute">無</span>}</F>
          </dl>
        </div>
        <aside className="space-y-4">
          <Panel className="p-5 text-sm"><div className="font-semibold">如何自行重算</div>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-mute"><li>在「計算程式版本」欄位下載研究程式。</li><li>依檔案開頭的說明執行（Python 或 cc -O2 編譯）。</li><li>比對輸出的分數與本頁「精確計算結果」。</li></ol></Panel>
          <Panel className="p-5 text-sm"><div className="font-semibold">相關頁面</div><ul className="mt-2 space-y-1"><li><Link to={`/games/${row.gameSlug}`} className="text-gold hover:underline">{row.game}完整研究</Link></li><li><Link to={`/rules/${row.id}`} className="text-gold hover:underline">規則版本頁</Link></li><li><Link to="/terminal" className="text-gold hover:underline">研究終端</Link></li><li><Link to="/changelog" className="text-gold hover:underline">全站修正紀錄</Link></li></ul></Panel>
          {Object.keys(SOURCE_SUPPORT).length > 0 && <Panel className="p-5 text-xs text-mute">「原文支持」代表本站讀取來源原文後，確認該段文字支持所列的規則或數字；「部分支持」代表只支持其中一部分，差異寫在說明中。</Panel>}
        </aside>
      </Wrap>
    </>
  );
}
