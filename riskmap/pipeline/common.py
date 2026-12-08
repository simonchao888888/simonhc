import json, pathlib, datetime, re
ROOT = pathlib.Path(__file__).resolve().parent.parent          # riskmap/
DATA = ROOT / 'data'
TZ = datetime.timezone(datetime.timedelta(hours=8))
def now_iso(): return datetime.datetime.now(TZ).isoformat(timespec='seconds')
def load(p): return json.loads(pathlib.Path(p).read_text(encoding='utf-8'))
def dump(p, obj, compact=False):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    txt = json.dumps(obj, ensure_ascii=False, separators=(',', ':')) if compact else json.dumps(obj, ensure_ascii=False, indent=1)
    p.write_text(txt, encoding='utf-8')
def tw(s): return (s or '').replace('臺', '台')
