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
    return {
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
    return {
        "sicbo-small": -(F(small, 216) - F(216 - small, 216)),
        "sicbo-single": -single_ev,
        "craps-pass": -(p_pass - (1 - p_pass)),
    }


def report() -> dict[str, dict[str, str]]:
    allr = {**baccarat_edges(8), **roulette_edges(), **dice_edges()}
    return {k: {"exact": f"{v.numerator}/{v.denominator}", "pct": f"{float(v) * 100:.6f}"} for k, v in allr.items()}


if __name__ == "__main__":
    print(json.dumps(report(), ensure_ascii=False, indent=2))
