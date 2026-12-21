# V8 全球實證案例資料庫：每一筆數字都取自來源本文（2026-12-11 查證），沒有揭露的欄位一律 None，不用 0 代替。
# evidence_type（證據類型）：
#   A 個人真實經營案例｜B 單一資產或單店案例｜C 上市公司整體營運數據｜D 產業調查統計｜E 平台官方歷史數據
#   F 平台宣傳或收益估算｜G 公開租賃開價｜H 經營者自行揭露｜I 研究員情境模型｜J 官方制度或合約費率
# metrics[].metric_type 只能用 METRIC_TYPES；不同類型不可互相排序或比較。
ACC = '2026-12-11'

EVIDENCE = {
    'A': '個人真實經營案例', 'B': '單一資產或單店案例', 'C': '上市公司整體營運數據', 'D': '產業調查統計',
    'E': '平台官方歷史數據', 'F': '平台宣傳或收益估算', 'G': '公開租賃開價', 'H': '經營者自行揭露',
    'I': '研究員情境模型', 'J': '官方制度或合約費率',
}
METRIC_TYPES = {
    'gross_yield': '毛收益率', 'net_cash_yield': '淨現金收益率', 'economic_net_yield': '經濟淨收益率', 'cash_on_cash_return': '現金對現金報酬',
    'ROIC': '投入資本報酬率（ROIC）', 'ROE': '股東權益報酬率（ROE）', 'IRR': '內部報酬率（IRR）', 'net_profit_margin': '淨利率',
    'operating_margin': '營業利益率', 'EBITDA_margin': 'EBITDA 利潤率', 'royalty_rate': '版稅／分潤比例', 'utilization_rate': '使用率',
    'dividend_yield': '股息殖利率', 'total_return': '總報酬', 'annualized_return': '年化報酬', 'revenue_share': '平台分潤比例', 'cost_ratio': '成本占營收比',
}
APPLICABILITY = ['台灣已有成熟市場', '台灣已有市場但規模有限', '可研究移植，仍需驗證', '存在重大法規限制', '目前不具充分可行性', '資料不足']
COUNTRIES = {'US': ('美國', '🇺🇸'), 'JP': ('日本', '🇯🇵'), 'AU': ('澳洲', '🇦🇺'), 'GLOBAL': ('全球', '🌐'), 'TW': ('台灣', '🇹🇼'), 'GR': ('希臘等地中海', '🇬🇷'),
             'CA': ('加拿大', '🇨🇦'), 'GB': ('英國', '🇬🇧'), 'DE': ('德國', '🇩🇪'), 'FR': ('法國', '🇫🇷'), 'NL': ('荷蘭', '🇳🇱'), 'CH': ('瑞士', '🇨🇭'),
             'SG': ('新加坡', '🇸🇬'), 'HK': ('香港', '🇭🇰'), 'KR': ('韓國', '🇰🇷'), 'AE': ('阿聯酋', '🇦🇪'), 'CN': ('中國', '🇨🇳'), 'IT': ('義大利', '🇮🇹'),
             'EU': ('歐盟', '🇪🇺'), 'DK': ('丹麥', '🇩🇰'), 'ES': ('西班牙', '🇪🇸')}
FX = dict(USD=dict(rate=33.008, date='2026-12-10', source='中央銀行台北外匯市場銀行間收盤（經本站融資知識研究所資料管線）', url='https://www.cbc.gov.tw/tw/lp-2151-1.html'),
          TWD=dict(rate=1.0, date='2026-12-13', source='新台幣原幣，不換算', url=None))
# 其他幣別（JPY、GBP、HKD…）尚未取得同一日期、可查證的匯率，不換算台幣（twd=None），頁面只顯示原幣。

SOURCES_GLOBAL = {
 'uri-ar-2025': dict(t='United Rentals 2025 Annual Report（含 10-K）', u='https://s21.q4cdn.com/336331232/files/doc_financials/2025/ar/United-Rentals-Inc-2025-Annual-Report.pdf', g='A', note='總營收 160.99 億美元、淨利率 15.5%、調整後 EBITDA 利潤率 45.5%、ROIC 11.7%、設備原始成本 224.8 億美元、1,768 個據點'),
 'herc-8k-2025': dict(t='Herc Holdings 2025 全年財報新聞稿（SEC 8-K）', u='https://www.sec.gov/Archives/edgar/data/0001364479/000136447926000049/herc2025q4-pressrelease.htm', g='A', note='設備租賃營收 37.7 億美元、調整後 EBITDA 18.18 億美元（42%）、淨利 100 萬美元'),
 'herc-10k-2025': dict(t='Herc Holdings 2025 Form 10-K', u='https://www.sec.gov/Archives/edgar/data/0001364479/000136447926000050/hri-20251231.htm', g='A', note='租賃設備折舊 8.56 億美元、直接營運成本 16.02 億美元'),
 'turo-passive': dict(t='Turo：Earn passive income with Turo（Hands-off hosting）', u='https://turo.com/us/en/car-rental/united-states/host-hub/resources/earn-passive-income', g='B', note='每車年均收入 10,868 美元（2020/1–2023/6、車價 1–10 萬美元、2018–2024 年式）；不含車貸、清潔、停車、維修、事故與折舊'),
 'outdoorsy-guide': dict(t='Outdoorsy：How much can you make renting your RV', u='https://ca.outdoorsy.com/blog/how-much-can-you-make-renting-your-rv-a-realistic-income-guide', g='C', note='平台抽成約 20%；Class B 露營車每晚 125–175 美元、出租 60 晚約 6,000–8,400 美元（扣抽成、未扣費用）'),
 'airbnb-2025-us': dict(t='Airbnb：Hosts and guests boost US economy by a record $93B in 2025', u='https://news.airbnb.com/hosts-and-guests-boost-us-economy-by-a-record-93b-in-2025', g='B', note='美國典型房東 2025 年約賺 15,600 美元額外收入；未說明是中位數或平均；平台內部資料'),
 'cla-survey-2024': dict(t='Coin Laundry Association 2024 Laundry Industry Survey', u='https://member.laundryassociation.org/hubfs/IndustrySurvey24.pdf?hsLang=en', g='B', note='377 份有效樣本、回覆率 6%；2023 年單店營收中位數 33.5 萬美元、營業淨利率中位數 27%（稅前、未扣債務與業主薪資）'),
 'park24-tanshin-2025': dict(t='パーク24 2025年10月期 決算短信（東證）', u='https://www2.jpx.co.jp/disc/46660/081220251210517379_tse-acedjpsm-46660-20251215346660-ixbrl.htm', g='A', note='連結營收 4,061.68 億日圓、營業利益 375.61 億日圓'),
 'park24-segment': dict(t='the-shashi：パーク24 セグメント業績（取自有價證券報告書）', u='https://the-shashi.com/tse/4666/financials/segment/', g='C', note='2025/10 期國內停車事業營收 1,936 億日圓、區段利益 376 億日圓；海外停車 ▲14 億日圓'),
 'adobe-royalty': dict(t='Adobe Stock 投稿者版稅比例（官方說明）', u='https://helpx.adobe.com/tw/stock/contributor/payments-earnings/royalties-pricing/royalty-rates-assets.html', g='A', note='標準素材 33%、影片 35%；大型訂閱每次下載最低 0.33–0.38 美元；2026-11-13 更新'),
 'nrel-atb-pv-2024': dict(t='NREL Annual Technology Baseline 2024：Utility-Scale PV', u='https://atb.nlr.gov/electricity/2024/2023/utility-scale_pv', g='A', note='2023 年隔夜資本成本約 1,560 美元/kWac、固定維運 22 美元/kWac-年、容量因數 21.4%–34.0%；不可直接套用住宅屋頂'),
 'nrel-atb-bess-2025': dict(t='NREL Annual Technology Baseline 2025：Utility-Scale Battery Storage', u='https://atb.nlr.gov/electricity/2025/utility-scale_battery_storage', g='A', note='60MW 4 小時電池，2023→2035 中情境資本成本下降 45%'),
 'psa-4q25': dict(t='Public Storage 2025 第四季與全年財報', u='https://s1.q4cdn.com/588671402/files/doc_financials/2025/q4/20260212-Public-Storage-Reports-Results-for-the-Fourth-Quarter-ended-December-31-2025-FINAL-with-links.pdf', g='A', note='同店 2025 全年毛利率（未扣間接成本）78.2%、同店 NOI 28.29 億美元'),
 'psa-occupancy': dict(t='Public Storage 2025 財報（Business Wire 轉載）', u='https://www.businesswire.com/news/home/20260212066179/en', g='B', note='同店 2,565 處、全年平均出租率 92.0%（2024 年 92.4%）'),
 'triton-20f-2025': dict(t='Triton International 2025 Form 20-F', u='https://www.sec.gov/Archives/edgar/data/1660734/000166073426000005/trtn-20251231.htm', g='A', note='2025 平均使用率 98.1%（2024 年 98.6%），年底 97.1%'),
 'nareit-oct-2026': dict(t='Nareit：REITs Rebounded in October（2026-11-09）', u='https://www.reit.com/news/blog/market-commentary/reits-rebounded-october-leading-broader-equities', g='A', note='FTSE Nareit All Equity REITs 股息殖利率 3.77%（2026-10 月底）'),
 'spheron-h100': dict(t='Spheron：NVIDIA H100 GPU Price 2026（買斷 vs 租用）', u='https://www.spheron.network/blog/h100-price-per-hour-2026/', g='C', note='H100 購買 2.5–3.5 萬美元（不含伺服器）、租用每 GPU 小時 2.20–12.29 美元'),
 'cryptobriefing-h100': dict(t='Crypto Briefing：H100 租價半年上漲（引用 SemiAnalysis）', u='https://cryptobriefing.com/nvidia-h100-gpu-rental-costs-surge/', g='C', note='H100 一年期合約均價 2025/10 每 GPU 小時 1.70 美元 → 2026/3 2.35 美元'),
 'cw-dream-yacht': dict(t='Cruising World（贊助內容）：Is Charter Ownership for Me?', u='https://www.cruisingworld.com/sponsored-post/is-chart-ownership-for-me/', g='C', note='Dream Performance 分潤 業主 65%／公司 35%；部分方案每年收入為船價 8%'),
 'cw-perf-30pct': dict(t='Cruising World：Charter Ownership（Dream Yacht 歷史數據）', u='https://www.cruisingworld.com/?p=49180', g='C', note='每年至少出租 22 週時，扣佣金與費用後業主平均拿到總租金收入的 30%'),
 'udemy-share': dict(t='Udemy：Updating subscription terms（官方講師公告）', u='https://teach.udemy.com/?p=32821', g='A', note='訂閱分潤 2024 年 20%、2025 年 17.5%、2026 年 15%；市集分潤 37% 不變'),
 'udemy-coupon': dict(t='Udemy 說明中心：Instructor revenue share', u='https://support.udemy.com/hc/fr/articles/229605008', g='A', note='講師自己的優惠碼或推薦連結售出，講師拿 97%'),
 'geekwire-amazon-go': dict(t='GeekWire：Amazon closing all Amazon Fresh and Go stores', u='https://geekwire.com/2026/amazon-closing-all-amazon-fresh-and-go-stores-to-focus-on-whole-foods-and-grocery-delivery', g='B', note='57 家 Amazon Fresh 與 15 家 Amazon Go 全數關閉，共 72 家'),
 'techcrunch-amazon-go': dict(t='TechCrunch：Amazon is closing its physical Amazon Go and Amazon Fresh stores', u='https://techcrunch.com/2026/01/27/amazon-is-closing-its-physical-amazon-go-and-amazon-fresh-stores', g='B', note='2024 年關店時表示租金成本下經濟效益做不起來'),
 'mcw-fy2025': dict(t='Mister Car Wash 2025 第四季與全年財報（IWA 轉載）', u='https://www.carwash.org/car-wash-news/mister-car-wash-announces-fourth-quarter-and-full-year-2025-results', g='B', note='全年淨營收 10.517 億美元、調整後 EBITDA 3.454 億美元'),
 'mcw-locations': dict(t='Stock Titan：Mister Car Wash 2025 財報摘要', u='https://www.stocktitan.net/news/MCW/mister-car-wash-announces-fourth-quarter-and-full-year-2025-05p9nn5ckmu8.html', g='C', note='年底 548 個據點、會員約 230 萬'),
}

def M(metric_type, value, numerator, denominator, period, pre_tax=True, leverage=None, incl_dep=None, incl_principal=False, note=None):
    assert metric_type in METRIC_TYPES, metric_type
    return dict(metric_type=metric_type, value=value, numerator=numerator, denominator=denominator, period=period, pre_tax=pre_tax,
                leverage=leverage, incl_depreciation=incl_dep, incl_principal=incl_principal, note=note)

def C(**k):
    base = dict(city=None, operator_type=None, asset_count=None, acquisition_cost=None, initial_capital=None, gross_revenue=None, rental_revenue=None,
                fixed_costs=None, variable_costs=None, platform_fees=None, insurance_cost=None, maintenance_cost=None, financing_cost=None, depreciation=None,
                taxes=None, operating_cash_flow=None, net_profit=None, residual_value=None, utilization_rate=None, management_hours=None, source_page=None,
                accessed_at=ACC, review_status='資料已查證・待 Simon 人工審核', metrics=[], outcome='營運中', src2=None)
    base.update(k)
    fields = ['acquisition_cost', 'initial_capital', 'gross_revenue', 'rental_revenue', 'fixed_costs', 'variable_costs', 'platform_fees', 'insurance_cost',
              'maintenance_cost', 'financing_cost', 'depreciation', 'taxes', 'operating_cash_flow', 'net_profit', 'residual_value', 'utilization_rate', 'management_hours']
    base['missing_fields'] = [f for f in fields if base[f] is None]
    return base

GLOBAL_CASES = [
 C(case_id='us-united-rentals-2025', entry_id='excavator-rental', case_name='United Rentals：北美最大設備租賃公司 2025 年報', country='US', operator_name='United Rentals, Inc.', operator_type='上市公司',
   business_model='工程機具、高空作業車、堆高機等設備出租', asset_type='工程與工業設備車隊', asset_count='1,768 個租賃據點', reporting_period='FY2025', original_currency='USD',
   acquisition_cost=22_480_000_000, gross_revenue=16_099_000_000, net_profit=2_500_000_000, source_title=None, source_date='2026', source_type='年報／10-K', evidence_type='C', source='uri-ar-2025',
   metrics=[M('net_profit_margin', 15.5, '淨利 25 億美元', '總營收 160.99 億美元', 'FY2025', pre_tax=False, incl_dep=True),
            M('EBITDA_margin', 45.5, '調整後 EBITDA 73 億美元', '總營收', 'FY2025', incl_dep=False),
            M('ROIC', 11.7, '公司定義的稅後營業利益', '投入資本（債務＋權益）', 'FY2025', pre_tax=False, leverage='公司層級、含債務融資', incl_dep=True)],
   calculation_method='數字皆為公司公布值；設備租賃營收約占總營收 86%（公司未單列金額，本站不推算）。',
   case_limitations='這是擁有 2 百億美元設備、上千據點的企業整體數據，ROIC 不等於個人買一台挖土機出租的報酬率；大企業有採購折扣、調度與二手處分通路。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣有工程機具出租行（多為地方型），個人買單台出租需自行找工地客戶、負擔保險與操作手；設備殘值與利用率需以本地報價驗證。'),
 C(case_id='us-herc-2025', entry_id='excavator-rental', case_name='Herc Holdings：併購後利用率下滑、淨利幾乎歸零', country='US', operator_name='Herc Holdings Inc.', operator_type='上市公司',
   business_model='設備出租', asset_type='工程設備車隊', asset_count='602 個據點', reporting_period='FY2025', original_currency='USD',
   acquisition_cost=9_523_000_000, rental_revenue=3_770_000_000, gross_revenue=4_376_000_000, depreciation=856_000_000, variable_costs=1_602_000_000, net_profit=1_000_000,
   source_type='財報新聞稿／10-K', evidence_type='C', source='herc-8k-2025', src2='herc-10k-2025', outcome='營運中・獲利下滑',
   metrics=[M('EBITDA_margin', 42.0, '調整後 EBITDA 18.18 億美元', '總營收 43.76 億美元', 'FY2025', incl_dep=False),
            M('net_profit_margin', 0.02, '淨利 100 萬美元', '總營收 43.76 億美元', 'FY2025', pre_tax=False, incl_dep=True, note='主要受併購交易成本影響')],
   calculation_method='淨利率＝淨利 ÷ 總營收（本站換算，四捨五入）。租賃設備折舊 8.56 億美元，占設備租賃營收約 23%。',
   case_limitations='企業整體數據；顯示同樣的設備出租生意，折舊與閒置可以吃掉大部分 EBITDA。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='壓力測試參考：利用率下降時，固定的折舊與保養成本不會跟著減少。'),
 C(case_id='us-turo-avg-2023', entry_id='car-rental', case_name='Turo：美國平台每台車年均收入 10,868 美元', country='US', operator_name='Turo（平台）', operator_type='P2P 租車平台',
   business_model='車主把自用車放上平台出租；可選擇委託代管（70／30 分成）', asset_type='自用小客車', reporting_period='2020/01–2023/06', original_currency='USD',
   gross_revenue=10_868, source_type='平台官方歷史數據', evidence_type='E', source='turo-passive',
   metrics=[M('revenue_share', 70.0, '代管模式車主分得', '平台入帳收入', '方案條件', note='代管者拿 30%，平台不另抽')],
   calculation_method='年收入為平台公布的平均值；月均 906 美元、代管後車主約 634 美元/月都是平台計算。',
   case_limitations='只含車價 1–10 萬美元、2018–2024 年式、至少 3 台車的市場；不含車貸、清潔、停車、維修、事故與折舊，所以不是淨利。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣自用車不得出租營利，經營租賃需租賃車業登記與營業車牌；P2P 自用車出租目前不合法。'),
 C(case_id='us-outdoorsy-classb', entry_id='campervan-rental', case_name='Outdoorsy：露營車出租的平台估算', country='US', operator_name='Outdoorsy（平台）', operator_type='P2P 露營車平台',
   business_model='車主出租露營車，平台抽成約 20%', asset_type='Class B 露營車', reporting_period='2026（估算）', original_currency='USD',
   gross_revenue=None, platform_fees=None, source_type='平台收益估算', evidence_type='F', source='outdoorsy-guide',
   metrics=[M('revenue_share', 80.0, '車主實拿', '每晚租金', '平台條件')],
   calculation_method='平台估算 Class B 每晚 125–175 美元、出租 60 晚約 6,000–8,400 美元（扣抽成、未扣費用）。',
   case_limitations='平台宣傳性質的估算，不是實際成交平均；未扣保險空窗、維修（平台建議每年預留車價 1–2%）、清潔與稅。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣露營車出租同樣需租賃車業登記；自用露營車不可營業出租。'),
 C(case_id='us-airbnb-2025', entry_id='licensed-short-term-stay', case_name='Airbnb：美國典型房東 2025 年約賺 15,600 美元', country='US', operator_name='Airbnb（平台）', operator_type='短租平台',
   business_model='房東出租房間或整戶', asset_type='住宅', reporting_period='2025', original_currency='USD', gross_revenue=15_600,
   source_type='平台官方數據', evidence_type='E', source='airbnb-2025-us',
   metrics=[], calculation_method='平台公布「典型房東」額外收入約 15,600 美元，未定義是中位數或平均。',
   case_limitations='沒有揭露房屋成本、清潔、稅與管理時間，無法算報酬率；是收入不是淨利。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣一般住宅不得經營日租，須取得旅館或民宿登記；未領證經營旅館業務罰 10 萬～200 萬元、民宿罰 10 萬～100 萬元。'),
 C(case_id='us-cla-laundromat-2023', entry_id='self-service-laundry', case_name='美國自助洗衣產業調查：單店營收中位數 33.5 萬美元', country='US', operator_name='Coin Laundry Association 會員', operator_type='產業調查（377 家業者）',
   business_model='自助洗衣店', asset_type='洗衣店（中位數 2,740 平方呎、62 台機器）', reporting_period='2023 年營運數據（2024 調查）', original_currency='USD',
   gross_revenue=335_000, fixed_costs=48_000, utilization_rate=None, source_type='產業調查', evidence_type='D', source='cla-survey-2024',
   metrics=[M('operating_margin', 27.0, '營業淨利（中位數）', '營業額', '2023', pre_tax=True, incl_dep=None, note='未扣債務利息與業主薪資'),
            M('cost_ratio', 18.0, '店租（中位數）', '營業額', '2023', note='店租占營收比'),
            M('cost_ratio', 20.0, '水電瓦斯（中位數）', '營業額', '2023', note='水電占營收比')],
   calculation_method='店租 48,000 美元＝月租中位數 4,000 美元 ×12（本站換算）。各比例均為報告的中位數。',
   case_limitations='回覆率只有 6%，樣本為協會會員，可能偏向經營較好的業者；報告沒有設備投資金額，因此無法算投資報酬率。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣自助洗衣店密度高、單價較低（洗一次約 60–100 元），美國的營收規模不可直接套用；本站台灣基準情境另行試算。'),
 C(case_id='jp-park24-2025', entry_id='self-service-parking-lot', case_name='Park24（Times）：日本停車事業利潤率約 19%', country='JP', operator_name='パーク24株式会社', operator_type='上市公司',
   business_model='承租或買地設置計時停車場', asset_type='時間制停車場', reporting_period='2025/10 期', original_currency='JPY',
   gross_revenue=193_600_000_000, net_profit=None, source_type='決算短信／有價證券報告書', evidence_type='C', source='park24-segment', src2='park24-tanshin-2025',
   metrics=[M('operating_margin', 19.4, '國內停車事業區段利益 376 億日圓', '國內停車事業營收 1,936 億日圓', '2025/10 期', incl_dep=True, note='本站換算；海外停車事業同期虧損 14 億日圓')],
   calculation_method='區段利益 ÷ 區段營收（本站換算）。指令提供的「營收約 2,004 億、利潤約 375 億」與本站查到的有價證券報告書數字不同，本站採 1,936／376 億日圓。',
   case_limitations='是企業事業利潤率，不是單一車位或單一停車場的投資收益率；Park24 多半承租土地，不需買地。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='Park24 在台灣以「普客二四」經營；地主把空地租給停車業者收固定租金，是台灣常見的被動參與方式。'),
 C(case_id='global-adobe-stock-royalty', entry_id='stock-photography', case_name='Adobe Stock：投稿者版稅 33%、影片 35%', country='GLOBAL', operator_name='Adobe Stock（平台）', operator_type='圖庫平台',
   business_model='上傳照片、插畫、影片，每次授權下載分潤', asset_type='數位素材', reporting_period='2026-11 版條款', original_currency='USD',
   source_type='官方合約費率', evidence_type='J', source='adobe-royalty',
   metrics=[M('royalty_rate', 33.0, '投稿者分得', '每次授權淨售價', '現行條款', note='照片、向量、插畫'),
            M('royalty_rate', 35.0, '投稿者分得', '每次授權淨售價', '現行條款', note='影片')],
   calculation_method='官方公布比例；大型訂閱每次下載最低 0.33–0.38 美元。',
   case_limitations='這是分潤比例，不是年化投資報酬率；實際收入取決於下載量，平台不公布平均投稿者收入。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣創作者可直接註冊投稿，屬境外所得或執行業務所得，需留意申報。'),
 C(case_id='us-nrel-utility-pv-2023', entry_id='ground-mounted-solar', case_name='NREL：美國大型地面光電成本與發電效率基準', country='US', operator_name='美國國家再生能源實驗室（NREL／NLR）', operator_type='政府研究機構',
   business_model='大型單軸追日地面型光電', asset_type='公用事業級光電', reporting_period='ATB 2024（2023 年成本）', original_currency='USD',
   acquisition_cost=1_560, fixed_costs=22, source_type='政府技術基準', evidence_type='D', source='nrel-atb-pv-2024',
   metrics=[M('utilization_rate', 21.4, '年發電量', '滿載發電量', '2021 首年', note='容量因數下限（日照最差級別）'),
            M('utilization_rate', 34.0, '年發電量', '滿載發電量', '2021 首年', note='容量因數上限（日照最佳級別）')],
   calculation_method='建置成本與維運成本以「每 kWac」計：約 1,560 美元/kWac、維運 22 美元/kWac-年；壽命假設 30 年。',
   case_limitations='大型電廠的單位成本遠低於住宅屋頂，不可直接套用到台灣屋頂光電；容量因數受日照、追日系統影響。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣以躉購費率（20 年固定）為主，收益要用台電當年度費率與本地日照重算。'),
 C(case_id='us-nrel-bess-2025', entry_id='energy-storage', case_name='NREL：電池儲能 4 小時系統成本將持續下降', country='US', operator_name='美國國家再生能源實驗室（NREL／NLR）', operator_type='政府研究機構',
   business_model='電網級鋰電池儲能', asset_type='4 小時儲能系統（60MW）', reporting_period='ATB 2025', original_currency='USD',
   source_type='政府技術基準', evidence_type='D', source='nrel-atb-bess-2025',
   metrics=[], calculation_method='中情境下 2023→2035 年資本成本下降 45%（保守 22%、樂觀 66%）。',
   case_limitations='成本預測，不含收入面；儲能收入依電力市場與輔助服務規則而定。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣儲能收入主要來自台電電力交易平台輔助服務，規則與價格變動大，個人難以直接參與。'),
 C(case_id='us-public-storage-2025', entry_id='mini-storage', case_name='Public Storage：美國最大迷你倉同店出租率 92%', country='US', operator_name='Public Storage', operator_type='上市 REIT',
   business_model='自有迷你倉出租', asset_type='迷你倉', asset_count='同店 2,565 處（1.753 億平方呎）', reporting_period='FY2025', original_currency='USD',
   operating_cash_flow=2_828_915_000, utilization_rate=92.0, source_type='財報', evidence_type='C', source='psa-4q25', src2='psa-occupancy',
   metrics=[M('utilization_rate', 92.0, '已出租面積', '可出租面積', 'FY2025 平均', note='2024 年為 92.4%'),
            M('operating_margin', 78.2, '同店營業淨收入（未扣間接成本）', '同店營收', 'FY2025', incl_dep=False)],
   calculation_method='數字皆為公司公布值；同店 NOI 28.29 億美元。',
   case_limitations='上市 REIT 的同店數據，不含土地與建物取得成本，NOI 利潤率不等於投資報酬率。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣迷你倉集中在雙北，多由業者承租廠辦經營；個人較常以出租空間給業者參與。'),
 C(case_id='global-triton-2025', entry_id='container-leasing', case_name='Triton：全球最大貨櫃出租公司平均使用率 98.1%', country='GLOBAL', operator_name='Triton International', operator_type='貨櫃租賃公司（Brookfield 旗下）',
   business_model='貨櫃長期租給航運公司', asset_type='海運貨櫃（約 700 萬 TEU）', reporting_period='FY2025', original_currency='USD',
   utilization_rate=98.1, source_type='20-F', evidence_type='C', source='triton-20f-2025', outcome='營運中・使用率下滑',
   metrics=[M('utilization_rate', 98.1, '出租中貨櫃（CEU）', '全部貨櫃（CEU）', 'FY2025 平均', note='2024 年 98.6%、2025 年底 97.1%')],
   calculation_method='公司定義：出租中單位 ÷ 總單位，不含尚未出租的新櫃。',
   case_limitations='大型租賃公司以長約為主；2025 年因關稅與航商改買櫃，使用率逐季下降。',
   taiwan_applicability='目前不具充分可行性', taiwan_notes='個人買單一貨櫃出租給航商幾乎不可行；海外有貨櫃投資方案，但多屬高風險商品，台灣曾有貨櫃投資詐騙案。'),
 C(case_id='us-nareit-oct-2026', entry_id='taiwan-reits', case_name='美國 REITs：股權型 REITs 股息殖利率 3.77%', country='US', operator_name='Nareit（產業協會）', operator_type='產業指數',
   business_model='上市不動產投資信託', asset_type='FTSE Nareit All Equity REITs 指數', reporting_period='2026-10 月底', original_currency='USD',
   source_type='產業指數統計', evidence_type='D', source='nareit-oct-2026',
   metrics=[M('dividend_yield', 3.77, '過去配息', '指數市值', '2026-10-31')],
   calculation_method='協會公布值。', case_limitations='是殖利率不是總報酬；美股 REITs 配息對台灣投資人有 30% 預扣稅（ETF 結構可能不同）。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣投資人可透過複委託或國內上市的美國 REITs ETF 參與。'),
 C(case_id='us-h100-rental-2026', entry_id='gpu-compute-rental', case_name='H100 GPU：購買 2.5–3.5 萬美元、租用每小時 2.2–12.3 美元', country='US', operator_name='多家雲端與算力市集', operator_type='公開開價彙整',
   business_model='出租 GPU 算力', asset_type='NVIDIA H100', reporting_period='2026-07～12', original_currency='USD',
   acquisition_cost=None, source_type='公開租賃開價', evidence_type='G', source='spheron-h100', src2='cryptobriefing-h100',
   metrics=[], calculation_method='購價與租價皆為公開開價；一年期合約均價 2025/10 1.70 美元 → 2026/3 2.35 美元（SemiAnalysis，經媒體轉述）。',
   case_limitations='開價不等於實際成交與使用率；未含伺服器、電費、機房與網路成本，無法算淨報酬；GPU 世代更新快，殘值風險高。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣電價、機房空間與散熱成本需另算；個人多透過算力市集上架，平台抽成與閒置率是關鍵。'),
 C(case_id='gr-dream-yacht-perf', entry_id='yacht-charter', case_name='Dream Yacht：帆船委託出租，業主平均拿到總租金的 30%', country='GR', operator_name='Dream Yacht Charter', operator_type='遊艇租賃管理公司',
   business_model='業主買船交給公司出租（績效分潤方案）', asset_type='雙體帆船', reporting_period='公司歷史數據（未標年份）', original_currency='USD',
   source_type='平台宣傳（贊助內容）', evidence_type='F', source='cw-perf-30pct', src2='cw-dream-yacht',
   metrics=[M('revenue_share', 65.0, '業主分得', '總租金收入', '方案條件', note='尚需自行負擔營運成本'),
            M('revenue_share', 30.0, '業主扣佣金與費用後實拿', '總租金收入', '每年出租 ≥22 週時的歷史平均')],
   calculation_method='數字為租賃公司在贊助內容中的說法。',
   case_limitations='贊助內容，屬業者宣傳；未揭露船價、折舊與出租週數分布。產業共識是租金常只能抵銷部分持有成本。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣遊艇載客營業需營業用遊艇登記，且有同港上下船等限制；市場規模小、淡旺季明顯。'),
 C(case_id='global-udemy-share-2026', entry_id='online-course', case_name='Udemy：講師分潤 37%，訂閱分潤 2026 年降到 15%', country='GLOBAL', operator_name='Udemy（平台）', operator_type='線上課程平台',
   business_model='講師上架課程、平台銷售分潤', asset_type='線上課程', reporting_period='2024–2026 條款', original_currency='USD',
   source_type='官方合約費率', evidence_type='J', source='udemy-share', src2='udemy-coupon', outcome='分潤持續下降',
   metrics=[M('revenue_share', 37.0, '講師分得', '市集自然銷售淨額', '現行條款'),
            M('revenue_share', 15.0, '講師分得（分潤池）', '訂閱收入', '2026 年起', note='2024 年 20%、2025 年 17.5%'),
            M('revenue_share', 97.0, '講師分得', '講師自己的優惠碼或推薦連結銷售', '現行條款')],
   calculation_method='官方公告比例。', case_limitations='分潤比例不是報酬率；平台可單方面調整分潤（2024–2026 已調降三次）。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣有 Hahow、PressPlay 等平台；平台依賴是主要風險，自有名單才是長期資產。'),
 C(case_id='us-amazon-go-closure', entry_id='unmanned-store', case_name='Amazon Go：無人商店全數關閉（失敗案例）', country='US', operator_name='Amazon', operator_type='上市公司',
   business_model='免結帳無人商店', asset_type='實體店面', asset_count='15 家 Amazon Go＋57 家 Amazon Fresh', reporting_period='2026-01', original_currency='USD',
   source_type='新聞報導（公司聲明）', evidence_type='C', source='geekwire-amazon-go', src2='techcrunch-amazon-go', outcome='全數關閉',
   metrics=[], calculation_method='無財務數字。',
   case_limitations='公司未揭露單店損益；2024 年部分關店時表示「在租金成本下經濟效益做不起來」。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣無人商店多為智販機組合或夜間無人模式；連 Amazon 都撐不住，代表技術成本與店租是關鍵風險。'),
 C(case_id='us-mister-car-wash-2025', entry_id='self-service-car-wash', case_name='Mister Car Wash：會員制洗車連鎖，營收 10.5 億美元', country='US', operator_name='Mister Car Wash', operator_type='上市公司',
   business_model='自動化洗車＋月費會員', asset_type='洗車場', asset_count='548 個據點', reporting_period='FY2025', original_currency='USD',
   gross_revenue=1_051_700_000, source_type='財報', evidence_type='C', source='mcw-fy2025', src2='mcw-locations',
   metrics=[M('EBITDA_margin', 32.8, '調整後 EBITDA 3.454 億美元', '淨營收 10.517 億美元', 'FY2025', incl_dep=False, note='本站換算')],
   calculation_method='調整後 EBITDA ÷ 淨營收（本站換算）。', case_limitations='連鎖企業整體數據，以會員訂閱支撐；不等於單一自助洗車場的投資報酬。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣自助洗車場多為單點經營、投幣計時，用水與排水需合法設置。'),
]

# 每個研究主題的國際搜尋紀錄（實際執行過的搜尋，日期 2026-12-11）。只記實際搜尋過的市場與關鍵字。
SEARCH_LOG = {
 'excavator-rental': (['US'], ['United Rentals 2025 annual report', 'Herc Rentals 2025 annual results equipment rental revenue adjusted EBITDA margin fleet']),
 'car-rental': (['US'], ['Turo hands-off hosting earn passive income']),
 'campervan-rental': (['US'], ['Outdoorsy RV owner average annual earnings rental income']),
 'licensed-short-term-stay': (['US'], ['Airbnb hosts boost US economy 2025']),
 'self-service-laundry': (['US', 'AU', 'TW'], ['CLA 2024 Laundry Industry Survey', '澳洲 夫妻 自助洗衣店 投資']),
 'self-service-parking-lot': (['JP'], ['パーク24 2025年10月期 決算 駐車場事業 国内 売上高 事業利益']),
 'stock-photography': (['GLOBAL'], ['Adobe Stock contributor royalty rates']),
 'ground-mounted-solar': (['US'], ['NREL ATB 2024 utility-scale PV']),
 'energy-storage': (['US'], ['NREL ATB utility-scale battery storage capital cost 4-hour 2024']),
 'mini-storage': (['US', 'TW'], ['Public Storage 2025 annual report same store occupancy net operating income margin', '迷你倉 出租率']),
 'container-leasing': (['GLOBAL'], ['Triton International container leasing utilization 2025 annual report']),
 'taiwan-reits': (['US', 'TW'], ['Nareit REIT dividend yield 2026 FTSE Nareit All Equity REITs', '台灣 REITs 股價 跌破淨值 配息']),
 'gpu-compute-rental': (['US'], ['H100 GPU rental price per hour 2026 cloud marketplace']),
 'yacht-charter': (['GR', 'US', 'TW'], ['yacht charter management program owner revenue operating costs percent case study', '遊艇出租 業者 台灣 營運 成本']),
 'online-course': (['GLOBAL', 'TW'], ['Udemy instructor revenue share 2026 percent marketplace', '線上課程 講師 募資 銷售 破千萬']),
 'unmanned-store': (['US'], ['Amazon Go stores closing 2026 cashierless']),
 'self-service-car-wash': (['US'], ['Mister Car Wash 2025 annual results revenue adjusted EBITDA margin locations']),
 'ev-charging': (['TW'], ['充電樁 場域 停車場 業者 使用率 營收 虧損 案例 2026']),
 'government-bond': (['TW', 'US'], ['中央政府公債 標售 票面利率 2026年11月', '10-year Treasury note auction November 2026 coupon rate']),
 'corporate-bond': (['TW'], ['台積電 無擔保普通公司債 2026 票面利率']),
 'bank-bond': (['TW'], ['銀行 金融債 發行 票面利率 2026']),
 'high-yield-bond': (['TW', 'US'], ['非投資等級債 ETF 平均票面利率 新興市場債 ETF 平均票息 2026']),
 'mortgage-backed-securities': (['US'], ['iShares MBS ETF MBB weighted average coupon 2026']),
 'convertible-bond': (['TW'], ['國內可轉換公司債 票面利率 0% 發行 2026 可轉債']),
}


# V10：研究代理人分檔產出（gc/agent_*.py），由此統一合併；每個代理人檔案只含 SOURCES、CASES、SEARCH_LOG。
import importlib, glob as _glob, os as _os
SEARCH_LOG_V10 = {}
SOURCE_ACC = {}  # 2026-12-19 起的代理人檔案以檔內 D 作為來源查證日
import json as _json
_cj = _os.path.join(_os.path.dirname(__file__), '..', '..', 'src', 'data', 'passive_income', 'candidates.json')
CAND2ENTRY = {c['id']: c['entry'] for c in _json.load(open(_cj)) if c.get('entry')} if _os.path.exists(_cj) else {}
_eid = lambda k: CAND2ENTRY.get(k, k)
for _f in sorted(_glob.glob(_os.path.join(_os.path.dirname(__file__), 'gcases', 'agent_*.py'))):
    _m = importlib.import_module('gcases.' + _os.path.basename(_f)[:-3])
    for _k, _v in getattr(_m, 'SOURCES', {}).items():
        assert _k not in SOURCES_GLOBAL, f'重複來源 {_k}（{_f}）'
        SOURCES_GLOBAL[_k] = _v
        if getattr(_m, 'D', '') > '2026-12-13': SOURCE_ACC[_k] = _m.D
    for _c in getattr(_m, 'CASES', []):
        GLOBAL_CASES.append(_c)  # entry_id 是候選模式 id（research_entry 另對應研究頁）
    for _k, _v in getattr(_m, 'SEARCH_LOG', {}).items():
        SEARCH_LOG_V10.setdefault(_k, []).append(_v)
