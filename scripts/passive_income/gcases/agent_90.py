"""研究代理人 90：台灣（TW）補案例——竹北美業空間裝修與頂讓、潭子移工宿舍。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a90-329-zhubei': dict(t='329 頂讓網：竹北美業／SPA 工作室頂讓（2026/10/21）', u='https://329.tw/ads/%E3%80%90%E5%84%AA%E8%B3%AA%E7%BE%8E%E6%A5%AD%EF%BC%8Fspa%EF%BC%8F%E5%B7%A5%E4%BD%9C%E5%AE%A4%E9%A0%82%E8%AE%93%E3%80%91%E7%AB%B9%E5%8C%97%E7%B2%BE%E8%8F%AF%E5%95%86%E5%9C%88/', g='C',
     note='店主自述：約 30 坪、3 間附淋浴施作室，裝潢約 150 萬元；裝潢頂讓開價 45 萬元，連 2 台設備開價 68 萬元；月租約 36,000～42,000 元、押金 2 個月'),
 'a90-ctee-tanzi': dict(t='工商時報：潭子園區「宜居美家」移工宿舍進駐率 100%（2022/12/07）', u='https://www.ctee.com.tw/news/20221207701162-431401', g='B',
     note='兩期共投資約 6 億元；第一期全部租出，第二期當時仍在興建；沒有寫月租'),
 'a90-twreporter-dorm': dict(t='報導者：大型仲介蓋移工宿舍（2020/11/15）', u='https://www.twreporter.org/a/migrant-workers-human-resource-agency-reform', g='B',
     note='投資人向銀行貸款近 4 億元，估計就算住滿也要約 20 年回收；第一期 800 人、第二期約 1,200 人是當時的規劃'),
}

CASES = [
 C(case_id='a90-tw-zhubei-beauty-transfer', entry_id='shared-studio', case_name='竹北美業空間：裝潢約 150 萬元，頂讓只開價 45 萬元', country='TW', operator_name='竹北某美業工作室（匿名）', operator_type='個人經營者', city='新竹縣竹北市',
   business_model='承租店面，隔成 3 間附淋浴的施作室做美容，後來想把裝潢頂讓給下一位', asset_type='美業工作室', asset_count='約 30 坪、3 間施作室', reporting_period='2026 年 10 月刊登', original_currency='TWD', accessed_at=D,
   initial_capital=1500000, source_date='2026-10-21', source_type='頂讓廣告（店主自述）', evidence_type='H', source='a90-329-zhubei', metrics=[], outcome='刊登頂讓中，不知道是否成交',
   calculation_method='150 萬元 ÷ 30 坪＝每坪約 5 萬元；裝潢頂讓開價 45 萬 ÷ 150 萬＝三成。初始投入只填裝潢金額，沒有加押金與設備。',
   case_limitations='金額是賣方自己說的，沒有單據；45 萬元是開價，不是成交價；沒有寫營收、開業多久與淨利。原本是自己營業的美容空間，不是分租給多人的共享工作室。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可拿來估隔間裝修單價，也提醒裝修轉手很難拿回原價。用途、消防與房東是否同意分租要另外確認。'),
 C(case_id='a90-tw-tanzi-migrant-dorm', entry_id='corporate-dormitory', case_name='潭子「宜居美家」移工宿舍：兩期約 6 億元，投資人估住滿也要約 20 年回收', country='TW', operator_name='美家人力資源', operator_type='人力仲介公司', city='臺中市',
   business_model='人力仲介在科技產業園區內自建宿舍，提供雇主安排移工入住', asset_type='新建移工宿舍', asset_count='兩期', reporting_period='2020～2022 年報導', original_currency='TWD', accessed_at=D,
   initial_capital=600000000, source_date='2022-12-07', source_type='媒體報導', evidence_type='B', source='a90-ctee-tanzi', src2='a90-twreporter-dorm', metrics=[], outcome='第一期全部租出；第二期於 2024 年啟用',
   calculation_method='採 2022 年報導的兩期約 6 億元。2024 年完工報導改寫總投資 7 億元，範圍含商店等設施，所以不混用。回收 20 年是投資人 2020 年的估計，沒有拿來換算報酬率。',
   case_limitations='沒有公布每床月租、營運成本與淨利；第一期滿租不代表第二期也滿租；報導沒有寫實際床數；報導沒有說清楚土地成本。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='這是大型仲介靠貸款與自有客戶做的生意，小房東很難照搬。能不能住滿，要看手上有沒有雇主客源。'),
]

SEARCH_LOG = {
 'mini-storage': dict(markets=['TW', 'JP', 'HK'], queries=['迷你倉 加盟 開店 投資金額 萬元 坪數 加盟金', '迷你倉 隔間 工程 報價 每坪 整廠輸出', '儲存易 迷你倉 台灣 加盟 投資 裝修費 每坪', '迷你倉庫 營運計畫 碩士論文 投資金額 財務可行性', 'トランクルーム 屋内型 開業 初期費用 坪単価', '判決 迷你倉 裝修工程 工程款'], date=D, found=False,
     note='找到新竹兩家業者的官網價目與隔間、門、許可的平台估價；台灣加盟報導沒有寫金額，兩篇碩士論文的公開頁也沒有投資數字，所以不建案例。'),
}
