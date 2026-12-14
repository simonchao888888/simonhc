"""來源檢查（離線）：欄位完整、網址格式、重複網址、等級分布、未被引用的來源。
本環境對外網路有白名單，無法逐一連線檢查 HTTP 狀態；連線檢查記為「未測」，不假裝通過。
"""
import json, collections, re
from common import load, DOCS
S = load('sources.json'); E = load('entries.json'); G = load('global_cases.json')['items']
blob = json.dumps(E, ensure_ascii=False) + json.dumps(G, ensure_ascii=False) + json.dumps(load('cases.json'), ensure_ascii=False)
bad = [s['id'] for s in S if not re.match(r'^https?://', s.get('url') or '')]
dup = {u: ids for u, ids in collections.defaultdict(list, {}).items()}
by = collections.defaultdict(list)
for s in S: by[s['url']].append(s['id'])
dup = {u: v for u, v in by.items() if len(v) > 1}
unused = [s['id'] for s in S if f'"{s["id"]}"' not in blob]
rep = dict(total=len(S), grade=dict(collections.Counter(s['grade'] for s in S)), bad_url=bad, duplicate_urls=len(dup), unused=unused, http_check='未測（網路白名單限制）')
json.dump(rep, open(DOCS / 'source_check.json', 'w'), ensure_ascii=False, indent=1); print(json.dumps({k: (v if not isinstance(v, list) else len(v)) for k, v in rep.items()}, ensure_ascii=False))
