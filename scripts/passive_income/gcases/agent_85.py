"""研究代理人 85：台灣（TW）補缺案例——智能販賣機加盟、加水站加盟、共享行動電源、咖啡販賣機、法規資料庫爭議；另補美國自助洗寵設備商。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'
J = 'https://judgment.judicial.gov.tw/FILES/'

SOURCES = {
 'a85-pcdv-114-489': dict(t='臺灣新北地方法院 114 年度重訴字第 489 號民事判決（2025/11/27）', u=J + 'PCDV/114%2c%e9%87%8d%e8%a8%b4%2c489%2c20251127%2c1.pdf', g='A',
     note='加盟智能販賣機：冷凍機 4 台 240 萬元、加熱機 4 台 340 萬元、加熱機 1 台 75 萬元，共 655 萬元；加盟主主張總部承諾每台每月獲利 3 萬元，法院認為證據不足；總部沒能證明機台已落機，判決返還 6,446,274 元與利息；沒有實際月營收'),
 'a85-tcdv-111-26': dict(t='臺灣臺中地方法院 111 年度訴字第 26 號民事判決（2023/12/28）', u=J + 'TCDV/111%2c%e8%a8%b4%2c26%2c20231228%2c1.pdf', g='A',
     note='自助加水設備未稅 72 萬元、營業稅 36,000 元、跑馬燈 21,000 元，共付 777,000 元；另付第三方場地保證金 15,000 元與水電費 36,000 元；設備裝好但賣方沒交鑰匙，也沒協助申請設站，判決返還 777,000 元與利息'),
 'a85-tcdv-114-2156': dict(t='臺灣臺中地方法院 114 年度訴字第 2156 號民事判決（2026/02/02）', u=J + 'TCDV/114%2c%e8%a8%b4%2c2156%2c20260202%2c1.pdf', g='A',
     note='2023 年 2 月簽三份加水站加盟合約，機型標價 68 萬元，每份付 20 萬元；2023 年 7 月終止；法院認定沒有詐欺，每份扣款超過已付的 20 萬元，請求全部駁回'),
 'a85-bnext-beecharge': dict(t='數位時代：蜂電綠能共享行動電源（2022/08/15）', u='https://www.bnext.com.tw/article/70998/bee-charge-meet-startup', g='B',
     note='高雄、屏東、台南、台中與澎湖超過 200 處站點、會員 7,000 多人；與合作店家互不收費，也不付租金；收入主要是租借費'),
 'a85-foodnext-cama': dict(t='食力：智慧咖啡販賣機進駐國軍營區（2026/09/30）', u='https://www.foodnext.net/column/columnist/paper/6851202845', g='B',
     note='CAMA CAFE 與販賣機營運商新樂點、國防部福利事業管理處合作，先在 9 個營區設智慧咖啡販賣機，2026 年 9 月起推出優惠方案；沒有投資與杯數'),
 'a85-bnext-lawsnote': dict(t='數位時代：Lawsnote 二審全部無罪（2026/12）', u='https://www.bnext.com.tw/article/93337/lawsnote-lawbank-second-instance-acquittal', g='B',
     note='2026/12/3 二審撤銷有罪與 1 億 545 萬 1,644 元連帶賠償；一審創辦人分別判 4 年與 2 年、公司罰金 150 萬元；團隊為免假執行籌出約 1.05 億元擔保金；刑事仍可上訴'),
 'a85-mirror-lawbank': dict(t='鏡週刊：七法改判無罪，法源將請求上訴（2026/12/03）', u='https://www.mirrormedia.mg/story/20261203-161inv-180831', g='B',
     note='法源表示收到判決書後將請求檢察官提起第三審上訴；報導時還沒有上訴'),
 'a85-iclean-roi': dict(t='iClean Dog Wash：美元版財務試算（設備商官方頁）', u='https://icleandogwash.com/en/financial-usd', g='C',
     note='設備商說法：每次 10 分鐘 10 美元，水電與洗劑 1.20 美元，平均每週 35 次，年利潤 16,016 美元，1.5 年內回本；美國租賃每月約 250 美元；沒有公布機台售價，也沒扣店租與人力'),
}
TW = dict(country='TW', original_currency='TWD', accessed_at=D)
CASES = [
 C(case_id='a85-tw-smart-vending-refund', entry_id='unmanned-store', case_name='加盟 9 台智能販賣機付 655 萬元，多數沒落機，法院判退約 645 萬元', city='新北', operator_name='加盟主（判決當事人，匿名處理）', operator_type='加盟主（公司）',
   business_model='付加盟金買斷智能販賣機，由總部找點位、補貨與營運，再按月結算', asset_type='冷凍與加熱型智能販賣機', asset_count='9 台', reporting_period='2022/10 簽約～2025/11 判決', source_date='2025-11-27', source_type='法院判決', evidence_type='J', source='a85-pcdv-114-489', initial_capital=6_550_000, metrics=[], outcome='一審判決返還加盟金',
   calculation_method='加盟金 240＋340＋75＝655 萬元；判決返還 6,446,274 元，約占 98.4%（本站換算），另加年息 5%。每台平均約 72.8 萬元。',
   case_limitations='單一爭議個案、一審判決；沒有實際月營業額。加盟主主張的每台每月獲利 3 萬元，法院認為沒有足夠證據。判准不等於已經拿到錢。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='簽約前要把落機期限、點位與退款條件寫清楚；同一家公司也被公平會認定廣告不實；其他案件中，也有加盟主因為合約沒寫期限而敗訴。', **TW),
 C(case_id='a85-tw-water-station-key', entry_id='water-refill-station', case_name='72 萬元加水設備裝好卻沒拿到鑰匙，買家打官司拿回 77.7 萬元', city='台南', operator_name='加水設備買家（判決當事人，匿名處理）', operator_type='個人',
   business_model='在加盟展買自助加水設備，由賣方安裝，場地由另一家公司代尋', asset_type='自助加水設備', asset_count='1 台', reporting_period='2021/04 簽約～2023/12 判決', source_date='2023-12-28', source_type='法院判決', evidence_type='J', source='a85-tcdv-111-26', initial_capital=828_000, metrics=[], outcome='解約，判決返還價金',
   calculation_method='設備 72 萬＋營業稅 3.6 萬＋跑馬燈 2.1 萬＝77.7 萬元；另付場地保證金 1.5 萬與水電費 3.6 萬元，合計投入 82.8 萬元（本站加總）。',
   case_limitations='單一爭議個案、一審判決；沒有加水量、月營收與場租，不能推算報酬。設備價格是 2021 年加盟展的售價。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='設備買到手不等於能開站：還要有場地租約、設站核備、衛生管理人員與水質檢測文件。', **TW),
 C(case_id='a85-tw-water-franchise-lost', entry_id='water-refill-station', case_name='簽三份加水站加盟約付 60 萬元，反悔後一毛沒退', city='台中', operator_name='加盟主（判決當事人，匿名處理）', operator_type='個人',
   business_model='加盟加水站服務據點，先付每份 20 萬元，設備與教育訓練由總部提供', asset_type='加水站加盟合約', asset_count='3 份合約', reporting_period='2023/02 簽約～2026/02 判決', source_date='2026-02-02', source_type='法院判決', evidence_type='J', source='a85-tcdv-114-2156', initial_capital=600_000, metrics=[], outcome='加盟主敗訴',
   calculation_method='每份合約 20 萬元 × 3＝60 萬元。法院認為依合約可扣的金額已超過每份已付的 20 萬元，所以不用退款。',
   case_limitations='單一爭議個案、一審判決；判決沒有月營收，也沒有認定總部有保證獲利。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='加盟展當場簽多份合約的風險很高。簽約前先算清楚反悔要扣多少，並要求帶回合約看幾天。', **TW),
 C(case_id='a85-tw-beecharge', entry_id='power-bank-kiosk-host', case_name='蜂電綠能：中南部 200 多站，和店家互不收費', city='高雄', operator_name='蜂電綠能', operator_type='新創公司',
   business_model='在店家放共享行動電源站，向使用者收租借費；和店家不收費也不付租金', asset_type='共享行動電源站', asset_count='逾 200 處站點、會員 7,000 多人', reporting_period='2022 年 8 月報導', source_date='2022-08-15', source_type='媒體報導', evidence_type='H', source='a85-bnext-beecharge', metrics=[],
   calculation_method='只記錄報導的站點數、會員數與合作條件，沒有推算營收。',
   case_limitations='沒有租借次數、費率、營收與獲利；是 2022 年的合作條件，現在要重新詢問。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='和大型平台的說法一致：店家得到的是客人方便，不是租金收入。', **TW),
 C(case_id='a85-tw-cama-military', entry_id='automated-coffee-kiosk', case_name='CAMA CAFE 咖啡販賣機：先進 9 個國軍營區', operator_name='CAMA CAFE 與販賣機營運商', operator_type='連鎖品牌與營運商',
   business_model='品牌供應咖啡豆，販賣機營運商負責設機與維運，場地方提供營區點位', asset_type='智慧咖啡販賣機', asset_count='9 個營區', reporting_period='2026 年 9 月起', source_date='2026-09-30', source_type='媒體報導', evidence_type='H', source='a85-foodnext-cama', metrics=[],
   calculation_method='只記錄導入營區數與分工，沒有推算杯數或營收。',
   case_limitations='沒有機台數、投資額、杯數、售價與分潤，無法判斷獲利。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='封閉場地有固定人流，但點位是品牌、營運商和機關直接談定，個人很難單獨取得。', **TW),
 C(case_id='a85-tw-lawsnote-2026', entry_id='data-licensing', case_name='七法與法源案：資料來源爭議打了 5 年，二審撤銷 1.05 億元賠償', operator_name='七法股份有限公司（Lawsnote）', operator_type='新創公司',
   business_model='蒐集公開法規與判決，做成法律搜尋服務向使用者收費', asset_type='法規資料庫', asset_count='爭議資料 331,524 筆', reporting_period='2021 年搜索～2026/12/03 二審', source_date='2026-12', source_type='媒體報導', evidence_type='H', source='a85-bnext-lawsnote', src2='a85-mirror-lawbank', metrics=[], outcome='二審無罪，仍可上訴',
   calculation_method='一審連帶賠償 105,451,644 元，二審撤銷。只引用報導數字，沒有推算公司營收。',
   case_limitations='案件還可以上訴，不是最後結果；報導沒有公布公司的訂閱收入。二審沒有說商業爬蟲一律合法。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='賣資料前要先確認來源授權。就算最後沒事，五年官司與上億元擔保金也足以拖垮小公司。', **TW),
 C(case_id='a85-us-iclean-roi', entry_id='self-service-pet-wash', case_name='iClean 自助洗狗機：設備商說平均每週 35 次、每次 10 美元', country='US', operator_name='iClean Dog Wash', operator_type='設備供應商', original_currency='USD', accessed_at=D,
   business_model='把投幣或刷卡的自助洗狗機放在店面，飼主按 10 分鐘付費', asset_type='自助寵物洗澡設備', reporting_period='2026-12-23 查閱', source_type='設備商官方試算', evidence_type='F', source='a85-iclean-roi', metrics=[],
   calculation_method='35 次 × 52 週 ×（10－1.20）美元＝16,016 美元，與頁面相符。這個數字沒有扣店租、清潔人力、維修與稅，不是淨利。',
   case_limitations='發言者就是賣機器的人；沒有公布機台售價與樣本數，1.5 年回本無法驗證。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='換成台灣每次 200 元、同樣每週 35 次，扣場租、清潔與折舊後大約只是打平，試算見研究頁。'),
]
def S(q, found=True, note=None, markets=('TW', 'US')):
    d = dict(markets=list(markets), queries=q, date=D, found=found)
    if note: d['note'] = note
    return d
SEARCH_LOG = {
 'unmanned-store': S('無人商店 台灣 2026 單店 營收 加盟金；判決 無人商店 加盟 智能販賣機 價金；智能販賣機 月營業額 點位 抽成'),
 'self-service-pet-wash': S('寵物自助洗澡 收費 投幣 台灣；洗多多 收費；自助洗狗機 判決 買賣；self service dog wash machine price', True, '台灣單次收費仍未查到。'),
 'power-bank-kiosk-host': S('共享行動電源 店家 分潤 比例 台灣 2026', True, '沒有查到場主分潤比例。', ('TW',)),
 'automated-coffee-kiosk': S('咖啡販賣機 加盟 2026；智慧咖啡販賣機 每日杯數；判決 咖啡自動販賣機 加盟', True, '沒有查到單台杯數。', ('TW',)),
 'ice-vending': S('自動售冰機 台灣 價格；判決 製冰 冰塊販賣機；食用冰塊 自動販賣機 釣具行；ice vending machine price', False, '只查到外銷機台標價與美國販賣櫃售價，沒有台灣案例，因此不建立案例。'),
 'water-refill-station': S('判決 加水站 設備 買賣價金；加水站 頂讓 二手；加水站 加盟 月營收', True, '月營收仍未查到。', ('TW',)),
 'data-licensing': S('七法 法源 二審 無罪 上訴 2026', True, '只更新既有爭議案。', ('TW',)),
}
