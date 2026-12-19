# agent_06：土地與空間出租（建地、土地、廣告牆面、工業地、地上權），2026-12-19 實際搜尋與讀取
# 所有數字皆取自本次讀到的網頁內文；標「本站換算」者為兩個已揭露數字相除；未揭露欄位一律 None。
from global_cases import C, M

D = '2026-12-19'

SOURCES = {
 'a06-safehold-fy2025': dict(t='Safehold：2025 年第四季與全年業績（Finviz 轉載新聞稿）', u='https://finviz.com/news/308058/safehold-reports-fourth-quarter-and-fiscal-year-2025-results', g='B',
     note='2025 全年營收 3.856 億美元、歸屬普通股股東淨利 1.145 億美元；地租（ground lease）投資組合合計 71 億美元；全年新增投資 4.29 億美元，其中 17 筆新地租約 2.77 億美元；估計未實現資本增值 93 億美元'),
 'a06-lamar-10k-2025': dict(t='Lamar Advertising 2025 年報 Form 10-K（美國 SEC）', u='https://www.sec.gov/Archives/edgar/data/1090425/000109042526000008/lamr-20251231.htm', g='A',
     note='2025 年底承租約 71,500 處戶外廣告用地、自有約 11,200 筆看板下土地；用地年化租金約 3.481 億美元，約占看板淨營收 17%；約 73% 租約在 5 年內到期或需續約；看板結構由公司擁有；全公司 2025 營收 22.662 億美元'),
 'a06-jtc-2h2026': dict(t='新加坡裕廊集團 JTC：2026 下半年工業土地租金表（2026-07-01 生效）', u='https://www.jtc.gov.sg/-/media/project/jtc-cx/corpweb/assets/find-land/land-rates/cx-land-rents-2h2026-with-impt-notes_.pdf', g='A',
     note='單位為每平方公尺每年新幣、含消費稅、容積率 2.5 以下：Tuas View 23.45、West of Jurong River 30.05、Jurong East 66.24、Kallang Basin 82.61；租金按月預付、每年調幅上限 5.5%；房產稅由承租人自行繳納'),
 'a06-livable-teichi': dict(t='東急リバブル：事業用定期借地権とは？メリット・デメリットや注意点（2024-04-18 更新）', u='https://www.livable.co.jp/l-note/?p=11440', g='C',
     note='仲介業者專欄：事業用定期借地權年地租多為空地價格約 6% 前後；普通借地權年地租約為土地固定資產稅 3 倍；一般定期借地權 50 年以上；承租業者倒閉時地主可能要負擔拆除費用'),
 'a06-npa-carbon-lease': dict(t='旺得富：國產署首批自行招標碳匯年底推出（2025-07-31）', u='https://wantrich.chinatimes.com/news/20250731900617-420501', g='B',
     note='國有閒置農業用地標租造林：每宗大於 0.5 公頃、每批總面積大於 20 公頃；年租金為當期申報地價總額 1%；權利金底價每包 60 萬元起；租期 10 年，可續租 3 次，最長 40 年'),
 'a06-hsr-tainan-2025': dict(t='優分析：高鐵台南產業區開發案公告招商（2025-12-31）', u='https://uanalyze.com.tw/articles/4582343872', g='B',
     note='台南歸仁約 9.89 公頃產業專用區以設定地上權招商；經營 50 年、得優先續約 1 次最長 20 年；建蔽率 60%、容積率 300%；簽約後一年起土地租金約 2,700 萬元，第 6 年起權利金每年約 2,000 萬元，合計每年約 4,700 萬元（鐵道局初估）'),
}

CASES = [
 C(case_id='jp-business-teichi-2024', entry_id='building-land-lease', case_name='日本事業用定期借地權：年地租約為空地價格 6% 前後（仲介業者說法）', country='JP', operator_name='東急リバブル（仲介業者專欄）', operator_type='仲介業者整理的市場慣例',
   business_model='地主不蓋建物，把土地定期租給店鋪、物流等事業者，對方自建、到期返還土地', asset_type='事業用建地', asset_count=None, reporting_period='2024-04 更新的專欄內容', original_currency='JPY',
   source_date='2024-04-18', source_type='仲介業者專欄', evidence_type='F', source='a06-livable-teichi',
   metrics=[M('gross_yield', 6.0, '年地租（未扣固定資產稅等成本）', '空地（更地）價格', '2024-04 專欄', note='業者所稱的常見水準，不是成交統計')],
   calculation_method='直接引用專欄所寫的「約 6% 前後」，未自行換算。',
   case_limitations='這是仲介業者的經驗值，沒有樣本數與地區分布，也未扣固定資產稅、都市計畫稅與空置。專欄同時提醒，承租業者倒閉時地主可能要自己拆除建物。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣沒有日本的「事業用定期借地權」專法，到期收回要靠租約、公證或設定地上權約定；日本的 6% 不能當作台灣建地租金報酬率。'),
 C(case_id='tw-npa-base-tender-2026', entry_id='building-land-lease', case_name='國產署基地標租：權利金底價為申報地價 5% 乘以年期', country='TW', operator_name='財政部國有財產署', operator_type='政府機關',
   business_model='國有建築基地公開標租，收訂約權利金與年租金', asset_type='國有非公用建築基地', asset_count=None, reporting_period='2026-12-16 修正版規定', original_currency='TWD',
   source_date='2026-12-16', source_type='官方作業要點', evidence_type='J', source='mof-lease-bid', metrics=[],
   calculation_method='費率為法規條文，未換算報酬率；年租金不得低於逕予出租的年租金，條文頁面未列出百分比。',
   case_limitations='這是政府出租的底價規則，不是決標金額，也不是私人地主的成交租金。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='私人地主可以參考它的契約設計：權利金加年租金、履約保證金、到期前六個月處理地上物。'),
 C(case_id='jp-ordinary-land-rent-2024', entry_id='vacant-land-lease', case_name='日本普通借地：年地租常見約為固定資產稅 3 倍（仲介業者說法）', country='JP', operator_name='東急リバブル（仲介業者專欄）', operator_type='仲介業者整理的市場慣例',
   business_model='地主出租土地，依持有稅的倍數估算地租', asset_type='一般出租土地', asset_count=None, reporting_period='2024-04 更新的專欄內容', original_currency='JPY',
   source_date='2024-04-18', source_type='仲介業者專欄', evidence_type='F', source='a06-livable-teichi', metrics=[],
   calculation_method='「3 倍」是地租相對於持有稅的倍數，不是報酬率，因此不列入報酬率比較。',
   case_limitations='業者經驗值，沒有統計樣本；各地稅基不同，不能換算成固定的土地報酬率。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='可以借用的是檢查方法：先算地價稅，再看租金是稅的幾倍。台灣地價稅的稅基與稅率不同，3 倍不能直接套用。'),
 C(case_id='tw-npa-afforestation-lease-2025', entry_id='vacant-land-lease', case_name='國產署閒置農地標租造林：年租金為申報地價 1%', country='TW', operator_name='財政部國有財產署', operator_type='政府機關',
   business_model='把閒置農業用地整包標租給企業造林，收權利金與年租金', asset_type='國有閒置農業用地', asset_count='每批總面積大於 20 公頃', reporting_period='2025-07 公布的招標條件', original_currency='TWD',
   source_date='2025-07-31', source_type='媒體報導官方招標條件', evidence_type='J', source='a06-npa-carbon-lease', outcome='招標條件公布，決標結果本次未查得', metrics=[],
   calculation_method='年租金為當期申報地價總額 1%，分母是申報地價而不是市價，所以不列為毛收益率。',
   case_limitations='這是政府以造林為目的的低租金方案，且為公布的條件，不是得標金額。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='顯示偏遠閒置農地的租金可以很低；小面積私有農地通常湊不到每批 20 公頃的規模。'),
 C(case_id='us-lamar-site-lease-2025', entry_id='billboard-wall', case_name='Lamar：向地主承租約 71,500 處廣告用地，租金約占看板營收 17%', country='US', operator_name='Lamar Advertising Company', operator_type='上市公司',
   business_model='廣告公司向地主租地立看板、自有看板結構，再把版面賣給廣告主', asset_type='戶外看板用地', asset_count='承租約 71,500 處；看板約 159,300 面', reporting_period='FY2025', original_currency='USD',
   gross_revenue=2_266_200_000, source_date='2026', source_type='年報／10-K', evidence_type='C', source='a06-lamar-10k-2025',
   metrics=[M('cost_ratio', 17.0, '戶外廣告用地年化租金約 3.481 億美元', '看板淨營收', 'FY2025', note='公司年報揭露；這是廣告公司的成本，也就是地主端拿到的比例')],
   calculation_method='17% 為公司揭露值。3.481 億美元除以約 71,500 處，平均每處每年約 4,870 美元（本站換算）；平均值受位置與版面數影響很大。',
   case_limitations='這是廣告公司整體數據，不是單一地主的收入；多為獨立立柱看板用地，與台灣的外牆、屋頂看板不同。租約從逐月到十年以上都有，約 73% 在 5 年內到期或需續約。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='可參考的是「租金占看板營收比例」這個談判角度。台灣沒有查到公開的看板租金統計，美國平均金額不可當成台灣行情。'),
 C(case_id='sg-jtc-land-rent-2h2026', entry_id='industrial-land-lease', case_name='新加坡 JTC：工業土地公告租金每平方公尺每年 23.45 至 87.11 新幣', country='SG', operator_name='JTC Corporation（裕廊集團）', operator_type='政府法定機構',
   business_model='政府持有工業土地，長期出租給企業自建廠房，按月預收地租', asset_type='工業土地', asset_count=None, reporting_period='2026 下半年（2026-07-01 生效）', original_currency='SGD',
   source_date='2026-07-01', source_type='官方公告租金表', evidence_type='J', source='a06-jtc-2h2026', metrics=[],
   calculation_method='取容積率 2.5 以下的費率：Tuas View 23.45、West of Jurong River 30.05、Jurong East 66.24、Paya Lebar iPark 與 Geylang East Central 等 87.11；含消費稅，未換算新台幣。低容積率級距另有更低費率。',
   case_limitations='這是政府機構的公告費率，不是私人地主的收入，也沒有揭露土地取得成本，因此算不出報酬率。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='值得參考的是契約設計：公開費率、按月預付、每年調幅上限 5.5%、房產稅由承租人繳。台灣私有工業地的租金要另外詢價。'),
 C(case_id='us-safehold-2025', entry_id='surface-rights', case_name='Safehold：專門持有土地、收長期地租的美國上市公司', country='US', operator_name='Safehold Inc.', operator_type='上市公司',
   business_model='買下建物底下的土地，長期租給建物所有人收地租；租約到期後可取回土地與建物價值', asset_type='地租（ground lease）土地組合', asset_count='投資組合合計 71 億美元；2025 年新增 17 筆地租約', reporting_period='FY2025', original_currency='USD',
   gross_revenue=385_600_000, net_profit=114_500_000, source_date='2026', source_type='財報新聞稿', evidence_type='C', source='a06-safehold-fy2025',
   metrics=[M('net_profit_margin', 29.7, '歸屬普通股股東淨利 1.145 億美元', '總營收 3.856 億美元', 'FY2025', pre_tax=False, leverage='公司層級、含債務融資', note='本站換算')],
   calculation_method='淨利率＝1.145 億 ÷ 3.856 億＝29.7%（本站換算）。公司另稱未實現資本增值約 93 億美元，這是估計值，不是已收到的現金。',
   case_limitations='公司整體數據含融資成本與其他貸款業務，不等於單一地主設定地上權的報酬。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣的地上權多由國產署等公部門釋出，私人地主少見。美國 ground lease 是租約，台灣地上權是民法物權，要辦理登記，兩者法律性質不同。'),
 C(case_id='tw-hsr-tainan-surface-2025', entry_id='surface-rights', case_name='高鐵台南產業區：9.89 公頃設定地上權，預估每年收約 4,700 萬元', country='TW', city='台南市歸仁區', operator_name='交通部鐵道局', operator_type='政府機關',
   business_model='政府保留土地，設定地上權給開發商經營，收土地租金與分年權利金', asset_type='產業專用區土地', asset_count='約 9.89 公頃', reporting_period='2025-12-31 公告的招商條件', original_currency='TWD',
   source_date='2025-12-31', source_type='媒體報導官方招商公告', evidence_type='J', source='a06-hsr-tainan-2025', outcome='招商公告，決標結果本次未查得', metrics=[],
   calculation_method='土地租金約 2,700 萬元加上第 6 年起每年權利金約 2,000 萬元，合計約 4,700 萬元。若只看土地租金，約為每平方公尺每年 273 元（2,700 萬 ÷ 98,900 平方公尺，本站換算）。',
   case_limitations='金額是招商階段的初步估計，不是得標或已收款金額。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='顯示權利金可以分年收，不一定要一次付清；但這是近 10 公頃的公有地，一般地主難以比照。'),
]

_g = '國有非公用不動產出租 租金率 基地 年息百分之五 申報地價 標租 停車場 國產署 2026'
_j = '事業用定期借地権 地代 相場 固定資産税 3倍 利回り 土地活用 借地借家法 10年以上50年未満 保証金'
_t = '114年度 財產租賃必要費用及損耗標準 43% 土地出租 僅得減除地價稅 財政部'
_s = 'Safehold 2025 annual results ground lease portfolio gross book value annualized yield weighted average lease term rent coverage'
_i = '2026 產業園區 土地出租 租金 每平方公尺 每月 元 只租不售 工業區土地 年租金率 公告'
SEARCH_LOG = {
 'building-land-lease': dict(markets=['TW', 'JP'], queries=[_g, _j, _t], date=D, found=True, note='日本資料為仲介業者經驗值；台灣查到國有基地標租規則，民間建地成交租金沒有公開統計'),
 'vacant-land-lease': dict(markets=['TW', 'JP'], queries=[_g, _j, _t], date=D, found=True, note='查到稅務一般租金標準與國有農地標租條件；個人地主的真實收支案例未查得'),
 'billboard-wall': dict(markets=['US', 'TW'], queries=['Lamar Advertising 10-K 2025 billboard site leases number of leased sites landowners lease expense percent of revenue easements', '廣告物管理自治條例 樹立廣告 屋頂 許可 罰鍰 建築法第95條之3 所有權人 招牌廣告及樹立廣告管理辦法'], date=D, found=True, note='台灣只查法規，未查得看板租金行情；美國為廣告公司財報'),
 'industrial-land-lease': dict(markets=['SG', 'TW'], queries=['JTC land rents and prices 2026 industrial land rent per sqm per month 30-year lease Jurong Tuas', _i], date=D, found=True, note='新加坡為官方公告租金；台灣私有工業地租金未查得'),
 'surface-rights': dict(markets=['US', 'JP', 'TW'], queries=[_s, _j, _i], date=D, found=True, note='台灣案例為招商條件；私人地主設定地上權的收支案例未查得'),
}
