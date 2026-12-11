import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, navigate, usePath, pathMode } from '../lib/router';
import { publishGate } from '../data/publish';
import { CATEGORIES } from '../data/games';
import { RESULT_META } from '../data/games';
import { SOURCES } from '../data/sources';
import { CHANGELOG } from '../data/content';
import { buildLabel } from '../lib/version';
import { useStore, setState, hydrateStore } from '../lib/store';
import { LogoFull, LogoMark } from './art';
import { Btn, Wrap } from './ui';
import { Menu, X, Sun, Moon, User, ChevronDown, ShieldAlert } from 'lucide-react';

export const NAV = [
  { id: 'math', label: '勝算數學', en: 'ODDS MATH', items: [
    { to: '/terminal', t: '勝算數據研究終端', d: 'ODDS INTELLIGENCE TERMINAL' }, { to: '/evidence', t: '研究證據中心', d: '公式、來源章節、程式與測試紀錄' }, { to: '/math', t: '勝算數學總覽', d: '核心研究資料庫' }, { to: '/games', t: '全球遊戲百科', d: `${CATEGORIES.length} 大類、${CATEGORIES.reduce((n, c) => n + c.topics.length, 0)} 個研究主題` }, { to: '/rules', t: '規則版本資料庫', d: '每個數字背後的規則' },
    { to: '/research', t: '數學研究報告', d: '可重現的推導' }, { to: '/advantage-play', t: '優勢玩家研究', d: '12 個經典案例與界線' }, { to: '/compare', t: '數據比較中心', d: '規則差異並排比較' } ] },
  { id: 'lab', label: '勝算實驗室', en: 'ODDS LAB', items: [
    { to: '/lab', t: '互動數學實驗', d: '先猜再驗證' }, { to: '/holdem-replay', t: '德州牌局復刻', d: '世界大賽名局逐街勝率' }, { to: '/myths', t: '博弈迷思破解', d: '用數學拆解說法' }, { to: '/audit', t: '獨立審核中心', d: 'AI 交叉審核 Demo' } ] },
  { id: 'intel', label: '勝算情報', en: 'ODDS INTEL', items: [
    { to: '/intelligence', t: '全球博弈情報', d: '監管、制度與產業' }, { to: '/global', t: '全球文化研究', d: '地區與遊戲文化' } ] },
  { id: 'travel', label: '勝算旅遊', en: 'ODDS TRAVEL', items: [
    { to: '/travel', t: '勝算旅遊總覽', d: '會員經濟研究中心' }, { to: '/loyalty', t: '全球會員經濟', d: '12 個會員制度' }, { to: '/travel/hotels', t: '酒店會員', d: '點數與效期' },
    { to: '/travel/cruises', t: '郵輪會員', d: '船上娛樂會員' }, { to: '/travel/airlines', t: '航空哩程', d: '研究框架' }, { to: '/travel/cost', t: '旅遊成本分析', d: '真實成本核算器' } ] },
  { id: 'academy', label: '勝算學院', en: 'ODDS ACADEMY', items: [{ to: '/start', t: '新手從這裡開始', d: '不用懂數學的四個步驟' }, { to: '/academy', t: '全部課程', d: 'L1–L3・30 堂' }, { to: '/ask', t: '勝算問答 ODDS ASK', d: '一般人最常問的問題' }, { to: '/dictionary', t: '博弈數學辭典', d: '白話解釋術語' }] },
  { id: 'weekly', label: '勝算週報', en: 'ODDS WEEKLY', items: [{ to: '/weekly', t: '研究文章', d: '迷思、觀察、研究' }, { to: '/newsletter', t: '訂閱電子報', d: '每週研究摘要' }] },
];

function ThemeToggle() {
  const theme = useStore((s) => s.theme);
  return (
    <button aria-label={theme === 'dark' ? '切換為淺色模式' : '切換為深色模式'} className="grid h-11 w-11 place-items-center rounded-lg border border-line text-mute hover:text-ink" onClick={() => setState({ theme: theme === 'dark' ? 'light' : 'dark' })}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function LoginModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<'free' | 'plus' | 'pro'>('free');
  const [role, setRole] = useState<'member' | 'admin'>('member');
  const [err, setErr] = useState('');
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="login-t" onClick={onClose}>
      <form className="w-full max-w-md rounded-xl border border-line bg-panel p-6 fade-in" onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setErr('請輸入顯示名稱');
        setState({ user: { name: name.trim().slice(0, 24), plan, role } }); onClose(); navigate(role === 'admin' ? '/admin' : '/dashboard');
      }}>
        <div className="mb-1 flex items-center justify-between"><h2 id="login-t" className="text-xl font-bold">模擬登入</h2><button type="button" aria-label="關閉" onClick={onClose} className="grid h-10 w-10 place-items-center"><X size={18} /></button></div>
        <p className="mb-5 text-sm text-mute">Demo 模式：不建立帳號、不傳送任何資料，僅在你的瀏覽器保存顯示名稱與方案，用來展示會員與後台介面。</p>
        <label className="mb-1 block text-sm font-medium" htmlFor="ln">顯示名稱</label>
        <input id="ln" type="text" className="mb-1 w-full" value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="例如：研究員小陳" autoComplete="off" />
        <div className="mb-4 h-5 text-xs text-red">{err}</div>
        <fieldset className="mb-4"><legend className="mb-2 text-sm font-medium">模擬會員方案</legend>
          <div className="grid grid-cols-3 gap-2">{(['free', 'plus', 'pro'] as const).map((p) => <label key={p} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border text-sm ${plan === p ? 'border-gold text-gold' : 'border-line text-mute'}`}><input type="radio" className="sr-only" name="plan" checked={plan === p} onChange={() => setPlan(p)} />{p === 'free' ? '免費' : p === 'plus' ? 'Plus' : 'Pro'}</label>)}</div>
        </fieldset>
        <fieldset className="mb-6"><legend className="mb-2 text-sm font-medium">身份</legend>
          <div className="grid grid-cols-2 gap-2">{(['member', 'admin'] as const).map((r) => <label key={r} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border text-sm ${role === r ? 'border-gold text-gold' : 'border-line text-mute'}`}><input type="radio" className="sr-only" name="role" checked={role === r} onChange={() => setRole(r)} />{r === 'member' ? '會員' : '模擬管理員'}</label>)}</div>
          <p className="mt-2 text-xs text-mute">模擬管理員僅為介面展示，不是正式的權限或安全機制。</p>
        </fieldset>
        <Btn type="submit" className="w-full">進入 {role === 'admin' ? '管理後台' : '個人研究中心'}</Btn>
      </form>
    </div>
  );
}

function AgeGate() {
  const ok = useStore((s) => s.ageOk);
  const ready = useStore((s) => s.ready);
  // 預渲染時就輸出提示（避免 hydrate 後才出現造成延遲繪製）；已同意的訪客由 <html data-age-ok> 的 CSS 立即隱藏
  if (ready && ok) return null;
  return (
    <div className="age-gate fixed inset-x-0 bottom-0 z-40 border-t border-gold/40 bg-panel/95 backdrop-blur">
      <Wrap className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
        <ShieldAlert className="hidden shrink-0 text-gold sm:block" aria-hidden />
        <p className="text-sm"><b>成人數學教育內容提示：</b>本站以數學、統計與制度研究為目的，不提供真實金錢博弈、投注指令或任何獲利保證。所有實驗使用虛擬數值。內容適合 18 歲以上讀者。</p>
        <div className="flex shrink-0 gap-2"><Btn onClick={() => { try { document.documentElement.setAttribute('data-age-ok', ''); } catch { /* ignore */ } setState({ ageOk: true }); }}>我已了解</Btn><Btn variant="ghost" to="/responsible-gaming">責任遊戲</Btn></div>
      </Wrap>
    </div>
  );
}

export function Layout({ children, path }: { children: ReactNode; path: string }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [login, setLogin] = useState(false);
  // 首次載入（預渲染內容）不做淡入動畫，只在站內換頁時使用
  const [animate, setAnimate] = useState(false);
  const first = useRef(path);
  useEffect(() => { if (path !== first.current) setAnimate(true); }, [path]);
  const user = useStore((s) => s.user);
  const theme = useStore((s) => s.theme);
  const ready = useStore((s) => s.ready);
  useEffect(() => { hydrateStore(); }, []);
  useEffect(() => { if (ready) document.documentElement.setAttribute('data-theme', theme); }, [theme, ready]);
  useEffect(() => { setOpen(false); setMenu(null); }, [path]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(null); setOpen(false); } };
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on);
  }, []);
  const active = (id: string) => NAV.find((n) => n.id === id)!.items.some((i) => path === i.to || (i.to !== '/' && path.startsWith(i.to + '/')));
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-gold focus:px-3 focus:py-2 focus:text-[#0b1424]">跳到主要內容</a>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <Wrap className="flex h-[68px] items-center gap-4">
          <Link to="/" ariaLabel="勝算研究室 ODDS INSIGHT 首頁" className="shrink-0"><LogoFull /></Link>
          <nav className="ml-4 hidden flex-1 items-center gap-1 xl:flex" aria-label="主要導覽" onMouseLeave={() => setMenu(null)}>
            {NAV.map((n) => (
              <div key={n.id} className="relative" onMouseEnter={() => setMenu(n.id)}>
                <button aria-expanded={menu === n.id} onClick={() => (n.items.length === 1 ? navigate(n.items[0].to) : setMenu(menu === n.id ? null : n.id))} className={`flex min-h-[44px] items-center gap-1 rounded-md px-3 text-[15px] font-medium ${active(n.id) ? 'text-gold' : 'text-ink/85 hover:text-ink'}`}>
                  {n.label}{n.items.length > 1 && <ChevronDown size={14} aria-hidden />}
                </button>
                {menu === n.id && n.items.length > 1 && (
                  <div className="absolute left-0 top-full w-[340px] pt-2">
                    <div className="rounded-xl border border-line bg-panel p-2 shadow-2xl fade-in">
                      <div className="px-3 pb-1 pt-2 font-[Inter] text-[11px] font-semibold tracking-[0.2em] text-gold">{n.en}</div>
                      {n.items.map((i) => (
                        <Link key={i.to} to={i.to} className="block rounded-lg px-3 py-2.5 hover:bg-bg2">
                          <div className="text-[15px] font-medium">{i.t}</div><div className="text-[13px] text-mute">{i.d}</div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <span className="hidden sm:block">{user ? (
              <Btn variant="ghost" to={user.role === 'admin' ? '/admin' : '/dashboard'}><User size={16} /><span className="max-w-[8rem] truncate">{user.name}</span></Btn>
            ) : (
              <Btn variant="ghost" onClick={() => setLogin(true)}><User size={16} />模擬登入</Btn>
            )}</span>
            <span className="hidden md:block"><Btn to="/membership">會員方案</Btn></span>
            <button className="grid h-11 w-11 place-items-center rounded-lg border border-line xl:hidden" aria-label={open ? '關閉選單' : '開啟選單'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </Wrap>
        {open && (
          <div className="max-h-[calc(100dvh-68px)] overflow-y-auto border-t border-line bg-bg xl:hidden">
            <Wrap className="grid gap-6 py-6 sm:grid-cols-2">
              {NAV.map((n) => (
                <div key={n.id}>
                  <div className="mb-2 font-[Inter] text-[11px] font-semibold tracking-[0.2em] text-gold">{n.en}・{n.label}</div>
                  {n.items.map((i) => <Link key={i.to} to={i.to} className="flex min-h-[44px] items-center border-b border-line/60 text-[15px]">{i.t}</Link>)}
                </div>
              ))}
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                {user ? <Btn variant="ghost" to={user.role === 'admin' ? '/admin' : '/dashboard'}><User size={16} />{user.name}</Btn> : <Btn variant="ghost" onClick={() => setLogin(true)}><User size={16} />模擬登入</Btn>}
                <Btn to="/membership">會員方案</Btn>
              </div>
            </Wrap>
          </div>
        )}
      </header>
      <main id="main" className={animate ? 'fade-in' : undefined} key={path}>{children}</main>
      <Footer />
      <AgeGate />
      {login && <LoginModal onClose={() => setLogin(false)} />}
    </div>
  );
}

function FooterMeta() {
  const path = usePath();
  const gate = pathMode() ? publishGate(path) : { indexable: false, reason: '單檔預覽版' };
  const last = [...Object.values(RESULT_META).map((m) => m.audited), ...SOURCES.map((s) => s.accessed), ...CHANGELOG.map((c) => c.date)].sort().pop();
  return (
    <span className="sm:text-right">
      <Link to="/changelog" className="hover:text-ink">版本 {buildLabel()}</Link>・資料最近查核 <span className="num">{last}</span>
      <br className="hidden sm:block" />・本頁{gate.indexable ? '開放搜尋引擎索引' : `不開放索引（${gate.reason}）`}
    </span>
  );
}

function Footer() {
  const cols = [
    { t: '研究', l: [['/terminal', '數據研究終端'], ['/evidence', '研究證據中心'], ['/math', '勝算數學'], ['/games', '遊戲百科'], ['/rules', '規則資料庫'], ['/research', '研究報告'], ['/compare', '數據比較']] },
    { t: '工具與教育', l: [['/start', '新手入門'], ['/ask', '勝算問答'], ['/dictionary', '數學辭典'], ['/lab', '勝算實驗室'], ['/myths', '迷思破解'], ['/audit', '獨立審核'], ['/academy', '勝算學院'], ['/weekly', '勝算週報']] },
    { t: '旅遊與情報', l: [['/travel', '勝算旅遊'], ['/loyalty', '會員經濟'], ['/travel/cost', '旅遊成本核算'], ['/intelligence', '全球情報'], ['/global', '全球文化']] },
    { t: '信任與制度', l: [['/methodology', '研究方法'], ['/sources', '原始資料來源'], ['/changelog', '公開修正紀錄'], ['/about', '關於與品牌'], ['/responsible-gaming', '責任遊戲'], ['/legal', '法律及利益揭露'], ['/membership', '會員方案'], ['/admin', '管理後台 Demo']] },
  ];
  return (
    <footer className="mt-10 border-t border-line bg-bg2">
      <Wrap className="grid gap-10 py-12 lg:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,1fr))]">
        <div>
          <div className="flex items-center gap-3"><LogoMark size={44} /><div><div className="text-lg font-bold">勝算研究室</div><div className="font-[Inter] text-[11px] font-semibold tracking-[0.26em] text-gold">ODDS INSIGHT</div></div></div>
          <p className="mt-4 text-[15px] font-semibold">看懂勝算，更要看懂風險。</p>
          <p className="mt-1 text-sm text-mute">KNOWLEDGE OVER LUCK. 用數學揭露真相，用研究建立信任。</p>
          <p className="mt-4 text-xs text-mute">需要聊聊？衛福部安心專線 <span className="num text-ink">1925</span>（24 小時免付費）。</p>
        </div>
        {cols.map((c) => (
          <div key={c.t}><div className="mb-3 text-sm font-semibold">{c.t}</div><ul className="space-y-0.5 text-sm text-mute">{c.l.map(([to, t]) => <li key={to}><Link to={to} className="inline-flex min-h-[32px] items-center hover:text-ink">{t}</Link></li>)}</ul></div>
        ))}
      </Wrap>
      <div className="border-t border-line"><Wrap className="flex flex-col gap-2 py-5 text-xs text-mute sm:flex-row sm:justify-between">
        <span>© 2026 勝算研究室 ODDS INSIGHT・成人數學教育與研究平台・不提供真實金錢博弈、投注指令或獲利保證。</span>
        <FooterMeta />
      </Wrap></div>
    </footer>
  );
}
