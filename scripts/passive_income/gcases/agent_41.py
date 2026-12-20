"""研究代理人 41：學生套房、共居、社宅包租代管、公益出租人、透天分層、店面。2026-12-20 查證。"""
from global_cases import C
D = '2026-12-20'

SOURCES = {
 'a41-mhn-student-202612': dict(t='Multi-Housing News：National Student Housing Report（Yardi Matrix，2026/12/17）', u='https://www.multihousingnews.com/national-student-housing-report-december-2026/', g='B',
     note='Yardi 200 市場 2026 年 9 月出租率估 93.5%，年減 1 個百分點；滿租市場由 36 個減為 18 個，低於 90% 的由 38 個增為 47 個；2026–27 招租季到 8 月的同店租金成長 0.5%，前一季 2.1%；2027–28 學年 11 月刊登租金每床 932 美元、年增 1%；校園四分之一英里內租金漲 0.9%、2～3 英里外跌 1.2%；有六個市場 2024 年以來新增近 2.2 萬床，平均出租率由 2024 年秋 98.1% 降到 88.7%'),
}

CASES = [
 C(case_id='a41-us-yardi-student-2026', entry_id='student-housing', case_name='美國學生宿舍：2026 年秋季出租率 93.5%，新供給多的市場掉到 88.7%', country='US', operator_name='Yardi Matrix', operator_type='產業調查機構',
   business_model='在大學周邊按床位出租專用學生宿舍，多以學年簽約', asset_type='校外學生宿舍', reporting_period='2026 年 9 月估計值與 2026–27 招租季', original_currency='USD', accessed_at=D,
   source_type='產業調查報導', evidence_type='D', source='a41-mhn-student-202612', metrics=[],
   calculation_method='沒有計算報酬率。93.5% 是 Yardi 200 市場的出租率估計值；六個新供給集中的市場由 98.1% 降到 88.7%，減少 9.4 個百分點。932 美元是每床刊登租金，不是成交租金。',
   case_limitations='這是整體市場調查，不是單一房東的收支，也沒有成本、買價與淨利。9 月數字是估計值，另有回報的物件平均為 91.9%。',
   outcome='出租率年減 1 個百分點，租金成長放慢',
   taiwan_applicability='可研究移植，仍需驗證',
   taiwan_notes='可借鏡的是看新供給與離校距離。台灣多是個人房東的套房，很少按床位簽約的專用宿舍，出租率與租金不能直接套用。'),
]

def _log(old, queries, found, note):
    return dict(markets=old, queries=queries, date=D, found=found, note=note)

SEARCH_LOG = {
 'student-housing': _log(['US', 'TW', 'GB', 'JP', 'SG'], ['2026 US student housing pre-lease occupancy rent per bed fall 2026 Yardi Matrix OR RealPage report; coliving', '115學年度 大專校院 學生人數 新生 少子化 教育部 統計 推估'], True,
     '本次新查美國與台灣；英國、日本、新加坡沿用站內 2026-12-13 的紀錄，沒有重查。'),
 'co-living': _log(['US', 'TW', 'GB', 'AU', 'GLOBAL'], ['2026 US student housing pre-lease occupancy rent per bed fall 2026 Yardi Matrix OR RealPage report; coliving', '國土管理署 H-1 宿舍 6個以上使用單元 10個以上床位 分間 免辦變更使用執照 未達 走廊 消防 住宅用火災警報器 出租套房 規定'], False,
     '美國查詢結果都是學生宿舍，沒有共居營運數字；台灣查法規，也沒有找到業者的出租率或損益。英國、澳洲與全球沿用站內 2026-12-13 的紀錄。'),
 'social-housing-lease': _log(['TW', 'GB', 'HK'], ['社會住宅包租代管 第5期計畫 2026 房東 補助 修繕費 租稅優惠 115年'], True,
     '本次只查台灣新一期計畫，讀到行政院核定內容；英國、香港沿用站內 2026-12-13 的紀錄，沒有新增海外案例。'),
 'public-interest-landlord': _log(['TW', 'JP', 'US'], ['公益出租人 認定 有效期限 房屋稅1.2% 地價稅2‰ 住宅法 租金補貼 115年 施行期限'], True,
     '本次只查台灣認定規定與稅率；日本、美國沿用站內 2026-12-13 的紀錄，沒有新增海外案例。'),
 'townhouse-split-rental': _log(['TW', 'GB', 'US'], ['國土管理署 H-1 宿舍 6個以上使用單元 10個以上床位 分間 免辦變更使用執照 未達 走廊 消防 住宅用火災警報器 出租套房 規定'], False,
     '本次只查台灣分間與安全規定，沒有找到整棟透天分層出租的公開收支案例；英國、美國沿用站內 2026-12-13 的紀錄。'),
 'shop-rental': _log(['TW', 'US', 'HK'], ['2026 店面 空置率 台北 商圈 第三季 租金 戴德梁行 OR 住商 OR 信義', '2026年 店面 空置率 租金 投報率 街邊店 東區 西門町 忠孝 空店 季報'], True,
     '找到東區店租變化，沒有讀到 2026 年的店面空置率，查到的季報多是辦公室。美國、香港沿用站內 2026-12-13 的紀錄。'),
}
