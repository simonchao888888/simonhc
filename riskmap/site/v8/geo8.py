"""V8 地圖幾何：把內政部國土測繪中心的行政區界（data/geo/towns.topo.json，TWD97 經緯度，共用邊界的拓撲格式）投影成網站用的向量圖。
- 全台輪廓、縣市內的鄉鎮市區、完整地圖頁的界線都來自同一份檔案、同一組共用邊，縣市線和鄉鎮線不會對不齊。
- 投影是 Web Mercator，和街道底圖相同。地圖座標（unit）：經度 1 度 = 300 unit，原點在東經 118 度、北緯 26.6 度。
- 這裡沒有任何事件座標。標記點只是行政區多邊形內部的一點（離邊界最遠處），用來放統計數字。"""
import json, math, heapq, pathlib
K = 300.0; LON0, LAT0 = 118.0, 26.6
def _m(lat): return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))
_Y0 = _m(LAT0)
def P(lon, lat): return ((lon - LON0) * K, (_Y0 - _m(lat)) * K)
NAT = (119.12, 21.78, 122.18, 25.42)      # 全台畫面：本島＋澎湖；金門、連江另用比例不同的小圖
KM_PER_UNIT = 111.32 * math.cos(math.radians(23.7)) / K   # 北緯 23.7 度（台灣中部）的比例尺

def simplify(pts, tol):
    """Douglas–Peucker，保留頭尾（共用邊兩側用同一條結果，不會出現縫隙）。"""
    if len(pts) < 3 or tol <= 0: return pts
    keep, st = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while st:
        a, b = st.pop(); (ax, ay), (bx, by) = pts[a], pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
        far, idx = 0.0, None
        for i in range(a + 1, b):
            x, y = pts[i]; d = abs(dy * (x - ax) - dx * (y - ay)) / L if L else math.hypot(x - ax, y - ay)
            if d > far: far, idx = d, i
        if idx is not None and far > tol: keep.add(idx); st += [(a, idx), (idx, b)]
    return [pts[i] for i in sorted(keep)]

class Topo:
    def __init__(self, path):
        d = json.loads(pathlib.Path(path).read_text(encoding='utf-8')); self.raw = d
        sx, sy = d['transform']['scale']; tx, ty = d['transform']['translate']; self.ll = []
        for a in d['arcs']:
            x = y = 0; o = []
            for dx, dy in a: x += dx; y += dy; o.append((x * sx + tx, y * sy + ty))
            self.ll.append(o)
        self.xy = [[P(*p) for p in a] for a in self.ll]
        tw = lambda s: s.replace('臺', '台')
        self.towns = {g['properties']['TOWNCODE']: (g, tw(g['properties']['COUNTYNAME']), tw(g['properties']['TOWNNAME'])) for g in d['objects']['towns']['geometries']}
        self.counties = {g['properties']['COUNTYCODE']: (g, tw(g['properties']['COUNTYNAME'])) for g in d['objects']['counties']['geometries']}
    def polys(self, g, tol=0.0, _c={}):
        """幾何 → [[環,…],…]；環是地圖座標的點。"""
        def arc(i):
            j = i if i >= 0 else ~i; k = (id(self), j, tol)
            if k not in _c: _c[k] = simplify(self.xy[j], tol)
            return _c[k] if i >= 0 else _c[k][::-1]
        def ring(r):
            out = []
            for i in r: a = arc(i); out += a if not out else a[1:]
            return out
        return [[ring(r) for r in p] for p in ([g['arcs']] if g['type'] == 'Polygon' else g['arcs'])]

def bbox(polys):
    xs = [x for p in polys for r in p for x, _ in r]; ys = [y for p in polys for r in p for _, y in r]
    return [min(xs), min(ys), max(xs), max(ys)]
def _num(v, nd):
    s = f'{v:.{nd}f}'; s = s.rstrip('0').rstrip('.') if '.' in s else s
    return '0' if s in ('-0', '') else s
def path(polys, scale=1.0, nd=1, min_px=0.0):
    """多邊形 → SVG path（相對座標，省空間）。scale 之後四捨五入到 nd 位；整個環小於 min_px 的小島略過（至少留最大的一個）。"""
    out = []; big = max(polys, key=lambda p: (bbox([p])[2] - bbox([p])[0]) * (bbox([p])[3] - bbox([p])[1]))
    for p in polys:
        for r in p:
            b = bbox([[r]])
            if p is not big and max(b[2] - b[0], b[3] - b[1]) < min_px: continue
            q = []
            for x, y in r:
                t = (round(x * scale, nd), round(y * scale, nd))
                if not q or t != q[-1]: q.append(t)
            if q and q[0] == q[-1]: q.pop()
            if len(q) < 3: continue
            s = f'M{_num(q[0][0], nd)} {_num(q[0][1], nd)}l'; seg = []
            for a, b2 in zip(q, q[1:]):
                dx, dy = _num(b2[0] - a[0], nd), _num(b2[1] - a[1], nd); seg.append(dx + ('' if dy.startswith('-') else ' ') + dy)
            for i, t in enumerate(seg): s += t if i == 0 or t.startswith('-') else ' ' + t
            out.append(s + 'z')
    return ''.join(out)

def _d2(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    if dx or dy:
        t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)
        if t > 1: ax, ay = bx, by
        elif t > 0: ax, ay = ax + dx * t, ay + dy * t
    return (px - ax) ** 2 + (py - ay) ** 2
def _pd(x, y, rings):
    ins, md = False, float('inf')
    for r in rings:
        for i in range(len(r)):
            ax, ay = r[i]; bx, by = r[i - 1]
            if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: ins = not ins
            md = min(md, _d2(x, y, ax, ay, bx, by))
    return (1 if ins else -1) * math.sqrt(md)
def label_point(polys, prec=0.4):
    """最大那塊多邊形裡、離邊界最遠的點（polylabel 演算法，含內環）→ (x, y, 半徑)。"""
    rings = max(polys, key=lambda p: (bbox([p])[2] - bbox([p])[0]) * (bbox([p])[3] - bbox([p])[1]))
    x0, y0, x1, y1 = bbox([rings]); w, h = x1 - x0, y1 - y0; cs = min(w, h); prec = min(prec, cs / 40)
    cell = lambda x, y, hh: (lambda d: (-(d + hh * math.sqrt(2)), x, y, hh, d))(_pd(x, y, rings))
    q = []; x = x0
    while x < x1:
        y = y0
        while y < y1: heapq.heappush(q, cell(x + cs / 2, y + cs / 2, cs / 2)); y += cs
        x += cs
    best = cell(x0 + w / 2, y0 + h / 2, 0)
    while q:
        c = heapq.heappop(q)
        if c[4] > best[4]: best = c
        if -c[0] - best[4] <= prec: continue
        hh = c[3] / 2
        for dx, dy in ((-1, -1), (1, -1), (-1, 1), (1, 1)): heapq.heappush(q, cell(c[1] + dx * hh, c[2] + dy * hh, hh))
    return best[1], best[2], max(best[4], 0)
