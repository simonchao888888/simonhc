"""研究代理人 32：保本型結構型商品、郵局定期儲金、基礎建設基金、BDC、美國公債、台股個股配息。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a32-hsbc-hk-cp': dict(t='滙豐香港：保本投資產品介紹', u='https://www.hsbc.com.hk/zh-hk/investments/products/structured/capital-protected', g='A',
     note='保本投資存款（貨幣掛鈎）與部分利率、貨幣掛鈎票據列為到期 100% 保本；無抵押品，最壞情況可能損失全部存款；客戶無權在到期前要求提早終止；不受香港存款保障計劃保障；頁面沒有寫年期、最低金額與實際報酬'),
 'a32-octus-bdc-q3': dict(t='Octus：2026 年第三季跨 BDC 停止計息放款分析（2026/12/08）', u='https://octus.com/resources/blog/data-drop-cross-bdc-analysis-shows-136-bps-of-additional-nonaccrual-exposure-at-cost-in-q326/', g='B',
     note='170 家 BDC 申報停止計息放款 98 億美元，占放款成本 2.01%，前一季 1.9%；跨 BDC 調整後 164 億美元、3.36%'),
 'a32-fitch-bdc-q3': dict(t='InvestmentNews：惠譽統計非上市 BDC 第三季贖回（2026/10/13）', u='https://www.investmentnews.com/alternatives/pace-of-investors-selling-nontraded-bdcs-slows-but-remains-significant-according-to-fitch/268574', g='B',
     note='13 檔永續型非上市 BDC 第三季贖回申請平均為股份的 9.8%，第二季 10.3%；每季贖回上限 5%；Blue Owl Technology Income 達 39%'),
}

CASES = [
 C(case_id='a32-hk-hsbc-cp', entry_id='principal-protected-note', case_name='滙豐香港到期保本產品：100% 返還，但不受存款保障計劃保護', country='HK', operator_name='滙豐（香港）', operator_type='銀行',
   business_model='把存款或票據連結匯率、利率，條件達成才有較高收益，未達成只拿回到期最低贖回額', asset_type='保本型結構型商品', reporting_period='官網說明（2026-12 查閱）', original_currency='HKD', accessed_at=D,
   source_type='銀行官網', evidence_type='J', source='a32-hsbc-hk-cp', metrics=[],
   calculation_method='只記錄官網載明的條件，沒有報酬可以計算。',
   case_limitations='這是銀行的產品說明，不是投資人的實際成績。頁面沒有年期、最低金額、收益上限與歷史到期結果。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可參考的是風險揭露：到期返還本金不等於存款保障，發行銀行出事時可能全部損失。香港的保障制度與台灣不同，台灣商品要看當地說明書。'),
 C(case_id='a32-us-bdc-sector-q3-2026', entry_id='business-development-company', case_name='美國 170 家 BDC：停止計息放款升到 2.01%，非上市型贖回申請近一成', country='US', operator_name='BDC 產業整體（Octus 與惠譽統計）', operator_type='產業統計',
   business_model='放款給中型企業收利息並分配給股東；非上市型每季只開放部分贖回', asset_type='企業放款組合', asset_count='170 家 BDC（停止計息統計）；13 檔非上市 BDC（贖回統計）', reporting_period='2026 年第三季', original_currency='USD', accessed_at=D,
   source_type='產業研究與媒體報導', evidence_type='D', source='a32-octus-bdc-q3', src2='a32-fitch-bdc-q3', metrics=[],
   calculation_method='停止計息占比為來源公布值：98 億美元占放款成本 2.01%。擴大計算把同一借款人在其他 BDC 的放款也納入，為 3.36%，差 1.35 個百分點（來源以未四捨五入數字寫 1.36）。',
   case_limitations='停止計息不等於違約率，也不等於最後損失。兩份統計的公司範圍不同，不能直接合併計算。這是產業風險數據，沒有投資人報酬。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣沒有 BDC 制度，一般透過複委託買美國上市股票。非上市型若贖回申請超過每季 5% 上限，可能要分很多季才能拿回錢。'),
]

_P = '其他市場沿用站內既有紀錄：'
SEARCH_LOG = {
 'principal-protected-note': dict(markets=['HK', 'US'], queries=['principal protected notes structured notes market 2026 issuance principal-protected share of sales US OR "Hong Kong" OR Europe SRP FINRA risks', '投委會 OR 證監會 保本結構性產品 本金保證 發行人信貸風險 香港 結構性存款 principal protected Hong Kong IFEC capital protected structured product risk'], date=D, found=True, note='香港找到滙豐產品說明。美國只看到美國金融業監管局警示與發行市場的標題，沒有讀到本文，未採用。' + _P + '台灣。'),
 'post-office-time-savings': dict(markets=['TW', 'JP'], queries=['中華郵政 儲金利率表 一年期定期儲金 固定利率 2026年12月 牌告 100萬 免稅 存簿儲金', '存款保險條例 第10條 收受存款、郵政儲金之金融機構 應申請參加存款保險 中華郵政 要保機構 最高保額300萬', '中華郵政 調升 儲金利率 定期儲金 一年期 12月18日 央行升息半碼 公股銀行 存款利率 跟進 2026'], date=D, found=True, note='找到中華郵政存款保險說明；沒有查到央行 12/18 升息後的郵局新牌告。本次新查台灣，日本沿用既有郵貯案例。'),
 'infrastructure-fund': dict(markets=['GLOBAL', 'US'], queries=['S&P Global Infrastructure Index 2026 annual returns volatility November 2026 factsheet listed infrastructure total return 2022 2025'], date=D, found=False, note='只得到指數頁與研究報告標題，沒有讀到年度報酬，未採用。' + _P + '美國 IGF 與日本上市基礎建設基金。'),
 'business-development-company': dict(markets=['US', 'TW'], queries=['BDC November December 2026 redemption requests non-accruals default rate non-traded BDC third quarter 2026 Fitch OR Moody\'s'], date=D, found=True, note='找到第三季停止計息與贖回統計；沒有查到全體違約率。BDC 是美國制度，台灣只能透過複委託，沒有本地案例。'),
 'us-treasury': dict(markets=['US', 'TW'], queries=['Federal Reserve FOMC December 2026 decision federal funds rate target range 10-year Treasury yield reaction'], date=D, found=True, note='讀到 2026/12/9 的決議與收盤殖利率，沒有查到 12/10 以後的收盤值。台灣沿用既有 00679B 案例。'),
 'taiwan-stock-dividends': dict(markets=['TW', 'JP'], queries=['證交所 集中市場 殖利率 本益比 2026年11月 大盤 加權指數 現金殖利率 %', '補充保費 2027 2026 股利 利息 單次2萬元 2.11% 年度結算 新制 健保署 12月 最新'], date=D, found=True, note='讀到證交所 10 月月訊，但沒有大盤殖利率。補充保費只看到改革報導標題，沒有查到 2026 年實施公告。本次新查台灣，日本前次已查、沒有可核對的 2026 年數字。'),
}
