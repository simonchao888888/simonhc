"""研究代理人 79：台灣（TW）補案例——投資等級債 ETF、堆高機出租、挖土機出工。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a79-pocket-00937b': dict(t='口袋證券 ETF 專區：00937B 群益 ESG 投等債 20+（2026/12/22）', u='https://www.pocket.tw/main/etf-zone/00937B?market=tw', g='C',
     note='市價 14.31 元、規模 2,290.9 億元；含息年化近一年 0.31%、近三年 1.46%、成立以來 4.19%；2026 年度殖利率 5.89%'),
 'a79-mdj-00937b': dict(t='MoneyDJ：群益 ESG 20 年期以上 BBB 投資等級公司債 ETF 配息紀錄（2026/12/22 更新）', u='https://m.moneydj.com/a5.aspx?a=acca298', g='B',
     note='2026 年 1～12 月共 12 次除息，每次 0.072 元；12/16 的年化配息率 6.04%'),
 'a79-chdv-forklift': dict(t='臺灣彰化地方法院 114 年度簡上字第 91 號民事判決（2025/11/24）：電動堆高機租約', u='https://judgment.judicial.gov.tw/FILES/CHDV/114%2c%e7%b0%a1%e4%b8%8a%2c91%2c20251124%2c1.pdf', g='A',
     note='2 台電動堆高機（7FBH30、7FBH15）月租合計 20,000 元含稅，租期 2023/5/1～2024/4/30；二審判返還機器、付 46,667 元，並自 2024/4/11 起每月付 20,000 元到返還為止；一審判付 100,000 元租金已確定'),
 'a79-fsev-forklift': dict(t='臺灣高雄地方法院鳳山簡易庭 113 年度鳳簡字第 646 號判決（2024/11/29）：堆高機租賃', u='https://judgment.judicial.gov.tw/FILES/FSEV/113,鳳簡,646,20241129,1.pdf', g='A',
     note='一台 MITSUBISHI FD30T，月租 15,000 元，租期 2021/10/20～2022/4/19；後續協議未履行，判付 23 萬元，另 9 期每月 1 萬元'),
 'a79-scdv-pc60': dict(t='臺灣新竹地方法院 114 年度簡上字第 81 號民事判決（2026/01/30）：整地工程款', u='https://judgment.judicial.gov.tw/FILES/SCDV/114%2c%e7%b0%a1%e4%b8%8a%2c81%2c20260130%2c1.pdf', g='A',
     note='報價單：PC-60 怪手整地 2 工、每工 9,500 元；怪手運費 2 趟、每趟 3,500 元；追加 1 工 9,500 元與運費 7,000 元；判付 392,700 元整體工程款；沒有寫是否含司機'),
}


def T(cid, entry, name, op, optype, bm, asset, period, sdate, stype, ev, source, calc, limit, notes, app='台灣已有市場但規模有限', **k):
    k.setdefault('metrics', [])
    return C(case_id=cid, entry_id=entry, case_name=name, country='TW', operator_name=op, operator_type=optype, business_model=bm, asset_type=asset, reporting_period=period,
             original_currency='TWD', accessed_at=D, source_date=sdate, source_type=stype, evidence_type=ev, source=source, calculation_method=calc, case_limitations=limit,
             taiwan_applicability=app, taiwan_notes=notes, **k)


CASES = [
 T('a79-tw-00937b-2026', 'investment-grade-bond', '00937B：配息率約 6%，近一年含息只賺 0.31%', '群益投信（00937B）', '上櫃 ETF', '持有 20 年以上 BBB 級美元公司債，每月配息', '投資等級公司債 ETF',
   '至 2026-12-22', '2026-12-22', '基金資料平台', 'E', 'a79-pocket-00937b', '報酬採平台公布值。2026 年 12 次配息各 0.072 元，合計 0.864 元 ÷ 市價 14.31 元＝約 6.04%。',
   '平台整理值，不是投資人的對帳單；成立只有約 3.1 年，沒有五年數字。', '台灣投資等級債 ETF 裡規模很大的一檔。月月領息不代表資產變多，要把淨值變化一起算。', app='台灣已有成熟市場', src2='a79-mdj-00937b',
   metrics=[M('annualized_return', 0.31, '含息報酬', '期初市值', '近 1 年'), M('annualized_return', 1.46, '含息年化報酬', '期初市值', '近 3 年'), M('dividend_yield', 6.04, '2026 年配息 0.864 元', '市價 14.31 元', '2026 年', note='配息率不是報酬率')]),
 T('a79-tw-forklift-two-units', 'forklift-rental', '彰化堆高機租約：2 台月租共 2 萬元，欠租後打到二審才判返還', '順傑起重股份有限公司', '機具出租業者', '把 2 台電動堆高機租給食品公司，按月收租', '電動堆高機 7FBH30、7FBH15 各 1 台',
   '2023/5/1～2024/4/30 租期', '2025-11-24', '法院判決', 'B', 'a79-chdv-forklift', '月租合計 20,000 元含稅 ÷ 2 台＝平均每台 10,000 元；除以 1.05 約 9,524 元未稅。兩台大小不同，實際單價可能不同。',
   '判決沒有寫機器買價、年份、保養費，也沒有說錢是否收到，不能算報酬率。', '本地真實合約價，比網路起價可靠。要把押金、遲付終止與取回機器的條款寫清楚。', asset_count='2 台', outcome='承租人違約，判決返還'),
 T('a79-tw-forklift-fd30t', 'forklift-rental', '高雄堆高機租約：一台三菱 FD30T 月租 15,000 元', '鳳山簡易庭案件中的出租業者', '機具出租業者', '出租一台堆高機半年，後來雙方另立協議分期付款', 'MITSUBISHI FD30T 堆高機',
   '2021/10/20～2022/4/19 租期', '2024-11-29', '法院判決', 'B', 'a79-fsev-forklift', '直接採用判決記載的月租 15,000 元；判付 23 萬元與後續 9 萬元是協議款，不是半年租金，不拿來換算租金收入。',
   '判決沒有寫買價、機齡與維修費；勝訴也不代表已收到錢。', '租期 2022 年結束，2024 年底才判決，出租人要準備週轉金。', asset_count='1 台', outcome='承租人違約，判決勝訴'),
 T('a79-tw-excavator-pc60', 'excavator-rental', '新竹整地報價：PC-60 怪手每工 9,500 元，板車每趟 3,500 元另計', '新竹地院案件中的工程業者', '工程業者', '用怪手整地除草，按工計價，運費另外列', 'PC-60 級挖土機',
   '2023 年', '2026-01-30', '法院判決', 'B', 'a79-scdv-pc60', '報價單第一次進場：2 工×9,500＋2 趟×3,500＝26,000 元，運費占約 27%；追加：9,500＋7,000＝16,500 元，運費占約 42%。',
   '判決沒有寫是否含司機，也沒有機器買價與全年出工天數；這是工程費，不是純出租租金，不能算報酬率。', '工期只有一天時，運費幾乎和工資一樣重；報價單要把運費單獨列出。', outcome='工程款判決勝訴'),
]

SEARCH_LOG = {
 'investment-grade-bond': dict(markets=['TW', 'US'], queries=['00937B 群益ESG投等債20+ 2026年12月 配息 年化配息率 市價 存續期間', '00720B 元大投資級公司債 到期殖利率 存續期間 經理費 2026年11月 月報'], date=D, found=True, note='補 00937B；00720B 與美國 LQD 在既有案例檔已有。最新到期殖利率與存續期間沒有讀到。'),
 'forklift-rental': dict(markets=['TW', 'US'], queries=['堆高機 出租 判決 租金 每月 給付租金 民事判決 堆高機租賃契約', '堆高機 租賃 月租 價格 電動 2.5噸 2026 長租 每月 元 行情', '堆高機 租賃 決標 機關 採購 每月 租金 115年'], date=D, found=True, note='查到兩件判決的實際月租；機關租賃決標單價仍沒有查到。'),
 'excavator-rental': dict(markets=['TW', 'US'], queries=['挖土機 租賃 判決 月租 純出租 給付租金 地方法院', '怪手 工程款 每日 一天 含司機 判決 挖土機出工 天數', '中古挖土機 售價 PC120 PC200 怪手 台灣 出售 萬元 2026'], date=D, found=True, note='查到怪手每工費用與運費；純機具月租與全年出工天數仍沒有公開資料，拍賣網多為零件，沒有整機售價。'),
}
