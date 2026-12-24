// 預算風險：全站只用這一份判斷（裝修預算頁、工作室、投資活化、首期方案、CSV、提案 PDF）
// 低標、中間值、高標都已含預備金，這裡不再加一次。金額先四捨五入到 0.1 萬再比較，畫面上的數字才會對得起來。
const r1 = (v) => Math.round((v + 1e-9) * 10) / 10, f = (v) => r1(v).toLocaleString('zh-TW', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const RISK = {
  ok: ['預算足夠', '高標也在上限內。'], mid: ['可能超支', '上限落在低標和高標之間，材料或現場狀況變動時可能不夠。'], over: ['預算不足', '連低標都超過上限，需要增加預算或減少項目。'], none: ['還沒有上限', '填入預算上限後，才能判斷會不會超支。'],
};
/** 必要工項沒有單價、沒有數量或被取消納入：沒辦法判斷，另外列出，不併入三色 */
export const pending = (t) => t.rows.filter((r) => r.need && (!r.on || r.blank || (!r.sum && r.qty > 0))).map((r) => r.name);
export function risk(t, limit) {
  const lo = r1(t.lo), mid = r1(t.total), hi = r1(t.hi), cap = Number.isFinite(+limit) ? r1(+limit) : 0, has = cap > 0;
  return { level: !has ? 'none' : hi <= cap ? 'ok' : cap < lo ? 'over' : 'mid', lo, mid, hi, cap, left: r1(cap - mid), over: has ? Math.max(0, r1(hi - cap)) : 0, wait: pending(t) };
}
export const riskName = (k) => RISK[k.level][0];
/** 上限是誰定的：系統建議值會跟著格局與屋況更新，使用者填過的不會自動改 */
export const capFrom = (b) => (b.limAuto ? '系統建議值' : '你設定的上限');
/** [名稱, 金額文字]，畫面、CSV 與 PDF 共用 */
export const riskRows = (k) => [['低標', f(k.lo)], ['中間值', f(k.mid)], ['高標', f(k.hi)], ...(k.level === 'none' ? [] : [[k.left < 0 ? '中間值超出' : '中間值餘額', f(Math.abs(k.left))], ['高標潛在超支', f(k.over)]])];
const MARK = { ok: 'M5 12l5 5 9-10', mid: 'M12 6v8M12 18v.5', over: 'M6 6l12 12M18 6 6 18', none: 'M6 12h12' };
export function riskHTML(k, { small = 0, from = '' } = {}) {
  const top = Math.max(k.hi, k.cap) * 1.06 || 1, x = (v) => Math.min(100, Math.max(0, v / top * 100)).toFixed(1);
  return `<div class="rk ${k.level}" data-risk="${k.level}"><p class="rkh"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${MARK[k.level]}"/></svg></i><b>${RISK[k.level][0]}</b>${from ? `<small>上限 ${f(k.cap)} 萬，${from}</small>` : ''}</p>${small ? '' : `<p>${RISK[k.level][1]}</p>`}${k.level === 'none' ? '' : `<div class="rkb" aria-hidden="true"><i style="left:${x(k.lo)}%;width:${(x(k.hi) - x(k.lo)).toFixed(1)}%"></i><b style="left:${x(k.mid)}%"></b><u style="left:${x(k.cap)}%"><span>上限</span></u></div>`}<dl>${riskRows(k).map(([n, v]) => `<div><dt>${n}</dt><dd>${v} 萬</dd></div>`).join('')}</dl></div>${k.wait.length ? `<div class="rk wait" data-risk="wait"><p class="rkh"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 18v.5"/></svg></i><b>必要工程待確認</b></p><p>${k.wait.join('、')}沒有單價或沒有納入，上面的顏色只看已計入的項目。</p></div>` : ''}`;
}
