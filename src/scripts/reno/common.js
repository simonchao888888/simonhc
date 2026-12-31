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
  document.addEventListener('click', (e) => { const a = e.target.closest?.('[data-ev]'); if (a && ['consult_click', 'line_click', 'cta_check', 'cta_cases', 'guide_pdf'].includes(a.dataset.ev)) track(a.dataset.ev); });
  // 圖片載不到時，換成一塊寫明內容的底色，不留破圖。先綁事件，再補檢查已經失敗的
  const dead = (i) => { if (i.tagName !== 'IMG' || i.dataset.dead || !i.closest('main')) return; i.dataset.dead = '1'; const s = document.createElement('span'); s.className = 'noimg'; s.textContent = i.alt ? `照片暫時載不出來：${i.alt}` : '照片暫時載不出來'; if (!i.alt) s.setAttribute('aria-hidden', 'true'); i.classList.add('gone'); i.after(s); };
  document.addEventListener('error', (e) => { if (e.target instanceof HTMLImageElement) dead(e.target); }, true);
  document.addEventListener('load', (e) => { const i = e.target; if (i instanceof HTMLImageElement && i.dataset.dead) { delete i.dataset.dead; i.classList.remove('gone'); if (i.nextElementSibling?.className === 'noimg') i.nextElementSibling.remove(); } }, true);
  for (const i of document.images) if (i.complete && i.currentSrc && !i.naturalWidth) dead(i);
  const v = document.querySelector('[data-view]'); if (v) { const go = () => setTimeout(() => track(v.dataset.view), 1200); if (document.readyState === 'complete') go(); else window.addEventListener('load', go); } // 等畫面出來再送，不搶頻寬
  // 首屏自己的按鈕還看得到時，手機下方的按鈕列先收起來，不重複、也不擋圖
  const cta = document.getElementById('hero-cta'), dock = document.querySelector('.dock'); if (cta && dock && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => dock.classList.toggle('off', e.isIntersecting)).observe(cta);
}
