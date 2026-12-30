#!/usr/bin/env python3
"""發布一致性檢查：同一個網站資料夾裡，頁面、資料檔與 manifest 必須是同一批。
用法（在 riskmap/ 執行）：python3 site/release_check.py ../public/risk-map ../public/risk-map-preview

為什麼需要：2026-12-22 換成 V7 後，建置測試會再用舊口徑覆寫 public/risk-map/data，
首頁寫 5,268 筆、地圖與列表讀到 5,264 筆，連續八天沒有被發現。這支程式只讀檔、不改任何東西。"""
import sys, re, json, hashlib, pathlib
VER = re.compile(r"window\.RM=\{[^<]*?v:'([0-9a-f]{12})'")
FMAP = re.compile(r"f:(\{[^{}]*\})")

def sha(b): return hashlib.sha256(b).hexdigest()

def check(root):
    """回傳問題清單；空的代表這個資料夾前後一致。"""
    root = pathlib.Path(root); d = root / 'data'; bad = []
    if not (d / 'manifest.json').exists(): return [f'{root}：沒有 data/manifest.json']
    man = json.loads((d / 'manifest.json').read_text(encoding='utf-8')); ver = man['version']
    if man.get('edition') != 'v4': bad.append(f'資料檔不是正式口徑（edition={man.get("edition")}）：建置後被別的程式覆寫過')
    # 1. 資料檔內容和 manifest 記的雜湊相同，版本號由這些雜湊算出來
    for name, h in man['files'].items():
        p = d / name
        if not p.exists(): bad.append(f'manifest 有列、但檔案不存在：data/{name}'); continue
        if sha(p.read_bytes())[:10] != h: bad.append(f'data/{name} 的內容和 manifest 不同')
    if sha(''.join(sorted(man['files'].values())).encode())[:12] != ver: bad.append('manifest 的版本號和檔案雜湊對不起來')
    # 2. 筆數：索引、縣市分片、統計、KPI
    idx = json.loads((d / 'index.json').read_text(encoding='utf-8')); C = {c: i for i, c in enumerate(idx['columns'])}
    ids = [r[C['id']] for r in idx['rows']]; n = len(ids)
    shard = [e['event_id'] for p in sorted((d / 'events').glob('*.json')) for e in json.loads(p.read_text(encoding='utf-8'))]
    agg = json.loads((d / 'aggregates.json').read_text(encoding='utf-8'))['totals']['events']
    kpi = json.loads((d / 'v4.json').read_text(encoding='utf-8'))['kpi']['records'] if (d / 'v4.json').exists() else None
    nums = {'索引': n, '縣市分片': len(shard), '統計': agg, 'manifest': man['totals']['events'], 'KPI': kpi}
    if len(set(nums.values())) != 1: bad.append('筆數不一致：' + '、'.join(f'{k} {v}' for k, v in nums.items()))
    if set(ids) != set(shard): bad.append(f'索引和縣市分片的事件不同（差 {len(set(ids) ^ set(shard))} 筆）')
    # 3. 每一頁寫的資料版本都等於 manifest；V8 另外檢查頁面指定的資料檔真的存在、內容相同
    seen, fmaps = {}, {}
    for p in root.glob('**/index.html'):
        head = p.read_text(encoding='utf-8')[:6000]; m = VER.search(head)
        seen.setdefault(m[1] if m else '（沒有版本）', []).append(p.relative_to(root).as_posix())
        f = FMAP.search(head[m.start():m.start() + 3000]) if m else None
        if f: fmaps.setdefault(f[1], p.relative_to(root).as_posix())
    for v, ps in seen.items():
        if v != ver: bad.append(f'{len(ps)} 頁的資料版本是 {v}，資料檔是 {ver}（例如 {ps[0]}）')
    if len(fmaps) > 1: bad.append(f'頁面指定的資料檔有 {len(fmaps)} 種寫法')
    for js, page in fmaps.items():
        for name, to in json.loads(js).items():
            p = root / to
            if not p.exists(): bad.append(f'{page} 指定的 {to} 不存在'); continue
            if sha(p.read_bytes())[:10] not in p.name: bad.append(f'{to} 的內容和檔名的雜湊不同')
            if name in man['files'] and man['files'][name] not in p.name: bad.append(f'{to} 不是 manifest 這一批的 {name}')
    # 4. 每一筆紀錄都有自己的頁面；沒有對應紀錄的頁面只能是「已下架／已併入」說明頁
    pages = {p.parent.name for p in (root / 'event').glob('*/index.html')} if (root / 'event').exists() else set()
    miss = set(ids) - pages
    if miss: bad.append(f'{len(miss)} 筆紀錄沒有頁面（例如 {sorted(miss)[0]}）')
    for x in sorted(pages - set(ids)):
        if 'data-tombstone' not in (root / 'event' / x / 'index.html').read_text(encoding='utf-8'): bad.append(f'event/{x}/ 不在資料檔裡，也不是下架說明頁')
    return bad

if __name__ == '__main__':
    code = 0
    for r in sys.argv[1:] or ['../public/risk-map', '../public/risk-map-preview']:
        b = check(r); code |= bool(b)
        print(('FAIL  ' if b else 'PASS  ') + str(r)); [print('      ' + x) for x in b[:20]]
    sys.exit(code)
