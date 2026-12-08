// 金融圖解元件登錄：文章 frontmatter 的 diagrams 欄位、主題頁與首頁都從這裡取用
import Amortization from './Amortization.astro';
import Grace from './Grace.astro';
import BondPriceYield from './BondPriceYield.astro';
import BondCashflow from './BondCashflow.astro';
import Pledge from './Pledge.astro';
import CreditProcess from './CreditProcess.astro';
import PolicyLoan from './PolicyLoan.astro';
import BalanceSheet from './BalanceSheet.astro';
import Transmission from './Transmission.astro';
import BusinessFinancing from './BusinessFinancing.astro';

export const VIZ: Record<string, { C: any; title: string; theme: string; article: string }> = {
  amortization: { C: Amortization, title: '房貸本息攤還圖', theme: 'realestate', article: 'mortgage-basics' },
  grace: { C: Grace, title: '寬限期現金流圖', theme: 'realestate', article: 'mortgage-basics' },
  'bond-price-yield': { C: BondPriceYield, title: '債券價格與殖利率關係圖', theme: 'bonds', article: 'bond-pledge' },
  'bond-cashflow': { C: BondCashflow, title: '債券票息現金流圖', theme: 'bonds', article: 'bond-pledge' },
  pledge: { C: Pledge, title: '股票質押維持率圖', theme: 'stocks', article: 'stock-pledge' },
  'credit-process': { C: CreditProcess, title: '銀行授信流程圖', theme: 'banking', article: 'bank-credit-underwriting' },
  'policy-loan': { C: PolicyLoan, title: '保單借款制度圖', theme: 'insurance', article: 'policy-loan' },
  'balance-sheet': { C: BalanceSheet, title: '家庭資產負債圖', theme: 'banking', article: 'personal-balance-sheet' },
  transmission: { C: Transmission, title: 'Fed 及台灣央行政策傳導圖', theme: 'policy', article: 'interest-rate-risk' },
  'business-financing': { C: BusinessFinancing, title: '企業融資流程圖', theme: 'business', article: 'sme-loan' },
};
export const VIZ_IDS = Object.keys(VIZ) as (keyof typeof VIZ)[];
