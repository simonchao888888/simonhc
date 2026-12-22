"""B5.0 新增與重做的模型。沿用 build_models.py 的工具函式。用法：python build_models_b50.py <輸出資料夾> [模型…]"""
import os
_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_models.py')).read()
_a, _b = _src.split('# ───────── 模型 ─────────'); exec(_a); exec(_b.split('\nALL = [')[0]); _run = _b.split('\nfor f in ALL:')[1]

def _legs(w, d, h, x, y, mat='wood', splay=.03, r0=.012, r1=.02):
    for sx in (-1, 1):
        for sy in (-1, 1): leg(sx * (x + splay), sy * (y + splay), 0, sx * x, sy * y, h, r0, r1, mat)
# ── 沙發 ──
def sofa_nordic(w=2.1, n=2):
    d = .86; arm = .13; inner = w - 2 * arm; _legs(w, d, .17, w / 2 - .14, .3)
    soft(w - .04, d - .06, .14, 0, 0, .15, 'fabric', .04, .006, n=12); s = []
    for sx in (-1, 1): s.append(soft(arm, d, .4, sx * (w / 2 - arm / 2), 0, .2, 'fabric', .055, .012))
    soft(inner + .1, .16, .5, 0, d / 2 - .09, .25, 'fabric', .06, .01, rot=(-.1, 0, 0)); cw = inner / n
    for i in range(n):
        x = -inner / 2 + cw * (i + .5); s.append(soft(cw - .006, d - .14, .17, x, -.07, .28, 'fabric', .06, .03, pipe=True)); soft(cw - .02, .17, .42, x, .2, .43, 'fabric', .075, .05, rot=(-.2, 0, 0), pipe=True)
    pillow(.46, -inner / 2 + .2, .04, .64, 'fabric2', (1.15, 0, .18)); pillow(.42, -inner / 2 + .46, -.03, .61, 'accentfab', (1.1, 0, -.12))
    if n > 1: drape(.5, 1.3, w / 2 - arm / 2 - .03, -.1, .74, s, 'throw', 1.57)
def sofa_two(): sofa_nordic(1.6, 2)
def _arcsofa(R0, d, a0, a1, z0, h, mat, r, seg=40, puff=.02, back=0):
    """沿圓弧掃掠的軟墊；R0 為內半徑，圓心在 (0,-R0-…)"""
    n = seg; pr = []; m = 24
    for i in range(m):
        a = i / m * 6.2832; cx, cy = math.cos(a), math.sin(a); k = 3.2; q = (abs(cx) ** k + abs(cy) ** k) ** (-1 / k); pr.append((cx * q * d / 2, cy * q * h / 2))
    vs, fs = [], []
    for j in range(n + 1):
        t = j / n; a = a0 + (a1 - a0) * t; e = min(1, min(t, 1 - t) * (a1 - a0) * R0 / r); s = max(.02, (1 - (1 - e) ** 2) ** .5)
        for u, v in pr:
            rr = R0 + d / 2 + u * (.55 + .45 * s); z = z0 + h / 2 + v * s + (puff * max(0, v / h * 2) * (1 - (2 * u / d) ** 2)) + back * max(0, math.sin((t) * math.pi)) ** .6 * max(0, v / h + .5); vs.append((rr * math.cos(a), rr * math.sin(a), z))
    for j in range(n):
        for i in range(m): k = (i + 1) % m; fs.append((j * m + i, j * m + k, (j + 1) * m + k, (j + 1) * m + i))
    fs += [tuple(reversed(range(m))), tuple(n * m + i for i in range(m))]
    me = bpy.data.meshes.new('q'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, mat); ob.modifiers.new('s', 'SUBSURF').levels = 1; apply_mods(ob); ob.data.shade_smooth(); box_uv(ob); return ob
def sofa_curve():
    R0 = 1.45; a = .80; c = math.pi / 2; obs = [_arcsofa(R0, .92, c - a, c + a, .06, .36, 'fabric', .34, puff=.05), _arcsofa(R0 + .56, .40, c - a - .02, c + a + .02, .30, .42, 'fabric', .4, puff=.02, back=.06), _arcsofa(R0 + .1, .7, c - a + .1, c + a - .1, .0, .08, 'dark', .3, puff=0)]
    for o in obs: place(o, 0, -R0 - .52, 0)
    ob = lathe([(.0, 0), (.08, .01), (.13, .06), (.15, .13), (.13, .2), (.08, .25), (0, .26)], .42, .02, .43, 'fabric2', 36); pillow(.46, -.62, .02, .66, 'fabric3', (1.15, 0, .28)); drape(.5, 1.1, -.2, -.1, .72, obs[:2], 'throw', .2)
def sofa_lux():
    w, d = 2.2, .92
    for sx in (-1, 1):
        box(.02, d - .16, .012, sx * (w / 2 - .16), 0, 0, 'brass', .002)
        for sy in (-1, 1): box(.02, .02, .15, sx * (w / 2 - .16), sy * (d / 2 - .09), 0, 'brass', .002)
    soft(w - .02, d - .02, .16, 0, 0, .15, 'leather', .03, .004, n=12)
    for sx in (-1, 1): soft(.12, d, .4, sx * (w / 2 - .06), 0, .22, 'leather', .04, .01, pipe=True)
    soft(w - .2, .14, .5, 0, d / 2 - .08, .28, 'leather', .045, .01, pipe=True); cw = (w - .25) / 2
    for i in range(2): x = (i - .5) * cw; soft(cw - .006, d - .15, .17, x, -.07, .29, 'leather', .05, .03, pipe=True, wr=.005); soft(cw - .014, .16, .38, x, .2, .44, 'leather', .06, .045, rot=(-.18, 0, 0), pipe=True, wr=.006)
    pillow(.46, -.72, .04, .64, 'fabric2', (1.15, 0, .2)); pillow(.42, -.46, -.03, .61, 'accentfab', (1.1, 0, -.12)); pillow(.46, .74, .04, .64, 'fabric2', (1.15, 0, -.2))
def _tuft(w, h, cols, rows, mat='leather', depth=.05):
    nx, ny = 72, 30; vs, fs = [], []; P = [((c + (.5 if r % 2 else 0) + .25) / cols * w - w / 2, (r + .5) / rows * h) for r in range(rows) for c in range(cols)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = (i / nx - .5) * w; z = j / ny * h; dm = min((((x - a) / 1.0) ** 2 + (z - b) ** 2) ** .5 for a, b in P); e = min(w / 2 - abs(x), z, h - z); q = 1 - math.exp(-(dm / .055) ** 1.3)
            u = (x / w + .5) * cols; v = z / h * rows; cr = min(abs(((u + v / 2 + .25) % 1) - .5), abs(((u - v / 2 + .25) % 1) - .5)); vs.append((x, -depth * q * min(1, e / .04) - .012 * min(1, cr / .12), z))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('t'); me.from_pydata(vs, [], fs); me.update(); ob = add(me, mat); me.shade_smooth(); box_uv(ob)
    for a, b in P:
        if abs(a) < w / 2 - .02: place(lathe([(0, 0), (.011, .001), (.008, .006), (0, .008)], mat=mat, seg=10), a, -.004, b, (math.pi / 2, 0, 0))
    return ob
def sofa_chester():
    w, d = 2.2, .92
    for sx in (-1, 1):
        for sy in (-1, 1): lathe([(0, 0), (.022, 0), (.034, .03), (.026, .06), (.038, .09), (0, .09)], sx * (w / 2 - .15), sy * .34, 0, 'wood', 24)
        soft(.2, d - .04, .42, sx * (w / 2 - .13), 0, .09, 'leather', .05, .012); ob = lathe([(0, 0), (.09, 0), (.115, .02), (.12, .06), (.12, d - .1), (.115, d - .06), (.09, d - .04), (0, d - .04)], mat='leather', seg=30); place(ob, sx * (w / 2 - .12), d / 2 - .02, .57, (math.pi / 2, 0, 0))
        for k in range(12): t = k / 12 * 6.283; place(lathe([(0, 0), (.007, .001), (.005, .005), (0, .006)], mat='brass', seg=8), sx * (w / 2 - .12) + .085 * math.cos(t), -d / 2 + .02, .57 + .085 * math.sin(t), (math.pi / 2, 0, 0))
    soft(w - .06, d - .04, .17, 0, 0, .09, 'leather', .03, .005); soft(w - .3, .16, .46, 0, d / 2 - .09, .2, 'leather', .05, .01); ob = lathe([(0, 0), (.1, 0), (.12, .02), (.12, w - .3), (.1, w - .28), (0, w - .28)], mat='leather', seg=30); place(ob, -(w - .28) / 2, d / 2 - .12, .57, (0, math.pi / 2, 0))
    place(_tuft(w - .46, .34, 8, 3), 0, d / 2 - .19, .36); cw = (w - .46) / 3
    for i in range(3): soft(cw - .004, .68, .17, (i - 1) * cw, -.1, .25, 'leather', .045, .028, pipe=True, wr=.006)
    pillow(.45, -.62, .06, .62, 'fabric2', (1.15, 0, .2)); pillow(.45, .6, .06, .62, 'accentfab', (1.15, 0, -.2))
def armchair_leather():
    w, d = .79, .76; _legs(w, d, .19, .28, .26, 'wood', .03, .013, .022); soft(w - .05, d - .06, .15, 0, 0, .17, 'leather', .035, .005, n=12)
    for sx in (-1, 1): soft(.11, d - .02, .36, sx * (w / 2 - .055), 0, .24, 'leather', .045, .012, pipe=True)
    soft(w - .18, .13, .5, 0, d / 2 - .09, .28, 'leather', .05, .012, rot=(-.12, 0, 0)); soft(w - .23, d - .15, .17, 0, -.07, .28, 'leather', .055, .035, pipe=True, wr=.006); soft(w - .25, .15, .4, 0, .17, .43, 'leather', .06, .04, rot=(-.2, 0, 0), pipe=True, wr=.006)
def chair_wish():
    lathe([(0, 0), (.2, 0), (.22, .012), (.215, .03), (0, .034)], 0, -.01, .425, 'cord', 40, (1.08, .98))
    for sx in (-1, 1): leg(sx * .21, -.2, 0, sx * .2, -.17, .44, .012, .018); tube([(sx * .2, .2, 0), (sx * .19, .19, .42), (sx * .22, .13, .6), (sx * .27, .02, .73)], .014, 'wood', seg=12); leg(sx * .2, -.17, .25, sx * .195, .19, .25, .008, .008)
    tube([(.29 * math.cos(a), .03 + .25 * math.sin(a), .735 + .02 * math.sin(a)) for a in [math.radians(-28 + i * 236 / 22) for i in range(23)]], .015, 'wood', seg=12); leg(0, .2, .44, 0, .24, .6, .01, .012); leg(0, .24, .6, -.06, .275, .75, .012, .008); leg(0, .24, .6, .06, .275, .75, .012, .008); leg(-.2, -.17, .4, .2, -.17, .4, .009, .009); leg(-.19, .19, .36, .19, .19, .36, .009, .009)
# ── 茶几、桌 ──
def coffee_nordic():
    disc(.45, .035, 0, 0, .365, 'wood', .012, 72)
    for i in range(3): a = i * 2.094 + .52; disc(.075, .366, .27 * math.cos(a), .27 * math.sin(a), 0, 'wood', .01, 36)
    books(-.13, .06, .4, 2, .25, .3); vase(.16, .06, .4, .75, 'glasspot'); twigs(.16, .06, .56, .32, 7, 12, .24, .045); bowl(.05, -.2, .4, .09, 'ceramic')
def coffee_block():
    box(1.05, .6, .32, 0, 0, .0, 'stone', .012, along=0, seg=3); books(-.24, .02, .32, 2, .28, .1); bowl(-.24, .02, .372, .1, 'ceramic')
    for x, y, h in ((.18, .05, .11), (.28, -.04, .16), (.3, .1, .08)): cyl(.034, h, x, y, .32, 'linen', seg=24); cyl(.002, .012, x, y, .32 + h, 'dark', seg=6)
def coffee_brass():
    disc(.48, .035, 0, 0, .345, 'stone', .008, 72); lathe([(0, 0), (.27, 0), (.27, .345), (0, .345)], 0, 0, 0, 'brass', 72); disc(.29, .015, 0, 0, 0, 'brass'); books(-.16, .02, .38, 2, .27, .2); vase(.16, .06, .38, .72, 'brass'); twigs(.16, .06, .54, .2, 10, 14, .15, .05); cyl(.035, .07, .1, -.22, .38, 'glasspot', .04, 24)
def coffee_iron():
    w, d = 1.1, .62
    for i in range(4): box(w, d / 4 - .003, .04, 0, -d / 2 + d / 8 + i * d / 4, .38, 'wood', .004)
    for sx in (-1, 1):
        for sy in (-1, 1): box(.03, .03, .38, sx * (w / 2 - .03), sy * (d / 2 - .03), 0, 'iron', .002)
        for z in (.09, .35): box(.02, d - .08, .02, sx * (w / 2 - .03), 0, z, 'iron', .001)
    for sy in (-1, 1):
        for z in (.09, .35): box(w - .08, .02, .02, 0, sy * (d / 2 - .03), z, 'iron', .001)
    box(w - .08, d - .08, .012, 0, 0, .1, 'iron', .001); books(-.25, 0, .112, 3, .28); box(.34, .26, .16, .22, 0, .112, 'dark', .01); vase(.22, .03, .42, .7, 'ceramic'); twigs(.22, .03, .58, .2, 12, 12, .26, .05); books(-.2, 0, .42, 2, .25, .3)
def table_small():
    box(1.2, .75, .03, 0, 0, .72, 'wood', .012, seg=3); box(1.0, .55, .05, 0, 0, .67, 'wood', .006)
    for sx in (-1, 1):
        for sy in (-1, 1): leg(sx * .53, sy * .31, 0, sx * .48, sy * .27, .7, .016, .026)
    vase(0, 0, .75, .75); twigs(0, 0, .93, .26, 9, 12, .2, .045)
def desk_oak():
    box(1.2, .6, .03, 0, 0, .71, 'wood', .008); box(1.1, .5, .09, 0, .02, .62, 'wood', .005, along=0); [box(.52, .015, .08, sx * .27, -.235, .625, 'wood', .002, along=0) for sx in (-1, 1)]
    for sx in (-1, 1):
        for sy in (-1, 1): leg(sx * .55, sy * .26, 0, sx * .52, sy * .23, .64, .014, .022)
    box(.56, .02, .33, -.05, .16, .86, 'screen', .004); box(.04, .03, .13, -.05, .18, .74, 'dark'); box(.22, .16, .01, -.05, .16, .74, 'dark'); box(.42, .13, .014, -.05, -.1, .74, 'linen', .004); lathe([(0, 0), (.05, 0), (.05, .01), (.006, .015), (.006, .3), (0, .3)], .46, .16, .74, 'brass', 20); lathe([(.03, .05), (.09, 0), (.088, 0), (.028, .048)], .46, .16, 1.0, 'shade', 30)
# ── 收納 ──
def shelf_iron():
    w, d, h = 1.2, .36, 2.05
    for sx in (-1, 1):
        for sy in (-1, 1): box(.028, .028, h, sx * (w / 2 - .014), sy * (d / 2 - .014), 0, 'iron', .001)
        box(.02, d - .05, .02, sx * (w / 2 - .014), 0, h - .02, 'iron', 0)
    for z in (.12, .52, .92, 1.32, 1.72): box(w - .02, d - .01, .03, 0, 0, z, 'wood', .003, along=0)
    tube([(-w / 2 + .02, d / 2 - .01, .14), (w / 2 - .02, d / 2 - .01, 1.72)], .005, 'iron'); tube([(w / 2 - .02, d / 2 - .01, .14), (-w / 2 + .02, d / 2 - .01, 1.72)], .005, 'iron')
    upright_books(-.5, -.12, 0, .95); vase(.3, 0, .95, .9, 'dark'); upright_books(.05, .5, 0, 1.35); bowl(-.35, 0, 1.35, .13, 'ceramic'); box(.38, .28, .22, -.3, 0, .55, 'dark', .01); box(.38, .28, .22, .25, 0, .55, 'linen', .01); vase(-.3, 0, 1.75, .85); twigs(-.3, 0, 1.96, .22, 12, 12, .24, .05); books(.25, 0, 1.75, 4); box(.42, .3, .26, .0, 0, .15, 'wood', .01)
def wardrobe_two():
    w = 1.2; box(w, .58, 2.4, 0, .01, 0, 'lacquer', .004); box(w - .02, .52, .06, 0, .01, 0, 'dark')
    for i in range(2): box(w / 2 - .006, .02, 2.32, (i - .5) * w / 2, -.29, .065, 'lacquer' if i else 'wood', .004, along=2)
    for x in (-.03, .03): box(.014, .024, .9, x, -.31, .75, 'brass', .004)
def media_low():
    w = 1.6; box(w, .4, .3, 0, 0, .13, 'wood', .008, along=0); [box(w / 3 - .008, .016, .27, (i - 1) * w / 3, -.2, .145, 'wood', .003, along=0) for i in range(3)]; _legs(w, .4, .14, w / 2 - .12, .13, 'wood', .02, .01, .016)
    box(1.12, .03, .65, 0, .12, .52, 'screen', .005); box(.4, .18, .01, 0, .1, .43, 'dark'); box(.05, .03, .1, 0, .13, .44, 'dark'); vase(-.68, 0, .43, .7)
# ── 燈 ──
def lamp_arc():
    disc(.17, .045, -.75, .1, 0, 'stone'); pts = [(-.75, .1, .04)] + [(-.75 + .02 * t, .1, .04 + 1.3 * t / 4) for t in range(1, 4)] + [(-.7 + .72 * (1 - math.cos(a)), .1 - .1 * a / 2, 1.2 + .72 * math.sin(a)) for a in [i / 14 * 2.35 for i in range(15)]]; tube(pts, .011, 'brass', seg=12); e = pts[-1]
    lathe([(.17, 0), (.165, .02), (.13, .1), (.06, .16), (.02, .18), (0, .185)], e[0], e[1], e[2] - .16, 'brass', 48); lathe([(0, 0), (.1, .01), (.1, .03), (0, .04)], e[0], e[1], e[2] - .13, 'light', 28)
def lamp_paper():
    disc(.16, .03, 0, 0, 0, 'wood'); cyl(.011, 1.2, 0, 0, .03, 'wood', seg=14); p = [(max(.05, .24 * math.sin(math.pi * (i + .6) / 23.2)) + (.0035 if i % 2 else 0), .24 - .24 * math.cos(math.pi * (i + .6) / 23.2)) for i in range(23)]; lathe(p, 0, 0, 1.12, 'paperlight', 40)
def lamp_mush():
    lathe([(0, 0), (.07, 0), (.075, .015), (.05, .05), (.04, .16), (0, .16)], 0, 0, 0, 'ceramic', 36); lathe([(.14, 0), (.142, .02), (.12, .075), (.07, .11), (0, .125)], 0, 0, .16, 'shade', 44); lathe([(0, 0), (.03, .01), (.03, .03), (0, .04)], 0, 0, .165, 'light', 12)
def pendant_iron():
    cyl(.05, .025, 0, 0, 1.175, 'iron'); cyl(.005, .9, 0, 0, .27, 'iron', seg=8); lathe([(.03, .29), (.045, .27), (.05, .2), (.13, .17), (.22, .09), (.25, .0), (.244, .0), (.21, .085), (.12, .16), (.03, .19)], 0, 0, 0, 'iron', 56); lathe([(0, 0), (.035, .015), (.04, .05), (.015, .09), (0, .09)], 0, 0, .07, 'light', 20)
def pendant_globe():
    cyl(.05, .02, 0, 0, 1.18, 'brass'); cyl(.004, .9, 0, 0, .3, 'brass', seg=8); cyl(.03, .04, 0, 0, .27, 'brass'); lathe([(.14 * math.sin(math.pi * i / 20), .14 - .14 * math.cos(math.pi * i / 20)) for i in range(21)], 0, 0, .0, 'paperlight', 40)
# ── 臥室 ──
def _bed(w, slat=False):
    L = 2.08; box(w + .08, L, .16, 0, 0, .1, 'wood', .015, along=0); box(w - .2, L - .25, .1, 0, 0, 0, 'dark')
    if slat:
        box(w + .5, .03, 1.02, 0, L / 2 + .02, .0, 'wood', .004, along=0); n = int((w + .5) / .05)
        for i in range(n): box(.028, .022, 1.0, -(w + .5) / 2 + .025 + i * (w + .45) / (n - 1), L / 2 - .005, .02, 'wood', .003, along=2)
        soft(w, .09, .42, 0, L / 2 - .07, .5, 'fabric', .04, .02, wr=.004)
    else:
        n = max(2, round(w / .6))
        for i in range(n): soft((w + .12) / n - .006, .11, .86, -(w + .12) / 2 + (w + .12) / n * (i + .5), L / 2, .2, 'fabric', .05, .03, wr=.004)
    m = soft(w - .02, L - .12, .26, 0, -.06, .25, 'linen', .06, .01)
    ob = soft(w + .12, L * .7, .15, 0, -L * .15 - .05, .44, 'duvet', .07, .05, n=52, wr=0)
    sd = R.random() * 9
    for v in ob.data.vertices:
        c = v.co; e = abs(c.x) / (w / 2 + .06); f = noise.noise(Vector((c.x * 2.2 + sd, c.y * 1.5, 0))); g = 1 - abs(noise.noise(Vector((c.x * 3.4 + f * 1.4, c.y * 2.3 - f, sd)))) * 2.4; top = max(0, min(1, (c.z - .5) * 14))
        c.z += top * (.022 * max(0, g) ** 2 + .018 * f)
        if e > .9: k = (e - .9) / .1; c.z -= .22 * k ** .6 * max(0, min(1, (c.z - .28) * 6)); c.x *= 1 + .012 * noise.noise(Vector((c.y * 9, sd, 1)))
    soft(w + .13, .4, .11, 0, L * .15, .5, 'linen', .05, .025, n=26, wr=.012)
    from mathutils.bvhtree import BVHTree
    tr = BVHTree.FromPolygons([v.co[:] for v in ob.data.vertices], [p.vertices[:] for p in ob.data.polygons]); nx, ny = 70, 22; tw, tl = w + .19, .6; vs, fs = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = (i / nx - .5) * tw; y = -L * .33 + (j / ny - .5) * tl + .012 * math.sin(x * 9); hx = min(abs(x), w / 2 + .045); hit = tr.ray_cast(Vector((math.copysign(hx, x), y, 2)), Vector((0, 0, -1))); z = (hit[0].z if hit[0] else .55) + .024 + .006 * noise.noise(Vector((x * 7, y * 9, 3)))
            if abs(x) > w / 2 + .045: z -= (abs(x) - w / 2 - .045) * 5
            vs.append((x, y, z))
    for j in range(ny):
        for i in range(nx): q = j * (nx + 1) + i; fs.append((q, q + 1, q + nx + 2, q + nx + 1))
    me = bpy.data.meshes.new('th'); me.from_pydata(vs, [], fs); me.update(); th = add(me, 'throw'); th.modifiers.new('t', 'SOLIDIFY').thickness = -.012; apply_mods(th); th.data.shade_smooth(); box_uv(th, 0)
    ps = [-.25, .25] if w > 1.3 else [0]
    for q in ps: pillow(.66, q * w, L / 2 - .28, .69, 'linen', (.72, 0, 0), .85); pillow(.5, q * w * .92, L / 2 - .47, .71, 'fabric2', (.98, 0, .05 if q < 0 else -.06), .95)
    if w > 1.3: pillow(.36, .04, L / 2 - .62, .68, 'accentfab', (1.05, 0, .04), 1)
def bed(): _bed(1.8)
def bed_double(): _bed(1.5)
def bed_single(): _bed(1.05)
def bed_slat(): _bed(1.6, True)
def nightstand():
    box(.48, .4, .3, 0, 0, .16, 'wood', .01, along=0); box(.45, .016, .135, 0, -.2, .17, 'wood', .003, along=0); box(.45, .016, .135, 0, -.2, .315, 'wood', .003, along=0); [box(.1, .012, .008, 0, -.213, z, 'brass', .002) for z in (.29, .435)]
    _legs(.48, .4, .17, .19, .15, 'wood', .015, .009, .014); books(.12, .08, .46, 2, .15, .2)
def bench():
    soft(1.2, .42, .13, 0, 0, .32, 'fabric', .05, .02, pipe=True, wr=.003); box(1.12, .36, .03, 0, 0, .3, 'wood', .004); _legs(1.2, .4, .31, .5, .14, 'wood', .03, .013, .02)
# ── 衛浴 ──
def _faucet(x, y, z, mat='brass'):
    for s, r in ((-.09, .022), (0, .026), (.09, .022)): place(cyl(r, .012, mat=mat, seg=24), x + s, y, z, (math.pi / 2, 0, 0))
    tube([(x, y, z), (x, y - .15, z), (x, y - .175, z - .012), (x, y - .18, z - .04)], .0105, mat, seg=12)
    for s in (-.09, .09): tube([(x + s, y, z), (x + s, y - .05, z)], .013, mat, seg=12); tube([(x + s, y - .045, z), (x + s, y - .045, z + .05)], .005, mat)
def _vanity(w, two=False):
    box(w, .47, .36, 0, .015, .38, 'wood', .005, along=0); box(w + .02, .51, .07, 0, 0, .74, 'stone', .004, along=0); n = 2
    for i in range(n): box(w - .012, .016, .172, 0, -.226, .388 + i * .178, 'wood', .003, along=0)
    box(w, .015, .2, 0, .247, .81, 'stone', .001, along=0); bx = 0 if w < 1 else -.12 * 0 + w * .14
    box(.46, .33, .1, bx, -.01, .81, 'porcelain', .022, seg=4); box(.41, .28, .004, bx, -.01, .9085, 'basin', .001); _faucet(bx, .24, 1.02)
    # 鏡櫃：側板、鏡門、上下燈帶
    m = w - .02; box(m, .13, .78, 0, .185, 1.2, 'wood', .003, along=0); k = 2 if w < 1 else 3
    for i in range(k): box(m / k - .004, .012, .77, -m / 2 + m / k * (i + .5), .114, 1.205, 'mirror', .002)
    box(m - .04, .012, .006, 0, .2, 1.193, 'light', 0); box(m - .04, .012, .006, 0, .2, 1.982, 'light', 0)
    lathe([(0, 0), (.028, 0), (.03, .01), (.03, .1), (.012, .12), (.012, .145), (0, .145)], -w / 2 + .1, .1, .81, 'dark', 20); lathe([(0, 0), (.028, 0), (.03, .01), (.03, .08), (.012, .1), (.012, .125), (0, .125)], -w / 2 + .18, .11, .81, 'accent', 20)
    if w > 1: vase(-w / 2 + .3, .03, .81, .72, 'dark'); twigs(-w / 2 + .3, .03, .98, .42, 9, 16, .24, .055); box(.36, .2, .05, -.2, 0, .3, 'linen', .02) if False else None
    else: vase(w / 2 - .1, .1, .81, .42, 'ceramic'); twigs(w / 2 - .1, .1, .91, .2, 6, 10, .1, .035)
def vanity(): _vanity(.8)
def vanity_wide(): _vanity(1.2)
def toilet():
    lathe([(0, 0), (.13, 0), (.14, .02), (.15, .16), (.178, .3), (.188, .37), (.186, .4), (0, .4)], 0, -.1, 0, 'porcelain', 52, (1, 1.36)); lathe([(0, 0), (.186, 0), (.192, .008), (.19, .026), (.17, .036), (0, .04)], 0, -.1, .4, 'porcelain', 52, (1, 1.34)); box(.36, .3, .4, 0, .18, 0, 'porcelain', .04, seg=5); box(.375, .175, .36, 0, .255, .38, 'porcelain', .035, seg=5); box(.37, .17, .025, 0, .255, .735, 'porcelain', .01, seg=3); cyl(.022, .005, 0, .25, .76, 'steel', seg=24)
    cyl(.05, .1, .32, .28, .62, 'paper', seg=24, rot=(0, math.pi / 2, 0)); tube([(.26, .345, .64), (.26, .28, .64), (.44, .28, .64)], .006, 'brass')
def _shower(w, d):
    """背牆在 +Y、側牆在 +X；玻璃在 -X 與 -Y，-Y 側留出入口"""
    box(w, d, .035, 0, 0, 0, 'tray', .004); box(.5, .06, .004, .0, d / 2 - .1, .035, 'steel', .001); h = 1.98; t = .009
    box(t, d - .02, h, -w / 2 + .01, .0, .03, 'glass', 0); box(w * .42, t, h, -w / 2 + w * .21, -d / 2 + .01, .03, 'glass', 0); place(box(t, w * .5, h - .02, mat='glass', bev=0), w / 2 - .02, -d / 2 - w * .16, .04, (0, 0, .62))
    for x, y in ((-w / 2 + .01, d / 2 - .02), (-w / 2 + .01, -d / 2 + .012), (-w / 2 + w * .42, -d / 2 + .012)): box(.014, .014, h + .01, x, y, .03, 'brass', .001)
    box(.014, d, .014, -w / 2 + .01, 0, h + .03, 'brass', .001); box(w * .42, .014, .014, -w / 2 + w * .21, -d / 2 + .01, h + .03, 'brass', .001)
    x = .12 * w; y = d / 2 - .03; tube([(x, y, 1.0), (x, y, 2.05), (x, y - .03, 2.1), (x, y - .33, 2.12)], .0115, 'brass', seg=12); disc(.125, .01, x, y - .33, 2.075, 'brass', .003); cyl(.014, .03, x, y - .33, 2.085, 'brass'); box(.28, .045, .05, x, y - .01, .98, 'brass', .02, seg=4)
    for s in (-.15, .15): place(cyl(.024, .035, mat='brass', seg=24), x + s, y - .01, 1.005, (0, math.pi / 2 * (1 if s > 0 else -1), 0))
    tube([(x + .06, y - .03, .98), (x + .1, y - .07, .72), (x + .17, y - .07, .66), (x + .23, y - .05, .8), (x + .2, y - .04, 1.45)], .007, 'steel', seg=10); place(cyl(.02, .19, mat='brass', r2=.03), x + .2, y - .04, 1.42, (.35, 0, 0))
    sx = w / 2 - .012; box(.012, .34, .3, sx, .02, 1.12, 'dark', .001); box(.05, .36, .012, sx - .02, .02, 1.12, 'stone', .001); [lathe([(0, 0), (.026, 0), (.026, .12), (.01, .14), (.01, .165), (0, .165)], sx - .035, .02 + q, 1.132, m, 18) for q, m in ((-.09, 'dark'), (0, 'accent'), (.09, 'linen'))]
def shower(): _shower(.9, .9)
def shower_wide(): _shower(1.2, .9)
def towel():
    tube([(-.28, .04, 0), (-.28, -.03, 0), (.28, -.03, 0), (.28, .04, 0)], .008, 'brass', seg=10); 
    for x, w, l in ((-.08, .3, .5), (.17, .14, .34)): soft(w, .035, l, x, -.03, -l + .015, 'linen' if w > .2 else 'throw', .015, .004, n=14, wr=.004)
# ── 廚具模組（寬×.62；可沿牆拼接）──
KD = .6
def _kbase(w, fronts=2, drawer=False):
    box(w, KD - .07, .1, 0, .025, 0, 'dark', 0); box(w, KD - .03, .74, 0, .01, .1, 'wood', 0, along=0); box(w, KD + .02, .035, 0, 0, .84, 'stone', .002, along=0)
    if drawer: [box(w - .005, .018, h - .005, 0, -.287, z, 'wood', .002, along=0) for z, h in ((.105, .29), (.4, .29), (.695, .125))]
    else: [box(w / fronts - .005, .018, .715, -w / 2 + w / fronts * (i + .5), -.287, .105, 'wood', .002, along=2) for i in range(fronts)]
def _ksplash(w, h=.6): box(w, .014, h, 0, KD / 2 - .002, .875, 'stone', 0, along=0)
def _kupper(w, n=2, z0=1.48, h=.86):
    box(w, .33, h, 0, .135, z0, 'wood', 0, along=0); [box(w / n - .005, .018, h - .005, -w / 2 + w / n * (i + .5), -.04, z0 + .002, 'wood', .002, along=2) for i in range(n)]; box(w, .014, .007, 0, .22, z0 - .006, 'light', 0)
def k_base(): _kbase(.6, 1, True); _ksplash(.6); _kupper(.6, 1); box(.26, .02, .36, .08, .27, .875, 'wood', .006, (-.12, 0, 0)); bowl(-.14, .08, .875, .1, 'ceramic')
def k_low(): _kbase(.6, 1, True); _ksplash(.6, .1); vase(-.02, .1, .875, .95, 'dark'); twigs(-.02, .1, 1.1, .5, 10, 16, .3, .055)
def _ksink(w, up):
    _kbase(w, 2); _ksplash(w, .6 if up else .1); box(.62, .4, .003, 0, -.02, .8755, 'steel', 0); box(.56, .34, .003, 0, -.02, .8775, 'basin', 0)
    tube([(0, .22, .875), (0, .22, 1.17), (0, .205, 1.215), (0, .165, 1.24), (0, .1, 1.24), (0, .06, 1.215), (0, .045, 1.17), (0, .045, 1.13)], .0125, 'brass', seg=14); cyl(.024, .05, 0, .22, .875, 'brass'); tube([(.024, .22, .91), (.075, .22, .935)], .007, 'brass'); lathe([(0, 0), (.028, 0), (.03, .01), (.03, .1), (.012, .12), (.012, .145), (0, .145)], .24, .2, .875, 'dark', 20)
    if up: _kupper(w, 2)
def k_sink(): _ksink(.9, False)
def k_sink_up(): _ksink(.9, True)
def k_hob():
    w = .8; _kbase(w, 1, True); _ksplash(w, .75); box(.72, .46, .008, 0, -.01, .875, 'screen', .003)
    for x, r in ((-.19, .085), (.19, .085)):
        tube([(x + r * math.cos(i / 28 * 6.283), .0 + r * math.sin(i / 28 * 6.283), .9) for i in range(28)], .006, 'iron', True)
        for k in range(4): a = k * 1.5708 + .785; tube([(x + .03 * math.cos(a), .03 * math.sin(a), .9), (x + .125 * math.cos(a), .125 * math.sin(a), .9), (x + .125 * math.cos(a), .125 * math.sin(a), .884)], .005, 'iron')
        disc(.042, .014, x, 0, .883, 'iron')
    for s in (-.05, .05): cyl(.016, .02, s, -.19, .883, 'steel')
    lathe([(0, 0), (.11, 0), (.125, .02), (.13, .11), (.135, .12), (.12, .12), (.115, .02), (0, .015)], -.19, 0, .907, 'ceramic', 40); disc(.13, .012, -.19, 0, 1.027, 'ceramic'); cyl(.014, .025, -.19, 0, 1.039, 'brass')
    box(w, .33, .62, 0, .135, 1.72, 'wood', 0, along=0); [box(w / 2 - .005, .018, .615, (i - .5) * w / 2, -.04, 1.722, 'wood', .002, along=2) for i in range(2)]; box(w - .04, .42, .05, 0, .09, 1.665, 'steel', .006); box(w - .2, .02, .004, 0, .02, 1.662, 'light', 0)
def k_corner(up=True):
    box(.6, .6, .74, .01, .01, .1, 'wood', 0); box(.62, .62, .035, 0, 0, .84, 'stone', .002, along=0); box(.55, .55, .1, .03, .03, 0, 'dark', 0); box(.62, .014, .6, 0, .3, .875, 'stone', 0, along=0); box(.014, .62, .6, .3, 0, .875, 'stone', 0, along=1); vase(.12, .12, .875, .9, 'ceramic'); twigs(.12, .12, 1.1, .3, 7, 12, .18, .045) if not up else None
    if up: box(.62, .33, .86, 0, .135, 1.48, 'wood', 0, along=0); box(.33, .3, .86, .135, -.17, 1.48, 'wood', 0, along=1)
def k_corner_low(): k_corner(False)
def k_tall():
    w = .6; box(w, KD - .02, 2.24, 0, .01, .1, 'wood', 0, along=2); box(w, KD - .07, .1, 0, .025, 0, 'dark', 0); [box(w - .005, .018, h - .005, 0, -.292, z, 'wood', .002, along=2) for z, h in ((.105, .55), (1.72, .62))]
    for z, h in ((.67, .59), (1.27, .44)): box(w - .012, .02, h, 0, -.293, z, 'screen', .003); box(w - .1, .012, h - .2, 0, -.302, z + .05, 'dark', .002); tube([(-.22, -.3, z + h - .11), (-.22, -.335, z + h - .11), (.22, -.335, z + h - .11), (.22, -.3, z + h - .11)], .007, 'steel'); box(.12, .003, .03, 0, -.304, z + h - .05, 'light', 0)
def fridge():
    box(.72, .64, 1.8, 0, .02, .02, 'steel', .01); [box(.355, .035, h - .006, sx * .18, -.325, z, 'steel', .008) for sx in (-1, 1) for z, h in ((.05, .68), (.735, 1.08))]; [box(.012, .012, .34, sx * .025, -.348, z, 'dark', .003) for sx in (-1, 1) for z in (.36, .8)]
# ── 軟件 ──
def art_trio():
    for x, w, h, c in ((-.83, .5, .7, 'canvas3'), (0, .95, .95, 'canvas2'), (.83, .5, .7, 'canvas3')): z = .48 - h / 2; box(w, .028, h, x, 0, z, 'wood', .003, along=2); box(w - .05, .012, h - .05, x, -.012, z + .025, c, .001, along=0)
def mirror_round():
    place(disc(.4, .02, mat='brass', bev=.004, seg=72), 0, .0, .4, (math.pi / 2, 0, 0)); place(disc(.385, .006, mat='mirror', bev=.001, seg=72), 0, -.018, .4, (math.pi / 2, 0, 0))
def plant_tall():
    lathe([(0, 0), (.14, 0), (.19, .06), (.22, .2), (.2, .36), (.15, .42), (.16, .44), (.145, .44), (.13, .4), (0, .39)], 0, 0, 0, 'ceramic', 44); disc(.13, .01, 0, 0, .39, 'soil'); tube([(0, 0, .39), (.03, .01, .8), (.0, .02, 1.2), (.05, .0, 1.55)], .013, 'bark')
    for i in range(8): a = i * .9; z = .95 + i * .09; twigs(.02, .01, z, .42, 5, 15, .5, .06)
def outdoor_set():
    for sx in (-1, 1): soft(.46, .46, .06, sx * .52, 0, .36, 'fabric', .025, .012, n=8); _l = [tube([(sx * .52 + a * .2, b * .2, 0), (sx * .52 + a * .19, b * .19, .36)], .009, 'iron') for a in (-1, 1) for b in (-1, 1)]; tube([(sx * .52 + sx * .22, -.2, .36), (sx * .52 + sx * .25, -.18, .72), (sx * .52 + sx * .25, .18, .72), (sx * .52 + sx * .22, .2, .36)], .01, 'iron')
    disc(.24, .02, 0, 0, .45, 'wood'); cyl(.012, .45, 0, 0, 0, 'iron'); disc(.15, .012, 0, 0, 0, 'iron'); vase(0, 0, .47, .5)

ALL = [sofa_nordic, sofa_two, sofa_curve, sofa_lux, sofa_chester, armchair_leather, chair_wish, coffee_nordic, coffee_block, coffee_brass, coffee_iron, table_small, desk_oak, shelf_iron, wardrobe_two, media_low, lamp_arc, lamp_paper, lamp_mush, pendant_iron, pendant_globe, bed, bed_double, bed_single, bed_slat, nightstand, bench, vanity, vanity_wide, toilet, shower, shower_wide, towel, k_base, k_low, k_sink, k_sink_up, k_hob, k_corner, k_corner_low, k_tall, fridge, art_trio, mirror_round, plant_tall, outdoor_set]
exec('for f in ALL:' + _run)
