"""研究代理人 45：FCN、數位帳戶、債券出借、交割借券、標借。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a45-beurlife-nextbank': dict(t='beurlife：2026 下半年數位帳戶利率比較（2026/12/19 更新）', u='https://www.beurlife.com/2018/11/best-digital-bank-deposit-fund-pay.html', g='C',
     note='將來銀行方案 B 每月需完成任務：5 萬元內基礎利率 0.875%，5 萬~200 萬元 2.1%，200 萬元以上 1.6%；方案 A 免任務：5 萬~200 萬元 1.6%，200 萬元以上 1.435%；活動列至 2027/3/31，方案 B 加碼另列至 2027/5/5。個人部落格整理，需以銀行公告為準'),
 'a45-tdcc-settlement': dict(t='集保公司：交割借券帳簿劃撥作業簡報（2024 年 10 月）', u='https://dsp.twse.com.tw/public/static/downloads/tradingDepartment/2_交割借券帳簿劃撥作業_集保公司主講_20241009095332.pdf', g='A',
     note='費率由出借人自訂，上限 7%；上午 11:00 借出、次一營業日 11:00 歸還；低費率優先；零股借券時，借券券商每個借券編號付匯費 30 元；收入按比例分到出借帳戶，無條件捨去；簡報沒有成交統計'),
 'a45-twse-lending-rule': dict(t='證交所：有價證券借貸辦法部分條文修正對照表（第 56、57、61、62、63 條）', u='https://www.twse.com.tw/downloads/zh/trading/information/i5_4.pdf', g='A',
     note='標借上限 7%、議借上限 10%；議借受託券商手續費不超過借券費 10%；標借不足時下午 2:00 前議借、仍不足則下午 2:30 前委託標購（當沖券差除外）。文件沒有標示日期'),
}

CASES = [
 C(case_id='a45-kr-hscei-els-2024', entry_id='fixed-coupon-note', case_name='韓國銀行賣的 H 股指數 ELS：到期只拿回約 48%', country='KR', operator_name='韓國五大銀行', operator_type='銀行銷售統計',
   business_model='投資人買入連結香港 H 股指數的證券，指數大跌時本金受損', asset_type='股權連結證券（ELS）', asset_count='整體市場 2023 年底約 39.6 萬個帳戶', reporting_period='2024 年初至 2024/3 初到期部分', original_currency='KRW', accessed_at=D,
   source_date='2024-03-08', source_type='財經新聞引述統計', evidence_type='D', source='a23-asiae-els', metrics=[], outcome='到期部分大幅虧損',
   calculation_method='到期約 2.1995 兆韓元，償還約 1.0464 兆韓元；損失約 1.1531 兆，1.1531÷2.1995＝52.4%。',
   case_limitations='ELS 連結指數，和連結個股的 FCN 條款不同，天期也不同。只計 2024 年 3 月初前到期的部分，不是所有 ELS 的長期平均報酬，也不含後續銀行補償。來源日期依網址編號判讀。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣 FCN 限專業投資人，商品與銷售規範不同。可參考的是風險：標的大跌時，票息很難補回本金。52.4% 不能當成台灣 FCN 的損失率。'),
 C(case_id='a45-tw-nextbank-2026', entry_id='high-yield-savings', case_name='將來銀行：做任務 2.1%、不做任務 1.6%，差距要算得回來', country='TW', operator_name='將來銀行', operator_type='銀行',
   business_model='純網銀以分段利率與每月任務吸引活存', asset_type='新台幣活期存款', reporting_period='2026/12/19 更新，活動列至 2027/3/31', original_currency='TWD', accessed_at=D,
   source_date='2026-12-19', source_type='部落格利率整理', evidence_type='G', source='a45-beurlife-nextbank', metrics=[], outcome='活動中，條件待官網核對',
   calculation_method='以 5 萬~200 萬元區間內的 95 萬元計：2.1% 一年 19,950 元，1.6% 一年 15,200 元，相差 4,750 元，平均每月約 396 元。假設利率全年不變。',
   case_limitations='公開利率，不是存款人的實際收入。來源是個人部落格，頁面有前後不一致處；活動期間不足一年，不能假設全年都適用。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣可申辦。為了每月任務多花的錢若超過約 396 元，就不划算。同一家銀行存款保險上限為 300 萬元。'),
 C(case_id='a45-global-corpbond-lending-2025', entry_id='bond-lending', case_name='全球公司債借券：一年收入略高於 10 億美元，平均費率還下降', country='GLOBAL', operator_name='全球機構出借市場', operator_type='市場統計',
   business_model='基金等機構把公司債借給交易商，收取借券費', asset_type='公司債', reporting_period='2025 年', original_currency='USD', accessed_at=D,
   source_date='2026-01-20', source_type='產業統計', evidence_type='D', source='a05-sft-2025-review', metrics=[], outcome='市場收入成長不代表個人可參與',
   calculation_method='採用來源公布值：收入略高於 10 億美元、使用率維持 6% 以上、平均費率年減 12%。使用率 6% 代表可借的債券約有九成四沒有借出。',
   case_limitations='來源只說「略高於」與「以上」，不填精確營收與使用率。是全球機構市場，未提供散戶的實際分潤。',
   taiwan_applicability='目前不具充分可行性', taiwan_notes='沒有查到台灣散戶直接出借公司債的公開管道。可用來提醒：持有債券，不代表隨時借得出去。'),
 C(case_id='a45-tw-00679b-lending-2026', entry_id='bond-lending', case_name='00679B 開始海外出借美債：分潤與出借比例尚未揭露', country='TW', operator_name='元大投信', operator_type='ETF 發行公司',
   business_model='債券 ETF 把持有的美國公債經道富銀行借出，收入歸入基金', asset_type='美國公債 ETF', reporting_period='2026 年 9 月宣布', original_currency='TWD', accessed_at=D,
   source_date='2026-09-15', source_type='財經新聞引述公司', evidence_type='F', source='udn-00679b-lending', metrics=[], outcome='業務已宣布，收入未揭露',
   calculation_method='只記錄公司宣布的合作內容。報導沒有基金借券收入，不計算報酬率。',
   case_limitations='公司說法，不是績效。報導沒有列可出借比例、擔保率、收入拆分與實際金額。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣投資人可透過買賣 ETF 間接參與，但要承擔長天期美債與匯率風險。應等年報揭露借券收入後再評估貢獻。'),
 C(case_id='a45-tw-tdcc-settlement-2024', entry_id='settlement-lending', case_name='交割借券 2024 年作業規則：上午 11 點借、次一營業日 11 點還', country='TW', operator_name='集保公司', operator_type='市場基礎設施',
   business_model='出借人把股票提供給有交割需求的券商，收一天費用', asset_type='上市櫃股票與零股', reporting_period='2024 年 10 月作業簡報', original_currency='TWD', accessed_at=D,
   source_date='2024-10', source_type='官方作業簡報', evidence_type='J', source='a45-tdcc-settlement', metrics=[], outcome='制度施行中',
   calculation_method='只記錄規則。零股借券每個編號的 30 元匯費由借券券商付，收入分配時無條件捨去。',
   case_limitations='沒有成交量、成交率與出借人收入。7% 是費率上限，不是平均收入。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可直接向往來券商詢問。2024/12/30 起，要借零股需先同意零股出借。'),
 C(case_id='a45-tw-twse-tender-rule', entry_id='short-cover-lending', case_name='證交所券差流程：標借上限 7%，不足再議借、標購', country='TW', operator_name='臺灣證券交易所', operator_type='證券交易所',
   business_model='證金公司缺券時向持股人公開借入股票', asset_type='上市股票', reporting_period='條文修正對照表，未標日期', original_currency='TWD', accessed_at=D,
   source_date=None, source_type='官方規章', evidence_type='J', source='a45-twse-lending-rule', metrics=[], outcome='制度條文',
   calculation_method='以開盤競價基準 100 元舉例：標借每股上限 7 元，議借上限 10 元；一張分別最多 7,000 元與 10,000 元。',
   case_limitations='這是費用上限，不是成交金額。文件沒有日期，現行條文仍要到證交所核對。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可透過營業員參與，但只有個股缺券時才有機會。'),
]

SEARCH_LOG = {
 'fixed-coupon-note': dict(markets=['TW', 'KR'], queries=['金管會 FCN 疊券 銀行 措施 餘額 12月 2026 敲入 專業投資人', 'FCN 金管會 銀行局 敲入 虧損 統計 億元 疊券 質押成數 檢查 彭金隆 立法院 2026年12月 固定配息商品', 'Korea FSS Hong Kong H-index ELS confirmed losses investors trillion won loss rate knock-in final compensation banks'], date=D, found=True, note='找到 2026 年 9 月底規模與銀行局說明；沒有查到台灣敲入金額、虧損統計或疊券新成數上限。韓國虧損統計沿用站內已讀來源，沒有查到香港、新加坡 FCN 的全市場虧損率。'),
 'high-yield-savings': dict(markets=['TW'], queries=['數位帳戶 高利活儲 2026年12月 升息後 調整 Richart 永豐大戶 將來銀行 LINE Bank 樂天 活存利率 上限'], date=D, found=True, note='讀到 12/19 更新的部落格彙整，未逐家讀銀行官網。美國、日本沿用站內案例。'),
 'bond-lending': dict(markets=['TW', 'GLOBAL'], queries=['債券ETF 證券出借 上限 擔保品 借券收入 比例 證券投資信託基金 出借持有債券 公開說明書 00679B 道富 中央公債 借券'], date=D, found=True, note='重讀 00679B 報導，仍無出借比例與分潤；全球資料重用站內已讀的 2025 年市場統計。紐約聯準銀行的公債出借說明頁未取得授權，沒有採用。'),
 'settlement-lending': dict(markets=['TW'], queries=['臺灣證券交易所 有價證券借貸辦法 交割需求 借券 標借 開盤競價基準 百分之七 操作辦法 條文', '財政部 國稅局 個人 出借有價證券 借券費收入 租賃所得 標借 交割借券 所得類別 扣繳 補充保費'], date=D, found=True, note='找到集保 2024 年作業簡報與個人課稅函釋；沒有查到成交統計。海外交割借券資料本次沒有可用頁面，不補國際案例。'),
 'short-cover-lending': dict(markets=['TW'], queries=['臺灣證券交易所 有價證券借貸辦法 交割需求 借券 標借 開盤競價基準 百分之七 操作辦法 條文', '財政部 國稅局 個人 出借有價證券 借券費收入 租賃所得 標借 交割借券 所得類別 扣繳 補充保費'], date=D, found=True, note='找到證交所條文對照表；文件沒有日期，也沒有查到標借成交金額與得標人收入。日本沿用站內逆日步案例。'),
}
