"""研究代理人 71：台灣（TW）補缺案例——加密質押、DeFi、現金擔保賣權。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a71-bnext-tw-staking': dict(t='數位時代：交易所質押功能怎麼用（MAX、XREX、HOYA BIT，2024/12/20）', u='https://www.bnext.com.tw/article/88660/how-to-stake-your-crypto', g='B',
     note='MAX「鏈上鎖倉服務」收取收益的 15%（以平台幣領取免收），鎖倉與解鎖都要幾個工作天；HOYA BIT「日日生幣」以 USDT 計，60 天年化 10%、120 天年化 12%，收累計收益 20%，換算後約 8% 與 9.6%；XREX 質押以 USDT 計，沒有寫年化；三家都沒有寫最低數量'),
 'a71-udn-defi-raid': dict(t='聯合新聞網：絕對能源吸金案外案，DeFi 虛擬幣涉詐 50 億元（2026/01/30）', u='https://udn.com/news/story/7321/9297880', g='B',
     note='檢調偵辦：業者 2022～2025 年間發行代幣、設立 DeFi 借貸平台 App 與「借貸智能合約」，承諾月息 3%～7%（年利率 36%～84%）；報導稱吸金逾 50 億元、被害人近千人；2026/1/29 第 2 波搜索、拘提 9 人；仍在偵查階段，沒有判決'),
 'a71-wantrich-weekly-sso': dict(t='旺得富：期交所推出個股週選擇權，首波 5 檔（2025/12/05）', u='https://wantrich.chinatimes.com/news/20251205900554-420101', g='B',
     note='首波標的台積電、鴻海、聯發科、長榮、緯創；每口 2,000 股，與原本個股選擇權相同；8 日推出；提到可賣出買權收取時間價值；沒有成交價與成交量'),
}

CASES = [
 C(case_id='a71-tw-max-staking-fee', entry_id='crypto-staking', case_name='台灣交易所質押：MAX 抽收益的 15%，解鎖要幾個工作天', country='TW', operator_name='MAX 交易所', operator_type='虛擬資產交易所',
   business_model='用戶把幣交給國內交易所代為上鏈鎖倉，獎勵扣掉平台抽成後以幣發放', asset_type='加密資產（鏈上鎖倉）', reporting_period='2024 年 12 月報導', original_currency='NA', accessed_at=D,
   source_date='2024-12-20', source_type='媒體整理的平台收費方案', evidence_type='J', source='a71-bnext-tw-staking', src2='blocktempo-eth-staking', outcome='2024 年報導的方案，現行條件請向平台確認', metrics=[],
   calculation_method='只記錄抽成比例 15%。本站換算：以 2026 年第三季以太坊毛收益率 2.63% 計，1 ETH 一年約得 0.0263 ETH，扣 15% 剩約 0.0224 ETH；這是兩份不同時間資料的示範，不是平台公布的收益率。',
   case_limitations='報導沒有寫 MAX 的年化收益率、支援幣種與最低數量，也沒有用戶實際收益；抽成與天數可能已調整。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='虛擬資產服務法施行後，交易所代客質押歸哪一類業務仍要看子法；下單前先問清楚是真的上鏈，還是把幣借出去。'),
 C(case_id='a71-tw-defi-fraud-2026', entry_id='defi-yield', case_name='打著 DeFi 名號的借貸平台：承諾月息 3%～7%，檢調追查逾 50 億元', country='TW', operator_name='檢警偵辦中案件（報導所稱絕對能源案外案）', operator_type='偵查中案件',
   business_model='業者自行發幣、架設 App，稱用智慧合約借貸生息，向民眾招攬投資', asset_type='自行發行的代幣與借貸 App', asset_count='被害人近千人（報導）', reporting_period='2022～2025 年；2026 年 1 月偵查', original_currency='TWD', accessed_at=D,
   source_date='2026-01-30', source_type='媒體報導（檢調偵辦）', evidence_type='F', source='a71-udn-defi-raid', outcome='偵查中，尚無判決', metrics=[],
   calculation_method='引用報導：承諾月息 3%～7%，乘以 12 為年利率 36%～84%；吸金逾 50 億元、被害人近千人。沒有換算個人損失。',
   case_limitations='案件仍在偵查，金額與人數以後續起訴、判決為準，當事人未經判決有罪。這是假借 DeFi 名義的招攬，不是一般流動性池的績效。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='真正的鏈上協議不會有人向你保證月息。遇到「智能合約保證收益」、要你拉人、只能用對方 App 出金，先撥 165 查證。'),
 C(case_id='a71-tw-weekly-stock-options', entry_id='cash-secured-put', case_name='台灣股票選擇權：每口 2,000 股，2025 年 12 月新增 5 檔週選擇權', country='TW', operator_name='臺灣期貨交易所', operator_type='期貨交易所',
   business_model='投資人賣出個股賣權收權利金，自己另留「履約價×2,000 股」的現金應付下跌', asset_type='個股選擇權（台積電、鴻海、聯發科、長榮、緯創等）', reporting_period='2025 年 12 月起；保證金規則為 2026 年 12 月查閱', original_currency='TWD', accessed_at=D,
   source_date='2025-12-05', source_type='交易所規則＋媒體報導', evidence_type='J', source='p15-taifex-margin', src2='a71-wantrich-weekly-sso', metrics=[],
   calculation_method='保證金＝權利金市值＋Max(標的價值×a%－價外值，履約價值×b%)，級距 1 的 a%、b% 為 13.5%、6.75%。足額現金則是履約價×2,000 股，兩者差很多，只繳保證金就是高槓桿。',
   case_limitations='只有契約與保證金規則，沒有查到台灣賣權賣方的損益、成交量或可代表的權利金水準，不能算報酬率。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='價內以現金付差額，不會自動換成股票；週契約天期短，權利金較低，手續費與買賣價差占比會變高。'),
]

SEARCH_LOG = {
 'validator-node': dict(markets=['TW'], queries=['台灣 以太坊 驗證節點 業者 質押 上市櫃公司 金管會 ETF 質押 2026 節點 自營'], date=D, found=False,
     note='只查台灣（補缺任務）：沒有找到可查證的台灣家用節點經營者、公開成本或收益，因此不建案例；國際案例已有以太坊協議與德國課稅規則。'),
}
