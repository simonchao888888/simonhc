from fractions import Fraction as F

from oi_math import baccarat, baccarat_edges, dice_edges, roulette_edges


def test_baccarat_probabilities_sum_to_one():
    r = baccarat(8)
    assert r["banker"] + r["player"] + r["tie"] == 1


def test_baccarat_published_benchmarks():
    e = baccarat_edges(8)
    assert round(float(e["baccarat-8d-banker"]) * 100, 4) == 1.0579
    assert round(float(e["baccarat-8d-player"]) * 100, 4) == 1.2351
    assert round(float(e["baccarat-8d-tie8"]) * 100, 4) == 14.3596
    assert round(float(e["baccarat-8d-dragon7"]) * 100, 2) == 7.61
    assert round(float(e["baccarat-8d-panda8"]) * 100, 2) == 10.19


def test_roulette_exact():
    e = roulette_edges()
    assert e["roulette-eu-even"] == F(1, 37)
    assert e["roulette-us-even"] == F(2, 38)
    assert e["roulette-fr-prison"] == F(19, 1369)


def test_dice_exact():
    e = dice_edges()
    assert e["sicbo-small"] == F(6, 216)
    assert e["sicbo-single"] == F(17, 216)
    assert e["craps-pass"] == F(7, 495)
