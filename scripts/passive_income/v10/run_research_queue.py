"""領取下一批研究任務（5–10 個）。不呼叫任何付費 API、不在背景常駐：只列出批次並把狀態標成 RUNNING，交給研究代理人。
用法：python3 run_research_queue.py [--batch 8] [--status BLOCKED,QA_FAILED,PENDING] [--claim agent_05]
"""
import argparse, json
from common import DOCS
ap = argparse.ArgumentParser(); ap.add_argument('--batch', type=int, default=8); ap.add_argument('--status', default='PENDING,QA_FAILED,BLOCKED'); ap.add_argument('--claim')
a = ap.parse_args(); a.batch = max(5, min(10, a.batch))
M = json.load(open(DOCS / 'MASTER_TASKS.json')); want = a.status.split(',')
pick = [t for t in M['tasks'] if t['status'] in want and t.get('attempts', 0) < t.get('max_retries', 3)][:a.batch]
for t in pick:
    print(f"{t['task_id']:34s} {t['status']:22s} 缺：{','.join(t.get('missing', []) + t.get('warnings', []))}")
    if a.claim: t['status'] = 'RUNNING'; t['owner'] = a.claim; t['attempts'] = t.get('attempts', 0) + 1
if a.claim:
    json.dump(M, open(DOCS / 'MASTER_TASKS.json', 'w'), ensure_ascii=False, indent=1); print(f'已由 {a.claim} 領取 {len(pick)} 個；重新執行 gen_tasks.py 會依資料重算狀態。')
over = [t['task_id'] for t in M['tasks'] if t.get('attempts', 0) >= t.get('max_retries', 3)]
if over: print('已達重試上限，請寫入 BLOCKERS.md：', ', '.join(over))
