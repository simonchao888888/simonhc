"""歷史回溯工作佇列：依（來源、縣市、年份）建立任務，可中斷續跑（checkpoint），每次執行輸出結果。"""
import json, time, uuid
from .common import DATA, now_iso
STATE = DATA / 'state'
def _ckpt():
    p = STATE / 'checkpoints.json'
    return json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}
def _save(c):
    STATE.mkdir(parents=True, exist_ok=True); (STATE / 'checkpoints.json').write_text(json.dumps(c, ensure_ascii=False, indent=1), encoding='utf-8')
def log_run(rec):
    STATE.mkdir(parents=True, exist_ok=True)
    with open(STATE / 'runs.jsonl', 'a', encoding='utf-8') as f: f.write(json.dumps(rec, ensure_ascii=False) + '\n')
def plan(cities, years, sources):
    """建立任務清單；已完成（checkpoint 記錄 done）的任務自動略過。"""
    done = _ckpt().get('done', {})
    return [dict(job_id=f'{s}:{c}:{y}', source=s, city=c, year=y) for s in sources for c in cities for y in years if f'{s}:{c}:{y}' not in done]
def run_jobs(jobs, handler, timeout_s=600):
    c = _ckpt(); c.setdefault('done', {}); results = []
    for j in jobs:
        rid = uuid.uuid4().hex[:8]; t0 = time.time()
        try:
            n = handler(j)
            c['done'][j['job_id']] = dict(at=now_iso(), items=n); _save(c)
            rec = dict(run=rid, **j, status='ok', items=n)
        except Exception as e:
            rec = dict(run=rid, **j, status='error', error=str(e)[:300])
        rec['seconds'] = round(time.time() - t0, 2); rec['at'] = now_iso(); log_run(rec); results.append(rec)
        if time.time() - t0 > timeout_s: break
    return results
