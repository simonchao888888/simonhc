# agent_08：小水力、自助寵物洗澡、自動販賣機、製冰販賣機、加水站（2026-12-19 實際搜尋）
# 數字皆取自本次網頁內文；未揭露欄位一律 None。
from global_cases import C, M

D = '2026-12-19'

SOURCES = {
 'a08-osney-hydro': dict(t='Osney Lock Hydro（英國牛津社區水力）歷年發電績效', u='https://wocore.org.uk/osney-lock-hydro/performance/', g='B',
     note='49 瓩；目標每年 186,000 度，前八個完整年度平均 164,000 度；年度實績介於 71,367 度（2025/26）與 244,000 度（2021/22）；頁面未列收入、造價與股東利息；2026-03-31 更新'),
 'a08-cna-hydro': dict(t='中央社：獲台積電青睞 恆水創電談小水力發展關鍵（2024-12-06）', u='https://www.cna.com.tw/news/afe/202412060043.aspx', g='B',
     note='宜蘭「安農萬富」河川型小水力 100KW，2023 年 6 月完工，建置成本超過 4,300 萬元、成本攤提需 13 年，與台積電簽 CPPA；截至 2024 年 9 月台灣小水力裝置量 177.94MW；業者指金融業缺乏小水力專案融資經驗'),
 'a08-carwash-putting': dict(t='Professional Carwashing & Detailing：Putting in a pet wash', u='https://www.carwash.com/putting-pet-wash/', g='C',
     note='Dog Wash USA 執行長：每天 8–10 次、週末約 30 次，每次清潔劑與水電成本 1.20 美元，平均客戶約 1.5 年收回設備價；專用空間至少 100 平方呎；未寫設備價格與營收'),
 'a08-newswitch-jp': dict(t='ニュースイッチ（日刊工業新聞）：自販機稼働台數與節能（2026-08）', u='https://newswitch.jp/p/50052', g='B',
     note='JVMA 統計：飲料等自動販賣機 2025 年底運轉約 388 萬台，較 10 年前減少約 2 成；DyDo 飲料營收約 9 成來自販賣機通路'),
 'a08-iceborn': dict(t='SharpSheets：IceBorn Franchise FDD, Profits & Costs', u='https://sharpsheets.io/blog/iceborn-franchise-fdd-profits-costs-fees/', g='C',
     note='期初投資約 27,095–213,500 美元；每台年營收 15,000–60,000 美元；全美逾 3,300 台；網站自行假設營業利益率 15%、回本 3–7 年，未寫樣本數與年度'),
 'a08-watermill': dict(t='Entrepreneur：Watermill Express 加盟資料', u='https://www.entrepreneur.com/franchises/watermillexpressfranchising/334999', g='C',
     note='期初投資 471,800–596,400 美元、加盟金 25,000 美元、權利金最高 7%；1,266 個單位、成長率 -2%；淨資產要求 50–100 萬美元；2026-12 更新，未列營收'),
}

CASES = [
 C(case_id='a08-gb-osney-hydro', entry_id='small-hydro', accessed_at=D, case_name='英國牛津 Osney Lock 社區小水力：49 瓩，好壞年發電量差三倍', country='GB', city='牛津', operator_name='West Oxford Community Renewables（WOCoRe）', operator_type='社區組織',
   business_model='社區組織在河道水閘設置螺旋式水輪機，售電給環境署、餘電併網', asset_type='49 瓩川流式小水力', asset_count='1 座', reporting_period='2015/16–2025/26', original_currency='GBP',
   source_type='營運單位公布的歷年發電量', evidence_type='H', source='a08-osney-hydro', metrics=[],
   calculation_method='直接採用營運單位公布數字：目標每年 186,000 度，前八個完整年度平均 164,000 度；2021/22 年 244,000 度、2025/26 年 71,367 度。',
   case_limitations='只公布發電量，沒有造價、售電收入與股東配息，不能計算報酬；英國河川條件與台灣不同。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='可借鏡的是水量風險：長期平均比目標低約 12%，單一年度差距更大，台灣評估時也不能用滿載發電量估收入。'),
 C(case_id='a08-tw-annong-hydro', entry_id='small-hydro', accessed_at=D, case_name='宜蘭「安農萬富」：100 瓩小水力投入逾 4,300 萬元，攤提需 13 年', country='TW', city='宜蘭', operator_name='恆水創電', operator_type='專業發電業者',
   business_model='在安農溪設置河川型小水力機組，透過企業購售電協議（CPPA）售電給台積電', asset_type='河川型小水力發電廠', asset_count='1 座、100KW', reporting_period='2023-06 完工；2024-12 報導', original_currency='TWD',
   initial_capital=43_000_000, source_date='2024-12-06', source_type='通訊社報導', evidence_type='B', source='a08-cna-hydro', metrics=[],
   calculation_method='報導寫建置成本「超過」4,300 萬元，本欄填下限；除以 100 瓩約為每瓩 43 萬元（本站換算）。攤提 13 年為報導數字。',
   case_limitations='年發電量、售電價、維運費與淨利均未揭露，無法算報酬率；這是第一座河川型案場，成本含先行者代價，不能當作後續案場行情。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣小水力截至 2024 年 9 月裝置量 177.94MW；開發者是專業公司，不是個人投資者。'),
 C(case_id='a08-us-dogwashusa', entry_id='self-service-pet-wash', accessed_at=D, case_name='美國 Dog Wash USA：設備商稱平均約 1.5 年收回設備價', country='US', operator_name='Dog Wash USA', operator_type='設備供應商',
   business_model='在洗車場等場所設置自助洗狗設備，由飼主自行操作付費', asset_type='自助寵物洗澡設備', reporting_period='報導未標日期', original_currency='USD',
   source_type='產業雜誌引述設備商', evidence_type='F', source='a08-carwash-putting', metrics=[],
   calculation_method='執行長自述：每天洗 8–10 隻、週末約 30 隻，每次清潔劑與水電成本 1.20 美元；平均客戶約 1.5 年收回設備購置價。皆非本站計算。',
   case_limitations='發言者就是賣設備的人；沒有設備價格、每次收費、營收與租金，回本說法無法驗證，也未說是否扣除施工與人工。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='美國多附設在洗車場，地點成本由本業分攤；台灣若獨立承租店面，租金會使回本明顯變長。'),
 C(case_id='a08-jp-vending-2025', entry_id='vending-machine', accessed_at=D, case_name='日本：2025 年底約 388 萬台販賣機，十年減少約兩成', country='JP', operator_name='日本自動販売システム機械工業会（統計）', operator_type='產業公會',
   business_model='飲料廠與營運商在街頭、辦公室設置販賣機', asset_type='飲料等自動販賣機', asset_count='約 388 萬台', reporting_period='2025 年底', original_currency='JPY',
   source_date='2026-08', source_type='產業公會統計（媒體報導）', evidence_type='D', source='a08-newswitch-jp', metrics=[], outcome='整體台數萎縮',
   calculation_method='台數與十年變化為公會統計，由日刊工業新聞報導。',
   case_limitations='只有台數，沒有單台營收與利潤；不能推論個人經營一台的報酬。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='販賣機最普及的市場也在縮減，評估點位時應把人流減少與補貨人力納入壓力測試。'),
 C(case_id='a08-us-iceborn', entry_id='ice-vending', accessed_at=D, case_name='美國 IceBorn：投資 2.7 萬至 21.4 萬美元，每台年營收 1.5 萬至 6 萬美元', country='US', operator_name='IceBorn（加盟品牌）', operator_type='加盟總部',
   business_model='加盟者購置戶外自動製冰販賣機，24 小時販售袋裝冰', asset_type='自動製冰販賣機', asset_count='全美逾 3,300 台', reporting_period='網頁 2026-06 更新，營收年度未揭露', original_currency='USD',
   source_type='第三方加盟資料網站', evidence_type='F', source='a08-iceborn', metrics=[],
   calculation_method='網頁列期初投資 27,095–213,500 美元、每台年營收 15,000–60,000 美元（常見問答另以約 60,000 美元為平均值）。因為是區間，金額欄位留空。',
   case_limitations='沒有樣本數、中位數與年度；同頁「15% 營業利益率、3–7 年回本」是網站自己的假設，不是品牌公布的實績。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣便利商店密集、袋裝冰容易買到，且冰塊屬食品；美國營收不能當作台灣營收。'),
 C(case_id='a08-us-watermill', entry_id='water-refill-station', accessed_at=D, case_name='美國 Watermill Express：加盟投資 47 萬至 60 萬美元，據點數減少 2%', country='US', operator_name='Watermill Express', operator_type='加盟總部',
   business_model='加盟者設置自助售水站，民眾自備容器取水', asset_type='自助售水站', asset_count='1,266 個單位', reporting_period='2026-12 更新', original_currency='USD',
   source_type='加盟名錄', evidence_type='F', source='a08-watermill', outcome='營運中・據點微幅減少',
   metrics=[M('royalty_rate', 7.0, '權利金（上限）', '營業額', '加盟條件', note='名錄寫「最高 7%」，下限未列')],
   calculation_method='期初投資 471,800–596,400 美元、加盟金 25,000 美元，皆為名錄所列；因為是區間，期初資金欄位留空。',
   case_limitations='名錄沒有營收、淨利與回本資料，不能推算報酬；成長率為 -2%。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣加水站受縣市自治條例管理，設備規格與法規成本都和美國不同，投資額不能直接換算套用。'),
]

_Q_WATER = '加水站 設備 價格 萬元 開業 成本 每月營收 投資 食用冰塊 衛生標準 生菌 自動製冰販賣機 台灣'
_Q_ICE = 'ice and water vending machine owner annual revenue cost per machine Twice the Ice franchise investment average gross sales 2025'
SEARCH_LOG = {
 'small-hydro': dict(markets=['TW', 'GB'], queries=['community hydro scheme UK 100kW annual report income generation kWh share interest construction cost', '115年度再生能源電能躉購費率 小水力 期初設置成本 元/瓩 年售電量 能源署 公告 1瓩以上不及100瓩'], date=D, found=True,
     note='優先查台灣費率、成本與獎勵辦法；英國查到牛津社區水力的歷年發電量，但沒有造價與收入。官方期初設置成本參數也未取得。'),
 'self-service-pet-wash': dict(markets=['TW', 'US'], queries=['自助寵物洗澡機 設備價格 萬元 開店 加盟 投幣 台灣 寵物自助洗', 'self-serve dog wash station cost revenue per month car wash owner case study average price per wash K9000'], date=D, found=True,
     note='台灣查無可讀的設備售價與營收資料；美國資料都來自設備商。'),
 'vending-machine': dict(markets=['TW', 'JP'], queries=['自動販賣機 稅籍登記 營業稅 智慧販賣機 國稅局 每台 起徵點 小規模營業人 設置販賣機 食品業者登錄 規定', '自動販賣機 清涼飲料自販機 台數 2025 日本自動販売システム機械工業会 普及台数 年間売上'], date=D, found=True,
     note='台灣查到稅籍登記規定，仍無單台營業額統計。'),
 'ice-vending': dict(markets=['TW', 'US'], queries=[_Q_WATER, _Q_ICE], date=D, found=True, note='台灣查無自動製冰販賣機的售價與營收；案例為美國加盟資料。'),
 'water-refill-station': dict(markets=['TW', 'US'], queries=[_Q_WATER, _Q_ICE], date=D, found=True, note='台灣查無加水站設備價格與營收統計；案例為美國加盟名錄。'),
}
