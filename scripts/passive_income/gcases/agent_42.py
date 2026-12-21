"""研究代理人 42：遊艇出租、挖土機、堆高機、相機、長照輔具、農企股權。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a42-ps-charter': dict(t='Practical Sailor：包船委託方案的財務概觀（2025/04/21）', u='https://www.practical-sailor.com/mailport-ps-advisor/charter-boat-ownership-programs-explained-a-simple-financial-overview/', g='B',
     note='以約 60 萬美元的 Leopard 45 雙體帆船為例：頭期款約 20~25%；保證收入常見每年約 8~9%；五年合約期間由包船公司負擔保養、保險、泊位、清潔與營運費；新船五年可能跌價約 50%；退出車隊後常要大幅整修，但沒有金額；文章明說保證收入抵不過折舊，船主不應期待獲利。文中另有每月 2,000 美元的例子，與 8~9% 的算法不一致'),
 'a42-mohw-aid-qa': dict(t='衛福部：115/7/1 起輔具及居家無障礙環境改善服務規定問答集（115/7/22 版）', u='https://www.mohw.gov.tw/dl-101314-a5590920-5f8d-4ead-b508-fe4b204fcd36.html', g='A',
     note='租賃價格由特約單位依市場機制訂定並報地方主管機關備查，中央不訂統一價；部分負擔第一類 0%、第二類 10%、第三類 30%；租賃含清潔消毒，租期內修繕由特約單位負擔；無法清消的個人衛生品項 5,000 元以下可購置，每人每 3 年上限 5,000 元；原住民族地區與離島可加計 20% 申報；醫療器材須有許可證，無線產品須有電信型式認證；申報要有民眾簽章的服務紀錄表；虛報浮報不付款、追償並可加計違約金'),
 'a42-fugle-1712': dict(t='富果：興農（1712）法說會備忘錄（2026/06/18）', u='https://blog.fugle.tw/post/earnings-call-1712-2026-06-18', g='B',
     note='2025 年合併營收 186.1 億元（年減 1.7%）、毛利率 30.5%、母公司業主淨利 10.94 億元、EPS 2.6 元、現金股利 2.5 元、發放率 96.2%、殖利率約 5.8%；2026 年第一季營收 48.0 億元、歸屬母公司淨利 2.83 億元（年減 15.4%）、EPS 0.67 元；2026 年 1~5 月營收占比：植物保護 58.4%、超市百貨 21.0%、家用品食品 16.5%、其他 4.1%'),
 'a42-udn-6534': dict(t='聯合新聞網：正瀚-創（6534）2026 年上半年財報（2026/07/24）', u='https://udn.com/news/story/7252/9649101', g='B',
     note='農業生技，主力為生物刺激素與植物生長調節劑；上半年營收 13.3 億元（年增 4.3%）、稅後淨利 5.77 億元（年增 32.19%）、EPS 5.65 元；第二季營收 4.59 億元、毛利率 85%、稅後淨利 1.51 億元（年增 300.49%）、EPS 1.5 元，去年同期有匯兌損失所以基期低；上半年配現金 1 元，以當日收盤價計殖利率 1%'),
}

CASES = [
 C(case_id='a42-us-ps-charter-600k', entry_id='yacht-charter', case_name='60 萬美元帆船委託包船五年：租金收入抵不過跌價', country='US', operator_name='Practical Sailor 試算範例', operator_type='媒體估算',
   business_model='買船交給包船公司營運五年，船主收固定收入，公司負擔營運費用', asset_type='45 呎雙體帆船', asset_count='1 艘', reporting_period='五年合約情境，2025/4 發表', original_currency='USD', accessed_at=D,
   source_date='2025-04-21', source_type='航海媒體文章', evidence_type='F', source='a42-ps-charter', metrics=[], outcome='估算情境，不是真實船主的帳',
   calculation_method='本站換算：年收 8~9% 約 48,000~54,000 美元，五年 240,000~270,000 美元；船價跌 50% 為 300,000 美元。兩者相減為負 30,000~60,000 美元，還沒扣貸款利息、稅與退出整修費。',
   case_limitations='船價、保證收入與跌價都是文章的概估，不是成交或實際損益；文章另有每月 2,000 美元的例子，與 8~9% 不一致。美國稅務優惠不適用台灣人。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣整船出租要用非自用遊艇，沒有查到同類保證收入方案。可參考的是算法：收入要先和船的跌價相比。'),
 C(case_id='a42-tw-ltc-aid-rental-rule', entry_id='rehab-aid-rental', case_name='台灣長照輔具租賃：價格由特約單位訂，民眾負擔 0%、10% 或 30%', country='TW', operator_name='衛生福利部', operator_type='政府制度',
   business_model='特約單位出租輔具，政府依額度給付，民眾付部分負擔', asset_type='長照輔具', reporting_period='115/7/1 起，問答集 115/7/22 版', original_currency='TWD', accessed_at=D,
   source_date='2026-07-22', source_type='官方問答集', evidence_type='J', source='a42-mohw-aid-qa', metrics=[], outcome='制度施行中',
   calculation_method='只記錄制度條件。舉例：月租 1,000 元且在額度內，第二類民眾付 100 元，其餘 900 元由政府給付。',
   case_limitations='這是給付規則，不是業者收入或利潤；沒有查到特約單位的出租率、清消成本與獲利。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可直接適用，但各縣市的特約條件與備查價格不同，要向當地衛生局確認。'),
 C(case_id='a42-tw-sinon-1712-2025', entry_id='agribusiness-equity', case_name='興農 2025 年：賺 2.6 元、配 2.5 元，隔年第一季獲利年減 15.4%', country='TW', operator_name='興農（1712）', operator_type='上市公司',
   business_model='農藥等植物保護產品，加上超市百貨與家用品食品', asset_type='上市公司股權', reporting_period='2025 年', original_currency='TWD', accessed_at=D,
   gross_revenue=18_610_000_000, net_profit=1_094_000_000, source_date='2026-06-18', source_type='法說會整理', evidence_type='C', source='a42-fugle-1712',
   metrics=[M('net_profit_margin', 5.9, '母公司業主淨利 10.94 億元', '合併營收 186.1 億元', '2025 年', pre_tax=False, incl_dep=True, note='本站換算')],
   calculation_method='淨利率＝10.94÷186.1＝5.9%；發放率＝2.5÷2.6＝96.2%。',
   case_limitations='公司整體數據，不是股東報酬。2026 年 1~5 月有兩成營收來自超市百貨，不是純農業公司。數字取自第三方整理的法說會備忘錄。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可用零股或整張買賣。發放率接近 100%，獲利下滑時股利沒有多少緩衝。'),
 C(case_id='a42-tw-ch-biotech-6534-1h26', entry_id='agribusiness-equity', case_name='正瀚-創 2026 上半年：七成四獲利集中在第一季', country='TW', operator_name='正瀚（6534）', operator_type='上市公司',
   business_model='研發並銷售生物刺激素與植物生長調節劑', asset_type='公開市場股權', reporting_period='2026 年上半年', original_currency='TWD', accessed_at=D,
   gross_revenue=1_330_000_000, net_profit=577_000_000, source_date='2026-07-24', source_type='財經新聞', evidence_type='C', source='a42-udn-6534',
   metrics=[M('net_profit_margin', 43.4, '稅後淨利 5.77 億元', '營收 13.3 億元', '2026 年上半年', pre_tax=False, incl_dep=True, note='本站換算，只有半年，不可乘二當全年')],
   calculation_method='第一季淨利＝上半年 5.77 億減第二季 1.51 億＝4.26 億元，占 73.8%；淨利率＝5.77÷13.3＝43.4%。',
   case_limitations='只有半年數字，且受出貨季節與匯率影響。第二季年增三倍，主因是去年同期有匯兌損失。不是股東報酬。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='名稱帶「-創」，買賣資格與交易規則要先向券商確認。上半年配息換算殖利率只有 1%，不是高配息股。'),
]

_NO = '本次沒有另搜國際市場，沿用站內既有案例；'
SEARCH_LOG = {
 'yacht-charter': dict(markets=['US', 'TW'], queries=['遊艇碼頭 泊位 收費標準 每月 停泊費 呎 2026 遊艇港 收費', '非自用遊艇 船舶法 修正 載客 娛樂漁船 小船 執照 包船 遊艇 交通部航港局 2026', 'yacht charter management ownership owner income after expenses management fee percentage berthing insurance real figures Whitsundays OR Croatia OR BVI 2025 2026'], date=D, found=True, note='找到美國委託包船估算、高雄公有泊位費與船舶法條文；沒有查到台灣業者的出航天數、船價與保險費。'),
 'excavator-rental': dict(markets=['TW'], queries=['職業安全衛生法 第24條 其他特定機械 挖掘機 操作人員 訓練 115年7月1日 3公噸 緩衝 營造業', '中古挖土機 售價 萬 PC200 PC78 小松 2026 出售 小時', '挖土機 二手 中古 怪手 買賣 價格 幾萬 台灣 小型 30型 60型 120型 開價 行情'], date=D, found=True, note='找到挖掘機納管門檻與罰鍰；台灣二手機開價查無可用頁面。' + _NO + '美國、日本、英國都是企業財報。'),
 'forklift-rental': dict(markets=['TW'], queries=['中古堆高機 價格 電動 2.5噸 萬元 二手 堆高機 月租 2026', '職業安全衛生法 第24條 其他特定機械 挖掘機 操作人員 訓練 115年7月1日 3公噸 緩衝 營造業'], date=D, found=True, note='找到出租方危害告知與操作資格規定；台灣二手堆高機開價沒有讀到可用頁面。' + _NO + '美國有使用率統計。'),
 'camera-rental': dict(markets=[], queries=[], date=D, found=False, note='本次沒有執行新的搜尋，只重整站內已讀過的高雄判決、美國與英國平台費率。台灣高階鏡頭日租前次已查無，7 天內不重查。'),
 'rehab-aid-rental': dict(markets=['TW'], queries=['長照 輔具租賃 特約單位 智慧科技輔具 給付額度 部分負擔 醫療器材商許可執照 申請 2026 縣市 衛生局 公告'], date=D, found=True, note='讀到衛福部公告與問答集；沒有查到特約單位的利潤與出租率。' + _NO + '日本有企業與全國統計。'),
 'agribusiness-equity': dict(markets=['TW'], queries=['農業 興櫃 上市 公司 2026 現金股利 虧損 種苗 養殖 蛋品 農企業 EPS 股東會', '農企業法人 承受耕地 許可 農業發展條例 第34條 農業部 申請 面積 限制 移轉 五年'], date=D, found=True, note='新增兩家台灣公開市場公司與農企業承受耕地許可資料；沒有查到興櫃農業公司的可用財報報導。日本沿用站內投資育成制度。未上市股東報酬前次已查無，不重查。'),
}
