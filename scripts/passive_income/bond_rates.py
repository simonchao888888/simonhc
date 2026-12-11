# 債券類候選模式的「宣示利率」（票面利率）：每一筆都取自發行公告或基金公開持債，2026-12-11 查證。
# 票面利率是發行時約定的年息，不等於買進後的實際報酬（價格、匯率、費用都會改變報酬）。
D = '2026-12-11'
SOURCES_BOND = {
 'cbc-gb-10y-11509': dict(t='中央銀行：115 年甲類第 9 期（10 年期）中央政府建設公債開標結果', u='https://www.cbc.gov.tw/tw/cp-302-193051-3d59b-1.html', g='A', note='票面利率年息 2.0000%，115-10-23 發行'),
 'cbc-gb-30y-11510': dict(t='中央銀行：115 年甲類第 10 期（30 年期）中央政府建設公債開標結果', u='https://www.cbc.gov.tw/tw/cp-302-194134-b338b-1.html', g='A', note='票面利率年息 2.2500%，115-11-09 發行'),
 'primerates-ust10-202611': dict(t='美國財政部 2026 年 11 月 10 年期公債標售：票面利率 5.000%', u='https://primerates.com/treasury-42-billion-10-year-notes-5-020-percent-stop-out/', g='C', note='得標殖利率 5.020%，票面 5.000%，2036-11-15 到期'),
 'udn-tsmc-bond-11503': dict(t='經濟日報：台積電 115 年度第 3 期無擔保公司債（綠色債券）', u='https://money.udn.com/money/story/5612/9644841', g='B', note='5 年期固定年利率 2.03%、10 年期 2.1%'),
 'wantrich-esun-bank-bond': dict(t='旺得富：玉山銀行 114 年第三期無擔保一般順位金融債券', u='https://wantrich.chinatimes.com/news/20251104900419-420101', g='B', note='5 年期，固定利率，票面利率 1.65%'),
 'udn-cathay-sub-2026': dict(t='經濟日報：國泰人壽 2026 年度第一期無擔保累積次順位公司債', u='https://money.udn.com/money/story/5613/9677487', g='B', note='10 年期 3.70%、15 年期 3.85%'),
 'pocket-00720b': dict(t='口袋證券：元大投資級公司債（00720B）前十大持債', u='https://www.pocket.tw/main/etf-zone/00720B?market=tw', g='C', note='AT&T 3.5%、Boeing 7.008%、Amgen 5.65% 等'),
 'udn-hy-etf-coupon': dict(t='經濟日報：國內 9 檔非投資級債 ETF 平均票面利率皆在 7.8% 以上', u='https://money.udn.com/money/story/5618/9618679', g='B', note='最高 9.8%（00988B），最低 7.8%'),
 'pocket-00679b': dict(t='口袋證券：元大美債 20 年（00679B）前十大持債', u='https://www.pocket.tw/main/etf-zone/00679B?market=tw', g='C', note='美國公債票面 4.25%～4.75%'),
 'pocket-00870b': dict(t='口袋證券：元大 15 年 EM 主權債（00870B）前十大持債', u='https://www.pocket.tw/main/etf-zone/00870B?market=tw', g='C', note='秘魯 5.625%、卡達 5.103%、匈牙利 6.75% 等'),
 'wantrich-cb-0pct': dict(t='旺得富：科嶠國內第二、三次無擔保轉換公司債，票面利率 0%', u='https://wantrich.chinatimes.com/news/20260907900540-420101', g='B', note='國內可轉債票面利率多為 0%'),
 'ishares-mbb': dict(t='iShares MBS ETF（MBB）基金資料', u='https://www.ishares.com/us/products/239465/', g='B', note='加權平均票面利率 3.67%（2026-12-07）'),
}
# 候選 id → (宣示利率文字, 來源 key)
COUPON = {
 'government-bond': ('10 年期 2.000%、30 年期 2.250%（2026 年 10～11 月發行的中央政府公債）', 'cbc-gb-10y-11509'),
 'us-treasury': ('10 年期 5.000%（2026 年 11 月標售新券）', 'primerates-ust10-202611'),
 'corporate-bond': ('台積電 5 年期 2.03%、10 年期 2.1%（2026 年發行）', 'udn-tsmc-bond-11503'),
 'bank-bond': ('玉山銀行 5 年期一般順位 1.65%；國泰人壽 10 年期次順位 3.70%', 'wantrich-esun-bank-bond'),
 'investment-grade-bond': ('00720B 持債票面約 3.5%～7.0%（AT&T 3.5%、Amgen 5.65%、Boeing 7.008%）', 'pocket-00720b'),
 'high-yield-bond': ('國內 9 檔非投資級債 ETF 平均票面 7.8%～9.8%（2026 年 7 月）', 'udn-hy-etf-coupon'),
 'bond-etf': ('00679B 持有的美國長天期公債票面 4.25%～4.75%', 'pocket-00679b'),
 'emerging-market-debt': ('00870B 持債票面約 5.1%～6.75%（卡達 5.103%、秘魯 5.625%、匈牙利 6.75%）', 'pocket-00870b'),
 'convertible-bond': ('國內可轉債票面利率多為 0%，報酬主要來自轉換成股票', 'wantrich-cb-0pct'),
 'mortgage-backed-securities': ('美國機構 MBS（MBB 持債）加權平均票面 3.67%', 'ishares-mbb'),
}
EXTRA_SRC = {'bank-bond': 'udn-cathay-sub-2026', 'government-bond': 'cbc-gb-30y-11510'}


def apply(entries):
    """投資等級債 ETF 研究頁補上持債的票面利率（宣示利率）。"""
    for e in entries:
        if e['id'] == 'ig-bond-etf' and not any(f['k'].startswith('00720B 持債票面利率') for f in e['facts']):
            e['facts'].append(dict(k='00720B 持債票面利率（宣示利率）', v='約 3.5%～7.0%（AT&T 3.5%、Amgen 5.65%、Boeing 7.008%；2026/11 持債）', src='pocket-00720b', date=D))
            if 'pocket-00720b' not in e['sources']: e['sources'].append('pocket-00720b')
    return entries
