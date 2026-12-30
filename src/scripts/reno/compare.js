// 前後對照（.cmp 一條分界）與前中後拼圖（.tri 兩條分界）。鍵盤用原生 range；滑鼠與觸控由外框處理，按照片任何位置都能拖（iPhone 的原生 range 只有按到把手才會動）
for (const c of document.querySelectorAll('.cmp,.tri')) {
  const R = [...c.querySelectorAll('input')], two = R.length > 1, V = two ? ['--a', '--b'] : ['--p'], GAP = 8;
  const sync = (i) => { const r = R[i]; if (two) { const o = +R[1 - i].value; if (i === 0 && r.value > o - GAP) r.value = o - GAP; if (i === 1 && r.value < o + GAP) r.value = o + GAP; } c.style.setProperty(V[i], r.value + '%'); r.setAttribute('aria-valuetext', two ? `${r.value}%` : `顯示${r.dataset.l || '改造前'} ${r.value}%`); if (two) { const a = +R[0].value, b = +R[1].value, w = c.clientWidth / 100; c.classList.toggle('n1', a * w < 66); c.classList.toggle('n2', (b - a) * w < 66); c.classList.toggle('n3', (100 - b) * w < 66); } };
  R.forEach((r, i) => r.addEventListener('input', () => sync(i))); if (two) sync(0);
  let on = 0, x0 = 0, k = 0; // on：0 沒有動作，1 觸控剛按下（還不知道是拖曳還是要捲動頁面），2 拖曳中；k：正在拖哪一條
  const pct = (e) => { const b = c.getBoundingClientRect(); return Math.min(100, Math.max(0, ((e.clientX - b.left) / b.width) * 100)); };
  const at = (e) => { R[k].value = String(Math.round(pct(e))); sync(k); }, near = (e) => { k = two && Math.abs(pct(e) - R[1].value) < Math.abs(pct(e) - R[0].value) ? 1 : 0; };
  const drag = (e) => { on = 2; c.classList.add('used'); try { c.setPointerCapture(e.pointerId); } catch { /* 沒有也能拖 */ } at(e); };
  c.addEventListener('pointerdown', (e) => { if (e.button) return; x0 = e.clientX; near(e); if (e.pointerType === 'touch') on = 1; else { e.preventDefault(); drag(e); } });
  c.addEventListener('pointermove', (e) => { if (on === 1 && Math.abs(e.clientX - x0) > 6) drag(e); else if (on === 2) at(e); });
  c.addEventListener('pointerup', (e) => { if (on === 1) { c.classList.add('used'); at(e); } on = 0; });
  c.addEventListener('pointercancel', () => { on = 0; });
  c.addEventListener('lostpointercapture', (e) => { if (e.target === c) on = 0; }); // 觸控一開始由照片接手，換手時也會發這個事件，不能當成放開
}
