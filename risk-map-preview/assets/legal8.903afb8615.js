/* 司法實證列表：依爭點、法院、年份與關鍵字篩選，條件寫在網址裡。沒有 JavaScript 時直接看到全部。 */
(function () {
  const D = document, RM = window.RM, L = D.getElementById('lgL'); if (!L) return; const cs = [...L.children], q = D.getElementById('lgQ'), ss = [...D.querySelectorAll('[data-l]')], p0 = new URLSearchParams(location.search), nz = RM.nz;
  const K = { t: 'topic', c: 'court', y: 'year' }; ss.forEach(s => { const v = p0.get(K[s.dataset.l]); if (v && [...s.options].some(o => o.value === v || o.textContent === v)) s.value = v; }); if (p0.get('q')) q.value = p0.get('q').slice(0, 40);
  const run = () => { const w = nz(q.value), f = {}; ss.forEach(s => f[s.dataset.l] = s.value); let n = 0; cs.forEach(c => { const ok = (!w || nz(c.dataset.q).includes(w)) && (!f.t || c.dataset.t.split('|').includes(f.t)) && (!f.c || c.dataset.c === f.c) && (!f.y || c.dataset.y === f.y); c.hidden = !ok; n += ok; });
    D.getElementById('lgN').textContent = n + ' 件' + (n < cs.length ? '符合條件' : ''); D.getElementById('lg0').hidden = n > 0; const p = new URLSearchParams(); if (q.value.trim()) p.set('q', q.value.trim()); ss.forEach(s => s.value && p.set(K[s.dataset.l], s.value)); try { history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '')); } catch (e) { } };
  let tm; q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(run, 140); }); ss.forEach(s => s.addEventListener('change', run)); run();
})();
