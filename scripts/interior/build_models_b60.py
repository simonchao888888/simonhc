"""B6.0 家具模型：頂點 AO 烘焙、布料皺褶與垂墜、八風格專屬造型、生活物件、模擬舊屋況物件。
沿用 build_models.py／build_models_b50.py 的工具與造型；同名函式以本檔為準。
用法：python build_models_b60.py <輸出資料夾> [模型…]；接著用 optimize_b60.mjs 壓縮。"""
import os, bpy
import numpy as np
from mathutils.bvhtree import BVHTree
_here = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(_here, 'build_models.py')).read()
_a, _b = _src.split('# ───────── 模型 ─────────'); exec(_a); exec(_b.split('\nALL = [')[0])
exec(open(os.path.join(_here, 'build_models_b50.py')).read().split("_run = _b.split('\\nfor f in ALL:')[1]")[1].split('\nALL = [')[0])

# ═════════ 工具（覆寫舊版） ═════════
def _axis(h, r, seg, step, dense=None):
    """單軸取樣：兩端圓角加密，中間等距"""
    a = [-h + r * (1 - math.cos(math.pi / 2 * i / seg)) for i in range(seg + 1)] if r > 0 else [-h]
    m = max(1, round((2 * h - 2 * r) / step)); lo, hi = a[-1], -a[-1]
    return a + [lo + (hi - lo) * i / m for i in range(1, m)] + [-v for v in reversed(a)]
def _gridbox(X, Y, Z):
    """六面格網（共用頂點）。回傳頂點、面"""
    V, idx, F = [], {}, []
    def vi(i, j, k):
        q = (i, j, k)
        if q not in idx: idx[q] = len(V); V.append((X[i], Y[j], Z[k]))
        return idx[q]
    nx, ny, nz = len(X) - 1, len(Y) - 1, len(Z) - 1
    for i in range(nx):
        for j in range(ny):
            F.append((vi(i, j, 0), vi(i, j + 1, 0), vi(i + 1, j + 1, 0), vi(i + 1, j, 0))); F.append((vi(i, j, nz), vi(i + 1, j, nz), vi(i + 1, j + 1, nz), vi(i, j + 1, nz)))
    for i in range(nx):
        for k in range(nz):
            F.append((vi(i, 0, k), vi(i + 1, 0, k), vi(i + 1, 0, k + 1), vi(i, 0, k + 1))); F.append((vi(i, ny, k), vi(i, ny, k + 1), vi(i + 1, ny, k + 1), vi(i + 1, ny, k)))
    for j in range(ny):
        for k in range(nz):
            F.append((vi(0, j, k), vi(0, j, k + 1), vi(0, j + 1, k + 1), vi(0, j + 1, k))); F.append((vi(nx, j, k), vi(nx, j + 1, k), vi(nx, j + 1, k + 1), vi(nx, j, k + 1)))
    return V, F, idx
def _mesh(V, F, mat, name='m', normals=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], F); me.update(); ob = add(me, mat); me.shade_smooth()
    if normals is not None: me.normals_split_custom_set_from_vertices(normals)
    return ob
STEP = .13
def box(w, d, h, x=0, y=0, z=0, mat='wood', bev=.004, rot=(0, 0, 0), along=None, seg=2):
    """倒角方塊：平面上有等距頂點（供 AO 漸層），法線與倒角一致。z 為底面高度"""
    r = max(.0008, min(bev or .0012, w * .48, d * .48, h * .48)); s = seg if bev and bev > .0025 else 1; H = (w / 2, d / 2, h / 2)
    V, F, _ = _gridbox(*[_axis(a, r, s, STEP) for a in H]); P, N = [], []
    for v in V:
        q = [max(-a + r, min(a - r, c)) for a, c in zip(H, v)]; e = Vector([c - b for c, b in zip(v, q)]); l = e.length; n = e / l if l > 1e-9 else Vector((0, 0, 1)); P.append(Vector(q) + n * r); N.append(n)
    ob = _mesh(P, F, mat, 'b', N); box_uv(ob, along); return place(ob, x, y, z + h / 2, rot)
_lathe0 = lathe
def lathe(prof, x=0, y=0, z=0, mat='ceramic', seg=40, scale=(1, 1), rot=(0, 0, 0)):
    q = [prof[0]]
    for a, b in zip(prof, prof[1:]):
        L = math.dist(a, b); m = max(1, int(L / .1)); q += [(a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m) for i in range(1, m + 1)]
    return _lathe0(q, x, y, z, mat, seg, scale, rot)
_tube0 = tube
def tube(pts, r, mat='metal', closed=False, seg=8):
    q = [pts[0]]
    for a, b in zip(pts, pts[1:]): m = max(1, int(math.dist(a, b) / .14)); q += [tuple(Vector(a).lerp(Vector(b), i / m)) for i in range(1, m + 1)]
    return _tube0(q, r, mat, closed, seg)
def rloft(secs, x=0, y=0, z=0, mat='porcelain', rot=(0, 0, 0), k=8, cap0=True, cap1=True, sharp=40, step=.12):
    """圓角矩形斷面放樣。secs: [(寬, 深, 圓角半徑, 高)…]"""
    rings = []
    nx = max(1, round(max(s[0] for s in secs) / step)); ny = max(1, round(max(s[1] for s in secs) / step))
    for w, d, r, h in secs:
        r = min(r, w / 2 - 1e-4, d / 2 - 1e-4); c = []
        for cx, cy, a0, (mx, my) in ((1, 1, 0, (-1, 0)), (-1, 1, 90, (0, -1)), (-1, -1, 180, (1, 0)), (1, -1, 270, (0, 1))):
            X, Y = cx * (w / 2 - r), cy * (d / 2 - r); c += [(X + r * math.cos(math.radians(a0 + 90 * i / k)), Y + r * math.sin(math.radians(a0 + 90 * i / k)), h) for i in range(k + 1)]
            n = nx if mx else ny; L = (w if mx else d) - 2 * r; ax, ay = c[-1][0], c[-1][1]; c += [(ax + mx * L * i / n, ay + my * L * i / n, h) for i in range(1, n)]
        rings.append(c)
    m = len(rings[0]); V = [v for c in rings for v in c]; F = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(len(rings) - 1) for i in range(m)]
    def cap(o, flip):
        c = rings[o // m]; cx = sum(p[0] for p in c) / m; cy = sum(p[1] for p in c) / m; base = len(V); fr = (.7, .35)
        for f in fr: V.extend([(cx + (p[0] - cx) * f, cy + (p[1] - cy) * f, p[2]) for p in c])
        V.append((cx, cy, c[0][2])); R_ = [o, base, base + m]; fs = [(R_[j] + i, R_[j] + (i + 1) % m, R_[j + 1] + (i + 1) % m, R_[j + 1] + i) for j in range(2) for i in range(m)] + [(base + m + i, base + m + (i + 1) % m, base + 2 * m) for i in range(m)]
        F.extend([tuple(reversed(f)) for f in fs] if flip else fs)
    if cap0: cap(0, True)
    if cap1: cap((len(rings) - 1) * m, False)
    ob = _mesh(V, F, mat, 'rl'); ob.data.set_sharp_from_angle(angle=math.radians(sharp)); box_uv(ob); return place(ob, x, y, z, rot)
def rbox(w, d, h, x=0, y=0, z=0, mat='wood', r=.05, e=.008, rot=(0, 0, 0), k=8, along=None):
    """平面圓角方塊（奶油風櫃體、枱面）；e＝上下緣倒角"""
    q = [(e * (1 - math.sin(a)), e * (1 - math.cos(a))) for a in (0, .52, 1.05, 1.5708)]
    return rloft([(w - 2 * o, d - 2 * o, max(.002, r - o), u) for o, u in q] + [(w, d, r, e + (h - 2 * e) * i / max(1, round(h / .14))) for i in range(1, max(1, round(h / .14)))] + [(w - 2 * o, d - 2 * o, max(.002, r - o), h - u) for o, u in reversed(q)], x, y, z, mat, rot, k)
_n = lambda *a: noise.noise(Vector(a))
def soft(w, d, h, x=0, y=0, z=0, mat='fabric', r=.07, puff=.03, rot=(0, 0, 0), n=16, wr=.0035, pipe=False, crown=1, sag=0, seam=True):
    """軟墊：圓角方塊＋鼓起＋接縫（滾邊或車縫溝）＋接縫擠壓紋＋低頻坐痕。z 為底面高度"""
    hw, hd, hh = w / 2, d / 2, h / 2; r = min(r, hw * .95, hd * .95, hh * .95); sd = R.random() * 50; big = min(w, d, 1) if mat not in ('dark',) else .1
    rem = lambda t: math.copysign(1 - (1 - abs(t)) ** 1.4, t); cut = lambda L: max(6, min(44, 2 * round(L / .031 / 2 + 2)))
    ax = [[-1 + 2 * i / m for i in range(m + 1)] for m in (cut(w), cut(d), cut(h))]; V, F, idx = _gridbox(*ax); fill = max(.22, min(1.25, puff / .026)); wr *= fill; amp = wr / .0035 # 骨架件（扶手、底座）較挺，坐墊較鬆
    def surf(u, t, k):
        p = Vector((rem(u) * hw, rem(t) * hd, rem(k) * hh)); q = Vector((max(-hw + r, min(hw - r, p.x)), max(-hd + r, min(hd - r, p.y)), max(-hh + r, min(hh - r, p.z)))); e = p - q; nr = e.normalized() if e.length > 1e-6 else Vector((0, 0, 1 if k > 0 else -1))
        if e.length > 1e-6: p = q + nr * r
        nz = (1 - abs(u) ** 2.6) * (1 - abs(t) ** 2.6); nx = (1 - abs(t) ** 2.6) * (1 - abs(k) ** 2); ny = (1 - abs(u) ** 2.6) * (1 - abs(k) ** 2); ak = abs(k)
        p.z += (puff * nz * crown * (1 if k > 0 else -.25) if ak > .5 else 0) * min(1, (ak - .5) * 2); p.x += math.copysign(puff * .45 * nx, u) * abs(u) ** 6; p.y += math.copysign(puff * .45 * ny, t) * abs(t) ** 6
        if sag and k > 0: p.z -= sag * nz * nz
        # 低頻起伏（填充物不均）
        lo = _n(p.x * 3.1 + sd, p.y * 3.1, p.z * 3.1); hi = _n(p.x * 8, p.y * 8 + sd, p.z * 8); f = (lo * 2.4 + hi * 1.1) * wr * min(1, big * 1.6)
        # 接縫擠壓紋：沿接縫走向有節奏，離縫約 7 cm 內漸弱
        s = (p.x if abs(t) > abs(u) else p.y); de = min(hw - abs(p.x), hd - abs(p.y)) if ak > .85 else (hh - abs(p.z))
        f += _n(s * 17 + sd, de * 5, 7.7 * (1 if ak > .85 else 2)) * .006 * amp * math.exp(-max(0, de) / .055) * min(1, max(0, de) / .012)
        # 角落往內的張力紋
        cx, cy = hw - abs(p.x), hd - abs(p.y); cd = math.hypot(cx, cy)
        if ak > .6: f += math.sin(math.atan2(cy, cx) * 9 + sd) * .0048 * amp * math.exp(-cd / .11) * min(1, cd / .04)
        return p + nr * f, nr
    P = []
    for v in V:
        p, nr = surf(*v); e = sum(abs(abs(c) - 1) < 1e-6 for c in v)
        if seam and not pipe and e >= 2 and abs(abs(v[2]) - 1) < 1e-6 and h > .09: p -= nr * .0035
        P.append(p)
    ob = _mesh(P, F, mat, 's'); box_uv(ob); objs = [ob]
    if pipe:
        U = [(q, 1) for q in ax[0][:-1]] + [(1, -q) for q in ax[1][:-1]] + [(-q, -1) for q in ax[0][:-1]] + [(-1, q) for q in ax[1][:-1]]
        for k in ((1, -1) if h > .1 else (1,)):
            pts = []
            for u, t in U: p, nr = surf(u, t, k); pts.append(tuple(p + nr * .0022))
            objs.append(_tube0(pts, .0052, mat, True, 8))
    for o_ in objs: place(o_, x, y, z + hh, rot)
    return ob
_pillow0 = pillow
def pillow(size, x, y, z, mat='fabric2', rot=(0, 0, 0), thick=1.0, asp=1, chop=None, knife=True):
    """抱枕／睡枕：布料模擬充氣；asp＝高寬比，chop＝上緣手刀凹痕"""
    ob = _pillow0(size, 0, 0, 0, mat, (0, 0, 0), thick); c = R.random() * .055 + .02 if chop is None else chop; sx = R.random() * .1 - .05; sd = R.random() * 30; h = size / 2
    for v in ob.data.vertices:
        p = v.co; u, t = p.x / h, p.y / h; p.y -= c * size * 1.6 * math.exp(-((u - sx) / .34) ** 2) * max(0, (t + .2) / 1.2) ** 2; p.z += (_n(u * 1.6 + sd, t * 1.6, 0) * .018 + _n(u * 4 + sd, t * 4, 3) * .008) * size * (1 - max(abs(u), abs(t)) ** 4 * .8); p.y *= asp
    box_uv(ob, 0); return place(ob, x, y, z, rot)

def cloth(w, l, x, y, z, coll, mat, rot=0, frames=70, res=.045, thick=.012, bend=.6, puffy=0, floor=.012, mass=.3, sub=1, gap=.008, pin=None, ten=15, crease=.012):
    """把一塊布落在碰撞體上（被子、床單、披毯）"""
    cols = []
    for c in coll:
        cc = c.copy(); cc.data = c.data.copy(); bpy.context.scene.collection.objects.link(cc); cc.modifiers.clear(); cc.modifiers.new('k', 'COLLISION'); cc.collision.thickness_outer = .012; cc.collision.cloth_friction = 45; cols.append(cc)
    nx, ny = max(8, round(w / res)), max(8, round(l / res)); sd = R.random() * 40
    V = [((i / nx - .5) * w, (j / ny - .5) * l, .012 * _n(i / nx * w * 4 + sd, j / ny * l * 4, 0)) for j in range(ny + 1) for i in range(nx + 1)]; F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]
    ob = _mesh(V, F, 'tmp', 'd'); place(ob, x, y, z, (0, 0, rot)); m = ob.modifiers.new('c', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = mass; s.bending_stiffness = bend; s.tension_stiffness = ten; s.compression_stiffness = ten; s.shear_stiffness = ten * .35; s.air_damping = 2.5; m.collision_settings.distance_min = gap; m.collision_settings.collision_quality = 3
    m.point_cache.frame_end = frames
    for f in range(1, frames + 1): bpy.context.scene.frame_set(f)
    apply_mods(ob); me = ob.data
    if puffy: # 羽絨被的蓬度：沿法線做絎縫感起伏
        for v in me.vertices:
            i, j = v.index % (nx + 1), v.index // (nx + 1); a, b = i / nx * w, j / ny * l; q = (abs(math.sin(math.pi * a / .42)) * abs(math.sin(math.pi * b / .42))) ** .45; v.co += v.normal * (puffy * q + .5 * puffy * _n(a * 5 + sd, b * 5, 1))
    if crease: # 不規則折痕：脊狀雜訊，走向略彎
        for v in me.vertices:
            i, j = v.index % (nx + 1), v.index // (nx + 1); a, b = i / nx * w, j / ny * l; q = _n(a * 1.3 + sd, b * 1.3, 5) * .8; e = min(1, min(a, w - a, b, l - b) / .06)
            f = max(0, 1 - abs(_n(a * 2.6 + q + sd, b * 1.5 - q, 2)) * 3.6) ** 2 + .55 * max(0, 1 - abs(_n(a * 2.1 - q, b * 5 + sd + q * 2, 8)) * 3.4) ** 2 + .3 * _n(a * 9, b * 9 + sd, 4); v.co += v.normal * (crease * f * (.35 + .65 * e))
    ob.modifiers.new('t', 'SOLIDIFY').thickness = thick; ob.modifiers['t'].offset = 0
    if sub: ob.modifiers.new('s', 'SUBSURF').levels = sub
    apply_mods(ob)
    for v in ob.data.vertices: v.co.z = max(v.co.z, floor)
    ob.data.materials.clear(); ob.data.materials.append(material(mat)); ob.data.shade_smooth(); box_uv(ob, 0)
    for c in cols: bpy.data.objects.remove(c)
    return ob
def drape(w, l, x, y, z, coll, mat='fabric3', rot=0): return cloth(w, l, x, y, z, coll, mat, rot, 75, .028, .009, .25, mass=.35, crease=.008)

# ═════════ 環境遮蔽 ═════════
NOAO = {'light', 'paperlight', 'sheer', 'glass', 'glasspot', 'mirror', 'screen', 'canvas', 'canvas2', 'canvas3', 'shade'}
THRU = {'light', 'sheer', 'glass', 'glasspot', 'shade', 'paperlight'}
def _dirs(n):
    out = []
    for i in range(n): u = (i + .5) / n; a = i * 2.399963; q = math.sqrt(u); out.append((q * math.cos(a), q * math.sin(a), math.sqrt(1 - u)))
    return out
def bake_ao(ob, ground=True, rays=40, dist=.5, lo=.45):
    """每頂點餘弦分布射線；命中越近越暗。ground＝把 z=0 當地面（或桌面）"""
    me = ob.data; mats = [m.name for m in me.materials]; PV = [p.vertices[:] for p in me.polygons]; mi = [p.material_index for p in me.polygons]; tr = BVHTree.FromPolygons([v.co[:] for v in me.vertices], [q for q, m in zip(PV, mi) if mats[m] not in THRU]); D = _dirs(rays)
    vm = [None] * len(me.vertices)
    for q, m in zip(PV, mi):
        for v in q: vm[v] = mats[m]
    val = np.ones(len(vm), dtype=np.float32); cast = tr.ray_cast
    for v in me.vertices:
        m = vm[v.index]
        if m is None or m in NOAO: continue
        n = v.normal.copy(); p = v.co
        if m == 'leaf' and n.z < 0: n = -n
        if n.length < .5: continue
        t = n.orthogonal().normalized(); b = n.cross(t); o = p + n * .0035; o.z = max(o.z, .0015) if ground else o.z; occ = 0
        for a, c, k in D:
            d = t * a + b * c + n * k; g = (o.z / -d.z if d.z < -1e-4 else 9) if ground else 9; h = cast(o, d, min(dist, g)); l = h[3] if h[0] else g
            if l < dist: q = 1 - l / dist; occ += q * (.55 + .45 * q)
        a = 1 - occ / rays; val[v.index] = max(lo, lo + (1 - lo) * (a if m != 'leaf' else .45 + .55 * a))
    # 沿邊平滑一次，去除射線雜訊
    E = np.empty(len(me.edges) * 2, dtype=np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); s = val.copy(); c = np.ones(len(val), np.float32)
    np.add.at(s, E[:, 0], val[E[:, 1]] * .5); np.add.at(s, E[:, 1], val[E[:, 0]] * .5); np.add.at(c, E[:, 0], .5); np.add.at(c, E[:, 1], .5); val = s / c
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.stack([val, val, val, np.ones_like(val)], 1).ravel()); me.color_attributes.active_color = at; me.color_attributes.render_color_index = 0

#@MB
# ═════════ 床組 ═════════
def panel_soft(top, w, z0, th, y, mat='fabric', bulge=.02, chan=0, edge=.03, pipe=True, nx=64, nz=26, x=0, tuft=None):
    """軟包床頭板：外形由 top(x) 決定；正面朝 -Y 鼓起，可加直條繃布（chan＝條數）"""
    H = w / 2; V, F = [], []; ex = [-1 + 2 * i / nx for i in range(nx + 1)]; ex = [math.copysign(1 - (1 - abs(q)) ** 1.25, q) for q in ex]
    def P(u, v):
        X = u * H; h = top(X) - z0; Z = z0 + v * h; e = min(H - abs(X), (1 - v) * h); q = min(1, max(0, e) / edge); r = math.sqrt(max(0, 1 - (1 - q) ** 2)); b = bulge * min(1, max(0, e) / .16) ** .6
        if chan: c = (X / w + .5) * chan % 1; b = bulge * (4 * c * (1 - c)) ** .5 * min(1, max(0, e) / .05)
        return (X, -(th * .35 + (th * .65) * r + b) + th, Z), e
    for j in range(nz + 1):
        v = 1 - (1 - j / nz) ** 1.35
        for i in range(nx + 1): V.append(P(ex[i], v)[0])
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; F.append((a, a + 1, a + nx + 2, a + nx + 1))
    n = len(V); V += [(p[0], th, p[2]) for p in V]; F += [tuple(q + n for q in reversed(f)) for f in F[:nx * nz]]
    rim = [j * (nx + 1) for j in range(nz, -1, -1)] + list(range(1, nx + 1)) + [j * (nx + 1) + nx for j in range(1, nz + 1)] + [nz * (nx + 1) + i for i in range(nx - 1, 0, -1)]
    F += [(rim[i], rim[i] + n, rim[(i + 1) % len(rim)] + n, rim[(i + 1) % len(rim)]) for i in range(len(rim))]
    ob = _mesh(V, F, mat, 'hb'); ob.data.set_sharp_from_angle(angle=math.radians(70)); box_uv(ob, 0); place(ob, x, y, 0)
    if pipe:
        U = [(-1, j / 14) for j in range(15)] + [(ex[i], 1) for i in range(1, nx)] + [(1, 1 - j / 14) for j in range(15)]
        _tube0([(x + P(u, v)[0][0], y + th * .62, P(u, v)[0][2]) for u, v in U], .006, mat, False, 8)
    return ob
def bedding(w, mt=.5, th=.24, foot=-1.05, head=.98, duv='duvet', throw='throw', pil=2, deco='fabric2', acc=True, fold=True, hang=.3, lean=0, puffy=.016, tl=.55, py=0, fo=.17):
    """床墊＋羽絨被（布料模擬垂墜）＋反摺床單＋床尾毯＋枕頭。mt＝床墊頂高"""
    L = head - foot; m = soft(w, L, th, 0, (head + foot) / 2, mt - th, 'linen', .06, .008, wr=.002); tube_ = [(w / 2 - .02, foot + .02), (w / 2 - .02, head - .02)]
    b = box(w + .02, L, max(.05, mt - th), 0, (head + foot) / 2, 0, 'dark'); dl = 1.5 if fo > .1 else 1.42; dw = w + 2 * hang
    d = cloth(dw, dl + fo + .07, 0, foot - fo + (dl + fo + .07) / 2, mt + .03, [m, b], duv, 0, 70, .055, .034, 1.6, puffy, max(.02, mt - th - .06), .45, 1, .01); bpy.data.objects.remove(b); cl = [m, d]; ye = foot + dl
    if fold: f = cloth(w + 2 * hang - .1, .36, 0, ye - .2, mt + .1, cl, 'linen', 0, 55, .05, .02, .8, .006, mt - th, .35, 1, .012); cl.append(f)
    if throw: cloth(w + 2 * hang + .06, tl, 0, foot + .42, mt + .11, cl, throw, .02, 60, .04, .012, .35, 0, mt - th - .05, .35, 1, .01)
    ps = [-.25, .25] if w > 1.3 else [0]; s = .7 if w > 1.4 else .64
    for q in ps:
        pillow(s, q * w, head - .2 + py, mt + .17, 'linen', (.62, 0, R.random() * .06 - .03), .78, .7, .01)
        if pil > 1: pillow(s * .97, q * w + .01, head - .33 + py, mt + .2, 'linen' if pil < 3 else duv, (.86, 0, R.random() * .08 - .04), .72, .7, .015)
        if deco: pillow(.5, q * w * .94, head - .52 + py, mt + .225, deco, (1.02, 0, .05 if q < 0 else -.07), .92)
    if acc and w > 1.3: pillow(.44, .03, head - .68 + py, mt + .13, acc if isinstance(acc, str) else 'accentfab', (1.05, 0, .05), .95, .62)
def _platform(w, z0=.1, h=.16, L=2.08):
    box(w, L, h, 0, -.03, z0, 'wood', .012, along=0); box(w - .24, L - .25, z0, 0, 0, 0, 'dark')
def _bed(w, slat=False):
    _platform(w + .08)
    if slat:
        W = w + .5; box(W, .03, 1.02, 0, 1.06, 0, 'wood', .004, along=0); n = int(W / .05)
        for i in range(n): box(.028, .022, 1.0, -W / 2 + .025 + i * (W - .05) / (n - 1), 1.036, .02, 'wood', .003, along=2)
        soft(w, .09, .42, 0, .975, .5, 'fabric', .04, .02, wr=.003, pipe=True); bedding(w - .04, foot=-1.0, head=.95)
    else:
        n = max(2, round(w / .6)); W = w + .15
        for i in range(n): soft(W / n - .004, .12, .86, -W / 2 + W / n * (i + .5), 1.045, .22, 'fabric', .05, .028, wr=.003, pipe=True)
        bedding(w - .07, foot=-.99, head=.98)
def bed_japanese(w=1.8):
    W = w + .14; box(W, 2.16, .05, 0, 0, .15, 'wood', .008, along=1); box(W - .3, 1.8, .15, 0, 0, 0, 'dark'); n = 3
    for sx in (-1, 1): box(.05, 2.02, .11, sx * (W / 2 - .2), 0, .04, 'wood', .004)
    box(W, .03, .34, 0, 1.085, .36, 'wood', .012, along=0); box(W, .04, .05, 0, 1.078, .72, 'wood', .014, along=0)
    for sx in (-1, 0, 1): box(.045, .035, .6, sx * (W / 2 - .05), 1.09, .16, 'wood', .006, along=2)
    bedding(w - .04, .39, .2, -1.0, 1.02, throw='throw', deco=None, acc='fabric', pil=2, hang=.17, puffy=.02, tl=.5)
def bed_french(w=1.8):
    W = w + .13
    def top(x): # 皇冠弧：肩部內凹、中央拱起
        a = abs(x) / (W / 2); return 1.02 + .24 * math.cos(min(1, a / .8) * math.pi / 2) ** .9 - (.07 * math.sin((a - .8) / .2 * math.pi) if a > .8 else 0) - .10 * max(0, (a - .8) / .2) ** 2
    panel_soft(top, W, .16, .1, 1.01, 'fabric', .03, edge=.035); f = lambda x: top(x * 1.12) - .11
    _tube0([(-W * .4 + W * .8 * i / 44, 1.01 - .032, f(-W * .4 + W * .8 * i / 44)) for i in range(45)], .0055, 'fabric')
    soft(w + .1, .09, .22, 0, -1.055, .13, 'fabric', .035, .008, wr=.002, pipe=True)
    for sx in (-1, 1): soft(.09, 2.06, .22, sx * (w / 2 + .012), -.03, .13, 'fabric', .035, .008, wr=.002, pipe=True)
    for sx in (-1, 1):
        for sy in (-1, 1): lathe([(0, 0), (.018, 0), (.022, .02), (.03, .07), (.038, .11), (.03, .14), (0, .14)], sx * (w / 2 - .04), sy * .99, 0, 'wood', 24)
    bedding(w - .06, .52, .24, -1.0, 1.0, hang=.2, pil=3, tl=.5)
def fpanel(w, h, x, y, z, mat='wood', rail=.07, t=.022, inset=.011, glass=False, along=2, bead=True, midz=None):
    """框板：四邊框＋內凹心板（或玻璃）＋內緣線板。y 為正面平面，正面朝 -Y"""
    c = y + t / 2; b = .0025
    for sx in (-1, 1): box(rail, t, h, x + sx * (w / 2 - rail / 2), c, z, mat, b, along=2)
    zs = [z, z + h - rail] + ([z + midz - rail / 2] if midz else [])
    for q in zs: box(w - 2 * rail, t, rail, x, c, q, mat, b, along=0)
    iw, ih = w - 2 * rail, h - 2 * rail; global STEP; o = STEP; STEP = .13 if glass else .045; box(iw + .01, .006, ih + .01, x, y + inset + .003, z + rail - .005, 'glass' if glass else mat, 0, along=2); STEP = o
    if bead:
        cells = [(z + rail, ih)] if not midz else [(z + rail, midz - 1.5 * rail), (z + midz + rail / 2, h - midz - 1.5 * rail)]
        for q, k in cells:
            for sx in (-1, 1): box(.012, .008, k, x + sx * (iw / 2 - .006), y + inset - .003, q, mat, .003, along=2)
            for r in (q, q + k - .012): box(iw - .024, .008, .012, x, y + inset - .003, r, mat, .003, along=0)
def knob(x, y, z, mat='brass', r=.013): place(lathe([(0, 0), (.006, 0), (.006, .008), (r, .014), (r, .02), (r * .6, .026), (0, .027)], mat=mat, seg=18), x, y, z, (math.pi / 2, 0, 0))
def bar(x, y, z, l=.14, mat='brass', vert=True, r=.005):
    a = (0, 0, l / 2) if vert else (l / 2, 0, 0); p = [Vector((x, y - .024, z)) + Vector(a) * s for s in (-1, 1)]; leg(*p[0], *p[1], r, r, mat, 12)
    for q in (.72, -.72): c = Vector((x, y, z)) + Vector(a) * q; leg(c.x, c.y, c.z, c.x, c.y - .024, c.z, r * .8, r * .8, mat, 10)
def bed_country(w=1.8):
    W = w + .14
    for sx in (-1, 1):
        for y, h in ((1.055, 1.12), (-1.045, .56)):
            box(.085, .085, h - .1, sx * (W / 2 - .043), y, 0, 'wood', .008, along=2); lathe([(0, 0), (.036, 0), (.042, .012), (.03, .022), (.024, .03), (.036, .05), (.036, .066), (.02, .086), (0, .09)], sx * (W / 2 - .043), y, h - .1, 'wood', 28)
    n = 3 if w > 1.6 else 2; iw = (W - .17) / n
    for i in range(n): fpanel(iw, .52, -W / 2 + .085 + iw * (i + .5), 1.04, .44, 'wood', .075, .03, .014)
    box(W - .1, .06, .05, 0, 1.055, .96, 'wood', .012, along=0); box(W - .1, .085, .025, 0, 1.055, 1.005, 'wood', .008, along=0); box(W - .17, .03, .28, 0, 1.055, .17, 'wood', .004, along=0)
    for i in range(n): fpanel(iw, .27, -W / 2 + .085 + iw * (i + .5), -1.06, .13, 'wood', .06, .03, .012)
    box(W - .1, .07, .03, 0, -1.045, .4, 'wood', .01, along=0)
    for sx in (-1, 1): box(.03, 2.02, .2, sx * (W / 2 - .045), 0, .16, 'wood', .006, along=1)
    bedding(w - .06, .55, .26, -.95, 1.0, hang=.27, fo=-.03, throw='plaid', acc='plaid', tl=.62)
def bed_industrial(w=1.8):
    W = w + .1; y1, y0 = 1.06, -1.05; r = .016
    for y, h in ((y1, 1.08), (y0, .55)):
        c = .09; pts = [(-W / 2, y, 0), (-W / 2, y, h - c)] + [(-W / 2 + c - c * math.cos(a), y, h - c + c * math.sin(a)) for a in (.4, .8, 1.2)] + [(-W / 2 + c, y, h), (W / 2 - c, y, h)] + [(W / 2 - c + c * math.cos(a), y, h - c + c * math.sin(a)) for a in (1.2, .8, .4)] + [(W / 2, y, h - c), (W / 2, y, 0)]
        tube(pts, r, 'iron', seg=14); lo = .32 if y > 0 else .2; tube([(-W / 2, y, lo), (W / 2, y, lo)], .011, 'iron', seg=12); n = round(W / .15)
        for i in range(1, n): x = -W / 2 + W * i / n; tube([(x, y, lo), (x, y, h)], .0065, 'iron', seg=8); [lathe([(0, 0), (.011, .004), (.013, .014), (.011, .024), (0, .028)], x, y, z - .014, 'iron', 12) for z in (lo, h)]
        for sx in (-1, 1): lathe([(0, 0), (.026, 0), (.026, .012), (.018, .02), (0, .02)], sx * W / 2, y, 0, 'iron', 18); lathe([(0, 0), (.021, 0), (.021, .07), (0, .07)], sx * W / 2, y, lo - .035, 'iron', 16)
    for sx in (-1, 1): box(.03, y1 - y0, .05, sx * (W / 2 - .005), 0, .2, 'iron', .002)
    for i in range(9): box(W - .05, .07, .018, 0, -.92 + i * .23, .235, 'wood', .003, along=0)
    for sx in (-1, 1): tube([(sx * W * .25, -.2, 0), (sx * W * .25, -.2, .23)], .012, 'iron')
    bedding(w - .06, .5, .25, -.95, 1.0, hang=.2, tl=.6, fo=-.03)
def bed_luxe(w=1.8):
    W = w + .16; panel_soft(lambda x: 1.3, W, .02, .12, .99, 'fabric', .03, chan=round(W / .13), edge=.02, pipe=False, nx=round(W / .13) * 8, nz=18)
    box(W + .008, .135, .018, 0, 1.045, 1.3, 'brass', .002, along=0); [box(.012, .135, 1.3, sx * (W / 2 + .001), 1.045, .0, 'brass', .002) for sx in (-1, 1)]
    for sx in (-1, 1): soft(.1, 2.06, .25, sx * (w / 2 + .01), -.05, .07, 'fabric', .03, .006, wr=.002)
    soft(w + .12, .1, .25, 0, -1.055, .07, 'fabric', .03, .006, wr=.002); box(w + .04, 2.0, .02, 0, -.04, .05, 'brass', .002); box(w - .1, 1.9, .05, 0, 0, 0, 'dark')
    bedding(w - .06, .54, .25, -1.0, .98, hang=.17, pil=3, tl=.62)
def bed_nordic(w=1.8):
    W = w + .12
    for sx in (-1, 1): leg(sx * (W / 2 - .06), -1.0, 0, sx * (W / 2 - .1), -.93, .24, .015, .027); leg(sx * (W / 2 - .03), 1.07, 0, sx * (W / 2 - .05), 1.02, .3, .016, .026); leg(sx * (W / 2 - .05), 1.02, .3, sx * (W / 2 - .06), 1.075, .93, .026, .017); box(.035, 2.0, .11, sx * (W / 2 - .02), -.01, .22, 'wood', .012, along=1)
    box(W - .02, .035, .11, 0, -1.02, .22, 'wood', .012, along=0); box(W - .1, .03, .1, 0, 1.03, .24, 'wood', .008, along=0); box(W - .06, .03, .12, 0, 1.075, .84, 'wood', .014, (-.05, 0, 0), along=0); box(W - .09, .024, .05, 0, 1.055, .6, 'wood', .01, along=0); n = round(W / .1)
    for i in range(1, n): x = -(W - .12) / 2 + (W - .12) * i / n; leg(x, 1.035, .3, x, 1.073, .87, .008, .007)
    bedding(w - .06, .5, .23, -.99, 1.0, hang=.24, tl=.5)
def bed_cream(w=1.8):
    W = w + .14; n = 3
    for i, (cx, ww, h) in enumerate(((-W * .33, W * .36, 1.02), (W * .33, W * .36, 1.02), (0, W * .42, 1.18))):
        rr = ww / 2; ob = panel_soft(lambda x, h=h, rr=rr: h - rr + math.sqrt(max(0, rr * rr - x * x)) * .92 + .001, ww * 1.0, .2, .15 if i < 2 else .19, 1.11 - (.15 if i < 2 else .19), 'fabric', .025, edge=.09, pipe=False, nx=36, nz=22, x=cx)
    rloft([(W - .1, 1.92, .16, .0), (W - .02, 2.0, .19, .04), (W, 2.03, .2, .1), (W, 2.03, .2, .2), (W - .03, 2.0, .19, .27), (W - .12, 1.92, .16, .31)], 0, -.07, .02, 'fabric', step=.08); box(W - .3, 1.8, .03, 0, 0, 0, 'dark')
    bedding(w - .1, .53, .25, -1.0, .96, hang=.16, pil=2, tl=.5, puffy=.022, acc=None); lathe([(0, 0), (.05, .008), (.09, .04), (.105, .1), (.09, .16), (.05, .192), (0, .2)], .08, .33, .59, 'accentfab', 32)
for _s in ('japanese', 'french', 'country', 'industrial', 'luxe', 'nordic', 'cream'):
    globals()['bed_%s_d' % _s] = (lambda g: lambda: g(1.5))(globals()['bed_' + _s])
def bed(): _bed(1.8)
def bed_double(): _bed(1.5)
def bed_single(): _bed(1.05)
def bed_slat(): _bed(1.6, True)

# ═════════ 收納：各風格造型 ═════════
def strip2d(top, bot, y0, y1, mat='wood', along=0):
    """以上下兩條輪廓線（同點數，(x,z)）擠出一片板：弧形橫檔、拱窗框"""
    n = len(top); V = [(p[0], y, p[1]) for y in (y0, y1) for c in (top, bot) for p in c]; F = []
    for i in range(n - 1):
        a, b, c, d = i, i + 1, n + i, n + i + 1; F += [(a, c, d, b), (2 * n + a, 2 * n + b, 2 * n + d, 2 * n + c), (a, b, 2 * n + b, 2 * n + a), (c, 2 * n + c, 2 * n + d, d)]
    F += [(0, 2 * n, 3 * n, n), (n - 1, 2 * n - 1, 4 * n - 1, 3 * n - 1)]; me = bpy.data.meshes.new('st'); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, mat); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(35)); box_uv(ob, along); return ob
def carcass(w, d, h, z=0, mat='wood', t=.022, y=0, back=True, shelves=(), divs=1, floor=True, sm=None, top=True):
    """空箱體：側板、頂底、背板、層板、隔板"""
    for sx in (-1, 1): box(t, d, h, sx * (w / 2 - t / 2), y, z, mat, .002, along=2)
    if top: box(w - 2 * t, d, t, 0, y, z + h - t, mat, .002, along=0)
    if floor: box(w - 2 * t, d, t, 0, y, z, mat, .002, along=0)
    if back: box(w - 2 * t, .01, h - 2 * t, 0, y + d / 2 - .007, z + t, mat, 0, along=2)
    for i in range(1, divs): box(t, d - .02, h - 2 * t, -w / 2 + w * i / divs, y + .008, z + t, mat, .002, along=2)
    for q in shelves: box(w - 2 * t, d - .035, .02, 0, y + .012, q, sm or mat, .002, along=0)
def crown(w, d, z, mat='wood', y=0, k=1):
    """線板：三層疊出的頂冠"""
    for o, q, h in ((.008, 0, .02), (.02, .02, .022), (.034, .042, .018)): box(w + 2 * o * k, d + o * k, h, 0, y - o * k / 2, z + q, mat, .006 if h > .02 else .004, along=0)
def decor(cells, seed=0):
    """層架擺設：(x, z, 種類)"""
    for x, z, k in cells:
        if k == 'v': vase(x, 0, z, .8)
        elif k == 'd': vase(x, 0, z, .7, 'dark')
        elif k == 'b': books(x, 0, z, 3, .24)
        elif k == 'u': upright_books(x - .15, x + .13, .02, z)
        elif k == 'o': bowl(x, 0, z, .12, 'ceramic')
        elif k == 't': vase(x, 0, z, .62); twigs(x, 0, z + .16, .2, 7, 10, .12, .04)
        elif k == 'p': [lathe([(0, 0), (.06, 0), (.125, .014), (.128, .018), (.06, .006), (0, .005)], x, 0, z + i * .008, 'porcelain', 36) for i in range(6)]
        elif k == 'c': [lathe([(0, 0), (.025, 0), (.038, .03), (.04, .07), (.037, .07), (.034, .03), (0, .01)], x + dx, dy, z, 'porcelain', 24) for dx, dy in ((-.1, .03), (0, .05), (.1, .03), (-.05, -.06), (.06, -.05))]
        elif k == 'g': [cyl(.032, .11, x + dx, dy, z, 'glasspot', .036, 20) for dx, dy in ((-.09, .04), (0, .05), (.09, .04), (-.04, -.05), (.05, -.04))]
        elif k == 'x': box(.3, .24, .2, x, 0, z, 'linen', .012); box(.09, .004, .02, x, -.122, z + .13, 'leather', .002)
        elif k == 'h': [box(.012 + .02 * (i == 1), .1, .02, x, 0, z, 'brass', .003) for i in range(1)]; lathe([(0, 0), (.05, 0), (.05, .01), (.01, .02), (.01, .1), (.055, .16), (.06, .21), (.03, .25), (0, .26)], x, 0, z, 'brass', 28)
def cab_french():
    w, d, h = 1.5, .4, 2.24; box(w + .02, d, .09, 0, 0, 0, 'wood', .008, along=0); carcass(w, d - .02, h - .16, .09, 'wood', shelves=(.86, 1.2, 1.53, 1.86), y=.01, divs=2); n = 4; dw = (w - .012) / n; y = -d / 2 - .012
    box(w + .03, d + .02, .03, 0, -.005, .8, 'wood', .01, along=0)
    for i in range(n):
        x = -w / 2 + .006 + dw * (i + .5); fpanel(dw - .004, .69, x, y, .1, 'wood', .055); knob(x + (dw / 2 - .03) * (1 if i % 2 == 0 else -1), y, .5)
    for i in range(2): # 上方弧頂玻璃門
        g = w / 2 - .008; x0 = (i - .5) * w / 2; r = .055; z0 = .84; z1 = 2.14; ar = g - 2 * r; box(r, .022, z1 - z0, x0 - g / 2 + r / 2, y + .011, z0, 'wood', .003, along=2); box(r, .022, z1 - z0, x0 + g / 2 - r / 2, y + .011, z0, 'wood', .003, along=2); box(ar, .022, r + .01, x0, y + .011, z0, 'wood', .003, along=0)
        N = 24; xs = [x0 - ar / 2 + ar * k / N for k in range(N + 1)]; arc = [(q, z1 - .29 + .23 * math.sqrt(max(0, 1 - ((q - x0) / (ar / 2)) ** 2))) for q in xs]; strip2d([(q, z1) for q in xs], arc, y, y + .022); tube([(q, y - .002, z) for q, z in arc], .006, 'wood')
        box(ar, .005, z1 - z0 - .06, x0, y + .013, z0 + .05, 'glass', 0); box(.016, .014, z1 - z0 - .1, x0, y + .01, z0 + .05, 'wood', .003, along=2); [box(ar, .014, .016, x0, y + .01, q, 'wood', .003, along=0) for q in (1.2, 1.55)]; knob(x0 + (g / 2 - .028) * (1 if i == 0 else -1), y, 1.35)
    crown(w, d, 2.17, 'wood'); decor([(-.55, .88, 'p'), (-.2, .88, 'c'), (.2, .88, 'u'), (.55, .88, 'v'), (-.4, 1.22, 'g'), (.25, 1.22, 'b'), (.55, 1.22, 'c'), (-.5, 1.55, 'v'), (-.2, 1.55, 'c'), (.4, 1.55, 'p'), (-.35, 1.88, 'o'), (.4, 1.88, 'd')])
def cab_country():
    w, d = 1.4, .44; box(w + .02, d, .1, 0, 0, 0, 'wood', .008, along=0); carcass(w, d - .02, .74, .1, 'wood', y=.01); y = -d / 2 - .012; n = 3; dw = (w - .01) / n
    for i in range(n):
        x = -w / 2 + .005 + dw * (i + .5); fpanel(dw - .005, .15, x, y, .68, 'wood', .035); fpanel(dw - .005, .56, x, y, .11, 'wood', .06); knob(x, y + .01, .755, 'iron', .015); knob(x + dw * .38 * (1 if i % 2 == 0 else -1), y, .42, 'iron', .014)
    box(w + .05, d + .03, .035, 0, -.005, .84, 'wood', .01, along=0); ud = .3; uy = d / 2 - ud / 2; carcass(w - .04, ud, 1.12, .96, 'wood', y=uy, shelves=(1.33, 1.68)); [box(.03, ud - .05, .1, sx * (w / 2 - .035), uy, .87, 'wood', .008, along=2) for sx in (-1, 1)]; box(w - .04, .02, .12, 0, d / 2 - .012, .86, 'wood', .002, along=0)
    for i in range(n):
        x = -(w - .04) / 2 + (w - .04) / n * (i + .5); fpanel((w - .04) / n - .005, 1.1, x, uy - ud / 2 - .022, .97, 'wood', .055, glass=True); g = (w - .04) / n - .11; box(.014, .012, .98, x, uy - ud / 2 - .012, 1.03, 'wood', .003, along=2); [box(g, .012, .014, x, uy - ud / 2 - .012, q, 'wood', .003, along=0) for q in (1.35, 1.7)]; knob(x + g * .56 * (1 if i % 2 == 0 else -1), uy - ud / 2 - .022, 1.45, 'iron', .012)
    crown(w - .04, ud, 2.08, 'wood', uy, 1.2); decor([(-.45, .985, 'c'), (0, .985, 'p'), (.45, .985, 'c'), (-.45, 1.35, 'p'), (0, 1.35, 'g'), (.45, 1.35, 'o'), (-.45, 1.7, 'v'), (0, 1.7, 'p'), (.45, 1.7, 'd')])
    vase(-.42, -.09, .875, .65); twigs(-.42, -.09, 1.03, .25, 8, 11, .14, .045); bowl(.35, -.09, .875, .11, 'ceramic')
def lattice(w, h, x, y, z, mat='wood', gap=.028, t=.018, mid=True):
    """格柵門：外框＋細直條（縱橫木組）＋和紙底"""
    r = .035; [box(r, .024, h, x + sx * (w / 2 - r / 2), y, z, mat, .003, along=2) for sx in (-1, 1)]; [box(w - 2 * r, .024, r, x, y, q, mat, .003, along=0) for q in (z, z + h - r)]; iw = w - 2 * r; n = max(3, round(iw / gap)); [box(.011, .014, h - 2 * r, x - iw / 2 + iw * i / n, y - .002, z + r, mat, .002, along=2) for i in range(1, n)]
    if mid: [box(iw, .012, .011, x, y - .004, z + h * q, mat, .002, along=0) for q in (.3, .7)]
    box(iw, .004, h - 2 * r, x, y + .009, z + r, 'paper', 0)
def cab_japanese():
    w, d, h = 1.6, .4, 1.72; box(w - .1, d - .08, .06, 0, .02, 0, 'dark', .002); carcass(w, d, h - .06, .06, 'wood', .03, shelves=(.74, 1.1)); box(.03, d - .02, .66, 0, .008, .08, 'wood', .002, along=2); y = -d / 2 + .02
    lattice(w / 2 + .0, .65, -w / 4 + .015, y, .09); lattice(w / 2 + .0, .65, w / 4 - .015, y + .026, .09); lattice(w / 2 - .02, .55, w / 4 - .02, y, 1.12)
    box(.02, d - .04, .56, 0, .008, 1.11, 'wood', .002, along=2); decor([(-.6, .76, 'v'), (-.25, .76, 'b'), (.2, .76, 'x'), (.55, .76, 'o'), (-.58, 1.12, 'u'), (-.2, 1.12, 'd')])
def cab_nordic():
    w, d = 1.4, .38
    for sx in (-1, 1):
        for sy in (-1, 1): leg(sx * (w / 2 - .05), sy * .17, 0, sx * (w / 2 - .09), sy * .13, .2, .011, .019)
    carcass(w, d, .5, .2, 'wood', .022); y = -d / 2 - .0; [box(w / 2 - .028, .018, .45, sx * (w / 4 - .006), y + .002, .225, 'wood', .003, along=0) for sx in (-1, 1)]
    for sx in (-1, 1): place(lathe([(0, 0), (.02, 0), (.021, .003), (.017, .0045), (.015, .001), (0, .001)], mat='dark', seg=24), sx * .05, y - .006, .46, (math.pi / 2, 0, 0))
    for sx in (-1, 1): # 梯形側架
        for sy in (-1, 1): leg(sx * (w / 2 - .02), .02 + sy * .14, .7, sx * (w / 2 - .02), .02 + sy * .11, 1.82, .011, .009)
    leg(0, .15, .7, 0, .13, 1.82, .01, .009)
    for q, dd in ((1.04, .3), (1.38, .28), (1.7, .26)): box(w, dd, .022, 0, .02, q, 'wood', .006, along=0); box(w - .04, .012, .03, 0, .02 + dd / 2 - .006, q + .022, 'wood', .004, along=0)
    decor([(-.5, .7, 't'), (-.1, .7, 'x'), (.45, .7, 'b'), (-.45, 1.06, 'u'), (.05, 1.06, 'v'), (.5, 1.06, 'x'), (-.4, 1.4, 'd'), (.1, 1.4, 'u'), (.5, 1.4, 'o'), (-.35, 1.72, 'o'), (.4, 1.72, 't')])
def cab_luxe():
    w, d, h = 1.6, .4, 2.3; box(w - .02, d - .04, .06, 0, .01, 0, 'brass', .002); carcass(w, d, .62, .06, 'wood'); y = -d / 2 - .002; [box(w / 3 - .006, .02, .59, (i - 1) * w / 3, y, .075, 'wood', .003, along=2) for i in range(3)]; [box(.01, .016, .59, (i - .5) * w / 3 + (0), y - .012, .075, 'brass', .002) for i in (0, 1)]
    box(w, d + .01, .02, 0, -.004, .68, 'stone', .003, along=0); H = h - .7; box(w - .02, .012, H, 0, d / 2 - .008, .7, 'dark', 0)
    for i in range(4): x = -w / 2 + .012 + (w - .024) * i / 3; [box(.018, .018, H, x, sy * (d / 2 - .012), .7, 'iron', .002) for sy in (-1, 1)]
    for q in (.7, h - .02): [box(w, .02, .02, 0, sy * (d / 2 - .012), q, 'iron', .002, along=0) for sy in (-1, 1)]; [box(.02, d, .02, sx * (w / 2 - .012), 0, q, 'iron', .002) for sx in (-1, 1)]
    for q in (1.08, 1.46, 1.84): box(w - .03, d - .05, .014, 0, .004, q, 'glasspot', .002); box(w - .03, .008, .014, 0, -d / 2 + .026, q, 'brass', .002); box(w - .06, .01, .006, 0, d / 2 - .03, q - .006, 'light', 0)
    box(w - .03, d - .03, .016, 0, 0, h - .02, 'iron', .002); box(w - .06, .01, .006, 0, d / 2 - .03, h - .028, 'light', 0)
    for i in range(3): box(w / 3 - .03, .005, H - .05, (i - 1) * w / 3 * .993, -d / 2 + .008, .72, 'glass', 0); box(.008, .014, .34, (i - 1) * w / 3 + (w / 6 - .035) * (1 if i != 1 else -1), -d / 2 - .006, 1.2, 'brass', .002)
    decor([(-.55, .7, 'h'), (0, .7, 'b'), (.55, .7, 'v'), (-.5, 1.094, 'u'), (.02, 1.094, 'g'), (.52, 1.094, 'd'), (-.55, 1.474, 'v'), (0, 1.474, 'h'), (.5, 1.474, 'u'), (-.5, 1.854, 'o'), (0, 1.854, 'd'), (.55, 1.854, 'b')])
def cab_cream():
    w, d, h = 1.3, .4, 1.96; rbox(w - .12, d - .1, .06, 0, .01, 0, 'wood', .12, .003); y = -d / 2
    # 圓角外殼：左右端為整片弧面
    def shell(z, hh): return rbox(w, d, hh, 0, 0, z, 'wood', .13, .012, k=12)
    shell(.06, .82); shell(1.86, .06); [shell(q, .03) for q in (1.18, 1.52)]
    t = .02; V, F = [], []
    for sx in (-1, 1): # 弧形側牆
        P = []; r = .13
        for i in range(13): a = math.radians(90 * i / 12); P.append((sx * (w / 2 - r + r * math.cos(a)), -(d / 2 - r) - r * math.sin(a) * 0 - 0))
        pts = [(sx * (w / 2 - r + r * math.cos(math.radians(q))), d / 2 - r + r * math.sin(math.radians(q))) for q in range(90, -1, -9)] + [(sx * w / 2, d / 2 - r - (d - 2 * r) * i / 3) for i in range(1, 4)] + [(sx * (w / 2 - r + r * math.cos(math.radians(q))), -(d / 2 - r) - r * math.sin(math.radians(q))) for q in range(9, 91, 9)]
        inn = [(p[0] - sx * t * max(0, min(1, (abs(p[0]) - (w / 2 - r)) / r)), p[1] - t * math.copysign(1, p[1]) * max(0, min(1, (abs(p[1]) - (d / 2 - r)) / r))) for p in pts]; n = len(pts); lv = [.88, 1.0, 1.18, 1.35, 1.52, 1.7, 1.86]; b = len(V)
        for q in lv: V += [(*p, q) for p in pts] + [(*p, q) for p in inn]
        for j in range(len(lv) - 1):
            o = b + j * 2 * n
            for i in range(n - 1): F += [(o + i, o + i + 1, o + 2 * n + i + 1, o + 2 * n + i), (o + n + i, o + 3 * n + i, o + 3 * n + i + 1, o + n + i + 1)]
            for i in (0, n - 1): F.append((o + i, o + 2 * n + i, o + 3 * n + i, o + n + i))
    me = bpy.data.meshes.new('sh'); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, 'wood'); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40)); box_uv(ob, 2)
    box(w - .24, .014, .98, 0, d / 2 - .008, .88, 'wood', 0, along=2)
    for sx in (-1, 1): rbox(w / 2 - .135, .02, .74, sx * (w / 4 - .062), y - .004, .1, 'wood', .009, .009); place(lathe([(0, 0), (.02, 0), (.026, .012), (.022, .024), (0, .028)], mat='wood', seg=28), sx * .045, y - .014, .5, (math.pi / 2, 0, 0))
    decor([(-.4, .88, 'v'), (0, .88, 'b'), (.4, .88, 't'), (-.35, 1.21, 'u'), (.05, 1.21, 'o'), (.4, 1.21, 'v'), (-.35, 1.55, 'o'), (.0, 1.55, 'd'), (.38, 1.55, 'x')])
# ── 電視櫃 ──
def _tv(z, w=1.45, y=.12): 
    h = w * .57; box(w, .028, h, 0, y, z + .09, 'screen', .004); box(w + .004, .02, h + .004, 0, y + .012, z + .088, 'dark', .004); [leg(sx * w * .36, y, z + .1, sx * w * .38, y - .1, z + .004, .006, .005, 'dark') for sx in (-1, 1)]; [leg(sx * w * .36, y, z + .1, sx * w * .38, y + .06, z + .004, .006, .005, 'dark') for sx in (-1, 1)]
def media_frame():
    w, d = 2.2, .43; n = 4; box(w + .02, d, .08, 0, 0, 0, 'wood', .008, along=0); carcass(w, d - .02, .44, .08, 'wood', y=.01, divs=4, shelves=(.3,)); y = -d / 2 - .012; dw = (w - .012) / n
    for i in range(n): x = -w / 2 + .006 + dw * (i + .5); mid = i in (1, 2); (fpanel(dw - .005, .19, x, y, .315, 'wood', .035), knob(x, y + .01, .41)) if mid else (fpanel(dw - .005, .425, x, y, .088, 'wood', .06), knob(x + dw * .4 * (1 if i < 2 else -1), y, .33))
    box(w + .05, d + .02, .032, 0, -.004, .52, 'wood', .011, along=0); _tv(.552); vase(-.94, 0, .552, .8); books(.93, .02, .552, 3, .22, .2); [box(.3, .22, .12, s, 0, .1, 'linen', .02) for s in (-.3, .3)]
def media_round():
    w, d = 2.1, .42; rbox(w - .3, d - .14, .1, 0, .01, 0, 'wood', .13, .003); rbox(w, d, .36, 0, 0, .1, 'wood', .2, .02, k=14); y = -d / 2
    for i in range(3): rbox(.53, .02, .3, (i - 1) * .55, y - .003, .13, 'wood', .009, .009); place(lathe([(0, 0), (.018, 0), (.023, .01), (.019, .02), (0, .024)], mat='wood', seg=26), (i - 1) * .55 + .2, y - .013, .28, (math.pi / 2, 0, 0))
    _tv(.46, 1.35); vase(-.85, 0, .46, .85); lathe([(.1 * math.sin(math.pi * i / 14), .1 - .1 * math.cos(math.pi * i / 14)) for i in range(15)], .84, 0, .46, 'ceramic', 32)
def media_iron():
    w, d = 2.0, .42
    for sx in (-1, 1):
        for sy in (-1, 1): box(.03, .03, .5, sx * (w / 2 - .015), sy * (d / 2 - .015), 0, 'iron', .002)
        [box(.024, d - .06, .024, sx * (w / 2 - .015), 0, q, 'iron', .002) for q in (.09, .47)]
    for sy in (-1, 1): [box(w - .06, .024, .024, 0, sy * (d / 2 - .015), q, 'iron', .002) for q in (.09, .47)]
    [box(w - .004, d / 3 - .003, .034, 0, (i - 1) * d / 3, .495, 'wood', .004, along=0) for i in range(3)]; box(w - .06, d - .06, .02, 0, 0, .114, 'wood', .003, along=0); carcass(.62, d - .04, .335, .135, 'wood', y=.005)
    for sx in (-1, 0, 1): box(.02, .3, .33, sx * .31 if sx else 0, 0, .135, 'iron', .001) if sx else None
    fr = [(i * .11 - .055 * 5) for i in range(6)]; box(.6, .02, .315, 0, -d / 2 + .012, .145, 'wood', .003, along=0); bar(0, -d / 2 + .002, .3, .16, 'iron', False)
    for sx in (-1, 1): box(.44, .3, .2, sx * .64, 0, .135, 'dark', .008); box(.1, .006, .024, sx * .64, -.153, .27, 'leather', .002)
    _tv(.529, 1.35); books(-.82, 0, .529, 3, .22, .2); vase(.84, .0, .529, .75, 'dark')
def media_brass():
    w, d = 2.3, .43; box(w - .06, d - .06, .1, 0, .01, 0, 'dark', .002); box(w, d, .016, 0, 0, .1, 'brass', .002, along=0); box(w, d - .02, .32, 0, .01, .116, 'wood', .003, along=0); y = -d / 2 - .002; n = 4
    for i in range(n):
        x = -w / 2 + w / n * (i + .5); m = 13; box(w / n - .008, .012, .3, x, y + .006, .126, 'wood', .002, along=2); [box(.024, .014, .3, x - w / n / 2 + .03 + k * (w / n - .06) / (m - 1), y - .004, .126, 'wood', .006, along=2) for k in range(m)] if i in (0, 3) else (bar(x + (w / n * .4) * (1 if i == 1 else -1), y, .28, .2))
    box(w + .01, d + .01, .024, 0, 0, .436, 'stone', .003, along=0); [box(.014, .02, .3, s * w / 4, y - .002, .126, 'brass', .002) for s in (-1, 1)]; _tv(.46, 1.45); vase(-.95, 0, .46, .8, 'brass'); books(.92, .02, .46, 2, .22, .2)
def media_slat():
    w, d = 2.0, .42; box(w - .3, d - .1, .1, 0, .02, 0, 'dark', .002); carcass(w, d, .36, .1, 'wood', .025, divs=1); y = -d / 2 + .014; lattice(.66, .306, -.65, y, .127, mid=False, gap=.024); lattice(.66, .306, .65, y, .127, mid=False, gap=.024); box(.02, d - .04, .31, -.31, .01, .125, 'wood', .002, along=2); box(.02, d - .04, .31, .31, .01, .125, 'wood', .002, along=2); box(.6, d - .05, .016, 0, .01, .28, 'wood', .002, along=0); box(.36, .24, .05, 0, 0, .298, 'dark', .004); books(0, 0, .127, 2, .26)
    _tv(.46, 1.3); vase(-.82, 0, .46, .8); twigs(-.82, 0, .66, .3, 7, 11, .18, .045); bowl(.82, 0, .46, .11, 'dark')
# ── 床頭櫃（檯面 .53，桌燈可直接放） ──
def nightstand():
    w, d = .48, .4; _legs(w, d, .15, .19, .15, 'wood', .015, .009, .014); carcass(w, d, .38, .15, 'wood', .02); box(w - .044, d - .03, .016, 0, .01, .345, 'wood', .002, along=0); box(w - .046, .018, .155, 0, -d / 2 + .011, .363, 'wood', .003, along=0); box(.1, .012, .008, 0, -d / 2 - .004, .49, 'brass', .002); books(.03, .02, .17, 2, .2, .1)
def ns_frame():
    w, d = .48, .4; box(w + .012, d + .01, .024, 0, 0, .506, 'wood', .008, along=0); carcass(w - .01, d - .02, .37, .136, 'wood', y=.01); y = -d / 2 - .012; [(fpanel(w - .03, .165, 0, y, q, 'wood', .032), knob(0, y + .01, q + .08)) for q in (.145, .325)]; box(w - .01, .02, .03, 0, -d / 2 + .02, .11, 'wood', .008, along=0)
    for sx in (-1, 1):
        for sy in (-1, 1): lathe([(0, 0), (.012, 0), (.016, .02), (.014, .05), (.022, .09), (.024, .137), (0, .137)], sx * .2, sy * .155, 0, 'wood', 20)
def ns_round():
    disc(.19, .04, 0, 0, 0, 'wood', .004, 48); W = .46; rloft([(W - .03, W - .08, .15, .04), (W, W - .05, .165, .055), (W, W - .05, .165, .27), (W, W - .05, .165, .51), (W - .02, W - .07, .155, .53)], 0, 0, 0, 'wood', k=14, sharp=60)
    for q, h in ((.075, .2), (.295, .2)): rbox(.27, .02, h, 0, -.206, q, 'wood', .009, .009); place(lathe([(0, 0), (.015, 0), (.02, .009), (.016, .019), (0, .022)], mat='wood', seg=24), 0, -.215, q + .1, (math.pi / 2, 0, 0))
def ns_iron():
    w, d = .46, .4
    for sx in (-1, 1):
        for sy in (-1, 1): box(.02, .02, .505, sx * (w / 2 - .01), sy * (d / 2 - .01), 0, 'iron', .002)
        box(.016, d - .04, .016, sx * (w / 2 - .01), 0, .06, 'iron', .001)
    [box(w - .04, .016, .016, 0, sy * (d / 2 - .01), .06, 'iron', .001) for sy in (-1, 1)]; box(w, d, .026, 0, 0, .504, 'wood', .004, along=0); box(w - .042, d - .042, .014, 0, 0, .074, 'wood', .002, along=0); box(w - .05, d - .03, .15, 0, .005, .345, 'wood', .003, along=0); box(w - .06, .016, .138, 0, -d / 2 + .014, .351, 'wood', .003, along=0); bar(0, -d / 2 + .006, .42, .12, 'iron', False); books(-.02, 0, .088, 3, .24)
def ns_brass():
    w, d = .48, .4; box(w, d, .02, 0, 0, .51, 'stone', .003); box(w, d, .012, 0, 0, .498, 'brass', .002); box(w - .02, d - .02, .34, 0, .005, .158, 'wood', .003, along=0); [(box(w - .03, .016, .16, 0, -d / 2 + .008, q, 'wood', .003, along=0), box(.16, .014, .012, 0, -d / 2 - .004, q + .148, 'brass', .002)) for q in (.163, .332)]
    for sx in (-1, 1): [box(.014, .014, .16, sx * (w / 2 - .02), sy * (d / 2 - .02), 0, 'brass', .002) for sy in (-1, 1)]; box(.012, d - .05, .012, sx * (w / 2 - .02), 0, 0, 'brass', .002)
def ns_slat():
    w, d = .46, .4; box(w - .08, d - .06, .05, 0, .01, 0, 'dark', .002); carcass(w, d, .48, .05, 'wood', .022); box(w - .044, d - .02, .018, 0, .005, .36, 'wood', .002, along=0); lattice(w - .05, .283, 0, -d / 2 + .014, .074, mid=False, gap=.024); bowl(0, 0, .378, .07, 'ceramic')
# ── 衣櫃 ──
def _ward(w, style):
    n = round(w / .6); H = 2.4; dw = w / n; y = -.28
    if style == 'frame':
        box(w, .57, H - .07, 0, .015, 0, 'wood', .004, along=2); crown(w - .04, .56, H - .07, 'wood', .02, .9); box(w + .004, .02, .1, 0, y + .002, 0, 'wood', .006, along=0)
        for i in range(n): x = -w / 2 + dw * (i + .5); fpanel(dw - .006, 2.2, x, y - .02, .105, 'wood', .075, .022, .011, midz=.82); knob(x + dw * .4 * (1 if i % 2 == 0 else -1), y - .02, 1.12)
    elif style == 'round':
        rbox(w, .58, H - .06, 0, .01, .06, 'wood', .07, .015, k=8); box(w - .16, .46, .06, 0, .02, 0, 'wood', .002)
        for i in range(n): x = -w / 2 + dw * (i + .5); g = .05 if i in (0, n - 1) else 0; s = -1 if i == 0 else 1; rbox(dw - .006 - g, .02, 2.24, x - s * g / 2, y - .012, .1, 'wood', .009, .009); a = 1 if i % 2 == 0 else -1; place(lathe([(0, 0), (.022, 0), (.028, .012), (.023, .025), (0, .029)], mat='wood', seg=28), x + a * (dw / 2 - .05), y - .022, 1.05, (math.pi / 2, 0, 0))
    elif style == 'iron':
        box(w - .04, .54, H - .04, 0, .02, .03, 'wood', .003, along=2); [box(.03, .03, H, sx * (w / 2 - .015), sy, 0, 'iron', .002) for sx in (-1, 1) for sy in (y + .005, .285)]; [box(w, .03, .03, 0, y + .005, q, 'iron', .002, along=0) for q in (.03, H - .03)]
        for i in range(n):
            x = -w / 2 + .03 + (w - .06) / n * (i + .5); ww = (w - .06) / n - .006; [box(.025, .02, 2.28, x + sx * (ww / 2 - .0125), y - .004, .064, 'iron', .002) for sx in (-1, 1)]; [box(ww, .02, .025, x, y - .004, q, 'iron', .002) for q in (.064, 1.2, 2.32)]
            m = 4; [box((ww - .05) / m - .003, .012, 2.24, x - (ww - .05) / 2 + (ww - .05) / m * (k + .5), y + .004, .085, 'wood', .002, along=2) for k in range(m)]; bar(x + (ww / 2 - .012) * (1 if i % 2 == 0 else -1), y - .012, 1.15, .3, 'iron')
    elif style == 'brass':
        box(w, .57, H, 0, .015, 0, 'wood', .003, along=2); box(w - .01, .01, .06, 0, y + .002, 0, 'dark', 0)
        for i in range(n):
            x = -w / 2 + dw * (i + .5); a = 1 if i % 2 == 0 else -1; mir = (n > 2 and i in (1, 2)) or (n == 2 and i == 1); box(dw - .006, .02, 2.32, x, y - .01, .066, 'wood', .002, along=2)
            if mir: box(dw - .06, .006, 2.26, x, y - .022, .096, 'mirror', .001)
            if mir: [box(.008, .008, 2.27, x + s * (dw / 2 - .026), y - .022, .091, 'brass', .001) for s in (-1, 1)]; [box(dw - .05, .008, .008, x, y - .022, q, 'brass', .001) for q in (.091, 2.353)]
            else: [box(.006, .008, 2.32, x + s * dw * .2, y - .021, .066, 'brass', .001) for s in (-1, 1)]
            box(.014, .022, 1.0, x + a * (dw / 2 - .014), y - .022, .7, 'brass', .003)
    elif style == 'slat':
        box(w, .57, H, 0, .015, 0, 'wood', .003, along=2); box(w - .01, .01, .05, 0, y + .002, 0, 'dark', 0); k = n // 2; pw = w / k
        for i in range(k):
            for j in (0, 1): x = -w / 2 + pw * i + pw / 4 + pw / 2 * j; lattice(pw / 2 - .004, 2.3, x, y - .012, .06, gap=.034)
        [box(.004, .03, 2.3, -w / 2 + w * i / n, y - .012, .06, 'dark', 0) for i in range(1, n)]
for _s in ('frame', 'round', 'iron', 'brass', 'slat'):
    globals()['ward_' + _s] = (lambda s: lambda: _ward(2.4, s))(_s); globals()['ward_%s_two' % _s] = (lambda s: lambda: _ward(1.2, s))(_s)

# ═════════ 椅 ═════════
def sweep_arc(prof, a0, a1, n, f=None, mat='fabric', sx=1, sy=1, lv=1, y=0):
    """斷面 prof[(r,z)…] 沿圓弧掃掠；f(t,a)→(z 位移, 半徑倍率)"""
    m = len(prof); V, F = [], []
    for i in range(n):
        t = i / (n - 1); a = math.radians(a0 + (a1 - a0) * t); dz, k = f(t, a) if f else (0, 1); zm = min(p[1] for p in prof); zx = max(p[1] for p in prof)
        for r, z in prof: q = (z - zm) / (zx - zm); V.append((r * k * math.cos(a) * sx, r * k * math.sin(a) * sy + y, z + dz * q))
    for i in range(n - 1):
        for j in range(m): k = (j + 1) % m; F.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    F += [tuple(range(m)), tuple((n - 1) * m + j for j in reversed(range(m)))]; me = bpy.data.meshes.new('sw'); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, mat); ob.modifiers.new('s', 'SUBSURF').levels = lv; apply_mods(ob); ob.data.shade_smooth(); box_uv(ob); return ob
def seat(r, h, x, y, z, mat='fabric', sc=(1, 1), dome=.02, pipe=True):
    """圓形坐墊：鼓面＋滾邊"""
    lathe([(0, 0), (r * .92, 0), (r * .985, h * .14), (r, h * .4), (r, h * .62), (r * .985, h * .82), (r * .93, h * .96), (r * .8, h + dome * .35), (r * .5, h + dome * .8), (0, h + dome)], x, y, z, mat, 48, sc)
    if pipe: [_tube0([(x + r * .987 * sc[0] * math.cos(i / 48 * 6.2832), y + r * .987 * sc[1] * math.sin(i / 48 * 6.2832), z + h * q) for i in range(48)], .0042, mat, True) for q in (.84, .14)]
def chair_french():
    """圓背軟墊椅（路易風）：橢圓背框、車腳"""
    seat(.225, .07, 0, -.01, .405, 'fabric', (1.04, 1), .022); lathe([(0, 0), (.2, 0), (.232, .008), (.236, .03), (.232, .052), (0, .055)], 0, -.01, .358, 'wood', 48, (1.04, 1)); ca = .16; cz = .73; tl = .13; W, H = .205, .215
    P = lambda r, a, o=0: (r * W * math.cos(a), .2 + (cz - .45 + r * H * math.sin(a)) * tl + o, cz + r * H * math.sin(a))
    tube([P(1.0, i / 44 * 6.2832) for i in range(44)], .0165, 'wood', True, 14); V, F = [], [] # 橢圓背墊（前後鼓）
    for s in (-1, 1):
        b = len(V); V.append(P(0, 0, s * .034)); K = 9; N = 44
        for j in range(1, K + 1):
            r = (j / K) ** .8 * .96; V += [P(r, i / N * 6.2832, s * .034 * max(0, 1 - r ** 3.2)) for i in range(N)]
        fs = [(b, b + 1 + i, b + 1 + (i + 1) % N) for i in range(N)] + [(b + 1 + (j - 1) * N + i, b + 1 + j * N + i, b + 1 + j * N + (i + 1) % N, b + 1 + (j - 1) * N + (i + 1) % N) for j in range(1, K) for i in range(N)]; F += [tuple(reversed(f)) for f in fs] if s > 0 else fs
    ob = _mesh(V, F, 'fabric'); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); ob.data.shade_smooth(); box_uv(ob, 0)
    for sx in (-1, 1): tube([(sx * .17, .165, .39), (sx * .165, .2, .5), P(1, math.radians(270 + sx * 42))], .014, 'wood', seg=12)
    for sx in (-1, 1): lathe([(0, 0), (.011, 0), (.013, .02), (.018, .24), (.024, .31), (.018, .322), (.026, .335), (.026, .375), (0, .375)], sx * .17, -.165, 0, 'wood', 22); leg(sx * .185, .225, 0, sx * .165, .16, .38, .013, .021)
def chair_luxe():
    """絨布直條弧背椅、黃銅細腳"""
    ob = sweep_arc([(.2, .46), (.21, .62), (.222, .735), (.238, .752), (.254, .735), (.262, .6), (.25, .46), (.225, .435)], -14, 194, 76, lambda t, a: (.045 * max(0, math.sin(a)), 1), 'fabric', 1.0, 1.0)
    for v in ob.data.vertices: # 直條繃布：沿弧面起伏
        a = (math.degrees(math.atan2(v.co.y, v.co.x)) + 104) % 360 - 104; r = math.hypot(v.co.x, v.co.y); c = (a + 14) / 208 * 15; k = abs(math.sin(math.pi * c)) ** .5; e = min(1, max(0, min(a + 14, 194 - a)) / 5); o = 1 if r > .236 else -1; f = 1 + o * .009 * k * e / r; v.co.x *= f; v.co.y *= f; v.co.z += (.005 * k * e if v.co.z > .7 else 0)
    seat(.225, .085, 0, -.015, .385, 'fabric', (1, 1), .022); lathe([(0, 0), (.19, 0), (.2, .006), (.2, .016), (0, .018)], 0, -.01, .368, 'brass', 48)
    for sx in (-1, 1): leg(sx * .2, -.2, 0, sx * .15, -.14, .372, .0075, .0115, 'brass'); leg(sx * .2, .215, 0, sx * .15, .13, .372, .0075, .0115, 'brass')
def chair_cream():
    """圓潤弧背椅：一體胖胖的背與坐墊"""
    sweep_arc([(.165, .44), (.172, .62), (.185, .70), (.22, .725), (.258, .70), (.272, .6), (.268, .46), (.24, .4), (.19, .4)], -24, 204, 26, lambda t, a: (.03 * max(0, math.sin(a)) - .05 * max(0, 1 - min(t, 1 - t) * 7), 1 - .03 * max(0, 1 - min(t, 1 - t) * 9)), 'fabric', 1, 1, 2)
    lathe([(0, 0), (.18, 0), (.225, .025), (.24, .06), (.236, .1), (.2, .135), (.1, .15), (0, .153)], 0, -.02, .335, 'fabric', 48)
    for sx in (-1, 1): [leg(sx * .17, sy * .165 - .005, 0, sx * .15, sy * .14, .36, .02, .026) for sy in (-1, 1)]
def chair_metal():
    """沖孔感金屬椅：鐵管骨架＋弧面鈑金座背"""
    def sheet(w, d, f, mat='iron', nx=16, ny=14, t=.004):
        V = [f((i / nx - .5) * w, (j / ny - .5) * d) for j in range(ny + 1) for i in range(nx + 1)]; F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)]; ob = _mesh(V, F, mat); ob.modifiers.new('t', 'SOLIDIFY').thickness = t; apply_mods(ob); ob.data.shade_smooth(); ob.data.set_sharp_from_angle(angle=math.radians(40)); box_uv(ob)
    e = lambda x, y: max(0, max(abs(x) / .19, abs(y) / .185) - .86) / .14
    sheet(.38, .37, lambda x, y: (x * (1 - .10 * (y > 0) * y / .185), y - .01, .452 - .012 * (1 - (x / .19) ** 2) * (1 - (y / .185) ** 2) - .022 * min(1, e(x, y)) ** 2)); sheet(.1, .32, lambda x, y: (x, .195 + .055 * ((y + .16) / .32) - .012 * (1 - (x / .05) ** 2), .47 + (y + .16) * 1.1))
    for sx in (-1, 1):
        leg(sx * .215, -.215, 0, sx * .165, -.165, .44, .011, .013, 'iron'); leg(sx * .2, .24, 0, sx * .16, .165, .44, .011, .013, 'iron'); leg(sx * .19, -.19, .2, sx * .18, .2, .2, .006, .006, 'iron')
    leg(-.185, -.19, .2, .185, -.19, .2, .006, .006, 'iron'); leg(-.18, .2, .2, .18, .2, .2, .006, .006, 'iron')
    tube([(-.16, .165, .44), (-.172, .2, .62), (-.165, .235, .78)] + [(-.165 * math.cos(q), .24 + .012 * math.sin(q), .78 + .075 * math.sin(q)) for q in (.35, .8, 1.2, 1.57, 1.94, 2.34, 2.8)] + [(.165, .235, .78), (.172, .2, .62), (.16, .165, .44)], .0115, 'iron', seg=12)
    [lathe([(0, 0), (.016, 0), (.016, .012), (0, .012)], sx * x, y, 0, 'dark', 14) for sx in (-1, 1) for x, y in ((.215, -.215), (.2, .24))]
def chair_wood():
    box(.43, .41, .032, 0, 0, .425, 'wood', .013); [box(.35, .02, .05, 0, q, .38, 'wood', .004, along=0) for q in (-.165, .17)]
    for sx in (-1, 1): leg(sx * .205, -.185, 0, sx * .185, -.165, .43, .013, .019); tube([(sx * .205, .215, 0), (sx * .185, .175, .43), (sx * .19, .195, .62), (sx * .2, .235, .82)], .0155, 'wood', seg=12); leg(sx * .195, -.17, .2, sx * .195, .2, .2, .008, .008); box(.02, .32, .05, sx * .18, 0, .38, 'wood', .004, along=1)
    for i in range(5): x = -.13 + i * .065; tube([(x, .178, .45), (x * 1.04, .188, .6), (x * 1.08, .228, .78)], .0075, 'wood')
    ob = box(.44, .024, .085, 0, .235, .755, 'wood', .011, (-.12, 0, 0)); 
    for v in ob.data.vertices: v.co.y += .025 * (1 - (v.co.x / .22) ** 2) - .012
    soft(.39, .37, .042, 0, -.01, .456, 'fabric', .02, .012, pipe=True, wr=.002)
# ═════════ 窗簾（單片 1×1，前端依窗縮放；x −.5…+.5、z 0…1、厚約 .1） ═════════
def curtain_linen():
    """布簾：厚棉麻、上緣 S 摺規律、往下漸亂"""
    n, k = 168, 18; V, F = [], []; w = 7
    for j in range(k + 1):
        t = j / k # 0 下緣 → 1 上緣
        for i in range(n + 1):
            x = i / n; ph = x * 2 * math.pi * w + .55 * (1 - t) * math.sin(x * 9 + 1) ; a = .036 + .012 * (1 - t) + .006 * _n(x * 5, t * 1.5, 0); y = a * math.sin(ph) * (1 + .22 * _n(x * 6, t * 2, 4)); xx = x - .5 + .017 * math.sin(2 * ph) * -1; V.append((max(-.5, min(.5, xx)), y, t))
    F = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)]; ob = _mesh(V, F, 'curtain'); ob.modifiers.new('t', 'SOLIDIFY').thickness = .006; apply_mods(ob); ob.data.shade_smooth(); box_uv(ob, 2)
def curtain_roman():
    """羅馬簾：放下約七成、下段四道水平疊摺。z=1 為窗頂"""
    n, V, F = 10, [], []; pr = [(0, 1.0), (-.004, .9), (-.006, .78), (-.004, .66)]; z = .60
    for i in range(4): pr += [(-.012, z + .02), (-.038 - .004 * i, z - .035), (-.046 - .004 * i, z - .06), (-.03, z - .072), (-.012, z - .045), (-.008, z - .02)]; z -= .052
    pr += [(-.014, z), (-.016, z - .05), (-.012, z - .07), (.0, z - .07)]; m = len(pr)
    for i in range(n + 1): x = i / n - .5; V += [(x, y - .006 * math.sin((x + .5) * math.pi) * (1 if q < .66 else .3) + .02, q - .008 * math.sin((x + .5) * math.pi) * (1 if q < .66 else 0)) for y, q in pr]
    F = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n) for j in range(m - 1)]; ob = _mesh(V, F, 'curtain'); ob.modifiers.new('t', 'SOLIDIFY').thickness = .004; ob.modifiers.new('b', 'SUBSURF').levels = 1; apply_mods(ob); ob.data.shade_smooth(); box_uv(ob, 0); box(1, .035, .03, 0, .025, .97, 'curtain', .004, along=0)
def curtain_wood():
    """木百葉：葉片微開，附上下槓與拉繩"""
    n = 26; box(1, .06, .035, 0, 0, .965, 'wood', .003, along=0); box(1, .05, .016, 0, 0, .0, 'wood', .003, along=0)
    for i in range(n): box(.994, .05, .0032, 0, 0, .03 + i * .93 / (n - 1), 'wood', .0012, (.62, 0, 0), along=0)
    for x in (-.36, 0, .36): [box(.02, .0012, .96, x, y, .01, 'linen', 0, along=2) for y in (-.027, .027)]

def ball(r, x, y, z, mat='accent', sq=.94): n = 12; return lathe([(r * math.sin(math.pi * i / n), r * sq * (1 - math.cos(math.pi * i / n)) - (.12 * r if i == n else 0)) for i in range(n + 1)], x, y, z, mat, 28)
# ═════════ 廚具：凹槽水槽、框板門變體 ═════════
SHAKER = False
def kdoor(w, h, x, y, z, along=2, side=0):
    """門片：平板，或框板＋銅鈕（SHAKER）"""
    if not SHAKER: return box(w, .018, h, x, y, z, 'wood', .002, along=along)
    fpanel(w, h, x, y - .009, z, 'wood', min(.055, h * .24), .018, .008); k = .012
    if along == 0: place(lathe([(0, 0), (.005, 0), (.005, .004), (.011, .008), (.011, .012), (0, .014)], mat='brass', seg=18), x, y - .009, z + h / 2, (math.pi / 2, 0, 0))
    else: place(lathe([(0, 0), (.005, 0), (.005, .004), (.011, .008), (.011, .012), (0, .014)], mat='brass', seg=18), x + (side or 1) * (w / 2 - .028), y - .009, z + (h - .09 if z < 1 else .09), (math.pi / 2, 0, 0))
def _slab(w, d, h, z, hole=None, mat='stone', y=0, bev=.002):
    """檯面；hole=(中心x, 中心y, 寬, 深) 時挖孔"""
    if not hole: return box(w, d, h, 0, y, z, mat, bev, along=0)
    cx, cy, a, b = hole; x0, x1 = -w / 2, w / 2; y0, y1 = y - d / 2, y + d / 2; u0, u1, v0, v1 = cx - a / 2, cx + a / 2, cy - b / 2, cy + b / 2
    box(u0 - x0, d, h, (u0 + x0) / 2, y, z, mat, .0012, along=0); box(x1 - u1, d, h, (x1 + u1) / 2, y, z, mat, .0012, along=0); box(a, v0 - y0, h, cx, (v0 + y0) / 2, z, mat, .0012, along=0); box(a, y1 - v1, h, cx, (y1 + v1) / 2, z, mat, .0012, along=0)
def basin_(w, d, dep, x, y, z, mat='steel', r=.05, lip=.012, over=0):
    """嵌入式水槽：z 為槽口高；over＝上緣高出"""
    rloft([(w + 2 * lip, d + 2 * lip, r + lip, z + over - .003), (w + 2 * lip, d + 2 * lip, r + lip, z + over), (w, d, r, z + over), (w - .004, d - .004, r, z - .01), (w - .012, d - .012, r, z - dep + .03), (w - .03, d - .03, r * .9, z - dep + .008), (w - .07, d - .07, r * .6, z - dep)], x, y, 0, mat, cap0=False, sharp=50); disc(.036, .004, x, y, z - dep, 'dark', .001, 28); lathe([(.024, 0), (.04, 0), (.042, .004), (.024, .005)], x, y, z - dep + .001, 'metal', 28)
def _kbase(w, fronts=2, drawer=False, hole=None):
    box(w, KD - .07, .1, 0, .025, 0, 'dark', 0)
    if hole: carcass(w, KD - .03, .74, .1, 'wood', .018, .01, top=False)
    else: box(w, KD - .03, .74, 0, .01, .1, 'wood', 0, along=0)
    _slab(w, KD + .02, .035, .84, hole)
    if drawer: [kdoor(w - .005, h - .005, 0, -.287, z, 0) for z, h in ((.105, .29), (.4, .29), (.695, .125))]
    else: [kdoor(w / fronts - .005, .715, -w / 2 + w / fronts * (i + .5), -.287, .105, 2, 1 if i % 2 == 0 else -1) for i in range(fronts)]
def _kupper(w, n=2, z0=1.48, h=.86):
    box(w, .33, h, 0, .135, z0, 'wood', 0, along=0); [kdoor(w / n - .005, h - .005, -w / 2 + w / n * (i + .5), -.04, z0 + .002, 2, 1 if i % 2 == 0 else -1) for i in range(n)]; box(w, .014, .007, 0, .22, z0 - .006, 'light', 0)
def _ksplash(w, h=.6): box(w, .014, h, 0, KD / 2 - .002, .875, 'stone', 0, along=0)
def bottle(x, y, z, h=.16, r=.026, mat='dark', cap='metal'): lathe([(0, 0), (r * .95, 0), (r, .006), (r, h * .66), (r * .8, h * .74), (r * .36, h * .8), (r * .34, h * .92), (0, h * .92)], x, y, z, mat, 24); lathe([(0, 0), (r * .42, 0), (r * .42, h * .1), (0, h * .1)], x, y, z + h * .9, cap, 18)
def _ksink(w, up):
    _kbase(w, 2, hole=(0, -.02, .6, .4)); _ksplash(w, .6 if up else .1); basin_(.6, .4, .2, 0, -.02, .875, 'steel', .032, .012, .0015)
    tube([(0, .235, .875), (0, .235, 1.17), (0, .22, 1.215), (0, .18, 1.24), (0, .115, 1.24), (0, .075, 1.215), (0, .06, 1.17), (0, .06, 1.12)], .0125, 'brass', seg=16); cyl(.016, .035, 0, .06, 1.1, 'brass', seg=20); lathe([(0, 0), (.026, 0), (.026, .004), (.02, .01), (.02, .06), (0, .06)], 0, .235, .875, 'brass', 28); tube([(.02, .235, .915), (.05, .235, .925), (.085, .235, .95)], .006, 'brass'); bottle(.35, .23, .875, .17, .028, 'dark')
    if up: box(.3, .014, .24, -.29, .272, .875, 'wood', .006, (-.1, 0, 0), along=2)
    if up: _kupper(w, 2)
def k_base(): _kbase(.6, 1, True); _ksplash(.6); _kupper(.6, 1); box(.26, .02, .36, .1, .27, .875, 'wood', .008, (-.12, 0, 0), along=2); bowl(-.14, .06, .875, .11, 'ceramic'); [ball(.034, -.14 + dx, .06 + dy, .908, 'accent' if i else 'leaf') for i, (dx, dy) in enumerate(((-.03, .02), (.035, .015), (0, -.035)))]
def k_low(): _kbase(.6, 1, True); _ksplash(.6, .1); vase(-.02, .1, .875, .95, 'dark'); twigs(-.02, .1, 1.1, .5, 10, 16, .3, .055)
def k_hob():
    w = .8; _kbase(w, 1, True); _ksplash(w, .75); box(.72, .46, .008, 0, -.01, .875, 'screen', .003)
    for x, r in ((-.19, .085), (.19, .085)):
        tube([(x + r * math.cos(i / 28 * 6.283), r * math.sin(i / 28 * 6.283), .9) for i in range(28)], .006, 'iron', True)
        for k in range(4): a = k * 1.5708 + .785; tube([(x + .03 * math.cos(a), .03 * math.sin(a), .9), (x + .125 * math.cos(a), .125 * math.sin(a), .9), (x + .125 * math.cos(a), .125 * math.sin(a), .884)], .005, 'iron')
        disc(.042, .014, x, 0, .883, 'iron')
    for s in (-.05, .05): lathe([(0, 0), (.019, 0), (.018, .014), (.015, .02), (0, .021)], s, -.19, .883, 'steel', 24)
    lathe([(0, 0), (.11, 0), (.125, .02), (.13, .11), (.135, .12), (.12, .12), (.115, .02), (0, .015)], -.19, 0, .907, 'ceramic', 44); lathe([(0, .03), (.06, .026), (.115, .012), (.134, 0), (.13, -.004), (0, -.004)], -.19, 0, 1.031, 'ceramic', 44); lathe([(0, 0), (.007, 0), (.008, .01), (.018, .018), (.016, .028), (0, .03)], -.19, 0, 1.058, 'brass', 20); [tube([(-.19 + s * .128, -.03, 1.0), (-.19 + s * .16, -.026, 1.004), (-.19 + s * .16, .026, 1.004), (-.19 + s * .128, .03, 1.0)], .006, 'ceramic') for s in (-1, 1)]
    box(w, .33, .62, 0, .135, 1.72, 'wood', 0, along=0); [kdoor(w / 2 - .005, .615, (i - .5) * w / 2, -.04, 1.722, 2, -1 if i else 1) for i in range(2)]; box(w - .04, .42, .05, 0, .09, 1.665, 'steel', .006); box(w - .2, .02, .004, 0, .02, 1.662, 'light', 0); [box(.26, .2, .003, s * .17, .12, 1.663, 'dark', 0) for s in (-1, 1)]
def k_corner(up=True):
    box(.6, .6, .74, .01, .01, .1, 'wood', 0); box(.62, .62, .035, 0, 0, .84, 'stone', .002, along=0); box(.55, .55, .1, .03, .03, 0, 'dark', 0); box(.62, .014, .6, 0, .3, .875, 'stone', 0, along=0); box(.014, .62, .6, .3, 0, .875, 'stone', 0, along=1); vase(.12, .12, .875, .9, 'ceramic'); twigs(.12, .12, 1.1, .3, 7, 12, .18, .045) if not up else None
    if up: box(.62, .33, .86, 0, .135, 1.48, 'wood', 0, along=0); box(.33, .3, .86, .135, -.17, 1.48, 'wood', 0, along=1)
def k_tall():
    w = .6; box(w, KD - .02, 2.24, 0, .01, .1, 'wood', 0, along=2); box(w, KD - .07, .1, 0, .025, 0, 'dark', 0); [kdoor(w - .005, h - .005, 0, -.292, z, 2) for z, h in ((.105, .55), (1.72, .62))]
    for z, h in ((.67, .59), (1.27, .44)): box(w - .012, .02, h, 0, -.293, z, 'dark', .003); box(w - .09, .006, h - .17, 0, -.304, z + .035, 'screen', .002); tube([(-.22, -.3, z + h - .105), (-.22, -.335, z + h - .105), (.22, -.335, z + h - .105), (.22, -.3, z + h - .105)], .0075, 'steel', seg=12); box(.12, .003, .03, 0, -.304, z + h - .05, 'light', 0); [place(lathe([(0, 0), (.015, 0), (.014, .012), (0, .013)], mat='steel', seg=20), s * .19, -.302, z + h - .036, (math.pi / 2, 0, 0)) for s in (-1, 1)]
def _shk(f):
    def g(): 
        global SHAKER; SHAKER = True; f(); SHAKER = False
    return g
for _s in ('k_base', 'k_low', 'k_sink', 'k_sink_up', 'k_hob', 'k_tall'): globals()[_s + '_shaker'] = _shk(globals()[_s])
def k_corner_low(): k_corner(False)
# 轉角櫃的可見面是朝前（-Y）與朝左（-X）的窄面：加框板線條
def _kc_shaker(up):
    k_corner(up); fpanel(.59, .715, .01, -.296, .11, 'wood', .055, .006, .003)
    a = [o for o in bpy.context.scene.objects]; fpanel(.59, .715, 0, 0, .11, 'wood', .055, .006, .003)
    for o in bpy.context.scene.objects:
        if o not in a: o.data.transform(Matrix.Translation((-.296, .01, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Z'))
def k_corner_shaker(): _kc_shaker(True)
def k_corner_low_shaker(): _kc_shaker(False)
# ═════════ 衛浴 ═════════
def _vanity(w, two=False):
    bx = 0 if w < 1 else w * .14; carcass(w, .47, .36, .38, 'wood', .018, .015); _slab(w + .02, .51, .07, .74, None, 'stone', 0, .004)
    if SHAKER: [fpanel((w - .012) / 2 - .003, .35, sx * (w - .012) / 4, -.234, .388, 'wood', .05, .016, .008) for sx in (-1, 1)]; [knob(sx * .035, -.226, .6, 'brass', .011) for sx in (-1, 1)]
    else: [box(w - .012, .016, .172, 0, -.226, .388 + i * .178, 'wood', .003, along=0) for i in range(2)]
    box(w, .015, .2, 0, .247, .81, 'stone', .001, along=0)
    rloft([(.43, .30, .05, .81), (.455, .325, .06, .816), (.46, .33, .062, .85), (.462, .332, .062, .902), (.458, .328, .06, .908), (.446, .316, .056, .908), (.44, .31, .054, .902), (.43, .30, .054, .86), (.40, .27, .06, .832), (.3, .18, .06, .825)], bx, -.01, 0, 'porcelain', cap0=False, sharp=50); disc(.024, .004, bx, -.01, .8245, 'brass', .001, 28); _faucet(bx, .24, 1.02)
    m = w - .02; box(m, .13, .78, 0, .185, 1.2, 'wood', .003, along=0); k = 2 if w < 1 else 3
    if SHAKER:
        for i in range(k): x = -m / 2 + m / k * (i + .5); ww = m / k - .004; [box(.032, .014, .77, x + sx * (ww / 2 - .016), .113, 1.205, 'wood', .002, along=2) for sx in (-1, 1)]; [box(ww - .064, .014, .032, x, .113, q, 'wood', .002, along=0) for q in (1.205, 1.943)]; box(ww - .06, .006, .71, x, .117, 1.235, 'mirror', 0)
    else: [box(m / k - .004, .012, .77, -m / 2 + m / k * (i + .5), .114, 1.205, 'mirror', .002) for i in range(k)]
    box(m - .04, .012, .006, 0, .2, 1.193, 'light', 0); box(m - .04, .012, .006, 0, .2, 1.982, 'light', 0); bottle(-w / 2 + .09, .12, .81, .16, .028); bottle(-w / 2 + .165, .13, .81, .13, .026, 'accent')
    if w > 1: vase(-w / 2 + .3, .03, .81, .72, 'dark'); twigs(-w / 2 + .3, .03, .98, .42, 9, 16, .24, .055)
    else: lathe([(0, 0), (.028, 0), (.033, .09), (.029, .09), (.025, .01), (0, .008)], w / 2 - .09, .12, .81, 'ceramic', 26); [leg(w / 2 - .09, .12, .83, w / 2 - .09 + a, .12 + b, .99, .003, .0035, m_, 8) for a, b, m_ in ((-.025, .01, 'wood'), (.022, .014, 'linen'))]
def vanity(): _vanity(.8)
def vanity_wide(): _vanity(1.2)
vanity_shaker = _shk(vanity); vanity_shaker_wide = _shk(vanity_wide)
def egg(secs, x, y, z, mat='porcelain', n=52, back=.62, cap0=False, cap1=False):
    """蛋形放樣（馬桶）：secs [(半寬, 前長, 後長, 高, y位移)…]"""
    V, F = [], []
    for a, f, b, h, *o in secs:
        for i in range(n): q = i / n * 6.2832; c, s = math.cos(q), math.sin(q); V.append((a * c, (b * (abs(s) ** back) if s > 0 else -f * abs(s)) + (o[0] if o else 0), h))
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(secs) - 1) for i in range(n)]
    for on, j, flip in ((cap0, 0, 1), (cap1, len(secs) - 1, 0)):
        if on: c = len(V); V.append((0, secs[j][4] if len(secs[j]) > 4 else 0, secs[j][3])); fs = [(j * n + i, j * n + (i + 1) % n, c) for i in range(n)]; F += [tuple(reversed(f)) for f in fs] if flip else fs
    ob = _mesh(V, F, mat); ob.data.set_sharp_from_angle(angle=math.radians(50)); box_uv(ob); return place(ob, x, y, z)
def toilet():
    egg([(.125, .2, .3, 0), (.132, .21, .3, .02), (.14, .235, .3, .15), (.165, .285, .3, .28), (.181, .305, .3, .35), (.186, .312, .3, .385), (.18, .306, .29, .397), (.0, .0, .0, .397)], 0, -.05, 0, cap0=True)
    egg([(.186, .313, .19, 0), (.19, .318, .195, .006), (.19, .318, .195, .018), (.186, .313, .19, .023)], 0, -.05, .4); egg([(.187, .315, .19, 0), (.191, .319, .195, .005), (.19, .317, .194, .018), (.17, .29, .175, .028), (.09, .16, .1, .034), (0, 0, 0, .035)], 0, -.05, .4245)
    rbox(.375, .175, .345, 0, .255, .39, 'porcelain', .04, .012); rbox(.385, .185, .032, 0, .255, .735, 'porcelain', .042, .012); lathe([(0, 0), (.024, 0), (.024, .003), (.02, .005), (0, .005)], 0, .25, .767, 'steel', 28); box(.012, .01, .02, .0, .165, .42, 'porcelain', .003)
    lathe([(.018, 0), (.05, 0), (.05, .1), (.018, .1), (.018, 0)], .32, .28, .62, 'paper', 28, rot=(0, math.pi / 2, 0)); tube([(.26, .345, .64), (.26, .28, .64), (.44, .28, .64)], .006, 'brass')
def towel():
    tube([(-.28, .04, 0), (-.28, -.03, 0), (.28, -.03, 0), (.28, .04, 0)], .008, 'brass', seg=10); [place(lathe([(0, 0), (.02, 0), (.02, .006), (0, .007)], mat='brass', seg=22), sx * .28, .048, 0, (math.pi / 2, 0, 0)) for sx in (-1, 1)]
    for x, w, l, m in ((-.08, .3, .49, 'linen'), (.17, .15, .33, 'throw')):
        nx, V, sd = round(w / .014), [], R.random() * 9; path = [(-.0135 * math.cos(q) - .03, .0135 * math.sin(q)) for q in (0, .5, 1.05, 1.57, 2.1, 2.64, 3.14)]; pr = [(-.0435, -l + l * i / 16) for i in range(16)] + path + [(-.0165, -(l - .05) * i / 14) for i in range(1, 15)]
        for y, z in pr:
            for i in range(nx + 1): u = i / nx - .5; d = max(0, -z) / l; V.append((x + u * w * (1 - .05 * d), y + (.0065 * math.sin(u * 17 + sd) + .004 * _n(u * 6, z * 5, sd)) * min(1, d * 2.5) * (1 if y < -.03 else .4), z))
        F = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(len(pr) - 1) for i in range(nx)]; ob = _mesh(V, F, m); ob.modifiers.new('t', 'SOLIDIFY').thickness = .009; ob.modifiers['t'].offset = 0; apply_mods(ob); ob.data.shade_smooth(); box_uv(ob, 2)
def tub():
    pr = [(.655, .285, 0), (.675, .3, .012), (.7, .318, .12), (.745, .35, .3), (.79, .38, .47), (.812, .393, .545), (.82, .4, .562), (.819, .399, .572), (.812, .393, .577), (.79, .372, .574), (.778, .36, .56), (.755, .342, .47), (.715, .31, .33), (.65, .262, .21), (.56, .2, .15), (.4, .13, .13), (.2, .06, .126), (0, 0, .125)]; N = 72; V = []; pw = .82
    for a, b, h in pr:
        for i in range(N): q = i / N * 6.2832; c, s_ = math.cos(q), math.sin(q); V.append((a * math.copysign(abs(c) ** pw, c), b * math.copysign(abs(s_) ** pw, s_), h))
    ob = _mesh(V, [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(len(pr) - 1) for i in range(N)], 'porcelain'); box_uv(ob)
    disc(.032, .005, .35, 0, .126, 'brass', .001, 28); tube([(0, .4, 0), (0, .4, .78), (0, .385, .81), (0, .35, .825), (0, .24, .825), (0, .225, .81), (0, .22, .78)], .0125, 'brass', seg=14); [tube([(s * .0, .4, .66), (s * .06, .395, .66)], .008, 'brass') for s in (-1, 1)]; lathe([(0, 0), (.035, 0), (.035, .008), (.013, .012), (0, .012)], 0, .4, 0, 'brass', 26)

# ═════════ 生活物件 ═════════
def table_setting():
    """四人份餐具；原點＝桌面高度"""
    for sx in (-1, 1):
        for sy in (-1, 1):
            X, Y = sx * .29, sy * .235; a = 0 if sy < 0 else math.pi; c, s = math.cos(a), math.sin(a); P = lambda u, v: (X + u * c - v * s, Y + u * s + v * c)
            lathe([(0, 0), (.085, 0), (.095, .004), (.13, .016), (.132, .019), (.125, .018), (.092, .0075), (0, .006)], X, Y, 0, 'ceramic', 48); lathe([(0, 0), (.06, 0), (.068, .003), (.096, .014), (.098, .0165), (.092, .0155), (.064, .0065), (0, .005)], X, Y, .0075, 'porcelain', 44)
            x, y = P(-.185, 0); ob = soft(.075, .19, .011, 0, 0, 0, 'linen', .005, .002, wr=.0012, seam=False); place(ob, x, y, .0005, (0, 0, a))
            for u, k in ((-.192, 'f'), (.16, 'k'), (.178, 's')):
                x, y = P(u, -.01); h = .0125 if k == 'f' else .001; q = [box(.0055, .115, .0025, 0, -.04, h, 'steel', .001)]
                if k == 'f': q += [box(.019, .03, .002, 0, .03, h, 'steel', .001)] + [box(.0026, .04, .002, t * .0055, .06, h, 'steel', .0008) for t in (-1.5, -.5, .5, 1.5)]
                elif k == 'k': q += [box(.015, .1, .0018, .002, .065, h, 'steel', .0009)]
                else: q += [lathe([(0, 0), (.012, .001), (.018, .005), (.017, .0055), (.011, .002), (0, .0015)], 0, .04, h, 'steel', 24, (.85, 1.35))]
                for o in q: place(o, x, y, 0, (0, 0, a))
            x, y = P(.15, .15); lathe([(0, 0), (.03, 0), (.031, .004), (.034, .09), (.0325, .09), (.029, .006), (0, .005)], x, y, 0, 'glasspot', 32)
def book_stack():
    z = 0
    for i, (w, d, h, m) in enumerate(((.3, .22, .034, 'dark'), (.28, .21, .026, 'linen'), (.25, .19, .03, 'accent'), (.22, .16, .02, 'paper'))):
        a = (R.random() - .5) * .22; [box(w, d, .003, 0, 0, z + q, m, .001, (0, 0, a)) for q in (0, h - .003)]; box(.004, d, h, -w / 2 * math.cos(a), -w / 2 * math.sin(a), z, m, .0015, (0, 0, a)); box(w - .01, d - .012, h - .006, .002, 0, z + .003, 'paper', .0008, (0, 0, a)); z += h
    lathe([(0, 0), (.03, 0), (.045, .02), (.05, .045), (.044, .045), (.038, .02), (0, .008)], .02, 0, z, 'brass', 32)
def tray_set():
    """托盤花器組"""
    rloft([(.4, .26, .06, 0), (.42, .28, .07, .004), (.44, .3, .08, .034), (.436, .296, .078, .036), (.432, .292, .076, .034), (.41, .27, .066, .01), (.3, .2, .05, .008)], 0, 0, 0, 'wood', k=10); vase(-.11, .03, .008, .62); twigs(-.11, .03, .17, .26, 9, 13, .16, .045); lathe([(0, 0), (.037, 0), (.04, .004), (.04, .085), (.036, .087), (.034, .07), (0, .068)], .06, .05, .008, 'ceramic', 32); cyl(.0015, .012, .06, .05, .076, 'dark', seg=6); lathe([(0, 0), (.028, 0), (.03, .003), (.03, .06), (.027, .062), (.025, .045), (0, .044)], .135, -.02, .008, 'glasspot', 28); lathe([(0, 0), (.03, 0), (.055, .02), (.06, .035), (.056, .035), (.048, .02), (0, .008)], .03, -.07, .008, 'brass', 32)
def kitchen_set():
    """廚房小物：砧板、油醋瓶、調味罐、餐具筒"""
    box(.24, .018, .34, -.2, .1, 0, 'wood', .009, (-.14, 0, 0), along=2); place(lathe([(0, 0), (.1, 0), (.108, .004), (.108, .012), (.1, .016), (0, .016)], mat='wood', seg=44), -.08, .088, .109, (math.pi / 2 - .14, 0, 0)); bottle(.02, .06, 0, .27, .032, 'glasspot', 'wood'); bottle(.095, .075, 0, .24, .03, 'dark', 'wood')
    lathe([(0, 0), (.055, 0), (.06, .006), (.06, .14), (.056, .145), (.053, .14), (.053, .02), (0, .015)], .21, .05, 0, 'ceramic', 36)
    for i, (a, b, l) in enumerate(((-.02, .01, .3), (.022, .015, .32), (.0, -.02, .29), (.03, -.015, .3))): leg(.21 + a * .4, .05 + b * .4, .03, .21 + a * 1.6, .05 + b * 1.6, l * .8, .005, .005, 'wood', 10); place(lathe([(.022 * math.sin(math.pi * q / 12), -.034 * math.cos(math.pi * q / 12)) for q in range(13)], mat='wood', seg=24, scale=(1, .35)), .21 + a * 1.7, .05 + b * 1.7, l * .8 + .02, (0, a * 4, i))
    for i, x in enumerate((-.12, -.045)): lathe([(0, 0), (.03, 0), (.032, .003), (.032, .07), (.03, .073), (0, .073)], x, -.06, 0, 'glasspot', 28); lathe([(0, 0), (.026, 0), (.026, .045), (0, .045)], x, -.06, .004, 'accent' if i else 'paper', 24); lathe([(0, 0), (.033, 0), (.033, .012), (.03, .016), (0, .016)], x, -.06, .073, 'wood', 28)
    bowl(.09, -.07, 0, .075, 'ceramic'); [ball(.026, .09 + a, -.07 + b, .022) for a, b in ((-.022, .008), (.022, .012), (.002, -.025))]
def bath_set():
    """浴室瓶罐與毛巾捲"""
    rloft([(.34, .13, .025, 0), (.36, .15, .03, .004), (.36, .15, .03, .014), (.352, .142, .028, .016), (.345, .135, .026, .01)], 0, 0, 0, 'stone', k=6)
    for x, h, r, m in ((-.13, .17, .03, 'dark'), (-.06, .15, .028, 'accent')): lathe([(0, 0), (r, 0), (r * 1.03, .006), (r * 1.03, h * .68), (r * .7, h * .76), (r * .4, h * .78), (r * .4, h * .86), (0, h * .86)], x, .01, .01, m, 28); tube([(x, .01, .01 + h * .84), (x, .01, .01 + h * 1.0), (x, -.03, .01 + h * .99)], .004, 'metal'); box(r * 1.1, .001, h * .3, x, .01 - r * 1.035, .01 + h * .2, 'paper', 0)
    for i, (x, z) in enumerate(((.055, .042), (.125, .042), (.09, .1))): # 毛巾捲：螺旋斷面
        N = 70; V = []; P = [((.006 + .026 * t / N) * math.cos(t / N * 21), (.006 + .026 * t / N) * math.sin(t / N * 21)) for t in range(N + 1)]
        for y in (-.062, -.02, .02, .062): V += [(x + a, y + (.002 * math.sin(i_ * .3)), z + b) for i_, (a, b) in enumerate(P)]
        F = [(j * (N + 1) + t, j * (N + 1) + t + 1, (j + 1) * (N + 1) + t + 1, (j + 1) * (N + 1) + t) for j in range(3) for t in range(N)]; ob = _mesh(V, F, 'linen' if i < 2 else 'throw'); ob.modifiers.new('t', 'SOLIDIFY').thickness = .0065; apply_mods(ob); ob.data.shade_smooth(); ob.data.set_sharp_from_angle(angle=math.radians(50)); box_uv(ob, 1)
def coat_rack():
    """衣帽架：掛有外套、帽子與提袋"""
    lathe([(0, 0), (.17, 0), (.175, .006), (.17, .022), (.05, .03), (.02, .04), (0, .04)], 0, 0, 0, 'wood', 48); lathe([(0, 0), (.019, 0), (.016, 1.6), (.022, 1.68), (.026, 1.71), (.018, 1.745), (0, 1.75)], 0, 0, .03, 'wood', 24)
    for i in range(6): a = i * 1.0472 + .3; z = 1.62 if i % 2 else 1.46; c, s = math.cos(a), math.sin(a); tube([(.01 * c, .01 * s, z), (.1 * c, .1 * s, z + .03), (.15 * c, .15 * s, z + .09)], .0085, 'wood', seg=10); lathe([(0, -.012), (.011, -.006), (.012, .004), (0, .012)], .152 * c, .152 * s, z + .095, 'wood', 14)
    def garment(a, z, L, w, mat, r0=.035): # 掛著的外套：由上往下展開的褶
        N, K = 60, 26; V = []; cx, cy = .135 * math.cos(a), .135 * math.sin(a)
        for j in range(K + 1):
            t = j / K; r = r0 + (w - r0) * min(1, t * 2.3) ** .6
            for i in range(N): q = i / N * 6.2832; f = 1 + (.17 * math.sin(q * 5 + 1.3) + .09 * math.sin(q * 9)) * min(1, .25 + t); V.append((cx + r * f * (math.cos(q) * math.cos(a) * .62 - math.sin(q) * math.sin(a)), cy + r * f * (math.cos(q) * math.sin(a) * .62 + math.sin(q) * math.cos(a)), z - L * t - .012 * math.sin(q * 3) * t))
        F = [(j * N + (i + 1) % N, j * N + i, (j + 1) * N + i, (j + 1) * N + (i + 1) % N) for j in range(K) for i in range(N)] + [tuple(range(N)), tuple(reversed(range(K * N, K * N + N)))]; ob = _mesh(V, F, mat); ob.data.set_sharp_from_angle(angle=math.radians(60)); box_uv(ob, 2)
    garment(-1.79 + .0, 1.55, .78, .13, 'accentfab'); garment(.3 + 1.0472 * 5, 1.7, .55, .1, 'linen'); a = .3 + 1.0472 * 2; place(lathe([(0, .11), (.05, .108), (.085, .09), (.092, .03), (.095, .01), (.165, .0), (.168, -.004), (.09, .002), (0, .004)], mat='cord', seg=48), .15 * math.cos(a), .15 * math.sin(a), 1.555, (.25, .1, 0))
def kids_desk():
    """兒童書桌椅組"""
    rbox(.8, .45, .025, 0, .12, .505, 'wood', .06, .008); [leg(sx * .35, .12 + sy * .18, 0, sx * .31, .12 + sy * .15, .51, .016, .022) for sx in (-1, 1) for sy in (-1, 1)]; box(.62, .3, .06, 0, .14, .445, 'wood', .006, along=0); rbox(.3, .28, .025, 0, -.22, .285, 'wood', .07, .008); [leg(sx * .125, -.22 + sy * .115, 0, sx * .105, -.22 + sy * .095, .29, .013, .018) for sx in (-1, 1) for sy in (-1, 1)]
    [leg(sx * .1, -.335, .3, sx * .11, -.375, .5, .011, .011) for sx in (-1, 1)]; ob = rbox(.3, .02, .13, 0, -.375, .45, 'wood', .009, .009); lathe([(0, 0), (.032, 0), (.034, .09), (.03, .09), (.028, .008), (0, .006)], .29, .24, .53, 'ceramic', 28)
    for i, m in enumerate(('accent', 'leaf', 'wood', 'accentfab')): a = i * 1.6; leg(.29 + .01 * math.cos(a), .24 + .01 * math.sin(a), .54, .29 + .034 * math.cos(a), .24 + .034 * math.sin(a), .685, .0035, .0035, m, 8)
    books(-.26, .22, .53, 3, .18, .15); box(.24, .17, .002, .02, .06, .53, 'paper', 0, (0, 0, .12)); [box(.05, .05, .05, -.16 + i * .052 * (i < 2) + (i == 2) * .028, .02, .53 + (.05 if i == 2 else 0), m, .005, (0, 0, .1 * i)) for i, m in enumerate(('accent', 'accentfab', 'linen'))]
def washer():
    w, d, h = .6, .6, .85; rbox(w, d, h - .02, 0, .0, .015, 'porcelain', .025, .012, k=6); [cyl(.022, .02, sx * .23, sy * .23, 0, 'dark') for sx in (-1, 1) for sy in (-1, 1)]; f = -d / 2; box(w - .02, .012, .105, 0, f - .002, .725, 'porcelain', .003); box(.15, .008, .06, .02, f - .009, .748, 'screen', .003); box(.1, .003, .008, .02, f - .0135, .774, 'light', 0); place(lathe([(0, 0), (.032, 0), (.034, .006), (.03, .024), (.026, .028), (0, .028)], mat='steel', seg=36), .2, f - .008, .778, (math.pi / 2, 0, 0)); box(.16, .01, .075, -.19, f - .009, .74, 'porcelain', .004)
    R_ = lambda prof, mat, s=60: place(lathe(prof, mat=mat, seg=s), 0, f, .41, (math.pi / 2, 0, 0)); R_([(.17, .0), (.205, 0), (.212, .006), (.21, .024), (.196, .034), (.178, .03), (.168, .012), (.17, 0)], 'steel'); R_([(.165, .0), (.17, .018), (.13, .026), (.06, .012), (0, .004)], 'screen'); box(.03, .02, .1, .188, f - .036, .36, 'steel', .008); box(w - .06, .006, .07, 0, f - .001, .04, 'porcelain', .002); [cyl(.02, .004, s, f - .001, .075, 'dark', rot=(math.pi / 2, 0, 0)) for s in (-.2,)]
def ac_wall():
    """壁掛冷氣；原點＝機體底緣，背面貼牆（+Y）"""
    w, h, d = .9, .29, .21; pr = [(d / 2, .0), (d / 2, h), (-d / 2 + .045, h), (-d / 2 + .018, h - .012), (-d / 2 + .004, h - .04), (-d / 2, h - .09), (-d / 2 + .004, .085), (-d / 2 + .022, .05), (-d / 2 + .06, .018), (-d / 2 + .11, .0)]; q = []
    for a, b in zip(pr, pr[1:] + pr[:1]): q += [(a[0] + (b[0] - a[0]) * i / 3, a[1] + (b[1] - a[1]) * i / 3) for i in range(3)]
    m = len(q); X = [-w / 2, -w / 2 + .004] + [-w / 2 + .02 + (w - .04) * i / 8 for i in range(9)] + [w / 2 - .004, w / 2]; V = [(x, y * (.965 if abs(x) > w / 2 - .001 else 1), .004 + z * .985 if abs(x) > w / 2 - .001 else z) for x in X for y, z in q]; F = [(i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(len(X) - 1) for j in range(m)] + [tuple(range(m)), tuple(reversed(range((len(X) - 1) * m, len(X) * m)))]
    me = bpy.data.meshes.new('ac'); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, 'porcelain'); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(32)); box_uv(ob)
    box(w - .1, .004, .004, 0, -d / 2 + .0015, .09, 'dark', 0); box(w - .12, .062, .006, 0, -d / 2 + .048, .026, 'dark', .001, (.72, 0, 0)); box(w - .13, .058, .005, 0, -d / 2 + .03, .022, 'porcelain', .002, (.35, 0, 0)); box(.05, .002, .006, .34, -d / 2 - .0005, .13, 'light', 0); [box(w - .1, .008, .003, 0, -d / 2 + .06 + i * .02, h - .001, 'dark', 0) for i in range(6)]

# ═════════ 模擬舊屋況物件（通用造型，不對應任何實際物件或照片） ═════════
def old_sink():
    w, d = 1.2, .55; box(w - .02, d - .08, .08, 0, .03, 0, 'dark', 0); carcass(w, d - .02, .7, .08, 'oldlam', .018, .01, top=False); n = 4
    for i in range(n): dw = (w - .01) / n; x = -w / 2 + .005 + dw * (i + .5); box(dw - .006, .018, .55, x, -d / 2 + .002, .09, 'oldlam', .002, (0, 0, .015 if i == 2 else 0), along=2); bar(x + (dw / 2 - .035) * (1 if i % 2 == 0 else -1), -d / 2 - .006, .57, .08, 'oldmetal', True, .0045)
    box(w - .01, .016, .115, 0, -d / 2 + .003, .65, 'oldlam', .002, along=0); _slab(w, d, .03, .78, (-.24, -.02, .5, .36), 'oldmetal'); basin_(.5, .36, .17, -.24, -.02, .81, 'oldmetal', .035, .013, .002); box(w, .012, .1, 0, d / 2 - .006, .81, 'oldmetal', .002); box(w, .012, .02, 0, -d / 2 + .006, .806, 'oldmetal', .004)
    for i in range(9): box(.4, .009, .006, .33, -.17 + i * .04, .808, 'oldmetal', .003, along=0)
    tube([(-.24, .24, .9), (-.24, .19, .92), (-.24, .19, .98), (-.24, .13, 1.02), (-.24, .06, 1.0), (-.24, .055, .96)], .009, 'oldmetal', seg=12); [place(lathe([(0, 0), (.02, 0), (.02, .006), (.009, .01), (.009, .04), (0, .04)], mat='oldmetal', seg=18), -.24 + s, .245, .9, (math.pi / 2, 0, 0)) for s in (0,)]; [box(.045, .007, .007, -.24, .2, .985, 'oldmetal', .002)]; soft(.12, .08, .03, .02, .2, .812, 'accent', .012, .004, wr=.003, seam=False); bottle(.12, .2, .81, .2, .03, 'yellowed', 'accent')
def old_hob():
    w, d = .7, .55; box(w, d - .05, .62, 0, .02, 0, 'oldlam', .002, along=2); [box(w / 2 - .006, .016, .54, sx * w / 4, -d / 2 + .036, .05, 'oldlam', .002, along=2) for sx in (-1, 1)]; [bar(sx * .04, -d / 2 + .028, .5, .08, 'oldmetal', True, .0045) for sx in (-1, 1)]; box(w, d, .025, 0, 0, .62, 'yellowed', .003)
    rbox(.66, .38, .085, 0, .02, .66, 'oldmetal', .02, .006, k=5); [cyl(.012, .018, sx * .28, .02 + sy * .15, .645, 'dark') for sx in (-1, 1) for sy in (-1, 1)]; box(.64, .008, .055, 0, -.172, .672, 'oldmetal', .002)
    for x in (-.17, .17):
        lathe([(0, 0), (.1, 0), (.104, .004), (.09, .008), (.06, .003), (0, .003)], x, .03, .745, 'dark', 36); lathe([(0, 0), (.036, 0), (.04, .012), (.03, .02), (0, .02)], x, .03, .748, 'iron', 24); tube([(x + .095 * math.cos(i / 24 * 6.283), .03 + .095 * math.sin(i / 24 * 6.283), .772) for i in range(24)], .0055, 'iron', True); [tube([(x + .045 * math.cos(a), .03 + .045 * math.sin(a), .776), (x + .1 * math.cos(a), .03 + .1 * math.sin(a), .774), (x + .105 * math.cos(a), .03 + .105 * math.sin(a), .748)], .005, 'iron') for a in (.785, 2.356, 3.927, 5.498)]
        place(lathe([(0, 0), (.026, 0), (.024, .02), (0, .021)], mat='dark', seg=22), x, -.176, .7, (math.pi / 2, 0, 0)); box(.006, .01, .04, x, -.2, .68, 'dark', .002)
    # 舊式斜背抽油煙機
    zb = 1.45; X = w / 2; V = [(-X, -.23, zb), (X, -.23, zb), (X, .275, zb), (-X, .275, zb), (-X, -.23, zb + .07), (X, -.23, zb + .07), (X, .275, zb + .07), (-X, .275, zb + .07), (-X * .72, .02, zb + .3), (X * .72, .02, zb + .3), (X * .72, .275, zb + .3), (-X * .72, .275, zb + .3)]
    F = [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (2, 3, 7, 6), (4, 5, 9, 8), (5, 6, 10, 9), (7, 4, 8, 11), (6, 7, 11, 10), (8, 9, 10, 11)]; me = bpy.data.meshes.new('hd'); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=4, use_grid_fill=True); bm.to_mesh(me); bm.free(); ob = add(me, 'oldmetal'); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(25)); box_uv(ob)
    box(w - .03, .48, .006, 0, .02, zb + .012, 'dark', 0); [(place(lathe([(.045, 0), (.1, .0), (.115, .012), (.11, .02), (.045, .006)], mat='iron', seg=32), sx * .16, .04, zb - .008), tube([(sx * .16 + r * math.cos(i / 20 * 6.283), .04 + r * math.sin(i / 20 * 6.283), zb - .01) for i in range(20)], .0025, 'oldmetal', True)) for sx in (-1, 1) for r in (.05,)]; [box(.03, .008, .018, -.1 + i * .05, -.233, zb + .026, 'dark' if i < 4 else 'accent', .002) for i in range(5)]; lathe([(0, 0), (.055, 0), (.055, .22), (0, .22)], .0, .16, zb + .3, 'oldmetal', 28)
def old_basin():
    """柱式面盆＋小鏡"""
    lathe([(0, 0), (.115, 0), (.12, .015), (.09, .06), (.075, .2), (.075, .5), (.1, .62), (0, .62)], 0, .06, 0, 'oldporc', 40, (1, .85))
    egg([(.09, .08, .1, .58), (.16, .15, .16, .66), (.235, .22, .2, .755), (.262, .245, .215, .795), (.265, .25, .217, .805), (.258, .243, .212, .812), (.225, .21, .13, .806), (.205, .19, .11, .79), (.16, .15, .09, .71), (.08, .08, .06, .67), (0, 0, 0, .665)], 0, 0, 0, 'oldporc', 56, .45); box(.44, .05, .02, 0, .195, .8, 'oldporc', .008); lathe([(0, 0), (.02, 0), (.02, .003), (0, .003)], 0, -.0, .667, 'oldmetal', 20)
    [(lathe([(0, 0), (.018, 0), (.016, .02), (.01, .03), (.01, .045), (0, .045)], sx * .12, .165, .812, 'oldmetal', 20), box(.05, .012, .008, sx * .12, .165, .857, 'oldmetal', .003), box(.012, .05, .008, sx * .12, .165, .857, 'oldmetal', .003)) for sx in (-1, 1)]; tube([(0, .165, .81), (0, .165, .87), (0, .14, .895), (0, .08, .885), (0, .07, .865)], .009, 'oldmetal', seg=12)
    box(.42, .012, .52, 0, .224, 1.2, 'yellowed', .004); box(.385, .004, .485, 0, .216, 1.218, 'mirror', .001); box(.46, .1, .008, 0, .178, 1.12, 'glasspot', .002); [box(.012, .09, .012, sx * .2, .18, 1.108, 'oldmetal', .002) for sx in (-1, 1)]; lathe([(0, 0), (.028, 0), (.032, .08), (.028, .08), (.025, .008), (0, .006)], -.13, .18, 1.128, 'yellowed', 24); tube([(.03, .19, .55), (.03, .19, .4), (.03, .21, .36), (.03, .23, .36)], .014, 'oldmetal')
def old_toilet():
    """舊式分離水箱馬桶"""
    egg([(.12, .17, .2, 0), (.125, .175, .2, .03), (.1, .13, .19, .1), (.105, .14, .2, .2), (.15, .22, .2, .31), (.178, .26, .2, .355), (.183, .265, .2, .375), (.176, .258, .19, .385), (0, 0, 0, .385)], 0, -.07, 0, 'oldporc', cap0=True); egg([(.182, .264, .2, 0), (.187, .27, .205, .006), (.186, .268, .204, .02), (.17, .245, .19, .028), (0, 0, 0, .034)], 0, -.07, .388, 'yellowed'); [cyl(.013, .03, sx * .07, .12, .39, 'yellowed') for sx in (-1, 1)]
    rloft([(.18, .14, .04, .3), (.2, .16, .04, .375), (.2, .16, .04, .4)], 0, .2, 0, 'oldporc', step=.06); rloft([(.4, .15, .03, .4), (.42, .165, .035, .42), (.44, .18, .035, .72), (.44, .18, .035, .735)], 0, .255, 0, 'oldporc'); rbox(.465, .2, .03, 0, .252, .735, 'oldporc', .035, .01); place(lathe([(0, 0), (.016, 0), (.016, .01), (0, .011)], mat='oldmetal', seg=18), -.16, .167, .68, (math.pi / 2, 0, 0)); box(.07, .01, .014, -.135, .153, .673, 'oldmetal', .004); tube([(-.2, .33, .15), (-.2, .3, .16), (-.17, .28, .4)], .006, 'oldmetal'); [lathe([(0, 0), (.013, 0), (.012, .01), (0, .014)], sx * .115, .02, .0, 'yellowed', 14) for sx in (-1, 1)]
def old_tube():
    """雙管日光燈座；懸掛模型慣例：頂面在 z=1.2（貼天花）"""
    t = 1.2; box(1.22, .15, .012, 0, 0, t - .012, 'yellowed', .002, along=0); V, F = [], []; pr = [(-.055, t - .012), (-.03, t - .055), (.03, t - .055), (.055, t - .012)]
    N = 9; V = [(-.6 + 1.2 * i / N, y, z) for i in range(N + 1) for y, z in pr]; F = [(i * 4 + j, (i + 1) * 4 + j, (i + 1) * 4 + j + 1, i * 4 + j + 1) for i in range(N) for j in range(3)] + [(0, 1, 2, 3), (N * 4 + 3, N * 4 + 2, N * 4 + 1, N * 4)]; me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, 'yellowed'); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(25)); box_uv(ob)
    for y in (-.05, .05): leg(-.575, y, t - .062, .575, y, t - .062, .013, .013, 'light', 18); [box(.022, .03, .055, sx * .585, y, t - .078, 'yellowed', .004) for sx in (-1, 1)]; [leg(sx * .574, y, t - .062, sx * .55, y, t - .062, .0136, .0136, 'oldmetal', 18) for sx in (-1, 1)]
    cyl(.012, .025, .3, 0, t - .078, 'oldmetal')
def old_ac():
    """窗型冷氣；原點＝機體底緣，+Y 背面嵌牆"""
    w, h, d = .6, .4, .42; box(w, d, h, 0, .0, 0, 'yellowed', .012, along=0); y = -d / 2; box(w - .03, .012, h - .03, 0, y - .002, .015, 'yellowed', .006)
    [box(.36, .012, .006, -.09, y - .01, .035 + i * .0175, 'yellowed', .002, (.5, 0, 0), along=0) for i in range(11)]; box(.37, .004, .2, -.09, y - .008, .025, 'dark', 0); [box(.36, .012, .007, -.09, y - .012, .255 + i * .02, 'yellowed', .002, (-.5, 0, 0), along=0) for i in range(6)]; box(.37, .004, .125, -.09, y - .008, .245, 'dark', 0); [box(.004, .014, .12, -.23 + i * .05, y - .01, .248, 'yellowed', .001) for i in range(7)]
    box(.135, .006, .34, .195, y - .01, .03, 'oldlam', .002); [place(lathe([(0, 0), (.024, 0), (.022, .016), (.018, .02), (0, .02)], mat='dark', seg=24), .195, y - .013, q, (math.pi / 2, 0, 0)) for q in (.27, .18)]; [box(.004, .006, .03, .195, y - .036, q - .004, 'yellowed', .001) for q in (.27, .18)]; box(.08, .004, .02, .195, y - .014, .09, 'oldmetal', .001)
def old_cabinet():
    """舊木櫃：貼皮門片、一扇微開"""
    w, d, h = 1.0, .42, 1.8; box(w - .04, d - .05, .07, 0, .01, 0, 'dark', 0); carcass(w, d, h - .07, .07, 'oldlam', .02, shelves=(.62, 1.02, 1.4)); y = -d / 2 - .01
    for i in (0, 1): ob = box(w / 2 - .006, .018, .52, (i - .5) * w / 2, y + .001, .085, 'oldlam', .002, along=2); bar((i - .5) * .09, y - .006, .5, .09, 'oldmetal', True, .0045)
    for i in (0, 1):
        dw = w / 2 - .006; ob = box(dw, .018, 1.13, 0, 0, 0, 'oldlam', .002, along=2)
        for v in ob.data.vertices: v.co.x += dw / 2 * (1 if i == 0 else -1)
        place(ob, -w / 2 + .003 if i == 0 else w / 2 - .003, y + .001, .63, (0, 0, -.32 if i == 0 else 0))
    bar(.045, y - .006, 1.15, .09, 'oldmetal', True, .0045); [box(.3, .24, .2, -.2, .02, 1.42, 'yellowed', .008), books(-.25, 0, 1.04, 4, .24), box(.36, .26, .24, .22, .02, h, 'cardb', .003), box(.05, .262, .002, .22, .02, h + .24, 'yellowed', 0)]

# ═════════ 既有模型的造型改善（尺寸不變） ═════════
def armchair():
    n = 26; ob = sweep_arc([(.29, .30), (.292, .54), (.305, .63), (.345, .665), (.388, .64), (.402, .55), (.395, .32), (.37, .18), (.31, .165)], -30, 210, n, lambda t, a: (.10 * max(0, math.sin(a)) ** 1.5 - .02 * max(0, 1 - min(t, 1 - t) * 8), 1 - .015 * max(0, 1 - min(t, 1 - t) * 9)), 'fabric', 1, 1, 2, .02)
    for v in ob.data.vertices: v.co += v.normal * (.006 * _n(v.co.x * 5, v.co.y * 5, v.co.z * 4) + .003 * _n(v.co.x * 13, v.co.y * 13, v.co.z * 5))
    lathe([(0, 0), (.30, 0), (.345, .02), (.355, .06), (.355, .12), (.33, .15), (0, .15)], 0, 0, .15, 'fabric', 52); ob = lathe([(0, 0), (.27, .0), (.3, .012), (.308, .04), (.308, .085), (.3, .105), (.26, .127), (.17, .143), (0, .15)], 0, -.025, .29, 'fabric', 64)
    for v in ob.data.vertices:
        r = math.hypot(v.co.x, v.co.y + .025)
        if v.co.z > .36: a = math.atan2(v.co.y + .025, v.co.x); v.co.z += .008 * _n(v.co.x * 5, v.co.y * 5, 2) * min(1, (.31 - r) / .05) + .0035 * math.sin(a * 23 + 3 * _n(a * 2, 0, 0)) * math.exp(-abs(.27 - r) / .035)
    [_tube0([(.305 * math.cos(i / 56 * 6.2832), -.025 + .305 * math.sin(i / 56 * 6.2832), z) for i in range(56)], .005, 'fabric', True) for z in (.392, .303)]
    lathe([(0, 0), (.22, 0), (.224, .006), (.22, .03), (.17, .05), (.165, .15), (0, .15)], 0, 0, 0, 'wood', 52); pillow(.4, 0, .15, .57, 'fabric2', (1.2, 0, .05))
def chair_modern():
    sweep_arc([(.213, .575), (.22, .66), (.23, .725), (.25, .742), (.268, .72), (.274, .62), (.262, .56), (.236, .552)], -8, 188, 20, lambda t, a: (.045 * max(0, math.sin(a)), 1), 'fabric', 1.0, .97, 2)
    seat(.236, .078, 0, -.012, .392, 'fabric', (1, 1), .026); disc(.21, .024, 0, -.01, .37, 'wood')
    for sx in (-1, 1): leg(sx * .232, -.21, 0, sx * .245, -.03, .61, .012, .0175); leg(sx * .2, .24, 0, sx * .18, .172, .62, .012, .0175); leg(sx * .236, -.115, .36, sx * .2, .19, .36, .009, .009)
def sofa_curve():
    R0 = 1.45; a = .80; c = math.pi / 2; obs = [_arcsofa(R0, .92, c - a, c + a, .06, .36, 'fabric', .34, seg=72, puff=.05), _arcsofa(R0 + .56, .40, c - a - .02, c + a + .02, .30, .42, 'fabric', .4, seg=72, puff=.02, back=.06), _arcsofa(R0 + .1, .7, c - a + .1, c + a - .1, .0, .08, 'dark', .3, puff=0)]
    for o in obs: place(o, 0, -R0 - .52, 0)
    for o in obs[:2]:
        for v in o.data.vertices: p = v.co; v.co += v.normal * (.013 * _n(p.x * 2.4, p.y * 2.4, p.z * 3) + .006 * _n(p.x * 6, p.y * 6, p.z * 5) + .003 * _n(p.x * 13, p.y * 13, p.z * 9))
    lathe([(.0, 0), (.08, .01), (.13, .06), (.15, .13), (.13, .2), (.08, .25), (0, .26)], .5, .04, .43, 'fabric2', 40); pillow(.5, -.7, .0, .665, 'fabric3', (1.1, 0, .3)); pillow(.42, -.42, -.03, .625, 'fabric2', (1.0, 0, .05), 1, .75); drape(.5, .95, .98, .05, .82, obs[:2], 'throw', -.6)
def table_round():
    disc(.65, .035, 0, 0, .715, 'wood', .014, 72); lathe([(0, 0), (.32, 0), (.325, .008), (.32, .024), (.24, .04), (.14, .12), (.105, .26), (.1, .38), (.125, .56), (.2, .68), (.27, .715), (0, .715)], 0, 0, 0, 'wood', 60); vase(0, 0, .75, .8); twigs(0, 0, .95, .3, 11, 13, .22, .05)
def chair_wish():
    """Y 背編繩椅：馬蹄弧扶手、Y 形背板、編繩座面"""
    rloft([(.4, .36, .03, 0), (.455, .4, .035, .006), (.47, .415, .035, .018), (.462, .408, .035, .03), (.4, .35, .03, .031), (.2, .18, .02, .022)], 0, -.005, .418, 'cord', k=5, sharp=70, step=.05)
    for sx in (-1, 1):
        leg(sx * .225, -.215, 0, sx * .21, -.185, .462, .0125, .0175); tube([(sx * .2, .235, 0), (sx * .19, .195, .3), (sx * .195, .185, .44), (sx * .225, .15, .58), (sx * .272, .06, .715)], .0145, 'wood', seg=14); leg(sx * .215, -.195, .26, sx * .193, .2, .28, .0085, .0085); leg(sx * .213, -.185, .43, sx * .192, .185, .43, .0125, .0125)
    A = [math.radians(-30 + i * 240 / 30) for i in range(31)]; P = [(.29 * math.cos(a) * (1 - .05 * max(0, -math.sin(a)) * 2), .0 + .262 * math.sin(a), .728 + .022 * max(0, math.sin(a))) for a in A]; tube(P, .0155, 'wood', seg=14); [lathe([(.0155 * math.sin(math.pi * i / 8), -.0155 * math.cos(math.pi * i / 8)) for i in range(9)], *p, 'wood', 14) for p in (P[0], P[-1])]
    box(.036, .013, .17, 0, .208, .44, 'wood', .005, (-.13, 0, 0), along=2)
    for sx in (-1, 1): tube([(sx * .008, .22, .59), (sx * .018, .232, .65), (sx * .05, .245, .71), (sx * .072, .25, .742)], .0085, 'wood', seg=10)
    leg(-.21, -.185, .43, .21, -.185, .43, .0125, .0125); leg(-.19, .185, .43, .19, .185, .43, .0125, .0125); leg(-.19, .2, .3, .19, .2, .3, .0085, .0085); leg(-.215, -.198, .23, .215, -.198, .23, .0085, .0085)
def sp(P, n=4):
    """Catmull-Rom 加密輪廓，讓車削件不出現折面"""
    out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for k in range(n): t = k / n; out.append(tuple(max(0, .5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3)) if j == 0 else .5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for j, (p, q, r, s) in enumerate(zip(a, b, c, d))))
    return out + [P[-1]]
def lamp_table():
    lathe([(0, 0), (.055, 0)] + sp([(.058, .002), (.078, .03), (.086, .072), (.074, .118), (.04, .155), (.018, .178), (.012, .2)]) + [(.012, .24), (0, .24)], 0, 0, 0, 'ceramic', 44); lathe([(.098, 0), (.13, 0), (.1, .18), (.098, .18), (.128, .002)], 0, 0, .22, 'shade', 48); lathe([(0, 0), (.02, .02), (.02, .05), (0, .06)], 0, 0, .26, 'light', 14)
def lamp_mush():
    lathe([(0, 0), (.068, 0)] + sp([(.071, .003), (.073, .012), (.058, .036), (.044, .075), (.04, .12), (.04, .16)]) + [(0, .16)], 0, 0, 0, 'ceramic', 44); lathe([(.12, .004)] + sp([(.138, .0), (.142, .012), (.137, .042), (.115, .078), (.078, .106), (.036, .12), (0, .125)]), 0, 0, .16, 'shade', 52); lathe([(0, 0), (.03, .01), (.03, .03), (0, .04)], 0, 0, .165, 'light', 14)
def _dome(r, outer, neck, zl):
    cyl(.05, .025, 0, 0, 1.175, 'iron', seg=32); cyl(.0045, .9, 0, 0, .27, 'iron', seg=8); lathe([(0, .3), (.028, .3)] + sp(neck + outer) + [(r, .0), (r - .007, .0)] + sp([(a - .008, z - .006) for a, z in reversed(outer[:-1])]) + [(0, outer[0][1] - .008)], 0, 0, 0, 'iron', 64); lathe([(0, 0)] + sp([(.014, .003), (.035, .02), (.04, .045), (.022, .075), (.014, .09)]) + [(0, .09)], 0, 0, .07, 'light', 24)
def pendant_iron(): _dome(.25, [(.052, .2), (.1, .188), (.155, .158), (.205, .108), (.235, .055), (.249, .008)], [(.03, .298), (.045, .275), (.049, .24), (.05, .205)], .07)
def pendant_country(): _dome(.265, [(.07, .195), (.11, .172), (.17, .142), (.215, .1), (.248, .05), (.264, .008)], [(.03, .298), (.05, .272), (.06, .24), (.067, .2)], .07)
VASE = [(0, 0), (.05, 0)] + sp([(.055, .002), (.078, .024), (.1, .07), (.106, .115), (.098, .172), (.074, .212), (.05, .24), (.042, .26), (.05, .285)], 2) + [(.043, .285), (.036, .26), (.05, .23), (.09, .16), (0, .04)]

# ═════════ 外部模型（Khronos，CC0／CC-BY；見 docs 授權）只補烘 AO ═════════
def _kh(name):
    import gzip, tempfile
    src = os.environ.get('KH_SRC') or os.path.join(_here, '../../public/interior/models'); f = os.path.join(tempfile.mkdtemp(), name + '.glb'); open(f, 'wb').write(gzip.decompress(open(os.path.join(src, name + '.bin'), 'rb').read())); bpy.ops.import_scene.gltf(filepath=f)
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']: o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4)
    for o in [o for o in bpy.context.scene.objects if o.type != 'MESH']: bpy.data.objects.remove(o)
def kh_glam_sofa(): _kh('kh_glam_sofa')
def kh_chair(): _kh('kh_chair')

# ═════════ B6.5 重做：每個客廳都看得到的陽台椅、冰箱 ═════════
def outdoor_set():
    """陽台休閒椅：鋁管框、編繩椅背、坐墊與腰靠；木紋小圓桌"""
    for sx in (-1, 1):
        cx = sx * .52; o = lambda x, y, z: (cx + sx * x, y, z) # 椅背在外側（sx 方向），兩椅相對
        for t in (-1, 1): tube([o(-.23, t * .22, 0), o(-.225, t * .22, .36), o(-.2, t * .222, .5), o(.0, t * .226, .525), o(.2, t * .222, .53), o(.225, t * .22, .5), o(.24, t * .22, .0)], .0095, 'iron', seg=12)
        tube([o(-.215, -.215, .335), o(-.215, .215, .335), o(.215, .215, .335), o(.215, -.215, .335)], .009, 'iron', True, 12)
        tube([o(.2, -.215, .335), o(.225, -.212, .56), o(.245, -.185, .705), o(.25, 0, .72), o(.245, .185, .705), o(.225, .212, .56), o(.2, .215, .335)], .0095, 'iron', seg=12)
        for i in range(15): # 直編繩
            y = -.175 + .35 * i / 14; top = .717 - .012 * (abs(y) / .175) ** 2; tube([o(.215, y, .335), o(.232, y, .5), o(.249, y, top)], .0042, 'cord', seg=6)
        for i in range(11): x = -.2 + .4 * i / 10; tube([o(x, -.215, .335), o(x, .215, .335)], .004, 'cord', seg=6)
        soft(.41, .42, .07, cx - sx * .01, 0, .338, 'fabric', .03, .016, n=12, pipe=True); soft(.3, .1, .2, cx + sx * .155, 0, .405, 'fabric2', .045, .02, (0, sx * .16, math.pi / 2), n=12)
    lathe([(0, 0), (.225, 0), (.24, .006), (.24, .018), (.232, .024), (0, .024)], 0, 0, .446, 'wood', 56); lathe([(0, 0), (.15, 0), (.152, .008), (.05, .014), (.016, .03), (.014, .4), (.03, .432), (.09, .446), (0, .446)], 0, 0, 0, 'iron', 40); vase(0, 0, .47, .5)
def fridge():
    """四門冰箱：圓角門板、凹槽把手、門縫、顯示面板與散熱踢腳"""
    box(.72, .62, 1.77, 0, .03, .045, 'dark', .008); box(.7, .5, .045, 0, .06, 0, 'dark', .003)
    for sx in (-1, 1):
        for z, h in ((.05, .66), (.722, 1.095)):
            rloft([(.352, .05, .012, 0), (.356, .056, .014, .004), (.356, .056, .014, h - .004), (.352, .05, .012, h)], sx * .18, -.312, z, 'steel', k=6)
        for z, L in ((.4, .3), (.735, .42)): box(.016, .006, L, sx * .014, -.3425, z, 'dark', .002)
    box(.1, .002, .05, -.18, -.3412, 1.36, 'screen', .001); [box(.012, .001, .004, -.21 + i * .03, -.3424, 1.385, 'light', 0) for i in range(3)]
    for i in range(9): box(.6, .003, .002, 0, -.192, .008 + i * .004, 'metal', 0)

ALL = ['sofa_modern', 'sofa_chaise', 'sofa_wood', 'sofa_country', 'sofa_nordic', 'sofa_two', 'sofa_curve', 'sofa_lux', 'sofa_chester', 'kh_glam_sofa', 'armchair', 'armchair_leather', 'kh_chair', 'coffee_stone', 'coffee_round', 'table_low', 'coffee_country', 'coffee_nordic', 'coffee_block', 'coffee_brass', 'coffee_iron', 'table_small', 'table_dining', 'table_round', 'table_country', 'chair_modern', 'chair_wood', 'chair_wish', 'chair_french', 'chair_luxe', 'chair_cream', 'chair_metal',
       'media', 'media_low', 'media_frame', 'media_round', 'media_iron', 'media_brass', 'media_slat', 'cabinet', 'shelf_iron', 'cab_french', 'cab_country', 'cab_japanese', 'cab_nordic', 'cab_luxe', 'cab_cream', 'sideboard', 'shoe_cabinet', 'wardrobe', 'wardrobe_two'] + ['ward_%s%s' % (s, t) for s in ('frame', 'round', 'iron', 'brass', 'slat') for t in ('', '_two')] + [
       'pendant_disc', 'pendant_paper', 'pendant_country', 'chandelier', 'pendant_iron', 'pendant_globe', 'lamp_arc', 'lamp_paper', 'lamp_mush', 'lamp_floor', 'lamp_table', 'rug', 'art', 'art_trio', 'mirror_round', 'plant_tall', 'plant_olive', 'plant_leafy', 'curtain', 'curtain_linen', 'curtain_roman', 'curtain_wood',
       'bed', 'bed_double', 'bed_single', 'bed_slat'] + ['bed_%s%s' % (s, t) for s in ('japanese', 'french', 'country', 'industrial', 'luxe', 'nordic', 'cream') for t in ('', '_d')] + ['nightstand', 'ns_frame', 'ns_round', 'ns_iron', 'ns_brass', 'ns_slat', 'bench', 'desk', 'desk_oak',
       'k_sink_up', 'k_sink', 'k_hob', 'k_base', 'k_low', 'k_corner', 'k_corner_low', 'k_tall'] + ['k_%s_shaker' % s for s in ('sink_up', 'sink', 'hob', 'base', 'low', 'corner', 'corner_low', 'tall')] + ['fridge', 'toilet', 'vanity', 'vanity_wide', 'vanity_shaker', 'vanity_shaker_wide', 'shower', 'shower_wide', 'tub', 'towel', 'outdoor_set',
       'table_setting', 'book_stack', 'tray_set', 'kitchen_set', 'bath_set', 'coat_rack', 'kids_desk', 'washer', 'ac_wall', 'old_sink', 'old_hob', 'old_basin', 'old_toilet', 'old_tube', 'old_ac', 'old_cabinet']


# ═════════ 匯出 ═════════
NOFLOOR = {'art', 'art_trio', 'mirror_round', 'towel', 'ac_wall', 'curtain', 'curtain_linen', 'curtain_roman', 'curtain_wood', 'old_tube', 'old_ac'}
def finish(name):
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']; [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    ob = bpy.context.active_object; ob.name = ob.data.name = name
    if name in ('sofa_chaise', 'sofa_curve'): y = [v.co.y for v in ob.data.vertices]; ob.data.transform(Matrix.Translation((0, -(min(y) + max(y)) / 2, 0))) # B5.0 原點偏前，改回與目錄 d 相符的底面中心
    bake_ao(ob, not (name in NOFLOOR or name.startswith(('pendant', 'chandelier'))))
    for m in bpy.data.materials: m.use_nodes = True
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_copyright='Simon HC Interior — original work')
    c = [v.co for v in ob.data.vertices]; b = [[round(f(v[i] for v in c), 3) for f in (min, max)] for i in range(3)]; print('OK', name, len(ob.data.polygons), 'dim', [round(q - p, 3) for p, q in b], 'box', b, flush=True)
if __name__ == '__main__':
    import time
    for k in (sorted(ONLY) if ONLY else ALL):
        t = time.time(); reset(); _pil = None; R.seed(k); globals()[k](); finish(k); print('  %.1fs' % (time.time() - t), flush=True)
