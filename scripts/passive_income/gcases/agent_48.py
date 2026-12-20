"""研究代理人 48：土地、農地、建地、工業地、地上權、車位。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a48-tcta-farmland-fine': dict(t='臺中高等行政法院地方行政訴訟庭 114 年度簡字第 97 號判決（2026/08/03）：農地鐵皮屋罰鍰', u='https://judgment.judicial.gov.tw/FILES/TCTA/114%2c%e7%b0%a1%2c97%2c20260803%2c1.pdf', g='A',
     note='雲林縣特定農業區農牧用地，現場有 3 棟未經許可鐵皮建物約 256 平方公尺、圍籬約 130 公尺、碎石鋪面約 590 平方公尺；所有人 113 年 11 月先被罰 6 萬元並限期 3 個月，114 年 4 月再罰 9 萬元；主張存放農村文物屬農業使用，法院不採並駁回；判決沒有提到出租，可上訴，是否確定未查'),
 'a48-wantrich-care-surface': dict(t='旺得富：國產署 4 宗指定產業地上權招標（2026/05/25）', u='https://wantrich.chinatimes.com/news/20260525900209-420101', g='B',
     note='新北、桃園、臺南、嘉義市各 1 宗住宅區土地，合計約 0.85 公頃；權利金底價合計 2 億 2,232 萬餘元；地租年息率底價 3%，其中 1% 隨申報地價調整；存續 70 年；截止收件 2026/8/24、隔日開資格標；114 年曾在高雄左營標脫 1 宗；沒有本批開標結果'),
 'a48-hamamatsu-rent': dict(t='日本濱松市：農地租金資訊（2026/02/26 更新）', u='https://www.city.hamamatsu.shizuoka.jp/nogyoi/shinko/agri/plan/chinshakuinfo.html', g='A',
     note='令和 7 年（2025）成立的農地租約，每 10 公畝年租：旧細江町水田 650 件，平均 6,012、最高 8,000、最低 5,000 日圓；旧浜松市南部海岸旱田 705 件，平均 11,959、最高 20,000、最低 5,000 日圓；旧三ヶ日町旱田 3 件，平均 25,890 日圓'),
}

CASES = [
 C(case_id='a48-jp-hamamatsu-farm-rent-2025', entry_id='farmland-lease', case_name='日本濱松市 2025 年農地租金：水田每公頃約 6 萬、旱田約 12 萬日圓', country='JP', city='濱松市', operator_name='濱松市', operator_type='地方政府統計',
   business_model='市政府公布已成立的農地租約租金，供地主與農民議價參考', asset_type='農地', asset_count='旧細江町水田 650 件、南部海岸旱田 705 件', reporting_period='2025 年（令和 7 年）', original_currency='JPY', accessed_at=D,
   source_date='2026-02-26', source_type='地方政府公告', evidence_type='D', source='a48-hamamatsu-rent', metrics=[], outcome='統計公布中',
   calculation_method='10 公畝是 0.1 公頃，乘以 10 換成每公頃：水田 6,012×10＝60,120 日圓；旱田 11,959×10＝119,590 日圓，都是一年的租金。',
   case_limitations='只挑件數最多的兩個地區，市內差異很大，部分地區件數很少。是租金，不是地主淨收入；沒有地價，不能算報酬率。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣可透過農會與農地銀行出租，但沒有查到同樣完整的分區租金統計。日圓租金不能直接換算成台灣行情。'),
 C(case_id='a48-tw-yunlin-farmland-fine-2026', entry_id='vacant-land-lease', case_name='雲林農地蓋鐵皮屋、鋪碎石：先罰 6 萬，再罰 9 萬', country='TW', city='雲林縣', operator_name='農地所有人（判決未公開姓名）', operator_type='個人',
   business_model='這不是出租案例，是農地未經許可改變使用而被罰的風險案例', asset_type='特定農業區農牧用地', asset_count='鐵皮建物約 256 平方公尺、碎石鋪面約 590 平方公尺', reporting_period='2024 年 11 月至 2026 年 8 月', original_currency='TWD', accessed_at=D,
   source_date='2026-08-03', source_type='法院判決', evidence_type='B', source='a48-tcta-farmland-fine', metrics=[], outcome='所有人敗訴；可上訴，是否確定未查',
   calculation_method='兩次罰鍰合計 6 萬＋9 萬＝15 萬元，不含拆除與訴訟費。',
   case_limitations='判決沒有提到出租，也沒有租金或拆除費。這次訴訟審的是第二次 9 萬元處分。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='要把農地租給人停車、堆料或蓋鐵皮屋的地主可以參考：罰單開給土地所有人，沒改善會再罰。'),
 C(case_id='a48-tw-npa-care-surface-2026', entry_id='surface-rights', case_name='國產署長照等指定產業地上權：4 宗底價 2.22 億元、年息率 3%', country='TW', operator_name='財政部國有財產署', operator_type='政府機關',
   business_model='政府保留土地，設定 70 年地上權給指定產業，收權利金與每年地租', asset_type='住宅區國有地', asset_count='4 宗，約 0.85 公頃', reporting_period='2026 年 5 月公告', original_currency='TWD', accessed_at=D,
   source_date='2026-05-25', source_type='財經新聞', evidence_type='J', source='a48-wantrich-care-surface', metrics=[], outcome='本次沒有查到開標結果',
   calculation_method='222,320,000 元 ÷ 8,500 平方公尺≈每平方公尺 26,155 元，是權利金底價的平均，不是年租金。年息率 3% 中，1% 隨申報地價調整、2% 固定。',
   case_limitations='是招標底價與條件，不是成交價，也不是報酬率；四宗地段不同，平均值只供比較。報導指出底價低於一般公開招標地上權。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='私人地主可參考年息率拆成固定與變動兩部分的寫法，但不能拿公有地底價當自己土地的行情。'),
]

SEARCH_LOG = {
 'farmland-lease': dict(markets=['TW', 'JP'], queries=['農地 租金 每分地 一年 元 稻田 菜園 縣市 行情 農會 出租 2025 2026 公所 農地標租 年租金', '農地 違規使用 出租 地主 罰鍰 區域計畫法 第21條 6萬 30萬 停車場 堆置 恢復田賦 地價稅 土地增值稅 2026'], date=D, found=True, note='查到日本濱松市官方租金與雲林農地罰鍰判決；沒有查到台灣縣市層級的農地租金行情。'),
 'vacant-land-lease': dict(markets=['TW'], queries=['台糖 土地 標租 2026 年租金 底價 建地 停車場 公告 公頃 得標', '農地 違規使用 出租 地主 罰鍰 區域計畫法 第21條 6萬 30萬 停車場 堆置 恢復田賦 地價稅 土地增值稅 2026'], date=D, found=True, note='本次沒有另搜國際市場，沿用站內日本案例。台糖標租底價的開放資料網址未獲授權讀取，沒有取得數字。'),
 'building-land-lease': dict(markets=['TW'], queries=['台糖 土地 標租 2026 年租金 底價 建地 停車場 公告 公頃 得標', '地價稅 停車場用地 工業用地 千分之十 特別稅率 申請期限 9月22日 累進稅率 千分之55 地方稅務局 115年'], date=D, found=True, note='本次沒有另搜國際市場，沿用站內日本案例。找到地價稅規定，沒有新的建地租金成交案例。'),
 'industrial-land-lease': dict(markets=['TW'], queries=['土壤及地下水污染整治法 第31條 污染土地關係人 未盡善良管理人注意義務 連帶清償責任 第8條 公告事業 土地移轉 檢測資料 條文'], date=D, found=True, note='本次沒有另搜國際市場，沿用站內新加坡案例。只補地主污染責任的法規，沒有搜尋租金案例。'),
 'surface-rights': dict(markets=['TW'], queries=['國產署 招標設定地上權 2026 下半年 開標結果 標脫 權利金 地租年息率 12月'], date=D, found=True, note='本次沒有另搜國際市場，沿用站內美國案例。查到 2026 年 5 月指定產業招標條件；沒有查到 5 月與 7 月兩批的開標結果。'),
 'parking-space': dict(markets=['TW'], queries=['2026 車位 租金 價格 六都 平面車位 均價 第三季 月租 投報率 管委會 禁止外租', '國稅局 出租停車位 租賃所得 必要費用 43% 僅出租土地 車位 地價稅 個人出租車位'], date=D, found=True, note='本次沒有另搜國際市場，沿用站內日本案例。查到台北市 2025 年車位均價；社區車位能否扣 43% 沒有讀到明文。'),
}
