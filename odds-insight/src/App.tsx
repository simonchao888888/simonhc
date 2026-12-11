import { Component, type ReactNode } from 'react';
import { match, usePath } from './lib/router';
import { Layout } from './components/Layout';
import Home, { Start } from './pages/Home';
import { MathHub, Games, GameDetail, Rules, RuleDetail, Compare, AdvantagePlay } from './pages/research';
import { Lab, LabTool, Myths, Audit } from './pages/lab';
import { Intelligence, Global, Travel, Loyalty, TravelCost, Airlines } from './pages/world';
import { Academy, LessonPage } from './pages/academy';
import { Weekly, Newsletter, ResearchList, ArticlePage, NotFound } from './pages/media';
import { Membership, Dashboard } from './pages/member';
import { Methodology, Sources, Changelog, About, Responsible, Legal } from './pages/info';
import Admin from './pages/admin';
import Terminal from './pages/terminal';
import { EvidenceCenter, EvidenceDetail } from './pages/evidence';
import { AskHub, AskDetail, DictionaryHub, TermPage } from './pages/ask';
import { ApCaseDetail } from './pages/advantage';
import { HoldemHub, HoldemReplay, HoldemSandbox } from './pages/holdem';
import { Wrap, Btn } from './components/ui';

type R = [string, (p: Record<string, string>) => ReactNode];
/** 完整路由表（與需求文件第 07 節一致）。 */
export const ROUTES: R[] = [
  ['/', () => <Home />],
  ['/math', () => <MathHub />],
  ['/terminal', () => <Terminal />],
  ['/evidence', () => <EvidenceCenter />],
  ['/start', () => <Start />],
  ['/ask', () => <AskHub />],
  ['/ask/:slug', (p) => <AskDetail slug={p.slug} />],
  ['/dictionary', () => <DictionaryHub />],
  ['/dictionary/:id', (p) => <TermPage id={p.id} />],
  ['/evidence/:id', (p) => <EvidenceDetail id={p.id} />],
  ['/games', () => <Games />],
  ['/games/:slug', (p) => <GameDetail slug={p.slug} />],
  ['/rules', () => <Rules />],
  ['/rules/:id', (p) => <RuleDetail id={p.id} />],
  ['/research', () => <ResearchList />],
  ['/research/:slug', (p) => <ArticlePage slug={p.slug} />],
  ['/advantage-play', () => <AdvantagePlay />],
  ['/advantage-play/:slug', (p) => <ApCaseDetail slug={p.slug} />],
  ['/holdem-replay', () => <HoldemHub />],
  ['/holdem-replay/custom', () => <HoldemSandbox />],
  ['/holdem-replay/:slug', (p) => <HoldemReplay slug={p.slug} />],
  ['/compare', () => <Compare />],
  ['/lab', () => <Lab />],
  ['/lab/:tool', (p) => <LabTool id={p.tool} />],
  ['/myths', () => <Myths />],
  ['/audit', () => <Audit />],
  ['/intelligence', () => <Intelligence />],
  ['/global', () => <Global />],
  ['/travel', () => <Travel />],
  ['/loyalty', () => <Loyalty />],
  ['/travel/hotels', () => <Loyalty filter={['酒店', '賭場度假村']} title="酒店與度假村會員" path="/travel/hotels" />],
  ['/travel/cruises', () => <Loyalty filter={['郵輪娛樂場']} title="郵輪會員" path="/travel/cruises" />],
  ['/travel/airlines', () => <Airlines />],
  ['/travel/cost', () => <TravelCost />],
  ['/academy', () => <Academy />],
  ['/academy/:slug', (p) => <LessonPage slug={p.slug} />],
  ['/weekly', () => <Weekly />],
  ['/newsletter', () => <Newsletter />],
  ['/membership', () => <Membership />],
  ['/dashboard', () => <Dashboard />],
  ['/methodology', () => <Methodology />],
  ['/sources', () => <Sources />],
  ['/changelog', () => <Changelog />],
  ['/about', () => <About />],
  ['/responsible-gaming', () => <Responsible />],
  ['/legal', () => <Legal />],
  ['/admin', () => <Admin />],
];

class Boundary extends Component<{ children: ReactNode; path: string }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidUpdate(prev: { path: string }) { if (prev.path !== this.props.path && this.state.err) this.setState({ err: null }); }
  render() {
    if (this.state.err) return <Wrap className="py-20"><h1 className="text-2xl font-bold">這個頁面暫時無法顯示</h1><p className="mt-2 text-mute">錯誤訊息：{this.state.err.message}</p><Btn className="mt-6" to="/">回首頁</Btn></Wrap>;
    return this.props.children;
  }
}

export default function App() {
  const path = usePath();
  if (path === '/404') return <Layout path={path}><NotFound /></Layout>;
  let page: ReactNode = <NotFound />;
  for (const [pat, render] of ROUTES) {
    const m = match(pat, path);
    if (m) { page = render(m); break; }
  }
  return <Layout path={path}><Boundary path={path}>{page}</Boundary></Layout>;
}
