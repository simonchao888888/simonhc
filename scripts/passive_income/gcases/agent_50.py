"""研究代理人 50：自動販賣機、自助寵物洗澡、製冰販賣機、加水站、船舶出租、航空器租賃。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a50-nthu-vending-tender': dict(t='國立清華大學：販賣機設置案投標須知（案號 AF-1150610，115 年 7 月）', u='https://affairs.site.nthu.edu.tw/var/file/165/1165/img/4504/615041616.pdf', g='A',
     note='押標金 1 萬元、履約保證金 15 萬元、契約 5 年、擬增購年限 3 年、廠商自行維修；每台每月租金、台數與電費不在這份文件'),
 'a50-aercap-q3-2026': dict(t='AerCap 2026 年第三季業績新聞稿（Finviz 轉載，2026/10/28）', u='https://finviz.com/news/409798/aercap-holdings-nv-reports-another-record-quarter-for-the-third-quarter-2026-and-raises-2026-guidance', g='B',
     note='總租賃營收 19.65 億美元、淨利 9.49 億美元、ROE 20%、出售利益 3.53 億美元、折舊攤銷 6.49 億美元、利息 4.75 億美元、季度股息 0.40 美元、每股盈餘 6.17 美元'),
}

CASES = [
 C(case_id='a50-tw-nthu-vending-2026', entry_id='vending-machine', case_name='清華大學販賣機標案：一簽 5 年，履約保證金 15 萬元', country='TW', city='新竹', operator_name='國立清華大學（招標機關）', operator_type='公立大學',
   business_model='學校提供校園場地，得標廠商設置並維護販賣機，依標價按月付費', asset_type='自動販賣機場地', reporting_period='115 年 7 月招標，契約 5 年', original_currency='TWD', accessed_at=D,
   source_date='2026-07', source_type='官方投標須知', evidence_type='J', source='a50-nthu-vending-tender', metrics=[], outcome='本次只讀到招標文件，沒有查決標結果',
   calculation_method='只記錄契約條件：押標金 10,000 元、履約保證金 150,000 元、契約期限 5 年。未計算報酬。',
   case_limitations='每台每月價格、台數與電費寫在另一份文件，本次沒有讀到；也沒有廠商營收。保證金不是費用，但會占用資金。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='這是一所大學的條件，其他學校、醫院與機關要看各自的招標公告。'),
 C(case_id='a50-global-aercap-2026q3', entry_id='aircraft-leasing', case_name='AerCap 2026 年第三季：租金持平，賣資產另賺 3.53 億美元', country='GLOBAL', operator_name='AerCap Holdings N.V.', operator_type='上市公司',
   business_model='買飛機、引擎與直升機租給航空公司，並在適當時機賣出', asset_type='飛機、引擎與直升機', asset_count='自有、訂購與代管共 3,482 項', reporting_period='2026 年第三季（單季）', original_currency='USD', accessed_at=D,
   rental_revenue=1_965_000_000, depreciation=649_000_000, financing_cost=475_000_000, net_profit=949_000_000, source_date='2026-10-28', source_type='公司業績新聞稿轉載', evidence_type='C', source='a50-aercap-q3-2026',
   metrics=[M('ROE', 20, '公司公布值，未讀到分子定義', '股東權益（未讀到計算口徑）', '2026 年第三季', pre_tax=False, incl_dep=True, note='公司公布值；調整後為 22%')],
   calculation_method='租賃營收 19.65 億扣折舊攤銷 6.49 億與利息 4.75 億，剩 8.41 億美元，還沒扣租賃、管理費用與稅；另有出售利益 3.53 億美元。',
   case_limitations='這是企業整體單季數據，不是個人買飛機或買股票的報酬。出售利益每季變動很大；本次沒有讀到同季續租率。',
   taiwan_applicability='目前不具充分可行性', taiwan_notes='個人無法複製這種規模，只能透過海外券商買股票，承擔股價與匯率波動。'),
]

_PRE = '設備售價與營收在 2026-12-19 已查無，依規則不重查。'
SEARCH_LOG = {
 'vending-machine': dict(markets=['TW'], queries=['自動販賣機 銷售 統一發票 開立 規定 國稅局 飲料 食品 免用 小規模 2026', '自動販賣機 設置場地 標租 底價 權利金 每台每月 公告 115年 學校 醫院'], date=D, found=True, note='讀到發票規定報導與清大標案須知；雲林教養院文件無法讀取、臺南大學文件已失效，每台月租底價沒有查到。國際比較沿用站內日本台數統計。'),
 'self-service-pet-wash': dict(markets=['TW'], queries=['自助洗寵物 店 台灣 收費 每次 分鐘 元 加盟 投資 自助洗狗 2025 2026'], date=D, found=True, note='只找到一家業者的洗澡加剪毛價格，沒有自助洗的收費與加盟資料。國際比較沿用站內美國設備商案例。' + _PRE),
 'ice-vending': dict(markets=['TW'], queries=['衛生局 冰塊 抽驗 不合格 大腸桿菌群 食安法 罰鍰 3萬 2026 食用冰塊 製冰機 清潔'], date=D, found=True, note='讀到高雄市飲冰品抽查與罰鍰，沒有新增案例。國際比較沿用站內美國 IceBorn。' + _PRE),
 'water-refill-station': dict(markets=['TW'], queries=['加水站 稽查 水質 不合格 罰鍰 全市 家數 自治條例 衛生局 2026 加水站 抽驗'], date=D, found=True, note='讀到臺北市加水站抽驗結果；臺中市查核彙整表無法讀取，家數與罰鍰沒有查到。國際比較沿用站內美國 Watermill。' + _PRE),
 'vessel-leasing': dict(markets=['TW'], queries=['船舶法 修正 非自用遊艇 載客 三讀 2026 遊艇 交通部航港局 放寬'], date=D, found=True, note='只讀到引水法修正，沒有查到放寬非自用遊艇營運的公告。國際比較沿用站內德國船舶基金與美國包船試算。'),
 'aircraft-leasing': dict(markets=['GLOBAL'], queries=['AerCap third quarter 2026 results basic lease rents net income lease extension rate'], date=D, found=True, note='更新 AerCap 2026 年第三季；日本與德國個人商品沿用站內案例。'),
}
