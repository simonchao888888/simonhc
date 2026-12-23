"""研究代理人 69：台灣（TW）補缺案例——無人店、自助洗寵物、咖啡販賣機、冰塊、加水站、嬰兒用品、家電、家具、樂器、遊戲出租。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a69-cna-penghu-ice': dict(t='中央社：澎湖區漁會馬公第三漁港製冰廠落成（2018/08/02）', u='https://www.cna.com.tw/news/aloc/201808020289.aspx', g='B',
     note='製冰廠經費 1 億 3,000 多萬元；製冰桶 1,260 桶、24 小時可產 630 支；每支 130 公斤冰塊收漁民 150 元；冷凍庫 12 間可儲 2,500 支；因水源有限，每日量產只供部分需求；沒有實際銷量與損益'),
 'a69-bt-water-2001': dict(t='今周刊：加水站與水生活館的水生意（2001/12/06）', u='https://www.businesstoday.com.tw/article/category/80393/post/200112060044/', g='B',
     note='業者受訪：加水站 1,300 多台、加盟店 60 多家、每公升賣 2 元，文中稱毛利高達九成；沒有單站設備投資、月營收與回本期；2001 年資料'),
 'a69-wantrich-furniture': dict(t='旺得富：幸福自在傢俱租賃（2026/05/12）', u='https://wantrich.chinatimes.com/news/20260512900467-420101', g='C',
     note='以實木家具為主的租賃服務，主打維護與回收，客群為租屋族、房東與包租代管業者；店長舉例空屋三個月無人看、配置家具後隔天出租；沒有月租、押金與租期；偏業者宣傳'),
 'a69-ndhu-instrument': dict(t='國立東華大學音樂系：樂器租借辦法與校外收費（108/03/06 修正）', u='https://music.ndhu.edu.tw/var/file/72/1072/img/460/167594761.pdf', g='A',
     note='校外單位每 4 小時一時段：平台鋼琴 5,000 元、直立鋼琴及電鋼琴 3,000 元、爵士鼓 5,000 元、小鼓 300 元；大型樂器保證金 10,000 元、中型 5,000、小型 3,000 元；運費由借用單位負擔；校內單位不收租金'),
 'a69-yahoo-switch-card': dict(t='Yahoo 拍賣：Switch 卡帶出租刊登（2026/12/23 查閱）', u='https://tw.bid.yahoo.com/item/101761113818/index.md', g='C',
     note='賣家刊登卡帶出租「三十塊一張」、最低一天起租；頁面標價 470 元；沒有押金、租期級距與授權說明'),
}

TW = dict(country='TW', original_currency='TWD', accessed_at=D)
CASES = [
 C(case_id='a69-tw-claw-store-2018', entry_id='unmanned-store', case_name='夾娃娃機店：房租約 3.5 萬、電費近 2 萬，台主每月剩 3,000～4,000 元', operator_name='公視採訪的承租戶與台主', operator_type='個人經營者',
   business_model='承租店面擺放夾娃娃機，再把台位分租給台主；台主自己進貨補貨', asset_type='夾娃娃機店面與機台', reporting_period='2018 年 4 月受訪', source_date='2018-04-09', source_type='媒體採訪', evidence_type='B', source='pts-claw-econ', metrics=[],
   calculation_method='直接採用受訪數字：固定支出每月約 3.5 萬＋2 萬＝5.5 萬元；台主盈餘已扣娃娃成本與台租。原文沒有說台主有幾台機器；兩位受訪者不是同一家店，不能相減。',
   case_limitations='2018 年是熱潮高峰，報導也引專家說市場已飽和；沒有台數、台位月租與場主淨利，現在的店租和電費都不同。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='沒有店員也要付店租與 24 小時電費；2026 年 5 月起夾娃娃機列入娛樂稅課徵對象，要另外算進成本。', **TW),
 C(case_id='a69-tw-pet-wash-sbir', entry_id='self-service-pet-wash', case_name='高雄「洗多多」：寵物自助洗店做行動支付與加盟管理系統', city='高雄', operator_name='綠福寶企業有限公司', operator_type='中小企業',
   business_model='自助寵物清洗站，飼主用行動支付、LINE Pay 或一卡通付費，總部用雲端系統管理加盟店', asset_type='寵物清洗站', reporting_period='112 年度地方型 SBIR', source_date='2023', source_type='政府補助計畫成果頁', evidence_type='H', source='sbir-pet-wash', metrics=[],
   calculation_method='只記錄計畫名稱、年度與設備功能；成果頁沒有金額，本站不推算。',
   case_limitations='成果是業者自述的文字說明，沒有補助金額、店數、收費、使用次數與營收，不能當成獲利證明。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='證明台灣已有人經營並想做加盟；評估加盟時，要請總部提供現有店的每月清洗次數與店租。', **TW),
 C(case_id='a69-tw-hwc-coffee-vending', entry_id='automated-coffee-kiosk', case_name='黑沃 AI 咖啡販賣機：2021 年每台加盟價 42 萬元', operator_name='黑沃咖啡', operator_type='連鎖品牌',
   business_model='加盟主買下販賣機，放在賣場、捷運站等點位賣現煮咖啡', asset_type='自動咖啡販賣機', asset_count='預計 2021 年底 40 台（目標）', reporting_period='2021 年 11 月', source_date='2021-11-24', source_type='媒體報導', evidence_type='F', source='bnext-hwc-vending', initial_capital=420_000, metrics=[],
   calculation_method='初始資金為報導的單台加盟價，未加計保證金與原料；約為實體店的十分之一是品牌說法。',
   case_limitations='沒有每杯售價、銷量、抽成與回本期；2022 年第三季前破 100 台是當時目標，後來實際台數沒有查到。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='點位多為賣場與捷運，個人未必拿得到；簽約前要求看同類點位的實際日銷杯數。', **TW),
 C(case_id='a69-tw-penghu-ice-plant', entry_id='ice-vending', case_name='澎湖漁會製冰廠：130 公斤大冰一支 150 元（不是販賣機，作冰價對照）', city='澎湖馬公', operator_name='澎湖區漁會', operator_type='漁會',
   business_model='漁會經營製冰廠，賣大冰給漁民保鮮漁獲', asset_type='製冰廠', asset_count='1 座、24 小時產能 630 支', reporting_period='2018 年 8 月落成', source_date='2018-08-02', source_type='媒體報導', evidence_type='J', source='a69-cna-penghu-ice', metrics=[],
   calculation_method='每公斤價格＝150 ÷ 130＝約 1.15 元（本站換算）。產能不是銷量，所以不推算營收。設備經費約 1.3 億元為概數，欄位留空。',
   case_limitations='這是大型製冰廠和漁業用冰，不是袋裝食用冰，也不是自動販賣機；漁會有公共服務性質，沒有公布損益。',
   taiwan_applicability='資料不足', taiwan_notes='在漁港設冰塊販賣機，要面對每公斤約 1 元多的漁會冰價；食用小袋冰則面對便利商店。台灣販賣型機台的實際案例仍沒有查到。', **TW),
 C(case_id='a69-tw-bsmi-water-32', entry_id='water-refill-station', case_name='台南 32 家加水站抽測：10 公升 10 元，5 家給水不足', city='台南', operator_name='經濟部標準檢驗局（調查機關）', operator_type='政府機關',
   business_model='民眾自備水桶，投 10 元取 10 公升過濾水', asset_type='自動加水機', asset_count='抽測 32 家', reporting_period='2010 年 1～11 月', source_date='2010-11-22', source_type='政府調查研究', evidence_type='D', source='bsmi-water-station', metrics=[],
   calculation_method='每公升價格＝10 元 ÷ 10 公升＝1 元。32 家中 5 家平均出水不足（15.6%，本站換算），最大短少約 4.1%。',
   case_limitations='只抽測台南縣市、時間是 2010 年；調查的是出水量準不準，沒有售水量、營收與成本。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='單價只有約 1 元，要靠很大的售水量才付得出場租與檢驗費；出水量也要定期校準。', **TW),
 C(case_id='a69-tw-baby-rent-yahoo', entry_id='baby-gear-rental', case_name='居品租市：嬰兒床 30 天 1,060 元、押金 3,800 元', operator_name='居品租市（Yahoo 拍賣賣家）', operator_type='網路租賃業者',
   business_model='把嬰兒床、推車按天或按月出租，宅配到府並負責清潔消毒', asset_type='嬰兒床與推車', reporting_period='2026 年 10 月頁面', source_date='2026-10-12', source_type='公開租賃開價', evidence_type='G', source='p21-yahoo-crib', src2='yahoo-baby-rent', metrics=[],
   calculation_method='直接採用開價。90 天 2,550 元，平均每 30 天 850 元，比 30 天單租低約 20%（本站換算）；推車 30 天 1,970 元。',
   case_limitations='只有開價，沒有出租次數、營收與淨利；價格含宅配，實收要再扣來回運費與消毒。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='押金約為 30 天租金的 3.6 倍，可作個人定押金的參考；2025 年新生兒只剩 107,812 人，需求在縮小。', **TW),
 C(case_id='a69-tw-486-appliance', entry_id='appliance-rental', case_name='486 團購家電租賃：洗衣機每月 479 元起，期滿歸租戶', operator_name='486 團購', operator_type='電商業者',
   business_model='全新家電按月收租並提供保養，合約期滿所有權移轉給租戶', asset_type='冷氣、冰箱、洗衣機', reporting_period='2026 年 6 月', source_date='2026-06-27', source_type='媒體報導業者價目', evidence_type='G', source='wantrich-486-rental', metrics=[],
   calculation_method='直接採用起價：冷氣 525、冰箱 369、洗衣機 479 元／月。若用 48 個月估算，洗衣機總租金為 22,992 元（月數是本站假設，報導沒有寫合約期）。',
   case_limitations='都是「起」價，沒有機型、合約期、倒帳率與獲利；個人進貨價通常高於大型電商，不能照搬。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='定價天花板已由大業者壓低；個人若用零售價買機器出租，很難打平。', **TW),
 C(case_id='a69-tw-furniture-rental-2026', entry_id='furniture-rental', case_name='幸福自在傢俱租賃：把實木家具租給租屋族與包租代管業者', operator_name='幸福自在傢俱租賃', operator_type='家具租賃業者',
   business_model='出租實木家具，退租後回收、維護再利用', asset_type='實木家具', reporting_period='2026 年 5 月報導', source_date='2026-05-12', source_type='媒體報導業者說法', evidence_type='H', source='a69-wantrich-furniture', metrics=[],
   calculation_method='報導沒有任何價格與數量，只記錄營運模式，不做換算。',
   case_limitations='內容偏業者宣傳；「空屋三個月沒人看、擺家具後隔天出租」是單一說法，不能當成效果保證。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='主要客群是房東與包租代管業者，比單件租給個人更能攤掉搬運費；這家沒有公開價格；其他業者的月租見本頁內文。', **TW),
 C(case_id='a69-tw-ndhu-instrument', entry_id='instrument-rental', case_name='東華大學音樂系：直立鋼琴 4 小時 3,000 元、保證金 1 萬元', city='花蓮', operator_name='國立東華大學音樂系', operator_type='國立大學',
   business_model='校外單位辦活動時短時段租借系上樂器，運費自付', asset_type='鋼琴、打擊樂器', reporting_period='108 年 3 月修正版', source_date='2019-03-06', source_type='學校收費辦法', evidence_type='J', source='a69-ndhu-instrument', metrics=[],
   calculation_method='直接採用收費表：每 4 小時一時段，平台鋼琴 5,000 元、直立鋼琴 3,000 元、小鼓 300 元。',
   case_limitations='這是短時段活動借用，不是居家月租，不能乘以天數推算；沒有出借次數與收入，且為 2019 年版本。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可參考它的規則：運費由借用方付、保證金依樂器大小分級、歸還時檢查再退款。', **TW),
 C(case_id='a69-tw-switch-card-rent', entry_id='game-console-rental', case_name='Yahoo 拍賣：Switch 卡帶出租，一張 30 元起', operator_name='Yahoo 拍賣賣家', operator_type='網路賣家',
   business_model='短期出租 Switch 遊戲卡帶，宅配或超商寄送', asset_type='遊戲卡帶', reporting_period='2026 年 12 月頁面', source_date='2026-12-23', source_type='公開租賃開價', evidence_type='G', source='a69-yahoo-switch-card', src2='yahoo-switch-game-rent', metrics=[],
   calculation_method='直接採用頁面文字「三十塊一張」；另一位賣家開價 30 天 100～200 元。頁面標價 470 元用途不明，不採用。',
   case_limitations='只是有人刊登，沒有成交紀錄，也沒有說明是否取得出租授權；這是卡帶，不是主機。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='著作權法第 60 條的出租權規定不適用電腦程式著作，買到正版卡帶不代表可以出租；主機出租的台灣價目仍沒有查到。', **TW),
]


def S(q, found=True, note='', markets=('TW',)):
    return dict(markets=list(markets), queries=[q], date=D, found=found, note=note or '本次只補台灣案例，海外案例已由先前代理人完成。')


SEARCH_LOG = {
 'self-service-car-wash': S('自助洗車場 開業 成本 設備 投資 回本 台灣；自助洗車場 判決 出資 設備 每月營業額', False, '只查到收費方式，沒有台灣洗車場的投資金額或車次；搜尋到的判決都不是洗車場。'),
 'self-service-parking-lot': S('停車場 標租 年租金 決標；停車場 車牌辨識 繳費機 建置 價格', False, '台中市西屯區權利金試算表無法開啟，沒有取得單場營收與設備金額。'),
 'unmanned-store': S('無人商店 冷凍食品 加盟 店租 月營收 投資 關店'),
 'self-service-pet-wash': S('自助洗寵物 台灣 收費 投幣 開店'),
 'automated-coffee-kiosk': S('咖啡販賣機 台灣 每月杯數 營收 點位'),
 'ice-vending': S('漁港 製冰機 自助 投幣 冰塊 販賣機 台灣', True, '只查到漁會製冰廠冰價，沒有查到台灣製冰販賣機的案例。'),
 'water-refill-station': S('投幣式加水站 創業 設備價格 月營收；加水站 判決 設備買賣', True, '設備售價仍未查到。'),
 'golf-club-rental': S('高爾夫球場 球具租借 租球桿 收費表 台灣', False, '只查到球場協進會的新手體驗價，沒有租桿價目，因此不建立案例。'),
 'luxury-bag-rental': S('精品包 出租 台灣 租包 押金；名牌包 租借 平台 台灣 月租 會員', False, '沒有可引用的台灣業者價目，結果多為海外平台與二手收購。'),
 'furniture-rental': S('家具租賃 每月租金 台灣 方案', True, '台北、桃園社會住宅的家具文件無法開啟，價格未取得。'),
 'instrument-rental': S('樂器租借 辦法 租金 保證金；鋼琴出租 月租 台灣'),
 'game-console-rental': S('Switch PS5 主機出租 日租 押金 台灣'),
 'baby-gear-rental': S('嬰兒床 Joie 售價；沿用站內居品租市價目'),
 'appliance-rental': S('洗衣機 變頻 售價；沿用站內 486 團購月租'),
}
