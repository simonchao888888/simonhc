"""研究代理人 37：風力專案、節能績效合約、GPU 算力出租、YouTube、DeFi、驗證節點。2026-12-20 查證。"""
from global_cases import C
D = '2026-12-20'

SOURCES = {
 'a37-ethex-ynni-teg': dict(t='Ethex：Ynni Teg 社區風機股份募資頁（2025/12/11 開募）', u='https://www.ethex.org.uk/invest/ynni-teg', g='B',
     note='威爾斯 Ceredigion 第二支 800 瓩風機；最低 100 英鎊，目標募資 35 萬英鎊、最低 15 萬英鎊，預定 2026/3/11 截止；目標報酬最高每年 6%，2027 年 7 月起付；本金 2027~2036 年每年還 5%、2037~2041 年每年還 10%；報酬不保證、可能損失全部投資、不受英國金融服務補償計畫保障、沒有次級市場；沒有列過去實際付息'),
 'a37-lbl-esco-2024': dict(t='美國勞倫斯柏克萊國家實驗室：美國 ESCO 產業報告 2022–2024（2026/09/15）', u='https://emp.lbl.gov/news/publication-us-esco-industry-report-industry-size-and-recent-market-trends-2022-2024', g='A',
     note='2024 年產業營收 107 億美元（名目），預估 2027 年 150 億美元；名目營收比 2018 年成長 78%、扣除物價後 45%；2024 年營收 78% 來自公部門、機構客戶與公共住宅；本站只讀報告發布頁，頁面沒有寫合約類型占比與業者利潤'),
 'a37-silicondata-curve': dict(t='Silicon Data：GPU 租價走勢超過遠期曲線（2026/12/01）', u='https://www.silicondata.com/blog/gpu-rents-outrun-forward-curve-h100-b200', g='B',
     note='非超大型雲端業者的每 GPU 小時租價指數：H100 由 2025/11/28 的 1.96 美元升至 2026/11/29 的 3.08 美元，B200 由 4.59 升至 7.21 美元；2025/11 的遠期曲線估 2026/11 H100 為 1.58 美元；68 次月底比較中有 64 次實際高於預估；2026/11/29 的 H100 一年期 2.80 美元、三年期 2.88 美元；資料商自家文章，沒有使用率與成本'),
 'a37-khan-creator-tax': dict(t='京鄉新聞：韓國國稅廳創作者申報收入，前 1% 平均約 13 億韓元（2026/02/16）', u='https://www.khan.co.kr/article/202602162019001/', g='B',
     note='國稅廳提供給國會議員朴成訓的資料：2024 年度 34,806 名個人媒體創作者申報，總收入 2 兆 4,714 億韓元、人均約 7,100 萬；前 1%（348 人）合計 4,501 億、平均 12 億 9,339 萬；後 50%（17,404 人）平均 2,463 萬；2020 年人均 5,651 萬；報導沒有說明是否已扣費用，也沒有單獨列 YouTube'),
 'a37-bmf-krypto-2025': dict(t='德國聯邦財政部：加密資產所得稅函釋（2025/03/06）', u='https://www.deubner-steuern.de/fileadmin/media/Steuern/downloads/files/kryptowerte_bmf_2025-03-06.pdf', g='A',
     note='產生區塊屬類似提供服務，不是單純管理私人財產（第 39 點），符合要件列營業所得；不符合時列其他所得，全年相關所得合計低於 256 歐元免稅（第 45 點），以取得時市價計算，硬體、軟體、折舊與電費可列費用（第 47 點）；委託型被動質押列其他所得（第 48 點）；私人持有滿一年後出售不在課稅期間內（第 53 點），質押不會把支付型代幣延長為十年（第 63 點）；沒有談流動性挖礦。檔案由稅務出版社轉載'),
 'a37-hmrc-lp': dict(t='英國稅務海關總署：加密資產借貸與流動性池的稅務處理（2026/07/13，10/28 更新）', u='https://www.gov.uk/government/publications/cryptoasset-loans-and-liquidity-pools/tax-treatment-of-cryptoasset-loans-and-liquidity-pools', g='A',
     note='預定 2027/4/6 生效：存入自動造市流動性池時以無損益處理；退出時，拿回與原投入相同數量的部分無損益，數量差額才計算損益；約影響 70 萬人；頁面稱「將修正」1992 年資本利得稅法，沒有寫已完成立法；沒有談獎勵代幣的所得與質押'),
}

CASES = [
 C(case_id='a37-gb-ynni-teg-2026', entry_id='wind-project', case_name='英國威爾斯 Ynni Teg：100 英鎊起參與一支 800 瓩風機', country='GB', city='Ceredigion', operator_name='Ynni Teg', operator_type='社區能源組織',
   business_model='向民眾發行社區股份興建風機，用售電收入付息，再分 15 年還本', asset_type='陸域風機', asset_count='1 支（800 瓩）', reporting_period='2025/12/11 開募，預定 2026/3/11 截止', original_currency='GBP', accessed_at=D,
   source_type='募資平台頁面', evidence_type='F', source='a37-ethex-ynni-teg', metrics=[], outcome='募資頁所載條件，完工與付息結果未查到',
   calculation_method='只記錄募資頁的條件。還本比例合計為 5%×10 年加 10%×5 年，等於 100%。6% 是目標上限，不列為實際報酬。',
   case_limitations='這是募資說明，沒有實際付息紀錄，也沒有風機總造價與發電量。本站沒有查到截止後的最終募資結果。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣沒有查到同類小額公開募資管道。向不特定人募資受證券法規規範，費率、地租與併網條件也和英國不同。'),
 C(case_id='a37-us-esco-industry-2024', entry_id='energy-performance-contract', case_name='美國 ESCO 產業：2024 年營收 107 億美元，78% 來自公部門與機構', country='US', operator_name='美國 ESCO 產業整體', operator_type='產業統計',
   business_model='替政府、學校與醫院等客戶做節能工程，部分以節省的能源費付款', asset_type='節能工程與服務', reporting_period='2024 年', original_currency='USD', accessed_at=D,
   source_type='國家實驗室產業調查', evidence_type='D', source='a37-lbl-esco-2024', metrics=[],
   calculation_method='採用報告發布頁的名目營收與客戶占比，沒有另行推算。',
   case_limitations='這是整個產業的營收，不是利潤，也不是單一業者成績。本站只讀到報告發布頁，沒有讀完整報告；2027 年 150 億美元是預估值。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可參考的是客戶組成：付款穩定的公部門占大宗。美國市場規模不能換算成台灣商機。'),
 C(case_id='a37-global-h100-forward-2026', entry_id='gpu-compute-rental', case_name='H100 租價預測失準：市場估 1.58 美元，一年後是 3.08 美元', country='GLOBAL', operator_name='Silicon Data 租價指數', operator_type='產業統計',
   business_model='統計非超大型雲端業者出租 GPU 的每小時價格', asset_type='資料中心 GPU', reporting_period='2025/11/28～2026/11/29', original_currency='USD', accessed_at=D,
   source_type='資料商研究文章', evidence_type='D', source='a37-silicondata-curve', metrics=[],
   calculation_method='來源公布的現貨指數：1.96 → 3.08 美元，驗算漲幅 57%。3.08 除以遠期預估 1.58，約為 1.95 倍。',
   case_limitations='這是租價指數，不含使用率、電費、平台費與折舊，不能當成出租方淨利。資料商有自己的商業利益，涵蓋的業者也不等於個人出租者。',
   taiwan_applicability='資料不足', taiwan_notes='台灣沒有查到公開的每小時租價。可參考的是預測很難準，試算時要同時做漲與跌兩種版本。'),
 C(case_id='a37-kr-creator-tax-2024', entry_id='youtube-channel', case_name='韓國 34,806 名創作者報稅：前 1% 平均約 12.9 億韓元，後 50% 約 2,463 萬', country='KR', operator_name='韓國個人媒體創作者（國稅廳統計）', operator_type='產業統計',
   business_model='以影音內容賺取廣告、業配與其他收入', asset_type='個人媒體頻道', asset_count='34,806 名申報者', reporting_period='2024 年度', original_currency='KRW', accessed_at=D,
   source_type='媒體報導國稅廳資料', evidence_type='D', source='a37-khan-creator-tax', metrics=[],
   calculation_method='驗算：2 兆 4,714 億除以 34,806 人約 7,100 萬；前 1% 的 4,501 億約占總額 18%；12 億 9,339 萬除以 2,463 萬約 52 倍。',
   case_limitations='只包含有申報的人，也包含 YouTube 以外的平台。報導沒有說明金額是否已扣費用，也沒有區分廣告與業配，所以不能當成 YouTube 分潤或淨利。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣沒有查到同類官方分布，韓國金額不能換算成台灣收入。可參考的是收入高度集中在少數頻道。'),
 C(case_id='a37-gb-lp-tax-2027', entry_id='defi-yield', case_name='英國流動性池課稅方案：存入不算賣出，退出只看數量差', country='GB', operator_name='英國稅務海關總署', operator_type='政府機關',
   business_model='規定民眾把加密資產借出或放進流動性池時，資本利得怎麼計算', asset_type='流動性池與加密借貸', reporting_period='2026/7/13 公布，預定 2027/4/6 生效', original_currency='GBP', accessed_at=D,
   source_type='政府公告', evidence_type='J', source='a37-hmrc-lp', metrics=[],
   calculation_method='只記錄公告的規則與影響人數（約 70 萬人），沒有報酬可以計算。',
   case_limitations='公告當時仍寫「將修正」法律，是否完成立法要再查。頁面沒有說明獎勵代幣如何課稅。這是稅制，不代表 DeFi 有獲利。',
   taiwan_applicability='資料不足', taiwan_notes='台灣沒有查到對流動性池的官方說明，不能比照英國方式申報，只能先保留完整交易紀錄。'),
 C(case_id='a37-de-validator-tax-2025', entry_id='validator-node', case_name='德國函釋：自己產生區塊像提供服務，獎勵入帳就算所得', country='DE', operator_name='德國聯邦財政部', operator_type='政府機關',
   business_model='規定驗證者取得區塊獎勵與手續費時怎麼課稅', asset_type='權益證明區塊鏈驗證者', reporting_period='2025/3/6 函釋', original_currency='EUR', accessed_at=D,
   source_type='政府函釋', evidence_type='J', source='a37-bmf-krypto-2025', metrics=[],
   calculation_method='只記錄函釋規則：非營業者全年相關所得合計低於 256 歐元免稅，達到就要課稅；沒有計算節點報酬。',
   case_limitations='函釋沒有提到 32 ETH 門檻，也沒有節點收益。是否屬營業要看個案。本站讀的是稅務出版社轉載的檔案，未查後續修正。',
   taiwan_applicability='資料不足', taiwan_notes='台灣沒有查到驗證獎勵的官方歸類。可參考的是記帳方式：保存入帳日市價、硬體與電費單據。'),
]

_P = '沿用站內既有紀錄：'
_EU = 'ESMA EBA joint report recent developments crypto-assets DeFi lending staking MiCA Article 142 users EU share risks'
SEARCH_LOG = {
 'wind-project': dict(markets=['GB', 'DE'], queries=['community energy co-operative wind turbine UK annual report share interest paid members 2025 2026 wind share offer minimum investment £ projected interest'], date=D, found=True, note='本次新查英國，讀到 Ynni Teg 募資頁；德國沿用站內 Hörstel 與能源合作社案例。丹麥 Middelgrunden 2026 年 3 月通訊需要授權而沒有讀到，未採用。沒有查到英國社區風電的實際付息紀錄。'),
 'energy-performance-contract': dict(markets=['US', 'JP'], queries=['Lawrence Berkeley National Laboratory U.S. ESCO industry market size revenue report 2024 performance contracting share guaranteed savings 2021 2023 revenues', 'ESCO事業 市場規模 2024年度 受注額 ギャランティード・セイビングス シェアード・セイビングス 割合 エネルギーサービス ESCO・エネルギーマネジメント推進協議会 調査'], date=D, found=True, note='兩個市場都是本次新查。美國讀到 2024 年產業營收；日本讀到愛知縣手冊（約 2005 年），沒有查到近年市場規模。國交省文件需要授權而沒有讀到。' + _P + '台灣與美國聯邦計畫。'),
 'gpu-compute-rental': dict(markets=['GLOBAL', 'TW', 'US'], queries=['GPU rental price index H100 per hour November December 2026 Silicon Data OR Ornn OR SemiAnalysis supply demand', 'Vast.ai host documentation hosting fee percentage payout minimum requirements verified datacenter GPU host earnings'], date=D, found=True, note='本次新查全球租價指數與平台出租方文件；平台頁面沒有寫抽成比例與使用率。' + _P + '台灣技鋼土城與美國 H100 價格。台灣時租前次已查無，7 天內不重查。'),
 'youtube-channel': dict(markets=['KR', 'TW'], queries=['국세청 1인 미디어 창작자 유튜버 수입금액 상위 1% 평균 하위 50% 2024 귀속 신고 현황'], date=D, found=True, note='本次新查韓國，讀到報導引用的國稅廳資料；台灣沿用站內既有案例與課稅紀錄。'),
 'defi-yield': dict(markets=['EU', 'GB'], queries=[_EU, 'HMRC cryptoassets manual staking rewards DeFi lending liquidity tax income miscellaneous no gain no loss 2026 legislation'], date=D, found=True, note='歐盟與英國都是本次新查。找到使用規模、風險與課稅方案，沒有查到一般使用者的實際損益分布。' + _P + '全球 Uniswap v3 研究。'),
 'validator-node': dict(markets=['DE', 'EU'], queries=['BMF-Schreiben Kryptowerte 6. März 2025 Staking Blockerstellung Validator gewerblich Einkünfte § 22 Nr. 3 Freigrenze 256 Euro Haltefrist', _EU], date=D, found=True, note='德國與歐盟都是本次新查。沒有查到自行運行節點的實際成本與損益。' + _P + '以太坊官方規則。'),
}
