// Hash router。路徑 /games/baccarat 以 #games--baccarat 表示（只用字母、數字、連字號），
// 可在任何靜態主機與 Claude Artifact 中運作；正式部署時可改為 History API。
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';

export const toHash = (path: string) => (path === '/' ? '' : '#' + path.replace(/^\//, '').split('/').join('--'));
export const fromHash = (hash: string) => '/' + hash.replace(/^#/, '').split('--').filter(Boolean).join('/');

export function navigate(path: string) {
  const h = toHash(path);
  if (h === '' ) {
    if (location.hash) { history.pushState(null, '', location.pathname + location.search); window.dispatchEvent(new HashChangeEvent('hashchange')); }
  } else if (location.hash !== h) location.hash = h;
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

export function usePath() {
  const [path, setPath] = useState(() => fromHash(location.hash));
  useEffect(() => {
    const on = () => { setPath(fromHash(location.hash)); window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); };
    window.addEventListener('hashchange', on);
    window.addEventListener('popstate', on);
    return () => { window.removeEventListener('hashchange', on); window.removeEventListener('popstate', on); };
  }, []);
  return path;
}

export function Link({ to, children, className = '', onClick, ariaLabel }: { to: string; children: ReactNode; className?: string; onClick?: () => void; ariaLabel?: string }) {
  const href = toHash(to) || '#';
  return (
    <a href={href} aria-label={ariaLabel} className={className} onClick={(e: MouseEvent) => {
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
export interface Seo { title: string; description: string; path: string; type?: 'Article' | 'Course' | 'WebPage' | 'Dataset'; noindex?: boolean; modified?: string; breadcrumb?: { name: string; path: string }[] }
const SITE = 'https://odds-insight.example';
function meta(attr: 'name' | 'property', key: string, val: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.content = val;
}
export function useSeo(s: Seo) {
  useEffect(() => {
    document.title = `${s.title}｜勝算研究室 ODDS INSIGHT`;
    meta('name', 'description', s.description);
    meta('name', 'robots', 'noindex, nofollow'); // Demo 階段全站 noindex，正式上線前再檢查
    meta('property', 'og:title', s.title);
    meta('property', 'og:description', s.description);
    meta('property', 'og:type', s.type === 'Article' ? 'article' : 'website');
    meta('property', 'og:url', SITE + s.path);
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = SITE + s.path;
    const ld: Record<string, unknown>[] = [{
      '@context': 'https://schema.org', '@type': s.type ?? 'WebPage', name: s.title, headline: s.title, description: s.description,
      url: SITE + s.path, inLanguage: 'zh-Hant-TW', dateModified: s.modified ?? '2026-12-09',
      author: { '@type': 'Organization', name: '勝算研究室 ODDS INSIGHT' }, publisher: { '@type': 'Organization', name: '勝算研究室 ODDS INSIGHT' },
      ...(s.type === 'Course' ? { provider: { '@type': 'Organization', name: '勝算研究室 ODDS INSIGHT' } } : {}),
    }];
    if (s.breadcrumb?.length) ld.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: s.breadcrumb.map((b, i) => ({ '@type': 'ListItem', position: i + 1, name: b.name, item: SITE + b.path })) });
    let sc = document.getElementById('ld-json');
    if (!sc) { sc = document.createElement('script'); sc.id = 'ld-json'; sc.setAttribute('type', 'application/ld+json'); document.head.appendChild(sc); }
    sc.textContent = JSON.stringify(ld);
  }, [s.title, s.description, s.path, s.type, s.modified, s.breadcrumb]);
}
