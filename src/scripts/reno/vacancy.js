import { VACANT, vacancy, yuan } from '../../lib/reno-calc.mjs';
const f = document.getElementById('vac'), $ = (i) => document.getElementById('v-' + i);
f.addEventListener('submit', (e) => e.preventDefault());
f.addEventListener('input', () => { const r = vacancy(Object.fromEntries(Object.keys(VACANT).map((k) => [k, f.elements[k].value])));
  for (const [k, q] of Object.entries(VACANT)) { const v = f.elements[k].value; f.elements[k].setAttribute('aria-invalid', String(v === '' || +v < q.min || +v > q.max)); }
  for (const k of ['total', 'lost', 'paid']) $(k).textContent = r ? yuan(r[k]) : '—'; $('b1').style.flexGrow = r ? r.lost : 0; $('b2').style.flexGrow = r ? r.paid : 0; });
