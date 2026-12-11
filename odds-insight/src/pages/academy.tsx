import { useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { useStore, setState, today } from '../lib/store';
import { Art } from '../components/art';
import { Btn, Notice, PageHead, Panel, SourceLinks, StatusPill, Wrap, Crumbs , Tabs } from '../components/ui';
import { CHAPTERS, LESSONS, lessonBySlug, type QuizQ } from '../data/courses';
import { LESSON_PLAIN, TIERS, type Tier } from '../data/lesson-plain';
import { TOOL_PLAIN } from '../data/tool-plain';
import { Rich, Paper, PaperToggle } from '../components/learn';
import { ToolShell, toolById } from '../components/tools';
import { NotFound } from './media';
import { CheckCircle2, Circle, Lock, XCircle } from 'lucide-react';

export function Academy() {
  useSeo({ title: '勝算學院', description: '六大章節、30 堂機率、統計與會員經濟課程；6 堂完整免費課程含互動實驗與課後測驗。', path: '/academy', type: 'Course', breadcrumb: [{ name: '勝算學院', path: '/academy' }] });
  const progress = useStore((s) => s.progress);
  const pub = LESSONS.filter((l) => l.published);
  const done = pub.filter((l) => progress[l.slug]?.done).length;
  const [tier, setTier] = useState<Tier | 'all'>('all');
  return (
    <>
      <PageHead kicker="ODDS ACADEMY・勝算學院" title="不用懂數學，也能一堂一堂學會機率" lead="每堂課從一個問題開始：生活故事、三個核心知識、互動實驗、簡短結論與三題小測驗。30 堂課分成三種程度，目前完整發布 6 堂免費課程，其餘公開大綱並標記未發布。不虛構學員人數。" crumbs={[{ name: '勝算學院', path: '/academy' }]}
        right={<Panel className="w-full p-5 lg:w-72"><div className="text-sm text-mute">你的學習進度（本機）</div><div className="num mt-1 text-[30px] font-semibold text-gold">{done} / {pub.length}</div><div className="mt-2 h-2 rounded bg-bg2"><div className="h-2 rounded bg-gold" style={{ width: `${(done / pub.length) * 100}%` }} /></div><div className="mt-2 text-xs text-mute">完成免費課程與測驗</div></Panel>} />
      <Wrap className="space-y-12 py-10">
        <div className="space-y-3"><Tabs label="課程程度" value={tier} onChange={setTier} items={[{ id: 'all', label: '全部程度' }, ...(Object.keys(TIERS) as Tier[]).map((t) => ({ id: t, label: TIERS[t].name }))]} />
          <p className="text-sm text-mute">{tier === 'all' ? 'L1 零基礎入門 → L2 數學直覺與互動實驗 → L3 專業統計及研究方法。完成課程代表理解知識，不代表具備任何賭場獲利能力。' : TIERS[tier].desc}</p></div>
        {CHAPTERS.map((ch, ci) => (
          <section key={ch}>
            <div className="mb-4 flex items-baseline gap-3"><span className="num text-gold">第 {ci + 1} 章</span><h2 className="text-2xl font-bold">{ch}</h2></div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {LESSONS.filter((l) => l.chapter === ci + 1 && (tier === 'all' || LESSON_PLAIN[l.slug]?.tier === tier)).map((l) => (
                <Link key={l.slug} to={`/academy/${l.slug}`} className={`group overflow-hidden rounded-xl border bg-panel transition hover:border-gold ${l.published ? 'border-line' : 'border-dashed border-line opacity-80'}`}>
                  <Art k={l.art} label={`${l.title}封面`} className="aspect-[16/10]" />
                  <div className="p-4">
                    <div className="flex items-center gap-2 text-xs"><span className="num text-gold">{String(l.no).padStart(2, '0')}</span><StatusPill s={LESSON_PLAIN[l.slug]?.tier ?? l.level} />{progress[l.slug]?.done && <CheckCircle2 size={14} className="text-green" aria-label="已完成" />}</div>
                    <div className="mt-2 font-semibold leading-snug group-hover:text-gold">{LESSON_PLAIN[l.slug]?.question ?? l.title}</div><div className="mt-0.5 text-xs text-mute">{l.title}</div>
                    <div className="mt-2">{l.published ? <StatusPill s="免費・完整課程" /> : <StatusPill s="未發布・大綱" />}</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <Panel className="p-6"><div className="mb-2 font-semibold">課程方案（測試價格，尚未驗證市場付費意願）</div><div className="grid gap-4 sm:grid-cols-3 text-sm"><div><div className="text-mute">免費課程</div><div className="num text-lg">NT$0</div></div><div><div className="text-mute">基礎課程</div><div className="num text-lg">NT$2,980</div></div><div><div className="text-mute">進階研究課程</div><div className="num text-lg">NT$9,800</div></div></div><p className="mt-3 text-xs text-mute">Demo 不啟用任何收款。</p></Panel>
      </Wrap>
    </>
  );
}

function Quiz({ slug, qs }: { slug: string; qs: QuizQ[] }) {
  const wrong = LESSON_PLAIN[slug]?.wrong;
  const [ans, setAns] = useState<(number | null)[]>(qs.map(() => null));
  const [submitted, setSubmitted] = useState(false);
  const score = ans.filter((a, i) => a === qs[i].answer).length;
  return (
    <div>
      <div className="space-y-5">
        {qs.map((q, i) => (
          <fieldset key={i} className="rounded-xl border border-line bg-panel p-5">
            <legend className="px-1 font-semibold">{i + 1}. {q.q}</legend>
            <div className="mt-2 grid gap-2">
              {q.options.map((o, j) => {
                const chosen = ans[i] === j, right = j === q.answer;
                return (
                  <label key={j} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-lg border px-3 ${submitted ? (right ? 'border-green' : chosen ? 'border-red' : 'border-line') : chosen ? 'border-gold' : 'border-line hover:border-mute'}`}>
                    <input type="radio" className="sr-only" name={`q${i}`} checked={chosen} disabled={submitted} onChange={() => setAns(ans.map((a, k) => (k === i ? j : a)))} />
                    {submitted ? (right ? <CheckCircle2 size={18} className="text-green" /> : chosen ? <XCircle size={18} className="text-red" /> : <Circle size={18} className="text-mute" />) : <Circle size={18} className={chosen ? 'text-gold' : 'text-mute'} />}
                    <span>{o}</span>
                  </label>
                );
              })}
            </div>
            {submitted && <div className="mt-3 space-y-1 text-sm" role="status">{ans[i] !== q.answer && ans[i] !== null && wrong?.[i]?.[ans[i]!] && <p><b className="text-red">你選的答案為什麼不對：</b><Rich text={wrong[i][ans[i]!]} /></p>}<p className="text-mute">解析：{q.why}</p></div>}
          </fieldset>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!submitted ? <Btn disabled={ans.some((a) => a === null)} onClick={() => { setSubmitted(true); setState((s) => ({ progress: { ...s.progress, [slug]: { done: score === qs.length || (s.progress[slug]?.done ?? false), score: Math.max(score, s.progress[slug]?.score ?? 0), at: today() } } })); }}>交卷</Btn>
          : <><div className={`text-lg font-semibold ${score === qs.length ? 'text-green' : 'text-gold'}`}>得分 {score} / {qs.length}{score === qs.length ? '・本課完成' : '・全對才算完成'}</div><Btn variant="ghost" onClick={() => { setAns(qs.map(() => null)); setSubmitted(false); }}>重新作答</Btn></>}
        {ans.some((a) => a === null) && !submitted && <span className="text-sm text-mute">請先回答所有題目</span>}
      </div>
    </div>
  );
}

export function LessonPage({ slug }: { slug: string }) {
  const l = lessonBySlug(slug);
  const lp = l ? LESSON_PLAIN[l.slug] : undefined;
  useSeo({ title: l ? `${lp?.question ?? l.title}｜第 ${l.no} 堂` : '找不到課程', description: l?.summary ?? '', path: `/academy/${slug}`, type: 'Course', noindex: !l?.published, breadcrumb: [{ name: '勝算學院', path: '/academy' }, { name: l?.title ?? '', path: `/academy/${slug}` }] });
  const progress = useStore((s) => s.progress);
  if (!l) return <NotFound />;
  const idx = LESSONS.indexOf(l);
  const next = LESSONS.slice(idx + 1).find((x) => x.published) ?? LESSONS.find((x) => x.published && x !== l);
  const tool = l.lab ? toolById(l.lab) : undefined;
  return (
    <>
      <header className="border-b border-line bg-bg2/60">
        <Wrap className="grid gap-8 py-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center">
          <div>
            <Crumbs items={[{ name: '勝算學院', path: '/academy' }, { name: `第 ${l.chapter} 章・${CHAPTERS[l.chapter - 1]}`, path: '/academy' }, { name: l.title, path: `/academy/${l.slug}` }]} />
            <div className="flex flex-wrap items-center gap-2 text-sm"><span className="num text-gold">第 {l.no} 堂</span>{lp && <StatusPill s={TIERS[lp.tier].name} />}<span className="text-mute">約 {l.minutes} 分鐘</span>{l.published ? <StatusPill s="免費・完整課程" /> : <StatusPill s="未發布" />}{progress[l.slug]?.done && <StatusPill s="已完成" />}</div>
            <h1 className="mt-3 text-[30px] font-bold leading-tight sm:text-[40px]">{lp?.question ?? l.title}</h1>
            <p className="mt-2 text-sm text-mute">本堂主題：{l.title}</p>
            <p className="mt-3 text-[17px] text-mute">{l.summary}</p>
            <div className="mt-5"><div className="mb-1 text-sm font-semibold">學習目標</div><ul className="list-disc space-y-1 pl-5 text-[15px]">{l.objectives.map((o) => <li key={o}>{o}</li>)}</ul></div>
          </div>
          <Art k={l.art} label={`${l.title}課程封面`} className="aspect-[16/10] rounded-xl border border-line" />
        </Wrap>
      </header>
      {!l.published ? (
        <Wrap className="py-12"><Panel className="flex flex-col items-start gap-3 p-6"><div className="flex items-center gap-2 font-semibold"><Lock size={16} className="text-gold" />本課尚未發布</div><p className="text-mute">已公開課程大綱與學習目標。教材、互動實驗與測驗完成審稿後才會發布，屆時會記錄在修正紀錄中。</p><Btn to="/academy/probability-basics">先從第 1 堂免費課程開始</Btn></Panel></Wrap>
      ) : (
        <Wrap className="max-w-[920px] py-10">
          <div className="mb-5 flex justify-end"><PaperToggle /></div>
          <Paper>
            {lp?.story && <section><p className="text-[13px] font-semibold tracking-wide text-gold">一個生活故事</p><p><Rich text={lp.story} /></p></section>}
            {lp?.keys && <section className="mt-6"><h2 className="text-[21px] font-bold">三個核心知識</h2><ol className="mt-2 space-y-2">{lp.keys.map((k, i) => <li key={i} className="flex gap-3"><span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-semibold text-[color:var(--on-gold)]">{i + 1}</span><span><Rich text={k} /></span></li>)}</ol></section>}
            <article className="prose-oi mt-6">
              {l.sections!.map((s) => (
                <section key={s.h}><h2>{s.h}</h2>{s.p.map((p, i) => <p key={i}><Rich text={p} /></p>)}{s.formula && <div className="formula mb-4">{s.formula}</div>}</section>
              ))}
            </article>
            {lp?.conclusion && <div className="mt-6 rounded-xl bg-bg2 p-4"><b className="text-gold">簡短結論：</b><Rich text={lp.conclusion} /></div>}
          </Paper>
          {tool && <section className="mt-10"><h2 className="mb-1 text-2xl font-bold">互動實驗：{TOOL_PLAIN[tool.id]?.title ?? tool.name}</h2><p className="mb-5 text-mute">{tool.short}</p><ToolShell meta={tool}>{() => <tool.C />}</ToolShell></section>}
          <section className="mt-12"><h2 className="mb-4 text-2xl font-bold">課後測驗</h2><Quiz slug={l.slug} qs={l.quiz!} /></section>
          <section className="mt-10 border-t border-line pt-6"><div className="mb-2 text-sm font-semibold">原始研究來源</div><SourceLinks ids={l.sources ?? []} /></section>
          {next && <div className="mt-8 flex justify-end"><Btn to={`/academy/${next.slug}`}>下一堂：{LESSON_PLAIN[next.slug]?.question ?? next.title} →</Btn></div>}
          <Notice tone="info">學習進度只保存在你的瀏覽器（Demo）。</Notice>
        </Wrap>
      )}
    </>
  );
}
