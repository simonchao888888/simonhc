# V6 真實成功與失敗案例資料庫：只收公開可查證來源；沒有揭露的欄位一律寫「未揭露」，不推估、不虛構。
# type：成功／失敗／警訊（市場或制度層級的風險事件）；license：引用方式（本站只摘要並連回原文）
N = '未揭露'
CASES = [
 dict(id='mrmarket', type='成功', entry='blog-affiliate', title='市場先生：投資部落格廣告與聯盟行銷收入', src='cw-mrmarket', year='2014–2017',
      capital=N, assumption='長期寫投資教育文章，靠搜尋流量帶來廣告與聯盟行銷收入', revenue='2016 年起廣告與聯盟收入約與薪水相當，2017 年後超過（報導）', costs=N, hours='報導未揭露；內容需長期持續產出', cashflow=N, residual='網站與內容資產、個人品牌',
      why='主題有長期搜尋需求、持續產出、建立信任', warning='流量依賴搜尋引擎演算法；收入與個人品牌綁定', replicable='需要專業知識與多年持續寫作；後進者競爭較高'),
 dict(id='imb', type='失敗', entry='p2p-lending', title='im.B 不動產借貸媒合平台違法吸金事件', src='m101-p2p', year='2023',
      capital=N, assumption='投資人相信「不動產擔保、穩定高利息」', revenue=N, costs=N, hours=N, cashflow='投資人本金受損（二審認定吸金約 83.4 億元；主嫌 2025/12 判刑 13 年定讞）', residual=N,
      why='平台以高獲利話術吸金，非金管會核准之特許事業', warning='保證高報酬、擔保品無法自行查證、平台不受金融監理', replicable='不適用（違法事件）'),
 dict(id='taipei-illegal', type='失敗', entry='short-term-rental', title='臺北市非法日租套房裁處', src='tpe-illegal-hotel', year='2025（民國 114 年）',
      capital=N, assumption='以住宅經營短租、未取得旅宿登記', revenue=N, costs='臺北市 114 年裁處 352 次、罰鍰 2,841 萬元（全市合計）', hours=N, cashflow='罰鍰與停業使現金流中斷', residual=N,
      why='未合法登記；115 年起罰 1 次怠金後持續經營即斷水斷電', warning='社區管委會檢舉、平台下架、主管機關稽查', replicable='只有取得合法旅宿登記者可複製'),
 dict(id='claw-bubble', type='警訊', entry='claw-machine', title='夾娃娃機店一年暴增 4 倍', src='tvbs-claw-bubble', year='2018',
      capital=N, assumption='台主分租、場主收租，進入門檻低', revenue=N, costs=N, hours=N, cashflow=N, residual='機台二手價隨熱潮退燒下跌',
      why='店數一年 1,093 → 4,395 家，新竹市成長 8.8 倍最多（報導）', warning='同商圈短期內大量開店、台位月租被抬高', replicable='低門檻代表競爭者也容易複製，供給過剩時收益下降'),
 dict(id='claw-court', type='失敗', entry='claw-machine', title='改裝夾娃娃機玩法遭判違法', src='court-claw-penalty', year='2025',
      capital=N, assumption='改成刮刮樂、骰子換獎品等玩法提高營收', revenue=N, costs='1 年以下有期徒刑、拘役或併科 50 萬～250 萬元罰金（法條）', hours=N, cashflow=N, residual=N,
      why='違反電子遊戲場業管理條例', warning='改機、保證取物金額超過 790 元、商品價值低於保證金額 70%', replicable='不適用（違法）'),
 dict(id='etf-cut', type='警訊', entry='high-dividend-etf', title='高股息 ETF 配息下修', src='wantrich-etf-cut', year='2025',
      capital=N, assumption='以過去配息推估未來月收入', revenue='00919 單季配息下修 0.18 元（約 −25%）', costs=N, hours='幾乎不需管理', cashflow='同樣持股，現金流減少約四分之一', residual='ETF 淨值隨市場波動',
      why='配息來源包含資本利得與收益平準金，不是固定利息', warning='配息率明顯高於成分股股利殖利率、平準金占比高', replicable='任何人都可買進，但配息不保證'),
 dict(id='0056-2008', type='警訊', entry='high-dividend-etf', title='0056 在 2008 年下跌 48.1%', src='udn-0056-perf', year='2008',
      capital=N, assumption='高股息等於低風險', revenue=N, costs=N, hours=N, cashflow='配息仍在，但本金市值約腰斬', residual=N,
      why='股票型資產在金融危機時與大盤同步下跌', warning='把配息當成本金安全的證明', replicable='同類資產在下一次危機可能重演'),
 dict(id='ev-loss', type='警訊', entry='ev-charging', title='充電站業者：客服、故障與管理成本侵蝕利潤', src='setn-ev', year='2026',
      capital=N, assumption='電動車快速成長帶來充電需求', revenue=N, costs='委外真人客服每人月費 4～6 萬元，另有故障維修與場站管理（報導；文章是管理系統產品發表）', hours=N, cashflow='未揭露（報導沒有虧損金額）', residual='未揭露',
      why='使用率不足以覆蓋設備折舊與電費基本費', warning='加盟方案只強調車輛成長、未提供站點使用率實績', replicable='需取得高使用率場址與電價條件'),
]
from cases_v61 import CASES_V61
CASES += CASES_V61
TYPES = ['成功', '實測', '試算', '失敗', '警訊']
FIELDS = [('capital', '初始本金'), ('assumption', '原始投資假設'), ('revenue', '實際營收'), ('costs', '固定及變動成本'), ('hours', '管理時間'), ('cashflow', '現金流'),
          ('residual', '資產殘值'), ('why', '成功或失敗原因'), ('warning', '早期預警訊號'), ('replicable', '可複製條件')]
