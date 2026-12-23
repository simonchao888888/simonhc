"""研究代理人 81：台灣（TW）補缺案例——角色授權金自述、線上課程平台白皮書、Kobo 台灣定價門檻。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a81-mirror-wei': dict(t='鏡週刊：角色 IP 授權專題，韋宗成談《冥戰錄》授權（2020/09/25）', u='https://www.mirrormedia.mg/story/20200925insight013', g='B',
     note='作者自述：2018 年與手遊《問答RPG 魔法使與黑貓維茲》合作，授權金約 30 萬到 40 萬元；2013 年至受訪時共合作 8 款手遊；由創作者開價，對方接受再談。沒有寫權利金比例與每年總收入'),
 'a81-ctee-sat': dict(t='工商時報：知識衛星發表《知識經濟白皮書》（2026/07/22）', u='https://www.ctee.com.tw/news/20260722701525-431202', g='B',
     note='平台自行公布：六年交易逾 33 億元、逾 150 門課、逾 70 萬筆交易；營收 2020 年 7,306 萬元、2025 年 12 億元、年增 54%；長尾銷售逾 8.3 億元，約四分之一。沒有寫淨利、老師分潤與單課中位數'),
 'a81-kobo-royalty': dict(t='Kobo Writing Life：各幣別權利金與定價門檻（官方說明）', u='https://kobowritinglife.zendesk.com/hc/en-us/articles/360058976032', g='A',
     note='電子書定價達門檻作者拿 70%，低於門檻 45%；台灣門檻為新台幣 70 元；公版書 20%'),
}

CASES = [
 C(case_id='a81-tw-minmon-game-license', entry_id='character-ip-licensing', case_name='《冥戰錄》角色授權手遊：一次約 30 萬到 40 萬元', country='TW', operator_name='韋宗成（漫畫家）', operator_type='個人創作者',
   business_model='漫畫家把自己的角色授權給手機遊戲合作登場，收一次授權金', asset_type='漫畫角色', asset_count='2013 年至受訪時共合作 8 款手遊', reporting_period='2018 年一次合作', original_currency='TWD', accessed_at=D,
   source_date='2020-09-25', source_type='媒體專訪（當事人自述）', evidence_type='H', source='a81-mirror-wei', metrics=[],
   calculation_method='採報導所寫的金額範圍，不取中間值，也不乘以 8 款推算總收入，因為其他合作的金額沒有公開。',
   case_limitations='單次合作、當事人自述，沒有合約可核對；作者當時已有知名度與多次合作經驗。沒有揭露創作成本、經紀抽成與稅。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可學的是把授權範圍限在一款遊戲、一段期間，由自己先開價。新角色通常談不到同樣金額。'),
 C(case_id='a81-tw-satknowledge-2025', entry_id='online-course', case_name='知識衛星：2025 年營收 12 億元，募資期後銷售只占四分之一', country='TW', operator_name='知識衛星', operator_type='線上課程平台公司',
   business_model='與名師合作製作課程，先募資開賣，之後持續銷售', asset_type='線上課程', asset_count='逾 150 門課', reporting_period='2025 年；長尾占比為 2020–2026 年累計', original_currency='TWD', accessed_at=D,
   gross_revenue=1_200_000_000, source_date='2026-07-22', source_type='媒體報導（平台白皮書）', evidence_type='H', source='a81-ctee-sat', metrics=[],
   calculation_method='營收 12 億元為平台自行公布。長尾占比以逾 8.3 億元除以六年逾 33 億元，約四分之一。沒有用總額除以課程數推估單課收入，因為差距很大。',
   case_limitations='這是平台公司的營收，不是老師的收入；沒有揭露淨利、廣告費與老師分潤，也未經稽核。7 門課累計破億，會把平均拉高。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='一般老師規劃時，要把開賣期後銷量大減算進去，不能把開賣月的銷量當成每月收入。'),
 C(case_id='a81-tw-kobo-70pct', entry_id='e-book', case_name='Kobo 自出版：台灣定價 70 元以上，作者拿 70%', country='TW', operator_name='Kobo Writing Life（平台）', operator_type='電子書平台',
   business_model='作者自行上架電子書，平台代收書款後按定價比例分給作者', asset_type='電子書', reporting_period='現行規則（2026 年 12 月查閱）', original_currency='TWD', accessed_at=D,
   source_date='2026-12-20', source_type='平台官方說明', evidence_type='J', source='a81-kobo-royalty',
   metrics=[M('royalty_rate', 70.0, '作者權利金', '電子書定價（新台幣 70 元以上）', '現行規則')],
   calculation_method='比例取自官方說明。定價 200 元×70%＝140 元；定價 60 元未達門檻，60×45%＝27 元。',
   case_limitations='只有費率，沒有台灣作者的銷量或收入；付款門檻、匯費與稅沒有算進去。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='定價壓到 70 元以下，不只售價低，分到的比例也從 70% 掉到 45%。'),
]

SEARCH_LOG = {
 'character-ip-licensing': dict(markets=['TW', 'JP'], queries=['角色 IP 授權 權利金 比例 台灣 肖像授權 銷售額 百分比 保證金 插畫家', '貼圖 角色 授權 權利金 3% 5% 8% 出廠價 零售價 台灣 圖像授權 經紀 分潤', '圖像授權 授權金 角色 判決 權利金 銷售額 智慧財產法院 插畫 貼圖 授權契約 保證金'], date=D, found=True),
 'online-course': dict(markets=['TW', 'GLOBAL'], queries=['知識衛星 白皮書 線上課程 33億 長尾 2026', '線上課程 老師 收入 實際 分潤 金額 Hahow 開課 心得 賣出 人數 營收'], date=D, found=True),
 'e-book': dict(markets=['TW', 'GLOBAL'], queries=['Readmoo 讀墨 自助出版 作者 分潤 比例 定價 EPUB 上架 版稅', 'Kobo Writing Life 台灣 作者 權利金 70% 45% 定價', '電子書 自出版 收入 台灣 作者 公開 銷量 版稅 Kobo Readmoo'], date=D, found=True),
}
