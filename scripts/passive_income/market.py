# V6 台灣被動收入市場行情資料庫（人工查證層）。
# 每筆都必須對應到某份研究的查證數據（entry + fact 關鍵字），build_data 會驗證；
# 自動更新層另由 finance-lab 管線（中央銀行、主計總處公開資料）每日更新，網站建置時讀取。
# 欄位：id、group、item、value（原文）、num（可計算數值，無則 None）、unit、region、spec、price_type（開價／成交／牌告／統計／配息）、
#       sample（樣本數，無則 None）、method、entry、fact（研究中的事實名稱）、cadence（更新週期，天）
M = [
 dict(id='bot-1y', group='銀行定存利率', item='臺銀一年期定存（一般額度、固定）', value='1.825%', num=1.825, unit='%', region='全國', spec='新台幣、500 萬元以下', price_type='牌告', sample=None, method='銀行牌告利率', entry='twd-deposit', fact='臺銀一年期定存（一般）', cadence=30),
 dict(id='bot-1y-large', group='銀行定存利率', item='臺銀一年期定存（500 萬元以上）', value='0.895%', num=0.895, unit='%', region='全國', spec='新台幣、500 萬元以上', price_type='牌告', sample=None, method='銀行牌告利率（2026/12/21 實施）', entry='twd-deposit', fact='臺銀一年期定存（500 萬元以上）', cadence=30),
 dict(id='bot-usd-1y', group='銀行定存利率', item='臺銀美元一年期定存', value='2.3%（大額 2.35%）', num=2.3, unit='%', region='全國', spec='美元', price_type='牌告', sample=None, method='銀行牌告利率', entry='usd-deposit', fact='臺銀美元一年期定存牌告', cadence=30),
 dict(id='richart-new', group='銀行定存利率', item='數位帳戶新戶優利（台新 Richart）', value='30 萬元內 3.5%，活動至 2027/4/1', num=3.5, unit='%', region='全國', spec='新戶、限額 30 萬、限時', price_type='牌告', sample=None, method='銀行官方公告', entry='digital-savings', fact='Richart 新戶優利（2026 下半年方案）', cadence=30),
 dict(id='00878-2026', group='ETF 配息與含息報酬', item='00878 2026 年全年配息', value='3.34 元', num=3.34, unit='元／年', region='台股', spec='國泰永續高股息', price_type='配息', sample=4, method='四季配息加總', entry='high-dividend-etf', fact='00878 2026 年全年配息', cadence=90),
 dict(id='00878-tr', group='ETF 配息與含息報酬', item='00878 近 1 年含息報酬', value='42.02%', num=42.02, unit='%', region='台股', spec='含息總報酬', price_type='統計', sample=None, method='第三方網站計算', entry='high-dividend-etf', fact='00878 近 1 年含息報酬', cadence=30),
 dict(id='0056-2026', group='ETF 配息與含息報酬', item='0056 2026 年全年配息', value='4.936 元（以 12/22 收盤 45.23 元計約 10.9%）', num=4.936, unit='元／年', region='台股', spec='元大高股息', price_type='配息', sample=4, method='四季配息加總', entry='high-dividend-etf', fact='0056 2026 年全年配息', cadence=90),
 dict(id='00937b', group='ETF 配息與含息報酬', item='00937B 近四季現金殖利率', value='約 6.04%', num=6.04, unit='%', region='台股', spec='投資等級債 ETF', price_type='統計', sample=4, method='近四季配息 ÷ 價格', entry='ig-bond-etf', fact='00937B 近四季現金殖利率', cadence=90),
 dict(id='sbl-cap', group='股票出借', item='借券費率上限', value='16%', num=16, unit='%／年', region='台灣', spec='證交所借券制度', price_type='統計', sample=None, method='交易所規定', entry='stock-lending', fact='借券費率上限', cadence=365),
 dict(id='sbl-2025', group='股票出借', item='2025 年借券市場成交值', value='13.80 兆元；議借占 98%', num=13.80, unit='兆元', region='台灣', spec='全市場', price_type='統計', sample=None, method='交易所統計', entry='stock-lending', fact='2025 年借券市場', cadence=365),
 dict(id='sbl-fee', group='股票出借', item='券商出借手續費', value='出借收入的 20%~30%', num=None, unit='%', region='台灣', spec='個人出借', price_type='開價', sample=None, method='二手整理', entry='stock-lending', fact='券商手續費', cadence=180),
 dict(id='hc-rent-unit', group='各縣市租金', item='新竹市整戶月租中位數', value='20,600 元（每坪 621 元，648 筆）', num=20600, unit='元／月', region='新竹市', spec='整戶住宅', price_type='成交', sample=None, method='實價登錄租賃中位數', entry='whole-unit-rental', fact='新竹市整戶月租中位數', cadence=90),
 dict(id='hc-rent-suite', group='各縣市租金', item='新竹市套房月租中位數', value='9,000 元（759 筆）', num=9000, unit='元／月', region='新竹市', spec='套房', price_type='成交', sample=None, method='實價登錄租賃中位數', entry='suite-subletting', fact='新竹市套房月租中位數', cadence=90),
 dict(id='hcc-rent-suite', group='各縣市租金', item='新竹縣套房月租中位數', value='10,200 元（466 筆）', num=10200, unit='元／月', region='新竹縣', spec='套房', price_type='成交', sample=None, method='實價登錄租賃中位數', entry='suite-subletting', fact='新竹縣套房月租中位數', cadence=90),
 dict(id='hc-yield', group='各縣市租金', item='新竹市毛租金報酬率', value='2.1%（竹北 1.4%、新豐 2.6%）', num=2.1, unit='%', region='新竹市', spec='住宅', price_type='統計', sample=None, method='租金中位數 ÷ 房價中位數', entry='whole-unit-rental', fact='新竹市毛租金報酬率', cadence=90),
 dict(id='hc-social', group='各縣市租金', item='新竹社宅包租轉租月租中位數', value='15,000 元（372 筆）', num=15000, unit='元／月', region='新竹', spec='社宅包租轉租', price_type='成交', sample=372, method='實價登錄租賃中位數', entry='social-housing-lease', fact='新竹社宅包租轉租月租中位數', cadence=90),
 dict(id='hc-shop', group='各縣市租金', item='新竹店面月租中位數', value='45,500 元（88 筆）', num=45500, unit='元／月', region='新竹', spec='店面', price_type='成交', sample=88, method='實價登錄租賃中位數', entry='shop-rental', fact='新竹店面月租中位數', cadence=90),
 dict(id='hc-park-rent', group='車位', item='新竹車位月租中位數', value='3,000 元（74 筆）', num=3000, unit='元／月', region='新竹', spec='車位', price_type='成交', sample=74, method='實價登錄租賃中位數', entry='parking-space', fact='新竹車位月租中位數', cadence=90),
 dict(id='hc-park-price', group='車位', item='新竹單一車位成交中位數', value='1,600,000 元（503 筆）', num=1600000, unit='元', region='新竹', spec='單一車位', price_type='成交', sample=503, method='實價登錄買賣中位數', entry='parking-space', fact='新竹單一車位成交中位數', cadence=90),
 dict(id='tpe-park-rent', group='車位', item='台北市車位月租均價', value='2,979 元', num=2979, unit='元／月', region='台北市', spec='車位', price_type='統計', sample=None, method='房仲統計', entry='parking-space', fact='台北市車位月租均價', cadence=180),
 dict(id='yacht-count', group='遊艇', item='遊艇登記數（2025 年）', value='1,636 艘（2021 年 1,208 艘）', num=1636, unit='艘', region='全國', spec='全部登記遊艇（未分自用、非自用）', price_type='統計', sample=None, method='航港局統計（媒體報導）', entry='yacht-charter', fact='遊艇登記數（2025 年）', cadence=365),
 dict(id='excavator-day', group='設備出租', item='怪手日租平台行情', value='最低 4,000、平均 10,000、最高 20,000 元', num=10000, unit='元／日', region='全國', spec='挖土機（含司機與否依報價）', price_type='開價', sample=None, method='平台報價統計', entry='excavator-rental', fact='怪手出租平台行情', cadence=180),
 dict(id='lens-day', group='設備出租', item='入門鏡頭日租實例', value='日租 300 元、押金 2,000 元', num=300, unit='元／日', region='台北', spec='Canon RF 50mm F1.8', price_type='開價', sample=1, method='單一業者報價', entry='camera-rental', fact='入門鏡頭日租實例', cadence=180),
 dict(id='laundry-capex', group='自助事業', item='自助洗衣設備成本', value='200~320 萬元', num=None, unit='元', region='全國', spec='一間店', price_type='開價', sample=None, method='二手資料', entry='self-laundry', fact='設備成本（二手資料）', cadence=180),
 dict(id='laundry-rev', group='自助事業', item='自助洗衣較實際月營收', value='6~8 萬元', num=None, unit='元／月', region='全國', spec='一間店', price_type='開價', sample=None, method='二手資料', entry='self-laundry', fact='較實際月營收（二手資料）', cadence=180),
 dict(id='vending-capex', group='自助事業', item='販賣機機台成本', value='基礎型 5~10 萬、智慧型 15~30 萬', num=None, unit='元', region='全國', spec='販賣機', price_type='開價', sample=None, method='二手資料', entry='vending-machine', fact='機台成本（二手資料）', cadence=180),
 dict(id='fit-115', group='能源設備', item='115 年屋頂型 1~10 瓩躉購費率', value='5.6279 元/度', num=5.6279, unit='元／度', region='全國', spec='屋頂型太陽光電', price_type='牌告', sample=None, method='經濟部公告', entry='rooftop-solar', fact='115 年屋頂型 1~10 瓩費率', cadence=365),
 dict(id='pv-capex', group='能源設備', item='屋頂光電建置成本', value='每瓩約 6~8 萬元', num=None, unit='元／瓩', region='全國', spec='屋頂型', price_type='開價', sample=None, method='媒體整理', entry='rooftop-solar', fact='建置成本', cadence=180),
 dict(id='ev-count', group='能源設備', item='全台電動小客車登記數', value='149,322 輛（2026 年 7 月底）', num=149322, unit='輛', region='全國', spec='電動小客車（報導未寫明是否只含純電）', price_type='統計', sample=None, method='交通部統計（中央社報導）', entry='ev-charging', fact='電動小客車登記數', cadence=180),
]
# 自動更新層：從 finance-lab/src/data/indicators.json 讀取的指標（中央銀行、主計總處公開資料，排程每日更新、含版本與異常偵測）
AUTO = ['tw_cpi', 'tw_rediscount', 'tw_mortgage_rate', 'tw_10y', 'tw_interbank', 'usd_twd', 'us_10y']
