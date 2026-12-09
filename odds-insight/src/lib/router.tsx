// 路由：
// - 正式網站（https://simonhc.com/odds/…）使用真實路徑，每一頁都有預渲染的靜態 HTML，可直接開啟、重新整理與被搜尋引擎讀取。
// - 其他環境（單檔預覽、Claude Artifact）退回 hash 路由：/games/baccarat ⇄ #games--baccarat。
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { publishGate } from '../data/publish';

export const BASE = '/odds';
export const SITE = 'https://simonhc.com';
const isServer = typeof window === 'undefined';
let serverPath = '/';
export const setServerPath = (p: string) => { serverPath = p; };

/** true on the real site (path routing), false on file:// / artifact previews (hash routing). */
export const pathMode = () => isServer || location.pathname === BASE || location.pathname.startsWith(BASE + '/');

export const toHash = (path: string) => (path === '/' ? '' : '#' + path.replace(/^\//, '').split('/').join('--'));
export const fromHash = (hash: string) => '/' + hash.replace(/^#/, '').split('--').filter(Boolean).join('/');
const norm = (p: string) => '/' + p.split('/').filter(Boolean).join('/');

export function href(path: string) {
  if (pathMode()) return path === '/' ? `${BASE}/` : `${BASE}${norm(path)}/`;
  return toHash(path) || '#';
}

export function currentPath(): string {
  if (isServer) return serverPath;
  if (pathMode()) return norm(decodeURIComponent(location.pathname.slice(BASE.length)));
  return fromHash(location.hash);
}

const EVT = 'oi:navigate';
export function navigate(path: string) {
  if (pathMode()) {
    const url = href(path);
    if (location.pathname !== url) history.pushState(null, '', url);
    window.dispatchEvent(new Event(EVT));
  } else {
    const h = toHash(path);
    if (h === '') {
      if (location.hash) { history.pushState(null, '', location.pathname + location.search); window.dispatchEvent(new Event(EVT)); }
    } else if (location.hash !== h) location.hash = h;
  }
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

export function usePath() {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    // 舊版 hash 網址（#games--baccarat）自動轉成正式路徑；頁內錨點（#data 等）不受影響
    const legacy = () => {
      if (!pathMode() || !/^#[a-z0-9-]+$/i.test(location.hash) || document.getElementById(location.hash.slice(1))) return false;
      const p = fromHash(location.hash);
      if (p === '/') return false;
      history.replaceState(null, '', href(p)); setPath(p); window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      return true;
    };
    legacy();
    const on = () => {
      if (legacy()) return;
      const p = currentPath();
      setPath((old) => { if (old !== p) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); return p; });
    };
    window.addEventListener(EVT, on);
    window.addEventListener('popstate', on);
    window.addEventListener('hashchange', on);
    return () => { window.removeEventListener(EVT, on); window.removeEventListener('popstate', on); window.removeEventListener('hashchange', on); };
  }, []);
  return path;
}

export function Link({ to, children, className = '', onClick, ariaLabel }: { to: string; children: ReactNode; className?: string; onClick?: () => void; ariaLabel?: string }) {
  return (
    <a href={href(to)} aria-label={ariaLabel} className={className} onClick={(e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault(); onClick?.(); navigate(to);
    }}>{children}</a>
  );
}

/** Match a path against a pattern like /games/:slug */
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) out[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return out;
}

/* ------------------------------------ SEO ------------------------------------ */
export interface Seo {
  title: string; description: string; path: string; type?: 'Article' | 'Course' | 'WebPage' | 'Dataset' | 'CollectionPage';
  noindex?: boolean; modified?: string; breadcrumb?: { name: string; path: string }[]; author?: string; image?: string;
}
export const canonical = (path: string) => SITE + (path === '/' ? `${BASE}/` : `${BASE}${norm(path)}/`);
export const OG_IMAGE = `${SITE}${BASE}/og.png`;
export const fullTitle = (t: string) => (t.includes('勝算研究室') ? t : `${t}｜勝算研究室 ODDS INSIGHT`);

export function jsonLd(s: Seo) {
  const org = { '@type': 'Organization', name: '勝算研究室 ODDS INSIGHT', url: canonical('/'), logo: `${SITE}${BASE}/apple-touch-icon.png` };
  const main: Record<string, unknown> = {
    '@context': 'https://schema.org', '@type': s.type ?? 'WebPage', name: s.title, headline: s.title, description: s.description,
    url: canonical(s.path), inLanguage: 'zh-Hant-TW', dateModified: s.modified ?? '2026-12-09', image: s.image ?? OG_IMAGE, publisher: org,
  };
  if (s.type === 'Article') main.author = { '@type': 'Organization', name: s.author ?? '勝算研究室編輯部' };
  if (s.type === 'Course') main.provider = org;
  if (s.type === 'Dataset') { main.creator = org; main.license = canonical('/legal'); }
  const out: Record<string, unknown>[] = [main];
  if (s.breadcrumb?.length) out.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: '勝算研究室', path: '/' }, ...s.breadcrumb].map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: canonical(b.path) })) });
  return out;
}

/** 是否可索引：頁面自身的 noindex 與正式發布清單（品質閘門）兩者都要通過。 */
export const isIndexable = (s: Seo) => !s.noindex && publishGate(s.path).indexable;

/** Server-side collector: the prerender script reads this after renderToString. */
export const seoSink: { current: Seo | null } = { current: null };

function meta(attr: 'name' | 'property', key: string, val: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.content = val;
}
export function useSeo(s: Seo) {
  if (isServer) seoSink.current = s;
  const key = JSON.stringify(s);
  useEffect(() => {
    document.title = fullTitle(s.title);
    meta('name', 'description', s.description);
    // 單檔預覽與 Demo 頁一律 noindex；正式網站的已發布內容才允許索引
    meta('name', 'robots', !pathMode() || !isIndexable(s) ? 'noindex, follow' : 'index, follow, max-image-preview:large');
    meta('property', 'og:title', fullTitle(s.title));
    meta('property', 'og:description', s.description);
    meta('property', 'og:type', s.type === 'Article' ? 'article' : 'website');
    meta('property', 'og:url', canonical(s.path));
    meta('property', 'og:image', s.image ?? OG_IMAGE);
    meta('name', 'twitter:title', fullTitle(s.title));
    meta('name', 'twitter:description', s.description);
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = canonical(s.path);
    let sc = document.getElementById('ld-json');
    if (!sc) { sc = document.createElement('script'); sc.id = 'ld-json'; sc.setAttribute('type', 'application/ld+json'); document.head.appendChild(sc); }
    sc.textContent = JSON.stringify(jsonLd(s));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
