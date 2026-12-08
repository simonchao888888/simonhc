"""2026-12-09 事實查核紀錄：逐項記錄原始數值、查證結果、來源與修正理由。
verdict：確認｜修正｜補充｜改分類｜待查證
"""
D = '2026-12-09'
FACTCHECK = [
 dict(n=1, item='Richart 新戶活儲優惠', entry='digital-savings', before='30 萬元內 3.5%（未標期限）', after='30 萬元內 3.5%，活動 2026/7/2~2027/4/1', verdict='補充', src=['m101-digital-2026h2', 'tsb-richart-202608'], reason='優惠有期限，期滿回到一般利率；改列限時優惠、不進正式排名'),
 dict(n=2, item='Richart 舊戶活儲', entry='digital-savings', before='100 萬元內 1.8%', after='100 萬元內 1.8%（需符合條件）', verdict='確認', src=['m101-digital-2026h2'], reason='與 2026 下半年方案一致'),
 dict(n=3, item='臺銀一年期定存', entry='twd-deposit', before='1.70%', after='固定 1.70%（掛牌 2026/11/10）', verdict='確認', src=['bot-twd-202611'], reason='官方牌告一致'),
 dict(n=4, item='大額定存利率', entry='twd-deposit', before='未揭露', after='500 萬元以上一年期 0.77%', verdict='補充', src=['bot-twd-202611', 'm101-bot-large'], reason='大額存款若套用一般牌告會高估利息一倍以上'),
 dict(n=5, item='00878 收益情境', entry='high-dividend-etf', before='9.60%（2026 年配息 3.34 元÷34.8 元）', after='5.09%（2025 年配息 1.77 元÷34.8 元）', verdict='修正', src=['wantgoo-00878', 'uanalyze-00878q4'], reason='2026 年配息多數來自資本損益平準金（賣股價差），近四季成分股股利僅約 0.69 元；單一年度配息不可當長期收益率'),
 dict(n=6, item='00878 壓力測試', entry='high-dividend-etf', before='回到 2025 年水準（−47%）', after='只剩成分股股利（−61%）', verdict='修正', src=['wantgoo-00878'], reason='以可分配股利來源做下限，更貼近配息可持續性'),
 dict(n=7, item='高股息 ETF 稅與補充保費', entry='high-dividend-etf', before='配息全額視為股利所得', after='只有股利所得部分（推估 21%）計稅與補充保費', verdict='修正', src=['wantgoo-00878', 'nhi-supp-pdf'], reason='收益平準金與資本利得分配不屬股利所得；比例為推估，待逐期收益分配組成查證'),
 dict(n=8, item='配息≠總報酬', entry='high-dividend-etf', before='未揭露', after='00878 近 1 年含息報酬 71.71%', verdict='補充', src=['pocket-00878'], reason='讓讀者看見配息只是總報酬的一部分'),
 dict(n=9, item='台灣 REITs 稅制', entry='reits', before='待複核（稅額不估）', after='10% 分離課稅、免證交稅', verdict='修正', src=['uptogo-reits'], reason='取得 C 級來源並計入稅後試算；頁面標示待以不動產證券化條例條文複核'),
 dict(n=10, item='REITs 分配來源', entry='reits', before='未揭露', after='每年分配、比率 ≥ 可分配收益 90%', verdict='補充', src=['twse-shl-reits'], reason='官方說明分配規定'),
 dict(n=11, item='4% 法則分類', entry='withdraw-4pct', before='與收益型模式一起排名', after='改列資產出售/提領，移入資產活化專區', verdict='改分類', src=['smart-4pct'], reason='4% 是提領率（含本金），不是收益率'),
 dict(n=12, item='補充保費門檻', entry='twd-deposit', before='單次 2 萬元、2.11%', after='單次 2 萬元、2.11%、單次上限 1,000 萬元；年度結算改革行政院指示暫緩', verdict='確認', src=['nhi-supp-pdf', 'line-nhi-reform'], reason='官方簡介一致；改革若通過需重新計算'),
 dict(n=13, item='綜所稅級距（115 年度）', entry=None, before='預設 12% 邊際稅率（未標級距）', after='5%：61 萬以下；12%：61~138 萬；20%：138~277 萬；30%：277~519 萬；40%', verdict='補充', src=['tvbs-tax-115', 'cna-tax-115'], reason='試算器改為可選級距，並揭露免稅額 10.1 萬、標準扣除額 13.6 萬'),
 dict(n=14, item='公益出租人租稅優惠', entry='public-interest-landlord', before='每月 1.5 萬元免稅、費用率 43%', after='同左；另房屋稅 1.2%、地價稅 2‰', verdict='確認', src=['tpe-rent-tax-pdf'], reason='臺北市官方一覽表一致；屬租賃制度情境'),
 dict(n=15, item='租賃專法房東端優惠', entry='sublease-master', before='每月 6,000 元免稅、53%/43%', after='同左；優惠延長至 2028/6/26', verdict='確認', src=['tpe-rent-tax-pdf', 'ctee-lease-ext'], reason='官方一覽表一致；包租方與房東端收入分開'),
 dict(n=16, item='借券期間與費率上限', entry='stock-lending', before='最長 6 個月可續借兩次', after='6 個月可展延 2 次；費率上限 16%', verdict='確認', src=['twse-sbl-2026'], reason='證交所簡介一致'),
 dict(n=17, item='借券實際成交率', entry='stock-lending', before='假設一年一半時間借出', after='無公開個人成交率；議借 98%、外資九成以上', verdict='待查證', src=['twse-sbl-insight'], reason='市場以機構議借為主，個人出借成交率無統計，維持不排名'),
 dict(n=18, item='股票質押維持率', entry=None, before='無', after='低於 130% 追繳、兩個營業日補繳', verdict='補充', src=['bnext-pledge-compare'], reason='資產活化專區與質押壓力測試的基準'),
 dict(n=19, item='光電躉購費率', entry='rooftop-solar', before='115 年度費率', after='116 年度草案 2026/12/7 聽證，公告後重新查證', verdict='待查證', src=['ltn-fit-116'], reason='設定法規更新觸發'),
 dict(n=20, item='遊艇出租可行性', entry='yacht-charter', before='候選清單', after='非自用遊艇限包船、不得載客營運；278 艘', verdict='補充', src=['cna-yacht-2024', 'nownews-yacht'], reason='新研究；缺購船價與出航天數，不試算'),
]

# 實際使用的搜尋關鍵字（本次 V4 改版；12/7~12/8 的查詢紀錄見 progress.md）
SEARCH_LOG = [
 ('2026-12-09', 'Richart 活存利率 2026 12月 新戶'), ('2026-12-09', '台灣 REITs 分配 分離課稅 10% 利息所得 不動產證券化條例'),
 ('2026-12-09', '二代健保 補充保費 2.11% 股利 單次 2萬 上限 1000萬 2026'), ('2026-12-09', '115年度 綜合所得稅 免稅額 標準扣除額 課稅級距 儲蓄投資特別扣除額'),
 ('2026-12-09', '不限用途款項借貸 利率 擔保維持率 130% 股票質押 券商 2026'), ('2026-12-09', '00878 2026 年 含息報酬率 股價 總報酬'),
 ('2026-12-09', '借券 出借 成交率 出借費率 平均 證交所 SBL 統計 2026'), ('2026-12-09', '臺灣銀行 一年期定存 利率 機動 2026年12月'),
 ('2026-12-09', '公益出租人 房屋稅 1.2% 地價稅 2‰ 租金 每月1.5萬 免稅 2026'), ('2026-12-09', '租賃住宅 包租 代管 租金 6000元免稅 費用率 53% 43% 所得稅'),
 ('2026-12-09', '保單借款 利率 2026 壽險 以房養老 利率 理財型房貸 利率'), ('2026-12-09', '遊艇出租 台灣 非自用遊艇 遊艇管理規則 營運 租金 一天'),
 ('2026-12-09', '115年度 再生能源電能躉購費率 屋頂型 太陽光電 公告'), ('2026-12-09', '以房養老 利率 2026 銀行 每月撥付 理財型房貸 利率 2026'),
 ('2026-12-09', '挖土機 出租 日租金 台灣 怪手 租賃 價格'), ('2026-12-09', '相機出租 租金 一天 台灣 器材出租 鏡頭 價格 2026'),
]
NOT_COVERED = ['海外模式（美、日、英、澳、新、港、歐）的台灣移植分析：173 項候選尚未逐一研究', '動產租賃（汽機車、露營車）的特許規定與保險成本',
               '工業設備購置價與利用率', '農業與生產資產（幾乎無公開收益資料）', '加密資產在台灣的法規定位', '債券、基金質押的實際成數與利率', '各 ETF 每期收益分配組成（54C 比例）']
