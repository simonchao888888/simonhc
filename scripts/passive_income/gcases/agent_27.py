"""研究代理人 27：鏡頭、無人機、電腦、運動器材、高爾夫球具、婚紗禮服出租。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a27-rentio-gm2': dict(t='Rentio：Sony FE 24-70mm F2.8 GM II 出租頁（2026/12 查閱）', u='https://www.rentio.jp/products/sel2470gm2', g='B',
     note='單次租 3 晚 4 日 14,480 日圓，第 5 天起每天加 700 日圓；月租 30,000 日圓，首月優惠 25,500 日圓（至 2026/12/31），最短租 3 個月；單次方案買斷價為 289,480 日圓減去已付租金；過失損壞每次最多收 2,000 日圓，泡水、無法修復且未返還等情形最高收售價 100%；未列出租率'),
}

CASES = [
 C(case_id='a27-jp-rentio-gm2', entry_id='lens-rental', case_name='Sony 24-70mm GM II：單次租 14,480 日圓，約是商品價的二十分之一', country='JP', operator_name='Rentio（レンティオ）', operator_type='出租平台',
   business_model='平台自有鏡頭短租、月租，可轉買斷', asset_type='標準變焦鏡頭', asset_count=None, reporting_period='2026 年 12 月開價', original_currency='JPY', accessed_at=D,
   source_type='公開租賃開價', evidence_type='G', source='a27-rentio-gm2', metrics=[],
   calculation_method='商品價 289,480÷單次租金 14,480＝約 20 次。14,480÷4 天＝每天 3,620 日圓。這是未扣運費、清潔、維修與閒置的粗算。',
   case_limitations='是平台開價，289,480 日圓是平台賣給租客的價格，不是平台進貨成本；沒有出租次數與利潤。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可參考它把過失損壞費上限寫清楚的做法。日圓租金不能直接換成台灣行情。'),
 C(case_id='a27-tw-farm-drone-job', entry_id='drone-rental', case_name='台東鳳梨田：請無人機噴 2 分地，付 400 元', country='TW', operator_name='中央社報導的台東農民（委託方）', operator_type='媒體報導案例',
   business_model='由操作者帶無人機代噴，按面積收費；不是單純出租機器', asset_type='農用無人機', reporting_period='2025 年 7 月報導', original_currency='TWD', accessed_at=D,
   source_type='媒體報導的單筆付費', evidence_type='B', source='p13-cna-farm-drone', metrics=[],
   calculation_method='400 元÷2 分地＝每分地 200 元，不到半小時完成；改用人工要超過半天、工資 2,000 元。',
   case_limitations='只有委託方付的單筆費用，沒有機器價格、交通、藥劑、電池、人工與全年件數，不能推算操作者的利潤。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='本地直接資料。收入來自操作者的勞務，比較像接案，不像被動出租。'),
 C(case_id='a27-tw-pc-rent-price', entry_id='computer-rental', case_name='台灣文書筆電：長租每月約 500～900 元，短租每日 80 元起', country='TW', operator_name='uptogo 整理的業者行情', operator_type='行情整理',
   business_model='業者自有筆電短租與長租', asset_type='文書筆電', reporting_period='2026 年 12 月查閱', original_currency='TWD', accessed_at='2026-12-11',
   source_type='公開行情整理', evidence_type='G', source='uptogo-pc-rent', metrics=[],
   calculation_method='採用整理頁的區間。短租 80 元×30 天＝2,400 元，高於長租月租 500～900 元，但前提是 30 天都有人租。',
   case_limitations='是行情整理，不是成交統計；沒有筆電購入價、出租率、維修與壞帳，不能算報酬。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地資料。月租偏低，要把維修與更換成本算進去，再看剩多少。'),
 C(case_id='a27-tw-sup-price', entry_id='sports-gear-rental', case_name='台灣 SUP 租借：每小時約 350～600 元', country='TW', operator_name='水上活動業者（行情整理）', operator_type='行情整理',
   business_model='在水域旁按小時出租 SUP 立槳', asset_type='SUP 立槳板', reporting_period='2026 年 5 月行情', original_currency='TWD', accessed_at='2026-12-11',
   source_type='公開行情整理', evidence_type='G', source='ctyeh-sup-rent', metrics=[],
   calculation_method='直接採用整理頁的每小時區間；同頁衝浪體驗課為 800～1,500 元。',
   case_limitations='是開價；沒有每天出租時數、天候停業天數與人事成本，不能推算淨利。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地資料。能不能下水，還要看當地主管機關的水域規定。'),
 C(case_id='a27-tw-dress-quote', entry_id='wedding-dress-rental', case_name='台中禮服租借報價：一次 3,000 元', country='TW', operator_name='PRO360 上的禮服業者', operator_type='平台報價',
   business_model='按次出租禮服', asset_type='禮服', reporting_period='2026 年 10 月查閱', original_currency='TWD', accessed_at='2026-12-11',
   source_type='媒合平台報價', evidence_type='G', source='pro360-dress-rent', metrics=[],
   calculation_method='直接採用單筆報價；同頁的需求預算例為 2,000～5,000 元。',
   case_limitations='一筆報價，不是成交統計；沒有禮服成本、出租次數與清潔修改費。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地資料。一般禮服與婚紗的價位差很多，不能混用。'),
]

SEARCH_LOG = {
 'lens-rental': dict(markets=['JP', 'US', 'TW'], queries=['鏡頭出租 日租 押金 Sony 24-70mm F2.8 GM II 租借 價目表 台灣 售價'], date=D, found=True, note='本次查台灣與日本；美國沿用 2026-12-13 的紀錄。沒有取得這支鏡頭的台灣日租金，也沒有查到任何業者的鏡頭出租率。'),
 'drone-rental': dict(markets=['GB', 'US', 'TW'], queries=['空拍機 租借 價格 DJI Mini Air Mavic 日租 押金 台灣 出租', '民航局 遙控無人機 註冊 操作證 法人 責任保險 最低保險金額 規費 出租 管理規則 2026 修正', '遙控無人機管理規則 全國法規資料庫 條文 註冊 有效期限二年 投保責任保險 每一個人傷亡 操作證 基本級 高級專業'], date=D, found=True, note='本次只搜尋台灣；英國與美國沿用 2026-12-13 的紀錄。台灣代噴案例取自站內既有報導。沒有查到台灣空拍機日租金、押金與法定最低保險金額。'),
 'computer-rental': dict(markets=['DE', 'JP', 'TW'], queries=['筆記型電腦租賃 月租 押金 租期 i5 i7 價目表 筆電出租 台北 企業租賃 報價 元/月'], date=D, found=True, note='本次只搜尋台灣，沒有讀到新的價目表；台灣案例取自站內既有行情頁。德國與日本沿用 2026-12-13 的紀錄。'),
 'sports-gear-rental': dict(markets=['GB', 'US', 'TW'], queries=['運動部 運動現況調查 2025 規律運動人口 比例 自行車 高爾夫 登山 運動消費支出'], date=D, found=True, note='本次只搜尋台灣的運動人口；台灣租金案例取自站內既有行情頁，英國與美國沿用 2026-12-13 的紀錄。沒有查到自行車與水上活動的參與率或器材出租支出。'),
 'golf-club-rental': dict(markets=['JP', 'US', 'TW'], queries=['高爾夫球具 租借 整組 一天 費用 台灣 球場 出租球具 元 價目', '台灣 高爾夫 球場 租球桿 租桿費 一套 元 初學者 下場 費用 果嶺費 桿弟費 高爾夫人口 萬人'], date=D, found=False, note='本次只搜尋台灣，兩次都沒有取得租桿價格與高爾夫人口，所以沒有新增案例；日本與美國沿用 2026-12-13 的案例。'),
 'wedding-dress-rental': dict(markets=['JP', 'US', 'TW'], queries=['內政部 2025年 114年 結婚對數 全年 10萬對 戶政司 統計 創新低', '禮服租售 定型化契約 應記載及不得記載事項 租賃 訂金 解約 行政院消保處 婚紗攝影'], date=D, found=True, note='本次只搜尋台灣的結婚統計與契約規定；台灣報價案例取自站內既有頁面，日本與美國沿用 2026-12-13 的紀錄。沒有查到台灣婚紗店的出租次數與損益。'),
}
