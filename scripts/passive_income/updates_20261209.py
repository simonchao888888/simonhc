# 2026-12-09 V4 改版：事實查核修正、收入本質分類、三個新研究（相機、挖土機、遊艇）。
# 每項修正同時記錄在 factcheck.py（產生 fact-check-report.md 與網站查核頁）。
U = "2026-12-09"


def fact(k, v, src, date=U):
    return dict(k=k, v=v, src=src, date=date)


def log(e, msg):
    e.setdefault('changes', []).append(dict(date=U, note=msg))
    e['updated'] = U


def add(e, facts, srcs):
    e['facts'] += facts
    e['sources'] += [s for s in srcs if s not in e['sources']]


def apply(entries):
    E = {e['id']: e for e in entries}

    # 1 高利活儲：優惠額度與期限
    e = E['digital-savings']
    add(e, [fact('Richart 新戶優利（2026 下半年方案）', '30 萬元內 3.5%，活動期間 2026/7/2~2027/4/1', 'm101-digital-2026h2', '2026-12-09'),
            fact('台新官方公告', '新戶優利子帳戶 30 萬元內 3.5%（2026/08/04 新聞稿）', 'tsb-richart-202608', '2026-08-04')],
        ['m101-digital-2026h2', 'tsb-richart-202608'])
    e['scenario']['timeLimited'] = True
    e['scenario']['promoEnd'] = '2027-04-01'
    e['scenario']['grossBasis'] = '30 萬 × 3.5%（新戶優惠，活動至 2027/4/1；期滿後回到一般活儲利率）；這是年化換算，不是實領。12/21 起存到 4/1 共 101 天，約 2,905 元'
    log(e, '查核優惠額度（30 萬）與期限（至 2027/4/1）；限時優惠不列入正式排名')

    # 2 定存：臺銀牌告與大額利率
    e = E['twd-deposit']
    add(e, [fact('臺銀一年期定存（一般）', '固定 1.70%（掛牌 2026/11/10）', 'bot-twd-202611', '2026-11-10'),
            fact('臺銀一年期定存（500 萬元以上）', '固定 0.77%，大額不適用一般牌告', 'bot-twd-202611', '2026-11-10'),
            fact('補充保費', '單次利息達 2 萬元扣 2.11%；單次超過 1,000 萬元以 1,000 萬元計', 'nhi-supp-pdf', '2026-12-09')],
        ['bot-twd-202611', 'nhi-supp-pdf', 'm101-bot-large'])
    log(e, '查核臺銀牌告 1.70%；新增 500 萬元以上大額利率 0.77% 與補充保費門檻')

    # 3 高股息 ETF：配息≠總報酬；配息組成以價差為主
    e = E['high-dividend-etf']
    sc = e['scenario']
    sc['gross'] = round(1_000_000 * 1.77 / 34.8)
    sc['grossBasis'] = '100 萬 × 5.09%（00878 2025 年全年配息 1.77 元 ÷ 2026/11/2 收盤 34.8 元）。2026 年配息 3.34 元多數來自已實現價差，不視為可持續收益'
    sc['dataYears'] = 1
    sc['tax'] = dict(model='dividend', taxableShare=0.21)
    sc['nhiNote'] = '只有股利所得（54C）部分扣補充保費；依 2026 年配息組成（成分股股利約 0.69/3.34 元）估 21%（推估，待查證各期收益分配組成）'
    e['stress'] = dict(drop=0.61, label='配息只剩成分股股利（近四季 0.69 元，較 1.77 元少 61%）')
    e['upside'] = dict(gross=round(1_000_000 * 3.34 / 27.97), label='若維持 2026 年配息 3.34 元（多數來自已實現價差，不保證）', src='uanalyze-00878q4')
    add(e, [fact('00878 近四季來自成分股股利的配息', '合計約 0.69 元（每季 0.1~0.23 元）', 'wantgoo-00878', '2026-11-20'),
            fact('00878 2026 年淨值增加來源', '13.6 元中 12.99 元來自資本損益平準金', 'wantgoo-00878', '2026-11-20'),
            fact('00878 近 1 年含息報酬', '71.71%（配息只是總報酬的一部分，股價波動才是主體）', 'pocket-00878', '2026-11-12')],
        ['wantgoo-00878', 'pocket-00878'])
    e['tw'] += ' 2026 年 00878 配息大增，但多數來自賣股價差（資本損益平準金），不是成分股股利；把今年配息率當成長期收益率會高估。'
    log(e, '修正：收益情境由 9.60% 改為 5.09%（2025 配息÷現價），壓力測試改為只剩成分股股利（−61%）；稅與補充保費只計股利所得部分')

    # 4 REITs：稅制由待查改為 10% 分離課稅
    e = E['reits']
    e['scenario']['tax'] = dict(model='separate', rate=0.10)
    e['scenario']['nhiNote'] = '補充保費說法不一致（健保署手冊未提到受益證券），本試算未計'
    e['tax'] = '台灣 REITs 配息採 10% 分離課稅，不併入綜所稅（C 級來源，待以不動產證券化條例條文複核）；買賣免證交稅。美國 REITs 股利有預扣稅（待複核）。'
    add(e, [fact('台灣 REITs 配息稅制', '10% 分離課稅，不併入綜所稅；免證交稅', 'uptogo-reits', '2026-12-09'),
            fact('REITs 分配規定', '每年分配，配息比率應為可分配收益 90% 以上', 'twse-shl-reits', '2026-12-09'),
            fact('台灣 REITs 市場規模', '僅剩 6 檔、占台股市值不到 0.1%、報酬率約 2%~4%', 'kpmg-reits-2024', '2024-12-11')],
        ['uptogo-reits', 'twse-shl-reits', 'kpmg-reits-2024'])
    log(e, '稅制由「待查證」改為 10% 分離課稅（C 級來源，頁面標示待法條複核）')

    # 5 4% 法則：改列資產提領
    e = E['withdraw-4pct']
    e['nature'] = 'sale'
    e['tw'] += ' 4% 是「每年從資產中提領的比例」，包含賣出本金，不是資產自己產生的收益率，因此移到資產活化專區，不與收益型模式排名。'
    log(e, '改分類為「資產出售/提領」，退出收益排行榜，移入資產活化專區')

    # 6 公益出租人：房屋稅、地價稅
    e = E['public-interest-landlord']
    add(e, [fact('公益出租人房屋稅', '1.2%（同自住）', 'tpe-rent-tax-pdf', '2026-12-09'),
            fact('公益出租人地價稅', '2‰（依地方自治條例）', 'tpe-rent-tax-pdf', '2026-12-09'),
            fact('公益出租人綜所稅', '每屋每月 1.5 萬元免稅，超過部分費用率 43%（社宅包租代管為 60%）', 'tpe-rent-tax-pdf', '2026-12-09')],
        ['tpe-rent-tax-pdf'])
    e['tw'] += ' 公益出租人是「租給領租金補貼房客」所適用的租稅制度，不是另一種收入模式；收入本質仍是住宅租金。'
    log(e, '以臺北市官方一覽表查核免稅額與費用率；補房屋稅 1.2%、地價稅 2‰；標註屬於租賃制度情境')

    # 7 包租代管：房東端與業者端分開
    e = E['sublease-master']
    add(e, [fact('房東端（委託包租/代管）', '每屋每月 6,000 元免稅；6,000~2 萬元部分費用率 53%、超過 2 萬元 43%', 'tpe-rent-tax-pdf', '2026-12-09'),
            fact('租賃專法租稅優惠期限', '延長至 2028/6/26', 'ctee-lease-ext', '2026-12-09')],
        ['tpe-rent-tax-pdf', 'ctee-lease-ext'])
    e['tw'] += ' 本頁計算的是「二房東（包租方）」的轉租價差，屬營運利潤；房東把房子交給包租或代管業者所收的租金是租賃收入，兩者稅制不同，請勿相加。'
    log(e, '區分房東端租賃收入與二房東端營運利潤；查核租賃專法優惠延長至 2028/6/26')

    # 8 股票出借：市場結構
    e = E['stock-lending']
    add(e, [fact('借券期間', '6 個月，可展延 2 次', 'twse-sbl-2026', '2026-01-01'),
            fact('借券費率上限', '16%（2021 年由 20% 調降）', 'twse-sbl-2026', '2026-01-01'),
            fact('2025 年借券市場', '成交值 13.80 兆元；議借占 98%；外資占九成以上', 'twse-sbl-insight', '2026-12-09'),
            fact('券商手續費實例', '凱基、元大 25%；富邦、國泰、永豐約 20%（個人整理）', 'vocus-sbl-fee', '2026-03-17')],
        ['twse-sbl-2026', 'twse-sbl-insight', 'vocus-sbl-fee'])
    e['tw'] += ' 借券需求九成以上來自外資且以議借為主，個人掛單出借不一定成交；沒有公開的「個人出借成交率」統計，所以本頁不給收益排名。'
    log(e, '以證交所資料查核期間、費率上限與市場結構；確認無個人成交率統計，維持不排名')

    # 9 光電：躉購費率年度更新觸發
    e = E['rooftop-solar']
    add(e, [fact('116 年度躉購費率', '草案聽證會 2026/12/7 舉行，公告後需重新查證', 'ltn-fit-116', '2026-12-09')], ['ltn-fit-116'])
    e['reverify'] = '116 年度躉購費率公告後'
    log(e, '新增 116 年度費率草案進度；設定公告後重新查證')

    entries += [CAMERA, EXCAVATOR, YACHT]
    return entries


BASE_FIELDS = dict(fixedCosts=[], variableCosts=[], cases=[], changes=[], scenario=None, stress=dict(drop=0.3, label='利用率下降 30%'), drawdown='設備二手價格無公開統計（待查證）。')

CAMERA = dict(BASE_FIELDS, id='camera-rental', name='相機與鏡頭出租', en='Camera & lens rental', cat='business',
  summary='把相機、鏡頭租給拍攝者收日租金；也可以把器材交給租賃店「託租」分潤。',
  how='器材出租行以日為單位計租並收押金；個人可自行出租（風險自負）或把器材託給業者代租分潤。',
  income='日租金 × 出租天數 −（清潔保養、耗損、平台或託租分潤）。器材折舊快，收益必須扣掉汰換。',
  tw='台灣有多家器材出租行與託租服務；單支入門鏡頭日租約 300 元、押金 2,000 元（實例）。沒有公開的出租天數（利用率）統計。',
  minCapital=dict(v=None, note='依器材而定（待查證）'), typicalCapital=dict(v=None, note='待查證'), setupHours=20, monthlyHours=8, skill=3,
  fixedCosts=['器材購置（折舊）', '保險或損壞準備'], variableCosts=['清潔保養', '託租分潤或平台抽成', '交通與交付時間'],
  tax='個人出租動產屬租賃所得，可按 43% 減除必要費用或核實認列（待查證）；以事業經營需營業登記。', law='一般動產出租不需特許；需自行處理押金、損壞與遲還條款（待法規確認）。',
  financing='不建議貸款購買器材出租，折舊速度通常快於回本。', capexReserve='新機款推出後租金與二手價同步下跌，需提列汰換準備。',
  pros=['入門門檻比不動產低', '可先用自己的器材測試需求', '託租可降低管理時間'], cons=['折舊快', '損壞、失竊、遲還風險', '需求集中在週末與活動季'],
  failures=['買熱門機種但當地沒有拍攝需求', '押金與合約不完整導致損失', '未計算汰換'],
  principalRisk=3, liquidity=3, passivity=3, rciCapital=3, rciSystem=3, recessionRisk=3, scaleCost='每多一套器材，資金與保管成本線性增加。',
  steps=['先統計自己器材的閒置天數', '比較出租行日租價與押金', '評估託租分潤比例', '用試算器輸入日租金、出租天數、汰換年限'],
  facts=[dict(k='入門鏡頭日租實例', v='Canon RF 50mm F1.8：日租 300 元、押金 2,000 元＋證件', src='yahoo-lens-rent', date='2026-08-03'),
         dict(k='器材託租服務', v='台北有業者提供器材託租，讓個人閒置器材出租', src='uptogo-gear-consign', date='2026-12-09'),
         dict(k='美國租賃市場參考', v='Lensrentals 2025：Canon 營收市佔 26.5%，熱門為中階機與 f/2.8 標準變焦（海外資料，不可直接套用）', src='techbang-rental', date='2026-01-05')],
  sources=['yahoo-lens-rent', 'uptogo-gear-consign', 'techbang-rental'], credibility='C', status='資料不足', nature='rent',
  faq=[['相機出租一年可以賺多少？', '台灣沒有公開的出租天數統計，無法給出可信的平均值。請用試算器輸入你自己的日租金與預估天數，並扣掉汰換成本。']],
  missing=['器材購置價（依機種）', '平均出租天數／利用率', '損壞與遲還發生率'])

EXCAVATOR = dict(BASE_FIELDS, id='excavator-rental', name='挖土機出租', en='Excavator rental', cat='business',
  summary='把挖土機（怪手）租給工程與整地需求，按日或按月收租，多數案件含駕駛。',
  how='多數需求是「含駕駛」的施工服務，純機具出租需確認承租人有合格操作人員；租金依噸數、天數與是否含駕駛而定。',
  income='日租金 × 出租天數 −（駕駛薪資、燃料、運輸、保養、保險）。含駕駛時已是營運事業，不是被動收入。',
  tw='平台行情：日租最低 4,000、平均 10,000、最高 20,000 元；新竹工程行 2022 年報價 20~60 型 6,000~7,000 元/日。購機價與利用率沒有公開統計。',
  minCapital=dict(v=None, note='購機價待查證'), typicalCapital=dict(v=None, note='待查證'), setupHours=80, monthlyHours=40, skill=4,
  fixedCosts=['購機（折舊）', '保險', '停放場地'], variableCosts=['駕駛薪資（含駕駛時）', '燃料', '運輸板車', '保養維修'],
  tax='以營利事業經營為常態（待查證）。', law='操作人員需具證照；含駕駛施工涉及營造與職安規範（待法規確認）。',
  financing='設備多以分期或租賃融資購入，利息會直接侵蝕利潤。', capexReserve='重機械保養與油壓系統維修費用高，需提列。',
  pros=['工程需求穩定時利用率高', '二手市場存在'], cons=['需駕駛與調度，主動程度高', '景氣與工程淡旺季影響大', '事故責任重'],
  failures=['只有機具、找不到穩定案源', '保養不足導致停機', '未投保造成重大賠償'],
  principalRisk=3, liquidity=2, passivity=2, rciCapital=2, rciSystem=2, recessionRisk=4, scaleCost='每增加一台需要一位駕駛與調度能力。',
  steps=['確認當地工程案源與競爭行情', '決定含駕駛或純機具', '取得保險與合約範本', '用設備使用率試算器算損益平衡天數'],
  facts=[dict(k='怪手出租平台行情', v='日租最低 4,000、平均 10,000、最高 20,000 元', src='pro360-excavator', date='2026-12-09'),
         dict(k='新竹工程行報價（2022）', v='20~60 型 6,000~7,000 元/日；200 型 10,000；300 型 16,000', src='kiki-excavator', date='2022-02-10')],
  sources=['pro360-excavator', 'kiki-excavator'], credibility='C', status='資料不足', nature='rent',
  faq=[['買一台怪手出租划算嗎？', '取決於你能否穩定接到案子。含駕駛出租其實是工程服務，主動程度高；請先用試算器算出損益平衡的出租天數。']],
  missing=['購機價（新機、二手）', '年均出租天數', '保養與保險年費'])

YACHT = dict(BASE_FIELDS, id='yacht-charter', name='遊艇出租（包船）', en='Yacht charter', cat='business',
  summary='台灣遊艇只能以「非自用遊艇」登記後包船出租給特定對象，不能像客船一樣攬客載運。',
  how='依船舶法，遊艇專供娛樂、不得經營載客；非自用遊艇只能包船給特定團體，且須在同一港口上下船（A 點去 A 點回）。',
  income='包船收入 −（船長船員、泊位、燃料、保養、保險、檢查）。高度依賴季節與天候。',
  tw='2024 年私人遊艇已有 1,100 多艘，但可攬客的非自用遊艇只有 278 艘；交通部表示會修法放寬，截至查證日未見正式鬆綁。',
  minCapital=dict(v=None, note='購船價待查證'), typicalCapital=dict(v=None, note='待查證'), setupHours=200, monthlyHours=30, skill=5,
  fixedCosts=['泊位', '保險（責任險、傷害險）', '定期檢查', '保養'], variableCosts=['燃料', '船長與船員', '清潔'],
  tax='營業性質，需依營利事業課稅（待查證）。', law='須登記為非自用遊艇並符合遊艇管理規則的檢查與保險要求；不得載客營運、限包船。',
  financing='遊艇折舊與維護成本高，貸款購船的風險極高。', capexReserve='船體、引擎保養與定期檢查費用需提列。',
  pros=['高端客群單價高', '可結合旅行社行程'], cons=['法規限制多', '天候與季節性', '維護成本高、殘值不確定'],
  failures=['以自用遊艇私下收費出租（違法）', '低估泊位與保養成本', '旺季過短'],
  principalRisk=5, liquidity=1, passivity=2, rciCapital=1, rciSystem=2, recessionRisk=5, scaleCost='每艘船都需要船長、泊位與保險。',
  steps=['確認非自用遊艇登記與檢查要求', '洽詢泊位與保險', '與旅行社合作包船行程', '以保守的出航天數試算'],
  facts=[dict(k='遊艇數量（2023 年底）', v='私人遊艇 1,100 多艘；可攬客的非自用遊艇 278 艘', src='cna-yacht-2024', date='2024-06-26'),
         dict(k='營運限制', v='遊艇不得經營載客；非自用遊艇只能包船出租給特定對象，A 點進 A 點出', src='nownews-yacht', date='2026-12-09'),
         dict(k='法規', v='遊艇管理規則：非自用遊艇定期檢查與責任保險、傷害保險', src='law-yacht', date='2026-12-09')],
  sources=['cna-yacht-2024', 'nownews-yacht', 'law-yacht'], credibility='B', status='待法規確認', nature='rent',
  faq=[['自己的遊艇可以租給朋友收費嗎？', '自用遊艇只能自用或無償借給親友；收費出租必須是登記的非自用遊艇並以包船方式辦理。']],
  missing=['購船價與二手殘值', '年出航天數', '泊位與保養年費'])
