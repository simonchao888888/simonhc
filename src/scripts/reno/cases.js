// 案例卡：按「改造前／施工中／完工後」換照片，同一個鈕再按一次看下一張
for (const v of document.querySelectorAll('.cv')) {
  const box = v.querySelector('.cv-p'), im = box.querySelector('img'), tag = box.querySelector('.k'), sm = box.querySelector('.in'), B = [...v.querySelectorAll('.cv-s button')], say = v.querySelector('.sr'), pos = {};
  B.forEach((b) => { const L = JSON.parse(b.dataset.l), k = b.dataset.k; b.addEventListener('click', () => {
    const same = b.getAttribute('aria-pressed') === 'true'; pos[k] = same ? ((pos[k] || 0) + 1) % L.length : pos[k] || 0; const [id, alt] = L[pos[k]];
    B.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); im.srcset = `/renovation/photos/${id}-640.webp 640w, /renovation/photos/${id}-1280.webp 1280w`; im.src = `/renovation/photos/${id}-1280.webp`; im.onerror = () => { im.onerror = null; im.srcset = ''; im.src = `/renovation/photos/${id}-640.webp`; };
    const name = b.firstChild.textContent; tag.className = `k k-${k}`; tag.textContent = name; sm.hidden = k !== 'after' || pos[k] > 0; say.textContent = `${name}，第 ${pos[k] + 1} 張，共 ${L.length} 張：${alt}`; const n = b.querySelector('small'); n.textContent = L.length > 1 ? `${pos[k] + 1}/${L.length}` : '1';
  }); });
}
