"""研究代理人 40：金融債、非投資等級債、債券 ETF、台灣 REITs、海外 REITs、股權連結票據。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a40-bvger-at1': dict(t='瑞士聯邦行政法院新聞稿：瑞士信貸 AT1 減記違法（2025/10/14）', u='https://www.bvger.ch/en/newsroom/media-releases/unlawful-write-off-of-at1-capital-instruments-2385', g='A',
     note='2025/10/1 部分裁決（B-2334/2023）：撤銷金融監理局 2023/3/19 命令；涉及面額約 165 億瑞士法郎；理由是瑞信資本仍足、沒有發生條款所定的無法存續事件，且法律依據不足；是否恢復債券尚未裁定，可上訴聯邦最高法院；約 360 案、3,000 名申訴人'),
 'a40-ft-moodys-oct': dict(t='First Trust 引述 Moody’s：投機級違約率（2026/11/24）', u='https://www.ftportfolios.com/retail/blogs/investmentinsights/index.aspx?ID=9055&Print=Y', g='B',
     note='2026/10 底過去 12 個月投機級違約率：全球 4.3%（歷史平均 4.2%）、美國 5.2%；基準情境估 2026/12 全球 3.9%、美國 4.8%'),
 'a40-wantrich-lefu': dict(t='旺得富：樂富一號 REITs 完成 65 億元增資並掛牌（2025/11/18）', u='https://wantrich.chinatimes.com/news/20251118900164-420401', g='B',
     note='第二次追加募集 65 億元，2025/11/17 掛牌；資本由 165.8 億元增為 230.8 億元，總資產逾 350 億元；資金用於買下德國退休基金 BVK 持有的台茂購物中心 50% 產權；台茂年營業額由約 60 億元增為逾 72 億元。沒有列配息與每單位淨值'),
 'a40-ares-202607': dict(t='日本不動產證券化協會 ARES：月報 2026 年 7 月號', u='https://www.ares.or.jp/action/monthly/pdf/ares_monthly_report_202607.pdf', g='A',
     note='2026/6 底：J-REIT 58 檔、市值 15 兆 7,650 億日圓、平均預估分配金殖利率 5.09%（2025 年底 4.56%）、平均淨值倍率 0.84（2025 年底 0.95）、與日本 10 年公債利差 242 個基點、東證 REIT 指數 1,805.16（不含息）'),
}

CASES = [
 C(case_id='a40-ch-cs-at1-writeoff', entry_id='bank-bond', case_name='瑞士信貸 AT1：約 165 億瑞士法郎一夕減記到零，兩年半後一審判違法', country='CH', city='蘇黎世', operator_name='瑞士信貸（已併入瑞銀）', operator_type='銀行',
   business_model='銀行發行無到期日、可減記的次順位資本債，投資人領較高利息，換取在危機時先吸收損失', asset_type='AT1 資本債', reporting_period='2023/3/19 減記，2025/10/1 一審部分裁決', original_currency='CHF', accessed_at=D,
   source_type='法院新聞稿', evidence_type='B', source='a40-bvger-at1', metrics=[], outcome='本金遭全數減記；一審撤銷監理命令，是否恢復債券尚未裁定',
   calculation_method='只引用法院新聞稿所載面額與裁決內容，沒有另行計算投資人損益。',
   case_limitations='裁決可以上訴，本站沒有查到最終結果。這是海外單一銀行案例，不代表每一檔次順位債都會歸零。165 億是面額，不是投資人的實際買進成本。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣銀行也發行無到期日次順位金融債，2026 年 6 月有兩檔利率 4.5%。停息與減記條件依各檔發行辦法與台灣法規，不能直接套用瑞士條款。'),
 C(case_id='a40-global-sg-default-oct-2026', entry_id='high-yield-bond', case_name='投機級違約率 2026 年 10 月底：全球 4.3%、美國 5.2%，高於年中預測', country='GLOBAL', operator_name='Moody’s 投機級發行人統計', operator_type='產業統計',
   business_model='借款給非投資等級公司，以較高利息補償違約', asset_type='非投資等級債', reporting_period='截至 2026/10 底的過去 12 個月', original_currency='NA', accessed_at=D,
   source_type='資產管理公司引述信評機構', evidence_type='D', source='a40-ft-moodys-oct', metrics=[], outcome='預測上修：2026 年底全球 2.8%→3.9%、美國 3.2%→4.8%', src2='ft-moodys-default-2026',
   calculation_method='引用兩份文章所載違約率與預測，比較 5 月與 11 月的差別。假設回收四成時，4.3%×60%＝2.58%，只是示範。',
   case_limitations='只讀到 First Trust 的轉述，沒有讀 Moody’s 原始報告。違約率不等於損失率，也不等於任何一檔 ETF 的實際表現。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣投資人多透過 ETF 或基金持有海外非投資等級債，還要加計費用與匯率。'),
 C(case_id='a40-tw-lefu-r1-2025', entry_id='taiwan-reits', case_name='樂富一號：增資 65 億元，買下台茂購物中心另外一半產權', country='TW', city='桃園', operator_name='樂富一號不動產投資信託', operator_type='不動產投資信託',
   business_model='向投資人募資持有商場，收租後分配', asset_type='購物中心等商用不動產', reporting_period='2025/10/28 募集，2025/11/17 掛牌', original_currency='TWD', accessed_at=D,
   source_type='媒體報導', evidence_type='B', source='a40-wantrich-lefu', metrics=[],
   calculation_method='驗算：165.8 億＋65 億＝230.8 億元。新增資本占增資後約 28%。',
   case_limitations='台茂約 72 億元是商場營業額，不是 REITs 的租金或淨利。報導沒有列配息、每單位淨值與收購後的收益變化。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='這是信託架構下的增資案例。增資會增加單位數，投資人要看每單位可分配收益有沒有跟著增加。'),
 C(case_id='a40-jp-jreit-jun-2026', entry_id='overseas-reits', case_name='日本 J-REIT：58 檔平均殖利率 5.09%，股價是淨值的 0.84 倍', country='JP', operator_name='J-REIT 市場整體', operator_type='產業統計',
   business_model='上市不動產投資法人持有辦公室、住宅、物流與商場，把租金收益分配給投資人', asset_type='商用與住宅不動產', asset_count='58 檔', reporting_period='2026/6 底', original_currency='JPY', accessed_at=D,
   source_type='產業協會月報', evidence_type='D', source='a40-ares-202607', metrics=[M('dividend_yield', 5.09, '預估年分配金', '市場價格', '2026/6 底', note='市場平均預估值，稅前，不含價格與匯率變動')],
   calculation_method='採協會月報的平均值，沒有另行推算。淨值倍率 0.84 代表價格平均比每單位淨值低約 16%。',
   case_limitations='這是市場平均的預估殖利率，不是已實現總報酬，也沒有扣日本預扣稅、手續費與匯差。數字截至 2026 年 6 月底。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣信託型 REITs 只剩 6 檔，基金架構仍待三讀。日本殖利率不能當成台灣 REITs 的報酬。'),
]

_DF = 'Moody\'s OR "S&P Global Ratings" speculative-grade default rate November 2026 trailing 12-month global US forecast 2027'
_TAX = '債券ETF 停徵證券交易稅 2026年底到期 延長 立法院 三讀 證券交易稅條例 第2條之1'
SEARCH_LOG = {
 'bank-bond': dict(markets=['CH', 'JP', 'TW'], queries=['Credit Suisse AT1 CHF 16 billion write-down Swiss Federal Administrative Court ruling unlawful Federal Supreme Court 2026', '金融債券 次順位 自然人 專業投資人 投資門檻 無到期日非累積次順位金融債券 面額 一千萬元 銷售對象 銀行發行金融債券辦法 損失吸收'], date=D, found=True, note='瑞士與台灣是本次新查；日本沿用站內三菱 UFJ 劣後債案例。沒有查到瑞信案的最終結果，也沒有查到台灣各檔對個人的銷售限制。'),
 'high-yield-bond': dict(markets=['GLOBAL', 'TW', 'US'], queries=[_DF], date=D, found=True, note='全球與美國違約率是本次新查，來源為 First Trust 轉述 Moody’s；台灣沿用站內資料。美國利差沿用 2026/10/13 的 FRED 數字。'),
 'bond-etf': dict(markets=['TW', 'US'], queries=[_TAX, '立院三讀 證券交易稅條例第2條之1 主動式債券ETF 納入停徵 公司債金融債 院會 12月', '元大美債20年 00679B 存續期間 有效存續期間 年 平均到期殖利率 2026年11月 月報 經理費 保管費'], date=D, found=True, note='三次搜尋立法進度，最新只到 2026/11/11 委員會初審，沒有查到三讀。00679B 最新存續期間沒有讀到官方數字，頁面用公債算式示範。美國沿用站內 MBB 案例，本次沒有新增案例。'),
 'taiwan-reits': dict(markets=['TW', 'US'], queries=['台灣 REITs 2026 清算 受益人會議 信託契約終止 富邦R1 國泰R1 圓滿R1 樂富一號 王道圓滿 掛牌 剩幾檔', '台灣 REITs 6檔 配息率 2026 清算 受益人大會 新光一號 國泰二號 基金架構 投信投顧法 三讀 12月'], date=D, found=True, note='台灣是本次新查，找到增資與修法進度；沒有查到 2025~2026 年的新清算案與 6 檔的最新配息率。美國沿用站內 Nareit 案例。'),
 'overseas-reits': dict(markets=['GB', 'HK', 'JP', 'SG', 'US'], queries=['J-REIT average distribution yield November 2026 number of listed REITs market capitalization ARES OR JPX'], date=D, found=True, note='日本是本次新查，讀到 2026 年 6 月底數字；其他市場沿用站內既有案例與紀錄。沒有查到台灣投資人持有日本 REITs 的預扣稅率。'),
 'equity-linked-note': dict(markets=['CH', 'HK', 'TW', 'US'], queries=['SEC FINRA investor alert reverse convertible notes principal loss example knock-in receive shares worth less coupon not protected'], date=D, found=True, note='美國是本次新查，讀到 FINRA 警示，屬監理說明，不是投資人損益案例，所以沒有新增案例；瑞士、香港、台灣沿用站內資料。境外結構型商品管理規則現行條文本次需要授權而沒有重讀，資格門檻沿用站內對照表。'),
}
