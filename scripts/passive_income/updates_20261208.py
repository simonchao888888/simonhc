# 2026-12-08 數據更新：最新配息、央行利率、光電費率與造價，以及新竹實價登錄原始檔計算的店面、車位、包租代管租金。
# 每筆更新都寫入 entry['changes']，網站研究頁會顯示「更新紀錄」。
import json, os
U = "2026-12-08"
LOCAL = json.load(open(os.path.join(os.path.dirname(__file__), '../../src/data/passive_income/local_stats.json'), encoding='utf-8'))
A = LOCAL['all']
SHOP_PP, SHOP_RENT_PP = A['shop']['pricePerPing']['median'], A['shop']['rentPerPing']['median']
PARK_P, PARK_R = A['parking']['price']['median'], A['parking']['rent']['median']
SVC = A['rentalService']
RP = f"{LOCAL['meta']['rentPeriod'][0]}~{LOCAL['meta']['rentPeriod'][1]}"


def fact(k, v, src, date=U):
    return dict(k=k, v=v, src=src, date=date)


def log(e, msg):
    e.setdefault('changes', []).append(dict(date=U, note=msg))
    e['updated'] = U


def apply(entries):
    E = {e['id']: e for e in entries}

    e = E['twd-deposit']
    e['facts'] += [fact('央行重貼現率', '2%（2026/9 理監事會連 10 凍）', 'cna-cbc-202609', '2026-09-17'),
                   fact('2026 年 CPI 預測', '2.03%', 'cna-cbc-202609', '2026-09-17')]
    e['tw'] += ' 央行 2026 年 9 月維持重貼現率 2%，並預測全年 CPI 2.03%：一年期定存 1.70% 的實質利率約為 −0.3%。'
    e['sources'] += ['cna-cbc-202609']
    log(e, '新增央行利率與通膨數據，計算實質利率約 −0.3%')

    e = E['high-dividend-etf']
    sc = e['scenario']
    sc['gross'] = 96000
    sc['grossBasis'] = '100 萬 × 9.60%（00878 2026 年全年配息 3.34 元 ÷ 11/2 收盤 34.8 元，非保證）'
    e['stress'] = dict(drop=0.47, label='配息回到 2025 年水準（00878 全年 1.77 元，較 2026 年少 47%）')
    e['tw'] = '00878 2026 年四季配息 0.42／0.66／1.01／1.25 元、全年 3.34 元（2025 年 1.77 元）；0056 2026 年全年 4.936 元，以 10/1 收盤價計約 8.68%。單季×4 的「年化配息率」常被報到 12%~15%，但並不保證。'
    e['facts'] += [fact('00878 2026 年全年配息', '3.34 元（Q4 1.25 元創新高；2025 年 1.77 元）', 'uanalyze-00878q4', '2026-11-03'),
                   fact('0056 2026 年全年配息', '4.936 元（全年約 8.68%；單季×4 為 12.1%）', 'uanalyze-0056q4', '2026-10-01'),
                   fact('00878 受益人數', '逾 177 萬人；Q4 除息日盤中貼息', 'wantrich-00878ex', '2026-11-17')]
    e['sources'] += ['uanalyze-00878q4', 'uanalyze-0056q4', 'wantrich-00878ex']
    log(e, '情境殖利率由 2025 年 8.17% 更新為 2026 年 9.60%；壓力測試改為「配息回到 2025 年水準」（−47%）')

    e = E['reits']
    sc = e['scenario']
    sc['gross'] = 29200
    sc['grossBasis'] = '100 萬 × 2.92%（土銀國泰R1 01002T 2006~2026 歷年平均殖利率）'
    e['tw'] = '台灣信託型 REITs 以土銀國泰R1（01002T）為例，2006~2026 年平均現金股利 0.42 元、歷年平均殖利率 2.92%，股價約 12.5 元、每日成交僅數十張；美國 REITs 2026 年中平均殖利率約 4%。'
    e['facts'] += [fact('01002T 歷年平均殖利率', '2.92%（2006~2026，平均股利 0.42 元）', 'goodinfo-01002t', '2026-11-12')]
    e['sources'] += ['goodinfo-01002t']
    e['credibility'] = 'B'
    log(e, '情境改用台灣 REITs（01002T）歷年平均殖利率 2.92%，取代美國平均 4%')

    e = E['whole-unit-rental']
    log(e, '再確認：本站租金資料最新至 2026-10-20，無需調整')

    e = E['social-housing-lease']
    sv = SVC['社會住宅包租轉租']
    sc = e['scenario']
    sc['grossBasis'] = f"月租 15,000 元（新竹社宅包租轉租實價登錄中位數，{sv['rent']['n']} 筆）× 12 個月"
    e['facts'] += [fact('新竹社宅包租轉租月租中位數', f"{sv['rent']['median']:,} 元（{sv['rent']['n']} 筆；每坪 {sv['rentPerPing']['median']} 元）", 'simonhc-local', RP),
                   fact('新竹社宅代管月租中位數', f"{SVC['社會住宅代管']['rent']['median']:,} 元（{SVC['社會住宅代管']['rent']['n']} 筆；每坪 {SVC['社會住宅代管']['rentPerPing']['median']} 元）", 'simonhc-local', RP)]
    e['tw'] += f" 本站以實價登錄原始檔計算：新竹社宅包租轉租每坪月租 {sv['rentPerPing']['median']} 元，與一般整戶出租 621 元相當，租金並未明顯低於市價。"
    e['sources'] += ['simonhc-local']
    log(e, '以新竹實價登錄 372 筆社宅包租轉租資料錨定月租 15,000 元，並發現每坪租金與市價相當')

    e = E['sublease-master']
    g = SVC['一般轉租']
    sc = e['scenario']
    sc['gross'] = 3 * g['rent']['median'] * 12
    sc['grossBasis'] = f"分租 3 房 × {g['rent']['median']:,} 元（新竹包租業「一般轉租」實價登錄中位數，{g['rent']['n']} 筆）× 12"
    for c in sc['costs']:
        if c['k'].startswith('空租'):
            c['v'] = g['rent']['median'] * 3
        if c['k'] == '修繕耗材':
            c['v'] = round(sc['gross'] * 0.05)
    e['facts'] += [fact('新竹包租業一般轉租月租中位數', f"{g['rent']['median']:,} 元／間（{g['rent']['n']} 筆；25~75% 為 {g['rent']['p25']:,}~{g['rent']['p75']:,}）", 'simonhc-local', RP),
                   fact('新竹一般包租月租中位數', f"{SVC['一般包租']['rent']['median']:,} 元（{SVC['一般包租']['rent']['n']} 筆）", 'simonhc-local', RP)]
    e['sources'] += ['simonhc-local']
    e['credibility'] = 'B'
    log(e, '每房轉租租金由假設 8,000 元改為新竹實價登錄中位數 9,500 元；3 房模式仍小幅虧損')

    e = E['parking-space']
    sc = e['scenario']
    sc['anchored'] = True
    sc['capital'] = PARK_P + round(PARK_P * 0.03)
    sc['capitalItems'] = [[f'車位價格（新竹單一車位成交中位數）', PARK_P], ['交易成本（假設 3%）', round(PARK_P * 0.03)]]
    sc['gross'] = PARK_R * 12
    sc['grossBasis'] = f"月租 {PARK_R:,} 元（新竹車位租賃實價登錄中位數，{A['parking']['rent']['n']} 筆）× 12"
    for c in sc['costs']:
        if c['k'].startswith('空租'):
            c['v'] = PARK_R
    sc['tax']['monthlyRent'] = PARK_R
    e['minCapital'] = dict(v=A['parking']['price']['p25'], note='新竹單一車位成交第 25 百分位')
    e['typicalCapital'] = dict(v=PARK_P, note='新竹單一車位成交中位數')
    e['tw'] = (f"本站以實價登錄原始檔計算（{RP}）：新竹縣市單一車位成交中位數 {PARK_P/1e4:.0f} 萬元（{A['parking']['price']['n']} 筆；坡道平面 {A['parking']['priceByType']['坡道平面']['median']/1e4:.1f} 萬、坡道機械 {A['parking']['priceByType']['坡道機械']['median']/1e4:.0f} 萬），"
               f"車位月租中位數 {PARK_R:,} 元（{A['parking']['rent']['n']} 筆；新竹市 {LOCAL['city']['parking']['rent']['median']:,} 元、新竹縣 {LOCAL['county']['parking']['rent']['median']:,} 元），毛報酬約 {A['parking']['grossYield']*100:.2f}%。")
    e['facts'] = [fact('新竹單一車位成交中位數', f"{PARK_P:,} 元（{A['parking']['price']['n']} 筆）", 'simonhc-local', RP),
                  fact('新竹車位月租中位數', f"{PARK_R:,} 元（{A['parking']['rent']['n']} 筆）", 'simonhc-local', RP),
                  fact('新竹車位毛租金報酬率', f"{A['parking']['grossYield']*100:.2f}%", 'simonhc-local', RP)] + e['facts']
    e['sources'] += ['simonhc-local']
    e['credibility'] = 'A'
    e['faq'] = [["在新竹買車位收租划算嗎？", f"以本站實價登錄計算，新竹車位成交中位數約 {PARK_P/1e4:.0f} 萬、月租中位數 {PARK_R:,} 元，毛報酬約 {A['parking']['grossYield']*100:.1f}%，扣管理費與空租後更低；優點是幾乎不用管理。"]]
    log(e, '車位價格與租金改用新竹實價登錄原始檔計算，情境由「含假設」改為已錨定，開始計算 SPI')

    e = E['shop-rental']
    price = SHOP_PP * 30
    e['scenario'] = dict(anchored=True, capital=price + round(price * 0.03),
        capitalItems=[['一樓店面 30 坪（新竹一樓商業用成交每坪中位數）', price], ['交易成本（假設 3%）', round(price * 0.03)]],
        gross=SHOP_RENT_PP * 30 * 12, grossBasis=f"每坪月租 {SHOP_RENT_PP:,} 元（新竹店面租賃中位數，{A['shop']['rentPerPing']['n']} 筆）× 30 坪 × 12",
        costs=[dict(k='空租 2 個月', v=SHOP_RENT_PP * 30 * 2, kind='variable', basis='假設；店面空租期通常較住宅長', vacancy=True),
               dict(k='房屋稅＋地價稅（營業用）', v=30000, kind='fixed', basis='假設值，請以實際稅單替換'),
               dict(k='修繕', v=round(SHOP_RENT_PP * 30 * 12 * 0.02), kind='variable', basis='假設年租金 2%（多由承租人自行裝修）'),
               dict(k='保險', v=3000, kind='fixed', basis='假設值')],
        tax=dict(model='rent', monthlyRent=SHOP_RENT_PP * 30, months=10, exempt=0, expenseRate=0.43), nhi=False,
        nhiNote='承租人為公司行號且單次給付達 2 萬元時，會扣 2.11% 補充保費（本試算未計）', principalRetained=True, years=10)
    e['minCapital'] = dict(v=round(A['shop']['pricePerPing']['p25'] * 15), note='15 坪 × 新竹一樓商業用成交第 25 百分位單價（估）')
    e['typicalCapital'] = dict(v=price, note='30 坪 × 新竹一樓商業用成交中位數單價')
    e['tw'] = (f"本站以實價登錄原始檔計算（{RP}）：新竹縣市店面月租中位數 {A['shop']['rent']['median']:,} 元、每坪 {SHOP_RENT_PP:,} 元（{A['shop']['rent']['n']} 筆）；"
               f"一樓商業用買賣每坪中位數 {SHOP_PP/1e4:.1f} 萬元（{A['shop']['pricePerPing']['n']} 筆，樣本偏少）；毛租金報酬率約 {A['shop']['grossYield']*100:.2f}%。")
    e['facts'] = [fact('新竹店面月租中位數', f"{A['shop']['rent']['median']:,} 元（每坪 {SHOP_RENT_PP:,} 元，{A['shop']['rent']['n']} 筆）", 'simonhc-local', RP),
                  fact('新竹一樓商業用買賣單價中位數', f"每坪 {SHOP_PP:,} 元（{A['shop']['pricePerPing']['n']} 筆）", 'simonhc-local', RP),
                  fact('新竹店面毛租金報酬率', f"{A['shop']['grossYield']*100:.2f}%", 'simonhc-local', RP)]
    e['sources'] = ['simonhc-local', 'etax-rent']
    e['credibility'] = 'B'
    e['faq'] = [["新竹店面報酬率多少？", f"以本站實價登錄計算，毛租金報酬率約 {A['shop']['grossYield']*100:.1f}%，與住宅相近；但買賣樣本只有 {A['shop']['pricePerPing']['n']} 筆，請以個別商圈成交再確認。"]]
    log(e, '以新竹實價登錄原始檔建立店面租金與售價統計，新增收益情境')

    e = E['rooftop-solar']
    kw = 9.9
    sc = e['scenario']
    sc['anchored'] = True
    sc['capital'] = round(kw * 70000)
    sc['capitalItems'] = [[f'設備與安裝（{kw} 瓩 × 7 萬元/瓩，業界 6~8 萬中間值）', round(kw * 70000)]]
    sc['gross'] = round(kw * 1000 * 5.6279)
    sc['grossBasis'] = f'{kw} 瓩 × 年發電約 1,000 度/瓩 × 5.6279 元/度（115 年 1~10 瓩費率）'
    sc['costs'] = [dict(k='清洗（每年 1 次 × 約 50 ㎡ × 150 元）', v=7500, kind='fixed', basis='專業清洗每㎡ 150~300 元；面積為假設'),
                   dict(k='保險', v=3000, kind='fixed', basis='假設值'),
                   dict(k='逆變器汰換準備', v=3000, kind='fixed', basis='假設值')]
    e['minCapital'] = dict(v=round(1 * 60000), note='1 瓩 × 6 萬元（理論下限）')
    e['typicalCapital'] = dict(v=round(kw * 70000), note=f'{kw} 瓩 × 7 萬元')
    e['tw'] = ('115 年屋頂型 1~10 瓩躉購費率 5.6279 元/度（第一、二期相同）；系統建置成本每瓩約 6~8 萬元。家戶屋頂補助採雙軌：一般 3,000 元/瓩（上限 30 萬）、'
               '自發自用 20,000 元/瓩（上限 200 萬，須裝 ATS）；新竹縣 115 年受理至 11/15 已截止。新竹市稅務局說明：只用支柱支撐、無頂蓋門窗牆壁的光電設施不課房屋稅。')
    e['facts'] = [fact('115 年屋頂型 1~10 瓩費率', '5.6279 元/度', 'housefeel-fit115', '2026-03-12'),
                  fact('建置成本', '每瓩約 6~8 萬元', 'pts-solar-cost', U),
                  fact('發電量參考', '10 瓩年發電約 10,000 度（台北）', 'pro360-solar', U),
                  fact('家戶屋頂補助（115 年）', '一般 3,000 元/瓩上限 30 萬；自發自用 20,000 元/瓩上限 200 萬', 'nownews-solar-subsidy', U),
                  fact('屋頂出租給業者', '業者建置維運，回饋屋主約售電所得 10%', 'pro360-solar', U),
                  fact('清洗費用', '每㎡ 150~300 元，建議每半年至每季一次', 'udn-solar-clean', U),
                  fact('房屋稅（新竹市）', '支柱支撐、無頂蓋門窗牆壁者不課', 'hc-solar-tax', '2026-07-06')]
    e['sources'] = ['housefeel-fit115', 'pts-solar-cost', 'pro360-solar', 'nownews-solar-subsidy', 'udn-solar-clean', 'hc-solar-tax', 'uanalyze-fit']
    e['credibility'] = 'B'
    e['faq'] = [["屋頂光電幾年回本？", "以 115 年費率 5.6279 元/度、每瓩 7 萬元造價、每瓩年發 1,000 度計，扣清洗保險後約 16 年回本（稅前）；造價壓到 6 萬或申請到補助可縮短，日照較差則拉長。"],
                ["自己裝還是把屋頂租給業者？", "自建報酬較高但要先拿出數十萬；出租屋頂由業者出資，屋主約拿售電所得 10%，幾乎沒有風險但收入很少。"]]
    log(e, '費率更新為 115 年 5.6279 元/度；造價與發電量改用公開資料，情境改為已錨定；補充補助、清洗費與新竹市房屋稅規定')

    e = E['claw-machine']
    e['scenario'] = dict(anchored=False, capital=1000000,
        capitalItems=[['約 30 台機台、兌幣機與監控（來源：不到 100 萬）', 1000000]],
        gross=30 * 5000 * 12, grossBasis='場主模式：30 台 × 台位月租 5,000 元（2017~2018 年報導區間 3,000~10,000 元，資料已舊）',
        costs=[dict(k='台位空置 25%', v=450000, kind='variable', basis='假設；2018 年泡沫期台主大量退租'),
               dict(k=f'店租（新竹店面月租中位數 {A["shop"]["rent"]["median"]:,} 元）', v=A['shop']['rent']['median'] * 12, kind='fixed', basis='本站實價登錄'),
               dict(k='電費', v=240000, kind='fixed', basis='每月約 2 萬元（公視報導場主案例）'),
               dict(k='機台汰換準備（5 年）', v=200000, kind='fixed', basis='100 萬 ÷ 5 年（假設）')],
        tax=dict(model='business'), nhi=False, nhiNote='', principalRetained=False, years=5)
    e['tw'] += ' 場主台主模式：場主租店面買機台，再以每台月租分租給台主；報導中的台位月租 3,000~10,000 元多為 2017~2018 年資料。2018 年全台店數一年從 1,093 家暴增到 4,395 家，新竹市成長 8.8 倍居全台之冠，隨後出現泡沫。'
    e['facts'] += [fact('場主開店成本（2018 報導）', '約 30 台不到 100 萬元', 'substack-claw', '2018-01-01'),
                   fact('台位月租（2017~2018）', '3,000~10,000 元', 'substack-claw', '2018-01-01'),
                   fact('店數暴增', '一年 1,093 → 4,395 家，新竹市成長 8.8 倍最多', 'tvbs-claw-bubble', '2018-07-02')]
    e['sources'] += ['substack-claw', 'nownews-claw', 'tvbs-claw-bubble', 'simonhc-local']
    log(e, '新增場主模式情境（資料多為 2017~2018 年，標示含假設、不評分）與新竹店面租金錨定')

    e = E['ev-charging']
    e['facts'] += [fact('全台純電小客車', '突破 13 萬輛', 'wantrich-ev', '2026-05-21'),
                   fact('營運模式', '充電營運商推出加盟投資與代管方案', 'wantrich-ev', '2026-05-21'),
                   fact('經營痛點', '中小業者與停車場面臨設備折損、管理與長期虧損', 'setn-ev', U)]
    e['tw'] = '全台純電小客車已突破 13 萬輛，營運商開始推出加盟投資方案；但也有報導指中小業者與停車場面臨設備折損與長期虧損。場域端使用率、分潤比例仍缺乏公開統計，本站不估算。'
    e['sources'] += ['wantrich-ev', 'setn-ev']
    log(e, '新增電動車數量、加盟模式與虧損風險報導')

    e = E['mini-storage']
    e['facts'] += [fact('台中迷你倉刊登價（範例）', '1×1.5×1.5 米 2,000 元/月；1×1.5×1 米 1,400 元/月', '591-ministorage', U),
                   fact('業者規模', '收多易 2011 年成立，台灣逾 50 個據點', 'storeasy', U)]
    e['tw'] += ' 單一刊登範例：台中 1×1.5×1.5 米倉位月租 2,000 元。個人經營的整體成本仍缺乏公開資料。'
    e['sources'] += ['591-ministorage', 'storeasy']
    log(e, '新增倉位月租刊登範例與業者規模')

    e = E['youtube-channel']
    e['facts'] += [fact('台灣 RPM 區間（二手整理）', '大眾娛樂約 1~2 美元／千次；Shorts 0.5~1；高單價知識型可達 4.91', 'uptogo-rpm', U)]
    e['tw'] += ' 二手資料估台灣大眾類頻道 RPM 約每千次 1~2 美元：10 萬次觀看約 3,000~6,000 元；理財、房地產等知識型較高。'
    e['sources'] += ['uptogo-rpm']
    log(e, '新增台灣 RPM 區間參考')

    e = E['p2p-lending']
    e['facts'] += [fact('LnB 信用市集規模（業者介紹）', '註冊用戶近十萬、累計申貸逾百億', 'roo-lnb', U)]
    e['sources'] += ['roo-lnb']
    log(e, '新增平台規模資料；仍無公開違約率，維持不評分')

    e = E['blog-affiliate']
    e['facts'] += [fact('蝦皮分潤計畫門檻', '任一社群 300 位好友以上、審核通過', 'shopee-aff', U),
                   fact('跨平台聯盟行銷', '蝦皮與 Meta 推 Instagram 計畫；全球逾 500 萬創作者連結 Facebook', 'udn-shopee-ig', '2026-07-01')]
    e['tw'] += ' 2026 年蝦皮分潤計畫已串接 YouTube Shopping、Facebook 與 Instagram，門檻是任一社群 300 位好友。'
    e['sources'] += ['shopee-aff', 'udn-shopee-ig']
    log(e, '新增蝦皮分潤計畫門檻與跨平台合作')

    # 模型 v0.2：成本中已提列設備汰換或裝修攤提者，標記 depreciationIncluded，避免重複扣本金回收
    for i in ('self-laundry', 'vending-machine', 'claw-machine', 'sublease-master'):
        E[i]['scenario']['depreciationIncluded'] = True
    E['withdraw-4pct']['scenario']['principalRetained'] = True
    E['withdraw-4pct']['scenario']['grossBasis'] += '；美國歷史回測是 30 年內沒有花光，不代表本金維持，台灣不可直接套用'
    E['withdraw-4pct']['scenario']['drawsPrincipal'] = True
    log(E['rooftop-solar'], '模型 v0.2：設備 20 年後殘值低，收益率改扣除本金回收（69.3 萬 ÷ 20 年），經濟淨收益率約 1.1%')
    return entries
