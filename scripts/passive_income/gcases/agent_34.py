"""研究代理人 34：MBS、合法民間借貸、私募信貸、應收帳款融資、商業年金保險、勞退新制月退休金。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a34-dk-nb-buyback-2023': dict(t='丹麥央行：房貸債券買回潛力仍大（2023/11/28）', u='https://www.nationalbanken.dk/en/news-and-knowledge/data-and-statistics/securities/20231128-the-potential-for-buyback-of-mortgage-bonds-remains-significant', g='A',
     note='2023 年 10 月：可提前買回的 30 年固定利率房貸債券有 70% 價格低於 90，流通額逾 6,800 億丹麥克朗；5,820 億低於 80、3,230 億低於 70；攤還型債券 2023 年平均價格約 82；很多借款人可以用低於面額的價格買回自己房貸背後的債券，減少欠款，但換成新貸款可能提高利率並有費用'),
 'a34-au-asic-26273mr': dict(t='澳洲證券投資委員會 ASIC 新聞稿 26-273MR：私募信貸作法仍讓投資人看不清楚（2026/11/10）', u='https://www.asic.gov.au/about-asic/news-centre/find-a-media-release/2026-releases/26-273mr-asic-finds-private-credit-practices-continue-to-leave-investors-in-the-dark', g='A',
     note='2025 年 11 月至 2026 年 8 月檢查 24 檔基金、合計管理 180 億澳元；12 檔零售基金有 9 檔沒有清楚揭露重要資訊；只有 2 檔把利息與借款人費用的經濟利益全數交給投資人；2026 年 9 月以來發出 6 次暫時停止令；顧問建議配置超過 20% 的案卷中，88% 無法證明符合客戶最佳利益'),
 'a34-au-asic-rep846': dict(t='澳洲 ASIC 第 846 號報告：私募信貸基金，投資人知道自己買到什麼嗎（2026/11）', u='https://download.asic.gov.au/media/d5chhc4g/rep846-published-10-november-2026.pdf', g='A',
     note='12 檔零售基金約 80 億澳元、12 檔批發基金約 100 億澳元；零售基金放款違約率多在 0%～5%，另有兩檔為 18% 與 25%；管理人留下的利差最高 5.6%（零售）與 5.9%（批發）；有基金宣傳 24 小時都能拿回錢，ASIC 查明並非如此。只讀到全文約前六成，附錄未讀'),
 'a34-tw-udn-loan-tax-2026': dict(t='聯合新聞網：借出 7 千萬討債拿回 8 千萬土地，還沒拿到錢要先繳稅（2026/06/19）', u='https://udn.com/news/story/7243/9576492', g='B',
     note='2011 年起分次借出 7,110 萬元，以 5 筆土地設定抵押；拍賣無人應買，債權人承受土地，可受分配約 8,270 萬元，超過本金的部分為違約金 639 萬餘元、利息 520 萬餘元；國稅局補稅 402 萬餘元、裁罰約 200 萬元；財政部認為取得土地即已實現所得，駁回訴願；報導沒有說明後續是否提起行政訴訟'),
 'a34-tw-tphv-factoring-2023': dict(t='臺灣高等法院 109 年度重上字第 284 號判決（2023/05/24）', u='https://judgment.judicial.gov.tw/FILES/TPHV/109%2c%e9%87%8d%e4%b8%8a%2c284%2c20230524%2c2.pdf', g='A',
     note='企業與銀行約定以九折承購 21 張發票的應收帳款，票面合計 238,300,699 元、約定金額 214,470,629 元；法院認定背後是不正常的循環交易、提供的資料不真實，銀行可依約解除契約，不必付款，企業上訴駁回'),
}

CASES = [
 C(case_id='a34-dk-callable-mortgage-bonds-2023', entry_id='mortgage-backed-securities', case_name='丹麥房貸債券：利率上升後，攤還型平均價格只剩約 82', country='DK', city=None, operator_name='丹麥央行統計（全市場）', operator_type='官方統計',
   business_model='房貸機構發行債券籌資，屋主可提前買回貸款背後的債券', asset_type='可提前買回的 30 年固定利率房貸債券', asset_count='價格低於 90 的流通額逾 6,800 億丹麥克朗', reporting_period='2023 年 10 月', original_currency='DKK', accessed_at=D,
   source_type='中央銀行統計', evidence_type='D', source='a34-dk-nb-buyback-2023', metrics=[],
   calculation_method='價格以面額 100 為基準，均為央行公布值。本站算例：價格 80 時，欠 100 萬元的屋主可用 80 萬元買回，欠款少 20 萬元，尚未扣除交易費用與新貸款利率。',
   case_limitations='這是 2023 年的價格，不是現在行情，也沒有投資人報酬與配息。丹麥房貸債券由房貸機構發行，結構與美國 MBS 不同，兩者不能直接比殖利率。',
   taiwan_applicability='資料不足', taiwan_notes='本次沒有查台灣券商能否買到丹麥房貸債券。可以借鏡的是價格風險：信用沒有出事，利率上升照樣讓價格大跌。數字屬丹麥市場，不代表台灣。'),
 C(case_id='a34-tw-secured-loan-land-tax-2026', entry_id='private-lending', case_name='借出 7,110 萬元、有土地抵押：拿回土地後先被補稅 402 萬餘元', country='TW', operator_name='未具名（新聞報導的債權人）', operator_type='個人',
   business_model='個人分次出借資金，以 5 筆土地設定抵押，違約後拍賣並承受土地', asset_type='有抵押的民間借款債權', asset_count='5 筆抵押土地', reporting_period='2011 年起借款，2026-06-19 報導', original_currency='TWD', accessed_at=D,
   initial_capital=71_100_000, taxes=4_020_000, source_type='媒體報導（稅務爭議）', evidence_type='B', source='a34-tw-udn-loan-tax-2026', outcome='借款違約・以土地抵債', metrics=[],
   calculation_method='可受分配約 8,270 萬元減本金 7,110 萬元，約 1,160 萬元，等於違約金 639 萬餘元加利息 520 萬餘元。再減補稅 402 萬餘元與罰鍰約 200 萬元，帳面剩約 558 萬元。借款時間分散，不換算年報酬。',
   case_limitations='單一個案，數字為報導的約數。拿到的是土地，日後能賣多少未知；沒有列律師費與持有成本，也不知道後續是否打行政訴訟。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='有抵押仍可能拖很多年。用土地抵債時，超過本金的部分可能在還沒賣地、沒有收到現金前就要繳稅。'),
 C(case_id='a34-au-asic-private-credit-2026', entry_id='private-credit', case_name='澳洲主管機關抽查 24 檔私募信貸基金：9 檔零售基金沒講清楚風險', country='AU', operator_name='澳洲證券投資委員會（ASIC）', operator_type='主管機關',
   business_model='基金募集資金後放款給企業或專案，收取利息與借款人費用，再分配給投資人', asset_type='私募信貸基金', asset_count='24 檔基金，合計約 180 億澳元', reporting_period='2025 年 11 月至 2026 年 8 月檢查', original_currency='AUD', accessed_at=D,
   source_type='主管機關檢查報告', evidence_type='D', source='a34-au-asic-26273mr', src2='a34-au-asic-rep846', metrics=[],
   calculation_method='零售基金約 80 億澳元，加批發基金約 100 億澳元，合計約 180 億澳元。違約率與利差是 ASIC 公布值，本站沒有另外推算報酬。',
   case_limitations='24 檔是抽查樣本，不代表全部市場。報告全文只讀到約前六成，讀到的部分沒有投資人淨報酬、最低投資額與贖回比例統計。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='澳洲有賣給一般人的零售基金，台灣多為私募，只給符合資格的人。可直接拿來問銷售機構的是：誰留下借款人付的費用、違約率怎麼算、能否暫停贖回。'),
 C(case_id='a34-tw-factoring-fake-trade-2023', entry_id='receivables-financing', case_name='台灣高院判決：21 張發票、票面 2.38 億元，背後卻是循環交易', country='TW', operator_name='企業與銀行間的承購契約訴訟', operator_type='企業',
   business_model='銀行約定以票面九折承購企業的應收帳款', asset_type='企業應收帳款', asset_count='21 張發票，票面合計 238,300,699 元', reporting_period='2015 年簽約，2023-05-24 判決', original_currency='TWD', accessed_at=D,
   source_type='法院判決', evidence_type='B', source='a34-tw-tphv-factoring-2023', outcome='契約遭解除・銀行未付款', metrics=[],
   calculation_method='238,300,699 元乘以 90%，約 214,470,629 元，與判決所載約定金額相符。',
   case_limitations='這是企業與銀行的承購糾紛，不是個人投資平台案例，也沒有投資報酬。判決後是否上訴最高法院，本次沒有查。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='有契約、發票與付款人，仍可能是假交易。銀行可依約解除契約而不付款；個人若已經把錢撥出去，就得自己追討。'),
]

_P = '其他市場沿用站內既有紀錄：'
_Q = {
 'mbs': 'Danish mortgage bonds callable 30-year coupon 2026 yield prepayment remortgaging Danmarks Nationalbank OR Finans Danmark mortgage credit statistics',
 'pl1': '全國法規資料庫 民法 第205條 約定利率超過週年百分之十六 第206條 巧取利益 第474條 消費借貸',
 'pl2': '國稅局 私人借貸 利息所得 未申報 補稅 設定抵押權 個人借款 利息 綜合所得稅 民間借貸 無扣繳憑單',
 'pc': 'ASIC private credit surveillance retail wholesale funds report fees conflicts liquidity Australia private credit market A$200 billion 2026',
 'rf1': 'FCI annual review 2026 world factoring volume 2025 statistics Taiwan factoring turnover EUR million',
 'rf2': '應收帳款 債權讓與 通知債務人 民法第297條 判決 應收帳款承購 有追索權 無追索權 重複轉讓 假交易',
 'ca1': '財團法人保險安定基金 保障範圍 年金給付 每一被保險人 每年 20萬元 身故滿期 300萬元 解約金 20% 上限',
 'ca2': '國稅局 年金保險 給付 課稅 要保人受益人不同 基本所得額 3,740萬 保險給付 2026 生存年金 利變年金 免稅',
 'lp': '勞工退休金條例 第24條 提繳年資滿十五年 月退休金 第23條 二年定期存款利率 國庫補足 全國法規資料庫 勞保局 請領',
}
SEARCH_LOG = {
 'mortgage-backed-securities': dict(markets=['DK', 'US'], queries=[_Q['mbs']], date=D, found=True, note='本次新查丹麥，讀到央行價格統計與 Nykredit 2026 年展望；沒有取得目前殖利率。' + _P + '美國 MBB。日本前次搜尋沒有取得票面利率，本次未重查；台灣本地市場本次未搜尋。'),
 'private-lending': dict(markets=['TW', 'HK'], queries=[_Q['pl1'], _Q['pl2']], date=D, found=True, note='本次新查台灣，讀到臺中地院判決與土地抵債課稅報導；沒有讀到全國法規資料庫的民法條文頁，條文以判決引述為準。' + _P + '香港《放債人條例》。沒有查到違約率或平均報酬。'),
 'private-credit': dict(markets=['AU', 'US'], queries=[_Q['pc']], date=D, found=True, note='本次新查澳洲，讀到主管機關新聞稿與第 846 號報告前段；沒有查到投資人淨報酬。' + _P + '美國 BCRED 與 Ares Capital。'),
 'receivables-financing': dict(markets=['GLOBAL', 'TW', 'JP'], queries=[_Q['rf1'], _Q['rf2']], date=D, found=True, note='本次新查全球統計與台灣判決；沒有讀到台灣承購總量、平均費率與壞帳率。' + _P + '日本金融廳說明。'),
 'commercial-annuity': dict(markets=['TW', 'GB'], queries=[_Q['ca1'], _Q['ca2']], date=D, found=True, note='本次新查台灣安定基金限額與保險給付課稅。' + _P + '英國年金報價。沒有新增案例。'),
 'labor-pension-monthly': dict(markets=['TW', 'SG'], queries=[_Q['lp']], date=D, found=True, note='本次新查台灣，讀到臺北市法規查詢系統收錄的條例第三章（108/5/15 修正版）。' + _P + '新加坡 CPF LIFE。沒有查 2026 年 8 月以後的基金收益，也沒有新增案例。'),
}
