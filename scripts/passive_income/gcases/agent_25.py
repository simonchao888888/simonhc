"""研究代理人 25：特別股、可轉債、公司債、海外 ETF、美股個股配息、投資等級債。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a25-udn-wtpref': dict(t='經濟日報：文曄甲種特別股 過年前最後買賣日、2 月 26 日終止上市', u='https://money.udn.com/money/amp/story/5607/9277783', g='B',
     note='文曄甲特（3036A）發行價 50 元；2025/10/13 董事會決議以每股 50 元全數收回；最後買賣日 2026/2/11，2/26 為收回基準日並終止上市；2025 年度股息每千股約 2,117 元，2026 年 1/1～2/25 共 56 天每千股約 391 元，各自待隔年董事會通過盈餘分派後發放；未列收回前市價與總金額'),
 'a25-cna-yg-cb': dict(t='中央社：永冠第四次無擔保轉換公司債無法如期償付（2026/02/23）', u='https://www.cna.com.tw/news/afe/202602230262.aspx', g='B',
     note='該檔可轉債 2026/2/20 滿三年，債券持有人行使賣回權，金額約 10.35 億元；公司說明因短期資金調度壓力無法如期支付，將與債權人協商，並稱總資產遠大於總負債；未列最後償還比例'),
 'a25-udn-yg-1116': dict(t='聯合新聞網：永冠下市前夕，銀行團債務協商獲准、可轉債清償未達共識（2026/11/16）',u='https://udn.com/news/story/7239/9881923',g='B',note='13 家債權銀行的協商案已獲內部核准；多數可轉債債權人不接受公司方案，債權人的要求在銀行協商架構下無法執行；沒有寫清償比例與金額'),
 'a25-udn-yg-halt': dict(t='經濟日報：永冠財報難產 4 月 7 日起股票、可轉債併案停止買賣', u='https://money.udn.com/money/amp/story/5607/9417297', g='B',
     note='僅讀到搜尋結果標題，沒有讀內文：永冠財報未能如期公告，股票與可轉債自 4 月 7 日起併案停止買賣'),
 'a25-udn-cathay-fee': dict(t='經濟日報：國泰證全面降價，美股個股交易手續費 0.08%（2026/01）', u='https://money.udn.com/money/amp/story/5607/9248302', g='B',
     note='適用 2026/1/6～12/31：美股個股 0.08%、無最低手續費；ETF 每筆 3 美元；定期定額最低 10 美元、每筆 0.1 美元。2025 年前 11 個月國人經券商複委託交易海外商品 9.73 兆元，2024 年同期 7.07 兆元；美股約占近八成；國泰證複委託市占率 21.2%'),
 'a25-spglobal-div-4q25': dict(t='S&P Dow Jones Indices：2025 年第四季與全年美國普通股股利統計（2026/01/07）', u='https://press.spglobal.com/2026-01-07-S-P-Dow-Jones-Indices-Reports-U-S-Common-Indicated-Dividend-Payments-Increase-of-13-1-Billion-in-Q4-2025-and-46-4-Billion-for-2025', g='A',
     note='2025 年調高股利 2,293 次（2024 年 2,450）、調降 176 次（2024 年 132，增 33.3%）；調高金額 593 億美元、調降 129 億美元、淨增 464 億美元；S&P 500 有 409 檔配息（81.3%），2025 年每股股利 78.92 美元、年增 5.5%；大型股殖利率 1.16%、只算有配息者 1.39%'),
}

CASES = [
 C(case_id='a25-tw-wtpref-redeem-2026', entry_id='preferred-stock', case_name='文曄甲特：公司以 50 元發行價全數收回，2026 年 2 月下市', country='TW', operator_name='文曄科技（3036A）', operator_type='上市公司（發行人）',
   business_model='發行特別股籌資，每年付約定股息，符合條件後以發行價收回', asset_type='特別股', reporting_period='2025 年度股息與 2026/02/26 收回', original_currency='TWD', accessed_at=D,
   source_type='公司公告（媒體報導）', evidence_type='J', source='a25-udn-wtpref', outcome='已收回並終止上市',
   metrics=[M('dividend_yield', 4.23, '2025 年度每股股息約 2.117 元', '發行價 50 元', '2025 年度', note='本站換算：2.117÷50；以高於 50 元買進者實際較低')],
   calculation_method='若以假設的 52 元買進，領一年股息 2.117 元，再被 50 元收回：2.117－2＝0.117 元，約為成本的 0.23%，未計稅與手續費。52 元是假設價，不是歷史成交價。',
   case_limitations='報導沒有列收回前市價與總金額；股息還要等次年董事會通過盈餘分派才發放。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地直接案例。說明高於發行價買進，會被收回價吃掉股息。'),
 C(case_id='a25-tw-yg-cb-default-2026', entry_id='convertible-bond', case_name='永冠第四次可轉債：持有人要求賣回 10.35 億元，公司付不出來', country='TW', operator_name='永冠能源（發行人）', operator_type='上市公司（發行人）',
   business_model='發行無擔保可轉債，持有人可在約定日把債券賣回公司', asset_type='無擔保轉換公司債', reporting_period='2026 年 2 月', original_currency='TWD', accessed_at=D,
   source_type='重大訊息說明會（媒體報導）', evidence_type='B', source='a25-cna-yg-cb', src2='a25-udn-yg-1116', outcome='未能如期償付・2026/11/18 終止上市，可轉債清償未達共識', metrics=[],
   calculation_method='採用報導的賣回金額約 10.35 億元，不推算回收率或投資人損失。',
   case_limitations='2026/6/1 債權人會議沒有通過公司的清償方案；到 11/16 仍未達成共識，最後能拿回多少沒有公開資料。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地直接案例。賣回權是一項要求公司付款的權利，公司沒錢時仍可能領不到。'),
 C(case_id='a25-tw-cathaylife-sub-2026', entry_id='corporate-bond', case_name='國泰人壽次順位債：10 年期 3.70%、15 年期 3.85%', country='TW', operator_name='國泰人壽', operator_type='保險公司（發行人）',
   business_model='發行無擔保累積次順位公司債，付固定票息', asset_type='次順位公司債', reporting_period='2026 年度第一期', original_currency='TWD', accessed_at=D,
   source_type='公司公告（媒體報導）', evidence_type='J', source='udn-cathay-sub-2026',
   metrics=[M('gross_yield', 3.7, '10 年期票面利率', '面額', '2026 年度第一期'), M('gross_yield', 3.85, '15 年期票面利率', '面額', '2026 年度第一期')],
   calculation_method='採用發行條件。與台積電同年第 3 期 10 年期 2.1% 相比，票面多 3.70－2.10＝1.60 個百分點。',
   case_limitations='發行日不同，利差也包含信用、順位與市場變化；票面利率不是投資人實際報酬。沿用站內既有來源，本次未重讀原文。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地直接案例。次順位指公司清償時排在一般債權之後，較高票息是承擔風險的補償。'),
 C(case_id='a25-tw-subbrokerage-2025', entry_id='overseas-etf', case_name='台灣複委託：2025 年前 11 個月交易 9.73 兆元', country='TW', operator_name='國內券商複委託（整體市場）', operator_type='市場統計',
   business_model='國內券商代投資人到海外交易所買賣股票與 ETF，收手續費', asset_type='海外股票、ETF 等商品', reporting_period='2025 年 1～11 月', original_currency='TWD', accessed_at=D,
   source_type='市場統計（媒體報導）', evidence_type='D', source='a25-udn-cathay-fee', metrics=[],
   calculation_method='9.73÷7.07－1＝37.6%，為 2025 年前 11 個月與 2024 年同期的成長。',
   case_limitations='是買賣成交額，不是資產規模，也沒有 ETF 單獨占比與投資人報酬。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='本地直接資料。只能說明管道普及，不能說明投資人賺錢。'),
 C(case_id='a25-us-dividend-cuts-2025', entry_id='us-stock-dividends', case_name='美國普通股：2025 年有 176 次調降股利，比前一年多三成', country='US', operator_name='S&P Dow Jones Indices 統計範圍', operator_type='指數公司統計',
   business_model='上市公司依獲利決定是否配息與配多少', asset_type='美國普通股', asset_count='調高 2,293 次、調降 176 次', reporting_period='2025 年', original_currency='USD', accessed_at=D,
   source_type='指數公司報告', evidence_type='D', source='a25-spglobal-div-4q25',
   metrics=[M('dividend_yield', 1.16, '年化預計股利', '股價', '2025 年第四季報告', note='美國大型股整體；只算有配息者為 1.39%')],
   calculation_method='176÷132－1＝33.3%。調降金額 129 億美元，調高金額 593 億美元，淨增 464 億美元。',
   case_limitations='是整體次數，不是任一投資組合的減息機率；調降金額 2025 年比 2024 年的 181 億美元少。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣人可用複委託買進，但現金股利一般先扣 30% 美國稅，殖利率要打七折看。'),
]

SEARCH_LOG = {
 'preferred-stock': dict(markets=['TW', 'US'], queries=['特別股 收回 2026 公告 發行價 收回基準日 下市 富邦特 OR 台新 OR 國泰特 OR 中鋼特 股價 跌'], date=D, found=True, note='本次只搜尋台灣；美國 PFF 沿用站內既有案例與搜尋紀錄。沒有查到全體台灣特別股的平均殖利率與收回比例。'),
 'convertible-bond': dict(markets=['TW', 'US'], queries=['可轉債 違約 無法償還 賣回 2025 2026 上市櫃公司 可轉換公司債 債券持有人 跳票', '櫃買中心 轉換公司債 買賣 交易單位 一張 面額十萬元 等價成交系統 漲跌幅 普通公司債 處所議價 投資人須知'], date=D, found=True, note='本次只搜尋台灣；美國 ICVT 沿用站內既有案例與搜尋紀錄。櫃買中心舊版債券頁讀取失敗，沒有取得可轉債漲跌幅規定，也沒有查到全市場違約率。'),
 'corporate-bond': dict(markets=['TW', 'JP', 'US'], queries=['債券ETF 公司債 證券交易稅 停徵 115年底 延長 證券交易稅條例第2條之1 修正 三讀 2026', '櫃買中心 轉換公司債 買賣 交易單位 一張 面額十萬元 等價成交系統 漲跌幅 普通公司債 處所議價 投資人須知'], date=D, found=True, note='本次只搜尋台灣；日本個人向け社債與美國市場沿用站內既有紀錄。截至查證資料只讀到證交稅延長案在立法院委員會初審通過，未確認三讀。'),
 'overseas-etf': dict(markets=['TW', 'JP', 'US'], queries=['複委託 美股 ETF 定期定額 最低 每筆 美元 手續費 最低收費 2026 券商比較 國泰 富邦 永豐', 'IRS nonresident alien dividends 30% withholding portfolio interest exempt interest-related dividends estate tax $60,000 nonresident US stocks', '財政部 2026 海外所得 100萬元 基本所得額 750萬元 最低稅負 股利 合併計稅 8.5% 分開計稅 28% 115年度'], date=D, found=True, note='本次搜尋台灣手續費與稅務、美國預扣稅；日本基金沿用站內既有案例。11 家券商比較頁沒有顯示費率內文，只取得一家券商的費率。'),
 'us-stock-dividends': dict(markets=['US', 'TW'], queries=['S&P Dow Jones Indices U.S. common indicated dividend payments Q3 2026 S&P 500 dividends per share decreases suspensions yield', 'IRS nonresident alien dividends 30% withholding portfolio interest exempt interest-related dividends estate tax $60,000 nonresident US stocks', '財政部 2026 海外所得 100萬元 基本所得額 750萬元 最低稅負 股利 合併計稅 8.5% 分開計稅 28% 115年度'], date=D, found=True, note='搜尋 2026 年第三季股利統計，只取得 2025 年全年版；美國遺產稅門檻沒有讀到官方內文。'),
 'investment-grade-bond': dict(markets=['TW', 'US'], queries=['投資等級債 ETF 2026年12月 到期殖利率 存續期間 00937B 00720B 00751B 00725B 配息 收益平準金 受益人', '債券ETF 公司債 證券交易稅 停徵 115年底 延長 證券交易稅條例第2條之1 修正 三讀 2026'], date=D, found=False, note='本次只搜尋台灣，想讀的債券 ETF 報導讀取失敗，沒有新增案例；美國 LQD 與台灣 00720B 沿用站內既有案例。沒有取得 2026 年 12 月的到期殖利率與存續期間。'),
}
