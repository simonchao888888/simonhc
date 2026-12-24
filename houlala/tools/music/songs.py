"""80 首配樂的樂譜。和弦都用 C 大調／A 小調寫，再用 k 移調；標題與分類在 public/app/media.js 的 MUSIC_LIST（兩邊的 id、bpm 要一致）。"""
from parts import *
WHITE = {0, 2, 4, 5, 7, 9, 11}


def P(text, k=0, per=1): return [(((r + k) % 12, q), d) for (r, q), d in prog(text, per)]


RH = {  # 一小節的節奏：n 是疏密
    1: ['2 2', '3 1', '1.5 .5 2', '1 1 2', '4'], 2: ['1 1 1 1', '1.5 .5 1 1', '1 .5 .5 2', '.5 .5 1 2', '1.5 1.5 1', '1 1 1.5 .5'],
    3: ['.5 .5 .5 .5 1 1', '1 .5 .5 1 .5 .5', '.75 .75 .5 1 1', '.5 1 .5 1 1', '.5 .5 1 .5 .5 1', '1.5 .5 .5 .5 1'], 4: ['.5 .5 .5 .5 .5 .5 .5 .5', '.75 .75 .5 .5 .5 1', '.5 .25 .25 .5 .5 .5 .5 1', '.25 .25 .5 .5 .5 .5 .5 1']}


def tune(cs, seed, k=0, lo=67, hi=84, dens=2, rest=.0):
    """依和弦寫旋律：四小節一句，節奏照 a a' a b 重複，強拍落在和弦音，盡量走級進，句尾收在長音。傳回 [(拍, 長度, 音高)]"""
    R = np.random.default_rng(seed); end = cs[-1][0] + cs[-1][1]; st = cs[0][0]; bars = int(round((end - st) / 4)); a, b2, c = (RH[dens][R.integers(len(RH[dens]))] for _ in range(3)); fin = '1 3' if dens < 3 else '.5 .5 3'; form = [a, b2, a, c, a, b2, c, fin]
    notes = []
    for i in range(bars):
        t = st + i * 4; f = form[i % 8] if bars >= 8 else [a, b2, a, fin][i % 4]
        for j, d in enumerate(map(float, f.split())): notes.append((t, d, i, j)); t += d
    arch = [.35, .5, .45, .6, .55, .85, .7, .35]; jit = R.normal(0, .09, (3, 9)); pcs = {(x + k) % 12 for x in WHITE}; cand = [p for p in range(lo, hi + 1)]
    cost = np.full((len(notes), len(cand)), 1e9); back = np.zeros((len(notes), len(cand)), int); at = lambda t: next(x for x in cs if x[0] <= t + 1e-6 < x[0] + x[1])
    for i, (t, d, bar, j) in enumerate(notes):
        _, _, r, q = at(t); ct = {(r + x) % 12 for x in q}; ok = ct | {p for p in pcs if not any((p - c) % 12 in (1, 11) and c not in pcs for c in ct)}; strong = (t - st) % 2 < .01 or d >= 1.5; tgt = lo + (hi - lo) * float(np.clip(arch[bar % 8] + jit[[0, 1, 0, 2, 0, 1, 2, 1][bar % 8]][min(j, 8)] * 1.6, .1, .95)); last = i == len(notes) - 1
        for n, p in enumerate(cand):
            if p % 12 not in ok: continue
            c = abs(p - tgt) * .22 + (0 if p % 12 in ct else 6 if strong else 1.1) + (1.2 if strong and p % 12 in ct and any((p - 1 - x) % 12 == 0 for x in ct) else 0) + (3 if last and p % 12 != (r % 12) and (p - r) % 12 not in (3, 4, 7) else 0)
            if i == 0: cost[i, n] = c; continue
            dd = np.abs(np.array(cand) - p); lp = np.where(dd == 0, 1.5, np.where(dd <= 2, 0, np.where(dd <= 5, .9, np.where(dd <= 7, 1.9, np.where(dd == 12, 3, 5 + dd * .3))))); q2 = cost[i - 1] + lp; m = int(np.argmin(q2)); cost[i, n] = q2[m] + c; back[i, n] = m
    n = int(np.argmin(cost[-1])); out = []
    for i in range(len(notes) - 1, -1, -1): out.append((notes[i][0], notes[i][1], cand[n])); n = back[i, n]
    return out[::-1]


def sing(s, tr, line, vel=84, oct=0, gate=1.02, expr=False, dur=None):
    for b, d, p in line:
        s.add(tr, b, dur or d * gate, p + 12 * oct, vel * (1.07 if b % 4 < .01 else .97))
        if expr: phr(s, tr, b, d)


def phr(s, tr, b, d):  # 弓的力道與抖音
    if d >= 1:
        for i in range(int(d * 6) + 1): u = i / (d * 6); s.tr[tr]['cc'] += [(b + i / 6 * .97, 11, 88 + 36 * np.sin(np.pi * min(1, .15 + u * .78))), (b + i / 6 * .97, 1, 0 if u * d < .35 else min(56, (u * d - .35) * 90))]
    else: s.tr[tr]['cc'] += [(b, 11, 110), (b, 1, 6)]


def vsing(s, line, vel=92, oct=0): sing(s, 'vln', line, vel, oct, 1.05, True); sing(s, 'vln2', line, vel * .9, oct, 1.05, True)
def esing(s, bus, line, oct=0, hi=8000, voices=5, kind='saw', det=.1):
    for b, d, p in line: s.put(bus, b, supersaw(p + 12 * oct, d * s.spb * .92, s.rng, voices, det, 700, hi, .008, .5, .8, .12, .5, .6) if kind == 'saw' else pluck(p + 12 * oct, s.rng, .36, hi) if kind == 'pluck' else np.repeat(fmbell(p + 12 * oct, 1.)[None], 2, 0))


def bars_of(bpm): return max(8, min(24, int(bpm / 32 + .5) * 4))
S = {}
def song(id, bpm):
    def w(f): S[id] = (bpm, f); return f
    return w
def sec(s, ch, a, b): return fill(ch, (b - a) * 4, a * 4)  # 第 a～b 小節
SOFTKIT = {'k': 'x.....o.x.......', 's': '....o.......o...', 'h': 'x.o.x.o.x.o.x.o.'}
POPK = {'k': 'x.....x.x.......', 's': '....x.......x...', 'h': 'x.o.x.o.x.o.x.o.'}


# ---------------- 樂團風格的共用編制 ----------------
def pop(k, ch, ch2=None, lead=78, llev=-22, gtr_=25, pat='D.DU.UDU', kit=POPK, bpat='r.r.r.ra', dens=3, seed=1, lo=74, hi=88, keys=0, kp='x..x..x.', claps=True, uke=False, strs=False, dr=-19.5):
    def f(s):
        n = s.bars; h = n // 2; A = sec(s, P(ch, k), 0, h); B = sec(s, P(ch2 or ch, k), h, n)
        s.track('g', gtr_, -20, -.45, .12, F); s.track('g2', gtr_, -23, .5, .14, M); s.track('pno', keys, -23, .15, .18, F); s.track('b', 33, -17.5, 0, .02, F, fx=warm); s.track('d', 0, dr, 0, .08, F, drum=True)
        for tr in ('g', 'g2'): strum(s, tr, A + B, pat, vel=76, lo=52 if uke else 40)
        comp(s, 'pno', A + B, kp, 64, 74, 4); bass(s, 'b', A + B, bpat); K = dict(kit); drums(s, 'd', 0, h, K); drums(s, 'd', h * 4, n - h, {**K, 'R': 'x...x...x...x...'} if not uke else K)
        if claps: drums(s, 'd', h * 4, n - h, {'c': '....x.......x...'}, 84, False, False)
        s.track('ld', lead, llev, .1, .25, F); L = tune(sec(s, P(ch, k), 0, h), seed, k, lo, hi, dens); L2 = tune(B, seed + (1 if ch2 else 0), k, lo, hi, dens); sing(s, 'ld', L, 82); sing(s, 'ld', L2, 88)
        s.track('gl', 9, -30, -.3, .3, F); sing(s, 'gl', L2, 66, 1 if hi < 84 else 0)
        if strs:
            for t in strings(s, -25): pad(s, t, B, 67, 70)
    return f


def ballad(k, ch, ch2=None, seed=1, lead=None, dens=1, keys=0, pat=(0, 2, 3, 4, 5, 4, 3, 2), light=False, strs=True, lo=70, hi=84, harp=False, gtr_=False):
    def f(s):
        n = s.bars; h = n // 2; A = sec(s, P(ch, k), 0, h); B = sec(s, P(ch2 or ch, k), h, n); s.track('p', keys, -18, 0, .3, M if keys == 0 else F, fx=warm)
        if gtr_: s.track('g', 24, -19, -.3, .22, F); pick(s, 'g', A + B, pat, vel=74)
        else: pick(s, 'p', A + B, pat, vel=64, lo=43, hold=2.6)
        if gtr_: pad(s, 'p', A + B, 62, 50)
        L, L2 = tune(A, seed, k, lo, hi, dens), tune(B, seed + 7, k, lo, hi, min(3, dens + 1)); s.track('ld', lead or 0, -19.5 if lead else -18.5, .12, .34, F, expr=bool(lead)); sing(s, 'ld', L, 78, expr=bool(lead)); sing(s, 'ld', L2, 86, expr=bool(lead))
        if strs:
            for t in strings(s, -24, .45): pad(s, t, B, 62, 68, swell=True); pad(s, t, A[len(A) // 2:], 60, 50, n=3)
            s.track('vc', 42, -23, -.1, .35, F, expr=True); [(s.add('vc', b, d, near(r, 36), 76), phr(s, 'vc', b, d)) for b, d, r, q in B]
        s.track('b', 32 if light else 33, -21, 0, .05, F); bass(s, 'b', B if not light else A + B, 'r-----f-' if not light else 'r---f---', vel=74)
        if light: s.track('d', 40, -25, 0, .15, F, drum=True); drums(s, 'd', 0, n, {'k': 'x.......o.......', 's': '....o.......o...', 'h': '..o...o...o...o.'}, 80, False, False)
        if harp: s.track('h', 46, -25, .4, .4, F); arp(s, 'h', B, (0, 1, 2, 3, 4, 3, 2, 1), .5, 72, 60, 5, 2)
    return f


def lofi(k, ch, seed=1, keys=4, pat='x-----o-..o-----', bp='r-----f-r---o-a-', kit=None, lead=11, dens=2, rain=False, gtr_=False, half=False):
    def f(s):
        n = s.bars; s.swing = .2; s.bright = False; A = sec(s, P(ch, k), 0, n); h = n // 2; s.track('ep', keys, -17, -.08, .2, F, fx=tape); comp(s, 'ep', A, pat, 60, 66, 4, .25, 1.); s.track('b', 32, -17.5, 0, .02, F, fx=lambda x: filt(x, 'low', 900)); bass(s, 'b', A, bp, .25, 82)
        s.track('d', 0, -18.5, 0, .06, F, drum=True, fx=lambda x: filt(np.tanh(x * 3), 'low', 5200)); drums(s, 'd', 0, n, kit or {'k': 'x......o..x.....', 's': '....x.......x..g', 'h': 'x.o.x.o.x.o.x.oo'}, 84, False, False)
        s.track('ld', lead, -24, .25, .35, F, fx=tape); L = tune(A[:len(A) // 2], seed, k, 67, 81, dens); sing(s, 'ld', [x for x in L if x[0] % 16 < 10], 66); sing(s, 'ld', [(b + h * 4, d, p) for b, d, p in L if b % 16 >= 4], 72)
        if gtr_: s.track('g', 26, -24, -.45, .25, F, fx=tape); arp(s, 'g', A, (0, 2, 1, 3), .5, 62, 58, 4, 1.4)
        r = np.random.default_rng(seed); t = s.n; v = s.bus(-41, rev=0); c = np.zeros(t); c[r.integers(0, t, int(t / SR * 11))] = r.uniform(-1, 1, int(t / SR * 11)); v['x'] += filt(c, 'band', (900, 5200)) * 9 + filt(r.normal(size=(2, t)), 'band', (400, 5000 if rain else 2200)) * (.9 if rain else .28)
    return f


def quirky(k, ch, ch2=None, seed=1, lead=12, lead2=71, dens=3, bpat='r...f...', tone=45, kit=None, swing=0, k2=13):
    def f(s):
        n = s.bars; h = n // 2; s.swing = swing; A, B = sec(s, P(ch, k), 0, h), sec(s, P(ch2 or ch, k), h, n); s.track('pz', tone, -18, -.3, .22, F); comp(s, 'pz', A + B, '..x...x.' if bpat[0] == 'r' else 'x.x.x.x.', 64, 80, 3, .5, .4); s.track('pb', 45, -18.5, .15, .2, M); bass(s, 'pb', A + B, bpat, .5, 92, 36, .5); s.track('bn', 70, -22, .1, .15, F); bass(s, 'bn', B, bpat, .5, 82, 36, .35)
        L, L2 = tune(A, seed, k, 72, 86, dens), tune(B, seed, k, 72, 86, dens); s.track('ld', lead, -18.5, .15, .22, F); sing(s, 'ld', L, 88, 0, .8); s.track('l2', lead2, -19.5, -.1, .22, F); sing(s, 'l2', L2, 84, 0, .7); s.track('x', k2, -25, .35, .25, F); sing(s, 'x', L2, 72, 0 if k2 == 13 else 1, .5)
        s.track('d', 0, -24.5, 0, .14, F, drum=True); K = kit or {'b': 'x...x...x...x...', 'x': '..x...x...x...xx', 'k': 'x.......x.......'}; drums(s, 'd', 0, h, K, 78, False, False); drums(s, 'd', h * 4, n - h, {**K, 's': '....o.......o..g'}, 80, True, False)
    return f


def cine(k, ch, ch2=None, seed=1, ost=(0, 2, 1, 2, 3, 2, 1, 2), step=.5, perc=True, brass=True, lead=60, choir=False, piano=False, big=1., dens=1):
    def f(s):
        n = s.bars; h = n // 2; A, B = sec(s, P(ch, k), 0, h), sec(s, P(ch2 or ch, k), h, n); s.track('os', 48, -20, -.3, .25, F, expr=True); s.track('os2', 45, -23, .3, .25, F); arp(s, 'os', A + B, ost, step, 62, 88, 4, .6); arp(s, 'os2', A + B, ost, step, 62, 82, 4, .5)
        for t in strings(s, -19.5, .4): pad(s, t, A, 57, 62, swell=True); pad(s, t, B, 65, 92, swell=True)
        s.track('cb', 43, -20, 0, .25, F); s.track('vc', 42, -20.5, -.15, .25, F); [(s.add('cb', b, d, near(r, 28), 88), s.add('vc', b, d, near(r, 40), 84)) for b, d, r, q in A + B]
        L, L2 = tune(A, seed, k, 62, 76, dens), tune(B, seed, k, 65, 79, dens); s.track('ld', lead, -20, .1, .4, F, expr=True); sing(s, 'ld', L[len(L) // 2:], 78, expr=True); sing(s, 'ld', L2, 96, expr=True)
        if brass: s.track('hn', 60, -20.5, .2, .35, F); s.track('tb', 57, -22, -.2, .3, F); pad(s, 'hn', B, 57, 92, n=3); pad(s, 'tb', B, 48, 84, n=2); s.track('v8', 48, -21.5, 0, .4, M); sing(s, 'v8', L2, 92, 1)
        if choir: s.track('ch', 52, -23, 0, .5, F); pad(s, 'ch', B, 67, 84)
        if piano: s.track('p', 0, -20, 0, .35, M); pick(s, 'p', A + B, (0, 2, 3, 4, 3, 2, 3, 4), .5, 66, 43, 2.5)
        if perc:
            s.track('tk', 116, -18.5, 0, .3, F); s.track('tm', 47, -21, .1, .3, F); s.track('d', 48, -24, 0, .3, F, drum=True)
            for b in range(n):
                pt = ((0, 1.), (1.5, .7), (2, .85), (3, .7), (3.5, .75)) if b >= h else ((0, .8), (2.5, .5))
                for t, v in pt: s.add('tk', b * 4 + t, 1, 45 if t in (0, 2) else 50, 112 * v * big)
            for b, d, r, q in B: s.add('tm', b, d * .5, near(r, 36), 96)
            s.add('d', h * 4, 3, 49, 110); [s.add('tm', h * 4 - 2 + i / 4, .3, near(B[0][2], 36), 50 + i * 7) for i in range(8)]
    return f


def rock(k, ch, ch2=None, seed=1, pat='xxxxxxxx', kit=None, dist=30, lead=True, dens=3, kitp=16, half2=False, org=False, clean=False, lo=40, bpat='rrrrrrrr', riff=None, dr=-17.5, pno=False):
    def f(s):
        n = s.bars; h = n // 2; A, B = sec(s, P(ch, k), 0, h), sec(s, P(ch2 or ch, k), h, n)
        for nm, sf, pan in (('gL', F, -.8), ('gR', M, .8)): s.track(nm, dist, -18.5, pan, .06, sf, fx=amp)
        def chug(cs, pt, mute):
            for b, d, r, q in cs:
                a = near(r, lo); N = int(d * 2); j = 0
                while j < N:
                    c = pt[int(round(b * 2 + j)) % len(pt)]; e = j + 1
                    while e < N and pt[int(round(b * 2 + e)) % len(pt)] == '-': e += 1
                    if c != '.':
                        for nm in ('gL', 'gR'):
                            for x in ((a, a + 7) if mute and c == 'o' else (a, a + 7, a + 12)): s.add(nm, b + j / 2, (e - j) / 2 * (.5 if c == 'o' else .97), x, 104 if c == 'x' else 84)
                    j = e
        if riff:
            for i in range(h):
                for nm in ('gL', 'gR'): melody(s, nm, riff, i * 4, 40 + (k + 5) % 12, (0, 3, 5, 6, 7, 10, 12), 104, .9)
        elif clean:
            s.track('cl', 27, -19, -.2, .28, F); pick(s, 'cl', A, vel=80)
        else: chug(A, pat.replace('x', 'o') if pat == 'xxxxxxxx' else pat, True)
        chug(B, 'x---x---' if half2 else pat, False); s.track('b', 34, -17, 0, .02, F, fx=lambda x: filt(np.tanh(x * 4), 'low', 3200))
        if riff: [melody(s, 'b', riff, i * 4, 28 + (k + 5) % 12, (0, 3, 5, 6, 7, 10, 12), 104, .9) for i in range(h)]; bass(s, 'b', B, bpat, .5, 104)
        else: bass(s, 'b', A if not clean else A[len(A) // 2:], bpat, .5, 98); bass(s, 'b', B, bpat, .5, 106)
        s.track('d', kitp, dr, 0, .1, F, drum=True); K = kit or {'k': 'x.....x.x.x.....', 's': '....x.......x...', 'h': 'x.x.x.x.x.x.x.x.'}
        if clean: drums(s, 'd', 0, h, {'k': 'x.......x.......', 'x': '....x.......x...', 'h': 'x.o.x.o.x.o.x.o.'}, 88, False)
        else: drums(s, 'd', 0, h, K, 108)
        K2 = dict(K); K2['C' if half2 else 'R'] = 'x.......x.......' if half2 else 'x...x...x...x...'; K2['h'] = '................'; K2['o'] = 'x...x...x...x...'; drums(s, 'd', h * 4, n - h, K2, 114)
        if lead: s.track('ld', 29, -19, .12, .24, F, expr=True, fx=lambda x: filt(np.tanh(x / (np.sqrt((x ** 2).mean()) * 4 + 1e-9)), 'low', 5200)); sing(s, 'ld', tune(B, seed, k, 67, 84, dens), 98, expr=True)
        if org: s.track('or', 18, -23, .2, .15, F); pad(s, 'or', A + B, 64, 82)
        if pno: s.track('pn', 1, -21, .25, .12, F); comp(s, 'pn', A + B, 'xxxxxxxx', 69, 84, 3)
    return f


# ---------------- 電音 ----------------
def edm(k, ch, seed=1, stab='x..x..x.x..x..x.', kk='house', bpat='..x-..x-..x-..x-', kick_='x...x...x...x...', clp='....x.......x...', hats='..x...x...x...x.', hh='', lead='saw', dens=3, arp_=(0, 1, 2, 3), hi=9500, intro=4, bl=33, bkind='sub', dk=.75, wob=0, pno=False, lo=72, hi_=88, vox=False, sn='', lvl=-18.5, arpb=False, det=.17):
    def f(s):
        n = s.bars; A = sec(s, P(ch, k), 0, n); i4 = intro * 4; bp = bpat.replace('x', 'r'); D = EDrum(s, kk); pd = s.bus(-23.5, rev=.35, duck=dk * .7); epad(s, pd, A); ar = s.bus(-24.5, rev=.3, duck=dk * .5); earp(s, ar, A, arp_, .25, 72, 4, rise=(900, 7000) if intro else None, hi=5200, total=i4 or 1, bell=arpb)
        C = [x for x in A if x[0] >= i4]
        if intro: esing(s, s.bus(-21.5, rev=.35, duck=.2), tune([x for x in A if x[0] < i4], seed, k, lo - 5, hi_ - 5, max(2, dens - 1)), kind='pluck', hi=5200); D.play(0, intro - 1, c='................', h=hats, cr=False); D.build((intro - 1) * 4, 1)
        s2 = s.bus(lvl, rev=.16, duck=dk); estab(s, s2, C, stab, 65, hi=hi, det=det); bs = s.bus(-16.5, rev=0, duck=dk if bpat[0] != 'x' else dk * .9); ebass(s, bs, C, bp, lo=bl, kind=bkind, wob=wob)
        if pno: s.track('pn', 1, -19, 0, .16, F, duck=dk * .5); comp(s, 'pn', C if intro else A, stab, 66, 100, 4, .25)
        if lead: esing(s, s.bus(-19.5, rev=.28, duck=.35), tune(C, seed, k, lo, hi_, dens), kind=lead)
        b = intro
        while b < n: D.play(b * 4, min(4, n - b), kick_, clp, hats, hh if b > intro or not intro else '', sn); b += 4
        if vox: s.track('cho', 53, -23, 0, .35, F, duck=.4); pad(s, 'cho', C, 69, 84)
    return f


# ================= 原有 50 首（同名重錄） =================
song('upbeat', 118)(pop(0, 'C G Am F', 'F G C Am F G C G', seed=11))
song('sunny', 112)(pop(7, 'C F C G', 'Am F C G', lead=73, gtr_=24, uke=True, pat='D.DU.UDU', seed=21, kit=SOFTKIT, dens=2, lo=76, hi=90))
song('soda', 124)(edm(2, 'F G Em Am', seed=5, pno=True, stab='x..x..x...x.x...', bpat='..x...x...x...x.', lead='pluck', intro=0, hi=7000))
@song('stroll', 100)
def _(s):
    s.swing = .3; pop(5, 'C Am Dm7 G7', 'C A7 Dm7 G7', lead=71, gtr_=26, pat='..D...D.', bpat='r.f.r.a.', kit={'k': 'x.......x.......', 'x': '....x.......x...', 'r': 'x...x.x.x...x.x.'}, seed=31, dens=2, lo=65, hi=80, keys=0, kp='..x...x.', claps=False, dr=-22)(s)
song('bike', 128)(pop(9, 'C F Am G', 'F C G Am', seed=41, dens=3, lead=78, pat='D.DUDUDU'))
song('picnic', 108)(pop(4, 'C G F G', 'Am G F G', seed=52, uke=True, gtr_=24, lead=13, kit=SOFTKIT, bpat='r...f...', keys=12, kp='x.x..x.x', dens=3))
song('chill', 88)(ballad(0, 'CM7 G Am7 F', 'F G Em7 Am7', seed=61, gtr_=True, lead=73, light=True, lo=72, hi=86))
song('home', 80)(ballad(2, 'Am F C G', 'F G Am C', seed=71, light=False, lead=42, lo=53, hi=69))
song('letter', 72)(ballad(5, 'F G Em Am', seed=81, dens=2, lead=None))
song('morning', 92)(ballad(7, 'CM7 Am7 FM7 G', seed=91, gtr_=True, lead=11, light=True, strs=False, dens=2))
song('family', 96)(pop(0, 'C Am F G', 'F Em Dm G', seed=101, lead=73, kit=SOFTKIT, strs=True, claps=False, pat='D...D.DU', dens=2, dr=-23))
song('edm', 126)(edm(0, 'Am F C G', seed=7, stab='x..x..x...x..x..'))
song('party', 124)(edm(2, 'C G Am F', seed=17, pno=True, lead='saw', dens=3, stab='x..x..x.x..x..x.'))
song('drop', 128)(edm(7, 'Am F C G', seed=27, kk='big', stab='x--x--x--x--x-x-', bpat='x-xxx-xxx-xxx-xx', bkind='saw', dens=2, hh='xxxxxxxxxxxxxxxx'))
song('house', 122)(edm(8, 'Am9 Dm9 Em7 FM7', seed=37, pno=True, stab='..x..x....x..x..', lead=None, intro=0, bpat='x..x..x...x..xx.', hh='o.o.o.o.o.o.o.o.', hi=3200, lvl=-24))
song('rave', 130)(edm(10, 'Am Am F G', seed=47, bkind='saw', bpat='.xxx.xxx.xxx.xxx', dens=4, stab='x.x..x.x..x.x.x.', hh='x.xxx.xxx.xxx.xx'))
song('dance', 100)(edm(3, 'Am F C G', seed=57, clp='...x..x....x..x.', stab='...x..x....x..x.', bpat='x--x--x-x--x--x-', intro=0, lead='pluck', hats='..g...g...g...g.', dens=3, dk=.4, hi=5000))
song('lofi', 80)(lofi(0, 'FM7 Em7 Dm9 CM7', 3))
song('study', 76)(lofi(3, 'Dm9 G7 CM7 Am7', 13, lead=73))
song('rain', 72)(lofi(8, 'FM7 G Em7 Am7', 23, keys=0, lead=0, rain=True))
song('desk', 84)(lofi(10, 'Am7 FM7 CM7 Em7', 33, gtr_=True, kit={'k': 'x..o......x.....', 's': '....x.......x...', 'h': 'x.x.x.xxx.x.x.x.'}))
song('tape', 78)(lofi(5, 'CM7 A7 Dm9 G7', 43, keys=5, lead=66, dens=1))
song('epic', 90)(cine(5, 'Am F C G', 'Am F Dm E', seed=3, choir=True, step=.25, ost=(0, 2, 3, 2)))
song('hope', 84)(cine(0, 'F G Am C', 'F C G Am', seed=13, piano=True, perc=False, lead=68))
song('journey', 96)(cine(10, 'Am G F C', 'F G Am C', seed=23, lead=73, big=.85))
song('hero', 100)(cine(8, 'Am F G Am', 'Dm F C G', seed=33, lead=56, step=.25, ost=(0, 1, 2, 1), dens=2))
song('dawn', 70)(cine(9, 'C F Am G', 'F C Dm G', seed=43, perc=False, brass=False, lead=40, piano=True, choir=True))
song('cute', 116)(quirky(0, 'C F C G', 'F C D7 G', 5, lead2=73))
song('funny', 112)(quirky(5, 'C A7 D7 G7', 'F C D7 G7', 15, lead=71, lead2=56, swing=.33))
song('oops', 104)(quirky(3, 'Am E Am E', 'Dm Am E Am', 25, lead=12, lead2=71, dens=3))
song('boing', 124)(quirky(2, 'C G F G', 'C F G C', 35, lead=13, lead2=75, dens=4))
song('toy', 98)(quirky(9, 'C Em F G', 'F G C Am', 45, lead=10, lead2=8, dens=3, kit={'x': '....x.......x...'}, k2=9))
song('runway', 120)(edm(5, 'Am Am Dm F', seed=67, intro=0, lead=None, bkind='saw', bpat='x..x..x.x..x.xx.', stab='x.......x..x....', hh='xoxoxoxoxoxoxoxo', hi=5200))
@song('vogue', 116)
def _(s):
    edm(7, 'Am9 Dm9 FM7 Em7', seed=77, intro=0, lead=None, stab='..x.....x..x....', bpat='x..x..o..x.x..o.', hi=3600, lvl=-24, hh='x.xxx.xxx.xxx.xx')(s); s.track('g', 28, -21, .4, .12, F); comp(s, 'g', sec(s, P('Am9 Dm9 FM7 Em7', 7), 0, s.bars), '.x.xx.x..x.xx.xx', 67, 92, 3, .25, .4); s.track('sx', 65, -20, .1, .3, F, expr=True); sing(s, 'sx', tune(sec(s, P('Am9 Dm9 FM7 Em7', 7), s.bars // 2, s.bars), 78, 7, 65, 80, 3), 90, expr=True)
def funk(k, ch, seed, sax=False, br=True, keys=4):
    def f(s):
        n = s.bars; h = n // 2; A = sec(s, P(ch, k), 0, n); s.track('ep', keys, -19, -.15, .16, F); comp(s, 'ep', A, 'x-----x-..x---x-', 64, 80, 4, .25); s.track('g', 27, -21.5, .55, .1, F); comp(s, 'g', A, '..xx..x...xx.xx.', 68, 90, 3, .25, .45); s.track('b', 36, -16.5, 0, .02, F, fx=warm); bass(s, 'b', A, 'r..rr.o..r.f.oa.', .25, 98)
        s.track('d', 8, -17.5, 0, .08, F, drum=True); drums(s, 'd', 0, h, {'k': 'x..x..x...x.....', 's': '....x..g.g..x..g', 'h': 'x.xxx.xxx.xxx.xx'}, 98); drums(s, 'd', h * 4, n - h, {'k': 'x..x..x...x.....', 's': '....x..g.g..x..g', 'c': '....x.......x...', 'h': 'x.xxx.xxx.xxx.xx', 'b': '..x...x...x...x.'}, 102)
        L = tune(A[:len(A) // 2], seed, k, 69, 84, 3); s.track('ld', 65 if sax else 73, -20, .1, .28, F, expr=True); sing(s, 'ld', L, 86, expr=True); e = s.bus(-21, rev=.3); esing(s, e, [(b + h * 4, d, p) for b, d, p in L], hi=5200, voices=3)
        for t in strings(s, -25): pad(s, t, A[len(A) // 2:], 72, 76)
        if br:
            s.track('br', 61, -21, -.1, .18, F)
            for b in range(3, n, 4): [(s.add('br', b * 4 + t, d, x, 104)) for t, d in ((2, .3), (2.75, .3), (3.5, .45)) for x in voice(*A[min(len(A) - 1, int(b * len(A) / n))][2:], 67, None, 4)]
    return f
song('citypop', 108)(funk(0, 'FM7 G Em7 Am7', 9, True))
@song('tipsy', 92)
def _(s):
    s.swing = .3; A = sec(s, P('Dm9 G7 CM7 A7', 7), 0, s.bars); s.track('p', 0, -18, -.15, .2, M); comp(s, 'p', A, 'x--x..o-', 62, 68, 4); s.track('b', 32, -17, 0, .06, F); bass(s, 'b', A, 'r-t-f-a-', .5, 90); s.track('d', 40, -21, 0, .15, F, drum=True); drums(s, 'd', 0, s.bars, {'r': 'x...x.o.x...x.o.', 'p': '....x.......x...', 's': '......g.......g.'}, 90, False, False); s.track('sx', 66, -18, .15, .32, F, expr=True); sing(s, 'sx', [x for x in tune(A, 19, 7, 58, 75, 3) if x[0] % 16 < 13], 84, expr=True); s.track('v', 11, -24, .4, .3, F); comp(s, 'v', A[len(A) // 2:], '..x...x-', 70, 66, 3)
song('tech', 120)(edm(0, 'Am9 FM7 C G', seed=87, intro=0, lead=None, stab='x...............', bpat='x..x..x...x.....', clp='........x.......', arp_=(0, 2, 1, 3, 2, 4, 3, 1), hh='o.o.o.o.o.o.ooxo', hi=4200, lvl=-26, arpb=True))
song('data', 128)(edm(5, 'Am Am F Em', seed=97, intro=0, lead='pluck', stab='x..x..x..x..x...', bpat='.xxx.xxx.xxx.xxx', bkind='saw', arp_=(0, 1, 2, 3, 4, 3, 2, 1), dens=2, hi=4800))
song('pulse', 110)(edm(8, 'Am F G Em', seed=107, intro=0, lead='pluck', kk='soft', clp='........x.......', bpat='x.x.x.x.x.x.x.x.', bkind='saw', stab='x---------------', dens=2, hi=3600, lvl=-24))
song('cyber', 100)(edm(3, 'Am Am F E', seed=117, intro=0, kk='808', kick_='x.....x...x.....', clp='........x.......', hats='................', hh='x.x.x.xxx.x.xxxx', bpat='x-----x-..x-----', bkind='reese', stab='x...........x...', lead='pluck', dens=2, dk=.35, bl=28))
song('heart', 88)(ballad(2, 'FM7 G Em7 Am7', seed=111, keys=4, light=True, lead=None, dens=2, harp=True))
song('slow', 76)(ballad(5, 'C Am F G', 'F Em Dm G', seed=121, lead=66, light=True, lo=58, hi=74, dens=1))
song('sweet', 100)(pop(9, 'FM7 G C Am', seed=131, uke=True, gtr_=24, lead=11, kit=SOFTKIT, claps=False, dens=2, bpat='r...f.r.', dr=-23))
song('stars', 68)(ballad(4, 'CM7 Em7 FM7 G', seed=141, keys=0, harp=True, lead=9, dens=1, lo=76, hi=90))
@song('mystery', 96)
def _(s):
    A = sec(s, P('Am Am F E', 5), 0, s.bars); h = s.bars // 2; s.track('pz', 45, -18, -.3, .3, F); arp(s, 'pz', A, (0, 2, 1, 3, 2, 1), .5, 58, 84, 4, .5); s.track('cb', 32, -18, 0, .1, F); bass(s, 'cb', A, 'r..f..r.', .5, 88); s.track('cl', 71, -20, .2, .4, F, expr=True); sing(s, 'cl', tune(A, 29, 5, 58, 74, 2), 78, expr=True); [pad(s, t, A[len(A) // 2:], 60, 70, swell=True) for t in strings(s, -23)]; s.track('d', 40, -24, 0, .25, F, drum=True); drums(s, 'd', 0, s.bars, {'r': 'x...x.x.x...x.x.', 'x': '......x.......x.', 'k': 'x.......x.......'}, 84, False, False); s.track('ce', 8, -26, .4, .45, F); arp(s, 'ce', A[len(A) // 2:], (3, 2, 1, 0), .5, 78, 64, 4, 1)
song('tense', 120)(cine(7, 'Am Am F E', 'Am Bb Am E', seed=53, step=.25, ost=(0, 0, 1, 0, 2, 0, 1, 0), lead=42, brass=True))
song('shadow', 80)(cine(10, 'Am F Dm E', seed=63, step=.5, lead=68, choir=True, brass=False, big=.8, piano=True))
song('sport', 140)(rock(7, 'Am F C G', 'F G Am C', seed=12, org=True))
song('sprint', 150)(rock(5, 'Am G F G', 'Am C G F', seed=22, kit={'k': 'x...x...x...x...', 's': '..x...x...x...x.', 'h': 'x.x.x.x.x.x.x.x.'}, dens=4))
@song('victory', 132)
def _(s):
    rock(0, 'C G Am F', 'F G C Am', seed=32, lead=False, pat='x--x--x-', dr=-18.5)(s); A = sec(s, P('C G Am F'), 0, s.bars // 2); B = sec(s, P('F G C Am'), s.bars // 2, s.bars); s.track('br', 61, -18, 0, .22, F); s.track('tp', 56, -19, .15, .25, F, expr=True); sing(s, 'br', tune(A, 32, 0, 62, 76, 3), 98); L = tune(B, 32, 0, 67, 82, 3); sing(s, 'tp', L, 104, expr=True); pad(s, 'br', B, 62, 92, n=3); [pad(s, t, B, 70, 86) for t in strings(s, -23)]


# ================= 小提琴 10 首 =================
def vio(k, ch, ch2, a, b, kind='ballad', oct=0, seed=1, lev=-15):
    """a、b：手寫的小提琴旋律（C 大調音名級數；6 是 A 小調主音），寫幾小節就重複幾次"""
    def f(s):
        n = s.bars; h = n // 2; A, B = sec(s, P(ch, k), 0, h), sec(s, P(ch2, k), h, n); violin(s, lev); key = 60 + (k if k < 7 else k - 12) + 12 * oct
        for t, st, m in ((a, 0, h), (b, h * 4, n - h)):
            L = beats_of(t); q = st
            while q < st + m * 4 - .01: solo(s, t, q, key, MAJ, 92 if st == 0 else 102); q += L
        if kind in ('ballad', 'pop'): s.track('p', 0, -19, -.1, .26, M, fx=warm); pick(s, 'p', A + B, (0, 2, 3, 4, 5, 4, 3, 4), .5, 70, 43, 2.2)
        if kind != 'folk':
            for t in strings(s, -23.5 if kind != 'epic' else -20): pad(s, t, B if kind == 'ballad' else A + B, 60, 74, swell=True)
        if kind == 'ballad': s.track('vc', 42, -20.5, -.3, .35, F, expr=True); [(s.add('vc', x, d, near(r, 40), 80), phr(s, 'vc', x, d)) for x, d, r, q in A + B]
        if kind == 'pop': s.track('b', 33, -17.5, 0, .03, F, fx=warm); bass(s, 'b', A + B, 'r..r..r.', .5, 92); s.track('d', 8, -18.5, 0, .1, F, drum=True); drums(s, 'd', 0, h, SOFTKIT, 88); drums(s, 'd', h * 4, n - h, POPK, 100); s.track('g', 25, -22, .5, .15, F); strum(s, 'g', A + B, 'D.DU.UDU')
        if kind == 'folk':
            for nm, pr, pan in (('g', 25, -.4), ('bj', 105, .45)): s.track(nm, pr, -20 if nm == 'g' else -24, pan, .12, F)
            strum(s, 'g', A + B, 'D.DUD.DU', .5, 84); pick(s, 'bj', A + B, (0, 3, 4, 5, 3, 4, 5, 4), .25, 74, 52, 1.2); s.track('b', 32, -17.5, 0, .05, F); bass(s, 'b', A + B, 'r...f...', .5, 96); s.track('d', 0, -20, 0, .12, F, drum=True); drums(s, 'd', 0, h, {'k': 'x.......x.......', 'b': '..x...x...x...x.'}, 92); drums(s, 'd', h * 4, n - h, {'k': 'x...x...x...x...', 'c': '....x.......x...', 'b': 'x.xxx.xxx.xxx.xx'}, 98); s.track('fl', 75, -23, .3, .3, F); [sing(s, 'fl', tune(B, seed, k, 72, 88, 2), 74)]
        if kind == 'epic': s.track('tk', 116, -18, 0, .3, F); [s.add('tk', q * 4 + t, 1, 45 if t in (0, 2) else 50, 108 * v) for q in range(n) for t, v in (((0, 1), (.75, .7), (1.5, .8), (2, .9), (3, .8), (3.5, .7)) if q >= h else ((0, .9), (2.5, .6)))]; s.track('os', 48, -20, -.35, .2, M); arp(s, 'os', A + B, (0, 2, 1, 2), .25, 57, 90, 4, .55); s.track('cb', 43, -19, 0, .2, F); bass(s, 'cb', A + B, 'r.r.r.r.', .5, 90); s.track('hn', 60, -21, .2, .35, F); pad(s, 'hn', B, 57, 92, n=3); s.track('d', 16, -19, 0, .12, F, drum=True); drums(s, 'd', h * 4, n - h, {'k': 'x..x..x.x..x..x.', 's': '....x.......x...', 'C': 'x...............'}, 108)
        if kind == 'edm': D = EDrum(s); ar = s.bus(-23, rev=.3, duck=.5); earp(s, ar, A + B, (0, 1, 2, 3), .25, 70, 4, 4200); D.play(0, h); D.play(h * 4, n - h, H='x.xxx.xxx.xxx.xx'); st_ = s.bus(-20.5, rev=.15, duck=.75); estab(s, st_, B, 'x..x..x.x..x..x.', 65); bs = s.bus(-16.5, rev=0, duck=.7); ebass(s, bs, A + B, '..r-..r-..r-..r-')
        if kind == 'tango': s.track('ac', 21, -20, -.35, .2, F); comp(s, 'ac', A + B, 'x..xx.x.', 62, 88, 4, .5, .45); s.track('p', 0, -20, .3, .15, M); bass(s, 'p', A + B, 'r..rf.f.', .5, 96, 36, .5); s.track('b', 32, -18, 0, .05, F); bass(s, 'b', A + B, 'r..rf.f.', .5, 96, 28, .6); s.track('d', 0, -25, 0, .15, F, drum=True); drums(s, 'd', 0, n, {'x': 'x.....x.x...x...', 's': '......g.....g.gg'}, 86, False, False)
    return f


song('vlove', 76)(vio(2, 'C G Am F', 'F G Em Am', "3/1.5 4/.5 5/2 | 5/1 4/.5 3/.5 2/2 | 1/1.5 2/.5 3/1 6,/1 | 1/2 2/1 r/1", "6/1.5 5/.5 4/1 3/1 | 5/1.5 4/.5 2/2 | 3/1 5/1 7/1.5 1'/.5 | 6/3 r/1", oct=1, lev=-15.5))
song('vsky', 128)(vio(9, 'Am F C G', 'F G Am C', "6/.5 6/.5 1'/.5 2'/.5 3'/1 2'/.5 1'/.5 | 1'/1.5 7/.5 6/1 5/1 | 3/.5 5/.5 1'/1 7/.5 1'/.5 2'/1 | 2'/3 r/1", "4'/1.5 3'/.5 1'/1 6/1 | 2'/1.5 1'/.5 7/1 5/1 | 1'/.5 7/.5 6/.5 1'/.5 3'/2 | 5'/1 3'/1 1'/1 5/1", 'edm', 0, lev=-15))
song('vmoon', 72)(vio(0, 'Am F Dm E', 'F G Am E', "6/2 7/1 1'/1 | 1'/1 7/.5 6/.5 4/2 | 4/1 6/1 2'/1.5 1'/.5 | 7/2 #5/1 r/1", "1'/1.5 7/.5 6/1 1'/1 | 2'/1.5 1'/.5 7/2 | 3'/2 1'/1 6/1 | #5/2 7/1 3/1", lev=-15.5))
song('vfolk', 116)(vio(7, 'C C F G', 'Am F C G', "5,/.5 1/.5 1/.25 2/.25 3/.5 5/.5 3/.5 2/.5 1/.5 | 3/.5 5/.5 5/.25 6/.25 5/.5 3/1 r/1 | 4/.5 6/.5 6/.25 5/.25 4/.5 1'/.5 6/.5 5/.5 4/.5 | 2/.5 5/.5 7/.5 6/.5 5/1 r/1", "6/.5 1'/.5 1'/.25 7/.25 6/.5 5/.5 3/.5 5/.5 6/.5 | 4/.5 6/.5 1'/.5 6/.5 4/1 5/.5 6/.5 | 5/.5 3/.5 1/.5 3/.5 5/.5 1'/.5 5/1 | 7/.5 5/.5 2/.5 5/.5 7/1 2'/1", 'folk', 0, 3))
song('vstorm', 140)(vio(5, 'Am F C G', 'Am F G E', "6/.25 7/.25 1'/.25 7/.25 6/.5 3/.5 6/.25 7/.25 1'/.25 2'/.25 3'/1 | 1'/.5 6/.5 4/.5 6/.5 1'/1 6/1 | 5/.25 3/.25 5/.25 1'/.25 3'/.5 1'/.5 5/.5 3/.5 5/1 | 7/.5 2'/.5 7/.5 5/.5 2/1 7/1", "3'/1.5 2'/.5 1'/.5 7/.5 6/1 | 1'/1.5 2'/.5 3'/.5 4'/.5 3'/1 | 2'/.5 7/.5 5/.5 7/.5 2'/1 4'/1 | 3'/.5 7/.5 #5/.5 7/.5 3'/2", 'epic', 0, lev=-14.5))
song('vtango', 120)(vio(10, 'Am Am E E', 'Dm Am E Am', "3'/.5 r/.5 2'/.25 1'/.25 7/.5 6/1.5 r/.5 | 1'/.5 7/.5 6/.5 #5/.5 6/1 3/1 | 7/.5 r/.5 1'/.25 7/.25 6/.5 #5/1.5 r/.5 | 3/.5 #5/.5 7/.5 2'/.5 1'/.5 7/1 r/.5", "4'/1 3'/.5 2'/.5 1'/.5 2'/1.5 | 3'/1 1'/.5 6/.5 3/2 | 2'/.5 1'/.5 7/.5 #5/.5 7/1 3'/1 | 6/.5 r/.5 6/.5 r/.5 6/1 r/1", 'tango', 0))
song('vspring', 104)(vio(7, 'C G Am Em', 'F C F G', "3'/1 2'/.5 1'/.5 5/1 1'/1 | 2'/.5 7/.5 5/1 7/1 2'/1 | 1'/1 7/.5 6/.5 3/1 6/1 | 5/1.5 6/.5 7/1 5/1", "6/.5 1'/.5 4'/1 3'/.5 1'/.5 6/1 | 5/.5 1'/.5 3'/1.5 2'/.5 1'/1 | 1'/.5 6/.5 4/1 6/1 1'/1 | 2'/1.5 3'/.5 2'/1 7/1", 'pop', 0))
song('vhero', 100)(vio(3, 'Am G F G', 'F G Am C', "6,/1 3/1.5 2/.5 1/1 | 2/1.5 7,/.5 5,/2 | 1/1 4/1.5 3/.5 1/1 | 2/1.5 3/.5 2/1 5/1", "6/1.5 5/.5 4/1 6/1 | 7/1.5 6/.5 5/2 | 1'/1.5 7/.5 6/1 3/1 | 5/1.5 3/.5 5/2", 'epic', 1))
song('vnight', 96)(vio(5, 'FM7 G Em7 Am7', 'FM7 G C Am7', "6/.5 5/.5 3/1 r/.5 5/.5 6/.5 1'/.5 | 7/1.5 5/.5 2/2 | 3/.5 5/.5 7/1 6/.5 5/.5 3/1 | 6/2 5/.5 3/.5 r/1", "1'/1 3'/1 2'/.5 1'/.5 6/1 | 2'/1.5 1'/.5 7/1 5/1 | 3'/1 2'/.5 1'/.5 5/2 | 1'/1.5 7/.5 6/1 r/1", 'pop', 0))
song('vfarewell', 68)(vio(9, 'C Em F G', 'Am Em F G', "5/1.5 3/.5 1/2 | 7,/1 2/1 5/1.5 4/.5 | 4/1 3/.5 1/.5 6,/2 | 7,/1.5 1/.5 2/2", "1'/1.5 7/.5 6/1 3/1 | 5/1.5 7/.5 5/2 | 6/1 5/.5 4/.5 1/1 4/1 | 3/1 2/2 r/1", oct=0, lev=-15.5))

# ================= 電音 10 首 =================
song('neon', 128)(edm(2, 'F G Am C', seed=207, kk='big', stab='x..x..x..x..x.x.', dens=3, hh='x.xxx.xxx.xxx.xx', vox=True))
song('fbass', 150)(edm(5, 'FM7 G Em7 Am7', seed=217, kick_='x.....x...x.....', clp='........x.......', sn='........x.......', hats='................', hh='x.x.x.x.x.xxx.x.', stab='x--x--x--x--x-x-', bpat='x--x--x--x--x-x-', intro=4, dens=2, dk=.55, vox=True, lead='pluck', det=.22))
song('trap', 140)(edm(0, 'Am Am F E', seed=227, kk='808', kick_='x.....x....x....', clp='........x.......', hats='................', hh='x.x.xxx.x.x.x.xx', stab='x.....x.........', bpat='x-----x----x----', bl=28, intro=4, lead='pluck', dens=3, dk=.3))
@song('dnb', 174)
def _(s):
    A = sec(s, P('Am F C G', 5, 2), 0, s.bars); D = EDrum(s, 'big', -14.5, -17); h = 4; pd = s.bus(-20, rev=.4, duck=.35); epad(s, pd, A); ar = s.bus(-23, rev=.35); earp(s, ar, A, (0, 2, 1, 3), .5, 74, 4, bell=True); D.play(0, 3, 'x...............', '', '', 'o.o.o.o.o.o.o.o.', cr=False); D.build(12, 1); C = [x for x in A if x[0] >= 16]
    for b in range(4, s.bars, 4): D.play(b * 4, min(4, s.bars - b), 'x.........x.....', '', '......x.......x.', 'x.xxx.xxx.xxx.xx', '....x..g.g..x..g')
    bs = s.bus(-15.5, duck=.6, rev=0); ebass(s, bs, C, 'r-----r-r---f---', kind='reese', lo=28); esing(s, s.bus(-19.5, rev=.3, duck=.3), tune(C, 237, 5, 72, 86, 2), voices=5)
@song('synthwave', 100)
def _(s):
    A = sec(s, P('Am F C G', 0), 0, s.bars); h = s.bars // 2; D = EDrum(s, 'soft', -15, -17.5); D.play(0, h, 'x.......x.......', '', '', 'o.o.o.o.o.o.o.o.', '....x.......x...'); D.play(h * 4, s.bars - h, 'x.....x.x.......', '', '..............x.', 'x.o.x.o.x.o.x.o.', '....x.......x...'); bs = s.bus(-17, rev=.02, duck=.4); ebass(s, bs, A, 'rrrrrrrrrrrrrrrr', kind='saw', gate=.8); pd = s.bus(-20.5, rev=.4, duck=.3); epad(s, pd, A, hi=3400); esing(s, s.bus(-18.5, rev=.4), tune(A[:len(A) // 2], 247, 0, 69, 84, 2), voices=3, hi=4200); esing(s, s.bus(-18, rev=.4), tune(A[len(A) // 2:], 247, 0, 74, 88, 3), voices=5, hi=7000)
song('tropical', 104)(edm(9, 'F G Am Em', seed=257, intro=0, pno=True, stab='x..x..x...x.x...', lead='pluck', dens=3, bpat='x..x..x...x.x...', hi=5200, arpb=True, lvl=-23, dk=.55))
song('techno', 132)(edm(7, 'Am Am Am Am', seed=267, kk='big', intro=4, lead=None, stab='...x..x....x....', bpat='..xx..xx..xx..xx', bkind='saw', arp_=(0, 3, 1, 4, 0, 2, 5, 1), hh='xoxoxoxoxoxoxoxo', hi=3800, lvl=-21))
song('dubstep', 140)(edm(3, 'Am Am F G', seed=277, kk='big', kick_='x.........x.....', clp='', sn='........x.......', hats='................', hh='x..x..x.x..x..x.', stab='x...............', bpat='x---x---x-x-x---', bkind='reese', wob=.5, bl=28, intro=4, dens=2, dk=.4))
song('hardstyle', 150)(edm(10, 'Am F C G', seed=287, kk='big', stab='x-x-x-x-x-x-x-x-', bpat='..xx..xx..xx..xx', bkind='saw', intro=4, dens=3, hh='..x...x...x...x.', vox=True))
song('deephouse', 120)(edm(5, 'Dm9 Am9 FM7 G', seed=297, intro=0, stab='...x..x....x....', bpat='x..x...x..x..x..', lead='pluck', dens=2, hi=2600, lvl=-23, hh='o.o.o.o.o.o.o.o.', kk='soft', lo=67, hi_=82))

# ================= 搖滾 10 首 =================
FAST = {'k': 'x...x...x...x...', 's': '..x...x...x...x.', 'h': 'x.x.x.x.x.x.x.x.'}
song('rockon', 132)(rock(0, 'Am F C G', 'F C G Am', seed=302))
song('punk', 172)(rock(2, 'C G Am F', 'F G C C', seed=312, kit=FAST, dens=4))
song('hardrock', 112)(rock(7, 'Am Am G D', 'F G Am Am', seed=322, riff='1/.5 1/.5 2/.5 1/.5 3/.5 2/.5 1/.5 6,/.5', kit={'k': 'x...x...x.x.....', 's': '....x.......x...', 'o': 'x...x...x...x...'}, dens=3))
song('metal', 160)(rock(4, 'Am Am F G', 'Am F C G', seed=332, pat='oxooxoox', kit={'k': 'xxxxxxxxxxxxxxxx', 's': '....x.......x...', 'R': 'x...x...x...x...'}, dens=4, lo=38, half2=True))
song('rockballad', 76)(rock(7, 'C G Am F', 'F G Am C', seed=342, clean=True, pat='x-------', bpat='r-----r-', dens=2, org=True, kit={'k': 'x.......x.x.....', 's': '....x.......x...', 'h': 'x.x.x.x.x.x.x.x.'}))
@song('blues', 104)
def _(s):
    s.swing = .33; rock(9, 'A7 A7 D7 A7', 'D7 A7 E7 A7', seed=352, dist=29, pat='x.xx.x..', bpat='rtfafotf', kit={'k': 'x.......x.x.....', 's': '....x.......x...', 'r': 'x.x.x.x.x.x.x.x.'}, dens=3, kitp=8, lead=False)(s); s.track('ld', 29, -18, .15, .22, F, expr=True); L = [(b, d, p) for b, d, p in tune(sec(s, P('A7 A7 D7 A7', 9), 0, s.bars // 2), 353, 0, 66, 81, 3) if b % 8 < 6]; sing(s, 'ld', L, 98, expr=True); sing(s, 'ld', tune(sec(s, P('D7 A7 E7 A7', 9), s.bars // 2, s.bars), 354, 0, 69, 84, 4), 104, expr=True); s.track('or', 16, -23, -.3, .15, F); comp(s, 'or', sec(s, P('A7 A7 D7 A7', 9), 0, s.bars // 2) + sec(s, P('D7 A7 E7 A7', 9), s.bars // 2, s.bars), '..x...x-', 66, 84, 4)
song('indie', 124)(rock(5, 'C Em F G', 'Am F C G', seed=362, dist=29, pat='x-x-xx-x', dens=3, kitp=8))
song('rocknroll', 168)(rock(9, 'C C F C G F C G', 'F F C C G F C G', seed=372, dist=29, pat='xxxxxxxx', bpat='rtfofoft', kit={'k': 'x.......x.x.....', 's': '....x.......x...', 'r': 'x.x.x.x.x.x.x.x.'}, pno=True, dens=4, kitp=8))
song('stadium', 92)(rock(10, 'Am F C G', 'F G Am C', seed=382, clean=False, pat='x---x-x-', bpat='r---r-r-', kit={'k': 'x.x.....x.x.....', 's': '....x.......x...', 'c': '....x.......x...'}, dens=2, org=True))
song('garage', 144)(rock(2, 'Am C D F', 'Am G F G', seed=392, pat='x.xx.xx.', dens=3, kitp=8, kit={'k': 'x..x..x.x..x....', 's': '....x.......x...', 'h': 'x.x.x.x.x.x.x.x.'}))
