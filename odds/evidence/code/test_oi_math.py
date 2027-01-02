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


def test_big_six_and_three_card():
    from oi_math import big_six_edges, three_card_edges
    b = big_six_edges()
    assert b["bigsix-co-1"] == F(8, 54) and b["bigsix-co-joker45"] == F(8, 54) and b["bigsix-alt-1"] == F(6, 54)
    assert three_card_edges()["tcp-pairplus-40-30-6-4-1"] == F(512, 22100)


def test_video_poker_solver_matches_published():
    import json, pathlib
    d = json.loads((pathlib.Path(__file__).parent.parent / "src/data/vp-solver.json").read_text())
    assert round(d["9/6"]["rtp"] * 100, 4) == 99.5439
    assert round(d["8/5"]["rtp"] * 100, 2) == 97.30
    assert sum(d["dealt_categories"].values()) == 2598960
