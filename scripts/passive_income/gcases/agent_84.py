"""研究代理人 84：台灣補缺案例——整棟移工宿舍、民宿改裝、娃娃機店統計、自助洗衣。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a84-yam-taisugar': dict(t='蕃新聞：台糖橋頭 159 戶出租宅變移工宿舍後喊停（2026/12/16）', u='https://n.yam.com/Article/20261216546434', g='B',
     note='全案預計投資 4 億 9,474 萬 9 千元（引用台糖 115 年度預算書，不含土地）；底價 2,510 萬元、只有 1 家投標、3 年 2,818 萬元得標；2026/10/2 簽約、11 月中旬入住、12/13 全數搬離；移工約 200 多人；朝合意終止辦理'),
 'a84-ltn-taisugar': dict(t='自由時報地產天下：台糖 4 億多出租宅整棟租給人力仲介當移工宿舍（2026/12/03）', u='https://estate.ltn.com.tw/article/29547', g='B',
     note='159 戶住宅、7 間店面、44 個車位；整棟月租 78.3 萬元，首期 3 年、最長 20 年'),
 'a84-tvbs-minsu': dict(t='TVBS：高雄演唱會經濟，民宿業年增 1 成、買老透天改民宿（2025/06/22）', u='https://news.tvbs.com.tw/life/2910200', g='B',
     note='鹽埕老宅平均入手價不到 500 萬元，業者基礎裝修近 500 萬元；左營建業新村民宿裝修破百萬元、每月固定支出近 10 萬元；一間 5 房包棟收費約 2 萬元；未寫年營收與淨利'),
 'a84-joelin-claw': dict(t='老喬報：台灣遊樂業的法規身分與市場規模（2026/12/10 更新）', u='https://joelin.cc/p/9965', g='C',
     note='整理財政部統計：2025 年夾娃娃機店 10,255 家、申報銷售額 108.9 億元；約 96% 不開統一發票，多為查定額；2013 年為 169 家'),
 'a84-cw-claw': dict(t='天下雜誌：夾娃娃機店新開店潮（2023/08/14）', u='https://www.cw.com.tw/article/5126950', g='B',
     note='平均每台每月淨賺 2,000～4,000 元；小型店資本額中位數 8 萬元；一位店主 2018 年起兼職租台，2023 年在中壢有 3 間店、管理 80 台'),
 'a84-ftv-suites': dict(t='民視：台北老公寓變 3 套房，每間月租 3.6 萬元（2026/05/25）', u='https://sport.ftvnews.com.tw/news/detail/2026525F08M1', g='B',
     note='松山區八德路三段 27 坪老公寓；房東稱買房 5,000 多萬元、裝潢約 700 萬元；隔 3 間套房，原開價每間 3.6 萬元，後改整層月租 9.9 萬元；未寫隔間許可與是否租出'),
}

CASES = [
 C(case_id='a84-tw-taisugar-dorm', entry_id='corporate-dormitory', case_name='台糖橋頭 159 戶整棟租給人力仲介：月租 78.3 萬元，入住約一個月就全數搬離', country='TW', city='高雄市', operator_name='台灣糖業公司', operator_type='國營事業',
   business_model='自建出租住宅，整棟標租給一家人力仲介公司當移工宿舍，一份合約收整筆租金', asset_type='整棟出租住宅', asset_count='159 戶、7 間店面、44 個車位', reporting_period='2026 年 9 月決標、10 月簽約、12 月搬離', original_currency='TWD', accessed_at=D,
   source_date='2026-12-16', source_type='媒體報導（引用公司預算書與標租結果）', evidence_type='B', source='a84-yam-taisugar', src2='a84-ltn-taisugar', outcome='提前退場，朝合意終止辦理',
   metrics=[M('gross_yield', 1.9, '年租金約 939 萬元（得標價）', '預計投資 4 億 9,474 萬 9 千元，不含土地', '依 3 年租約換算', note='合約沒有走完，土地成本未計，實際報酬率會更低')],
   calculation_method='三年 2,818 萬元 ÷ 36 個月＝每月約 78.3 萬元；年租金約 939 萬元 ÷ 造價 4 億 9,474 萬 9 千元＝約 1.9%。平均每戶每月約 4,900 元，未拆出店面與車位。',
   case_limitations='租金是得標價，不是已收到的總額；造價是預算書的預計數，另有報導寫 4 億多元。土地、管理費、稅與最後的終止條件都沒有公開。國營事業的整棟案，不能當成小房東的行情。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='單一承租人退場就整棟空下來。簽約前要先談好用途公開、鄰里溝通，以及誰付搬遷與提前終止的費用。'),
 C(case_id='a84-tw-khh-minsu', entry_id='licensed-short-term-stay', case_name='高雄鹽埕老透天改民宿：房價不到 500 萬元，基礎裝修又花近 500 萬元', country='TW', city='高雄市', operator_name='鹽埕區民宿業者（報導受訪者）', operator_type='個人經營者',
   business_model='買中古透天整修成民宿，按晚或包棟收費', asset_type='老透天民宿', reporting_period='2025 年 6 月報導', original_currency='TWD', accessed_at=D,
   source_date='2025-06-22', source_type='媒體專訪', evidence_type='H', source='a84-tvbs-minsu', metrics=[],
   calculation_method='只列報導數字：鹽埕老宅平均入手價不到 500 萬元、受訪業者基礎裝修近 500 萬元。左營另一間眷村民宿裝修破百萬元、每月固定支出近 10 萬元。',
   case_limitations='沒有年營收、住房率與淨利，不能算報酬率。平均入手價是當地行情，不是這位業者的買價。演唱會期間的需求不能當成全年水準。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='老屋改民宿，裝修費可能和房價一樣高。買房前先確認土地分區與民宿登記能不能過。'),
 C(case_id='a84-tw-claw-2025', entry_id='claw-machine', case_name='娃娃機店 2025 年約 10,255 家，平均每家年銷售額約 106 萬元', country='TW', operator_name='財政部營業稅統計（老喬報整理）', operator_type='政府統計',
   business_model='場主租店面放機台，自己經營或把台位分租給台主', asset_type='選物販賣機店', asset_count='10,255 家', reporting_period='2025 年', original_currency='TWD', accessed_at=D,
   source_date='2026-12-10', source_type='網站整理的政府統計', evidence_type='D', source='a84-joelin-claw', src2='a84-cw-claw', metrics=[],
   calculation_method='申報銷售額 108.9 億元 ÷ 10,255 家＝每家約 106 萬元（本站換算）。天下雜誌 2023 年報導，平均每台每月淨賺 2,000～4,000 元。',
   case_limitations='約 96% 店家不開統一發票，銷售額多由國稅局查定，可能低估；本次沒有打開財政部原始資料表核對。平均值不是中位數，也沒有扣店租、電費與商品成本。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='平均每家一年約 106 萬元，等於每月約 8.8 萬元。先拿自己的店租和電費比一比，再決定要不要開店。'),
 C(case_id='a84-tw-taipei-3suites', entry_id='studio-rental', case_name='台北 27 坪老公寓隔 3 間套房：整層開價月租 9.9 萬元，毛報酬約 2.1%', country='TW', city='臺北市', operator_name='松山區一位房東（報導對象）', operator_type='個人房東',
   business_model='買下老公寓重新裝潢，隔成 3 間套房出租', asset_type='分租套房', asset_count='3 間套房', reporting_period='2026 年 5 月開價', original_currency='TWD', accessed_at=D,
   acquisition_cost=50_000_000, source_date='2026-05-25', source_type='媒體報導的公開開價', evidence_type='G', source='a84-ftv-suites', outcome='招租中（報導時）',
   metrics=[M('gross_yield', 2.1, '年租金開價 118.8 萬元', '房價 5,000 萬元加裝潢 700 萬元', '2026 年 5 月開價', note='房價為「5,000 多萬元」取整數，實際更高，毛報酬會更低')],
   calculation_method='整層月租 9.9 萬元 × 12＝118.8 萬元；118.8 ÷ 5,700 萬元＝約 2.1%。未扣空租、修繕、稅與貸款利息。',
   case_limitations='是開價不是成交，報導沒有寫有沒有租出去，也沒有提隔間與衛浴有沒有申請許可。金額由房東說明轉述。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='單間租金高，不代表報酬高。台北房價太貴時，隔成套房的毛報酬仍可能只有 2% 左右。'),
]

SEARCH_LOG = {
 'studio-rental': dict(markets=['TW'], queries=['房東 隔套房 收租 案例 投入 萬元 裝潢 每月租金 投報率 老公寓', '隔套收租 判決 違章 套房 拆除 投入 裝潢費 月收租金'], date=D, found=True, note='國外案例先前已有，這次只補台灣；法院判決只查到中國案例，沒有採用。'),
 'corporate-dormitory': dict(markets=['TW'], queries=['移工宿舍 出租 每床 月租 整棟 房東 工業區 行情', '外勞宿舍 租金 每人每月 床位 房東 工廠 投報率 透天 報導', '移工宿舍 每床 每月 租金 房東 整棟出租 收益 桃園 台中 新聞'], date=D, found=True, note='國外案例先前已有，這次只補台灣。591 內頁打不開，每床租金只看到刊登標題。'),
 'licensed-short-term-stay': dict(markets=['TW'], queries=['民宿 整修 消防 改裝 成本 萬元 開民宿 資金', '民宿業者 投入 萬元 改建 裝潢 老屋 回本 專訪'], date=D, found=True, note='國外案例先前已有，這次只補台灣的裝修投入；沒有查到單店年營收與淨利。'),
 'self-service-car-wash': dict(markets=['TW', 'CN'], queries=['自助洗車場 投資 成本 萬元 開店 回本 台灣', '自助洗車場 頂讓 工位 萬元 設備 老闆 投資 記者', '自助洗車場 開店 資金 設備 工程 土地 租金 每月 營收'], date=D, found=False, note='只找到加盟平台與行銷公司的估價，沒有台灣業者公開的實際營收與投入，所以不列為經營案例，金額寫在研究頁。'),
}
