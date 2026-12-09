"""ODDS INSIGHT — 獨立數學核算（Python 版）

刻意採用與 TypeScript 引擎不同的實作方式（Fraction 機率遞迴，而非整數排列權重），
兩者結果逐位比對，作為「獨立數學核算」步驟。只依賴 Python 標準函式庫。

用法：
    python3 python/oi_math.py          # 印出核算報告（JSON）
    python3 -m pytest python -q        # 執行測試
"""
from __future__ import annotations

import json
from fractions import Fraction as F
from functools import lru_cache
from itertools import product


def _banker_draws(bt: int, p3: int | None) -> bool:
    if p3 is None:
        return bt <= 5
    if bt <= 2:
        return True
    if bt == 3:
        return p3 != 8
    if bt == 4:
        return 2 <= p3 <= 7
    if bt == 5:
        return 4 <= p3 <= 7
    if bt == 6:
        return p3 in (6, 7)
    return False


def baccarat(decks: int = 8) -> dict[str, F]:
    """Probability-tree enumeration with exact Fractions (sampling without replacement)."""
    start = tuple([16 * decks] + [4 * decks] * 9)

    @lru_cache(maxsize=None)
    def draw(shoe: tuple[int, ...]):
        n = sum(shoe)
        out = []
        for v, c in enumerate(shoe):
            if c:
                nxt = list(shoe)
                nxt[v] -= 1
                out.append((v, F(c, n), tuple(nxt)))
        return out

    res = {k: F(0) for k in ("banker", "player", "tie", "dragon7", "panda8")}

    def settle(p: F, pt: int, bt: int, pc: int, bc: int):
        if pt > bt:
            res["player"] += p
            if pc == 3 and pt == 8:
                res["panda8"] += p
        elif bt > pt:
            res["banker"] += p
            if bc == 3 and bt == 7:
                res["dragon7"] += p
        else:
            res["tie"] += p

    for p1, a, s1 in draw(start):
        for p2, b, s2 in draw(s1):
            for b1, c, s3 in draw(s2):
                for b2, d, s4 in draw(s3):
                    p = a * b * c * d
                    pt, bt = (p1 + p2) % 10, (b1 + b2) % 10
                    if pt >= 8 or bt >= 8:
                        settle(p, pt, bt, 2, 2)
                    elif pt <= 5:
                        for p3, e, s5 in draw(s4):
                            pf = (pt + p3) % 10
                            if _banker_draws(bt, p3):
                                for b3, f, _ in draw(s5):
                                    settle(p * e * f, pf, (bt + b3) % 10, 3, 3)
                            else:
                                settle(p * e, pf, bt, 3, 2)
                    elif _banker_draws(bt, None):
                        for b3, f, _ in draw(s4):
                            settle(p * f, pt, (bt + b3) % 10, 2, 3)
                    else:
                        settle(p, pt, bt, 2, 2)
    return res


def baccarat_edges(decks: int = 8) -> dict[str, F]:
    r = baccarat(decks)
    per, n = 4 * decks, 52 * decks
    pair = F(13 * per * (per - 1), n * (n - 1))
    return {
        "baccarat-8d-playerPair": -(pair * 11 - (1 - pair)),
        "baccarat-8d-banker": -(r["banker"] * F(19, 20) - r["player"]),
        "baccarat-8d-player": -(r["player"] - r["banker"]),
        "baccarat-8d-tie8": -(r["tie"] * 8 - (1 - r["tie"])),
        "baccarat-8d-tie9": -(r["tie"] * 9 - (1 - r["tie"])),
        "baccarat-8d-ezBanker": -((r["banker"] - r["dragon7"]) - r["player"]),
        "baccarat-8d-dragon7": -(r["dragon7"] * 40 - (1 - r["dragon7"])),
        "baccarat-8d-panda8": -(r["panda8"] * 25 - (1 - r["panda8"])),
    }


def roulette_edges() -> dict[str, F]:
    return {
        "roulette-eu-straight": -(F(1, 37) * 35 - F(36, 37)),
        "roulette-us-topline": -(F(5, 38) * 6 - F(33, 38)),
        "roulette-eu-even": F(1, 37),
        "roulette-us-even": F(2, 38),
        "roulette-3z-even": F(3, 39),
        "roulette-fr-partage": F(1, 2) * F(1, 37),
        # single imprisonment: zero (1/37) then lose-or-zero (19/37)
        "roulette-fr-prison": F(1, 37) * F(19, 37),
    }


def dice_edges() -> dict[str, F]:
    rolls = list(product(range(1, 7), repeat=3))
    small = sum(1 for r in rolls if len(set(r)) > 1 and 4 <= sum(r) <= 10)
    single_ev = sum(F(r.count(1)) if 1 in r else F(-1) for r in rolls) / 216
    ways = {s: 6 - abs(s - 7) for s in range(2, 13)}
    p_pass = F(8, 36) + sum(F(ways[pt], 36) * F(ways[pt], ways[pt] + 6) for pt in (4, 5, 6, 8, 9, 10))
    trip = sum(1 for r in rolls if len(set(r)) == 1)
    dp_win = sum(F(ways[pt], 36) * F(6, ways[pt] + 6) for pt in (4, 5, 6, 8, 9, 10)) + F(3, 36)
    dp_lose = sum(F(ways[pt], 36) * F(ways[pt], ways[pt] + 6) for pt in (4, 5, 6, 8, 9, 10)) + F(8, 36)
    return {
        "sicbo-anytriple30": -(F(trip, 216) * 30 - F(216 - trip, 216)),
        "fish-prawn-crab": -single_ev,
        "craps-dontpass": -(dp_win - dp_lose),
        "craps-any7": -(F(6, 36) * 4 - F(30, 36)),
        "sicbo-small": -(F(small, 216) - F(216 - small, 216)),
        "sicbo-single": -single_ev,
        "craps-pass": -(p_pass - (1 - p_pass)),
    }


def three_card_edges() -> dict[str, F]:
    from itertools import combinations
    cats = {"sf": 0, "trips": 0, "straight": 0, "flush": 0, "pair": 0, "high": 0}
    for hand in combinations(range(52), 3):
        rk = sorted(c % 13 for c in hand)
        fl = len({c // 13 for c in hand}) == 1
        tr = rk[0] == rk[2]
        pr = not tr and (rk[0] == rk[1] or rk[1] == rk[2])
        st = not pr and not tr and (rk[2] - rk[0] == 2 or rk == [0, 1, 12])
        key = "sf" if st and fl else "trips" if tr else "straight" if st else "flush" if fl else "pair" if pr else "high"
        cats[key] += 1
    out = {}
    for name, t in (("40-30-6-4-1", (40, 30, 6, 4, 1)), ("40-30-6-3-1", (40, 30, 6, 3, 1))):
        ev = F(sum(n * p for n, p in zip((cats["sf"], cats["trips"], cats["straight"], cats["flush"], cats["pair"]), t)) - cats["high"], 22100)
        out[f"tcp-pairplus-{name}"] = -ev
    return out


def big_six_edges() -> dict[str, F]:
    """Colorado / Maryland 54-section wheel: 23×$1, 15×$2, 8×$5, 4×$10, 2×$20, 1 joker, 1 logo."""
    wheel = {"1": (23, 1), "2": (15, 2), "5": (8, 5), "10": (4, 10), "20": (2, 20), "joker45": (1, 45)}
    out = {f"bigsix-co-{k}": -(F(n, 54) * pay - F(54 - n, 54)) for k, (n, pay) in wheel.items()}
    out["bigsix-alt-1"] = -(F(24, 54) - F(30, 54))   # third-party 24×$1 version
    return out


def report() -> dict[str, dict[str, str]]:
    allr = {**baccarat_edges(8), **roulette_edges(), **dice_edges(), **three_card_edges(), **big_six_edges()}
    return {k: {"exact": f"{v.numerator}/{v.denominator}", "pct": f"{float(v) * 100:.6f}"} for k, v in allr.items()}


if __name__ == "__main__":
    print(json.dumps(report(), ensure_ascii=False, indent=2))
