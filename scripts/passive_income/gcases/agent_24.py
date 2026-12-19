"""研究代理人 24：廠辦、廠房、商務中心、教室時租、試算表模板、合法旅宿。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a24-kf-hk-ind-2q26': dict(t='Knight Frank：香港工業物業摘要 2026 年第二季', u='https://content.knightfrank.com/research/2415/documents/en/hong-kong-industrial-summary-q2-2026-12939.pdf', g='B',
     note='一般工業大廈月租每平方呎 11.8 港元，季減 1.8%、年減 4.8%；九龍東 11.0 港元、年減 14.3%；一般工業大廈空置率 7.8%、現代物流 11.8%；未列收益率與成交單價'),
 'a24-1111-lodging-2025': dict(t='1111 人力銀行新聞：2025 年旅宿住客量、住房率與房價（2026/02/26）', u='https://www.1111.com.tw/news/jobns/164641', g='B',
     note='民國 114 年旅宿住客 8,209 萬人次；旅館與合法民宿合計住房率 112 年 46.80%、113 年 46.09%、114 年 45.73%；平均房價旅館業 2,984 元、民宿 2,438 元；合法民宿房間 112 年 49,007 間、114 年 53,628 間；未列民宿單獨住房率與營收'),
 'a24-pro360-address': dict(t='PRO360：借址登記與虛擬辦公室價格行情（2025/06/26 更新）', u='https://www.pro360.com.tw/price/virtual_office', g='C',
     note='單純借址登記每月約 2,000～3,500 元、虛擬辦公室約 3,500～5,500 元；台北每月 3,500～8,000 元、桃園 2,500～4,500、台中 2,800～6,000、高雄 2,400～5,000；提醒商務中心地址可能被國稅局列為爭議地點而受稽查。是媒合平台整理的行情，不是成交統計'),
}

CASES = [
 C(case_id='a24-tw-neihu-3q26', entry_id='office-factory-rental', case_name='內科廠辦：同一園區，空置率從 5.5% 到 16.8%', country='TW', operator_name='內湖科技園區廠辦（整體市場）', operator_type='市場統計',
   business_model='持有園區廠辦樓層，出租給企業', asset_type='科技園區廠辦', reporting_period='2026 年第三季', original_currency='TWD', accessed_at=D,
   source_type='不動產顧問公司統計（媒體報導）', evidence_type='D', source='udn-cushman-neihu-3q26', utilization_rate=89.7,
   metrics=[M('utilization_rate', 89.7, '已出租面積', '總面積', '2026 年第三季', note='本站以 100%－平均空置率 10.3% 換算')],
   calculation_method='西湖段、文德段、舊宗段租金每坪每月 1,540、1,090、1,030 元，空置率 5.5%、8.5%、16.8%。西湖段租金比舊宗段高 1,540÷1,030－1＝49.5%。',
   case_limitations='是市場平均，不是單一屋主的實收；沒有買價、管理費與稅，不能算報酬率。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地直接資料。同一園區的路段差異很大，不宜用全區平均估自己的物件。'),
 C(case_id='a24-hk-industrial-2q26', entry_id='office-factory-rental', case_name='香港工業大廈：空置率 7.8%，租金一年仍跌 4.8%', country='HK', operator_name='香港一般工業大廈（整體市場）', operator_type='市場統計',
   business_model='分層工業大廈單位出租給倉儲、貿易與輕工業企業', asset_type='一般工業大廈', reporting_period='2026 年第二季', original_currency='HKD', accessed_at=D,
   source_type='不動產顧問公司季報', evidence_type='D', source='a24-kf-hk-ind-2q26', utilization_rate=92.2,
   metrics=[M('utilization_rate', 92.2, '已出租面積', '總面積', '2026 年第二季', note='本站以 100%－空置率 7.8% 換算')],
   calculation_method='直接採用季報：每平方呎每月 11.8 港元、年減 4.8%；九龍東 11.0 港元、年減 14.3%。',
   case_limitations='市場統計，未列收益率與成交單價；一般工業大廈與台灣廠辦的允許用途不同。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='可參考的是：空置率不高時，租金仍可能下跌，地段差距也很大。金額與用途規則不能套用到台灣。'),
 C(case_id='a24-tw-address-price', entry_id='business-center', case_name='台北借址登記與虛擬辦公室：行情每月約 3,500～8,000 元', country='TW', operator_name='PRO360 平台整理的業者行情', operator_type='平台行情整理',
   business_model='提供公司登記地址、代收郵件與會議室，按月收費', asset_type='虛擬辦公室', reporting_period='2025/06/26 更新', original_currency='TWD', accessed_at=D,
   source_type='媒合平台行情頁', evidence_type='G', source='a24-pro360-address', metrics=[],
   calculation_method='採用平台列出的台北區間；50 戶×3,500～8,000 元＝每月 17.5～40 萬元，只是滿足 50 戶時的營收粗算。',
   case_limitations='是開價區間，不是成交價；沒有客戶數、流失率、房租與人事成本，不能推算淨利。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地資料，但已是一年多前更新，開業前要重新詢價。'),
 C(case_id='a24-tw-nchc-classroom', entry_id='classroom-rental', case_name='國網中心新竹 120 人階梯教室：三小時 3,000 元', country='TW', operator_name='國家高速網路與計算中心', operator_type='研究機構',
   business_model='把自有教室依時段對外出租', asset_type='120 人階梯教室', asset_count='1 間', reporting_period='2025 年 3 月收費標準', original_currency='TWD', accessed_at=D,
   source_type='機構公告收費標準', evidence_type='J', source='nchc-venue-fee', metrics=[],
   calculation_method='3,000÷3＝每小時 1,000 元；再除以 120 席，約每席每小時 8.3 元。',
   case_limitations='只有收費標準，沒有出租時段數、收入與成本；機構場地不必以營利定價。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='本地直接資料。可當民間大教室的價格對手，不代表民間教室能收到或只能收到這個價格。'),
 C(case_id='a24-tw-lodging-2025', entry_id='licensed-short-term-stay', case_name='台灣合法旅宿 2025 年：住房率 45.73%，連兩年下降', country='TW', operator_name='台灣旅館與合法民宿（整體）', operator_type='市場統計',
   business_model='合法登記的旅館與民宿收取住宿費', asset_type='旅館與民宿', asset_count='合法民宿房間 53,628 間（另有旅館）', reporting_period='民國 114 年（2025）', original_currency='TWD', accessed_at=D,
   source_type='媒體整理旅宿統計', evidence_type='D', source='a24-1111-lodging-2025', utilization_rate=45.73,
   metrics=[M('utilization_rate', 45.73, '售出客房', '可售客房', '2025 年', note='旅館與合法民宿合計，不是民宿單獨數字')],
   calculation_method='採用報導數字。粗算每間可售房每日營收：2,438 元×45.73%＝約 1,115 元；混用民宿房價與全體住房率，只供感受量級。',
   case_limitations='沒有民宿單獨住房率，也沒有營收與成本；全國平均看不出平日、假日與縣市差距。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地直接資料，但只適用取得登記的旅宿；未登記的日租屬違法經營。'),
]

SEARCH_LOG = {
 'office-factory-rental': dict(markets=['TW', 'HK'], queries=['廠辦 交易 每坪單價 新北 內湖 2026 租金收益率 實價登錄 廠辦市場 億元', 'Hong Kong Rating and Valuation Department flatted factories vacancy rate 2025 year-end rent index yield Property Review 2026'], date=D, found=True, note='沒有取得內科廠辦每坪成交單價與租金收益率；新加坡沿用站內既有資料。'),
 'factory-rental': dict(markets=['TW'], queries=['廠房租金 每坪 桃園 新竹 台中 工業區 2026 租金行情 標準廠房 投報率 仲量聯行 高力 第一太平戴維斯'], date=D, found=False, note='本次只搜尋台灣，讀到上半年交易額，沒有取得廠房租金與投報率，所以沒有新增案例；美國與新加坡沿用站內既有案例。'),
 'business-center': dict(markets=['TW'], queries=['虛擬辦公室 公司登記地址 每月 費用 台北 商務中心 營業稅籍 國稅局 設址 借址登記 查核 2026'], date=D, found=True, note='本次只搜尋台灣；澳洲 Servcorp 與全球 IWG 沿用站內既有案例。沒有查到台灣業者的客戶數、裝修費與淨利。'),
 'classroom-rental': dict(markets=['TW'], queries=['教室租借 收費標準 每小時 元 台北 台中 小教室 30人 平日 假日 夜間 訓練教室 價目表', '補習及進修教育法 未立案 短期補習班 罰鍰 五萬元以上二十五萬元以下 條文 教室出租 場地提供'], date=D, found=True, note='本次只搜尋台灣；搜尋到多份學校與機關收費表，但沒有讀取內容。日本沿用站內既有案例。台灣民間教室使用率沒有查到。'),
 'spreadsheet-templates': dict(markets=['TW'], queries=['個人 網路銷售 稅籍登記 營業稅起徵點 2026 銷售貨物 10萬元 銷售勞務 5萬元 財政部 電子書 數位商品', '通訊交易解除權合理例外情事適用準則 非以有形媒介提供之數位內容 經消費者事先同意始提供 七日 全國法規資料庫 條文'], date=D, found=False, note='本次只搜尋台灣稅務與消費者保護規定；財政部問答頁正在維護，沒有取得。沒有查到台灣模板賣家的銷售數字，全球與日本費率沿用站內既有案例。'),
 'licensed-short-term-stay': dict(markets=['TW'], queries=['發展觀光條例 第55條 未領取登記證經營旅館業務 民宿 罰鍰 新臺幣十萬元以上二百萬元以下 全國法規資料庫 條文', '民宿管理辦法 客房數八間以下 總樓地板面積二百四十平方公尺 自用住宅 都市土地 得設置地區 申請登記 條文', '觀光署 民宿 客房住用率 平均房價 2025 全年 114年 民宿營運 統計 家數 住用率 %'], date=D, found=True, note='本次只搜尋台灣；日本與美國沿用站內既有案例。沒有取得民宿單獨住房率與單店損益。'),
}
