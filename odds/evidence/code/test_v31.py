"""V3.1 新增研究的 Python 測試：21 點、電子撲克分布、三張撲克 Ante/Play。"""
import json
import os
from fractions import Fraction as F

import blackjack_inf as bj

HERE = os.path.dirname(os.path.abspath(__file__))
load = lambda n: json.load(open(os.path.join(HERE, n), encoding='utf-8'))


def test_blackjack_s17_matches_published_infinite_deck_rows():
    # 公開文獻（bodhi-root, 6.3.1）：只停／要牌 −2.421%、加倍 −1.087%、分牌一次 −0.570%
    for (dbl, spl), pub in {(False, False): -2.421, (True, False): -1.087, (True, True): -0.570}.items():
        ev, _ = bj.solve(False, dbl, spl)
        assert round(float(ev) * 100, 3) == pub


def test_blackjack_distribution_is_complete_and_consistent():
    for h17 in (False, True):
        ev, dist = bj.solve(h17)
        assert sum(dist.values()) == 1
        assert sum(F(k) * v for k, v in dist.items()) == ev


def test_blackjack_json_matches_fresh_run():
    saved = load('blackjack-inf.json')
    assert saved['blackjack-inf-s17'] == bj.summary(False)


def test_video_poker_distribution_reproduces_rtp():
    d = load('vp-solver.json')
    names = list(d['dealt_categories'].keys())
    pays = {'9/6': [0, 1, 2, 3, 4, 6, 9, 25, 50, 800], '8/5': [0, 1, 2, 3, 4, 5, 8, 25, 50, 800]}
    for t, p in pays.items():
        cat = d[t]['final_category_num']
        assert sum(int(cat[n]) for n in names) == int(d['common_den'])
        assert sum(int(cat[n]) * x for n, x in zip(names, p)) == int(d[t]['rtp_num'])


def test_three_card_poker_optimal_threshold_is_q64():
    d = load('tcp-solver.json')
    for t in 'ABC':
        assert d[t]['min_play_hand'] == [0, 10, 4, 2]  # 高牌、Q、6、4
        assert d[t]['plays'] == 14900
        assert sum(d[t]['dist'].values()) == d[t]['den']
