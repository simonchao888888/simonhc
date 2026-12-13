"""FCN 歷史回測（單一指數簡化版）。
資料：datasets/s-and-p-500 月平均價（raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv）。
限制（輸出也會寫入）：月平均價不是每日收盤，KI 觀察被平滑化 → 低估敲入機率；單一指數不是 Worst-of 一籃子 → 嚴重低估損失機率；不含發行機構信用、匯率、通路費。
用法：python3 -I scripts/passive_income/fcn/fcn_backtest.py /tmp/dl_spx/data.csv src/data/passive_income/fcn_backtest.json
"""
import csv, json, sys, statistics

def load(path):
    rows = []
    with open(path, newline='') as f:
        for r in csv.DictReader(f):
            try: rows.append((r['Date'][:7], float(r['SP500'])))
            except (ValueError, KeyError): pass
    return rows

def run(px, months=6, coupon=0.12, strike=0.9, ki=0.7, ko=1.0):
    out = []
    for i in range(len(px) - months):
        d0, p0 = px[i]; path = [p / p0 for _, p in px[i + 1:i + months + 1]]
        ko_m = next((m + 1 for m, x in enumerate(path) if x >= ko), None)
        held = ko_m or months; hit = min(path[:held]) < ki
        final = path[held - 1]
        prin = final / strike if (ko_m is None and hit and final < strike) else 1.0
        total = coupon * held / 12 + prin - 1
        out.append(dict(start=d0, held=held, ko=ko_m is not None, ki=hit, loss=prin < 1, total=total, index=final - 1))
    return out

def summ(res, label):
    t = [r['total'] for r in res]
    return dict(label=label, n=len(res), koRate=sum(r['ko'] for r in res) / len(res), kiRate=sum(r['ki'] for r in res) / len(res), lossRate=sum(r['loss'] for r in res) / len(res),
                avg=statistics.mean(t), median=statistics.median(t), worst=min(t), worstStart=min(res, key=lambda r: r['total'])['start'], avgHeld=statistics.mean(r['held'] for r in res),
                p5=sorted(t)[int(len(t) * 0.05)])

if __name__ == '__main__':
    px = load(sys.argv[1])
    params = dict(months=6, coupon=0.12, strike=0.9, ki=0.7, ko=1.0)
    all_ = run(px, **params)
    periods = [('全期間', '0000', '9999'), ('1950 年後', '1950', '9999'), ('1990 年後', '1990', '9999'), ('2000–2002 科技泡沫', '2000', '2002-12'), ('2007–2009 金融海嘯', '2007', '2009-06'), ('2020 疫情', '2020', '2020-12'), ('2022 升息', '2022', '2022-12')]
    stats = [summ([r for r in all_ if a <= r['start'] <= b + '-99'], lab) for lab, a, b in periods]
    worst = sorted(all_, key=lambda r: r['total'])[:8]
    sens = [dict(ki=k, strike=s, **{x: y for x, y in summ(run(px, months=6, coupon=0.12, strike=s, ki=k, ko=1.0), '').items() if x in ('lossRate', 'avg', 'worst')}) for k in (0.6, 0.7, 0.8) for s in (0.8, 0.9, 1.0) if k <= s]
    json.dump(dict(source='https://raw.githubusercontent.com/datasets/s-and-p-500/main/data/data.csv', sourceNote='S&P 500 月平均價（Robert Shiller 資料整理，datasets 專案）', range=[px[0][0], px[-1][0]], params=params, stats=stats, worst=worst, sensitivity=sens,
        limits=['使用月平均價而非每日收盤，KI 觀察被平滑化，實際敲入機率會更高。', '單一指數，不是 Worst-of 一籃子個股；一籃子高波動個股的跌破機率與損失遠高於本回測。', '假設每期票息全額支付、無發行機構違約、無匯率與通路費。', '過去表現不代表未來；本回測只用來說明結構，不是預期報酬。'],
        generated='2026-12-13'), open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
    for s in stats: print(s['label'], s['n'], f"損失機率 {s['lossRate']:.1%} 平均 {s['avg']:.2%} 最差 {s['worst']:.1%}")
