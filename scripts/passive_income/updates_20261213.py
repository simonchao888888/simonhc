# 2026-12-13 V10：以本輪已查證的結構型商品條款，補強賣出選擇權相關研究頁的證據（不新增未查證數字）。
U = '2026-12-13'
def apply(entries):
    E = {e['id']: e for e in entries}
    for eid, note in (('covered-call', '結構型商品把賣出選擇權包裝成票息的實例'), ('cash-secured-put', 'FCN／BRC 的高票息本質就是賣出賣權的權利金')):
        e = E[eid]
        e['facts'].append(dict(k='權利金在票息中的比重（瑞士條款）', v='8.40% 年票息中，選擇權權利金占 7.95%、利息只占 0.45%', src='leonteq-ch1607606998', date=U))
        e['facts'].append(dict(k='跌破障礙後的結果', v='期間跌破 KI 且到期低於履約價，投資轉換為標的股票（等同賣權被履約）', src='ocbc-structured', date=U))
        for s in ('leonteq-ch1607606998', 'ocbc-structured'):
            if s not in e['sources']: e['sources'].append(s)
        e.setdefault('changes', []).append(dict(date=U, note=f'補充證據：{note}；延伸閱讀 FCN 研究中心'))
    # 未知不得填 0：資金門檻說明為「—」或依設備而定者改為 null（真實不需出資、有說明者保留 0）
    for e in entries:
        mc = e.get('minCapital') or {}
        if mc.get('v') == 0 and (mc.get('note') in ('—', '', None) or any(w in mc.get('note', '') for w in ('依設備', '主機與網域'))):
            e['minCapital'] = dict(v=None, note='資金門檻未查證；主要投入為時間與工具，實際依設備而定' if mc.get('note') != '主機與網域' else '需主機與網域費用，金額未查證')
            e.setdefault('changes', []).append(dict(date=U, note='最低資金由 0 改為「未查證」：原本沒有來源支持 0 元'))
    return entries
