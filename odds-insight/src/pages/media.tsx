import { STORIES, type Story } from '../data/article-stories';
import { Rich, Paper, PaperToggle, PicView, MiniQuiz } from '../components/learn';
import { useState, type ReactNode } from 'react';
import { useSeo, Link } from '../lib/router';
import { useStore, setState, today, toggleBookmark } from '../lib/store';
import { Art } from '../components/art';
import { Btn, Notice, PageHead, Panel, SourceLinks, StatusPill, Wrap, Crumbs } from '../components/ui';
import { ARTICLES } from '../data/content';
import { GAMES } from '../data/games';
import { ArticlesAndNewsletter } from './Home';
import { Bookmark, BookmarkCheck, Lock, ArrowRight } from 'lucide-react';

const TOPIC_CLUSTERS: { t: string; links: [string, string][] }[] = [
  { t: '博弈數學', links: [['/math', '勝算數學：引擎的五條定義'], ['/terminal', '勝算數據研究終端'], ['/games/baccarat', '百家樂組合數學研究']] },
  { t: '遊戲機率', links: [['/games/roulette', '輪盤：零格與規則版本'], ['/games/big-six', '大六輪：官方 54 格配置'], ['/games/sic-bo', '骰寶：216 種結果']] },
  { t: '期望值', links: [['/academy/win-rate-vs-ev', '課程：勝率與期望值'], ['/lab/ev', '工具：期望值計算器'], ['/research/banker-45-percent', '文章：勝率 45.86% 的莊注']] },
  { t: 'RTP', links: [['/academy/rtp', '課程：RTP 理論返還率'], ['/lab/rtp', '工具：RTP 與命中率'], ['/games/video-poker', '電子撲克：最佳策略返還率']] },
  { t: '統計風險', links: [['/academy/volatility', '課程：波動率及風險'], ['/lab/confidence', '工具：樣本數及信賴區間'], ['/lab/ruin', '工具：資金耗盡風險']] },
  { t: '全球文化', links: [['/global', '全球文化研究'], ['/intelligence', '全球博弈情報'], ['/research/en-prison', '文章：En Prison 的版本差異']] },
  { t: '會員經濟', links: [['/loyalty', '全球會員經濟資料卡'], ['/travel/hotels', '酒店與度假村會員'], ['/travel/cruises', '郵輪會員']] },
  { t: '旅遊成本', links: [['/travel/cost', '工具：真實旅遊成本核算'], ['/research/free-room', '文章：免費房間的真實價格'], ['/travel/airlines', '航空哩程每點價值']] },
  { t: '迷思破解', links: [['/myths', '博弈迷思破解'], ['/lab/streak', '工具：連續虧損機率'], ['/research/three-ai', '文章：三份 AI 答案都一樣？']] },
];

const TOPICS = ['博弈數學與機率', '迷思破解', '全球會員制度更新', '產業與監管觀察', '課程與工具更新'];

export function NewsletterForm({ compact = false }: { compact?: boolean }) {
  const [email, setEmail] = useState('');
  const [topics, setTopics] = useState<string[]>([TOPICS[0], TOPICS[1]]);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const subs = useStore((s) => s.newsletter);
  return (
    <form noValidate onSubmit={(e) => {
      e.preventDefault();
      const v = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return setMsg({ ok: false, t: '請輸入有效的 Email 地址。' });
      if (!topics.length) return setMsg({ ok: false, t: '請至少選擇一個主題。' });
      if (subs.some((s) => s.email === v)) return setMsg({ ok: false, t: '這個 Email 已在本機的訂閱名單中。' });
      setState((s) => ({ newsletter: [...s.newsletter, { email: v, topics, at: today() }] }));
      setEmail(''); setMsg({ ok: true, t: '已記錄在你的瀏覽器中（Demo）。電子郵件服務尚未串接，不會寄出任何信件。' });
    }}>
      <div className="mb-1 text-sm font-semibold text-gold">勝算研究電子報</div>
      <h3 className="text-xl font-bold">每週一封，只寄可驗證的研究</h3>
      <p className="mt-2 text-sm text-mute">研究摘要、迷思破解與修正公告。不寄送任何博弈優惠或導流連結。</p>
      <label htmlFor={compact ? 'nl-e1' : 'nl-e2'} className="mt-4 mb-1 block text-sm font-medium">Email</label>
      <input id={compact ? 'nl-e1' : 'nl-e2'} type="email" className="w-full" value={email} onChange={(e) => { setEmail(e.target.value); setMsg(null); }} placeholder="you@example.com" autoComplete="email" />
      {!compact && (
        <fieldset className="mt-4"><legend className="mb-2 text-sm font-medium">訂閱主題</legend>
          <div className="grid gap-1 sm:grid-cols-2">{TOPICS.map((t) => <label key={t} className="flex min-h-[40px] items-center gap-2 text-sm"><input type="checkbox" checked={topics.includes(t)} onChange={(e) => setTopics(e.target.checked ? [...topics, t] : topics.filter((x) => x !== t))} />{t}</label>)}</div>
        </fieldset>
      )}
      <Btn type="submit" className="mt-4 w-full">訂閱（Demo）</Btn>
      {msg && <p role="status" className={`mt-3 text-sm ${msg.ok ? 'text-green' : 'text-red'}`}>{msg.t}</p>}
      <p className="mt-3 text-xs text-mute">尚未串接電子郵件服務；正式寄送需經授權並提供退訂機制。</p>
    </form>
  );
}

export function Weekly() {
  useSeo({ title: '勝算週報', description: '全球研究文章、博弈迷思破解、會員制度更新與產業觀察。', path: '/weekly', breadcrumb: [{ name: '勝算週報', path: '/weekly' }] });
  return (
    <>
      <PageHead kicker="ODDS WEEKLY・勝算週報" title="研究媒體與內容欄目" lead="每篇文章都顯示作者、研究狀態、更新日期與來源；不生成重複或沒有研究價值的 SEO 文章。" crumbs={[{ name: '勝算週報', path: '/weekly' }]} />
      <Wrap className="py-10"><ArticlesAndNewsletter /></Wrap>
      <Wrap className="pb-14">
        <h2 className="mb-4 text-2xl font-bold">六大固定欄目</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[['勝算每日一數', '一個數字、一個分母、一個條件。'], ['勝算迷思破解', '用數學拆解常見說法。'], ['勝算全球觀察', '規則版本與監管制度。'], ['勝算旅遊研究', '會員制度與真實成本。'], ['勝算研究週報', '方法、審核與修正。'], ['勝算年度研究報告', '整年度資料庫成果。']].map(([t, d]) => (
            <Panel key={t} className="p-5"><div className="font-semibold">{t}</div><div className="mt-1 text-sm text-mute">{d}</div><div className="mt-3 text-xs text-mute">已發布 <span className="num">{ARTICLES.filter((a) => a.column === t && a.status === '已發布').length}</span> 篇</div></Panel>
          ))}
        </div>
        <Panel className="mt-6 p-5">
          <div className="mb-2 font-semibold">一份研究，多種格式（內容管理後台的轉換模板）</div>
          <p className="text-sm text-mute">每篇原創研究可轉為：網站長文、30–60 秒短影音腳本、Facebook 貼文、Instagram 圖文、YouTube 長影音大綱、電子報、教育教材。模板位於 <Link to="/admin" className="text-gold hover:underline">管理後台</Link>（Demo）。</p>
        </Panel>
      </Wrap>
    </>
  );
}

export function Newsletter() {
  useSeo({ title: '訂閱勝算研究電子報', description: '每週研究摘要、迷思破解與修正公告。', path: '/newsletter', noindex: true, breadcrumb: [{ name: '電子報訂閱', path: '/newsletter' }] });
  const subs = useStore((s) => s.newsletter);
  return (
    <>
      <PageHead kicker="ODDS WEEKLY" title="電子報訂閱" lead="我們只寄送研究內容。所有訂閱資料在 Demo 階段只保存在你的瀏覽器。" crumbs={[{ name: '電子報訂閱', path: '/newsletter' }]} />
      <Wrap className="grid gap-8 py-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <Panel className="p-6"><NewsletterForm /></Panel>
        <div className="space-y-4">
          <Notice title="寄送前的承諾">每封電子報都附來源；重大修正會在電子報中主動通知；永遠附退訂連結。</Notice>
          <Panel className="p-5"><div className="mb-2 text-sm font-semibold">本機訂閱紀錄（Demo）</div>
            {subs.length ? <ul className="space-y-1 text-sm">{subs.map((s) => <li key={s.email} className="flex justify-between gap-2"><span className="truncate">{s.email}</span><span className="num text-mute">{s.at}</span></li>)}</ul> : <p className="text-sm text-mute">尚無訂閱。</p>}
          </Panel>
        </div>
      </Wrap>
    </>
  );
}

export function ResearchList() {
  useSeo({ title: '數學研究報告', description: '可重現的遊戲數學研究報告與研究文章，附規則版本、分母與證據評級。', path: '/research', breadcrumb: [{ name: '數學研究報告', path: '/research' }] });
  return (
    <>
      <PageHead kicker="ODDS MATH" title="數學研究報告" lead="遊戲研究報告附完整推導與規則版本；研究文章由報告延伸而來。" crumbs={[{ name: '數學研究報告', path: '/research' }]} />
      <Wrap className="py-10">
        <h2 className="mb-2 text-2xl font-bold">主題內容群組</h2>
        <p className="mb-5 text-mute">每個主題串連研究報告、互動工具與課程，方便從任何一頁延伸閱讀。</p>
        <div className="mb-12 grid gap-3 md:grid-cols-3">
          {TOPIC_CLUSTERS.map((c) => (
            <Panel key={c.t} className="p-5">
              <div className="font-semibold">{c.t}</div>
              <ul className="mt-2 space-y-1.5 text-sm">{c.links.map(([to, name]) => <li key={to}><Link to={to} className="text-mute hover:text-gold">{name}</Link></li>)}</ul>
            </Panel>
          ))}
        </div>
        <h2 className="mb-4 text-2xl font-bold">遊戲研究報告</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((g) => (
            <Link key={g.slug} to={`/games/${g.slug}`} className="group flex gap-4 rounded-xl border border-line bg-panel p-4 hover:border-gold">
              <Art k={g.art} label={g.zh} className="aspect-square w-20 shrink-0 rounded-lg" />
              <div><div className="font-semibold group-hover:text-gold">{g.zh}</div><div className="text-xs text-mute">{g.en}</div><div className="mt-2 flex flex-wrap gap-1.5"><StatusPill s={g.depth === 'full' ? '研究完成' : '部分完成'} /><StatusPill s={`證據 ${g.grade} 級`} /></div></div>
            </Link>
          ))}
        </div>
        <h2 className="mb-4 mt-12 text-2xl font-bold">研究文章</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {ARTICLES.map((a) => (
            <Link key={a.slug} to={`/research/${a.slug}`} className="group rounded-xl border border-line bg-panel p-5 hover:border-gold">
              <div className="text-xs text-gold">{a.column}</div><div className="mt-1 text-lg font-semibold group-hover:text-gold">{a.title}</div><p className="mt-1 text-sm text-mute">{a.dek}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-mute"><span>{a.author}</span><span className="num">{a.date}</span><StatusPill s={a.status} />{a.premium && <StatusPill s="會員內容" />}</div>
            </Link>
          ))}
        </div>
      </Wrap>
    </>
  );
}

export function ArticlePage({ slug }: { slug: string }) {
  const a = ARTICLES.find((x) => x.slug === slug);
  const user = useStore((s) => s.user);
  const bm = useStore((s) => s.bookmarks);
  useSeo({ title: a?.title ?? '找不到研究', description: a?.dek ?? '', path: `/research/${slug}`, type: 'Article', modified: a?.date, noindex: !a || a.status !== '已發布', author: a?.author, breadcrumb: [{ name: '數學研究報告', path: '/research' }, { name: a?.title ?? '', path: `/research/${slug}` }] });
  if (!a) return <NotFound />;
  const locked = a.premium && (!user || user.plan === 'free');
  const id = `article:${a.slug}`;
  const st = STORIES[a.slug];
  return (
    <article>
      <Wrap className="max-w-[860px] py-10">
        <Crumbs items={[{ name: '數學研究報告', path: '/research' }, { name: a.title, path: `/research/${a.slug}` }]} />
        <div className="text-sm font-semibold text-gold">{a.column}</div>
        <h1 className="mt-2 text-[32px] font-bold sm:text-[42px]">{a.title}</h1>
        <p className="mt-3 text-[18px] text-mute">{a.dek}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-y border-line py-3 text-sm text-mute">
          <span>作者：{a.author}</span><span>更新：<span className="num">{a.date}</span></span><StatusPill s={a.status} />
          <button onClick={() => toggleBookmark(id)} className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 text-gold">{bm.includes(id) ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}{bm.includes(id) ? '已收藏' : '收藏'}</button>
        </div>
        <Art k={a.art} label={a.title} className="mt-6 aspect-[16/8] rounded-xl" />
        {st && !locked ? <StoryBody st={st} body={a.body} /> : <div className="prose-oi mt-8 text-[17px]">
          {(locked ? a.body.slice(0, 1) : a.body).map((p, i) => <p key={i}><Rich text={p} /></p>)}
        </div>}
        {locked && <Panel className="mt-4 flex flex-col items-start gap-3 p-5"><div className="flex items-center gap-2 font-semibold"><Lock size={16} className="text-gold" />此研究為 Insight Plus 以上會員內容</div><p className="text-sm text-mute">核心數據、風險揭露與重大修正紀錄不會被付費牆隱藏，可於研究方法與修正紀錄頁查看。</p><Btn to="/membership">查看會員方案</Btn></Panel>}
        <div className="mt-10 border-t border-line pt-6"><div className="mb-2 text-sm font-semibold">J・原始來源及適用條件</div>{a.sources.length ? <SourceLinks ids={a.sources} /> : <p className="text-sm text-mute">純數學推導或虛構教學案例，沒有外部來源。</p>}{st && <p className="mt-2 text-sm text-mute">適用條件：<Rich text={st.conditions} /></p>}</div>
      </Wrap>
    </article>
  );
}

function StoryBody({ st, body }: { st: Story; body: string[] }) {
  const H = ({ k, children }: { k: string; children: ReactNode }) => <h2 className="mt-8 text-[21px] font-bold"><span className="num mr-2 text-gold">{k}</span>{children}</h2>;
  return (
    <div className="mt-8 space-y-6">
      <div className="flex justify-end"><PaperToggle /></div>
      <Paper>
        <H k="A">一個你可能也遇過的問題</H><p className="text-[19px] font-semibold"><Rich text={st.question} /></p>
        <H k="B">一個生活故事</H><p><Rich text={st.story} /></p>
        {st.dialogue && <div className="mt-3">{st.dialogue.map(([w, t], i) => <p key={i} className="dialog-line"><span className="who">{w}</span><span><Rich text={t} /></span></p>)}</div>}
        <H k="C">一個簡單的數字例子</H><p><Rich text={st.example} /></p>
      </Paper>
      <div><h2 className="mb-3 text-[21px] font-bold"><span className="num mr-2 text-gold">D</span>一張幫助理解的圖表</h2><PicView pic={st.pic} /></div>
      <Panel className="flex flex-wrap items-center justify-between gap-3 p-5"><div><div className="font-bold"><span className="num mr-2 text-gold">E</span>互動實驗</div><p className="text-sm text-mute">先猜答案，再自己動手驗證。</p></div><Btn to={`/lab/${st.experiment}`}>開始實驗<ArrowRight size={16} /></Btn></Panel>
      <Paper>
        <H k="F">30 秒結論</H><p className="text-[18px] font-semibold"><Rich text={st.conclusion} /></p>
        <H k="G">一個常見迷思</H><p><Rich text={st.myth} /></p>
      </Paper>
      <div><h2 className="mb-3 text-[21px] font-bold"><span className="num mr-2 text-gold">H</span>課後小測驗</h2><MiniQuiz id="article" items={st.quiz} /></div>
      <details className="rounded-xl border border-line bg-panel p-5"><summary className="cursor-pointer text-[19px] font-bold"><span className="num mr-2 text-gold">I</span>完整數學公式及專業研究（點開）</summary>
        <div className="mt-3 space-y-2">{st.pro.map((f) => <div key={f} className="formula"><Rich text={f} /></div>)}</div>
        <div className="prose-oi mt-4 text-[16px]">{body.map((p, i) => <p key={i}><Rich text={p} /></p>)}</div></details>
    </div>
  );
}

export function NotFound() {
  useSeo({ title: '找不到頁面', description: '此頁面不存在或已移動。', path: '/404', noindex: true });
  return (
    <Wrap className="py-24 text-center">
      <div className="num text-[64px] font-semibold text-gold">404</div>
      <h1 className="mt-2 text-2xl font-bold">找不到這個頁面</h1>
      <p className="mt-2 text-mute">頁面可能尚未建立或已移動。所有研究頁的狀態都列在網站地圖中。</p>
      <div className="mt-6 flex justify-center gap-3"><Btn to="/">回首頁</Btn><Btn variant="ghost" to="/games">遊戲百科</Btn></div>
    </Wrap>
  );
}
