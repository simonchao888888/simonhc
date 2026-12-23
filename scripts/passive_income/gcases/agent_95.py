"""研究代理人 95：複核時找到的台灣案例——中華電信屋頂租約、加水站業者自述收入、測量儀器出租價目。2026-12-23 查證。來源沿用 patches/p_95.py。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a95-tcev-tower': dict(t='臺灣臺中地方法院臺中簡易庭 114 年度中訴字第 6 號判決（2026/06/12）：中華電信屋頂租約到期', u='https://judgment.judicial.gov.tw/FILES/TCEV/114%2c%e4%b8%ad%e8%a8%b4%2c6%2c20260612%2c3.pdf', g='A',
     note='屋頂月租 10,000 元，2015/8/16 起 5 年、續約 5 年，2025/8/15 到期；新屋主 2023/11/16 在租期內斷電，判賠 100,000 元；反訴中華電信付 1 個月欠租 10,000 元'),
 'a95-mnews-water': dict(t='鏡新聞：加水站業者談收入（2026/03/13）', u='https://www.mnews.tw/story/20260313sot1800012', g='B',
     note='雙北業者受訪：每月收入約 1 萬元上下、最高約 3 萬元；保養費每月 6,000～8,000 元；有加盟主買設備花 70～80 萬元'),
 'a95-skcic-rent': dict(t='久冠測量儀器：土木測量儀器租賃價目（2026/12/22 頁面）', u='https://www.skcic.com.tw/rent.html', g='C',
     note='全站儀入門機每天 2,500、每週 12,000 元、押金 10 萬元；Leica TS16P 每天 4,500、每月 50,000 元、押金 90 萬元'),
}

CASES = [
 C(case_id='a95-tw-cht-rooftop-taichung', entry_id='rooftop-telecom-site', case_name='臺中屋頂租給中華電信：月租 1 萬元，新屋主租期內斷電被判賠 10 萬元', country='TW', city='臺中', operator_name='屋頂所有權人（判決當事人）', operator_type='個人屋主',
   business_model='把建物屋頂租給電信業者放設備，按月收固定租金', asset_type='建物屋頂', asset_count='1 處', reporting_period='租期 2015/8/16～2025/8/15', original_currency='TWD', accessed_at=D,
   source_date='2026-06-12', source_type='法院判決', evidence_type='B', source='a95-tcev-tower', metrics=[], outcome='租期內斷電，屋主方賠償；租約後來到期',
   calculation_method='月租 10,000 元 × 12＝一年 120,000 元毛額。判賠的 100,000 元約等於 10 個月租金。',
   case_limitations='判決沒有寫屋頂面積、稅費與屋主的其他支出；只是一處租約，不是行情。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='買下有基地台的房子，原租約仍然有效，不要自己斷電。合約要寫清楚到期後幾天內拆走、逾期每天付多少。'),
 C(case_id='a95-tw-water-station-operators-2026', entry_id='water-refill-station', case_name='雙北加水站業者自述：每月收入多半約 1 萬元，最高約 3 萬元', country='TW', city='雙北', operator_name='未具名加水站業者', operator_type='個人經營者',
   business_model='民眾自備水桶投幣取水，業者負責保養、水電與場租', asset_type='投幣式加水機', reporting_period='2026 年 3 月報導', original_currency='TWD', accessed_at=D,
   source_date='2026-03-13', source_type='媒體受訪自述', evidence_type='H', source='a95-mnews-water', metrics=[],
   calculation_method='收入最高約 2 萬～3 萬元，扣水電、每月 6,000～8,000 元保養費與場租後，報導寫只剩 1 萬多元。',
   case_limitations='受訪者未具名、沒有帳目；沒有說每台賣多少水、設備折舊與場租金額。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='若花 70～80 萬元買設備，每月只剩 1 萬元，還沒算折舊就要 5 年以上才拿回本金。'),
 C(case_id='a95-tw-skcic-survey-rental', entry_id='survey-instrument-rental', case_name='久冠測量儀器：入門全站儀每天 2,500 元、押金 10 萬元', country='TW', operator_name='久冠測量儀器', operator_type='測量儀器商',
   business_model='把全站儀、衛星定位儀與水準儀按日、週、月租給工程與測量客戶', asset_type='全站儀等測量儀器', reporting_period='2026 年 12 月查閱', original_currency='TWD', accessed_at=D,
   source_date='2026-12-22', source_type='業者開價', evidence_type='G', source='a95-skcic-rent', metrics=[],
   calculation_method='入門機每天 2,500 元、每週 12,000 元，一週約等於 4.8 天日租；Leica TS16P 每月 50,000 元，約等於 11 天日租。',
   case_limitations='只有價目，沒有一年出租天數、校正與維修費，不能推算獲利。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='業者寫明租售前都經校驗，自己買二手機出租，要先補上校正紀錄才有得比。'),
]
