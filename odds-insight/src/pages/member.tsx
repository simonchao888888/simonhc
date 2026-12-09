import { useState } from 'react';
import { Link, navigate, useSeo } from '../lib/router';
import { useStore, setState, toggleBookmark } from '../lib/store';
import { Btn, CopyBtn, Notice, PageHead, Panel, StatusPill, Wrap } from '../components/ui';
import { LoginModal } from '../components/Layout';
import { PLANS, ARTICLES } from '../data/content';
import { LESSONS } from '../data/courses';
import { GAMES } from '../data/games';
import { Check, LogOut, Trash2 } from 'lucide-react';

export function Membership() {
  useSeo({ title: '會員方案', description: '免費會員、Insight Plus 研究會員、Insight Pro 專業會員與 B2B 教育授權（測試價格）。', path: '/membership', noindex: true, breadcrumb: [{ name: '會員方案', path: '/membership' }] });
  const user = useStore((s) => s.user);
  const [login, setLogin] = useState(false);
  const [notice, setNotice] = useState('');
  return (
    <>
      <PageHead kicker="MEMBERSHIP" title="會員方案" lead="核心數據來源、必要風險揭露與重大修正紀錄，永遠不會被付費牆完全隱藏。以下價格為測試假設，尚未驗證市場付費意願。" crumbs={[{ name: '會員方案', path: '/membership' }]} />
      <Wrap className="py-10">
        <Notice tone="warn" title="Demo：未啟用任何收款">點選方案只會在你的瀏覽器切換模擬身份，不會產生任何交易。正式收款需經授權後才會啟用。</Notice>
        {notice && <div className="mt-4"><Notice title="已切換">{notice}</Notice></div>}
        <div className="mt-6 grid gap-5 lg:grid-cols-3">
          {PLANS.map((p) => {
            const current = user?.plan === p.id;
            return (
              <Panel key={p.id} className={`flex flex-col p-6 ${p.id === 'plus' ? 'ring-1 ring-gold' : ''}`}>
                <div className="flex items-center justify-between"><h2 className="text-xl font-bold">{p.name}</h2>{current && <StatusPill s="目前方案" />}</div>
                <div className="num mt-3 text-[24px] font-semibold text-gold">{p.price}</div>
                <p className="mt-2 text-sm text-mute">{p.tagline}</p>
                <ul className="mt-5 flex-1 space-y-2 text-[15px]">{p.features.map((f) => <li key={f} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-green" />{f}</li>)}</ul>
                <Btn className="mt-6" variant={p.id === 'plus' ? 'primary' : 'ghost'} disabled={current} onClick={() => { if (!user) return setLogin(true); setState((s) => ({ user: s.user ? { ...s.user, plan: p.id } : s.user })); setNotice(`已將模擬方案切換為「${p.name}」。`); }}>{current ? '目前方案' : user ? '切換為此方案（模擬）' : '模擬登入後選擇'}</Btn>
              </Panel>
            );
          })}
        </div>
        <Panel className="mt-8 p-6"><h2 className="text-lg font-bold">永遠不放在付費牆後面</h2>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{['基礎研究數據與精確計算結果', '原始來源、章節與原文核對紀錄', '風險揭露與成癮求助資訊', '重大修正與全部修正紀錄', '研究程式與 JSON／CSV 資料', '研究限制與「仍未確認」清單'].map((x) => <li key={x} className="flex gap-2"><Check size={18} className="mt-0.5 shrink-0 text-green" />{x}</li>)}</ul></Panel>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Panel className="p-6"><h2 className="text-xl font-bold">勝算學院課程</h2><p className="mt-2 text-sm text-mute">基礎課程 <span className="num">NT$2,980</span>、進階研究課程 <span className="num">NT$9,800</span>（測試價格）。6 堂免費課程永久開放。</p><Btn variant="ghost" to="/academy" className="mt-4">查看課程</Btn></Panel>
          <Panel className="p-6"><h2 className="text-xl font-bold">教育機構授權</h2><p className="mt-2 text-sm text-mute">課堂使用的機率統計教材、習題與研究工具授權，可依課綱客製題目。研究數據本身免費公開，授權費用只涵蓋教材整理、課程設計與客製研究（測試方案，正式聯絡管道建置中）。</p></Panel>
        </div>
        <Panel className="mt-8 p-6"><h2 className="mb-2 text-lg font-bold">我們不做的營收模式</h2><p className="text-sm text-mute">不設計娛樂城代理、博弈導流佣金、代客投注，或依玩家投注量分潤的營收模式。詳見 <Link to="/legal" className="text-gold hover:underline">法律及利益揭露</Link>。</p></Panel>
      </Wrap>
      {login && <LoginModal onClose={() => setLogin(false)} />}
    </>
  );
}

export function Dashboard() {
  useSeo({ title: '個人研究中心', description: '收藏、學習紀錄、會員方案與電子報（Demo）。', path: '/dashboard', noindex: true, breadcrumb: [{ name: '個人研究中心', path: '/dashboard' }] });
  const s = useStore((x) => x);
  const [login, setLogin] = useState(false);
  if (!s.user) return (
    <>
      <PageHead title="個人研究中心" lead="模擬登入後可查看收藏、學習紀錄與會員方案。" crumbs={[{ name: '個人研究中心', path: '/dashboard' }]} />
      <Wrap className="py-10"><Btn onClick={() => setLogin(true)}>模擬登入</Btn></Wrap>
      {login && <LoginModal onClose={() => setLogin(false)} />}
    </>
  );
  const plan = PLANS.find((p) => p.id === s.user!.plan)!;
  const pub = LESSONS.filter((l) => l.published);
  const label = (id: string) => { const [t, k] = id.split(':'); if (t === 'game') return { name: GAMES.find((g) => g.slug === k)?.zh ?? k, to: `/games/${k}` }; const a = ARTICLES.find((x) => x.slug === k); return { name: a?.title ?? k, to: `/research/${k}` }; };
  const exportData = JSON.stringify({ user: s.user, bookmarks: s.bookmarks, progress: s.progress, newsletter: s.newsletter }, null, 2);
  return (
    <>
      <PageHead kicker="DASHBOARD" title={`${s.user.name} 的研究中心`} lead="所有資料只保存在這個瀏覽器中（Demo）。" crumbs={[{ name: '個人研究中心', path: '/dashboard' }]}
        right={<div className="flex flex-wrap gap-2"><Btn variant="ghost" to="/membership">變更方案</Btn><Btn variant="ghost" onClick={() => { setState({ user: null }); navigate('/'); }}><LogOut size={16} />登出</Btn></div>} />
      <Wrap className="grid gap-6 py-10 lg:grid-cols-3">
        <Panel className="p-5"><div className="text-sm text-mute">目前方案（模擬）</div><div className="mt-1 text-xl font-bold text-gold">{plan.name}</div><div className="mt-1 text-sm text-mute">身份：{s.user.role === 'admin' ? '模擬管理員' : '會員'}</div>
          <div className="mt-4 flex flex-wrap gap-2">{(['free', 'plus', 'pro'] as const).map((p) => <button key={p} onClick={() => setState((x) => ({ user: { ...x.user!, plan: p } }))} className={`min-h-[40px] rounded-lg border px-3 text-sm ${s.user!.plan === p ? 'border-gold text-gold' : 'border-line text-mute'}`}>{p === 'free' ? '免費' : p === 'plus' ? 'Plus' : 'Pro'}</button>)}</div>
          {s.user.role === 'admin' && <Btn to="/admin" className="mt-4 w-full">進入管理後台</Btn>}</Panel>
        <Panel className="p-5 lg:col-span-2"><div className="mb-3 font-semibold">學習紀錄</div>
          <div className="space-y-2">{pub.map((l) => { const p = s.progress[l.slug]; return <div key={l.slug} className="flex items-center justify-between gap-3 border-b border-line pb-2 text-sm last:border-0"><Link to={`/academy/${l.slug}`} className="hover:text-gold">第 {l.no} 堂・{l.title}</Link><span className="flex items-center gap-2">{p ? <><span className="num text-mute">{p.score ?? 0}/{l.quiz!.length}</span><StatusPill s={p.done ? '已完成' : '進行中'} /></> : <StatusPill s="未開始" />}</span></div>; })}</div></Panel>
        <Panel className="p-5 lg:col-span-2"><div className="mb-3 font-semibold">研究收藏（{s.bookmarks.length}）</div>
          {s.bookmarks.length ? <ul className="space-y-2">{s.bookmarks.map((b) => { const l = label(b); return <li key={b} className="flex items-center justify-between gap-2 text-sm"><Link to={l.to} className="hover:text-gold">{l.name}</Link><button aria-label="取消收藏" onClick={() => toggleBookmark(b)} className="grid h-9 w-9 place-items-center text-mute hover:text-red"><Trash2 size={15} /></button></li>; })}</ul> : <p className="text-sm text-mute">尚無收藏。在遊戲研究頁或文章頁點選「收藏」即可加入。</p>}</Panel>
        <Panel className="p-5"><div className="mb-3 font-semibold">資料匯出</div><p className="mb-3 text-sm text-mute">{s.user.plan === 'pro' ? 'Pro 方案：可匯出你的研究資料。' : '研究資料匯出為 Pro 功能；個人資料（收藏、進度）任何方案都可匯出。'}</p><CopyBtn text={exportData} label="複製我的資料（JSON）" />
          <button className="mt-4 block text-sm text-red hover:underline" onClick={() => setState({ bookmarks: [], progress: {}, newsletter: [] })}>清除本機所有學習與收藏資料</button></Panel>
      </Wrap>
    </>
  );
}
