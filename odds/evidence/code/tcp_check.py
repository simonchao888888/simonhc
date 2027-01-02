"""ODDS INSIGHT — 三張撲克 Ante/Play 第二套獨立實作（Python + numpy）
與 tcp_solver.c 使用不同的牌型判斷寫法與比較方式；兩者輸出的期望值分子必須完全相同。
執行：python3 tcp_check.py tcp-solver.json
"""
import itertools, json, sys
from fractions import Fraction as F
import numpy as np

RANKS = '23456789TJQKA'


def key(hand):
    rs = sorted((c % 13 for c in hand), reverse=True)
    suited = len({c // 13 for c in hand}) == 1
    seq = None
    if rs == [12, 1, 0]:
        seq = 1  # A-2-3
    elif rs[0] - 1 == rs[1] and rs[1] - 1 == rs[2]:
        seq = rs[0]
    counts = {r: rs.count(r) for r in rs}
    if seq is not None and suited:
        return (5, seq)
    if 3 in counts.values():
        return (4, rs[0])
    if seq is not None:
        return (3, seq)
    if suited:
        return (2, *rs)
    if 2 in counts.values():
        pr = [r for r, k in counts.items() if k == 2][0]
        kick = [r for r, k in counts.items() if k == 1][0]
        return (1, pr, kick)
    return (0, *rs)


hands = list(itertools.combinations(range(52), 3))
keys = [key(h) for h in hands]
order = {k: i for i, k in enumerate(sorted(set(keys)))}
val = np.array([order[k] for k in keys], dtype=np.int64)
cat = np.array([k[0] for k in keys])
mask = np.array([(1 << a) | (1 << b) | (1 << c) for a, b, c in hands], dtype=np.uint64)
qual = np.array([k >= (0, 10, 0, 0) for k in keys])  # Q 高以上（tuple 比較）

nq = np.zeros(len(hands), np.int64); w = nq.copy(); l = nq.copy(); t = nq.copy()
for i in range(len(hands)):
    ok = (mask & mask[i]) == 0
    q = ok & qual
    nq[i] = np.count_nonzero(ok & ~qual)
    w[i] = np.count_nonzero(q & (val < val[i]))
    l[i] = np.count_nonzero(q & (val > val[i]))
    t[i] = np.count_nonzero(q & (val == val[i]))
assert np.all(nq + w + l + t == 18424)

TABLES = {'A': {5: 5, 4: 4, 3: 1}, 'B': {5: 5, 4: 3, 3: 1}, 'C': {5: 4, 4: 3, 3: 1}}
out = {}
for name, tb in TABLES.items():
    b = np.array([tb.get(int(c), 0) for c in cat], dtype=np.int64)
    e = nq * (1 + b) + w * (2 + b) + l * (b - 2) + t * b
    play = e > -18424
    ev = int(np.where(play, e, -18424).sum())
    out[name] = {'ev_num': ev, 'den': 22100 * 18424, 'plays': int(play.sum())}

if len(sys.argv) > 1:
    c = json.load(open(sys.argv[1]))
    for name in TABLES:
        assert c[name]['ev_num'] == out[name]['ev_num'], (name, c[name]['ev_num'], out[name]['ev_num'])
        assert c[name]['plays'] == out[name]['plays']
    print('C 與 Python 結果完全一致')
for name, v in out.items():
    he = -F(v['ev_num'], v['den'])
    print(name, f'{he.numerator}/{he.denominator}', f'{float(he)*100:.6f}%', 'plays', v['plays'])
json.dump(out, open('tcp-python.json', 'w'), indent=1)
