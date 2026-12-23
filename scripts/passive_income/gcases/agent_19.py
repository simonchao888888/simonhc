"""研究代理人 19：半導體設備租賃、醫療設備租賃、鷹架出租、音響出租、活動設備出租、冷鏈倉儲。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a19-xinxin-2024': dict(t='芯鑫融資租賃有限責任公司 2024 年度已審財務報表（安永華明）', u='https://pdf.dfcfw.com/pdf/H2_AN202609151829407285_1.pdf', g='A',
     note='2024 年營業收入 2,647,306,415 元人民幣（2023 年 2,689,368,293 元）、合併淨利 30,364,779 元、歸母淨利 27,130,844 元、總資產 67,444,323,374 元；長期應收售後租回款淨額 39,761,300,666 元；營業租賃租出機器設備帳面價值 2,253,381,284 元（2023 年 2,594,906,426 元）；短期借款利率 2.40%~3.90%、長期 2.31%~4.65%；承租方也包含能源公司；沒有逐筆租賃利率'),
 'a19-tpe-hospital-lease': dict(t='臺北市立聯合醫院購置醫療儀器及醫療儀器租賃案審核作業要點', u='https://laws.gov.taipei/Law/LawSearch/LawArticleContent/FL034189', g='A',
     note='民國 106/6/26 修正、7/1 生效，頁面未能確認是否為現行版本；醫院提供場所、水電與專業人員，廠商提供儀器、耗材、試劑、維護與訓練；第 9 點固定或浮動租金，最高不超過該儀器收入總額 80%；租期參考財物標準分類最低使用年限；第 10 點契約滿一年後連續追蹤三年'),
 'a19-pro360-scaffold': dict(t='PRO360：鷹架出租服務與行情（2025-12-10 更新）', u='https://www.pro360.com.tw/category/scaffolding_rental', g='C',
     note='每月 500~15,000 元、頁面平均 7,750 元（恰為上下限中點）；移動式每座每月單層 2,000~4,000、雙層 5,000~7,000、三層 8,000~10,000、四層 9,000~15,000 元；主架每片 100~300、水平踏板 200~400 元；搭設每人每日 1,500~2,500 元；一家業者活動架每座 1,850 元（自組自取）、每座每日 50 元、運費北部一趟 1,500 元、竹苗 2,500 元；平台參考價，非成交統計'),
 'a19-pro360-sound': dict(t='PRO360：音響租借費用（2025-02-05 更新）', u='https://www.pro360.com.tw/price/sound_equipment_hiring', g='C',
     note='每次 6,500~50,000 元，圖表中間值 28,250 元（恰為上下限中點）；10~80 人 6,500~12,000 元含 1~2 名技術人員；80~200 人 12,000~15,000；200~500 人 25,000~50,000；500 人以上 10 萬元起；單租無線麥克風 500~2,000、主動式喇叭 2,000~3,000、混音器 2,000 元，頁面未註明單位；平台參考價，非成交統計'),
 'a19-pro360-tent': dict(t='PRO360：活動帳篷出租行情（2025-12-10 更新）', u='https://www.pro360.com.tw/category/event_tent_rental', g='C',
     note='每頂 1,000~30,000 元、頁面平均 15,500 元（恰為上下限中點）；約一桌 1,000~2,000、約五桌 7,000~14,000、約十五桌 15,000~30,000 元；沒有桌椅、舞台、發電機租價；平台參考價，非成交統計'),
 'a19-chienshing-cold': dict(t='科技新報（今周刊）：建新國際新科智慧物流多溫層倉（2026/11/22）', u='https://technews.tw/2026/11/22/chienshing/', g='B',
     note='首期投資超過 32 億元、地上八層、總樓地板逾 1.8 萬坪、逾 2 萬棧板位、溫度 ±25°C；2023 年中動工、2026 年 8 月啟用；打樁多花 2 億元、成本超支逾三成；公司預估年底招商率六成、隔年二期成熟後合計年營收突破 4 億元；多溫層收費可比一般倉高約三成；毛利率五成是業界人士的展望，不是實績；全文未完'),
}

_PLAT = '平台整理的參考報價，不是成交統計；不同業者所含人力、運費與天數不同，也沒有出租率與成本。'

CASES = [
 C(case_id='a19-cn-xinxin-2024', entry_id='semiconductor-tool-leasing', case_name='芯鑫租賃：主打半導體產業鏈，2024 年淨利率約 1.1%', country='CN', operator_name='芯鑫融資租賃有限責任公司', operator_type='企業（國有資本參股）',
   business_model='以售後租回、直接租賃等方式，為半導體產業鏈提供設備融資', asset_type='半導體等機器設備與租賃應收款', reporting_period='2024 年度', original_currency='CNY', accessed_at=D,
   gross_revenue=2647306415, net_profit=30364779,
   source_type='經審計財務報表', evidence_type='C', source='a19-xinxin-2024', outcome='營運中・營收下滑',
   metrics=[M('net_profit_margin', 1.1, '合併淨利 3,036 萬元人民幣', '營業收入 26.47 億元人民幣', '2024 年度', pre_tax=False, leverage='公司層級、含大量借款', incl_dep=True, note='本站換算')],
   calculation_method='淨利率＝合併淨利 30,364,779 ÷ 營業收入 2,647,306,415（本站換算，四捨五入）。',
   case_limitations='企業整體數字，含能源等非半導體客戶，也含借款利息與總部費用；不是單一機台的出租報酬，更不是個人可參與的產品。',
   taiwan_applicability='目前不具充分可行性', taiwan_notes='台灣由綜合型租賃公司與設備商承作，沒有查到專營半導體設備的公開財報，也沒有個人參與管道。'),
 C(case_id='a19-tw-tpe-hospital-share', entry_id='medical-equipment-leasing', case_name='臺北市立聯合醫院：儀器租金最高不超過儀器收入的 80%', country='TW', city='臺北', operator_name='臺北市立聯合醫院', operator_type='公立醫院（制度規定）',
   business_model='廠商提供儀器、耗材、試劑與維護，醫院提供場地、水電與人員，以固定或浮動租金計價', asset_type='醫療儀器', reporting_period='民國 106/7/1 生效版本', original_currency='TWD', accessed_at=D,
   source_type='地方政府作業要點', evidence_type='J', source='a19-tpe-hospital-lease', outcome='制度規定・現行與否待確認',
   metrics=[M('revenue_share', 80, '廠商可收的租金（上限）', '該儀器收入總額', '民國 106/7/1 生效版本', note='是上限，不是實際成交比例，也未扣廠商成本')],
   calculation_method='直接採用要點第 9 點的上限，沒有換算。',
   case_limitations='只有制度上限，沒有任何一件契約的實際比例、收入或廠商獲利；版本為 2017 年，引用前須確認是否仍有效。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='廠商須具醫療器材商許可執照並依政府採購程序投標，不適合一般個人。'),
 C(case_id='a19-tw-pro360-scaffold', entry_id='scaffolding-rental', case_name='台灣平台參考價：單層移動式鷹架每座每月 2,000~4,000 元', country='TW', operator_name='PRO360 平台整理', operator_type='媒合平台',
   business_model='移動式與固定式鷹架按月出租，運送與搭設另計', asset_type='施工架', reporting_period='2025-12-10 更新', original_currency='TWD', accessed_at=D,
   source_type='平台價格頁', evidence_type='G', source='a19-pro360-scaffold', outcome='報價參考',
   calculation_method='採頁面級距，不採頁面平均 7,750 元，因為它恰為 500 與 15,000 元的中點。',
   case_limitations=_PLAT, taiwan_applicability='台灣已有成熟市場', taiwan_notes='搭設每人每日另計 1,500~2,500 元，短租案的人力與運費可能超過架料月租。'),
 C(case_id='a19-tw-pro360-sound', entry_id='pa-system-rental', case_name='台灣平台參考價：80 人以下活動音響一次 6,500~12,000 元（是否含技術人員未寫清楚）', country='TW', operator_name='PRO360 平台整理', operator_type='媒合平台',
   business_model='活動音響器材出租加現場技術人員', asset_type='喇叭、混音器、麥克風', reporting_period='2025-02-05 更新', original_currency='TWD', accessed_at=D,
   source_type='平台價格頁', evidence_type='G', source='a19-pro360-sound', outcome='報價參考',
   calculation_method='採頁面依人數區分的級距，未換算報酬率。',
   case_limitations=_PLAT, taiwan_applicability='台灣已有成熟市場', taiwan_notes='報價已含 1~2 名技術人員，不能全部視為器材租金。'),
 C(case_id='a19-tw-pro360-tent', entry_id='event-equipment-rental', case_name='台灣平台參考價：小型活動帳篷一頂 1,000~2,000 元', country='TW', operator_name='PRO360 平台整理', operator_type='媒合平台',
   business_model='活動帳篷依尺寸出租', asset_type='活動帳篷', reporting_period='2025-12-10 更新', original_currency='TWD', accessed_at=D,
   source_type='平台價格頁', evidence_type='G', source='a19-pro360-tent', outcome='報價參考',
   calculation_method='採頁面依尺寸區分的級距，未換算報酬率。',
   case_limitations=_PLAT, taiwan_applicability='台灣已有成熟市場', taiwan_notes='頁面沒有桌椅、舞台與發電機租價；搭拆人力與運費須另外確認。'),
 C(case_id='a19-tw-chienshing-2026', entry_id='cold-chain-storage', case_name='建新國際：32 億元多溫層倉，年底招商率預估六成', country='TW', operator_name='建新國際（新科智慧物流）', operator_type='企業',
   business_model='多溫層倉儲出租與物流服務，客戶含科技、食品與生技', asset_type='八層多溫層智慧倉', asset_count='逾 2 萬個棧板位、逾 1.8 萬坪', reporting_period='2026/8 啟用；2026/11 報導', original_currency='TWD', accessed_at=D,
   source_type='媒體報導', evidence_type='B', source='a19-chienshing-cold', outcome='啟用初期・招商中',
   initial_capital=3200000000,
   calculation_method='首期投資為報導「超過 32 億元」的下限；每板位約 16 萬元＝32 億 ÷ 2 萬（粗算，含建物）。沒有計算報酬率。',
   case_limitations='剛啟用，沒有實際營收、電費與獲利；六成招商率與 4 億元年營收都是公司預估，後者還包含二期。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='企業級投資，成本超支逾三成；客戶包含伺服器機櫃倉儲，不能當成純食品冷鏈的需求證明。'),
]

_OLD = '本輪只補台灣；日本與美國在 2026-12-13 已搜尋。'
SEARCH_LOG = {
 'semiconductor-tool-leasing': dict(markets=['CN', 'TW'], queries=['芯鑫租赁 半导体设备 融资租赁 2025 营业收入 净利润 不良率 评级报告', '半導體 封測廠 機器設備 售後租回 融資租賃 中租 台灣 上市公司 公告 租賃期間 交易金額 設備租賃 2025 2026'], date=D, found=True, note='中國找到芯鑫租賃審計報告；台灣搜尋結果標題沒有可直接使用的租約金額或市場規模，也沒有逐篇打開。'),
 'medical-equipment-leasing': dict(markets=['TW'], queries=['醫療器材管理法 租賃 醫療器材商 許可執照 出租 罰鍰 食藥署 販賣業者 定義', '醫院 儀器設備租賃 決標 磁振造影 租金 每月 按件計酬 合作經營 拆帳 健保 醫療儀器 租賃案'], date=D, found=True, note=_OLD + '找到分帳上限，沒有實際契約的租金與比例。'),
 'scaffolding-rental': dict(markets=['TW'], queries=['施工架 租金 每平方公尺 系統式施工架 租用 搭拆 單價 出租 每月', '職安署 施工架 墜落 職災 死亡人數 2025 2026 營造業 罰鍰 提高 300萬 職業安全衛生法修正'], date=D, found=True, note=_OLD + '沒有取得架料買價、出租率與施工架墜落死亡統計。'),
 'pa-system-rental': dict(markets=['TW'], queries=['活動設備出租 價目表 帳篷 3x3 折疊桌 塑膠椅 舞台 音響 喇叭 出租 一天 元 2026', '噪音管制法 擴音設施 活動 罰鍰 3千元 3萬元 營業場所 娛樂 廟會 音響 環境部 修正 2025 2026'], date=D, found=True, note=_OLD + '沒有取得器材買價與出勤率。'),
 'event-equipment-rental': dict(markets=['TW'], queries=['活動設備出租 價目表 帳篷 3x3 折疊桌 塑膠椅 舞台 音響 喇叭 出租 一天 元 2026', '帳篷出租 價格表 3米x3米 頂 元 折疊桌 張 元 塑膠椅 張 元 舞台 每坪 發電機 運費 出租 報價'], date=D, found=True, note=_OLD + '只查到帳篷租價，沒有桌椅、舞台與發電機租價。'),
 'cold-chain-storage': dict(markets=['TW'], queries=['台灣 冷鏈物流 冷凍倉儲 租金 每棧板 空置 低溫倉 2026 興建 投資 億元 倉位'], date=D, found=True, note=_OLD + '沒有全台冷鏈倉租金與空置統計。'),
}
