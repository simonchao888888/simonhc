// ODDS ASK 勝算問答 與 ODDS DICTIONARY 博弈數學辭典（V4.1）
import { useMemo, useState } from 'react';
import { Link, useSeo } from '../lib/router';
import { setReading } from '../lib/store';
import { Btn, Notice, PageHead, Panel, SourceLinks, StatusPill, Wrap } from '../components/ui';
import { ReadingSwitch, useLevel, Rich, plainText, PicView, Paper, Term } from '../components/learn';
import { ASKS, ASK_BACKLOG, ASK_CATS, type AskCat } from '../data/faq';
import { GLOSSARY, GLOSS_CATS, glossById, type GlossCat } from '../data/glossary';
import { GAMES } from '../data/games';
import { LESSONS } from '../data/courses';
import { LESSON_PLAIN } from '../data/lesson-plain';
import { TOOLS } from '../components/tools';
import { TOOL_PLAIN } from '../data/tool-plain';
import { NotFound } from './media';
import { Search, MessageCircleQuestion, ArrowRight } from 'lucide-react';

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
const toolName = (id: string) => TOOL_PLAIN[id]?.title ?? TOOLS.find((t) => t.id === id)?.name ?? id;

function Related({ games, lessons, tools, terms }: { games: string[]; lessons: string[]; tools: string[]; terms: string[] }) {
  const g = games.map((s) => GAMES.find((x) => x.slug === s)).filter(Boolean);
  const l = lessons.map((s) => LESSONS.find((x) => x.slug === s)).filter(Boolean);
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {g.length > 0 && <div><h3 className="mb-1.5 text-sm font-semibold">相關遊戲</h3><ul className="space-y-1 text-sm">{g.map((x) => <li key={x!.slug}><Link to={`/games/${x!.slug}`} className="text-gold hover:underline">{x!.zh}</Link></li>)}</ul></div>}
      {l.length > 0 && <div><h3 className="mb-1.5 text-sm font-semibold">相關課程</h3><ul className="space-y-1 text-sm">{l.map((x) => <li key={x!.slug}><Link to={`/academy/${x!.slug}`} className="text-gold hover:underline">{LESSON_PLAIN[x!.slug]?.question ?? x!.title}</Link>{!x!.published && <span className="text-xs text-mute">（未發布）</span>}</li>)}</ul></div>}
      {tools.length > 0 && <div><h3 className="mb-1.5 text-sm font-semibold">互動實驗</h3><ul className="space-y-1 text-sm">{tools.map((t) => <li key={t}><Link to={`/lab/${t}`} className="text-gold hover:underline">{toolName(t)}</Link></li>)}</ul></div>}
      {terms.length > 0 && <div><h3 className="mb-1.5 text-sm font-semibold">相關術語</h3><ul className="flex flex-wrap gap-2 text-sm">{terms.map((t) => <li key={t}><Term id={t} /></li>)}</ul></div>}
    </div>
  );
}

/* ------------------------------ /ask ------------------------------ */
export function AskHub() {
  useSeo({ title: '勝算問答 ODDS ASK：一般人最常問的機率問題', description: '勝率高為什麼會輸錢？RTP 是什麼意思？AI 能預測下一局嗎？用白話、例子與圖表回答，每題附研究限制與來源。', path: '/ask', breadcrumb: [{ name: '勝算問答', path: '/ask' }] });
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<AskCat | 'all'>('all');
  const done = ASKS.filter((a) => (cat === 'all' || a.cat === cat) && (!q || norm(a.q + plainText(a.short)).includes(norm(q))));
  const todo = ASK_BACKLOG.filter((a) => (cat === 'all' || a.cat === cat) && (!q || norm(a.q).includes(norm(q))));
  return (
    <>
      <PageHead kicker="ODDS ASK" title="勝算問答" lead={`把一般人最常問的機率問題，用白話、例子和圖表回答。第一階段目錄 ${ASKS.length + ASK_BACKLOG.length} 題，其中 ${ASKS.length} 題已完成。`} crumbs={[{ name: '勝算問答', path: '/ask' }]} />
      <Wrap className="space-y-6 py-8">
        <Notice>這些是研究員預先撰寫並審核的問答，<b>不是即時 AI 回答</b>。每一題都附研究限制、原始來源與最後更新日期。</Notice>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1"><span className="sr-only">搜尋問題</span><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜尋，例如：勝率、RTP、免費住宿" className="w-full pl-10" /></label>
          <select aria-label="問題分類" value={cat} onChange={(e) => setCat(e.target.value as AskCat | 'all')}><option value="all">全部分類</option>{ASK_CATS.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <section><h2 className="mb-3 text-lg font-bold">已完成的問答（{done.length}）</h2>
          <ul className="grid gap-3 md:grid-cols-2">{done.map((a) => (
            <li key={a.slug}><Link to={`/ask/${a.slug}`} className="block h-full rounded-xl border border-line bg-panel p-4 hover:border-gold">
              <div className="text-xs text-gold">{a.cat}</div><div className="mt-1 text-[17px] font-semibold leading-snug">{a.q}</div><p className="mt-1.5 line-clamp-2 text-sm text-mute">{plainText(a.short)}</p></Link></li>))}
            {!done.length && <li className="text-mute">沒有符合的已完成問答。</li>}</ul></section>
        <section><h2 className="mb-1 text-lg font-bold">研究中的問題（{todo.length}）</h2><p className="mb-3 text-sm text-mute">這些題目已列入目錄，尚未撰寫答案；完成並審核後才會發布。</p>
          <ul className="grid gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2">{todo.map((a) => <li key={a.q} className="flex items-start gap-2"><StatusPill s="研究中" /><span>{a.q}</span></li>)}</ul></section>
      </Wrap>
    </>
  );
}

export function AskDetail({ slug }: { slug: string }) {
  const a = ASKS.find((x) => x.slug === slug);
  const lv = useLevel();
  useSeo({ title: a ? a.q : '找不到問答', description: a ? plainText(a.short) : '', path: `/ask/${slug}`, type: 'Article', modified: a?.updated, noindex: !a, breadcrumb: [{ name: '勝算問答', path: '/ask' }, { name: a?.q ?? '', path: `/ask/${slug}` }] });
  if (!a) return <NotFound />;
  return (
    <article>
      <PageHead kicker={`ODDS ASK・${a.cat}`} title={a.q} lead="" crumbs={[{ name: '勝算問答', path: '/ask' }, { name: a.q, path: `/ask/${a.slug}` }]} />
      <Wrap className="max-w-[920px] space-y-8 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3"><ReadingSwitch times={{ r30: '30 秒', r3: '3 分鐘', pro: '5 分鐘' }} /><span className="text-xs text-mute">最後更新 <span className="num">{a.updated}</span>・預先撰寫的研究問答，非即時 AI 回答</span></div>
        <Paper>
          <div className="flex items-start gap-3"><MessageCircleQuestion size={26} className="mt-1 shrink-0 text-gold" /><p className="text-[19px] font-semibold leading-relaxed"><Rich text={a.short} /></p></div>
          {lv !== 'r30' && <>
            <h2 className="mt-6 text-lg font-bold">數字例子</h2><p><Rich text={a.example} /></p>
            {a.dialogue && <><h2 className="mt-6 text-lg font-bold">小明和研究員的對話</h2><div className="mt-2">{a.dialogue.map(([w, t], i) => <p key={i} className="dialog-line"><span className="who">{w}</span><span><Rich text={t} /></span></p>)}</div></>}
            <h2 className="mt-6 text-lg font-bold">為什麼？</h2>{a.body.map((p) => <p key={p}><Rich text={p} /></p>)}
            <div className="mt-4 rounded-xl border-l-2 border-red bg-panel p-4"><b>常見誤解：</b><Rich text={a.mistake} /></div>
          </>}
        </Paper>
        <PicView pic={a.pic} />
        {lv === 'r30' && <Btn onClick={() => setReading('r3')}>看 3 分鐘完整說明<ArrowRight size={16} /></Btn>}
        {lv === 'pro' && <Panel className="p-5"><h2 className="font-bold">專業研究</h2><div className="mt-2 space-y-2">{a.pro.map((f) => <div key={f} className="formula"><Rich text={f} /></div>)}</div></Panel>}
        <Panel className="p-5"><h2 className="font-bold">研究限制與適用條件</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-mute">{a.limits.map((l) => <li key={l}>{l}</li>)}<li>本問答為數學教育內容，不構成投注建議。</li></ul>
          <h3 className="mt-4 text-sm font-semibold">原始來源</h3>{a.sources.length ? <SourceLinks ids={a.sources} /> : <p className="text-sm text-mute">純數學推導或虛構教學案例，沒有外部來源。</p>}</Panel>
        <Related games={a.games} lessons={a.lessons} tools={a.tools} terms={a.terms} />
        <p><Link to="/ask" className="text-gold hover:underline">← 回勝算問答</Link></p>
      </Wrap>
    </article>
  );
}

/* ------------------------------ /dictionary ------------------------------ */
export function DictionaryHub() {
  useSeo({ title: '博弈數學辭典 ODDS DICTIONARY：白話解釋機率與統計術語', description: `${GLOSSARY.length} 個機率、統計與博弈術語，每個都有一句話解釋、生活例子、圖像說明與專業定義。`, path: '/dictionary', breadcrumb: [{ name: '博弈數學辭典', path: '/dictionary' }] });
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<GlossCat | 'all'>('all');
  const list = useMemo(() => GLOSSARY.filter((g) => (cat === 'all' || g.cat === cat) && (!q || norm(g.zh + g.en + plainText(g.one)).includes(norm(q)))), [q, cat]);
  return (
    <>
      <PageHead kicker="ODDS DICTIONARY" title="博弈數學辭典" lead={`${GLOSSARY.length} 個術語，先說人話，再說專業定義。文章裡有虛線底線的詞，點一下也能看到同樣的解釋。`} crumbs={[{ name: '博弈數學辭典', path: '/dictionary' }]} />
      <Wrap className="space-y-6 py-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1"><span className="sr-only">搜尋術語</span><Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜尋中文或英文，例如：期望值、RTP" className="w-full pl-10" /></label>
          <select aria-label="術語分類" value={cat} onChange={(e) => setCat(e.target.value as GlossCat | 'all')}><option value="all">全部分類（{GLOSSARY.length}）</option>{GLOSS_CATS.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map((g) => (
          <li key={g.id}><Link to={`/dictionary/${g.id}`} className="block h-full rounded-xl border border-line bg-panel p-4 hover:border-gold">
            <div className="flex items-baseline justify-between gap-2"><span className="text-[17px] font-semibold">{g.zh}</span><span className="font-[Inter] text-xs text-mute">{g.en}</span></div>
            <p className="mt-1.5 text-sm text-mute">{plainText(g.one)}</p><div className="mt-2 text-xs text-gold">{g.cat}</div></Link></li>))}
          {!list.length && <li className="text-mute">找不到這個術語。</li>}</ul>
      </Wrap>
    </>
  );
}

export function TermPage({ id }: { id: string }) {
  const g = glossById(id);
  useSeo({ title: g ? `${g.zh}（${g.en}）是什麼？白話解釋` : '找不到術語', description: g ? plainText(g.one) : '', path: `/dictionary/${id}`, type: 'Article', noindex: !g, breadcrumb: [{ name: '博弈數學辭典', path: '/dictionary' }, { name: g?.zh ?? '', path: `/dictionary/${id}` }] });
  if (!g) return <NotFound />;
  const r = g.related ?? {};
  return (
    <article>
      <PageHead kicker={`ODDS DICTIONARY・${g.cat}`} title={g.zh} lead={g.en} crumbs={[{ name: '博弈數學辭典', path: '/dictionary' }, { name: g.zh, path: `/dictionary/${g.id}` }]} />
      <Wrap className="max-w-[920px] space-y-6 py-8">
        <Paper>
          <p className="text-[20px] font-semibold leading-relaxed"><Rich text={g.one} /></p>
          <h2 className="mt-5 text-lg font-bold">生活案例</h2><p><Rich text={g.example} /></p>
          <h2 className="mt-5 text-lg font-bold">圖像說明</h2><p><Rich text={g.visual} /></p>
        </Paper>
        {g.pic && <PicView pic={g.pic} />}
        <Panel className="p-5"><h2 className="font-bold">專業定義</h2><p className="formula mt-2"><Rich text={g.pro} /></p></Panel>
        <Related games={r.games ?? []} lessons={r.lessons ?? []} tools={r.tools ?? []} terms={[]} />
        {r.faq && r.faq.length > 0 && <div><h3 className="mb-1.5 text-sm font-semibold">相關問答</h3><ul className="space-y-1 text-sm">{r.faq.map((s) => ASKS.find((a) => a.slug === s)).filter(Boolean).map((a) => <li key={a!.slug}><Link to={`/ask/${a!.slug}`} className="text-gold hover:underline">{a!.q}</Link></li>)}</ul></div>}
        <p><Link to="/dictionary" className="text-gold hover:underline">← 回博弈數學辭典</Link></p>
      </Wrap>
    </article>
  );
}
