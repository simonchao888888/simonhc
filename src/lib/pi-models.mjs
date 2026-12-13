// 每個收入模式 → 適用的財務模型（或明確的「不適用」理由）。由 tests/calc10.test.mjs 驗證全覆蓋。
const NOTE = '示範預設值，請依研究頁的成本與收入數據調整。';
const BY_ID = {
  'withdraw-4pct': 'withdraw', 'stock-lending': 'lending', 'etf-lending': 'lending', 'bond-lending': 'lending', 'settlement-lending': 'lending', 'short-cover-lending': 'lending',
  'p2p-lending': 'pledge', 'private-lending': 'mortgage', 'mortgage-note': 'mortgage', 'private-credit': 'bond', 'receivables-financing': 'bond', 'equipment-finance-lease': 'bond',
  reits: 'dividend', 'overseas-reits': 'dividend', 'real-estate-fund': 'dividend', 'sublease-master': 'sublet', 'suite-subletting': 'sublet', 'townhouse-split-rental': 'sublet', 'co-living': 'sublet',
  'mini-storage': 'storage', 'self-service-lockers': 'storage', 'rental-management-service': 'sublet', 'shared-studio': 'utilization',
  'parking-space': 'parking', 'self-service-parking-lot': 'parking',
  'rooftop-solar': 'solar', 'ground-mounted-solar': 'solar', aquavoltaics: 'solar', 'solar-site-lease': 'rental', 'ev-charging': 'evcharge', 'battery-swap-site-lease': 'rental', 'energy-storage': 'battery',
  'self-service-car-wash': 'carwash', 'vending-machine': 'vending', 'ice-vending': 'vending', 'water-refill-station': 'vending', 'automated-coffee-kiosk': 'vending', 'claw-machine': 'vending', 'power-bank-kiosk-host': 'vending',
  'gpu-compute-rental': 'gpu', 'server-rental': 'gpu', 'semiconductor-tool-leasing': 'utilization',
  'yacht-charter': 'yacht', 'vessel-leasing': 'yacht', 'car-rental': 'vehicle', 'luxury-car-rental': 'vehicle', 'scooter-rental': 'vehicle', 'campervan-rental': 'vehicle', 'e-bike-rental': 'vehicle', 'truck-rental': 'vehicle', 'container-leasing': 'utilization', 'aircraft-leasing': 'utilization',
  saas: 'saas', 'mobile-app': 'saas', 'browser-extension': 'saas', 'wordpress-plugin': 'saas', 'white-label-software': 'saas', 'paid-api': 'saas', 'ai-agent': 'saas', 'paid-newsletter': 'saas', 'membership-knowledge-base': 'saas',
  'online-course': 'course', 'e-book': 'course', 'digital-products': 'digital', 'notion-templates': 'digital', 'ai-prompt-packs': 'digital', 'design-assets': 'digital', 'slide-templates': 'digital', 'research-reports': 'digital', 'website-templates': 'digital', 'workflow-licensing': 'license', 'data-licensing': 'license',
  'patent-licensing': 'license', 'technology-transfer': 'license', 'trademark-licensing': 'license', 'character-ip-licensing': 'license', 'font-licensing': 'license', 'industrial-design-licensing': 'license', 'music-royalties': 'license', 'book-royalties': 'license', 'operating-rights-licensing': 'license',
  'stock-photo': 'digital', 'stock-footage': 'digital', 'line-stickers': 'digital',
  'franchise-royalties': 'franchise', 'covered-call': 'option', 'cash-secured-put': 'option', 'option-income-etf': 'dividend',
  'fixed-coupon-note': 'fcn', 'equity-linked-note': 'fcn', 'autocallable-note': 'fcn', 'principal-protected-note': 'compound', 'dual-currency-investment': 'deposit',
  'commercial-paper': 'deposit', 'negotiable-cd': 'deposit', 'repurchase-agreement': 'deposit', 'money-market-fund': 'deposit',
  'convertible-bond': 'ytm', 'us-treasury': 'ytm', 'government-bond': 'ytm', 'corporate-bond': 'ytm', 'bank-bond': 'ytm', 'high-yield-bond': 'ytm',
  'agribusiness-equity': 'dividend', 'business-development-company': 'dividend', 'infrastructure-fund': 'dividend',
};
const BY_CAT = { deposits: 'deposit', equities: 'dividend', 'fixed-income': 'bond', residential: 'rental', commercial: 'rental', 'land-space': 'rental', 'self-service': 'selfservice', industrial: 'utilization', 'pro-gear': 'movable', 'consumer-rental': 'movable', agri: 'utilization', knowledge: 'digital', software: 'saas', ip: 'license', traffic: 'digital', vehicles: 'vehicle' };
// 沒有適合模型的模式：明確寫出原因（不是漏掉）
export const NOT_APPLICABLE = {
  'crypto-staking': '質押收益依鏈上協議與幣價波動，本站不提供以法幣計的收益模型；請看研究頁的風險說明。',
  'crypto-lending': '加密借貸收益與平台倒閉風險高度相關，固定利率模型會誤導，不提供試算。',
  'defi-yield': 'DeFi 收益來自代幣激勵與智能合約，無法以穩定參數建模，不提供試算。',
  'validator-node': '驗證節點收益依協議規則、罰沒與幣價，不提供以法幣計的試算。',
  'commercial-annuity': '年金給付依保單條款與年齡，請以保險公司試算表為準。',
  'labor-pension-monthly': '勞退月領依個人專戶累積與平均餘命計算，請用勞動部官方試算。',
  'labor-insurance-old-age-pension': '勞保老年年金依投保年資與平均月投保薪資，請用勞保局官方試算。',
  'national-pension': '國民年金依加保年資與公式計算，請用勞保局官方試算。',
  'renewable-energy-certificates': '憑證價格由買賣雙方議定、缺公開成交價，不提供試算。',
  'small-hydro': '小水力發電量依水文條件，缺可信台灣公開參數，不提供試算。',
  'wind-project': '風電屬大型專案融資，個人無法直接參與，不提供個人試算。',
  'energy-performance-contract': '節能績效保證依個案契約與節電量驗證，不提供通用試算。',
  'private-company-equity': '未上市股權沒有穩定配息參數，不提供試算。',
  'private-equity': '私募股權報酬依基金與退場時點，以內部報酬率回報、非穩定現金流，不提供試算。',
  'youtube-channel': '流量收入依點閱與 RPM，數字落差太大，研究頁以平台公開分潤說明為主。',
  'blog-affiliate': '聯盟行銷佣金依流量與轉換率，個案差異太大，不提供試算。',
  'website-ads': '廣告收入依流量與 RPM，個案差異太大，不提供試算。',
  'e-commerce-revenue-share': '分潤依合作條件，不提供通用試算。',
  podcast: '贊助與分潤依聽眾數與合作條件，不提供通用試算。',
  'domain-leasing': '網域租金依個別網域價值，缺市場行情資料，不提供試算。',
  'mortgage-backed-securities': '房貸擔保證券現金流受提前還款影響，簡化模型會誤導，請看研究頁說明。',
  'emerging-market-debt': '以基金或 ETF 配息看待，請用研究頁的配息與匯率數據。',
};
export function modelOf(e) {
  if (NOT_APPLICABLE[e.id]) return { id: null, reason: NOT_APPLICABLE[e.id] };
  const id = BY_ID[e.id] || BY_CAT[e.cat20];
  return id ? { id, note: NOTE } : { id: null, reason: '此模式尚無適用的財務模型。' };
}
