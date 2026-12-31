import { FIELDS, DEFAULTS, parse, compute, yuan, wan, years } from '../../lib/reno-calc.mjs';
import { track } from './common.js';
const $ = (i) => document.getElementById(i), form = $('calc'), keys = Object.keys(FIELDS), inp = (k) => form.elements[k];
const OUT = { base: (r) => yuan(r.base), after: (r) => yuan(r.after), gain: (r) => yuan(r.gain), payback: (r) => years(r.payback), saleGap: (r) => wan(r.saleGap), saleNet: (r) => wan(r.saleNet), breakEven: (r) => wan(r.breakEvenSale), sgain: (r) => yuan(r.stress.gain), spayback: (r) => years(r.stress.payback), ssale: (r) => wan(r.stress.saleNet) };
let last = null, vals = null, timer;
function draw() {
  const { errors, v } = parse(Object.fromEntries(keys.map((k) => [k, inp(k).validity.badInput ? 'x' : inp(k).value]))), bad = Object.keys(errors).length;
  for (const k of keys) { $('e-' + k).textContent = errors[k] || ''; inp(k).setAttribute('aria-invalid', String(!!errors[k])); }
  last = bad ? null : compute(v); vals = v;
  for (const [k, f] of Object.entries(OUT)) $('o-' + k).textContent = last ? f(last) : '—';
  $('m-gain').textContent = $('o-gain').textContent; $('m-payback').textContent = $('o-payback').textContent;
  const m = last ? Math.max(last.base, last.after, 1) : 1; $('b-base').style.width = last ? `${(last.base / m) * 100}%` : '0'; $('b-after').style.width = last ? `${(last.after / m) * 100}%` : '0';
  if (last) $('o-sd').textContent = `租金少 ${v.rentDrop}%、預算多 ${v.costUp}%、售價少 ${v.saleDrop}%、多拖 ${v.delay} 個月${v.loan ? `、利率多 ${v.rateUp}%` : ''}`;
  $('o-skip').textContent = !last ? '有欄位還沒填好，填完才會計算。' : last.skipped.length ? `未計：${last.skipped.join('、')}。` : '選填成本都已計入。';
  $('print').disabled = $('copy').disabled = !last;
  clearTimeout(timer); timer = setTimeout(() => { $('live').textContent = last ? `翻新出租每年多收 ${yuan(last.gain)}，簡易回收 ${years(last.payback)}，翻新出售扣完成本多出 ${wan(last.saleNet)}` : '有欄位還沒填好'; if (last && form.dataset.touched) track('assessment_complete'); }, 900);
}
const text = () => ['Simon 老屋價值再造｜收益試算', '', ...keys.map((k) => `${FIELDS[k].label}：${vals[k] === null ? '未計' : vals[k].toLocaleString('en-US') + ' ' + FIELDS[k].unit}`), '', `維持現況每年實收：${yuan(last.base)}`, `翻新出租每年實收：${yuan(last.after)}`, `每年多收：${yuan(last.gain)}`, `簡易回收：${years(last.payback)}`, `翻新出售比現在賣多出：${wan(last.saleGap)}`, `再扣等待期間成本：${wan(last.saleNet)}`, `壞情況（${$('o-sd').textContent}）：簡易回收 ${years(last.stress.payback)}，出售多出 ${wan(last.stress.saleNet)}`, '', '依自行輸入的數字計算，不是估價，也不保證結果。'].join('\n');
form.addEventListener('submit', (e) => e.preventDefault());
form.addEventListener('input', () => { if (!form.dataset.touched) { form.dataset.touched = '1'; track('assessment_start'); } draw(); });
$('reset').addEventListener('click', () => { for (const k of keys) inp(k).value = DEFAULTS[k] ?? ''; draw(); });
$('clear').addEventListener('click', () => { for (const k of keys) if (!['rentDrop', 'costUp', 'saleDrop', 'delay', 'rateUp', 'capRate', 'sellTime'].includes(k)) inp(k).value = ''; draw(); inp('value').focus(); });
$('print').addEventListener('click', () => { track('report_save'); window.print(); });
$('copy').addEventListener('click', async (e) => { const b = e.currentTarget, t = text(); try { await navigator.clipboard.writeText(t); b.textContent = '已複製'; setTimeout(() => { b.textContent = '複製文字摘要'; }, 1800); } catch { const a = $('ctext'); a.hidden = false; a.value = t; a.focus(); a.select(); } });
draw();
