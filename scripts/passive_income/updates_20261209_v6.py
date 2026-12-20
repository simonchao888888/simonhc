# 2026-12-09 V6：定存風險（存款保險條件、通膨、外幣）與比較基準更新。
U = "2026-12-09"

SOURCES_V6 = {
    'cdic-tsb-notice': dict(t='台新銀行 存款人存保權益公告（存款保險條例第 12 條保障範圍）', u='https://www.taishinbank.com.tw/TSB/personal/common/important-notice/TSBankImportantNotice-000052/', g='B',
                            note='每一存款人在同一家要保機構本金加利息合計最高保額 300 萬元；可轉讓定存單、國際金融業務分行（OBU）存款不在保障範圍'),
    'dgbas-cpi-202610': dict(t='行政院主計總處 115 年 10 月物價變動概況（新聞稿）', u='https://ws.dgbas.gov.tw/001/Upload/463/relfile/10980/236836/newstotal11510.pdf', g='A',
                             note='10 月 CPI 年增 2.33%，1~10 月平均 1.98%；核心 CPI 年增 2.23%'),
}


def fact(k, v, src, date=U):
    return dict(k=k, v=v, src=src, date=date)


def apply(entries):
    E = {e['id']: e for e in entries}
    common = [fact('存款保險保額', '同一家銀行本金加利息合計最高 300 萬元（新台幣、外幣合併計算，不同銀行分開計）', 'cdic-tsb-notice', '2026-12-09'),
              fact('不受存保保障', '可轉讓定存單、國際金融業務分行（OBU）存款等', 'cdic-tsb-notice', '2026-12-09'),
              fact('通膨（CPI 年增率）', '2026 年 10 月 2.33%；1~10 月平均 1.98%', 'dgbas-cpi-202610', '2026-11-05')]
    for id_ in ('twd-deposit', 'digital-savings', 'usd-deposit'):
        e = E.get(id_)
        if not e:
            continue
        e['facts'] += common
        for s in ('cdic-tsb-notice', 'dgbas-cpi-202610'):
            if s not in e['sources']:
                e['sources'].append(s)
        e['cons'] = e['cons'] + ['同一家銀行超過 300 萬元（本金加利息、台外幣合計）的部分不受存款保險保障，大額請分散銀行',
                                 '2026 年 10 月 CPI 年增 2.33%，高於臺銀一年期定存 1.825%（12/21 起）：扣除通膨後實質報酬為負']
        e.setdefault('changes', []).append(dict(date=U, note='V6：補上存款保險保障條件與通膨對實質報酬的影響'))
        e['updated'] = U
    e = E.get('usd-deposit')
    if e:
        e['cons'] = e['cons'] + ['外幣存款的存保賠付以新台幣計算；匯率波動可能吃掉全部利差，換匯也有買賣價差']
    return entries
