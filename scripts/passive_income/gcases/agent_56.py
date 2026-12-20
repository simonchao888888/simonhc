"""研究代理人 56：日本大學周邊老公寓案例（維護模式）。2026-12-20 查證。"""
from global_cases import C
D = '2026-12-20'

SOURCES = {
 'a56-bt-jp-rooms': dict(t='今周刊：60 歲屋主買 40 年老屋隔 10 間房，月月倒賠（2026/05/06）', u='https://www.businesstoday.com.tw/article/category/183027/post/202605040019/', g='C',
     note='日本地方偏鄉、鄰近大學的 40 年木造公寓，10 間房；總價 3,000 萬日圓，自備款 1,500 萬日圓來自 2,000 萬日圓退休金；大學部分校區搬遷後空一大半，降租仍難招租；漏水、發霉、白蟻每次修繕數十萬至上百萬日圓；老本賠掉超過一半。沒有寫月租、每月虧損與貸款金額，也沒有可核對的物件地址'),
}

CASES = [
 C(case_id='a56-jp-univ-apartment-10', entry_id='student-housing', case_name='日本大學旁 10 間房老公寓：校區搬遷後空一大半，老本賠掉過半', country='JP', operator_name='60 歲退休屋主（報導未具名）', operator_type='個人',
   business_model='貸款買進整棟老公寓，分間出租給學生', asset_type='40 年木造公寓（10 間）', reporting_period='2026 年 5 月報導', original_currency='JPY', accessed_at=D,
   source_date='2026-05-06', source_type='媒體報導', evidence_type='B', source='a56-bt-jp-rooms', acquisition_cost=30000000, initial_capital=15000000, metrics=[], outcome='虧損・空房過半',
   calculation_method='採用報導的總價與自備款，不推算報酬率；報導沒有寫月租與每月虧損。',
   case_limitations='單一故事，當事人未具名、沒有物件地址，本站無法核對；不能代表日本學生公寓的平均結果。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣大專學生數也在減少。買在單一學校旁，要先查遷校、併校與減招計畫。'),
]
