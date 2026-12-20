"""研究代理人 39：美元定存、貨幣市場基金、高股息 ETF、市值型 ETF、月配息基金、政府公債。2026-12-20 查證。"""
from global_cases import C
D = '2026-12-20'

SOURCES = {
 'a39-ltn-ntb-fxgain': dict(t='自由財經：買賣外幣賺匯差的課稅方式（高雄國稅局說明，2024/08/16）', u='https://ec.ltn.com.tw/article/breakingnews/4770370', g='B',
     note='個人買賣外幣屬財產交易，所得為出售價額減取得成本與相關費用，於結售次年 5 月申報；存款利息由銀行開憑單，匯差不開憑單；範例為 1,200 萬元換美元存一年，換回 1,320 萬元，其中利息 40 萬、匯差 80 萬；未經檢舉或調查前補報並加計利息可免罰；沒有寫虧損如何扣除'),
 'a39-yahoo-mmf-ctbc': dict(t='Yahoo 股市：中國信託華盈貨幣市場基金基本資料（2026/12/18 更新）', u='https://tw.stock.yahoo.com/fund/basic-info/F0HKG05WTR:FO', g='B',
     note='近一個月 0.14%、近三個月 0.43%、近一年 1.57%；管理費 0.10%；最低申購 10 萬元；規模 764.6 億元（2026/11/30）；銀行存款、短期票券與附買回合計須達淨資產 70% 以上；頁面沒有寫保管費與贖回天數'),
 'a39-ctee-etf-1214': dict(t='工商時報：26 檔台股 ETF 除息表（2026/12/14）', u='https://www.ctee.com.tw/news/20261214700857-430403', g='B',
     note='00919 每單位配 1.25 元，12/11 收盤 26.49 元，單次 4.719%，12/16 除息、2027/1/13 發放；收益平準金屬免稅項目，54C 國內股利要計入綜所稅與補充保費；沒有列各檔配息組成與費用率'),
 'a39-myfin-00919': dict(t='my-finance：00919 配息 2026 整理（2026/12/01）', u='https://www.my-finance.com.tw/tw/News_Detail/2347', g='C',
     note='2026 年四次配息 0.78、1.00、1.10 元與 12 月預估 1.25 元，合計 4.13 元；2025 年合計 2.52 元、2024 年 2.80 元；9 月公告所列預估組成為已實現資本利得 100%，12 月組成當時未定；沒有列費用率'),
 'a39-ltn-006208-split': dict(t='自由財經：006208 配息 3.88 元（2026/11/15）', u='https://ec.ltn.com.tw/article/breakingnews/5641415', g='B',
     note='006208 每單位預計配 3.88 元，11/17 除息、預計 12/10 發放；11/13 收盤 235.05 元；標題的年化約 3.3%；12/18 召開受益人會議表決分割，初估 8 倍'),
 'a39-wantrich-tw50': dict(t='旺得富：006208 分割案與 0050 比較（2026/11/29）', u='https://wantrich.chinatimes.com/news/20261129900046-420101', g='B',
     note='截至 2026/11/27 近一年含息報酬 006208 為 53.09%、0050 為 53.01%；0050 規模逾 2 兆、經理費降至 0.07% 級距；006208 規模約 4,500 億至 4,700 億元、受益人逾 75 萬、總費用率略高於 0050；12/18 書面受益人會議表決分割，暫估 1 拆 7；0050 於 2025/6 完成 1 拆 4，目前一張約 9.3 萬至 10 萬元'),
 'a39-udn-30y-1104': dict(t='經濟日報：30 年期公債標售利率創 2022 年 11 月以來新高（2026/11/05）', u='https://money.udn.com/money/story/5613/9857957', g='B',
     note='115 年甲類第 10 期 150 億元，11/4 標售；最高得標利率 2.267%、加權平均 2.146%、最低 1.21%，投標倍數 1.85；比 5 月同年期高 36.7 個基點；銀行業得標占 55.67%、證券業 36.33%'),
}

CASES = [
 C(case_id='a39-tw-fxgain-tax-example', entry_id='foreign-currency-deposit', case_name='高雄國稅局範例：1,200 萬元存美元，利息 40 萬、匯差 80 萬要分開報稅', country='TW', operator_name='財政部高雄國稅局', operator_type='政府機關',
   business_model='個人把台幣換成美元存一年定存，到期結售換回台幣', asset_type='外幣定存', reporting_period='範例期間 2022~2023 年，2024/8/16 報導', original_currency='TWD', accessed_at=D,
   source_type='媒體報導國稅局說明', evidence_type='J', source='a39-ltn-ntb-fxgain', metrics=[],
   calculation_method='1,320 萬減 1,200 萬等於 120 萬元；其中利息所得 40 萬元、匯差的財產交易所得 80 萬元。',
   case_limitations='這是說明課稅的範例，不是真實投資人的成績。那段期間美元走強，台幣升值時匯差會變成虧損；報導沒有寫虧損怎麼扣除。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='利息有銀行憑單，匯差沒有，要自己保留換匯水單並在次年 5 月申報。'),
 C(case_id='a39-tw-ctbc-mmf-202612', entry_id='money-market-fund', case_name='中國信託華盈貨幣市場基金：近一年 1.57%，近三個月 0.43%', country='TW', operator_name='中國信託投信', operator_type='投信基金',
   business_model='把資金放在銀行存款、短期票券與附買回，收益反映在淨值', asset_type='貨幣市場基金', reporting_period='截至 2026/12/18 頁面更新', original_currency='TWD', accessed_at=D,
   source_type='基金資訊平台', evidence_type='E', source='a39-yahoo-mmf-ctbc', metrics=[],
   calculation_method='採用頁面所列報酬。近三個月 0.43% 乘 4 約 1.72%，只是粗略年化，沒有列為報酬指標。',
   case_limitations='這是過去報酬，央行 12/18 起實施的升息幾乎還沒有反映。頁面沒有寫保管費與贖回入帳天數。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='最低申購 10 萬元、管理費 0.10%；沒有存款保險。'),
 C(case_id='a39-tw-00919-2026', entry_id='high-dividend-etf', case_name='00919：2026 年配 4.13 元，第三季預估組成全是資本利得', country='TW', operator_name='群益投信', operator_type='投信基金',
   business_model='持有高股息股票，每季把股利與已實現價差分配給持有人', asset_type='台股 ETF', reporting_period='2026 年四次除息', original_currency='TWD', accessed_at=D,
   source_type='媒體整理', evidence_type='E', source='a39-myfin-00919', src2='a39-ctee-etf-1214', metrics=[],
   calculation_method='0.78＋1.00＋1.10＋1.25＝4.13 元；除以 12/11 收盤 26.49 元約 15.6%。這是配息率，不是報酬率，所以沒有列為報酬指標。',
   case_limitations='第三季組成是公告的預估值，第四季組成沒有查到。2025 年只配 2.52 元，下修過；2026 年的高配息不能往後推。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='已實現資本利得和國內股利課稅不同，要看收益分配通知書。'),
 C(case_id='a39-tw-006208-2026', entry_id='market-cap-etf', case_name='006208：近一年含息報酬 53.09%，跟 0050 幾乎一樣', country='TW', operator_name='富邦投信', operator_type='投信基金',
   business_model='追蹤台灣市值前 50 大公司，7 月與 11 月除息', asset_type='台股 ETF', reporting_period='截至 2026/11/27', original_currency='TWD', accessed_at=D,
   source_type='媒體報導', evidence_type='E', source='a39-wantrich-tw50', src2='a39-ltn-006208-split', metrics=[],
   calculation_method='採用報導所列含息報酬，0050 同期為 53.01%。最近一次配息 3.88 除以 235.05 元約 1.65%。',
   case_limitations='這是大多頭的一年，不代表未來。總費用率只寫略高於 0050。分割案 12/18 已通過，倍數尚未定案（各報導推估 6 至 8 倍）。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='兩檔內容幾乎相同，不必為了分散而兩檔都買。'),
 C(case_id='a39-tw-30y-gov-202611', entry_id='government-bond', case_name='台灣 30 年期公債：11 月最高得標 2.267%，近四年新高', country='TW', operator_name='中央政府（中央銀行經理標售）', operator_type='政府機關',
   business_model='標售 30 年期公債，持有人每年領固定利息、到期領回面額', asset_type='中央政府公債', reporting_period='2026/11/4 標售', original_currency='TWD', accessed_at=D,
   source_type='標售結果（新聞）', evidence_type='J', source='a39-udn-30y-1104', src2='cbc-gb-30y-11510', metrics=[],
   calculation_method='採用報導的最高 2.267% 與加權平均 2.146%；投標 278 億除以發行 150 億約 1.85 倍。票面 2.250% 取自央行公告。',
   case_limitations='這是央行 12 月升息前的標售，不是目前的市場殖利率。中途賣出價格會隨利率變動。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='得標主力是銀行與證券業；個人以小額預約或向公債部門議價購買。'),
]

_P = '沿用站內既有紀錄：'
SEARCH_LOG = {
 'foreign-currency-deposit': dict(markets=['TW', 'HK'], queries=['美元定存 利率 2026年12月 聯準會升息 銀行 調升 外幣存款 牌告 一年期', '外匯定期存款 最低起存額 美金 1,000元 兆豐銀行 OR 第一銀行 OR 合作金庫 OR 華南銀行 外匯存款 說明 未滿一個月不計息 中途解約八折 官網', '國稅局 外幣定存 到期 匯兌損益 財產交易所得 利息所得 個人 綜合所得稅 外幣存款 換回新臺幣 申報'], date=D, found=True, note='本次新查台灣的專案利率與課稅。臺銀外幣牌告頁需要授權而沒有讀到，沒有升息後的牌告，也沒有大型銀行官網的起存額。' + _P + '香港定存利率。'),
 'money-market-fund': dict(markets=['TW', 'HK', 'US'], queries=['貨幣市場基金 年化報酬率 2026年12月 央行升息 新台幣 投信 近一年 殖利率'], date=D, found=True, note='本次新查台灣，讀到中國信託華盈 12/18 資料。' + _P + '美國 ICI 規模與香港港元基金。'),
 'high-dividend-etf': dict(markets=['TW', 'JP', 'US'], queries=['00919 00878 0056 2026年12月 配息 公告 收益平準金 配息組成 費用率 除息'], date=D, found=True, note='本次新查台灣 00919。0056、00878、00919 的最新費用率沒有查到。' + _P + '美國 SCHD 與日本 1489。'),
 'market-cap-etf': dict(markets=['TW', 'US'], queries=['006208 富邦台50 2026 配息 費用率 經理費 11月 除息 0050 比較'], date=D, found=True, note='本次新查台灣 006208。12/18 分割案已通過、倍數未定；確切費用率沒有查到。' + _P + '美國 VOO。'),
 'monthly-distribution-fund': dict(markets=['TW', 'JP'], queries=['投信投顧公會 基金配息 本金 揭露 規範 配息組成項目 近12個月 可分配淨利益 廣告 警語 年化配息率 管理規章'], date=D, found=True, note='本次新查台灣規範，讀到 ETF 平準金指引報導與金管會檢查手冊異動版，沒有新增案例，也沒有讀到公會對本金配息揭露的完整條文。' + _P + '日本調降配息與台灣境外基金。'),
 'government-bond': dict(markets=['TW', 'JP', 'US'], queries=['台灣 10年期公債殖利率 2026年12月 央行升息 標售 得標利率 12月'], date=D, found=True, note='本次新查台灣，讀到 11/4 的 30 年期標售；12/17 升息後的殖利率沒有查到。' + _P + '日本個人國債與美國 10 年期標售。'),
}
