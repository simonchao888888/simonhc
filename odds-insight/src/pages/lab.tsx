import { TOOL_PLAIN } from '../data/tool-plain';
import { useStore, saveGuess, setState } from '../lib/store';
import { useMemo, useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { Btn, CopyBtn, GradeBadge, Notice, PageHead, Panel, StatusPill, Wrap } from '../components/ui';
import { PIPELINE, PROVIDERS, RESEARCH_JSON_SCHEMA, verifySourceText } from '../lib/ai-pipeline';
import { researchRows, claimMatches } from '../data/research-db';
import { sourceById, SOURCE_SUPPORT } from '../data/sources';
import { TOOLS, ToolShell, toolById, HOW_TO } from '../components/tools';
import { MYTHS } from '../data/content';
import { parseSubmission, runAudit, FIXTURE_INPUTS, type AuditRow, type Verdict } from '../engine/audit';
import { RESULT_SPECS } from '../engine/registry';
import { GRADE_INFO, type Grade } from '../data/games';
import { NotFound } from './media';
import { ArrowRight, FileJson, Play } from 'lucide-react';

export function Lab() {
  useSeo({ title: '勝算實驗室', description: '12 個可操作的虛擬機率與統計工具：期望值、RTP、蒙地卡羅、信賴區間、連敗、資金耗盡與旅遊真實成本。', path: '/lab', breadcrumb: [{ name: '勝算實驗室', path: '/lab' }] });
  return (
    <>
      <PageHead kicker="ODDS LAB・勝算實驗室" title="12 個互動數學實驗" lead="先猜答案，再自己動手做實驗，最後看真正的計算結果與原因。全部使用虛構案例與不可兌現的虛擬數值，不提供任何真實投注指令。" crumbs={[{ name: '勝算實驗室', path: '/lab' }]} />
      <Wrap className="py-10">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((t) => (
            <Link key={t.id} to={`/lab/${t.id}`} className="group flex flex-col rounded-xl border border-line bg-panel p-5 hover:border-gold">
              <div className="flex items-center justify-between"><span className="num text-[28px] font-semibold text-gold/80">{String(t.no).padStart(2, '0')}</span><StatusPill s="已上線" /></div>
              <div className="mt-3 text-lg font-semibold group-hover:text-gold">{TOOL_PLAIN[t.id]?.title ?? t.name}</div>{TOOL_PLAIN[t.id] && <div className="text-xs text-mute">{t.name}</div>}
              <p className="mt-1 flex-1 text-sm text-mute">{t.short}</p>
              <div className="formula mt-4 truncate !whitespace-nowrap text-[12px]">{t.formula.split('\n')[0]}</div>
            </Link>
          ))}
        </div>
      </Wrap>
    </>
  );
}

function GuessFlow({ id }: { id: string }) {
  const tp = TOOL_PLAIN[id];
  const saved = useStore((st) => st.guesses[`tool:${id}`]);
  const [show, setShow] = useState(false);
  const sol = useMemo(() => tp.solve(), [tp]);
  const picked = saved ?? -1;
  const revealed = picked >= 0 || show;
  return (
    <Panel className="mb-6 p-5">
      <ol className="space-y-4">
        <li><div className="text-xs font-semibold tracking-wide text-gold">第 1 步・問題</div><p className="mt-1 text-[18px] font-semibold leading-relaxed">{tp.question}</p></li>
        <li><div className="text-xs font-semibold tracking-wide text-gold">第 2 步・先猜猜看</div>
          <div role="radiogroup" aria-label="你的猜測" className="mt-2 grid gap-2 sm:grid-cols-2">{tp.options.map((o, i) => <button key={o} type="button" role="radio" aria-checked={picked === i} onClick={() => saveGuess(`tool:${id}`, i)} className={`min-h-[44px] rounded-lg border px-3 py-2 text-left text-[15px] ${revealed && i === sol.answer ? 'border-green bg-green/10' : picked === i ? 'border-gold bg-gold/10' : 'border-line hover:border-gold'}`}>{o}</button>)}</div>
          {!revealed && <button type="button" onClick={() => setShow(true)} className="mt-2 text-sm text-mute underline underline-offset-2">不猜，直接看答案</button>}</li>
        <li><div className="text-xs font-semibold tracking-wide text-gold">第 3 步・動手做虛擬實驗</div><p className="mt-1 text-[15px] text-mute">{tp.tryThis}</p></li>
      </ol>
    </Panel>
  );
}

function Reveal({ id }: { id: string }) {
  const tp = TOOL_PLAIN[id];
  const saved = useStore((st) => st.guesses[`tool:${id}`]);
  const sol = useMemo(() => tp.solve(), [tp]);
  return (
    <Panel className="mt-6 p-5" aria-live="polite">
      <div className="text-xs font-semibold tracking-wide text-gold">第 4 步・真實計算結果</div>
      {saved === undefined ? <p className="mt-1 text-sm text-mute">在上方選一個猜測，就會在這裡顯示真實結果與解釋。</p> : <>
        <p className="mt-1 text-[17px]"><b className={saved === sol.answer ? 'text-green' : 'text-red'}>{saved === sol.answer ? '你猜對了。' : `你猜的是「${tp.options[saved]}」，答案是「${tp.options[sol.answer]}」。`}</b> {sol.result}</p>
        <div className="mt-3 text-xs font-semibold tracking-wide text-gold">第 5 步・為什麼？</div><p className="mt-1 text-[15.5px] leading-relaxed">{tp.why}</p>
        <button type="button" onClick={() => setState((st) => { const g = { ...st.guesses }; delete g[`tool:${id}`]; return { guesses: g }; })} className="mt-3 text-sm text-mute underline underline-offset-2">重新猜一次</button>
      </>}
      <div className="mt-3 text-xs text-mute">第 6 步・完整公式在下方「公式解說」。</div>
    </Panel>
  );
}

export function LabTool({ id }: { id: string }) {
  const t = toolById(id);
  const tp = t ? TOOL_PLAIN[t.id] : undefined;
  const title = tp?.title ?? t?.name ?? '';
  useSeo({ title: t ? `${title}｜勝算實驗室` : '找不到工具', description: tp?.question ?? t?.short ?? '', path: `/lab/${id}`, breadcrumb: [{ name: '勝算實驗室', path: '/lab' }, { name: title, path: `/lab/${id}` }] });
  if (!t) return <NotFound />;
  const i = TOOLS.indexOf(t);
  const prev = TOOLS[(i + TOOLS.length - 1) % TOOLS.length], next = TOOLS[(i + 1) % TOOLS.length];
  const nm = (x: typeof t) => TOOL_PLAIN[x.id]?.title ?? x.name;
  return (
    <>
      <PageHead kicker={`ODDS LAB・實驗 ${String(t.no).padStart(2, '0')}${tp ? `・${t.name}` : ''}`} title={title} lead={t.short} crumbs={[{ name: '勝算實驗室', path: '/lab' }, { name: title, path: `/lab/${t.id}` }]} />
      <Wrap className="py-8">
        {tp && <GuessFlow id={t.id} />}
        <Panel className="mb-6 grid gap-4 p-5 md:grid-cols-2">
          <div><h2 className="text-base font-semibold">怎麼使用</h2><ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-mute">{(HOW_TO[t.id] ?? []).map((x) => <li key={x}>{x}</li>)}</ol></div>
          <div><h2 className="text-base font-semibold">模型限制</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-mute">{[...t.assumptions.map((a) => `假設：${a}`), ...t.limits].map((x) => <li key={x}>{x}</li>)}</ul></div>
        </Panel>
        <ToolShell meta={t} between={tp ? <Reveal id={t.id} /> : undefined}>{() => <t.C />}</ToolShell>
        <div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-line pt-6">
          <Btn variant="ghost" to={`/lab/${prev.id}`}>← {nm(prev)}</Btn>
          <Btn variant="ghost" to={`/lab/${next.id}`}>{nm(next)} →</Btn>
        </div>
      </Wrap>
    </>
  );
}

export function Myths() {
  useSeo({ title: '博弈迷思破解', description: '用數學拆解「高勝率就會贏」「RTP 就是勝率」「免費住宿就是免費旅遊」等常見迷思。', path: '/myths', breadcrumb: [{ name: '博弈迷思破解', path: '/myths' }] });
  const extra = [
    ['「路單」可以預測下一局', '洗牌後每一局的機率結構幾乎相同；歷史結果不改變下一局的機率。', '/games/baccarat'],
    ['倍投法可以保證獲利', '倍投法不改變每一注的期望值，只把許多小贏和一次大輸重新排列；長連敗比直覺更常發生。', '/lab/streak'],
    ['三份 AI 答案都一樣就是對的', '多個來源可能共享同一個錯誤；必須與獨立核算與官方規則比對。', '/audit'],
    ['同名遊戲的數字可以互相引用', '規則版本不同，數學就不同。En Prison 至少有兩種常見版本。', '/compare'],
  ];
  return (
    <>
      <PageHead kicker="ODDS LAB" title="博弈迷思破解" lead="每一則迷思都附一個可以自己操作的實驗。我們不要求你相信結論，只請你檢查分母。" crumbs={[{ name: '博弈迷思破解', path: '/myths' }]} />
      <Wrap className="py-10">
        <div className="grid gap-5 lg:grid-cols-2">
          {MYTHS.map((m, i) => (
            <Panel key={m.id} className="flex flex-col p-6">
              <div className="num text-sm text-gold">迷思 {String(i + 1).padStart(2, '0')}</div>
              <h2 className="mt-1 text-[22px] font-bold"><span className="text-red line-through decoration-2">{m.myth}</span></h2>
              <p className="mt-3 text-[16px]">{m.truth}</p>
              <p className="mt-2 flex-1 text-sm text-mute">{m.detail}</p>
              <Btn to={`/lab/${m.lab}`} variant="ghost" className="mt-5 self-start">打開實驗：{toolById(m.lab)?.name}<ArrowRight size={16} /></Btn>
            </Panel>
          ))}
        </div>
        <h2 className="mb-4 mt-12 text-2xl font-bold">更多常見說法</h2>
        <div className="overflow-hidden rounded-xl border border-line bg-panel">{extra.map(([a, b, to]) => <div key={a} className="grid gap-2 border-b border-line p-4 last:border-0 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)_auto] md:items-center"><div className="font-semibold">{a}</div><div className="text-sm text-mute">{b}</div><Link to={to} className="text-sm text-gold hover:underline">驗證 →</Link></div>)}</div>
      </Wrap>
    </>
  );
}

/* ---------------------------------- /audit ---------------------------------- */
function SourceCheckTable() {
  const rows = researchRows().flatMap((r) => r.claims.map((c) => {
    const src = sourceById(c.sourceId);
    const check = verifySourceText({ valuePct: c.claimedPct, excerpt: `${c.claimedPct}%`, locator: c.locator });
    const m = claimMatches(r, c);
    return { r, c, src, check, m };
  }));
  const texts = Object.entries(SOURCE_SUPPORT);
  return (
    <div className="mt-6">
      <h3 className="text-lg font-semibold">來源原文核對（使用本站實際資料，不是 Demo）</h3>
      <p className="mt-1 text-sm text-mute">每一列都記錄「哪份來源、哪個章節、寫了什麼」，再與數學引擎的結果比對。只有網址存在不算通過。</p>
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="stack min-w-[760px] text-sm">
        <thead><tr><th>研究</th><th>來源與章節</th><th className="r">來源數字</th><th className="r">數學引擎</th><th>判定</th></tr></thead>
        <tbody>{rows.map(({ r, c, src, check, m }) => (
          <tr key={r.id + c.sourceId}><td data-l="研究">{r.game}・{r.bet}</td><td data-l="來源">{src?.publisher}<div className="text-xs text-mute">{c.locator}</div></td>
            <td data-l="來源數字" className="r num">{c.claimedPct}%</td><td data-l="數學引擎" className="r num">{m?.ours}%</td>
            <td data-l="判定"><StatusPill s={m?.match && check.verdict === '原文支持' ? '一致' : '不一致'} /></td></tr>))}</tbody>
      </table></div></div>
      <details className="mt-3 text-sm"><summary className="cursor-pointer">規則與條款的原文核對紀錄（{texts.length} 筆）</summary>
        <ul className="mt-2 space-y-2">{texts.map(([id, t]) => <li key={id} className="rounded-lg border border-line p-3"><div className="flex flex-wrap items-center gap-2"><StatusPill s={`原文${t.verdict}`} /><span className="font-medium">{sourceById(id)?.title}</span><span className="num text-xs text-mute">{t.checked}</span></div><div className="mt-1 text-mute">{t.locator}：{t.claim}</div></li>)}</ul></details>
    </div>
  );
}

const VERDICT_TONE: Record<Verdict, string> = { '一致': 'text-green', '版本不同，均可能成立': 'text-blue', '公式或分類錯誤': 'text-red', '來源不支持': 'text-red', '仍未確認': 'text-gold' };

export function Audit() {
  useSeo({ title: '獨立研究與 AI 交叉審核中心', description: '原始資料 → AI A/B/C 獨立研究 → 規則正規化 → 獨立數學核算 → 官方來源驗證 → 差異裁定 → 人工審稿 → 發布與公開修正。', path: '/audit', noindex: true, breadcrumb: [{ name: '獨立審核中心', path: '/audit' }] });
  const [inputs, setInputs] = useState({ A: '', B: '', C: '' });
  const [rows, setRows] = useState<AuditRow[] | null>(null);
  const [err, setErr] = useState('');
  const [review, setReview] = useState<Record<string, { reviewer: string; note: string; decision: string }>>({});
  const run = () => {
    try {
      setErr('');
      const subs = (['A', 'B', 'C'] as const).flatMap((k) => parseSubmission(inputs[k], `AI ${k}`));
      if (!subs.length) throw new Error('請至少貼上一份研究答案，或載入測試資料。');
      setRows(runAudit(subs, ['AI A', 'AI B', 'AI C']));
    } catch (e) { setErr((e as Error).message); setRows(null); }
  };
  const report = rows ? [
    '# 勝算研究室 交叉審核報告（本地 Demo）', `產生日期：${new Date().toLocaleDateString('zh-TW')}`, '注意：本報告由本地審核引擎產生；尚未串接任何 AI API。', '',
    '| 研究項目 | 規則版本 | AI A | AI B | AI C | 獨立核算 | 判定 | 差異原因 | 人工審稿 |', '|---|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.bet} | ${r.ruleVersion} | ${r.values['AI A'] ?? '—'} | ${r.values['AI B'] ?? '—'} | ${r.values['AI C'] ?? '—'} | ${r.reference?.toFixed(4) ?? '—'} | ${r.verdict} | ${r.reason} | ${review[r.metric]?.decision ?? '未審'} ${review[r.metric]?.note ?? ''} |`),
  ].join('\n') : '';
  return (
    <>
      <PageHead kicker="勝算研究室最重要的品牌壁壘" title="獨立研究與 AI 交叉審核中心" lead="所有 AI 研究都不以多數決當成事實驗證。判定依據是獨立數學核算、規則版本與來源原文。" crumbs={[{ name: '獨立審核中心', path: '/audit' }]} />
      <Wrap className="py-10">
        <Notice tone="warn" title="本地審核 Demo">尚未串接任何 AI API。下方「載入測試資料」為人工撰寫的測試輸入，用來示範判定邏輯，並非任何 AI 的實際研究結果。你可以貼上自己從任何來源取得的答案。</Notice>
        <section className="mt-6">
          <h2 className="text-xl font-bold">AI 研究自動化架構</h2>
          <p className="mt-1 text-sm text-mute">九個階段依序執行；每個階段標示目前的真實狀態。模型串接只預留介面，未設定 API 金鑰時不會冒充真實串接。</p>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {PIPELINE.map((st, i) => (
              <li key={st.id} className="rounded-xl border border-line bg-panel p-4">
                <div className="flex items-center justify-between gap-2"><span className="font-semibold"><span className="num mr-1.5 text-gold">{String(i + 1).padStart(2, '0')}</span>{st.name}</span><StatusPill s={st.state} /></div>
                <p className="mt-1.5 text-sm text-mute">{st.does}</p><div className="num mt-1 text-xs text-mute">{st.impl}</div>
              </li>
            ))}
          </ol>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Panel className="p-5"><div className="font-semibold">模型介面（預留）</div>
              <table className="mt-2 text-sm"><thead><tr><th>模型</th><th>伺服器環境變數</th><th>狀態</th></tr></thead><tbody>{PROVIDERS.map((pv) => <tr key={pv.id}><td>{pv.name}</td><td className="num text-xs">{pv.serverEnvKey}</td><td>{pv.configured ? '已設定' : '未設定・使用本地 Demo'}</td></tr>)}</tbody></table>
              <p className="mt-2 text-xs text-mute">金鑰只能放在伺服器端；本站前端不保存、不傳送任何 API 金鑰。</p></Panel>
            <Panel className="p-5"><div className="font-semibold">每份答案的結構化 JSON 欄位</div>
              <ul className="mt-2 space-y-1 text-sm">{Object.entries(RESEARCH_JSON_SCHEMA.properties).map(([k, v]) => <li key={k}><code className="rounded bg-bg2 px-1.5 text-xs">{k}</code> <span className="text-mute">{'description' in v ? v.description : v.type}</span></li>)}</ul>
              <p className="mt-2 text-xs text-mute">缺少 excerpt（原文摘錄）或 locator（章節）的答案，來源核對一律不通過。</p></Panel>
          </div>
          <SourceCheckTable />
        </section>

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {(['A', 'B', 'C'] as const).map((k) => (
            <div key={k}>
              <label htmlFor={`ai-${k}`} className="mb-1 flex items-center justify-between text-sm font-medium"><span>AI {k} 研究答案</span><span className="flex items-center gap-1 text-xs text-mute"><FileJson size={12} />文字或 JSON</span></label>
              <textarea id={`ai-${k}`} rows={8} className="num w-full text-[12.5px]" value={inputs[k]} onChange={(e) => setInputs({ ...inputs, [k]: e.target.value })} placeholder={'baccarat-8d-banker: 1.0579% https://…\n或 [{"metric":"…","value":1.06,"url":"…"}]'} />
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <Btn onClick={run}><Play size={16} />執行交叉審核</Btn>
          <Btn variant="ghost" onClick={() => { setInputs(FIXTURE_INPUTS); setRows(null); }}>載入測試資料（人工撰寫）</Btn>
          <Btn variant="ghost" onClick={() => { setInputs({ A: '', B: '', C: '' }); setRows(null); setErr(''); setReview({}); }}>清除</Btn>
        </div>
        {err && <div className="mt-3"><Notice tone="risk" title="無法解析">{err}</Notice></div>}
        <details className="mt-4 text-sm text-mute"><summary className="cursor-pointer text-ink">可審核的研究項目 ID（{RESULT_SPECS.length}）</summary><div className="mt-2 flex flex-wrap gap-1.5">{RESULT_SPECS.map((s) => <code key={s.id} className="rounded bg-bg2 px-1.5 py-0.5 text-xs">{s.id}</code>)}</div><p className="mt-2">數值單位為「莊家優勢 %」。未登錄的項目會判定為「仍未確認」，不以多數決認定。</p></details>

        {rows && (
          <section className="mt-10">
            <h2 className="mb-4 text-2xl font-bold">審核比較表</h2>
            <div className="overflow-hidden rounded-xl border border-line bg-panel"><div className="scroll-x"><table className="stack min-w-[980px] text-sm">
              <thead><tr><th>遊戲及玩法</th><th>規則版本</th><th className="r">AI A</th><th className="r">AI B</th><th className="r">AI C</th><th>差異原因</th><th className="r">獨立核算</th><th>判定</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.metric}>
                  <td data-l="玩法" className="font-medium">{r.bet}<div className="num text-xs text-mute">{r.metric}</div></td>
                  <td data-l="規則版本" className="text-mute">{r.ruleVersion}</td>
                  {(['AI A', 'AI B', 'AI C'] as const).map((s) => <td key={s} data-l={s} className="r"><div className="num">{r.values[s] !== undefined ? `${r.values[s]!.toFixed(4)}%` : '—'}</div><div className={`text-xs ${VERDICT_TONE[r.perSource[s]]}`}>{r.perSource[s]}</div></td>)}
                  <td data-l="差異原因" className="text-xs text-mute">{r.reason}</td>
                  <td data-l="獨立核算" className="r num">{r.reference !== null ? `${r.reference.toFixed(4)}%` : '—'}</td>
                  <td data-l="判定" className={`font-semibold ${VERDICT_TONE[r.verdict]}`}>{r.verdict}</td>
                </tr>
              ))}</tbody>
            </table></div></div>
            <h3 className="mb-3 mt-8 text-xl font-bold">人工審稿欄位</h3>
            <div className="space-y-3">{rows.map((r) => (
              <Panel key={r.metric} className="grid gap-3 p-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,4fr)_minmax(0,2fr)] md:items-center">
                <div className="text-sm font-medium">{r.bet}</div>
                <input type="text" aria-label="審稿人代號" placeholder="審稿人代號" value={review[r.metric]?.reviewer ?? ''} onChange={(e) => setReview({ ...review, [r.metric]: { ...{ reviewer: '', note: '', decision: '待審' }, ...review[r.metric], reviewer: e.target.value } })} />
                <input type="text" aria-label="審稿意見" placeholder="審稿意見" value={review[r.metric]?.note ?? ''} onChange={(e) => setReview({ ...review, [r.metric]: { ...{ reviewer: '', note: '', decision: '待審' }, ...review[r.metric], note: e.target.value } })} />
                <select aria-label="審稿決定" value={review[r.metric]?.decision ?? '待審'} onChange={(e) => setReview({ ...review, [r.metric]: { ...{ reviewer: '', note: '', decision: '待審' }, ...review[r.metric], decision: e.target.value } })}>{['待審', '同意判定', '退回重算', '需補官方來源'].map((d) => <option key={d}>{d}</option>)}</select>
              </Panel>
            ))}</div>
            <div className="mt-6 flex flex-wrap items-center gap-3"><CopyBtn text={report} label="複製研究報告（Markdown）" /><span className="text-sm text-mute">人工審稿欄位為介面示範；本 Demo 不宣稱任何具名人工審稿。</span></div>
          </section>
        )}

        <section className="mt-14 grid gap-6 lg:grid-cols-2">
          <Panel className="p-6"><h2 className="mb-4 text-xl font-bold">判定類型</h2><dl className="space-y-3 text-sm">{(Object.keys(VERDICT_TONE) as Verdict[]).map((v) => <div key={v}><dt className={`font-semibold ${VERDICT_TONE[v]}`}>{v}</dt><dd className="m-0 text-mute">{{ '一致': '與獨立核算一致，且附來源。', '版本不同，均可能成立': '數值對應另一個已知規則版本或統計口徑。', '公式或分類錯誤': '不符合任何已知版本，或對應已知錯誤（例如誤用分母）。', '來源不支持': '數值或許正確，但沒有可驗證的來源。', '仍未確認': '本站尚無獨立核算，不以多數決認定。' }[v]}</dd></div>)}</dl></Panel>
          <Panel className="p-6"><h2 className="mb-4 text-xl font-bold">研究證據評級</h2><dl className="space-y-3 text-sm">{(Object.keys(GRADE_INFO) as Grade[]).map((g) => <div key={g} className="flex items-start gap-3"><GradeBadge g={g} compact /><dd className="m-0 text-mute">{GRADE_INFO[g].desc}</dd></div>)}</dl><p className="mt-4 text-xs text-mute">評級代表證據品質，不代表遊戲獲利能力。</p></Panel>
        </section>
      </Wrap>
    </>
  );
}
