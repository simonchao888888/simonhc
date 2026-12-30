// 案例卡的照片：三個鈕跳到「改造前／施工中／完工後」，左右箭頭或手指滑動依施工順序一張一張看。
// 圖片網址沿用畫面上那張的資料夾，不寫死路徑（預覽版的圖放在別的資料夾）。新照片載好才換上，載不到就留著原本那張。
for (const v of document.querySelectorAll('.cv')) {
  const box = v.querySelector('.cv-p'), im = box.querySelector('.cv-a>img'), tag = box.querySelector('.k'), sm = box.querySelector('.in'), B = [...v.querySelectorAll('.cv-s button')], N = [...box.querySelectorAll('.cv-n')], say = v.querySelector('.sr');
  const dir = im.getAttribute('src').replace(/[^/]*$/, ''), at = (id, w) => `${dir}${id}-${w}.webp`;
  const A = B.flatMap((b) => { const L = JSON.parse(b.dataset.l); return L.map(([id, alt], i) => ({ id, alt, b, k: b.dataset.k, i, n: L.length })); }), first = (b) => A.findIndex((p) => p.b === b);
  let cur = first(B[B.length - 1]), want = cur;
  const set = (o, p) => { o.sizes = im.sizes; o.srcset = `${at(p.id, 640)} 640w, ${at(p.id, 1280)} 1280w`; o.src = at(p.id, 1280); };
  const load = (p) => { const o = new Image(); set(o, p); return o.decode(); };
  const mark = (p) => { B.forEach((b) => { const on = b === p.b, n = b.querySelector('small'), len = A.filter((q) => q.b === b).length; b.setAttribute('aria-pressed', String(on)); n.textContent = on && len > 1 ? `${p.i + 1}/${len}` : String(len); }); };
  const go = async (n) => {
    want = (n + A.length) % A.length; const me = want, p = A[me], name = p.b.firstChild.textContent; mark(p); box.classList.add('wait');
    try { await load(p); } catch { if (me === want) { want = cur; mark(A[cur]); box.classList.remove('wait'); say.textContent = '這張照片暫時載不到，請再試一次。'; } return; }
    if (me !== want) return; // 連按時只換最後一張
    cur = me; set(im, p); tag.className = `k k-${p.k}`; tag.textContent = name; sm.hidden = p.k !== 'after' || p.i > 0; box.classList.remove('wait'); say.textContent = `${name}，第 ${p.i + 1} 張，共 ${p.n} 張：${p.alt}`;
    for (const d of [1, -1]) load(A[(cur + d + A.length) % A.length]).catch(() => {}); // 先抓前後各一張，下一次按就馬上換
  };
  mark(A[cur]); B.forEach((b) => b.addEventListener('click', () => go(first(b))));
  N.forEach((b) => { b.hidden = A.length < 2; b.addEventListener('click', () => go(want + Number(b.dataset.d))); });
  let x = null, y = 0, moved = false; // 左右滑換照片；上下滑照常捲動頁面
  box.addEventListener('touchstart', (e) => { x = e.touches.length === 1 ? e.touches[0].clientX : null; y = e.touches[0].clientY; moved = false; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (x === null) return; const t = e.changedTouches[0], dx = t.clientX - x; x = null; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(t.clientY - y) * 1.5) { moved = true; go(want + (dx < 0 ? 1 : -1)); } });
  box.addEventListener('click', (e) => { if (moved && !e.target.closest('.cv-n')) e.preventDefault(); moved = false; });
}
