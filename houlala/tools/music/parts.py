"""編曲零件：和弦配置、刷弦、貝斯、鼓、旋律、弦樂。拍子以四分音符計。"""
from engine import *


def prog(s, per=1):  # 'Am F C G' 每個和弦 per 小節；'C/2' 表示佔 2 拍
    out = []
    for w in s.split():
        c, _, d = w.partition('/'); out.append((chord(c), float(d) if d else per * 4))
    return out


def fill(ch, beats, start=0):  # 把和弦進行鋪滿一段 → [(拍, 長度, 根音, 音程)]
    o, b, i = [], 0., 0
    while b < beats - 1e-6: (r, q), d = ch[i % len(ch)]; d = min(d, beats - b); o.append((start + b, d, r, q)); b += d; i += 1
    return o


def voice(r, q, center, prev=None, n=None):  # 選離上一個和弦最近的轉位
    ns = sorted({(r + x) % 12 for x in q}); best = None
    for k in range(len(ns)):
        v = [ns[(k + i) % len(ns)] for i in range(n or len(ns))]; o = [v[0]]
        for x in v[1:]:
            y = x
            while y <= o[-1]: y += 12
            o.append(y)
        for oc in range(2, 8):
            w = [y + 12 * oc for y in o]; c = abs(np.mean(w) - center) * (.6 if prev else 1.5) + (sum(min(abs(a - b) for b in prev) for a in w) if prev else 0)
            if best is None or c < best[0]: best = (c, w)
    return best[1]


def near(p, lo): return lo + (p - lo) % 12


def pad(s, tr, cs, center=62, vel=70, over=.1, n=None, swell=False):
    v = None
    for b, d, r, q in cs:
        v = voice(r, q, center, v, n)
        for x in v: s.add(tr, b, d + over, x, vel)
        if swell: swell_cc(s, tr, b, d, 72, 112)


def swell_cc(s, tr, b, d, lo, hi):
    for k in range(int(d * 4) + 1): u = k / (d * 4); s.tr[tr]['cc'].append((b + k / 4 * .98, 11, lo + (hi - lo) * np.sin(np.pi * min(1, u * .9 + .08)) ** .8))


def comp(s, tr, cs, pat, center=62, vel=80, n=None, step=.5, gate=.9):  # pat：每格 x 重、o 輕、- 延續、. 休止
    v = None
    for b, d, r, q in cs:
        v = voice(r, q, center, v, n); k = 0; N = int(round(d / step))
        while k < N:
            c = pat[int(round((b / step + k))) % len(pat)]
            if c in 'xo':
                j = k + 1
                while j < N and pat[int(round((b / step + j))) % len(pat)] == '-': j += 1
                for i, x in enumerate(v): s.add(tr, b + k * step + i * .006, (j - k) * step * gate, x, vel if c == 'x' else vel * .72)
            k += 1


def gtr(r, q, lo=40):  # 吉他把位：根音在低音弦，往上疊
    a = near(r, lo); t = 4 if 4 in q else 3 if 3 in q else 5 if 5 in q else 2; e = 14 if 14 in q else 10 if 10 in q else 11 if 11 in q else 12; return [a, a + 7, a + e if e != 14 else a + 12, a + 12 + t, a + 19] + ([a + 26] if e == 14 else [a + 24])


def strum(s, tr, cs, pat='D.D.UDU.', step=.5, vel=82, lo=40):
    for b, d, r, q in cs:
        v = gtr(r, q, lo)
        for k in range(int(round(d / step))):
            c = pat[int(round(b / step + k)) % len(pat)]
            if c == '.': continue
            z = v if c == 'D' else list(reversed(v[2:])) if c == 'U' else v[:3]; g = 1. if c == 'D' else .74 if c == 'U' else .6
            for i, x in enumerate(z): s.add(tr, b + k * step + i * .012 * s.bpm / 60, step * (1.7 if c != 'm' else .4), x, vel * g * (1.08 if k % 4 == 0 else .94))


def pick(s, tr, cs, seq=(0, 2, 3, 4, 5, 4, 3, 2), step=.5, vel=78, lo=40, hold=2.):  # 分解和弦
    for b, d, r, q in cs:
        v = gtr(r, q, lo)
        for k in range(int(round(d / step))): s.add(tr, b + k * step, step * hold, v[seq[k % len(seq)] % len(v)], vel * (1.12 if k == 0 else .92 + .08 * (k % 2 == 0)))


def arp(s, tr, cs, seq=(0, 1, 2, 3, 2, 1), step=.25, center=66, vel=72, n=4, gate=1.):
    v = None
    for b, d, r, q in cs:
        v = voice(r, q, center, v, n)
        for k in range(int(round(d / step))): s.add(tr, b + k * step, step * gate, v[seq[k % len(seq)] % len(v)], vel * (1.12 if k % 4 == 0 else .9))


def bass(s, tr, cs, pat='r...r.o.', step=.5, vel=92, lo=28, gate=.92):  # r 根音 f 五度 o 八度 t 三度 a 往下一個和弦的經過音 - 延續
    for i, (b, d, r, q) in enumerate(cs):
        a = near(r, lo); nx = near(cs[(i + 1) % len(cs)][2], lo); N = int(round(d / step)); k = 0
        while k < N:
            c = pat[int(round(b / step + k)) % len(pat)]; j = k + 1
            while j < N and pat[int(round(b / step + j)) % len(pat)] == '-': j += 1
            if c in 'rfota': p = {'r': a, 'f': a + 7, 'o': a + 12, 't': a + (4 if 4 in q else 3), 'a': nx + (1 if nx < a else -1) if k == N - 1 and nx != a else a + 7}[c]; s.add(tr, b + k * step, (j - k) * step * gate, p, vel * (1.06 if k == 0 else .95))
            k = j if c in 'rfota' else k + 1


KIT = dict(k=36, s=38, c=39, h=42, o=46, r=51, R=53, C=49, t=45, m=47, T=50, x=37, b=54, p=44, g=38)


def drums(s, tr, start, bars, pats, vel=100, crash=True, fillb=True, log=True):  # pats：{'k': 'x...', …} 十六分音符
    for b in range(bars):
        last = fillb and b == bars - 1 and bars > 1
        for k, p in pats.items():
            for i in range(16):
                c = p[(b * 16 + i) % len(p)]
                if c == '.' or (last and i >= 12 and k in 'shorR'): continue
                v = vel * {'x': 1., 'o': .72, 'g': .36}[c] * (.62 if k in 'horRb' else 1) * (1.1 if k in 'hr' and i % 4 == 0 else 1); s.add(tr, start + b * 4 + i / 4, .2, KIT[k], v)
                if k == 'k' and log: s.kicks.append(start + b * 4 + i / 4)
        if last:
            for i, n in enumerate(('s', 's', 'T', 'm')): s.add(tr, start + b * 4 + 3 + i / 4, .2, KIT[n], vel * (.8 + .07 * i))
    if crash: s.add(tr, start, 2, KIT['C'], vel * .8)


def melody(s, tr, text, start, key, scale=MAJ, vel=88, legato=1.03, oct=0, expr=False, alt=None):  # '3/1 2/.5 r/1'：級數/拍數；' 高八度 , 低八度 # b；或直接寫音名 F#5/1
    b = start
    for w in text.replace('|', ' ').split():
        n, _, d = w.partition('/'); d = float(d or 1)
        if n != 'r':
            if n[0].isalpha(): p = pc(n[:-1]) + 12 * (int(n[-1]) + 1)
            else:
                a = n.count('#') - n.count('b'); o = n.count("'") - n.count(','); g = int(n.strip("#b',")) - 1; p = key + scale[g % 7] + 12 * (g // 7 + o) + a
            v = vel * (1.06 if (b - start) % 4 < .01 else .97); s.add(tr, b, d * legato, p + 12 * oct, v)
            if alt: alt(b, d, p + 12 * oct)
            if expr:
                if d >= 1: 
                    for k in range(int(d * 6) + 1): u = k / (d * 6); s.tr[tr]['cc'] += [(b + k / 6 * .97, 11, 88 + 34 * np.sin(np.pi * min(1, .12 + u * .8))), (b + k / 6 * .97, 1, 0 if u * d < .35 else min(58, (u * d - .35) * 90))]
                else: s.tr[tr]['cc'] += [(b, 11, 108), (b, 1, 8)]
        b += d
    return b - start


def beats_of(text): return sum(float(w.partition('/')[2] or 1) for w in text.replace('|', ' ').split())


def strings(s, level=-22, rev=.4, pan=0):  # 弦樂團：兩套取樣疊起來
    s.track('strA', 48, level, -.35 + pan, rev, F, expr=True); s.track('strB', 49, level - 1.5, .35 + pan, rev, M, expr=True); return ('strA', 'strB')


def violin(s, level=-15.5, rev=.3, pan=.08):  # 獨奏小提琴：主奏＋另一把很小聲的，聲音比較厚
    s.track('vln', 40, level, pan, rev, M, expr=True, fx=lambda x: filt(filt(x, 'high', 170), 'low', 9500, 1)); s.track('vln2', 40, level - 8, -pan - .25, rev + .15, F, expr=True); return 'vln'


def solo(s, text, start, key, scale=MAJ, vel=90, oct=0, **k):
    melody(s, 'vln', text, start, key, scale, vel, 1.05, oct, True, **k); melody(s, 'vln2', text, start, key, scale, vel * .9, 1.05, oct, True)


# ---- 電音 ----
def epad(s, bus, cs, center=60, **k):
    v = None
    for b, d, r, q in cs:
        v = voice(r, q, center, v)
        for x in v: s.put(bus, b, supersaw(x, d * s.spb, s.rng, 5, .11, 300, k.get('hi', 2600), .25, 3, .9, .5, 9, k.get('fs', .6)))


def estab(s, bus, cs, pat, center=64, step=.25, n=4, hi=9500, det=.17, gate=.85, r=.12, fd=.25, **k):
    v, memo = None, {}
    for b, d, rt, q in cs:
        v = voice(rt, q, center, v, n); N = int(round(d / step)); i = 0
        while i < N:
            c = pat[int(round(b / step + i)) % len(pat)]; j = i + 1
            while j < N and pat[int(round(b / step + j)) % len(pat)] == '-': j += 1
            if c in 'xo':
                for x in v:
                    key = (x, j - i, c)
                    if key not in memo: memo[key] = supersaw(x, (j - i) * step * s.spb * gate, s.rng, 7, det, 500, hi if c == 'x' else hi * .6, .004, .5, .75, r, fd, .5) * (1 if c == 'x' else .7)
                    s.put(bus, b + i * step, memo[key])
            i = j if c in 'xo' else i + 1


def earp(s, bus, cs, seq=(0, 1, 2, 3), step=.25, center=70, n=4, hi=6500, rise=None, start=0, total=1, bell=False):
    v, memo = None, {}
    for b, d, r, q in cs:
        v = voice(r, q, center, v, n)
        for k in range(int(round(d / step))):
            m = v[seq[k % len(seq)] % len(v)] + 12 * (seq[k % len(seq)] // len(v)); h = hi if not rise else rise[0] * (rise[1] / rise[0]) ** (int((b - start + k * step) / total * 8) / 8)
            if (m, h) not in memo: memo[m, h] = fmbell(m, .5) if bell else pluck(m, s.rng, .2, h)
            s.put(bus, b + k * step, memo[m, h] * (1 if k % 4 == 0 else .8))


def ebass(s, bus, cs, pat, step=.25, lo=33, kind='sub', gate=.9, wob=0):
    for b, d, r, q in cs:
        a = near(r, lo); N = int(round(d / step)); i = 0
        while i < N:
            c = pat[int(round(b / step + i)) % len(pat)]; j = i + 1
            while j < N and pat[int(round(b / step + j)) % len(pat)] == '-': j += 1
            if c in 'rof': p = a + {'r': 0, 'o': 12, 'f': 7}[c]; L = (j - i) * step * s.spb * gate; s.put(bus, b + i * step, subbass(p, L) if kind == 'sub' else reese(p, L, s.rng, wob, s.spb) if kind == 'reese' else supersaw(p, L, s.rng, 2, .05, 200, 3200, .003, .25, .5, .04, .16, .25, .5))
            i = j if c in 'rof' else i + 1


def elead(s, bus, text, start, key, scale=MAJ, oct=0, voices=5, hi=8500, kind='saw'):
    def put(b, d, p): s.put(bus, b, supersaw(p, d * s.spb * .93, s.rng, voices, .1, 700, hi, .008, .5, .8, .1, .5, .6) if kind == 'saw' else pluck(p, s.rng, .34, hi) if kind == 'pluck' else np.repeat(fmbell(p, .9)[None], 2, 0))
    s.track('_', 0); melody(s, '_', text, start, key, scale, oct=oct, alt=put); s.tr['_']['ev'].clear()


class EDrum:
    def __init__(d, s, kk='house', klev=-13.5, clev=-20, hlev=-26):
        d.s = s; d.k = s.bus(klev, rev=.0); d.c = s.bus(clev, rev=.14); d.h = s.bus(hlev, rev=.05); d.x = s.bus(-24, rev=.25); d.kk, d.cl, d.sn, d.hh, d.oh, d.cr = kick(kk), clap(), snare(), hat(), hat(True), crash()

    def play(d, start, bars, k='x...x...x...x...', c='....x.......x...', h='..x...x...x...x.', H='', sn='', cr=True):
        s = d.s
        for b in range(bars):
            for i in range(16):
                t = start + b * 4 + i / 4; g = lambda p: {'x': 1, 'o': .6, 'g': .35}.get(p[(b * 16 + i) % len(p)], 0) if p else 0
                if g(k): s.put(d.k, t, d.kk * g(k)); s.kicks.append(t)
                if g(c): s.put(d.c, t, d.cl * g(c))
                if g(sn): s.put(d.c, t, d.sn * g(sn))
                if g(h): s.put(d.h, t, d.oh * g(h))
                if g(H): s.put(d.h, t, d.hh * g(H))
        if cr: s.put(d.x, start, d.cr)

    def build(d, start, bars):  # 漸強：小鼓越打越密＋上升音效
        s = d.s; n = bars * 4
        for i in range(n * 4):
            b = i / 4; u = b / n; st = 1 if u < .5 else .5 if u < .75 else .25
            if abs(b / st - round(b / st)) < 1e-6 and b < n - .5: s.put(d.c, start + b, d.sn * (.25 + .6 * u))
        s.put(d.x, start, riser((n - .25) * s.spb) * .8)
