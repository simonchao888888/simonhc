/* V7 共用互動：頁籤（統計中心四大主題）、選單點選後收合。頁籤狀態寫在網址 #hash，可分享；舊的 #g-a 等錨點會自動切到對應頁籤。 */
(function () {
  document.querySelectorAll('[data-tabs]').forEach(tl => {
    const tabs = [...tl.querySelectorAll('[role=tab]')], panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
    const show = (i, push) => {
      tabs.forEach((t, j) => { const on = i === j; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (panels[j]) panels[j].hidden = !on; });
      if (push) try { history.replaceState(null, '', '#' + panels[i].id); } catch (e) { }
      dispatchEvent(new Event('resize'));
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(i, true));
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
        e.preventDefault(); const n = (i + d + tabs.length) % tabs.length; tabs[n].focus(); show(n, true);
      });
    });
    const pick = () => {
      const h = decodeURIComponent(location.hash.slice(1)); if (!h) return show(0);
      const el = document.getElementById(h); const i = panels.findIndex(p => p && (p.id === h || (el && p.contains(el))));
      show(i < 0 ? 0 : i); if (el && i >= 0 && el !== panels[i]) setTimeout(() => el.scrollIntoView(), 50);
    };
    pick(); addEventListener('hashchange', pick);
  });
  const dr = document.getElementById('drawer'), mb = document.getElementById('menuBtn');
  dr && dr.addEventListener('click', e => { if (e.target.closest('a') && dr.hasAttribute('open') && mb) mb.click(); });
})();
