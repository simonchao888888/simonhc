// 試算工具介面：所有運算在瀏覽器本機完成，不會把輸入的財務資料傳到伺服器
import * as C from './fincalc.js';

const root = document.querySelector('[data-tool]');
const slug = root?.dataset.tool;
const form = root?.querySelector('form');
const out = root?.querySelector('.result');
const $ = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d; };
const yuan = (x) => `${C.fmt(x)} 元`;
const pct = (x, d = 2) => (x == null ? '—' : `${C.fmt(x, d)}%`);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dl = (rows) => `<dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;

function bars(title, items, unit) {
  const max = Math.max(...items.map((i) => Math.abs(i[1])), 1);
  return `<figure class="chartbox"><strong>${esc(title)}</strong>${items.map(([k, v]) => `
    <div style="display:grid;grid-template-columns:120px 1fr auto;gap:8px;align-items:center;margin:6px 0;font-size:.9rem">
      <span>${esc(k)}</span><span style="background:#E8EEF7;border-radius:4px;height:14px;display:block"><span style="display:block;height:14px;border-radius:4px;background:#2457A6;width:${(Math.abs(v) / max) * 100}%"></span></span><span>${C.fmt(v)} ${unit}</span>
    </div>`).join('')}</figure>`;
}

const R = {
  mortgage(v) {
    const a = C.amortize({ principal: v.principal, rate: v.rate, years: v.years, graceMonths: v.graceMonths, method: v.method });
    const yearly = [];
    for (let y = 0; y < a.months / 12; y++) {
      const rs = a.rows.slice(y * 12, y * 12 + 12);
      yearly.push([y + 1, rs.reduce((s, x) => s + x.payment, 0), rs.reduce((s, x) => s + x.interest, 0), rs.reduce((s, x) => s + x.principal, 0), rs.at(-1).balance]);
    }
    return `<div class="big">${yuan(a.firstPayment)}<small style="font-size:.9rem;color:#5A6675"> ／ 第 1 期月付</small></div>` + dl([
      ['寬限期後月付', yuan(a.paymentAfterGrace)], ['最高月付', yuan(a.maxPayment)], ['總利息', yuan(a.totalInterest)], ['總還款', yuan(a.totalPaid)], ['期數', `${a.months} 期`],
    ]) + `<details style="margin-top:12px"><summary>逐年攤還表（${yearly.length} 年）</summary><div class="tablewrap"><table><thead><tr><th>年</th><th class="num">當年繳款</th><th class="num">利息</th><th class="num">本金</th><th class="num">年底餘額</th></tr></thead><tbody>${yearly.map((r) => `<tr><td>${r[0]}</td>${r.slice(1).map((x) => `<td class="num">${C.fmt(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
  },
  'loan-cost'(v) {
    const a = C.loanCost({ principal: v.principal, rate: v.rateA, years: v.years, upfrontFees: v.feeA, monthlyFee: v.mfeeA });
    const b = C.loanCost({ principal: v.principal, rate: v.rateB, years: v.years, upfrontFees: v.feeB, monthlyFee: v.mfeeB });
    const lower = a.totalCost === b.totalCost ? '兩方案總成本相同' : `方案 ${a.totalCost < b.totalCost ? 'A' : 'B'} 總成本較低，差 ${yuan(Math.abs(a.totalCost - b.totalCost))}`;
    const row = (k, f) => `<tr><td>${k}</td><td class="num">${f(a)}</td><td class="num">${f(b)}</td></tr>`;
    return `<div class="big" style="font-size:1.3rem">${lower}</div><div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>項目</th><th class="num">方案 A</th><th class="num">方案 B</th></tr></thead><tbody>
      ${row('實拿金額', (x) => C.fmt(x.netReceived))}${row('每月付款', (x) => C.fmt(x.monthlyPayment))}${row('總利息', (x) => C.fmt(x.totalInterest))}${row('總費用', (x) => C.fmt(x.totalFees))}${row('總成本（利息＋費用）', (x) => C.fmt(x.totalCost))}${row('總費用年百分率（估算）', (x) => pct(x.apr))}
    </tbody></table></div>` + bars('總成本比較', [['方案 A', a.totalCost], ['方案 B', b.totalCost]], '元');
  },
  pledge(v) {
    const p = C.pledge(v);
    const status = p.belowLiquidation ? '<span class="badge red">已低於處分門檻</span>' : p.belowCall ? '<span class="badge yellow">已低於追繳門檻</span>' : '<span class="badge green">高於追繳門檻</span>';
    return `<div class="big">${pct(p.ratio, 1)}</div><p>${status}</p>` + dl([
      ['擔保品再跌多少會被追繳', pct(p.dropToCall, 1)], ['擔保品再跌多少會達處分門檻', pct(p.dropToLiquidation, 1)],
      ['回到追繳門檻須償還', p.repayToRestore > 0 ? yuan(p.repayToRestore) : '不需要'],
    ]) + bars('維持率 vs 門檻', [['目前維持率', p.ratio], ['追繳門檻', v.callRatio], ['處分門檻', v.liquidationRatio]], '%');
  },
  cashflow(v) {
    const c = C.cashflow(v);
    const tone = c.net < 0 ? 'red' : c.savingsRate < 10 ? 'yellow' : 'green';
    return `<div class="big">${yuan(c.net)}<small style="font-size:.9rem;color:#5A6675"> ／ 每月結餘</small></div><p><span class="badge ${tone}">${c.net < 0 ? '入不敷出' : c.savingsRate < 10 ? '安全邊際偏低' : '有正向結餘'}</span></p>` + dl([
      ['儲蓄率', pct(c.savingsRate, 1)], ['還款占收入比', pct(c.debtRatio, 1)], ['存款可支應月數（無收入時）', c.emergencyMonths == null ? '—' : `${C.fmt(c.emergencyMonths, 1)} 個月`],
    ]) + bars('每月金流', [['收入', v.income], ['固定支出', v.fixed], ['變動支出', v.variable], ['還款', v.debt]], '元');
  },
  grace(v) {
    const g = C.grace(v);
    return `<div class="big">+${yuan(g.paymentJump)}<small style="font-size:.9rem;color:#5A6675"> ／ 寬限期結束後月付增加</small></div>` + dl([
      ['寬限期內月付（只繳息）', yuan(g.graceInterestOnly)], ['寬限期後月付', yuan(g.afterGracePayment)], ['不用寬限期的月付', yuan(g.normalPayment)],
      ['使用寬限期多付的總利息', yuan(g.extraInterest)],
    ]) + bars('月付比較', [['寬限期內', g.graceInterestOnly], ['寬限期後', g.afterGracePayment], ['無寬限期', g.normalPayment]], '元');
  },
  compound(v) {
    const c = C.compound(v);
    const step = Math.max(1, Math.ceil(c.series.length / 10));
    return `<div class="big">${yuan(c.futureValue)}</div>` + dl([
      ['累計投入', yuan(c.contributed)], ['假設報酬', yuan(c.gain)], ['等效年利率', pct(c.effectiveAnnualRate, 3)],
    ]) + bars('各年度終值', c.series.map((x, i) => [`第 ${i + 1} 年`, x]).filter((_, i) => (i + 1) % step === 0 || i === c.series.length - 1), '元');
  },
  inflation(v) {
    const i = C.inflation(v);
    return `<div class="big">${yuan(i.realValue)}</div><p>${C.fmt(v.years)} 年後的購買力（以今天的物價計）</p>` + dl([
      ['購買力下降', pct(i.lossPct, 1)], [`要維持相同購買力，${C.fmt(v.years)} 年後需要`, yuan(i.neededNominal)],
    ]);
  },
  'rate-stress'(v) {
    const s = C.rateStress({ principal: v.principal, rate: v.rate, years: v.years, income: v.income });
    return `<div class="big">${yuan(s.base)}<small style="font-size:.9rem;color:#5A6675"> ／ 目前月付</small></div><div class="tablewrap" style="margin-top:10px"><table><thead><tr><th>情境</th><th class="num">利率</th><th class="num">月付</th><th class="num">增加</th><th class="num">占收入</th></tr></thead><tbody>${s.rows.map((r) => `<tr><td>${r.shock ? `+${r.shock}%` : '目前'}</td><td class="num">${pct(r.rate)}</td><td class="num">${C.fmt(r.payment)}</td><td class="num">${C.fmt(r.diff)}</td><td class="num">${pct(r.burden, 1)}</td></tr>`).join('')}</tbody></table></div>`
      + bars('月付變化', s.rows.map((r) => [r.shock ? `+${r.shock}%` : '目前', r.payment]), '元');
  },
  pawn(v) {
    const p = C.pawn(v);
    return `<div class="big">${yuan(p.redeem)}<small style="font-size:.9rem;color:#5A6675"> ／ 取贖時應付（本金＋利息＋倉棧費）</small></div>` + dl([
      ['計息月數（第 19 條）', `${C.fmt(p.billedMonths, 1)} 個月`], ['利息', yuan(p.interest)], ['倉棧費', yuan(p.storage)], ['成本合計', yuan(p.total)],
      ['換算單利年化成本', pct(p.simpleAnnualPct, 1)],
    ]) + (p.note ? `<p class="notice" style="border-left:4px solid #C99A1E">${esc(p.note)}</p>` : '') + `<p class="hint">短期借款的「年化成本」會因為按月計息與倉棧費而明顯高於揭示年利率；這是正常的數學結果，不代表業者違法。</p>`;
  },
  'car-flat'(v) {
    const c = C.flatVsAmortized(v);
    return `<div class="big">${pct(c.effectiveAnnualPct)}<small style="font-size:.9rem;color:#5A6675"> ／ 平息換算的實際年利率（年化複利）</small></div>` + dl([
      ['平息月付', yuan(c.payment)], ['平息總利息', yuan(c.totalInterest)], ['同利率本息攤還月付', yuan(c.amortizedPayment)], ['同利率本息攤還總利息', yuan(c.amortizedInterest)],
    ]) + bars('總利息比較', [['平息', c.totalInterest], ['本息攤還', c.amortizedInterest]], '元');
  },
  hui(v) {
    const h = C.hui(v);
    const show = h.flows.map((f, i) => [`第 ${i + 1} 期`, f]);
    return `<div class="big">${h.annualPct == null ? '—' : pct(h.annualPct)}<small style="font-size:.9rem;color:#5A6675"> ／ 年化（${esc(h.meaning)}）</small></div>` + dl([
      ['角色', esc(h.role)], ['累計繳出', yuan(h.paid)], ['累計收到', yuan(h.received)], ['淨額', yuan(h.net)], ['最大風險暴露（倒會時可能損失）', yuan(h.maxExposure)],
    ]) + `<details style="margin-top:12px"><summary>逐期現金流（正數＝收到、負數＝繳出）</summary><div class="tablewrap"><table><thead><tr><th>期別</th><th class="num">金額</th></tr></thead><tbody>${show.map(([k, f]) => `<tr><td>${k}</td><td class="num">${C.fmt(f)}</td></tr>`).join('')}</tbody></table></div></details>`
      + `<p class="hint">合會不是存款、沒有存款保險，也不保本；倒會時依民法第 709 條之 9 處理，實際能拿回多少取決於會首與已得標會員是否繼續給付。</p>`;
  },
  'private-loan'(v) {
    const p = C.privateLoan(v);
    return `<div class="big">${pct(p.effectiveAnnualPct)}<small style="font-size:.9rem;color:#5A6675"> ／ 實際年化成本</small></div>` + dl([
      ['實拿金額', yuan(p.netReceived)], ['總共要還', yuan(p.totalRepay)], ['借款總成本', yuan(p.totalCost)], ['月息 × 12（表面年利率）', pct(p.statedAnnualPct)],
    ]) + (p.above16 ? `<p class="notice" style="border-left:4px solid #C99A1E">年化成本超過 16%。依民法第 205 條，約定利率超過週年 16% 者，超過部分之約定無效；以折扣、預扣等方式巧取利益也受第 206 條限制。是否構成刑法重利罪須視個案要件，請洽法律扶助基金會（412-8518）或律師。</p>` : '');
  },
  'balance-sheet'(v) {
    const b = C.balanceSheet(v);
    return `<div class="big">${yuan(b.equity)}<small style="font-size:.9rem;color:#5A6675"> ／ 淨值</small></div>` + dl([
      ['總資產', yuan(b.assets)], ['總負債', yuan(b.liabilities)], ['負債比（負債 ÷ 資產）', pct(b.debtRatio, 1)], ['槓桿倍數（資產 ÷ 淨值）', b.leverage == null ? '淨值為負，無法計算' : `${C.fmt(b.leverage, 2)} 倍`],
      ['流動資產 ÷ 負債', pct(b.liquidRatio, 1)],
    ]) + bars('資產與負債', [['總資產', b.assets], ['總負債', b.liabilities], ['淨值', b.equity]], '元');
  },
  'multi-debt'(v) {
    const m = C.multiDebt([1, 2, 3, 4].map((i) => ({ balance: v[`b${i}`], rate: v[`r${i}`], months: v[`m${i}`] })));
    return `<div class="big">${yuan(m.monthly)}<small style="font-size:.9rem;color:#5A6675"> ／ 每月總還款</small></div>` + dl([
      ['總餘額', yuan(m.balance)], ['剩餘總利息', yuan(m.totalInterest)], ['加權平均利率', pct(m.weightedRate)],
    ]) + `<div class="tablewrap"><table><thead><tr><th>借款</th><th class="num">利率</th><th class="num">月付</th><th class="num">剩餘利息</th></tr></thead><tbody>${m.rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="num">${pct(r.rate)}</td><td class="num">${C.fmt(r.payment)}</td><td class="num">${C.fmt(r.interest)}</td></tr>`).join('')}</tbody></table></div>`;
  },
  'bond-stress'(v) {
    const b = C.bondPledgeStress(v);
    return `<div class="big">${pct(b.ratioAfter, 1)}<small style="font-size:.9rem;color:#5A6675"> ／ 利率變動後維持率</small></div><p><span class="badge ${b.belowCall ? 'red' : 'green'}">${b.belowCall ? '低於追繳門檻' : '高於追繳門檻'}</span></p>` + dl([
      ['債券價格變動（估）', pct(b.priceChangePct)], ['變動後市值', yuan(b.newValue)], ['目前維持率', pct(b.ratioBefore, 1)], ['利率上升多少會碰到追繳', b.shockToCallPct == null ? '—' : `${C.fmt(b.shockToCallPct, 2)} 個百分點`],
    ]);
  },
  'policy-loan'(v) {
    const p = C.policyLoan(v);
    return `<div class="big">${p.lapseYear ? `第 ${p.lapseYear} 年` : '試算期間內未超過'}<small style="font-size:.9rem;color:#5A6675"> ／ 借款本息超過保單價值準備金</small></div>` + dl([
      ['期末借款本息', yuan(p.finalBalance)], ['目前借款 ÷ 價值準備金', pct(p.startRatio, 1)],
    ]) + `<div class="tablewrap"><table><thead><tr><th>年</th><th class="num">借款本息</th><th class="num">價值準備金</th></tr></thead><tbody>${p.rows.map((r) => `<tr><td>${r.year}</td><td class="num">${C.fmt(r.balance)}</td><td class="num">${C.fmt(r.cashValue)}</td></tr>`).join('')}</tbody></table></div>`;
  },
  'equipment-lease'(v) {
    const l = C.leaseCost(v);
    return `<div class="big">${pct(l.effectiveAnnualPct)}<small style="font-size:.9rem;color:#5A6675"> ／ 隱含年利率</small></div>` + dl([['總支付', yuan(l.totalPaid)], ['比現金價多付', yuan(l.extraOverPrice)]]);
  },
  prepay(v) {
    const p = C.prepayment(v);
    return `<div class="big">${yuan(p.net)}<small style="font-size:.9rem;color:#5A6675"> ／ 扣除違約金後最多可省利息</small></div>` + dl([
      ['原月付', yuan(p.oldPayment)], ['做法一：期數不變，新月付', yuan(p.newPayment)], ['做法一省下利息', yuan(p.interestSavedKeepTerm)],
      ['做法二：月付不變，剩餘期數', `${p.newMonths} 期`], ['做法二省下利息', yuan(p.interestSavedShorten)], ['違約金', yuan(p.penalty)],
    ]);
  },
  'debt-maturity'(v) {
    const d = C.debtMaturity([1, 2, 3, 4].map((i) => ({ balance: v[`b${i}`], months: v[`m${i}`] })));
    return `<div class="big">${pct(d.shortTermPct, 1)}<small style="font-size:.9rem;color:#5A6675"> ／ 1 年內到期比例</small></div>` + bars('到期分布', d.buckets.map((b) => [b.label, b.amount]), '元');
  },
  leverage(v) {
    const l = C.leverage(v);
    return `<div class="big">${C.fmt(l.multiple, 2)} 倍<small style="font-size:.9rem;color:#5A6675"> ／ 槓桿倍數</small></div>` + dl([
      ['總資產', yuan(l.assets)], ['自有資金報酬率（基準）', pct(l.roe)], ['不借錢時的報酬率', pct(l.noLeverageReturn)], ['資產下跌多少淨值歸零', pct(l.wipeoutDropPct, 1)],
    ]) + `<div class="tablewrap"><table><thead><tr><th>情境</th><th class="num">一年後淨值</th><th class="num">淨值變化</th></tr></thead><tbody>${l.scenarios.map((s) => `<tr><td>${esc(s.name)}</td><td class="num">${C.fmt(s.equityAfter)}</td><td class="num">${pct(s.change, 1)}</td></tr>`).join('')}</tbody></table></div>`
      + `<p class="hint">本工具不提供「安全」的槓桿倍數，也不建議你借多少或投資什麼。實際虧損可能因追繳、強制處分與流動性不足而更大。</p>`;
  },
};

function read() {
  const v = {};
  form.querySelectorAll('input,select').forEach((el) => { v[el.name] = el.tagName === 'SELECT' && isNaN(Number(el.value)) ? el.value : Number(el.value); });
  return v;
}
function run() {
  try { out.innerHTML = R[slug](read()); out.setAttribute('aria-busy', 'false'); }
  catch (e) { out.innerHTML = `<p class="msg err">${esc(e.message || '輸入有誤')}</p>`; }
}
if (form && R[slug]) {
  form.addEventListener('input', run);
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  run();
}
