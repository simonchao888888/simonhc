# agent_00（首席研究員）：結構型商品與設備融資租賃的國際條款證據（2026-12-13 查證）
from global_cases import C, M
D = '2026-12-13'
SOURCES = {
 'a00-dbs-hk-fcn': dict(t='DBS Private Bank（香港）：Fixed Coupon Notes 範例條款', u='https://www.dbs.com.hk/private-banking/investments/product-suite/structured-investments/fixed-coupon-notes', g='A', note='範例：兩檔股票、履約價 95%、6 個月、KO 100% 每月期末觀察、KI 90% 每日收盤觀察、年票息 12% 月配'),
 'a00-sc-sg-fcn': dict(t='Standard Chartered（新加坡）：Fixed Coupon Notes', u='https://www.sc.com/sg/wealth/investment/fixed-coupon-notes/', g='A', note='每期無條件票息；最差標的達 KO 時以面額提前贖回'),
 'a00-leonteq-840': dict(t='Leonteq：8.40% p.a. Multi Barrier Reverse Convertible 條款（finanzen.ch）', u='https://www.finanzen.ch/derivate/termsheet/ch1607606998', g='A', note='票息拆成利息 0.45% 與選擇權權利金 7.95%；發行人 Fitch BBB-'),
 'a00-leonteq-632': dict(t='Leonteq：6.32% p.a. Multi Barrier Reverse Convertible（到期觀察障礙）', u='https://structuredproducts-ch.leonteq.com/isin/CH1409724270/termsheet/en', g='A', note='障礙只在到期觀察、可提前買回、最差標的結算'),
 'a00-cnyes-nomura': dict(t='鉅亨網：以野村 FCN 為例說明專業投資人', u='https://news.cnyes.com/news/id/6588991', g='B', note='6 個月、月配 1.4908%（年化約 17.89%）、連結 TSM ADR／MSTR／SPY、95% 自動提前出場'),
 'a00-taishin-dci': dict(t='台新銀行：雙元貨幣投資', u='https://www.taishinbank.com.tw/TSB/corporate/financial-products/financial-products/dci-dual-currency-investment/', g='A', note='1 週至 3 個月；70% 保值型最高損失 30%（稅前）'),
 'a00-sc-tw-ppn': dict(t='渣打銀行（台灣）：結構型商品種類', u='https://www.sc.com/tw/investment/wealthinsights/structured-products-types/', g='B', note='保本型到期返還約定比例本金（如 100% 或 90%），通常有收益上限'),
 'a00-chailease-2025': dict(t='旺得富：中租-KY 2025 年自結數字', u='https://wantrich.chinatimes.com/news/20260309900491-420101', g='B', note='營收 975.67 億元、歸母淨利 198.09 億元、延滯率 4.8%'),
}
_lim = '公開範例條款，僅說明結構；不代表可購得、也不是報酬率。'
CASES = [
 C(case_id='a00-hk-dbs-fcn-terms', entry_id='fixed-coupon-note', case_name='香港私人銀行 FCN 範例條款：年票息 12%、KI 90% 每日觀察', country='HK', operator_name='DBS Private Bank', operator_type='銀行（範例條款）',
   business_model='兩檔股票 Worst-of FCN', asset_type='股權連結票據', reporting_period='官網現行範例', original_currency='USD', source_type='銀行官網產品說明', evidence_type='J', source='a00-dbs-hk-fcn', accessed_at=D,
   metrics=[M('royalty_rate', 12.0, '年化票息', '名目本金', '6 個月期', note='票息條款，不是預期報酬')], calculation_method='原文條款', case_limitations=_lim,
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣同類境外結構型商品限專業投資人。'),
 C(case_id='a00-sg-sc-fcn-terms', entry_id='fixed-coupon-note', case_name='新加坡銀行 FCN：無條件票息＋最差標的 KO 提前贖回', country='SG', operator_name='Standard Chartered Singapore', operator_type='銀行（產品說明）',
   business_model='股權連結 FCN', asset_type='股權連結票據', reporting_period='官網現行說明', original_currency='USD', source_type='銀行官網產品說明', evidence_type='J', source='a00-sc-sg-fcn', accessed_at=D,
   calculation_method='原文條款', case_limitations='只有結構說明，沒有票息數字。', taiwan_applicability='存在重大法規限制', taiwan_notes='結構與台灣銷售的 FCN 相同。'),
 C(case_id='a00-tw-nomura-fcn', entry_id='fixed-coupon-note', case_name='台灣通路銷售的野村 FCN：年化 17.89%、連結 TSM ADR／MSTR／SPY', country='TW', operator_name='Nomura（媒體報導範例）', operator_type='發行機構（範例）',
   business_model='三檔標的 Worst-of FCN、95% 自動提前出場', asset_type='股權連結票據', reporting_period='報導範例', original_currency='USD', source_type='媒體報導', evidence_type='J', source='a00-cnyes-nomura', accessed_at=D,
   metrics=[M('royalty_rate', 17.89, '年化票息', '名目本金', '6 個月期', note='月配 1.4908%；提前出場時實拿票息較少')], calculation_method='報導引述條款', case_limitations=_lim + '個別商品資訊來自媒體報導。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='限專業投資人；RR5 不保本。'),
 C(case_id='a00-ch-leonteq-brc-840', entry_id='equity-linked-note', case_name='瑞士 BRC：8.40% 票息＝利息 0.45%＋權利金 7.95%', country='CH', operator_name='Leonteq Securities', operator_type='發行機構',
   business_model='Multi Barrier Reverse Convertible（SSPA 1230）', asset_type='股權連結票據', reporting_period='條款書', original_currency='CHF', source_type='發行條款書', evidence_type='J', source='a00-leonteq-840', accessed_at=D,
   metrics=[M('royalty_rate', 8.40, '年化票息', '名目本金', '條款期間', note='其中 7.95% 為選擇權權利金')], calculation_method='條款書揭露的稅務拆分', case_limitations=_lim,
   taiwan_applicability='存在重大法規限制', taiwan_notes='這份條款直接證明高票息主要來自賣出選擇權。'),
 C(case_id='a00-ch-leonteq-brc-632', entry_id='equity-linked-note', case_name='瑞士 BRC：只在到期觀察障礙、年票息 6.32%', country='CH', operator_name='Leonteq Securities', operator_type='發行機構',
   business_model='到期觀察障礙的 Reverse Convertible', asset_type='股權連結票據', reporting_period='條款書', original_currency='CHF', source_type='發行條款書', evidence_type='J', source='a00-leonteq-632', accessed_at=D,
   metrics=[M('royalty_rate', 6.32, '年化票息', '名目本金', '條款期間', note='到期觀察障礙，風險較低、票息也較低')], calculation_method='原文條款', case_limitations=_lim,
   taiwan_applicability='存在重大法規限制', taiwan_notes='與連續觀察障礙的版本對照。'),
 C(case_id='a00-tw-taishin-dci', entry_id='dual-currency-investment', case_name='台灣銀行雙元貨幣：70% 保值型最高損失 30%', country='TW', operator_name='台新銀行', operator_type='銀行',
   business_model='外幣存款＋賣出匯率選擇權', asset_type='結構型商品', reporting_period='官網現行說明', original_currency='TWD', source_type='銀行官網', evidence_type='J', source='a00-taishin-dci', accessed_at=D,
   calculation_method='原文條款', case_limitations='沒有利率數字；條件依每筆交易而定。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='天期短、不得中途解約。'),
 C(case_id='a00-tw-sc-ppn', entry_id='principal-protected-note', case_name='台灣保本型結構型商品：到期返還 100% 或 90% 本金', country='TW', operator_name='渣打銀行（台灣）', operator_type='銀行',
   business_model='零息債券＋買入選擇權', asset_type='結構型商品', reporting_period='官網說明', original_currency='TWD', source_type='銀行官網', evidence_type='J', source='a00-sc-tw-ppn', accessed_at=D,
   calculation_method='原文說明', case_limitations='沒有個別商品報酬。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='保本以計價幣別、到期、發行機構不違約為前提。'),
 C(case_id='a00-tw-chailease-2025', entry_id='equipment-finance-lease', case_name='中租-KY 2025：營收 975.67 億元、延滯率 4.8%', country='TW', operator_name='中租控股', operator_type='上市公司',
   business_model='設備融資租賃與分期', asset_type='租賃債權', reporting_period='2025 年', original_currency='TWD', source_type='媒體報導法說會數字', evidence_type='C', source='a00-chailease-2025', accessed_at=D,
   gross_revenue=97_567_000_000, net_profit=19_809_000_000, metrics=[M('net_profit_margin', 20.3, '歸母淨利', '合併營收', '2025 年', note='本站換算：198.09 ÷ 975.67')],
   calculation_method='本站換算淨利率', case_limitations='企業整體數據，不等於個人報酬率。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='個人無法直接經營融資租賃。'),
]
SEARCH_LOG = {
 'fixed-coupon-note': dict(markets=['TW', 'HK', 'SG', 'CH'], queries=['FCN 固定配息 專業投資人 金管會', 'FCN 疊券', 'fixed coupon note DBS knock-in', 'fixed coupon notes Standard Chartered Singapore', 'barrier reverse convertible termsheet Leonteq'], date=D, found=True, note='查詢字串依實際引用來源整理'),
 'equity-linked-note': dict(markets=['TW', 'CH', 'HK'], queries=['Multi Barrier Reverse Convertible termsheet', '新台幣 連結台股 固定配息 專業客戶'], date=D, found=True, note='查詢字串依實際引用來源整理'),
 'autocallable-note': dict(markets=['TW', 'HK', 'SG'], queries=['Phoenix autocall memory coupon structured products risk', 'FCN 自動提前出場'], date=D, found=True, note='只取得結構說明與範例條款，未取得報酬統計'),
 'principal-protected-note': dict(markets=['TW'], queries=['保本型結構型商品 100% 90%', '結構型商品 風險評級 櫃買'], date=D, found=True, note='只查台灣；海外保本型票據未於本輪搜尋'),
 'dual-currency-investment': dict(markets=['TW'], queries=['雙元貨幣 70% 保值 最高損失', 'DCI 客戶須知 OBU'], date=D, found=True, note='只查台灣；海外 DCI 未於本輪搜尋'),
 'equipment-finance-lease': dict(markets=['TW', 'CN'], queries=['中租 2025 營收 延滯率', '台資租賃業 大陸 獲利 2025'], date=D, found=True, note='只有企業整體數據'),
}
