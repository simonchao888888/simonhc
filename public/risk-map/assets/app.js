/* 共用：主題、選單、提示框、資料讀取工具 */
(function () {
  const RM = window.RM || (window.RM = { base: './', idx: '', v: '' });
  RM.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  RM.fmt = n => (typeof n === 'number' ? n.toLocaleString('zh-TW') : (n ?? '—'));
  RM.link = (p, q) => RM.base + p + (p === '' || p.endsWith('/') ? RM.idx : '') + (q ? '?' + q : '');
  const cache = {};
  RM.json = name => cache[name] || (cache[name] = fetch(RM.base + 'data/' + name + '?v=' + RM.v).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); }));
  RM.geo = name => cache['g' + name] || (cache['g' + name] = fetch(RM.base + 'geo/' + name + '?v=' + RM.v).then(r => r.json()));
  RM.TYPE = { fire: '致死火災', co: '一氧化碳中毒', gas: '瓦斯氣爆', homicide: '刑事命案', suicide: '自殺相關', other: '其他非自然死亡', disclosed: '交易揭露的非自然死亡' };
  RM.LV = { A: 'A 官方紀錄', B: 'B 多方查證', C: 'C 單一來源' };
  RM.VIEW = { residential: '已確認住宅相關', unknown_use: '建物用途不明', non_residential: '非住宅／公共空間／戶外' };
  RM.REL = { confirmed: '住宅（已確認）', likely: '可能涉及住宅', unknown: '建物用途不明', not_residential: '非住宅／戶外' };
  RM.SRC = { official: '官方紀錄', news: '新聞查證', 'official+news': '官方＋新聞', registry: '實價登錄備註' };
  RM.copy = async (text, btn) => {
    const old = btn && btn.innerHTML;
    try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = '已複製連結'; }
    catch (e) { window.prompt('請複製這個連結：', text); }
    if (btn) setTimeout(() => { btn.innerHTML = old; }, 2200);
  };
  // 主題
  const root = document.documentElement, tb = document.getElementById('themeBtn');
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const paint = () => { if (tb) { tb.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${isDark() ? 'sun' : 'moon'}"/></svg>`; tb.setAttribute('aria-pressed', isDark()); } };
  paint();
  tb && tb.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('rm-theme', root.dataset.theme); } catch (e) { }
    paint(); document.dispatchEvent(new CustomEvent('rm-theme'));
  });
  // 手機選單
  const mb = document.getElementById('menuBtn'), dr = document.getElementById('drawer');
  mb && mb.addEventListener('click', () => {
    const open = !dr.hasAttribute('open'); open ? dr.setAttribute('open', '') : dr.removeAttribute('open');
    mb.setAttribute('aria-expanded', open); mb.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${open ? 'x' : 'menu'}"/></svg>`;
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dr && dr.hasAttribute('open')) mb.click(); });
  // 提示框與分色地圖點擊
  const tip = document.getElementById('tip');
  RM.tip = (txt, x, y) => { if (!tip) return; if (!txt) { tip.style.display = 'none'; return; } tip.textContent = txt; tip.style.display = 'block'; tip.style.left = Math.min(x + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = (y + 14) + 'px'; };
  document.addEventListener('mousemove', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) RM.tip(t.dataset.tip, e.clientX, e.clientY); else if (tip && tip.style.display === 'block' && !e.target.closest('.maplibregl-canvas')) RM.tip(''); });
  document.addEventListener('focusin', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t) { const r = t.getBoundingClientRect(); RM.tip(t.dataset.tip, r.left + r.width / 2, r.top + r.height / 2); } });
  document.addEventListener('focusout', () => RM.tip(''));
  document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-href]'); if (t) location.href = t.dataset.href; });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.href) { e.preventDefault(); location.href = e.target.dataset.href; } });
})();
