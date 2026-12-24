"""配樂引擎：樂譜 → 真實樂器取樣（FluidR3 GM、MuseScore General，皆為 MIT 授權）＋自己寫的電音合成器 → 混音。
所有音軌都做成首尾相接：取樣樂器彈兩遍取第二遍，合成器與殘響用環狀疊加，循環播放聽不出接縫。"""
import os, struct, subprocess, tempfile, zlib
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000
F, M = '/usr/share/sounds/sf2/FluidR3_GM.sf2', '/usr/share/sounds/sf3/MuseScore_General_Lite.sf3'
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
QUAL = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'M7': (0, 4, 7, 11), 'm7': (0, 3, 7, 10), 'm9': (0, 3, 7, 10, 14), 'M9': (0, 4, 7, 11, 14), 'sus4': (0, 5, 7), 'sus2': (0, 2, 7), 'add9': (0, 4, 7, 14), 'dim': (0, 3, 6), '6': (0, 4, 7, 9), '5': (0, 7)}
MAJ, MIN = (0, 2, 4, 5, 7, 9, 11), (0, 2, 3, 5, 7, 8, 10)


def pc(n):
    v = NOTE[n[0]]
    for c in n[1:]: v += {'#': 1, 'b': -1}[c]
    return v % 12


def chord(s):
    i = 2 if len(s) > 1 and s[1] in '#b' else 1
    return pc(s[:i]), QUAL[s[i:]]


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=-1)


def loopf(x, fn):  # 濾波也要首尾相接：跑兩遍取第二遍
    n = x.shape[-1]; return fn(np.concatenate([x, x], -1))[..., n:]


def db(v): return 10 ** (v / 20)


def loud(x):  # 有聲音的地方的平均音量
    p = (x ** 2).mean(0); k = SR // 5; b = p[:len(p) // k * k].reshape(-1, k).mean(1); b = b[b > b.max() * .02] if b.max() > 0 else b; return float(np.sqrt(b.mean())) if len(b) else 0.


def vlq(n):
    b = [n & 127]; n >>= 7
    while n: b.append(n & 127 | 128); n >>= 7
    return bytes(reversed(b))


class Song:
    def __init__(s, name, bpm, bars, seed=None, swing=0., human=1.):
        s.name, s.bpm, s.bars, s.beats, s.swing, s.human = name, bpm, bars, bars * 4, swing, human
        s.n = int(round(bars * 240 / bpm * SR)); s.spb = 60 / bpm; s.rng = np.random.default_rng(zlib.crc32(name.encode()) if seed is None else seed); s.tr = {}; s.kicks = []; s.buses = []; s.bright = True

    # ---- 取樣樂器 ----
    def track(s, name, prog, level=-20, pan=0., rev=.18, sf=F, bank=0, drum=False, expr=False, fx=None, duck=0.):
        s.tr[name] = dict(prog=prog, level=level, pan=pan, rev=rev, sf=sf, bank=bank, drum=drum, expr=expr, fx=fx, duck=duck, ev=[], cc=[]); return name

    def add(s, tr, beat, dur, pitch, vel=90):
        if beat >= s.beats - 1e-6: return
        g = beat % 1; b = beat + (s.swing * .5 if abs(g - .5) < .01 else s.swing * .25 if abs(g - .25) < .01 or abs(g - .75) < .01 else 0)
        b += s.rng.normal(0, .004) * s.human / s.spb; s.tr[tr]['ev'].append((max(0, b), max(.05, dur), int(pitch), int(np.clip(vel + s.rng.normal(0, 4) * s.human, 1, 127))))

    def midi(s, t):
        tpb, ch, L, e = 960, 9 if t['drum'] else 0, s.beats, []
        for p in range(2):
            o = p * L
            for b, d, n, v in t['ev']: e.append((o + b, 2, bytes([0x90 | ch, n, v]))); e.append((o + b + d, 1, bytes([0x80 | ch, n, 0])))
            for b, c, v in t['cc']: e.append((o + b, 0, bytes([0xB0 | ch, c, int(np.clip(v, 0, 127))])))
        e.sort(key=lambda x: (x[0], x[1])); tk = bytearray(b'\0\xff\x51\x03' + struct.pack('>I', int(round(6e7 / s.bpm)))[1:]); tk += bytes([0, 0xB0 | ch, 0, t['bank'], 0, 0xC0 | ch, t['prog'], 0, 0xB0 | ch, 91, 0, 0, 0xB0 | ch, 93, 0]); last = 0
        for b, _, m in e: k = int(round(b * tpb)); tk += vlq(k - last) + m; last = k
        tk += vlq(tpb * 6) + b'\xff\x2f\0'; return b'MThd' + struct.pack('>IHHH', 6, 0, 1, tpb) + b'MTrk' + struct.pack('>I', len(tk)) + bytes(tk)

    def render(s, t):
        with tempfile.TemporaryDirectory() as d:
            open(d + '/a.mid', 'wb').write(s.midi(t)); subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(SR), '-T', 'raw', '-O', 'float', '-F', d + '/a.raw', t['sf'], d + '/a.mid'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            x = np.fromfile(d + '/a.raw', '<f4').reshape(-1, 2).T.astype(np.float64)
        x = x[:, s.n:2 * s.n]; return np.pad(x, ((0, 0), (0, s.n - x.shape[1])))

    # ---- 合成器：直接疊到環狀緩衝 ----
    def bus(s, level=-18, pan=0., rev=.15, duck=0., fx=None, width=1.):
        b = dict(x=np.zeros((2, s.n)), level=level, pan=pan, rev=rev, duck=duck, fx=fx); s.buses.append(b); return b

    def put(s, bus, beat, y):
        i = int(round(beat * s.spb * SR)) % s.n; y = np.atleast_2d(y); y = np.repeat(y, 2, 0) if y.shape[0] == 1 else y
        while y.shape[1]: k = min(y.shape[1], s.n - i); bus['x'][:, i:i + k] += y[:, :k]; y = y[:, k:]; i = 0

    def sidechain(s, depth, rel=.32):
        g = np.ones(s.n); k = int(rel * SR); c = 1 - depth * (1 - np.linspace(0, 1, k) ** 1.6)
        for b in s.kicks:
            i = int(round(b * s.spb * SR)) % s.n; m = min(k, s.n - i); g[i:i + m] = np.minimum(g[i:i + m], c[:m])
            if m < k: g[:k - m] = np.minimum(g[:k - m], c[m:])
        return g

    def mix(s, room=1.9, bright=6500, lufs=-21.5):
        dry, wet = np.zeros((2, s.n)), np.zeros((2, s.n)); s.stems = {}
        items = [(k, t, s.render(t)) for k, t in s.tr.items() if t['ev']] + [(f'syn{i}', b, b['x']) for i, b in enumerate(s.buses) if np.abs(b['x']).max() > 0]
        for k, t, x in items:
            if t.get('fx'): x = loopf(x, t['fx'])
            x = x * db(t['level']) / max(1e-9, loud(x)); a = (t['pan'] + 1) * np.pi / 4; x = x * np.array([[np.cos(a)], [np.sin(a)]]) * 2 ** .5
            if t['duck'] and s.kicks: x = x * s.sidechain(t['duck'])
            s.stems[k] = loud(x); dry += x; wet += x * t['rev']
        r = np.random.default_rng(7); m = min(s.n, int(room * 1.4 * SR)); tt = np.arange(m) / SR; ir = r.normal(size=(2, m)) * np.exp(-6.9 * tt / room); ir[:, :int(.018 * SR)] = 0; ir = filt(filt(ir, 'low', bright), 'high', 220); ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
        wet = np.fft.irfft(np.fft.rfft(wet, axis=1) * np.fft.rfft(ir, s.n, axis=1), s.n, axis=1)
        x = loopf(dry + wet, lambda y: filt(y, 'high', 32)); return master(balance(x, .05 if s.bright else 0), lufs)


def kweight(x):
    return filt(x, 'high', 60) + .5 * filt(x, 'high', 1800, 1)


def balance(x, top):  # 低音太重（手機喇叭放不出來）就收一點，高音太暗就提一點
    X = np.fft.rfft(x, axis=1); f = np.fft.rfftfreq(x.shape[1], 1 / SR); p = (np.abs(X) ** 2).sum(0); lo, hi = 1 / (1 + (f / 140) ** 4), 1 / (1 + (3200 / (f + 1)) ** 4); gl = gh = 0.; share = lambda a, b, q: q[(f >= a) & (f < b)].sum() / q.sum()
    for _ in range(40):
        q = p * 10 ** ((gl * lo + gh * hi) / 10); ok = 1
        if share(0, 150, q) > .4 and gl > -6: gl -= .5; ok = 0
        if top and share(3000, 16000, q) < top and gh < 8: gh += .5; ok = 0
        if ok: break
    return np.fft.irfft(X * 10 ** ((gl * lo + gh * hi) / 20), x.shape[1], axis=1)


def master(x, lufs):
    # 匯流排輕壓縮 → 調到一致的響度 → 前視限幅（不破音）
    e = np.sqrt(loopf((x ** 2).mean(0, keepdims=True), lambda y: filt(y, 'low', 6, 1))[0].clip(1e-9)); th = np.sqrt((e ** 2).mean()) * 1.1; x = x * np.minimum(1, (th / e) ** .3)
    for _ in range(2):
        x = x * db(lufs) / (loud(kweight(x)) * .72 + 1e-9); pk = np.abs(x).max(0); k = 240; w = np.lib.stride_tricks.sliding_window_view(np.pad(pk, (k, k), 'wrap'), 2 * k + 1).max(1) if len(pk) < 4_000_000 else pk; g = np.minimum(1, .89 / w.clip(1e-9)); ker = np.hanning(2 * k + 1); ker /= ker.sum(); g = np.fft.irfft(np.fft.rfft(g) * np.fft.rfft(np.roll(np.pad(ker, (0, len(g) - len(ker))), -k)), len(g)); x = x * g
    return x.clip(-.95, .95)


# ================= 合成器音色 =================
def env(n, a, d, s, r, hold):
    t = np.arange(n) / SR; e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-3))); k = t > hold; e[k] *= np.exp(-(t[k] - hold) / max(r, 1e-3) * 4); return e


def saw(f, n, ph):  # polyBLEP 鋸齒波，高音不會有雜音
    dt = f / SR; p = (ph + np.arange(n) * dt) % 1; y = 2 * p - 1; a = p < dt; b = p > 1 - dt; u = p[a] / dt; y[a] -= u + u - u * u - 1; u = (p[b] - 1) / dt; y[b] -= u * u + u + u + 1; return y


def hz(m): return 440 * 2 ** ((m - 69) / 12)


def sweep(y, lo, hi, e):  # 會動的低通：在幾個固定截止頻率之間平滑切換；e：0～1 的包絡
    fs = np.geomspace(lo, hi, 5); b = np.stack([filt(y, 'low', min(f, 20000)) for f in fs]); q = e.clip(0, 1) * 4; i = np.minimum(3, q.astype(int)); u = q - i
    return np.take_along_axis(b, i[None, None, :].repeat(y.shape[0], 1), 0)[0] * (1 - u) + np.take_along_axis(b, i[None, None, :].repeat(y.shape[0], 1) + 1, 0)[0] * u


def supersaw(m, dur, rng, voices=7, det=.16, lo=600, hi=9000, a=.005, d=.35, s=.7, r=.18, fd=.4, fs=.55, sub=0):
    n = int((dur + r * 1.3) * SR); y = np.zeros((2, n))
    for i in range(voices):
        o = (i / max(1, voices - 1) * 2 - 1); v = saw(hz(m + o * det), n, rng.random()); q = (o * .8 + 1) * np.pi / 4; g = .7 if voices > 1 and i != voices // 2 else 1; y += g * v * np.array([[np.cos(q)], [np.sin(q)]])
    if sub: y += sub * np.sin(2 * np.pi * hz(m - 12) * np.arange(n) / SR)
    t = np.arange(n) / SR; return sweep(y, lo, hi, fs + (1 - fs) * np.exp(-t / fd)) * env(n, a, d, s, r, dur) / voices ** .6


def pluck(m, rng, d=.28, hi=7000, det=.08, lo=300): return supersaw(m, .06, rng, 3, det, lo, hi, .002, d, 0, d * 2.2, d * .45, 0)


def fmbell(m, dur=.9, ratio=3.01, idx=2.2):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m); return np.sin(2 * np.pi * f * t + idx * np.exp(-t * 7) * np.sin(2 * np.pi * f * ratio * t)) * np.exp(-t * 4.5 / dur) * np.minimum(1, t / .003)


def subbass(m, dur, drive=1.6, saws=.25, rng=None):
    n = int((dur + .04) * SR); t = np.arange(n) / SR; y = np.sin(2 * np.pi * hz(m) * t); y = np.tanh(y * drive)
    if saws: y += saws * filt(saw(hz(m), n, 0) + saw(hz(m) * 1.006, n, .3), 'low', 900)
    return y * env(n, .004, 9, 1, .04, dur)


def reese(m, dur, rng, wob=0, spb=.5):
    n = int((dur + .05) * SR); t = np.arange(n) / SR; y = sum(saw(hz(m + o), n, rng.random()) for o in (-.14, 0, .13)) + 1.3 * np.sin(2 * np.pi * hz(m) * t); y = np.stack([y, y]); e = .5 - .5 * np.cos(2 * np.pi * t / (spb * wob)) if wob else np.exp(-t * 3) * .6 + .3
    return np.tanh(sweep(y, 160, 4200, e) * .9) * env(n, .004, 9, 1, .05, dur)


def kick(kind='house'):
    f1, f0, k, d, L = {'house': (165, 47, 34, 7.5, .42), 'big': (220, 44, 40, 5.2, .55), 'soft': (120, 46, 28, 9, .4), '808': (110, 41, 30, 2.6, 1.1)}[kind]; t = np.arange(int(L * SR)) / SR; ph = 2 * np.pi * (f0 * t + (f1 - f0) / k * (1 - np.exp(-k * t))); y = np.sin(ph) * np.exp(-t * d); y += .35 * np.random.default_rng(1).normal(size=len(t)) * np.exp(-t * 320); return np.tanh(y * 1.7) * np.minimum(1, (L - t) / .02)


def clap():
    r = np.random.default_rng(3); t = np.arange(int(.32 * SR)) / SR; e = sum(np.where(t >= o, np.exp(-(t - o) * 190), 0) for o in (0, .011, .022)) * .6 + np.where(t > .03, np.exp(-(t - .03) * 19), 0); y = r.normal(size=(2, len(t))) * e; return filt(filt(y, 'high', 900), 'low', 7800)


def snare():
    r = np.random.default_rng(4); t = np.arange(int(.35 * SR)) / SR; return np.tanh(1.3 * (np.sin(2 * np.pi * (185 * t + 1.6 * (1 - np.exp(-60 * t)))) * np.exp(-t * 22) + filt(r.normal(size=(2, len(t))), 'high', 1500) * np.exp(-t * 15) * .75))


def hat(op=False):
    r = np.random.default_rng(5 + op); t = np.arange(int((.32 if op else .07) * SR)) / SR; sq = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (3170, 4270, 5330, 6310, 7450)) * .12; return filt(r.normal(size=(2, len(t))) * .8 + sq, 'high', 7600) * np.exp(-t * (11 if op else 70))


def crash():
    r = np.random.default_rng(9); t = np.arange(int(2.4 * SR)) / SR; return filt(r.normal(size=(2, len(t))), 'high', 4200) * np.exp(-t * 2.2) * np.minimum(1, t / .002)


def riser(sec):
    r = np.random.default_rng(11); n = int(sec * SR); u = np.linspace(0, 1, n); return sweep(r.normal(size=(2, n)), 400, 12000, u) * u ** 2.2


def amp(x):  # 吉他音箱：輕微失真＋切掉刺耳的高頻
    x = filt(x, 'high', 95); k = np.sqrt((x ** 2).mean()) * 3 + 1e-9; return filt(np.tanh(x / k * 1.2), 'low', 5600)


def warm(x): return filt(x, 'low', 6800, 1)


def tape(x): return filt(filt(np.tanh(x / (np.abs(x).max() + 1e-9) * 1.5), 'low', 4200), 'high', 110)
