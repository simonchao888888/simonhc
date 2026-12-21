"""研究代理人 51：股票出借、ETF 出借、P2P、抵押債權、勞保老年年金、國民年金。2026-12-20 查證。"""
from global_cases import C
D = '2026-12-20'

SOURCES = {
 'a51-bli-np-5000': dict(t='勞保局公告（衛福部網站）：國民年金特定給付調增，差額 12 月底前自動入帳（2026/12/17）', u='https://www.mohw.gov.tw/dl-104023-a475d614-5345-4f3e-9391-05c4327b73a2.html', g='A',
     note='配合行政院政策，自 115 年 7 月起，老年年金 A 式加計金額、老年基本保證年金、遺屬年金基本保障、原住民給付由 4,049 元調為 5,000 元；身心障礙年金基本保障與身心障礙基本保證年金由 5,437 元調為 6,715 元；老年年金 A 式 7~10 月差額每月 951 元與 11 月給付於 12/31 入帳；老年基本保證年金與原住民給付的 11 月給付 12/24、差額 12/28 與 12/29 入帳；已領且符合發放規定者不用申請。沒有提到立法院是否三讀，也沒有提到 B 式、欠費者與 116 年保費'),
 'a51-mol-wage-2027': dict(t='勞動部：因應投保薪資（月提繳）分級表修正，勞保局主動逕調（2026/11/27）', u='https://www.mol.gov.tw/1607/1632/1633/101409/', g='A',
     note='最低工資自 116 年 1 月 1 日起 30,900 元；勞保與職災保險投保薪資分級表第 1 級由 29,500 元改為 30,900 元，刪除原第 2 級 30,300 元，其餘金額不變；原投保 29,500 或 30,300 元的全時工作者由勞保局主動調為 30,900 元，通函 115/12/25 前寄發，逕調名單隨 116 年 2 月繳款單於 2/25 前寄發；頁面沒有寫保險費率百分比'),
}

CASES = [
 C(case_id='a51-tw-np-5000-2026', entry_id='national-pension', case_name='台灣國民年金 2026 年 7 月起：A 式加計由 4,049 元調為 5,000 元', country='TW', operator_name='勞保局', operator_type='政府制度',
   business_model='繳保費累積年資，65 歲起按月領年金', asset_type='社會保險給付', reporting_period='2026 年 7 月起', original_currency='TWD', accessed_at=D,
   source_date='2026-12-17', source_type='官方公告', evidence_type='J', source='a51-bli-np-5000', metrics=[], outcome='7~10 月差額與 11 月給付於 12/31 入帳',
   calculation_method='本站計算：21,103 × 15 年 × 0.65%＋5,000＝7,058 元；調整前加 4,049 元為 6,107 元，差 951 元。7~10 月四個月差額共 3,804 元。',
   case_limitations='這是給付公式，不是個人實領紀錄，也不是投資報酬。公告寫的依據是行政院政策，沒有提到修法三讀；只能用 B 式的人不適用加計金額。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可直接適用。個人金額依年資、投保金額與是否符合 A 式，以勞保局核定為準。'),
 C(case_id='a51-tw-lip-2027-grade', entry_id='labor-insurance-old-age-pension', case_name='台灣勞保 2027 年分級表：最低 30,900 元，最高維持 45,800 元', country='TW', operator_name='勞動部', operator_type='政府制度',
   business_model='按投保薪資繳保費，年資與薪資決定退休後月領金額', asset_type='社會保險給付', reporting_period='2027 年 1 月 1 日起', original_currency='TWD', accessed_at=D,
   source_date='2026-11-27', source_type='官方公告', evidence_type='J', source='a51-mol-wage-2027', src2='p11-bnext-lip-13', metrics=[], outcome='2027 年起適用',
   calculation_method='本站計算，受僱者自付 20%：30,900 × 13% × 20%＝803 元；45,800 × 13% × 20%＝1,191 元。若一生平均月投保薪資 30,900 元、年資 15 年，30,900 × 15 × 1.55%＝7,184 元。',
   case_limitations='費率 13% 來自媒體報導，勞動部這一頁沒有寫費率。最高級 45,800 元是由站內既有 2026 年上限，加上公告「其餘金額不變」得出。沒有計入物價調整。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可直接適用。部分工時、職訓學員等另有較低等級，實際保費以勞保局分擔表為準。'),
]

_NP = ['國民年金 116年1月1日起 保險費率 11% 月投保金額 老年年金 基本金額 三讀 勞保局', '國民年金 2027年 保費 費率調升 11% 明年1月 每月自付 基本金額 5000元 立法院 12月',
       '國保 費率 10.5% 調高至 11% 116年1月 一般身分 1,393元 衛福部 公告 國民年金保險費率 2027', '國保費率明年調不調 衛福部 2026年12月 國民年金 保費 2027 調升至11% 精算 預告']
_LEND = ['證券商 股票出借 個人出借 租賃所得 補充保費 手續費 出借張數 召回 2026 雙向借券 ETF 出借']
_PREV = '本次只補台灣資料，國際比較沿用站內既有案例。'
SEARCH_LOG = {
 'national-pension': dict(markets=['TW'], queries=_NP, date=D, found=True, note='查到 5,000 元已自 2026 年 7 月起發給的官方公告；2027 年費率沒有查到公告。' + _PREV),
 'labor-insurance-old-age-pension': dict(markets=['TW'], queries=['勞保局 116年 勞工保險 普通事故保險費率 12% 投保薪資分級表 基本工資 29,500 116年1月1日 老年年金 請領年齡'], date=D, found=True, note='查到 2027 年分級表公告；官方頁面沒有寫費率，費率沿用報導。' + _PREV),
 'stock-lending': dict(markets=['TW'], queries=_LEND, date=D, found=True, note='查到手續費、召回天數與補償課稅說明。' + _PREV),
 'etf-lending': dict(markets=['TW'], queries=_LEND, date=D, found=True, note='沒有查到 ETF 收益平準金補償的課稅說明。' + _PREV),
 'mortgage-note': dict(markets=['TW'], queries=['抵押權設定登記 登記費 千分之一 書狀費 80元 地政事務所 強制執行 執行費 千分之八 拍賣抵押物裁定 聲請費', '司法院 法院 強制執行 執行費 千分之八 拍賣抵押物 聲請 裁定費用 抵押權人 流程 拍賣次數 特別拍賣 減價 百分之二十'], date=D, found=True, note='查到設定登記規費與法院拍賣流程；執行費率與聲請費沒有讀到官方頁面。' + _PREV),
 'p2p-lending': dict(markets=[], queries=[], date=D, found=False, note='本次沒有執行新的搜尋。違約率與費率前次已查無，7 天內不重查，只補可驗算的假設算例。'),
}
