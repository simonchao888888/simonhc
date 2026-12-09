"""ODDS INSIGHT — 21 點無限副牌精確模型（Python Fraction 獨立實作）

規則版本（研究編號 blackjack-inf-s17 / blackjack-inf-h17）：
- 無限副牌（每張牌點數 A..9 機率 1/13，10/J/Q/K 合計 4/13，且與已發出的牌無關）
- 莊家 S17（軟 17 停牌）或 H17（軟 17 補牌）
- 天生 21 點（Blackjack）付 3:2；莊家明牌 A 或 10 時先偷看底牌（peek），莊家天生 21 點時只輸初始下注
- 任意兩張牌可加倍（加倍後只補一張）；可分牌一次（不可再分），分牌後可加倍（DAS）
- 分 A 後每手只補一張；分牌後的 A+10 視為 21 點，不是天生 21 點
- 不可投降、不買保險
玩家策略：每個決策點選擇期望值最高的行動（以精確分數比較），等同無限副牌下的最佳「總點數」策略。
輸出：每初始下注 1 單位的期望值、淨贏／淨輸／打平機率、標準差與平均總投入，皆為精確分數。
執行：python3 blackjack_inf.py > blackjack-inf.json
"""
from fractions import Fraction as F
from functools import lru_cache
import json, math, sys

CARDS = list(range(1, 11))
P = {c: F(4, 13) if c == 10 else F(1, 13) for c in CARDS}


def best_total(hard, ace):
    return hard + 10 if ace and hard + 10 <= 21 else hard


def dealer_dist(up, h17):
    """莊家最終結果分布（含天生 21 點，key: 17..21, 'bust', 'bj'）"""
    out = {}

    def go(hard, ace, n, p):
        t = best_total(hard, ace)
        soft = ace and hard + 10 <= 21
        if n == 2 and t == 21:
            out['bj'] = out.get('bj', 0) + p
            return
        if hard > 21:
            out['bust'] = out.get('bust', 0) + p
            return
        if t > 17 or (t == 17 and not (soft and h17)):
            out[t] = out.get(t, 0) + p
            return
        for c in CARDS:
            go(hard + c, ace or c == 1, n + 1, p * P[c])

    go(up, up == 1, 1, F(1))
    return out


def solve(h17, dbl=True, spl=True):
    rnd_ev = F(0)
    rnd_dist = {}  # 淨損益 -> 機率
    for up in CARDS:
        dd = dealer_dist(up, h17)
        pbj = dd.pop('bj', F(0))
        nobj = 1 - pbj
        cond = {k: v / nobj for k, v in dd.items()}  # 已知莊家不是天生 21 點
        finals = [17, 18, 19, 20, 21, 'bust']

        def vs(t, d):  # 玩家停在 t（t<=21）對莊家結果 d 的淨損益（每 1 單位）
            if d == 'bust':
                return 1
            return 1 if t > d else (0 if t == d else -1)

        @lru_cache(None)
        def ev_stand(t):
            return sum(cond[d] * vs(t, d) for d in finals)

        @lru_cache(None)
        def ev_hit_best(hard, ace):
            """已有兩張以上，只能停或要牌時的最佳期望值與行動"""
            if hard > 21:
                return F(-1), 'bust'
            t = best_total(hard, ace)
            s = ev_stand(t)
            if t == 21:
                return s, 'S'
            h = sum(P[c] * ev_hit_best(hard + c, ace or c == 1)[0] for c in CARDS)
            return (h, 'H') if h > s else (s, 'S')

        def ev_double(hard, ace):
            tot = F(0)
            for c in CARDS:
                h2, a2 = hard + c, ace or c == 1
                tot += P[c] * (F(-1) if h2 > 21 else ev_stand(best_total(h2, a2)))
            return 2 * tot

        def first_decision(hard, ace, can_double=True):
            opts = [('S', ev_stand(best_total(hard, ace)))]
            if best_total(hard, ace) < 21:
                opts.append(('H', ev_hit_best(hard, ace)[0]))
                if can_double and dbl:
                    opts.append(('D', ev_double(hard, ace)))
            return max(opts, key=lambda x: x[1])  # 平手時取先列出的行動（S > H > D）

        # ---- 依策略計算「玩家最終點數」分布：key = (total 或 'bust', 倍數) ----
        def final_dist_hit(hard, ace, p, acc, mult=1):
            if hard > 21:
                acc[('bust', mult)] = acc.get(('bust', mult), 0) + p
                return
            v, a = ev_hit_best(hard, ace)
            if a == 'S':
                k = (best_total(hard, ace), mult)
                acc[k] = acc.get(k, 0) + p
                return
            for c in CARDS:
                final_dist_hit(hard + c, ace or c == 1, p * P[c], acc, mult)

        def hand_dist(hard, ace, can_double=True):
            act, ev = first_decision(hard, ace, can_double)
            acc = {}
            if act == 'S':
                acc[(best_total(hard, ace), 1)] = F(1)
            elif act == 'H':
                for c in CARDS:
                    final_dist_hit(hard + c, ace or c == 1, P[c], acc)
            else:
                for c in CARDS:
                    h2, a2 = hard + c, ace or c == 1
                    k = ('bust', 2) if h2 > 21 else (best_total(h2, a2), 2)
                    acc[k] = acc.get(k, 0) + P[c]
            return act, ev, acc

        def net_given_d(dist, d):
            out = {}
            for (t, m), p in dist.items():
                n = -m if t == 'bust' else m * vs(t, d)
                out[n] = out.get(n, 0) + p
            return out

        def split_hand_dist(v):
            """分一張 v 後的單手（補一張；分 A 只補一張）"""
            acc = {}
            ev = F(0)
            for c in CARDS:
                hard, ace = v + c, v == 1 or c == 1
                if v == 1:
                    k = (best_total(hard, ace), 1)
                    acc[k] = acc.get(k, 0) + P[c]
                    ev += P[c] * ev_stand(best_total(hard, ace))
                else:
                    act, e, d = hand_dist(hard, ace, can_double=True)
                    ev += P[c] * e
                    for k, p in d.items():
                        acc[k] = acc.get(k, 0) + P[c] * p
            return ev, acc

        up_ev = F(0)
        up_dist = {}
        # 莊家天生 21 點（已偷看）
        p_player_bj = 2 * P[1] * P[10]
        add = lambda dist, k, p: dist.__setitem__(k, dist.get(k, 0) + p)
        add(up_dist, 0, pbj * p_player_bj)
        add(up_dist, -1, pbj * (1 - p_player_bj))
        up_ev += pbj * (1 - p_player_bj) * -1
        # 莊家不是天生 21 點
        for c1 in CARDS:
            for c2 in CARDS:
                p = nobj * P[c1] * P[c2]
                if {c1, c2} == {1, 10}:
                    add(up_dist, F(3, 2), p)
                    up_ev += p * F(3, 2)
                    continue
                hard, ace = c1 + c2, c1 == 1 or c2 == 1
                act, ev, d = hand_dist(hard, ace)
                if c1 == c2 and spl:
                    sev, sd = split_hand_dist(c1)
                    if 2 * sev > ev:  # 分牌
                        up_ev += p * 2 * sev
                        for dfin in finals:
                            one = net_given_d(sd, dfin)
                            for a, pa in one.items():
                                for b, pb in one.items():
                                    add(up_dist, a + b, p * cond[dfin] * pa * pb)
                        continue
                up_ev += p * ev
                for dfin in finals:
                    for n, pn in net_given_d(d, dfin).items():
                        add(up_dist, n, p * cond[dfin] * pn)
        rnd_ev += P[up] * up_ev
        for k, v in up_dist.items():
            add(rnd_dist, k, P[up] * v)
    assert sum(rnd_dist.values()) == 1, sum(rnd_dist.values())
    ev_check = sum(k * v for k, v in rnd_dist.items())
    assert ev_check == rnd_ev, (ev_check, rnd_ev)
    return rnd_ev, rnd_dist


def summary(h17):
    ev, dist = solve(h17)
    e2 = sum(F(k) ** 2 * v for k, v in dist.items())
    var = e2 - ev ** 2
    return {
        'ev': f'{ev.numerator}/{ev.denominator}',
        'house_edge': f'{(-ev).numerator}/{(-ev).denominator}',
        'house_edge_pct': f'{float(-ev) * 100:.6f}',
        'p_win': f'{float(sum(v for k, v in dist.items() if k > 0)):.12f}',
        'p_loss': f'{float(sum(v for k, v in dist.items() if k < 0)):.12f}',
        'p_push': f'{float(dist.get(0, 0)):.12f}',
        'sd': f'{math.sqrt(float(var)):.9f}',
        'net_distribution': {str(float(k)): f'{float(v):.12f}' for k, v in sorted(dist.items())},
    }


if __name__ == '__main__':
    out = {'model': 'infinite-deck, peek, 3:2, DAS, split once, split aces one card, no surrender',
           'blackjack-inf-s17': summary(False), 'blackjack-inf-h17': summary(True)}
    json.dump(out, sys.stdout, ensure_ascii=False, indent=2)
