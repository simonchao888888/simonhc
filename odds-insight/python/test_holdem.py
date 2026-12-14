"""holdem_check.py 的 5 張牌評估邊界測試（Python 第三套寫法）。"""
from holdem_check import best, five, parse


def h(s):
    return [parse(x) for x in s.split()]


def test_wheel_is_lowest_straight():
    assert five(h('As 2d 3c 4h 5s')) < five(h('2d 3c 4h 5s 6s'))
    assert five(h('As 2d 3c 4h 5s'))[0] == 4


def test_best_of_seven():
    assert best(h('Ah Kh Qh Jh Th 2c 3d'))[0] == 8
    assert best(h('9c 9d 9h 8s 8h 8c 2d')) == best(h('9c 9d 9h 8s 8h 2c 3d'))
    assert best(h('Ac Ad Ks Kh 7c 7d 2s')) == best(h('Ac Ad Ks Kh 7c 2d 3s'))


def test_kicker():
    assert best(h('As Ad Kc Kd Qs 2h 3h')) > best(h('As Ad Kc Kd Js 2h 3h'))
