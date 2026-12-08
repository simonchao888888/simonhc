// 免費金融試算工具定義（輸入欄位在頁面產生；運算全部在瀏覽器 public/js/fincalc.js 完成）
export interface Field { id: string; label: string; value: number; step?: number; min?: number; max?: number; unit: string; hint?: string; options?: [string, string][] }
export interface Tool { slug: string; name: string; phase: 1 | 2; short: string; intro: string; fields: Field[]; articles: string[]; limits: string[] }

export const TOOLS: Tool[] = [
  { slug: 'mortgage', name: '房貸本息攤還試算器', phase: 1, short: '月付金、總利息與逐月攤還表，支援本息／本金平均攤還與寬限期。',
    intro: '輸入貸款金額、年利率與年限，計算每月應繳金額、總利息與完整攤還表。利率以你取得的實際核貸利率為準。',
    fields: [
      { id: 'principal', label: '貸款金額', value: 10000000, step: 100000, min: 1, unit: '元' },
      { id: 'rate', label: '年利率', value: 2.5, step: 0.01, min: 0, max: 30, unit: '%' },
      { id: 'years', label: '貸款年限', value: 30, step: 1, min: 1, max: 40, unit: '年' },
      { id: 'graceMonths', label: '寬限期', value: 0, step: 1, min: 0, unit: '月', hint: '寬限期內只繳利息' },
      { id: 'method', label: '攤還方式', value: 0, unit: '', options: [['annuity', '本息平均攤還'], ['principal', '本金平均攤還']] },
    ], articles: ['mortgage-basics', 'interest-rate-risk'], limits: ['假設利率整段期間固定；機動利率房貸實際月付會隨指標利率調整。', '未計入開辦費、火險地震險、代書與設定規費。'] },
  { slug: 'loan-cost', name: '借款總成本比較器', phase: 1, short: '把開辦費、帳管費算進去，比較兩個方案的總費用年百分率。',
    intro: '名目利率低不代表總成本低。輸入兩個方案的利率與費用，計算實拿金額、總費用與總費用年百分率（APR 概念）。',
    fields: [
      { id: 'principal', label: '借款金額', value: 1000000, step: 10000, min: 1, unit: '元' },
      { id: 'years', label: '借款年限', value: 5, step: 1, min: 1, max: 40, unit: '年' },
      { id: 'rateA', label: '方案 A 年利率', value: 2.8, step: 0.01, min: 0, max: 30, unit: '%' },
      { id: 'feeA', label: '方案 A 一次性費用', value: 9000, step: 500, min: 0, unit: '元', hint: '開辦費、手續費等' },
      { id: 'mfeeA', label: '方案 A 每月費用', value: 0, step: 10, min: 0, unit: '元', hint: '帳戶管理費等' },
      { id: 'rateB', label: '方案 B 年利率', value: 3.2, step: 0.01, min: 0, max: 30, unit: '%' },
      { id: 'feeB', label: '方案 B 一次性費用', value: 0, step: 500, min: 0, unit: '元' },
      { id: 'mfeeB', label: '方案 B 每月費用', value: 0, step: 10, min: 0, unit: '元' },
    ], articles: ['total-cost-of-borrowing', 'personal-credit-loan'], limits: ['以本息平均攤還計算；分段式利率請分別估算。', '總費用年百分率為教育性估算，正式數字以金融機構依規定揭露者為準。'] },
  { slug: 'pledge', name: '質押維持率試算器', phase: 1, short: '計算維持率，以及擔保品再跌多少會被追繳或處分。',
    intro: '維持率 = 擔保品市值 ÷ 借款餘額 × 100%。追繳與處分門檻各家機構不同，請輸入你契約上的數字。',
    fields: [
      { id: 'collateralValue', label: '擔保品目前市值', value: 2000000, step: 10000, min: 1, unit: '元' },
      { id: 'loan', label: '借款餘額', value: 1000000, step: 10000, min: 1, unit: '元' },
      { id: 'callRatio', label: '追繳門檻維持率', value: 130, step: 1, min: 101, unit: '%', hint: '依契約' },
      { id: 'liquidationRatio', label: '處分門檻維持率', value: 120, step: 1, min: 101, unit: '%', hint: '依契約' },
    ], articles: ['stock-pledge', 'margin-call-risk'], limits: ['未計入利息累積；借款餘額會因利息與費用增加。', '跳空下跌時可能來不及補繳，實際處分價格可能低於試算。'] },
  { slug: 'cashflow', name: '家庭現金流試算器', phase: 1, short: '每月結餘、儲蓄率、負債比與緊急預備金可撐幾個月。',
    intro: '把每月收入與支出拆成固定、變動與還款三類，看清楚家庭現金流的安全邊際。',
    fields: [
      { id: 'income', label: '家庭每月稅後收入', value: 150000, step: 1000, min: 0, unit: '元' },
      { id: 'fixed', label: '固定支出', value: 40000, step: 1000, min: 0, unit: '元', hint: '房租、保費、學費、管理費' },
      { id: 'variable', label: '變動支出', value: 35000, step: 1000, min: 0, unit: '元', hint: '餐費、交通、娛樂' },
      { id: 'debt', label: '每月還款', value: 40000, step: 1000, min: 0, unit: '元', hint: '房貸、車貸、信貸' },
      { id: 'liquidAssets', label: '可動用存款', value: 600000, step: 10000, min: 0, unit: '元' },
    ], articles: ['household-cashflow', 'stress-test'], limits: ['年終、分紅等不固定收入建議不要算進每月收入。'] },
  { slug: 'grace', name: '寬限期及只繳息試算器', phase: 2, short: '寬限期結束後月付會跳多少？多付多少利息？',
    intro: '寬限期內只繳利息，看起來輕鬆，但本金沒有減少，寬限期後要在較短期間內攤還。',
    fields: [
      { id: 'principal', label: '貸款金額', value: 10000000, step: 100000, min: 1, unit: '元' },
      { id: 'rate', label: '年利率', value: 2.5, step: 0.01, min: 0, max: 30, unit: '%' },
      { id: 'years', label: '貸款年限', value: 30, step: 1, min: 1, max: 40, unit: '年' },
      { id: 'graceMonths', label: '寬限期', value: 60, step: 6, min: 1, unit: '月' },
    ], articles: ['mortgage-basics'], limits: ['假設利率固定；寬限期可申請長度依銀行與政策而定。'] },
  { slug: 'compound', name: '複利試算器', phase: 2, short: '本金加每月投入，在不同報酬率與年數下的終值。',
    intro: '複利是時間 × 報酬率的指數效果。這裡的報酬率是你自己的假設，不代表任何商品的預期報酬。',
    fields: [
      { id: 'principal', label: '期初本金', value: 1000000, step: 10000, min: 0, unit: '元' },
      { id: 'monthly', label: '每月投入', value: 10000, step: 1000, min: 0, unit: '元' },
      { id: 'rate', label: '假設年報酬率', value: 4, step: 0.1, unit: '%' },
      { id: 'years', label: '年數', value: 20, step: 1, min: 1, max: 80, unit: '年' },
      { id: 'perYear', label: '每年複利次數', value: 12, unit: '', options: [['1', '1 次（年）'], ['4', '4 次（季）'], ['12', '12 次（月）'], ['365', '365 次（日）']] },
    ], articles: ['interest-compounding'], limits: ['未計入稅、費用與報酬波動；實際報酬不會是固定值。'] },
  { slug: 'inflation', name: '通膨購買力試算器', phase: 2, short: '今天的 100 萬，N 年後還值多少？',
    intro: '以固定年通膨率估算購買力變化。可到「核心數據」頁查看台灣與美國 CPI 的實際年增率。',
    fields: [
      { id: 'amount', label: '金額', value: 1000000, step: 10000, min: 0, unit: '元' },
      { id: 'rate', label: '假設年通膨率', value: 2, step: 0.1, unit: '%' },
      { id: 'years', label: '年數', value: 20, step: 1, min: 0, max: 80, unit: '年' },
    ], articles: ['interest-compounding'], limits: ['通膨率每年不同；不同家庭的實際物價感受也不同。'] },
  { slug: 'rate-stress', name: '利率壓力測試器', phase: 2, short: '利率上升 0.5%、1%、2% 時，月付與收入負擔率變化。',
    intro: '機動利率房貸的月付會跟著利率走。先看最壞情境還付不付得起，再決定借多少。',
    fields: [
      { id: 'principal', label: '貸款餘額', value: 10000000, step: 100000, min: 1, unit: '元' },
      { id: 'rate', label: '目前年利率', value: 2.5, step: 0.01, min: 0, max: 25, unit: '%' },
      { id: 'years', label: '剩餘年限', value: 30, step: 1, min: 1, max: 40, unit: '年' },
      { id: 'income', label: '家庭每月收入', value: 150000, step: 1000, min: 0, unit: '元' },
    ], articles: ['interest-rate-risk', 'stress-test'], limits: ['假設利率調整後於剩餘期數重新攤還。'] },
];
export const toolBySlug = Object.fromEntries(TOOLS.map((t) => [t.slug, t]));
