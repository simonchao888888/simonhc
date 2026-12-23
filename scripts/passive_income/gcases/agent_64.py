"""研究代理人 64：台灣（TW）補缺案例——廠房出租判決與市有土地標租。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a64-tydv-factory-2146': dict(t='桃園地院 113 年度訴字第 2146 號判決（2025/07/14）：廠房提前退租', u='https://judgment.judicial.gov.tw/FILES/TYDV/113%2c%e8%a8%b4%2c2146%2c20250714%2c1.pdf', g='A',
     note='桃園市一處廠房連同土地出租，占地 1,993 平方公尺，月租 30 萬元、押租金 60 萬元，租期 2021/11/1~2026/10/31；房屋稅由承租人付、地價稅由出租人付。雙方合意於 2023/12/31 終止，承租人到 2024/3/5 才返還。法院判相當於租金的利益 65 萬元、房屋稅 53,282 元，扣掉押租金 60 萬元後應付 103,282 元；出租人請求 180 萬元（6 個月租金額）與修繕費 20 萬元都被駁回。判決沒有寫建物面積；可否上訴與是否確定未查'),
 'a64-yuanlin-lease-bid': dict(t='彰化縣員林市公所：115 年第 3 次標租市有非公用不動產開標結果清冊（2026/08/07 開標）', u='https://ctrl.chcg.gov.tw/files/58_20260813171054092_彰化縣員林市公所115年第3次標租市有非公用不動產開標結果公告清冊.pdf', g='A',
     note='員林段 161-79 等 3 筆土地合計 209 平方公尺，第二種商業區，申報地價每平方公尺 18,200 元；底價與得標年租金都是 1,034,634 元，等於申報地價總額的 27.2%；租期 5 年。另一筆市場地下室停車場 2,837 平方公尺，得標年租金 2,670,000 元、租期 3 年。清冊沒有列得標人與投標家數'),
}

CASES = [
 C(case_id='a64-tw-taoyuan-factory-lease', entry_id='factory-rental', case_name='桃園廠房月租 30 萬元：租客提前退租，房東扣押金後只獲判 10.3 萬元', country='TW', city='桃園市', operator_name='桃園市一位廠房出租人（判決未公開全名）', operator_type='個案當事人',
   business_model='把廠房連同土地出租，租客付房屋稅、房東付地價稅', asset_type='廠房', asset_count='1 處，占地 1,993 平方公尺（約 603 坪）', reporting_period='2021 年 11 月～2024 年 3 月', original_currency='TWD', accessed_at=D,
   rental_revenue=3_600_000, source_date='2025-07-14', source_type='法院判決', evidence_type='B', source='a64-tydv-factory-2146', outcome='提前退租・訴訟', metrics=[],
   calculation_method='年租＝30 萬元 × 12＝360 萬元，是約定金額，不是實收。判賠＝占用利益 65 萬元＋房屋稅 53,282 元－押租金 60 萬元＝103,282 元。',
   case_limitations='單一判決，沒有建物面積、買價、修繕與貸款資料，不能算報酬率，也不能當成桃園廠房行情；判決是否確定未查。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='簽約時要把提前終止、晚還廠房怎麼算錢、修繕憑證與房屋稅由誰付寫清楚；合意提前結束時，原本的違約條款不一定用得上。'),
 C(case_id='a64-tw-yuanlin-land-lease', entry_id='building-land-lease', case_name='員林市公所標租 63 坪商業區土地：得標年租金 103.5 萬元', country='TW', city='彰化縣員林市', operator_name='彰化縣員林市公所', operator_type='政府機關',
   business_model='公有土地公開標租，以年租金競標，承租人自行經營', asset_type='商業區土地', asset_count='3 筆合計 209 平方公尺', reporting_period='2026 年 8 月開標，租期 5 年', original_currency='TWD', accessed_at=D,
   rental_revenue=1_034_634, source_date='2026-08-07', source_type='政府公告（開標結果清冊）', evidence_type='J', source='a64-yuanlin-lease-bid', metrics=[],
   calculation_method='年租金＝申報地價 18,200 元 × 209 平方公尺 × 27.2%＝1,034,634 元；換算每坪每月約 1,364 元。27.2% 的分母是申報地價，不是市價，所以不列為收益率。',
   case_limitations='清冊沒有列得標人與投標家數；得標價與底價相同，看不出競標程度；沒有土地市價。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='各鄉鎮市公所會公告標租結果，私人地主可拿同區、同分區的得標租金當參考，但要自己換算成每坪單價再比。'),
]

SEARCH_LOG = {
 'factory-rental': dict(markets=['TW', 'US', 'SG'], queries=['廠房 實價登錄 平均每坪 單價 月租金 每坪 桃園 台中 2026 廠房租金行情 成交', '廠房出租 判決 每月租金 坪 廠房 租約 114年 租金 給付 廠房 法院 鑑定 每坪 租金'], date=D, found=True, note='沒有查到廠房租金的公開統計，改採一件判決揭露的租約。'),
 'building-land-lease': dict(markets=['TW', 'JP'], queries=['市有土地 標租 停車場 決標 年租金 面積 平方公尺 公告 115年 得標金額'], date=D, found=True),
}
