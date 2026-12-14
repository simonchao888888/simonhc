"""德州撲克經典牌局：翻牌、轉牌、河牌三個時點的勝率，用 Python 第三套寫法獨立重算。

寫法刻意與 TypeScript（7 張位元遮罩）及 C（21 組 5 張排序）不同：
這裡用 collections.Counter 分組 + itertools.combinations 取最佳 5 張，結果以 fractions.Fraction 表示。
翻牌前（每手 1,712,304 種公共牌）由 C 求解器負責，Python 只算翻牌後，避免執行時間過長。
用法：python3 python/holdem_check.py python/holdem-hands.txt src/data/holdem-replays.json
"""
import json
import sys
from collections import Counter
from fractions import Fraction
from itertools import combinations

RANKS = '23456789TJQKA'
SUITS = 'shdc'


def parse(s):
    return (RANKS.index(s[0]), SUITS.index(s[1]))


def five(cards):
    ranks = sorted((r for r, _ in cards), reverse=True)
    flush = len({s for _, s in cards}) == 1
    uniq = sorted(set(ranks), reverse=True)
    straight = None
    if len(uniq) == 5:
        if uniq[0] - uniq[4] == 4:
            straight = uniq[0]
        elif uniq == [12, 3, 2, 1, 0]:
            straight = 3
    groups = sorted(Counter(ranks).items(), key=lambda kv: (kv[1], kv[0]), reverse=True)
    shape = [c for _, c in groups]
    order = tuple(r for r, _ in groups)
    if straight is not None and flush:
        return (8, (straight,))
    if shape == [4, 1]:
        return (7, order)
    if shape == [3, 2]:
        return (6, order)
    if flush:
        return (5, tuple(ranks))
    if straight is not None:
        return (4, (straight,))
    if shape == [3, 1, 1]:
        return (3, order)
    if shape == [2, 2, 1]:
        return (2, order)
    if shape == [2, 1, 1, 1]:
        return (1, order)
    return (0, tuple(ranks))


def best(seven):
    return max(five(c) for c in combinations(seven, 5))


def street(h1, h2, board):
    used = set(h1 + h2 + board)
    deck = [(r, s) for r in range(13) for s in range(4) if (r, s) not in used]
    w1 = w2 = tie = tot = 0
    for extra in combinations(deck, 5 - len(board)):
        b = board + list(extra)
        a, c = best(h1 + b), best(h2 + b)
        tot += 1
        if a > c:
            w1 += 1
        elif c > a:
            w2 += 1
        else:
            tie += 1
    return {'board': len(board), 'total': tot, 'win': [w1, w2], 'tie': tie}


def main():
    hands_file, snapshot_file = sys.argv[1], sys.argv[2]
    snap = json.load(open(snapshot_file, encoding='utf-8'))
    ok = True
    n = 0
    for line in open(hands_file, encoding='utf-8'):
        t = line.split()
        if not t:
            continue
        slug, cards = t[0], [parse(x) for x in t[1:]]
        h1, h2, board = cards[0:2], cards[2:4], cards[4:9]
        for k in (3, 4, 5):
            got = street(h1, h2, board[:k])
            want = next(s for s in snap[slug] if s['board'] == k)
            n += 1
            if got != want:
                ok = False
                print(f'不一致 {slug} 公共牌 {k} 張：Python {got} / 網站 {want}')
            else:
                eq = Fraction(2 * got['win'][0] + got['tie'], 2 * got['total'])
                print(f'{slug} 公共牌 {k} 張：玩家一勝率 {eq}（{float(eq):.4%}）一致')
    print(f'Python 與網站快照 {n} 個時點{"完全一致" if ok else "有不一致"}')
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
