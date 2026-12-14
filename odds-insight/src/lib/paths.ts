// 全站可預渲染的路徑清單（預渲染、sitemap、後台發布清單共用）
import { ROUTES } from '../App';
import { GAMES } from '../data/games';
import { LESSONS } from '../data/courses';
import { ARTICLES } from '../data/content';
import { TOOLS } from '../components/tools';
import { RESULT_SPECS } from '../engine/registry';
import { ASKS } from '../data/faq';
import { GLOSSARY } from '../data/glossary';
import { AP_CASES } from '../data/ap-cases';
import { REPLAYS } from '../data/holdem-replays';

export function allPaths(): string[] {
  const statics = ROUTES.map(([p]) => p).filter((p) => !p.includes(':'));
  return [
    ...statics,
    ...GAMES.map((g) => `/games/${g.slug}`),
    ...RESULT_SPECS.map((r) => `/rules/${r.id}`),
    ...RESULT_SPECS.map((r) => `/evidence/${r.id}`),
    ...ARTICLES.map((a) => `/research/${a.slug}`),
    ...TOOLS.map((t) => `/lab/${t.id}`),
    ...LESSONS.map((l) => `/academy/${l.slug}`),
    ...ASKS.map((a) => `/ask/${a.slug}`),
    ...GLOSSARY.map((g) => `/dictionary/${g.id}`),
    ...AP_CASES.map((c) => `/advantage-play/${c.slug}`),
    ...REPLAYS.map((r) => `/holdem-replay/${r.slug}`),
    '/404',
  ];
}
