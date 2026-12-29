const K = 'rn-checklist', $ = (i) => document.getElementById(i), box = [...document.querySelectorAll('#ckl [type=checkbox]')];
let saved = []; try { saved = JSON.parse(localStorage.getItem(K) || '[]'); } catch { /* 讀不到就從頭開始 */ }
if (Array.isArray(saved)) box.forEach((b) => { b.checked = saved.includes(b.id); });
const draw = () => { const n = box.filter((b) => b.checked); $('ck-n').textContent = n.length; $('ck-b').style.width = `${(n.length / box.length) * 100}%`; try { localStorage.setItem(K, JSON.stringify(n.map((b) => b.id))); } catch { /* 無痕模式：只留在畫面上 */ } };
box.forEach((b) => b.addEventListener('change', draw)); draw();
$('print').addEventListener('click', () => window.print());
$('ck-reset').addEventListener('click', () => { box.forEach((b) => { b.checked = false; }); draw(); });
$('ck-copy').addEventListener('click', async (e) => { const b = e.currentTarget, L = box.filter((x) => !x.checked).map((x) => `□ ${x.parentElement.querySelector('span').firstChild.textContent}（${x.parentElement.querySelector('small').textContent}）`), t = L.length ? `老屋動工前還沒完成：\n${L.join('\n')}` : '老屋動工前檢查表：20 項都完成了'; try { await navigator.clipboard.writeText(t); b.textContent = '已複製'; setTimeout(() => { b.textContent = '複製還沒完成的'; }, 1800); } catch { const a = $('ctext'); a.hidden = false; a.value = t; a.focus(); a.select(); } });
