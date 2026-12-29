// 選單與匿名事件。事件只送名稱與來源分類；開關關閉、沒有 API，或瀏覽器開啟「不要追蹤」時不送。
const D = document.body.dataset;
export const API = D.api || '';
export const source = () => { const q = new URLSearchParams(location.search), u = q.get('utm_source') || ''; let h = ''; try { h = document.referrer ? new URL(document.referrer).hostname : ''; } catch { /* 無來源 */ } const a = (u || h).toLowerCase();
  return { source: u.slice(0, 40), medium: (q.get('utm_medium') || '').slice(0, 40), campaign: (q.get('utm_campaign') || '').slice(0, 60), channel: /facebook|^fb/.test(a) ? 'facebook' : /instagram|^ig$/.test(a) ? 'instagram' : /line\.me|^line$/.test(a) ? 'line' : /google/.test(a) ? 'google_organic' : /simonhc/.test(a) ? 'simonhc' : a ? 'other' : 'direct' }; };
const sent = new Set();
export function track(e) { if (!API || D.events !== '1' || sent.has(e) || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return; sent.add(e); fetch(`${API}/api/renovation/event`, { method: 'POST', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ e, ch: source().channel }) }).catch(() => {}); }
if (!window.__rn) { window.__rn = 1;
  const b = document.querySelector('.menu'), n = document.getElementById('nav');
  if (b && n) { const set = (o) => { b.setAttribute('aria-expanded', String(o)); n.classList.toggle('open', o); }; b.addEventListener('click', () => set(b.getAttribute('aria-expanded') !== 'true')); document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && n.classList.contains('open')) { set(false); b.focus(); } }); document.addEventListener('click', (e) => { if (!n.contains(e.target) && e.target !== b) set(false); }); }
  document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-ev]'); if (a?.dataset.ev === 'consult_click') track('consult_click'); });
  const v = document.querySelector('[data-view]'); if (v) track(v.dataset.view);
  // 首屏自己的按鈕還看得到時，手機下方的按鈕列先收起來，不重複、也不擋圖
  const cta = document.getElementById('hero-cta'), dock = document.querySelector('.dock'); if (cta && dock && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => dock.classList.toggle('off', e.isIntersecting)).observe(cta);
}
