"""研究代理人 12：代管服務、自助寄物櫃、共享工作室、夾娃娃機、自動咖啡機、共享充電寶場域。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a12-baselane-pm-fee': dict(t='Baselane：27 Property management fee statistics（2026/09/17 更新）', u='https://www.baselane.com/resources/property-management-fee-statistics', g='C',
     note='引述 iPropertyManagement 調查（80 個都會區、722 個分支，最後更新於 2022 年）：代管費平均為實收租金 8.49%，範圍 3.75%~14%，常見 8%~12%；另引述招租費與管理合併時平均為一個月租金的 70.6%；首年總成本約毛租金 18%~20%'),
 'a12-tochigi-locker': dict(t='栃木市：觀光交流館「蔵なび」投幣式寄物櫃場地租賃契約書格式', u='https://www.city.tochigi.lg.jp/uploaded/attachment/66802.pdf', g='A',
     note='場地約 2.2 平方公尺；期間 2026/4/1 至 2031/3/31；租金為當月銷售額乘貸付料率，每季後付；費率、機種欄位空白；契約結束須回復原狀，出租人解約須 3 個月前書面通知'),
 'a12-sola-fdd-2025': dict(t='1851 Franchise：2025 年 Sola Salons 加盟揭露文件整理（2025/06/17）', u='https://1851franchise.com/sola-salons/sola-salons-2025-fdd-breakdown-2729603', g='B',
     note='平均年營收 2023 年 435,678 美元、2024 年 442,438 美元，中位數為 419,770 與 420,051 美元；首家加盟金 6 萬美元，既有加盟主 4.5 萬美元；權利金為毛營收 5.5%、每月最低 500 美元；文章未列 EBITDA、出租率與關店數'),
 'a12-genda-2026q2': dict(t='GameBusiness.jp：GENDA 2026 年 1 月期第二季累計決算（2025/10/04）', u='https://www.gamebusiness.jp/article/2025/10/04/25192.html', g='B',
     note='2025/2~2025/7 營收 739 億日圓（年增 49.3%）、營業利益 32 億日圓（年增 0.9%）、淨利 3.1 億日圓（年減 77.8%）；折舊 37.57 億日圓、商譽攤銷 16.13 億日圓；提到收購北美 NEN，未單列夾娃娃機收入'),
 'a12-inforich-q1-2026': dict(t='Envalith：INFORICH（9338）部門資料，FY2026 第一季', u='https://envalith.com/en/companies/9338/segments', g='C',
     note='2026 年 1~3 月日本 CHARGESPOT 部門營收 28.21 億日圓、部門利益 5.85 億日圓（分攤共同費用前）、利益率 20.7%，60,548 座、每月平均租借 229 萬次；海外部門營收 14.45 億日圓（含內部）、部門虧損 1.14 億日圓；台灣每月平均租借 48 萬次、月活躍用戶 26.5 萬人；香港 31 萬次、17.7 萬人；頁面未揭露場主分潤'),
 'a12-em-fy2022': dict(t='Smart Share Global（怪獸充電）：2022 年第四季與全年業績新聞稿（2023/04/21）', u='https://markets.financialcontent.com/pennwell.cabling/article/gnwcq-2023-4-21-smart-share-global-limited-announces-fourth-quarter-and-fiscal-year-2022-results', g='B',
     note='2022 年營收 28.4 億人民幣（年減 20.8%）、行銷費用 27.1 億人民幣、營業虧損 6.212 億、淨損 7.112 億；2022 年底 99.7 萬個點位、670 萬顆可用行動電源；行銷費用下降主因之一是付給場地夥伴的進場費與激勵費減少，未揭露金額或比例'),
}

CASES = [
 C(case_id='a12-us-property-management-fee', entry_id='rental-management-service', case_name='美國租賃代管費：平均約實收租金 8.49%', country='US', operator_name='iPropertyManagement 調查（Baselane 彙整）', operator_type='產業調查',
   business_model='代管公司按實收租金比例向房東收月費，另收招租費', asset_type='委託代管的出租住宅', asset_count='722 個分支、80 個都會區', reporting_period='調查最後更新於 2022 年；彙整頁 2026/09/17 更新', original_currency='USD', accessed_at=D,
   source_type='產業統計彙整', evidence_type='D', source='a12-baselane-pm-fee',
   metrics=[M('cost_ratio', 8.49, '每月代管費', '當月實收租金', '調查最後更新於 2022 年', note='房東的成本比例，不是代管業利潤率；調查範圍 3.75%~14%')],
   calculation_method='直接採用彙整頁引述的平均值，未換算或加權。',
   case_limitations='二手彙整、調查較舊；不包含招租費、續約費與修繕加成，也沒有代管公司的人事成本與淨利。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣已有代管業登記與證照制度，但本次沒有查到官方費率統計；美國比例不能直接當成台灣報價。'),
 C(case_id='a12-jp-tochigi-locker-contract', entry_id='self-service-lockers', case_name='栃木市觀光交流館寄物櫃：租金按銷售額乘費率', country='JP', city='栃木市', operator_name='栃木市（出租人）', operator_type='地方政府',
   business_model='地方政府出租館內空間給寄物櫃業者，按月銷售額乘約定費率計租', asset_type='投幣式寄物櫃場地', asset_count='約 2.2 平方公尺，契約格式未填櫃數', reporting_period='契約期間 2026/4/1~2031/3/31', original_currency='JPY', accessed_at=D,
   source_type='地方政府契約書格式', evidence_type='J', source='a12-tochigi-locker',
   calculation_method='摘錄契約計租公式，不推算費率或租金；格式中的費率欄為空白。',
   case_limitations='這是契約格式，沒有實際得標費率、銷售額、使用率與業者利潤。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣公有場地也有寄物櫃租賃契約範本，可參考以營業額計租的設計；實際標租方式以機關公告為準。'),
 C(case_id='a12-us-sola-salons-2024', entry_id='shared-studio', case_name='Sola Salons：加盟館 2024 年平均營收 44.2 萬美元', country='US', operator_name='Sola Salons 加盟館', operator_type='連鎖加盟體系',
   business_model='加盟主承租整館並裝修成獨立沙龍間，再出租給美業工作者', asset_type='獨立沙龍工作室館', reporting_period='2024 年', original_currency='USD', accessed_at=D,
   gross_revenue=442_438, source_type='加盟揭露文件之媒體整理', evidence_type='E', source='a12-sola-fdd-2025',
   metrics=[M('royalty_rate', 5.5, '付給總部的權利金', '加盟館毛營收', '2025 年加盟條件', note='每月最低 500 美元；這是加盟主的成本')],
   calculation_method='營收為文件揭露的每館平均；中位數 420,051 美元。沒有自行推算利潤。',
   case_limitations='只有營收，沒有整館租金、裝修攤提、出租率、關店數與淨利；平均值可能受大館影響。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣已有美業隔間分租廣告，但館的規模、商用租金、建築與消防規定不同，美國營收不能套用。'),
 C(case_id='a12-jp-genda-h1-fy2026', entry_id='claw-machine', case_name='GENDA：營收成長近五成，半年淨利卻減少 77.8%', country='JP', operator_name='株式会社GENDA', operator_type='上市公司',
   business_model='經營遊樂場並透過併購擴張，含北美業務', asset_type='遊樂場與娛樂設施事業', reporting_period='2025 年 2 月~7 月（半年）', original_currency='JPY', accessed_at=D,
   gross_revenue=73_900_000_000, net_profit=310_000_000, depreciation=3_757_000_000, source_type='決算報導', evidence_type='C', source='a12-genda-2026q2',
   metrics=[M('operating_margin', 4.3, '營業利益 32 億日圓', '營收 739 億日圓', '2025/2~2025/7', incl_dep=True, note='本站以公布值相除'),
            M('net_profit_margin', 0.4, '淨利 3.1 億日圓', '營收 739 億日圓', '2025/2~2025/7', pre_tax=False, incl_dep=True, note='本站以公布值相除')],
   calculation_method='利潤率由報導的半年營收、營業利益與淨利相除，四捨五入到小數一位。',
   case_limitations='整個集團的半年數字，沒有單列夾娃娃機收入，也受併購、商譽攤銷與季節影響；不能代表單店或單台。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣以場主與台主分工為主，並有保證取物、商品價值與娛樂稅規定；日本大型遊樂場財務不能當成台灣店家的報酬。'),
 C(case_id='a12-jp-inforich-q1-2026', entry_id='power-bank-kiosk-host', case_name='INFORICH 日本 ChargeSPOT：60,548 座、部門利益率 20.7%', country='JP', operator_name='株式会社INFORICH', operator_type='公司（財報當時上市，2026/6 下市）',
   business_model='平台自有租借機，放在合作店家並向用戶收租借費', asset_type='共享行動電源租借機', asset_count='60,548 座', reporting_period='2026 年 1 月~3 月', original_currency='JPY', accessed_at=D,
   gross_revenue=2_821_000_000, source_type='公司部門資料之第三方整理', evidence_type='C', source='a12-inforich-q1-2026',
   metrics=[M('operating_margin', 20.7, '日本部門利益 5.85 億日圓', '日本部門營收 28.21 億日圓', '2026 年第一季', note='分攤集團共同費用前的部門利益率，不是公司淨利率，也不是場主報酬')],
   calculation_method='採來源列出的部門數字與利益率。',
   case_limitations='平台經營者的單季部門數字，未扣共同費用；沒有揭露付給店家的金額。海外部門同期虧損 1.14 億日圓。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣同品牌 2026 年第一季每月平均約 48 萬次租借；較早報導稱店家拿不到分潤，所以平台利潤與場主收入是兩回事。'),
 C(case_id='a12-cn-energy-monster-2022', entry_id='power-bank-kiosk-host', case_name='怪獸充電：付費爭取場地，2022 年仍虧損 7.1 億人民幣', country='CN', operator_name='Smart Share Global Limited', operator_type='上市公司',
   business_model='在商家放置租借機，支付場地夥伴進場費與激勵費，向用戶收租借費', asset_type='共享行動電源與租借機', asset_count='99.7 萬個點位、670 萬顆可用行動電源', reporting_period='2022 年', original_currency='CNY', accessed_at=D,
   gross_revenue=2_840_000_000, net_profit=-711_200_000, source_type='公司業績新聞稿', evidence_type='C', source='a12-em-fy2022', outcome='2022 年虧損',
   metrics=[M('cost_ratio', 95.4, '行銷費用 27.1 億人民幣', '營收 28.4 億人民幣', '2022 年', note='行銷費用含場地夥伴、網路夥伴費用與人事等，不是場主分潤率')],
   calculation_method='行銷費用除以營收為本站計算；營收為公布的約數；淨利欄的負數代表淨損 7.112 億人民幣。',
   case_limitations='2022 年的舊資料，不代表現況；沒有揭露付給場主的金額與比例，無法換算單店收入。',
   taiwan_applicability='資料不足', taiwan_notes='顯示中國平台曾付費取得場地，但台灣公開報導描述的模式不付分潤，不能假設台灣店家也能收費。'),
]

_PM = 'property management fee percentage survey 2025 2026 average single-family rental monthly rent leasing fee 賃貸 管理委託手数料 5% 国土交通省 調査 大東建託 管理戸数'
_TWPM = '租賃住宅服務業 家數 統計 2026 內政部 包租代管 營業保證金 代管業 資本額 社宅包租代管 代管費 開發媒合費'
SEARCH_LOG = {
 'rental-management-service': dict(markets=['TW', 'US', 'JP'], queries=[_TWPM, _PM], date=D, found=True, note='日本只看到國土交通省文件連結，未開啟內文，所以沒有採用大東建託或日本費率；台灣沒有取得社宅服務費與保證金金額。'),
 'self-service-lockers': dict(markets=['TW', 'JP'], queries=['台鐵 車站 自動寄物櫃 標租 權利金 年租金 底價 捷運 置物櫃 經營權 決標', '日本 コインロッカー 設置 オーナー 手数料 売上 分配 1台 月間売上 稼働率 設置料 収益'], date=D, found=True, note='台灣搜尋只出現商場招商新聞與契約範本，沒有寄物櫃權利金；日本契約的費率欄空白。Luggage Hero 等人工寄物平台本次未搜尋。'),
 'shared-studio': dict(markets=['US'], queries=['Sola Salon Studios OR Phenix Salon Suites franchise disclosure document 2025 average unit revenue occupancy initial investment salon suite rent per week'], date=D, found=True, note='查詢額度用完，本次只搜尋美國一個市場；其他市場待補搜。台灣資料沿用先前已查證的租屋廣告。'),
 'claw-machine': dict(markets=['TW', 'JP'], queries=['財政部 選物販賣機 夾娃娃機 家數 2026 營業稅 查定課徵 娛樂稅 統計', 'クレーンゲーム 市場規模 2025 GENDA OR ラウンドワン 決算 プライズ 売上 構成比 景品原価率 上限1000円'], date=D, found=True, note='沒有查到單台或單店國際損益，採用 GENDA 集團數字；美國業者未另外搜尋。'),
 'automated-coffee-kiosk': dict(markets=['TW', 'US', 'GB'], queries=['無人咖啡機 加盟 2026 台灣 智能咖啡機 設點 抽成 每月杯數 回本 加盟金 自動販賣機 食品業者登錄', 'Coca-Cola 10-K Costa Express machines number revenue 2025 OR Luckin OR Smart Cafe self-serve coffee kiosk operator results'], date=D, found=False, note='查閱可口可樂 2025 年報前段與 Costa 相關報導，都沒有看到 Costa Express 台數、營收或單機利潤；年報後段未讀完，不填任何數字，待補搜。'),
 'power-bank-kiosk-host': dict(markets=['JP', 'TW', 'CN'], queries=['INFORICH ChargeSPOT 2025 annual results Taiwan revenue rental sessions revenue share venue owners operating margin', 'Energy Monster Smart Share Global 20-F power bank incentive fees to location partners percentage of revenue entry fees points of interest utilization'], date=D, found=True, note='兩家公司資料都沒有揭露場主分潤比例。'),
}
