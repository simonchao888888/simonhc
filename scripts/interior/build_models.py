"""用 Blender（pip install bpy）產生 Simon HC Interior 的家具 GLB。
座標：公尺、原點在家具底面中心、正面朝 -Y（匯出 glTF 後為 +Z）。
材質槽名稱（fabric / wood / metal …）由前端 materials.js 換成 PBR 材質；UV 以公尺為單位。
用法：python build_models.py <輸出資料夾> [模型名稱…]"""
import bpy, bmesh, sys, math, random, os
from mathutils import Vector, Matrix, noise
OUT = sys.argv[1]; ONLY = set(sys.argv[2:])
R = random.Random(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def material(n):
    return bpy.data.materials.get(n) or bpy.data.materials.new(n)
def add(me, mat, uv='keep'):
    ob = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.clear(); me.materials.append(material(mat)); return ob
def box_uv(ob, along=None):
    """每面依主要法線投影（1 UV = 1 m）；along 指定木紋方向軸，預設最長邊。"""
    me = ob.data; d = ob.dimensions if along is None else None
    if along is None:
        ext = [max(v.co[i] for v in me.vertices) - min(v.co[i] for v in me.vertices) for i in range(3)]; along = ext.index(max(ext))
    lay = me.uv_layers.new(name='UVMap') if not me.uv_layers else me.uv_layers[0]
    ox, oy = R.random() * 3, R.random() * 3
    for p in me.polygons:
        n = [abs(c) for c in p.normal]; ax = n.index(max(n)); rest = [i for i in range(3) if i != ax]
        u = along if along in rest else rest[0]; v = [i for i in rest if i != u][0]
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co; lay.data[li].uv = (c[u] + ox, c[v] + oy)
def apply_mods(ob):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.data = me
def place(ob, x, y, z, rot=(0, 0, 0)):
    ob.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')); return ob

def box(w, d, h, x=0, y=0, z=0, mat='wood', bev=.004, rot=(0, 0, 0), along=None, seg=2):
    """z 為底面高度"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * d, v.co.z * h))
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); ob = add(me, mat)
    if bev:
        m = ob.modifiers.new('b', 'BEVEL'); m.width = min(bev, w * .45, d * .45, h * .45); m.segments = seg; m.harden_normals = True
        for p in me.polygons: p.use_smooth = True
        apply_mods(ob)
    box_uv(ob, along); return place(ob, x, y, z + h / 2, rot)

def lathe(prof, x=0, y=0, z=0, mat='ceramic', seg=40, scale=(1, 1), rot=(0, 0, 0)):
    """prof: [(r, z)…]"""
    vs, fs = [], []
    for r, h in prof:
        for i in range(seg):
            a = 2 * math.pi * i / seg; vs.append((max(r, 1e-4) * math.cos(a) * scale[0], max(r, 1e-4) * math.sin(a) * scale[1], h))
    for j in range(len(prof) - 1):
        for i in range(seg):
            k = (i + 1) % seg; fs.append((j * seg + i, j * seg + k, (j + 1) * seg + k, (j + 1) * seg + i))
    me = bpy.data.meshes.new('l'); me.from_pydata(vs, [], fs); me.update(); ob = add(me, mat)
    me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(38)); box_uv(ob); return place(ob, x, y, z, rot)
def disc(r, h, x=0, y=0, z=0, mat='wood', bev=.006, seg=56, scale=(1, 1)):
    b = min(bev, h / 2.01)
    return lathe([(0, 0), (r - b, 0), (r - b * .3, b * .3), (r, b), (r, h - b), (r - b * .3, h - b * .3), (r - b, h), (0, h)], x, y, z, mat, seg, scale)
def cyl(r, h, x=0, y=0, z=0, mat='metal', r2=None, seg=20, rot=(0, 0, 0)):
    r2 = r if r2 is None else r2; return lathe([(0, 0), (r, 0), (r2, h), (0, h)], x, y, z, mat, seg, rot=rot)
def tube(pts, r, mat='metal', closed=False, seg=8):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = max(1, seg // 4); cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = closed
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    ob = bpy.data.objects.new('c', cu); bpy.context.scene.collection.objects.link(ob); apply_c = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(apply_c)); bpy.data.objects.remove(ob); o = add(me, mat); me.shade_smooth(); box_uv(o); return o
def leg(x0, y0, z0, x1, y1, z1, r0, r1, mat='wood', seg=14):
    a, b = Vector((x0, y0, z0)), Vector((x1, y1, z1)); v = b - a; ob = lathe([(0, 0), (r0, 0), (r1, v.length), (0, v.length)], mat=mat, seg=seg)
    ob.data.transform(Matrix.Translation(a) @ v.to_track_quat('Z', 'Y').to_matrix().to_4x4()); return ob

def soft(w, d, h, x=0, y=0, z=0, mat='fabric', r=.07, puff=.03, rot=(0, 0, 0), n=16, wr=.0035, pipe=False, crown=1, sag=0):
    """軟墊：圓角方塊＋中央鼓起＋細皺褶＋車縫滾邊。z 為底面高度"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n - 1, use_grid_fill=True)
    hw, hd, hh = w / 2, d / 2, h / 2; r = min(r, hw * .95, hd * .95, hh * .95); sd = R.random() * 50
    rem = lambda t: math.copysign(1 - (1 - abs(t)) ** 1.35, t)  # 讓邊角網格較密
    for v in bm.verts:
        p = Vector((rem(v.co.x) * hw, rem(v.co.y) * hd, rem(v.co.z) * hh)); u, t, k = v.co.x, v.co.y, v.co.z
        q = Vector((max(-hw + r, min(hw - r, p.x)), max(-hd + r, min(hd - r, p.y)), max(-hh + r, min(hh - r, p.z)))); e = p - q
        if e.length > 1e-6: p = q + e.normalized() * r
        nz = (1 - abs(u) ** 2.6) * (1 - abs(t) ** 2.6); nx = (1 - abs(t) ** 2.6) * (1 - abs(k) ** 2); ny = (1 - abs(u) ** 2.6) * (1 - abs(k) ** 2)
        p.z += (puff * nz * crown * (1 if k > 0 else -.25) if abs(k) > .5 else 0) * min(1, (abs(k) - .5) * 2)
        p.x += math.copysign(puff * .45 * nx, u) * abs(u) ** 6; p.y += math.copysign(puff * .45 * ny, t) * abs(t) ** 6
        if sag and k > 0: p.z -= sag * nz * nz
        nn = noise.noise(Vector((p.x * 5 + sd, p.y * 5, p.z * 5))) + .5 * noise.noise(Vector((p.x * 13, p.y * 13 + sd, p.z * 9)))
        p += p.normalized() * nn * wr; v.co = p
    me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); ob = add(me, mat); me.shade_smooth(); box_uv(ob)
    objs = [ob]
    if pipe:
        pts = []; pr = r * .98; zz = hh - r * .42; o = r * .16
        for cx, cy, a0 in ((hw - pr, hd - pr, 0), (-hw + pr, hd - pr, 90), (-hw + pr, -hd + pr, 180), (hw - pr, -hd + pr, 270)):
            for i in range(7): a = math.radians(a0 + i * 15); pts.append((cx + math.cos(a) * (pr - o), cy + math.sin(a) * (pr - o), zz))
        full = []
        for i, p in enumerate(pts):
            q = pts[(i + 1) % len(pts)]; L = math.dist(p, q); m = max(1, int(L / .08))
            for j in range(m):
                a = Vector(p).lerp(Vector(q), j / m); side = puff * .45 * max(0, 1 - (abs(a.y) / hd) ** 2.6 if abs(abs(a.x) - hw) < abs(abs(a.y) - hd) else 1 - (abs(a.x) / hw) ** 2.6)
                full.append((a.x + (math.copysign(side, a.x) if abs(abs(a.x) - hw) < abs(abs(a.y) - hd) else 0), a.y + (math.copysign(side, a.y) if abs(abs(a.x) - hw) >= abs(abs(a.y) - hd) else 0), a.z))
        objs.append(tube(full, .0042, mat, True))
    for o_ in objs: place(o_, x, y, z + hh, rot)
    return ob

_pil = None
def pillow(size, x, y, z, mat='fabric2', rot=(0, 0, 0), thick=1.0):
    """抱枕：布料模擬充氣，產生真實皺褶"""
    global _pil
    if _pil is None:
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=26, y_segments=26, size=.5)
        top = bm.faces[:]; ret = bmesh.ops.extrude_face_region(bm, geom=top)
        for v in [g for g in ret['geom'] if isinstance(g, bmesh.types.BMVert)]: v.co.z += .02
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
        ob = add(me, 'tmp'); m = ob.modifiers.new('c', 'CLOTH'); s = m.settings; s.use_pressure = True; s.uniform_pressure_force = 14; s.effector_weights.gravity = 0
        s.quality = 8; s.mass = .2; s.tension_stiffness = 40; s.compression_stiffness = 40; s.shear_stiffness = 20; s.bending_stiffness = .15; s.shrink_min = -.04
        sc = bpy.context.scene; m.point_cache.frame_end = 45
        for f in range(1, 46): sc.frame_set(f)
        apply_mods(ob); _pil = [tuple(v.co) for v in ob.data.vertices], [tuple(p.vertices) for p in ob.data.polygons]; bpy.data.objects.remove(ob)
    vs, fs = _pil; me = bpy.data.meshes.new('p'); mx = max(abs(v[0]) for v in vs); zc = sum(v[2] for v in vs) / len(vs)
    me.from_pydata([(v[0] / mx / 2 * size, v[1] / mx / 2 * size, (v[2] - zc) * size * thick) for v in vs], [], fs); me.update(); ob = add(me, mat); me.shade_smooth()
    ob.modifiers.new('s', 'SUBSURF').levels = 1; apply_mods(ob); ob.data.materials.clear(); ob.data.materials.append(material(mat)); ob.data.shade_smooth(); box_uv(ob, 0); return place(ob, x, y, z, rot)

def drape(w, l, x, y, z, coll, mat='fabric3', rot=0):
    """披毯：布料落在碰撞體上"""
    cols = []
    for c in coll:
        cc = c.copy(); cc.data = c.data.copy(); bpy.context.scene.collection.objects.link(cc); cc.modifiers.new('k', 'COLLISION'); cc.collision.thickness_outer = .012; cc.collision.cloth_friction = 40; cols.append(cc)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=34, y_segments=int(34 * l / w), size=.5)
    for v in bm.verts: v.co = Vector((v.co.x * w, v.co.y * l, .004 * math.sin(v.co.x * 60)))
    me = bpy.data.meshes.new('d'); bm.to_mesh(me); bm.free(); ob = add(me, 'tmp'); place(ob, x, y, z, (0, 0, rot))
    m = ob.modifiers.new('c', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = .35; s.bending_stiffness = .4; s.tension_stiffness = 15; s.air_damping = 2; m.collision_settings.distance_min = .008; m.collision_settings.use_self_collision = True; m.collision_settings.self_distance_min = .006
    m.point_cache.frame_end = 70
    for f in range(1, 71): bpy.context.scene.frame_set(f)
    apply_mods(ob); ob.modifiers.new('t', 'SOLIDIFY').thickness = .008; ob.modifiers.new('s', 'SUBSURF').levels = 1; apply_mods(ob)
    for v in ob.data.vertices: v.co.z = max(v.co.z, .006)
    ob.data.materials.clear(); ob.data.materials.append(material(mat)); ob.data.shade_smooth(); box_uv(ob, 0)
    for c in cols: bpy.data.objects.remove(c)
    return ob

def books(x, y, z, n=3, w=.26, rot=0):
    for i in range(n):
        h = .022 + R.random() * .018; a = rot + (R.random() - .5) * .25; ww = w - i * .02
        box(ww, ww * .72, h, x, y, z, ['dark', 'linen', 'accent'][i % 3], .002, (0, 0, a)); box(ww * .97, ww * .70, h * .7, x + .006 * math.cos(a), y + .006 * math.sin(a), z + h * .15, 'paper', 0, (0, 0, a)); z += h
    return z
def upright_books(x0, x1, y, z, depth=.18):
    x = x0; c = ['linen', 'dark', 'paper', 'accent', 'linen', 'wood']
    while x < x1:
        w = .018 + R.random() * .03; h = .19 + R.random() * .08; box(w, depth, h, x + w / 2, y, z, R.choice(c), .002, along=2); x += w + .001
VASE = [(0, 0), (.055, 0), (.075, .02), (.105, .10), (.1, .17), (.055, .235), (.042, .26), (.05, .285), (.043, .285), (.036, .26), (.05, .23), (.09, .16), (0, .04)]
def vase(x, y, z, s=1, mat='ceramic', sy=1): return lathe([(r * s, h * s * sy) for r, h in VASE], x, y, z, mat, 36)
def bowl(x, y, z, r=.16, mat='dark'): return lathe([(0, 0), (r * .35, 0), (r * .8, r * .22), (r, r * .5), (r * .94, r * .5), (r * .74, r * .26), (0, r * .1)], x, y, z, mat, 44)
def twigs(x, y, z, h=.55, n=9, leaves=16, spread=.35, ls=.05):
    vs, fs = [], []
    for i in range(n):
        a = i / n * 6.283 + R.random(); L = h * (.7 + R.random() * .4); s = spread * (.4 + R.random() * .8); pts = [(x + math.cos(a) * s * t ** 1.7, y + math.sin(a) * s * t ** 1.7, z + L * t) for t in [j / 7 for j in range(8)]]; tube(pts, .0025, 'bark')
        for j in range(leaves):
            t = .3 + .7 * j / leaves; k = min(6, int(t * 7)); f = t * 7 - k; p = Vector(pts[k]).lerp(Vector(pts[k + 1]), f); b = a + (1 if j % 2 else -1) * (1 + R.random()); up = .3 + R.random() * .5
            dr = Vector((math.cos(b), math.sin(b), up)).normalized(); sd = dr.cross(Vector((0, 0, 1))).normalized(); l = ls * (.7 + R.random() * .6); nrm = sd.cross(dr); base = len(vs)
            for tt, ww, c in ((0, 0, 0), (.35, .2, .05), (.7, .17, .04), (1, 0, -.05)):
                q = p + dr * l * tt + nrm * c * l; vs += [q + sd * ww * l, q - sd * ww * l]
            fs += [(base, base + 1, base + 3, base + 2), (base + 2, base + 3, base + 5, base + 4), (base + 4, base + 5, base + 7, base + 6)]
    me = bpy.data.meshes.new('lf'); me.from_pydata([tuple(v) for v in vs], [], fs); me.update(); ob = add(me, 'leaf'); me.shade_smooth(); box_uv(ob)

# ───────── 模型 ─────────
def sofa_modern(w=2.6, chaise=False):
    d = 1.0; arm = .2; inner = w - 2 * arm
    for sx in (-1, 1):
        for sy in (-1, 1): box(.06, .06, .05, sx * (w / 2 - .14), sy * .36, 0, 'dark')
    soft(w - .02, d - .02, .2, 0, 0, .05, 'fabric', .05, .008, n=14)
    s1 = soft(arm, d, .5, -w / 2 + arm / 2, 0, .1, 'fabric', .085, .02); s2 = soft(arm, d, .5, w / 2 - arm / 2, 0, .1, 'fabric', .085, .02)
    soft(inner, .22, .56, 0, d / 2 - .11, .12, 'fabric', .09, .015)
    n = 3; cw = inner / n; seats = []
    for i in range(n):
        x = -inner / 2 + cw * (i + .5); L = 1.0
        if chaise and i == n - 1:
            soft(cw + arm - .01, .72, .2, x + arm / 2, -d / 2 - .34, .05, 'fabric', .05, .008); seats.append(soft(cw - .008, d - .2 + .7, .21, x, -.1 - .35, .24, 'fabric', .075, .03, n=18, sag=.008))
        else: seats.append(soft(cw - .008, d - .2, .21, x, -.105, .24, 'fabric', .075, .032, sag=.008))
        soft(cw - .02, .2, .42, x, .235, .42, 'fabric', .09, .045, rot=(-.2, 0, 0))
    pillow(.52, -inner / 2 + .22, .06, .66, 'fabric2', (1.18, 0, .18)); pillow(.46, -inner / 2 + .5, -.02, .63, 'accentfab', (1.1, 0, -.1)); pillow(.5, inner / 2 - .24, .06, .65, 'fabric3', (1.18, 0, -.2))
    if not chaise: drape(.55, 1.5, w / 2 - arm / 2 - .02, -.12, .82, [s1, s2] + seats, 'throw', 1.57)
    else: drape(.6, 1.3, inner / 2 - cw / 2, -.72, .62, seats, 'throw', 1.45)
def sofa_chaise(): sofa_modern(2.9, True)
def sofa_wood():
    w = 2.2
    for sx in (-1, 1):
        box(.05, .8, .045, sx * (w / 2 - .025), 0, .56, 'wood', .012); box(.05, .05, .56, sx * (w / 2 - .025), -.36, 0, 'wood', .01); box(.05, .05, .74, sx * (w / 2 - .025), .36, 0, 'wood', .01)
        for i in range(6): box(.018, .03, .34, sx * (w / 2 - .025), -.27 + i * .108, .22, 'wood', .004)
    box(w - .05, .72, .05, 0, 0, .18, 'wood', .008); box(w - .05, .04, .07, 0, -.35, .165, 'wood', .008); box(w - .05, .04, .06, 0, .37, .7, 'wood', .01)
    for i in range(18): box(.022, .02, .5, -w / 2 + .12 + i * (w - .24) / 17, .37, .22, 'wood', .004)
    for i in range(3):
        cw = (w - .14) / 3; x = -(w - .14) / 2 + cw * (i + .5); soft(cw - .008, .68, .16, x, -.03, .23, 'fabric', .055, .022); soft(cw - .02, .16, .42, x, .25, .37, 'fabric', .07, .04, rot=(-.18, 0, 0))
    pillow(.45, -.72, .06, .56, 'accentfab', (1.15, 0, .15))
def sofa_country():
    w, d = 2.25, .95
    for sx in (-1, 1):
        soft(.24, d - .05, .42, sx * (w / 2 - .12), -.01, .1, 'fabric', .06, .015)
        ob = lathe([(0, 0), (.10, 0), (.135, .025), (.14, .08), (.14, d - .14), (.135, d - .085), (.1, d - .06), (0, d - .06)], mat='fabric', seg=32); place(ob, sx * (w / 2 - .13), d / 2 - .03, .54, (math.pi / 2, 0, 0))
        for sy in (-1, 1): lathe([(0, 0), (.02, 0), (.032, .04), (.024, .07), (.035, .1), (0, .1)], sx * (w / 2 - .16), sy * .36, 0, 'wood')
    soft(w - .06, d - .06, .2, 0, 0, .1, 'fabric', .03, .006); soft(w - .4, .22, .6, 0, d / 2 - .13, .24, 'fabric', .1, .03)
    for i in range(2):
        cw = (w - .5) / 2; x = (i - .5) * cw; soft(cw - .006, .74, .2, x, -.1, .28, 'fabric', .07, .04, pipe=True); soft(cw - .02, .2, .44, x, .22, .45, 'fabric', .09, .055, rot=(-.2, 0, 0), pipe=True)
    pillow(.46, -.66, .05, .66, 'plaid', (1.15, 0, .2)); pillow(.46, .66, .05, .66, 'accentfab', (1.15, 0, -.2))
def armchair():
    # 圓弧包覆單椅
    n = 26; vs = []; fs = []; ang = [math.radians(-28 + i * 236 / (n - 1)) for i in range(n)]
    prof = [(.30, .30), (.30, .56), (.315, .64), (.35, .665), (.385, .64), (.40, .56), (.395, .3), (.36, .17), (.31, .17)]
    for a in ang:
        t = max(0, math.sin(a)); up = .10 * t ** 1.5
        for r, h in prof: vs.append((r * math.cos(a), r * math.sin(a), h + (up if h > .5 else 0)))
    m = len(prof)
    for i in range(n - 1):
        for j in range(m): k = (j + 1) % m; fs.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    fs += [tuple(range(m)), tuple((n - 1) * m + j for j in reversed(range(m)))]
    me = bpy.data.meshes.new('a'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, 'fabric')
    ob.modifiers.new('s', 'SUBSURF').levels = 2; apply_mods(ob); ob.data.shade_smooth(); box_uv(ob); place(ob, 0, .02, 0)
    lathe([(0, 0), (.30, 0), (.345, .02), (.355, .06), (.355, .12), (.33, .15), (0, .15)], 0, 0, .15, 'fabric', 48); lathe([(0, 0), (.27, .0), (.305, .03), (.315, .07), (.29, .115), (.2, .14), (0, .15)], 0, -.02, .29, 'fabric', 48)
    lathe([(0, 0), (.22, 0), (.22, .03), (.17, .05), (.17, .15), (0, .15)], 0, 0, 0, 'wood', 48); pillow(.38, 0, .16, .57, 'fabric2', (1.2, 0, 0))
def coffee_stone():
    box(1.3, .75, .13, 0, 0, .23, 'stone', .008, along=0); box(.62, .5, .23, 0, 0, 0, 'stone', .006, along=0)
    z = books(-.3, .02, .36, 2, .3, .1); bowl(.26, -.12, .36, .17); vase(.02, .16, .36, 1.05); twigs(.02, .16, .62, .42, 8, 13, .3, .05)
def coffee_round():
    disc(.48, .03, 0, 0, .39, 'stone', .008)
    for i in range(3): a = i * 2.094 + .5; tube([(.38 * math.cos(a), .38 * math.sin(a), .0), (.34 * math.cos(a), .34 * math.sin(a), .39)], .011)
    tube([(.375 * math.cos(i / 40 * 6.283), .375 * math.sin(i / 40 * 6.283), .06) for i in range(40)], .009, closed=True); books(-.12, .05, .42, 2, .24, .3); vase(.17, -.08, .42, .7)
def table_low():
    box(1.2, .7, .035, 0, 0, .305, 'wood', .012)
    for sx in (-1, 1):
        for sy in (-1, 1): leg(sx * .5, sy * .27, 0, sx * .47, sy * .25, .31, .018, .026)
        box(.03, .5, .04, sx * .48, 0, .265, 'wood')
    lathe([(0, 0), (.05, 0), (.075, .05), (.07, .1), (.03, .12), (0, .12)], .15, 0, .34, 'ceramic'); cyl(.03, .05, -.05, -.1, .34, 'ceramic', .036); cyl(.03, .05, -.17, .02, .34, 'ceramic', .036)
def coffee_country():
    box(1.2, .68, .055, 0, 0, .39, 'wood', .008); box(1.02, .5, .03, 0, 0, .12, 'wood', .005)
    for sx in (-1, 1):
        for sy in (-1, 1): lathe([(0, 0), (.028, 0), (.04, .05), (.03, .09), (.045, .16), (.045, .22), (.028, .27), (.04, .31), (.045, .34), (.045, .39), (0, .39)], sx * .5, sy * .25, 0, 'wood', 24)
    books(-.28, 0, .445, 3, .27, .2); vase(.2, .05, .445, .85, 'ceramic'); twigs(.2, .05, .65, .3, 9, 12, .25, .04)
def table_dining():
    box(1.8, .9, .035, 0, 0, .715, 'wood', .014, seg=3); box(1.5, .62, .03, 0, 0, .685, 'wood', .008)
    for sx in (-1, 1): lathe([(0, 0), (.2, 0), (.2, .02), (.15, .05), (.13, .35), (.15, .64), (.2, .685), (0, .685)], sx * .52, 0, 0, 'wood', 44, (.75, 1.15))
    vase(0, 0, .75, .9); twigs(0, 0, .97, .3, 11, 13, .26, .05); bowl(.38, .03, .75, .12, 'ceramic')
def table_round():
    disc(.65, .035, 0, 0, .715, 'wood', .014, 72); lathe([(0, 0), (.32, 0), (.32, .02), (.24, .04), (.12, .14), (.1, .35), (.13, .6), (.26, .715), (0, .715)], 0, 0, 0, 'wood', 52); vase(0, 0, .75, 1); twigs(0, 0, 1.0, .32, 11, 13, .26, .05)
def table_country():
    for i in range(5): box(1.8, .178, .045, 0, -.36 + i * .18, .705, 'wood', .005)
    box(1.55, .03, .09, 0, -.36, .615); box(1.55, .03, .09, 0, .36, .615); box(.03, .7, .09, -.77, 0, .615); box(.03, .7, .09, .77, 0, .615)
    for sx in (-1, 1):
        for sy in (-1, 1): lathe([(0, 0), (.03, 0), (.045, .06), (.03, .12), (.05, .25), (.05, .38), (.032, .46), (.05, .52), (.05, .705), (0, .705)], sx * .78, sy * .36, 0, 'wood', 24)
    vase(0, 0, .75, .9); twigs(0, 0, .97, .3, 11, 14, .26, .045)
def chair_modern():
    n = 18; vs = []; fs = []; prof = [(.215, .60), (.225, .72), (.245, .745), (.268, .72), (.275, .6), (.262, .555), (.235, .555)]; m = len(prof)
    for i in range(n):
        a = math.radians(-8 + i * 196 / (n - 1)); up = .05 * max(0, math.sin(a))
        for r, h in prof: vs.append((r * math.cos(a) * 1.02, r * math.sin(a) + .0, h + up * (1 if h > .65 else .4)))
    for i in range(n - 1):
        for j in range(m): k = (j + 1) % m; fs.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    fs += [tuple(range(m)), tuple((n - 1) * m + j for j in reversed(range(m)))]
    me = bpy.data.meshes.new('c'); me.from_pydata(vs, [], fs); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); ob = add(me, 'fabric'); ob.modifiers.new('s', 'SUBSURF').levels = 1; apply_mods(ob); ob.data.shade_smooth(); box_uv(ob)
    lathe([(0, 0), (.21, 0), (.235, .02), (.24, .05), (.215, .085), (.12, .1), (0, .102)], 0, -.01, .39, 'fabric', 40); disc(.215, .025, 0, -.01, .368, 'wood')
    for sx in (-1, 1): leg(sx * .23, -.2, 0, sx * .245, -.03, .60, .012, .017); leg(sx * .2, .24, 0, sx * .18, .175, .62, .012, .017); leg(sx * .238, -.11, .36, sx * .2, .19, .36, .009, .009)
def chair_wood():
    box(.44, .42, .035, 0, 0, .425, 'wood', .012)
    for sx in (-1, 1): leg(sx * .2, -.18, 0, sx * .185, -.165, .43, .013, .018); leg(sx * .2, .22, 0, sx * .18, .175, .43, .013, .018); leg(sx * .185, .175, .43, sx * .2, .235, .82, .016, .012); leg(sx * .195, -.17, .2, sx * .195, .2, .2, .008, .008)
    for i in range(5): leg(-.13 + i * .065, .18, .45, -.14 + i * .07, .228, .78, .007, .006)
    box(.44, .024, .08, 0, .235, .76, 'wood', .01, (-.12, 0, 0)); soft(.4, .38, .04, 0, -.01, .455, 'fabric', .019, .012, n=8, pipe=False)
def pendant_disc():
    cyl(.05, .025, 0, 0, 1.175, 'brass'); cyl(.004, .95, 0, 0, .23, 'brass', seg=8); lathe([(0, .06), (.03, .22), (.045, .2), (.10, .13), (.30, .075), (.43, .02), (.435, 0), (.425, .002), (.29, .055), (.1, .1), (0, .11)], 0, 0, .02, 'brass', 72); lathe([(0, 0), (.09, .004), (.1, .02), (0, .03)], 0, 0, .075, 'light', 32)
def pendant_paper():
    cyl(.05, .025, 0, 0, 1.175, 'wood'); cyl(.003, .75, 0, 0, .44, 'dark', seg=8); p = [(max(.05, .3 * math.sin(math.pi * (i + .6) / 25.2)) + (.004 if i % 2 else 0), .5 - .5 * math.cos(math.pi * (i + .6) / 25.2)) for i in range(25)]; lathe([(r, h * .5) for r, h in p], 0, 0, 0, 'paperlight', 40)
def pendant_country():
    cyl(.05, .025, 0, 0, 1.175, 'iron'); cyl(.005, .9, 0, 0, .28, 'iron', seg=8); lathe([(.03, .3), (.05, .27), (.07, .2), (.2, .13), (.26, .02), (.265, 0), (.255, 0), (.19, .115), (.05, .19)], 0, 0, 0, 'iron', 48); lathe([(0, 0), (.03, .015), (.035, .05), (.015, .09), (0, .09)], 0, 0, .07, 'light', 20)
def chandelier():
    cyl(.06, .03, 0, 0, 1.17, 'brass'); cyl(.005, .75, 0, 0, .42, 'brass', seg=8); lathe([(0, 0), (.02, .02), (.045, .07), (.02, .12), (.03, .2), (.015, .3), (.02, .42), (0, .42)], 0, 0, 0, 'brass')
    for i in range(8):
        a = i * math.pi / 4; c, s = math.cos(a), math.sin(a); tube([((.02 + .32 * t) * c, (.02 + .32 * t) * s, .1 - .09 * math.sin(t * math.pi) + .06 * t) for t in [k / 10 for k in range(11)]], .006, 'brass'); cyl(.028, .008, .34 * c, .34 * s, .16, 'brass'); cyl(.01, .07, .34 * c, .34 * s, .168, 'paper'); lathe([(0, 0), (.009, .012), (.006, .03), (0, .042)], .34 * c, .34 * s, .238, 'light', 10)
def lamp_floor():
    disc(.15, .02, 0, 0, 0, 'brass'); cyl(.009, 1.34, 0, 0, .02, 'brass', seg=12); lathe([(.15, 0), (.19, 0), (.15, .28), (.148, .28), (.188, .002)], 0, 0, 1.28, 'shade', 48); lathe([(0, 0), (.03, .02), (.03, .06), (0, .08)], 0, 0, 1.36, 'light', 16)
def lamp_table():
    lathe([(0, 0), (.06, 0), (.085, .05), (.08, .12), (.035, .17), (.012, .19), (.012, .24), (0, .24)], 0, 0, 0, 'ceramic', 36); lathe([(.09, 0), (.13, 0), (.1, .18), (.098, .18), (.128, .002)], 0, 0, .22, 'shade', 40); lathe([(0, 0), (.02, .02), (.02, .05), (0, .06)], 0, 0, .26, 'light', 12)
def media():
    w = 2.4; box(w, .42, .34, 0, 0, .12, 'wood', .006, along=0); box(w - .3, .34, .12, 0, .02, 0, 'dark', .003)
    for i in range(4): box(w / 4 - .008, .018, .32, -w / 2 + w / 8 + i * w / 4, -.216, .13, 'wood', .003, along=0)
    box(w + .02, .44, .02, 0, 0, .46, 'stone', .003, along=0)
    box(1.45, .035, .83, 0, .12, .58, 'screen', .006); box(.5, .2, .012, 0, .1, .48, 'dark'); box(.06, .03, .12, 0, .13, .49, 'dark'); vase(-.98, 0, .48, .85); books(.92, .02, .48, 2, .22, .2)
def cabinet():
    w, h, d = 1.8, 2.35, .38; n = 3; t = .022
    box(w, .02, h, 0, d / 2 - .01, 0, 'wood', .002, along=2); box(w, d - .04, .08, 0, .01, 0, 'dark', .002)
    for i in range(n + 1): box(t, d, h - .08, -w / 2 + t / 2 + i * (w - t) / n, 0, .08, 'wood', .002, along=2)
    box(w, d, t, 0, 0, h - t, 'wood', .002, along=0); cw = (w - t) / n
    for i in range(n):
        x = -w / 2 + t / 2 + cw * (i + .5)
        for z in (.08, .8, 1.18, 1.56, 1.94): box(cw - t, d - .02, .02, x, .01, z, 'wood', .001, along=0)
        box(cw - .006, .018, .72, x, -d / 2 - .0, .085, 'wood', .003, along=2); box(.012, .02, .16, x + cw / 2 - .05, -d / 2 - .015, .56, 'brass', .003)
        for z in (.8, 1.18, 1.56, 1.94): box(cw - .06, .008, .006, x, .12, z + .365, 'light', 0)
    X = [-w / 2 + t / 2 + cw * (i + .5) for i in range(n)]
    vase(X[0], 0, .82, 1); upright_books(X[1] - .22, X[1] + .05, .02, .82); vase(X[1] + .17, 0, .82, .6, 'dark'); books(X[2], 0, .82, 3); bowl(X[0], 0, 1.2, .14, 'ceramic'); vase(X[1], 0, 1.2, .95, 'dark'); upright_books(X[2] - .2, X[2] + .12, .02, 1.2); upright_books(X[0] - .1, X[0] + .22, .02, 1.58); books(X[1], 0, 1.58, 4); vase(X[2], 0, 1.58, 1.0); books(X[0], 0, 1.96, 2); bowl(X[1], 0, 1.96, .13, 'stone'); vase(X[2] + .1, 0, 1.96, .8, 'dark')
def rug():
    w, d = 3.0, 2.2; nx, ny = 90, 66; vs = []; fs = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = (i / nx - .5) * w; y = (j / ny - .5) * d; e = min(w / 2 - abs(x), d / 2 - abs(y)); vs.append((x, y, .014 * min(1, e / .03) ** .5 + .0012 * noise.noise(Vector((x * 9, y * 9, 1))) + .001))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; fs.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new('r'); me.from_pydata(vs, [], fs); me.update(); ob = add(me, 'rug'); me.shade_smooth(); box_uv(ob, 0)
def curtain():
    """單片紗簾 寬1m 高1m（前端依窗高縮放），含褶"""
    n, k = 120, 10; vs = []; fs = []
    for j in range(k + 1):
        t = j / k
        for i in range(n + 1):
            x = i / n - .5; ph = x * 2 * math.pi * 9; amp = .035 + .012 * (1 - t); vs.append((x + .008 * math.sin(ph * 2 + t), amp * math.sin(ph + .5 * math.sin(t * 2.2 + x * 7)) * (1 + .3 * math.sin(x * 23)), t))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; fs.append((a, a + 1, a + n + 2, a + n + 1))
    me = bpy.data.meshes.new('c'); me.from_pydata(vs, [], fs); me.update(); ob = add(me, 'sheer'); me.shade_smooth(); box_uv(ob)
def plant_olive():
    lathe([(0, 0), (.15, 0), (.17, .02), (.2, .3), (.205, .38), (.19, .38), (.185, .34), (0, .33)], 0, 0, 0, 'ceramic', 44); disc(.183, .01, 0, 0, .33, 'soil')
    tube([(0, 0, .33), (.02, .01, .7), (-.02, .0, 1.05), (.01, .02, 1.3)], .014, 'bark')
    for i in range(6):
        a = i * 1.05; z = .75 + i * .1; twigs(.02 * math.cos(a), .02 * math.sin(a), z, .55, 5, 18, .42, .065)
def plant_leafy():
    lathe([(0, 0), (.12, 0), (.15, .04), (.16, .24), (.15, .26), (.14, .24), (0, .22)], 0, 0, 0, 'ceramic', 44); disc(.14, .01, 0, 0, .22, 'soil'); twigs(0, 0, .22, .75, 16, 9, .42, .17)
def art():
    box(1.0, .03, 1.3, 0, 0, 0, 'wood', .003, along=2); box(.95, .012, 1.25, 0, -.014, .025, 'canvas', .001, along=0)
def bed(w=1.8):
    L = 2.1; box(w + .06, L, .2, 0, 0, .08, 'wood', .015, along=0); box(w - .3, L - .3, .08, 0, 0, 0, 'dark')
    n = 3
    for i in range(n): soft((w + .1) / n - .006, .1, .82, -(w + .1) / 2 + (w + .1) / n * (i + .5), L / 2 - .0, .22, 'fabric', .045, .025)
    soft(w - .02, L - .14, .24, 0, -.07, .27, 'linen', .06, .01)
    ob = soft(w + .1, L * .68, .13, 0, -L * .16 - .06, .44, 'duvet', .06, .035, n=34, wr=.016, pipe=False)
    for v in ob.data.vertices:
        e = abs(v.co.x) / (w / 2 + .05)
        if e > .93: v.co.z -= .16 * ((e - .93) / .07) ** .5 * min(1, (v.co.z - .3) * 8)
    soft(w + .11, .42, .1, 0, L * .13, .5, 'linen', .045, .02, n=20, wr=.01, pipe=False)
    soft(w + .13, .5, .05, 0, -L * .36, .565, 'throw', .024, .012, n=22, wr=.01, pipe=False)
    for sx in (-1, 1): pillow(.62, sx * w * .24, L / 2 - .3, .66, 'linen', (.62, 0, 0), .8); pillow(.48, sx * w * .2, L / 2 - .5, .68, 'fabric2', (.95, 0, sx * .06), .9)
def bed_double(): bed(1.5)
def nightstand():
    box(.48, .4, .4, 0, 0, .1, 'wood', .008, along=0); box(.46, .018, .18, 0, -.205, .11, 'wood', .003, along=0); box(.46, .018, .18, 0, -.205, .305, 'wood', .003, along=0)
    for z in (.27, .465): box(.12, .014, .01, 0, -.22, z, 'brass', .003)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl(.011, .1, sx * .2, sy * .16, 0, 'brass')
def wardrobe():
    w = 2.4; box(w, .58, 2.4, 0, .01, 0, 'lacquer', .004); box(w - .02, .52, .06, 0, .01, 0, 'dark')
    for i in range(4): box(w / 4 - .006, .02, 2.32, -w / 2 + w / 8 + i * w / 4, -.29, .065, 'lacquer' if i % 4 != 3 else 'wood', .004, along=2)
    for x in (-.03, .03): box(.014, .024, .9, -.6 + x, -.31, .75, 'brass', .004); box(.014, .024, .9, .6 + x, -.31, .75, 'brass', .004)
def desk():
    box(1.4, .65, .03, 0, 0, .71, 'wood', .006); box(.42, .55, .5, .46, .02, .21, 'wood', .005)
    for i in range(3): box(.4, .016, .155, .46, -.262, .215 + i * .165, 'wood', .003, along=0)
    for sy in (-1, 1): leg(-.62, sy * .27, 0, -.64, sy * .25, .71, .012, .016, 'metal')
    box(.56, .02, .34, -.1, .16, .87, 'screen', .004); box(.04, .03, .14, -.1, .18, .74, 'dark'); box(.22, .16, .01, -.1, .16, .74, 'dark'); box(.42, .13, .014, -.1, -.1, .74, 'linen', .004)
def kitchen_run(w=2.4):
    d = .6; box(w, d - .06, .1, 0, .02, 0, 'dark'); box(w, d - .02, .74, 0, .01, .1, 'lacquer', .002); box(w + .01, d + .02, .03, 0, 0, .84, 'stone', .003, along=0); n = 4
    for i in range(n): box(w / n - .005, .018, .72, -w / 2 + w / n * (i + .5), -.295, .108, 'lacquer', .003)
    box(w, .02, .58, 0, .29, .87, 'stone', .001, along=0); box(w, .34, .72, 0, .13, 1.48, 'wood', .003, along=0)
    for i in range(n): box(w / n - .005, .018, .715, -w / 2 + w / n * (i + .5), -.05, 1.482, 'wood', .003, along=2)
    box(w - .1, .02, .008, 0, .05, 1.47, 'light', 0); box(.56, .5, .008, w * .24, .0, .87, 'screen', .003)
    for a, b in ((-.14, -.1), (.14, -.1), (-.14, .13), (.14, .13)): tube([(w * .24 + a + .085 * math.cos(i / 24 * 6.283), b + .085 * math.sin(i / 24 * 6.283), .879) for i in range(24)], .0015, 'metal', True)
    box(.6, .42, .004, -w * .24, -.0, .871, 'metal', .001); box(.52, .34, .006, -w * .24, -.0, .872, 'dark', .001); tube([(-w * .24, .23, .87), (-w * .24, .23, 1.12), (-w * .24, .2, 1.17), (-w * .24, .13, 1.18), (-w * .24, .08, 1.12)], .011, 'metal')
def fridge():
    box(.75, .68, 1.82, 0, .02, .02, 'steel', .012); box(.37, .03, 1.76, -.188, -.335, .05, 'steel', .008); box(.37, .03, 1.76, .188, -.335, .05, 'steel', .008)
    for x in (-.025, .025): box(.018, .03, .8, x, -.365, .7, 'metal', .006)
def toilet():
    lathe([(0, 0), (.15, 0), (.15, .05), (.17, .25), (.185, .36), (.19, .39), (0, .39)], 0, -.08, 0, 'porcelain', 44, (1, 1.4)); lathe([(0, 0), (.185, 0), (.195, .012), (.19, .03), (0, .036)], 0, -.08, .39, 'porcelain', 44, (1, 1.38)); box(.38, .17, .4, 0, .26, .38, 'porcelain', .025, seg=4); box(.3, .3, .38, 0, .2, 0, 'porcelain', .03, seg=4); cyl(.022, .006, 0, .26, .78, 'metal')
def vanity():
    box(.8, .46, .42, 0, .01, .36, 'wood', .005, along=0); box(.82, .5, .025, 0, 0, .78, 'stone', .003, along=0)
    for sx in (-1, 1): box(.39, .016, .4, sx * .2, -.225, .37, 'wood', .003, along=0)
    lathe([(0, 0), (.13, 0), (.2, .1), (.205, .13), (.195, .13), (.12, .03), (0, .02)], 0, -.01, .805, 'porcelain', 48, (1, .8)); tube([(0, .19, .8), (0, .19, 1.06), (0, .16, 1.1), (0, .06, 1.1)], .011, 'brass'); box(.7, .02, .9, 0, .23, 1.15, 'mirror', .004); box(.74, .012, .94, 0, .243, 1.13, 'brass', .003)
def shower():
    box(.9, .9, .04, 0, 0, 0, 'porcelain', .01); box(.9, .01, 1.95, 0, -.445, .04, 'glass', .002); box(.01, .9, 1.95, -.445, 0, .04, 'glass', .002); tube([(.3, .43, .9), (.3, .43, 2.05), (.3, .36, 2.1), (.3, .15, 2.1)], .011, 'brass'); disc(.12, .012, .3, .15, 2.07, 'brass')
def tub():
    lathe([(0, 0), (.3, 0), (.34, .05), (.39, .35), (.42, .55), (.4, .565), (.37, .54), (.33, .3), (.26, .14), (0, .12)], 0, 0, 0, 'porcelain', 64, (1.95, .92)); tube([(.0, .42, 0), (.0, .42, .78), (.0, .36, .82), (.0, .24, .82)], .012, 'brass')
def shoe_cabinet():
    box(1.2, .36, .9, 0, 0, .12, 'wood', .005, along=0)
    for i in range(3): box(.395, .018, .88, -.4 + i * .4, -.185, .13, 'lacquer', .003)
    box(1.1, .3, .12, 0, 0, 0, 'dark'); vase(-.35, 0, 1.02, .9); bowl(.3, 0, 1.02, .12, 'dark')
def sideboard():
    w = 1.6; box(w, .42, .6, 0, 0, .16, 'wood', .006, along=0); [box(w / 4 - .006, .018, .58, -w / 2 + w / 8 + i * w / 4, -.215, .17, 'wood', .003, along=2) for i in range(4)]
    for sx in (-1, 1):
        for sy in (-1, 1): leg(sx * .7, sy * .15, 0, sx * .68, sy * .14, .17, .012, .018, 'brass')
    vase(-.5, 0, .76, 1.1); twigs(-.5, 0, 1.04, .4, 9, 14, .28, .05); books(.15, 0, .76, 3); vase(.55, 0, .76, .8, 'dark')

ALL = [sofa_modern, sofa_chaise, sofa_wood, sofa_country, armchair, coffee_stone, coffee_round, table_low, coffee_country, table_dining, table_round, table_country, chair_modern, chair_wood, pendant_disc, pendant_paper, pendant_country, chandelier, lamp_floor, lamp_table, media, cabinet, sideboard, rug, curtain, plant_olive, plant_leafy, art, bed, bed_double, nightstand, wardrobe, desk, kitchen_run, fridge, toilet, vanity, shower, tub, shoe_cabinet]
for f in ALL:
    if ONLY and f.__name__ not in ONLY: continue
    reset(); R.seed(f.__name__); f()
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); ob = bpy.context.active_object; ob.name = f.__name__; ob.data.name = f.__name__
    for m in bpy.data.materials: m.use_nodes = True
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f.__name__ + '.glb'), export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_materials='EXPORT', export_copyright='Simon HC Interior — original work')
    print('OK', f.__name__, len(ob.data.polygons), [round(x, 3) for x in ob.dimensions], flush=True)
