"""產生 MASTER_TASKS.json 與 PROGRESS.json（確定性：同樣的資料一定得到同樣的結果）。
狀態定義：PENDING 無研究頁｜QA_FAILED 有研究頁但未過硬性門檻｜HUMAN_REVIEW_REQUIRED 通過所有自動門檻、待 Simon 審核｜
BLOCKED 國際搜尋待補且無法在本輪完成（記入 BLOCKERS）｜RELEASE_READY 需 Simon 審核後才會出現（目前 0）。
用法：python3 scripts/passive_income/v10/gen_tasks.py
"""
import json, collections, subprocess, sys
from common import ROOT, D, DOCS, load, page_text
sys.path.insert(0, str(ROOT / 'scripts/passive_income'))
cands, entries, src = load('candidates.json'), {e['id']: e for e in load('entries.json')}, {s['id']: s for s in load('sources.json')}
G = load('global_cases.json'); slog = G['search_log']
gc_by = collections.Counter(c['entry_id'] for c in G['items'])
models = json.loads(subprocess.run(['node', '-e', "import('./src/lib/pi-models.mjs').then(m=>{const fs=require('fs');const E=JSON.parse(fs.readFileSync('src/data/passive_income/entries.json'));console.log(JSON.stringify(Object.fromEntries(E.map(e=>[e.id,m.modelOf(e)]))))})"], cwd=ROOT, capture_output=True, text=True).stdout)
audit = {a['slug']: a for a in load('image_audit.json')}
LC = load('cases.json')['items']
tasks = []
for c in cands:
    e = entries.get(c['entry']) if c['entry'] else None
    t = dict(task_id=c['id'], name=c['name'], cat20=c['cat20'], entry=c['entry'], attempts=0, max_retries=3, owner=None, checks={}, missing=[], warnings=[])
    if not e:
        t['status'] = 'PENDING'; tasks.append(t); continue
    blob = json.dumps(e, ensure_ascii=False)
    lc = [x for x in LC if x.get('entry') == e['id']]; gcs = [x for x in G['items'] if x['entry_id'] == c['id']]
    s_ok = sorted({k for k in src if f'"{k}"' in blob} | {x.get('src') for x in lc if x.get('src') in src} | {x['source'] for x in gcs if x['source'] in src} | {x['src2'] for x in gcs if x.get('src2') in src})
    evidence = len(e.get('facts', [])) + len(lc) + len(gcs)
    sl = slog.get(c['id'])
    chars = page_text(e['id'])
    ck = dict(
        sources_ge2=len(s_ok) >= 2, sources_target6=len(s_ok) >= 6, evidence_ge1=evidence >= 1, evidence_target3=evidence >= 3,
        sources_have_url_date=all(src[k].get('url') and src[k].get('accessed') for k in s_ok),
        stress_test=bool(e.get('stress')), faq=len(e.get('faq', [])) >= 1, steps=len(e.get('steps', [])) >= 3, pros_cons=bool(e.get('pros')) and bool(e.get('cons')),
        failures=len(e.get('failures', [])) >= 1, law_tax=bool(e.get('law')) and bool(e.get('tax')),
        min_capital_known=(e.get('minCapital') or {}).get('v') is not None,
        model_or_na=bool(models.get(e['id'], {}).get('id') or models.get(e['id'], {}).get('reason')),
        intl_searched=bool(sl) and not sl.get('pending'), intl_2markets=bool(sl) and len(sl.get('markets', [])) >= 2, intl_cases=gc_by.get(c['id'], 0) > 0,
        image=e['id'] in audit and audit[e['id']]['audit_status'] in ('PASS', 'GENERIC'),
        depth_1500=None if chars is None else chars >= 1500,
        exit_plan=len(e.get('exit') or '') >= 40, scenario=bool(e.get('scenario')), scenario_or_reason=bool(e.get('scenario') or e.get('missing')),
        not_reviewed_flag=True,
    )
    t['checks'] = ck; t['page_chars'] = chars; t['source_count'] = len(s_ok); t['evidence_count'] = evidence; t['intl_cases'] = gc_by.get(c['id'], 0); t['credibility'] = e.get('credibility')
    HARD = ['sources_ge2', 'evidence_ge1', 'sources_have_url_date', 'stress_test', 'faq', 'pros_cons', 'law_tax', 'model_or_na', 'image', 'exit_plan', 'scenario_or_reason']
    t['missing'] = [k for k in HARD if not ck[k]] + (['depth_1500'] if ck['depth_1500'] is False else [])
    t['warnings'] = [k for k in ('sources_target6', 'evidence_target3', 'steps', 'min_capital_known', 'scenario', 'intl_searched', 'intl_2markets', 'intl_cases', 'failures') if not ck[k]]
    t['status'] = 'QA_FAILED' if t['missing'] else ('BLOCKED' if not ck['intl_searched'] else 'HUMAN_REVIEW_REQUIRED')
    if t['status'] == 'BLOCKED': t['blocker'] = '國際市場搜尋待補（本輪 WebSearch 額度用盡）'
    tasks.append(t)
st = collections.Counter(t['status'] for t in tasks)
warn = collections.Counter(w for t in tasks for w in t['warnings'])
fail = collections.Counter(m for t in tasks for m in t['missing'])
chars = [t['page_chars'] for t in tasks if t.get('page_chars')]
prog = dict(generated_by='scripts/passive_income/v10/gen_tasks.py', candidates=len(cands), articles=len(entries), researched_modes=sum(1 for c in cands if c['entry']),
            methodology_articles=len(set(entries) - {c['entry'] for c in cands if c['entry']}), status=dict(st), hard_failures=dict(fail), warnings=dict(warn),
            reviewed_by_simon=0, page_chars=dict(min=min(chars), median=sorted(chars)[len(chars)//2], max=max(chars), measured=len(chars)) if chars else '未測（尚未建置）',
            global_cases=len(G['items']), modes_intl_pending=sum(1 for v in slog.values() if v.get('pending')))
DOCS.mkdir(parents=True, exist_ok=True)
json.dump(dict(statuses=['PENDING', 'RUNNING', 'RESEARCHED', 'IMPLEMENTED', 'QA_PENDING', 'QA_FAILED', 'VERIFIED', 'BLOCKED', 'HUMAN_REVIEW_REQUIRED', 'RELEASE_READY'], tasks=tasks), open(DOCS / 'MASTER_TASKS.json', 'w'), ensure_ascii=False, indent=1)
json.dump(prog, open(DOCS / 'PROGRESS.json', 'w'), ensure_ascii=False, indent=1)
json.dump(prog, open(D / 'progress.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(prog, ensure_ascii=False, indent=1))
