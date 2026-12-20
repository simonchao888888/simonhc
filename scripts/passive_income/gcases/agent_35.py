"""研究代理人 35：租車、機車、小貨車、貨櫃、冷凍倉、工具出租。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a35-wantrich-hotai': dict(t='旺得富：和運租車上市前業績發表（2026/07/16）', u='https://wantrich.chinatimes.com/news/20260716900471-420101', g='B',
     note='稅前純益 2023 年 14.73 億元、2024 年 12.62 億元、2025 年 11.44 億元，2026 年第一季 3.4 億元；每股盈餘 5.92、5.14、4.61、1.30 元；長租車隊約 4 萬輛、租約多為 3 年；iRent 會員逾 200 萬；沒有寫出租率、市占率、iRent 車輛數與毛利率'),
 'a35-udn-hotai': dict(t='經濟日報：和運租車第 3 季掛牌（2026/07/14）', u='https://udn.com/news/story/7254/9627277', g='B',
     note='合併營收 2023 年 265 億元、2024 年 291 億元、2025 年 297 億元；2025 年稅前純益 11.44 億元、每股盈餘 4.61 元；長租車隊 4 萬輛；iRent 會員突破 200 萬'),
 'a35-bnext-wemo': dict(t='數位時代：WeMo 燒錢近十年終獲利（2026/02/12）', u='https://www.bnext.com.tw/article/90116/wemo-2026', g='B',
     note='WeMo 2015 年成立，2025 年第三季首度單季獲利；該季營收季增 26%、年增 45%；第一代車約 7,000 輛、第二代約 8,000 輛；員工 130 人、會員逾 150 萬；2023 年每分鐘費率由 2.5 元調到 3 元；月費 99 元會員約占用戶 20%、貢獻逾 40% 營收；沒有寫營收金額、累積虧損與每車成本'),
 'a35-ryder-q4-2025': dict(t='Ryder 2025 第四季與全年業績新聞稿（SEC 8-K 附件）', u='https://www.sec.gov/Archives/edgar/data/85961/000162828026007107/a4q25pressreleasedocument.htm', g='A',
     note='2025 全年短租營收 9.37 億美元（前一年 9.76 億）、短租動力車使用率 70%（與前一年相同）、平均短租車隊 33,700 輛（35,300）；中古車出售淨利益 2,200 萬美元（7,200 萬）；中古卡車售價年減 15%、曳引車年減 11%'),
 'a35-jll-cold-jp': dict(t='JLL 日本：冷凍冷藏倉庫市場（2026/12/03）', u='https://www.jll.com/ja-jp/insights/cold-storage-warehouse-japan', g='B',
     note='出租型冷凍冷藏倉存量約 25.6 萬坪，預計 2028 年底前約增為兩倍；2026 年第三季平均租金每坪 9,602 日圓、年增 6.6%，超過常溫倉兩倍；空置率全體 17.7%、完工滿一年者 8.0%；東京都大型冷凍冷藏倉以樓地板面積計 46.5% 屋齡 40 年以上；沒有寫建置成本與電費'),
 'a35-edinburgh-tool-library': dict(t='Edinburgh Tool Library：2024/4～2025/3 年度帳目（慈善機構 SC045162，第三方網站文字辨識版）', u='https://opencharities.uk/sc/SC045162/files/2025-03-31-accounts.md', g='B',
     note='總收入 176,447 英鎊（前一年 193,063），其中補助 87,251、自營收入 87,948、捐款 1,248；總支出約 207,954 英鎊，短絀 31,507；會員 2,853 人、工具借出 16,696 次；Meadowbank 據點免租到 2027 年 9 月，每年約省 1.1 萬英鎊；文字辨識有錯漏，自營收入的細項加總對不上'),
}

CASES = [
 C(case_id='a35-tw-hotai-leasing-2025', entry_id='car-rental', case_name='和運租車：兩年營收增加 12%，稅前獲利少 22%', country='TW', operator_name='和運租車', operator_type='大型企業',
   business_model='企業與個人長租、短租，以及 iRent 共享汽車與機車', asset_type='出租車隊', asset_count='長租約 4 萬輛（iRent 車輛數未揭露）', reporting_period='2025 年度（對照 2023 年）', original_currency='TWD', accessed_at=D,
   gross_revenue=29_700_000_000, source_type='媒體報導公司公布數字', evidence_type='C', source='a35-udn-hotai', src2='a35-wantrich-hotai', metrics=[],
   calculation_method='營收 297÷265，增加 12.1%；稅前純益 11.44÷14.73，減少 22.3%。稅前純益占營收由 5.6% 降到 3.9%，為本站相除。',
   case_limitations='這是全台最大等級車隊的合併數字，含共享車與其他業務。報導沒有寫獲利下降原因，也沒有出租率與每車淨利。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='小型車行的買車價、資金成本與車隊規模都不同，不能用這個比率推算自己的獲利。'),
 C(case_id='a35-tw-wemo-2025', entry_id='scooter-rental', case_name='WeMo：約 1.5 萬輛共享機車，將近十年才首度單季獲利', country='TW', operator_name='WeMo Scooter', operator_type='新創公司',
   business_model='電動機車按分鐘租借，另有日租與 99 元月費會員', asset_type='共享電動機車', asset_count='約 15,000 輛（第一代約 7,000、第二代約 8,000）', reporting_period='2025 年第三季', original_currency='TWD', accessed_at=D,
   source_type='媒體報導業者說法', evidence_type='H', source='a35-bnext-wemo', metrics=[],
   calculation_method='車輛數為兩代車相加；其餘照報導，沒有計算報酬。',
   case_limitations='只說單季獲利，沒有公布營收金額、獲利金額與累積虧損。一季獲利不代表全年獲利。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='共享機車靠規模、系統與調度人力，和車站前的小型日租店是不同生意，車隊規模與虧損承受力都難以複製。'),
 C(case_id='a35-us-ryder-rental-2025', entry_id='truck-rental', case_name='Ryder：短租卡車使用率 70%，賣舊車的獲利少了近七成', country='US', operator_name='Ryder System, Inc.', operator_type='上市公司',
   business_model='商用卡車短租、長租與車隊管理，並出售除役車輛', asset_type='商用卡車與曳引車', asset_count='短租車隊全年平均 33,700 輛', reporting_period='FY2025', original_currency='USD', accessed_at=D,
   rental_revenue=937_000_000, utilization_rate=70, source_type='財報新聞稿（8-K）', evidence_type='C', source='a35-ryder-q4-2025',
   metrics=[M('utilization_rate', 70, '短租動力車使用中', '短租動力車隊', 'FY2025', note='前一年同為 70%；第四季為 72%')],
   calculation_method='使用率為公司公布值。中古車出售淨利益 2,200 萬對 7,200 萬美元，減少 69.4%，為本站計算。',
   case_limitations='客戶以企業為主，車型比台灣小貨車大。短租部門沒有單獨公布淨利。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可參考的是中古車價會直接改變損益。使用率是美國大型業者的數字，不能當成台灣小貨車行的出租率。'),
 C(case_id='a35-jp-jll-cold-2026', entry_id='cold-storage-rental', case_name='日本出租型冷凍冷藏倉：租金是常溫倉兩倍多，空置率也有 17.7%', country='JP', operator_name='日本出租型冷凍冷藏倉市場（JLL 統計）', operator_type='產業統計',
   business_model='不動產業者興建冷凍冷藏倉後出租給物流與食品公司', asset_type='大型冷凍冷藏倉庫', asset_count='出租型存量約 25.6 萬坪', reporting_period='2026 年第三季', original_currency='JPY', accessed_at=D,
   source_type='不動產顧問公司市場報告', evidence_type='D', source='a35-jll-cold-jp', metrics=[],
   calculation_method='照錄來源公布的租金、空置率與存量，沒有計算報酬。',
   case_limitations='統計對象是平均數千到上萬坪的大型設施。來源沒有建置成本、電費與淨利；平均租金 9,602 日圓照日本慣例應為每坪每月，頁面摘錄沒有寫明。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='值得注意的是新倉集中完工會拉高空置率。日本租金不能換算成台灣行情。'),
 C(case_id='a35-gb-edinburgh-tool-library', entry_id='diy-tool-rental', case_name='愛丁堡工具圖書館：一年借出 1.67 萬次，仍有一半收入靠補助', country='GB', city='Edinburgh', operator_name='Edinburgh Tool Library', operator_type='慈善組織',
   business_model='會員付費借用工具，另辦活動與工作坊，並申請補助', asset_type='共享工具', asset_count='會員 2,853 人；工具借出 16,696 次', reporting_period='2024/4～2025/3', original_currency='GBP', accessed_at=D,
   gross_revenue=176_447, source_type='慈善機構年度帳目（第三方文字辨識版）', evidence_type='B', source='a35-edinburgh-tool-library', metrics=[],
   calculation_method='補助 87,251÷176,447＝49.4%。總支出約 207,954÷借出 16,696 次，每次約 12.5 英鎊；自營收入 87,948÷16,696，每次約 5.3 英鎊，兩者為本站相除。',
   case_limitations='非營利組織，支出包含社區活動，不全是借工具的成本。帳目採收付制，部分補助前一年收、今年花。來源為文字辨識版，金額應對照原始檔。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣一般出租業者不易取得同類補助，也少有免租場地，因此不能把它當成可獲利的範本。'),
]

SEARCH_LOG = {
 'car-rental': dict(markets=['TW', 'US'], queries=['和運租車 2025 年 營收 獲利 車隊 輛 iRent 會員 虧損 格上租車 市占 2026', 'Avis Budget Group 2025 full year results vehicle utilization per-unit fleet costs per month revenue per day net loss'], date=D, found=True, note='兩個市場都是本次新查：台灣讀到和運的營收與獲利，美國讀到 Avis Budget 的使用率與每車成本。格上的數字、台灣出租率與每車淨利沒有查到；日本沒有搜尋。'),
 'scooter-rental': dict(markets=['TW'], queries=['WeMo GoShare 共享機車 營運 虧損 獲利 車輛數 周轉率 營收 2026', 'レンタルバイク 事業 売上 店舗数 保有台数 稼働率 決算 2025 レンタル819 キズキ OR Luup OR ヤマハ バイクレンタル 料金 125cc 24時間'], date=D, found=True, note='台灣讀到 WeMo 報導，GoShare 沒有可用數字。日本搜尋過レンタル819，開啟的頁面沒有車輛數、價格或營收，因此不列為已完成比較的市場。海外可核對的機車出租營運數據仍不足。'),
 'truck-rental': dict(markets=['US', 'TW'], queries=['Ryder 2025 fourth quarter full year results commercial rental revenue power fleet utilization used vehicle sales proceeds trucks'], date=D, found=True, note='本次新查美國 Ryder。台灣沿用站內既有日租行情案例，本次沒有重查。'),
 'container-leasing': dict(markets=['GLOBAL', 'DE'], queries=['Textainer OR CAI OR "Triton" container lessor 2025 average CEU per diem rental rate new container price utilization 20-foot disposal price third quarter 2026', 'Triton International third quarter 2026 results container leasing utilization average new container prices per diem used container disposal prices'], date=D, found=True, note='本次讀到 Triton 2026 年第二季報告與 2025 年摘要；Textainer 只有搜尋標題，未採用；沒有查到單櫃購入價、每日租金與 2026 年第三季數字。德國沿用站內既有 P&R 案例。'),
 'cold-storage-rental': dict(markets=['JP', 'US'], queries=['冷蔵倉庫 在庫率 庫腹 賃料 2025 2026 東京 大阪 冷凍冷蔵倉庫 空室率 坪単価 CBRE OR 日本冷蔵倉庫協会'], date=D, found=True, note='本次新查日本，讀到 JLL 報告；沒有查到日本建置成本與電費。美國沿用站內既有 Americold 案例。'),
 'diy-tool-rental': dict(markets=['GB', 'TW'], queries=['tool library annual report 2025 members loans income "Library of Things" tool lending revenue grant funding'], date=D, found=True, note='本次新查英國，讀到愛丁堡工具圖書館帳目；加拿大溫哥華工具圖書館年報讀取失敗，未採用。台灣沿用站內既有五金行日租案例。'),
}
