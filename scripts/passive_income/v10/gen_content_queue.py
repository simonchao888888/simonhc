"""內容佇列：30 個高價值主題的 FB 貼文、短影音腳本、電子報摘要草稿。只產生草稿，不發布、不寄送、不建立訂閱名單。
內容只用研究頁中已附來源的事實；每則草稿都標「待 Simon 審核」。
用法：python3 gen_content_queue.py → docs/passive-income/CONTENT_QUEUE.json 與 .md
"""
import json
from common import DOCS, load
E = {e['id']: e for e in load('entries.json')}; S = {s['id']: s for s in load('sources.json')}
T = json.load(open(DOCS / 'MASTER_TASKS.json'))['tasks']
first = ['fixed-coupon-note', 'dual-currency-investment', 'principal-protected-note', 'cash-secured-put', 'covered-call', 'stock-lending', 'high-dividend-etf', 'twd-deposit', 'whole-unit-rental', 'parking-space']
rest = [t['entry'] for t in sorted(T, key=lambda t: -(t.get('evidence_count') or 0)) if t['status'] in ('HUMAN_REVIEW_REQUIRED', 'BLOCKED') and t['entry'] not in first]
pick = (first + rest)[:30]
Q = []
for i, eid in enumerate(pick, 1):
    e = E[eid]; f = [x for x in e['facts'] if x.get('src') in S][:2]
    fact_lines = [f"{x['k']}：{x['v']}（{S[x['src']]['title'][:30]}，{x['date']}）" for x in f]
    risk = e['cons'][0] if e['cons'] else ''; fail = e['failures'][0] if e['failures'] else ''
    url = f"https://simonhc.com/passive-income/{eid}/" if eid != 'fixed-coupon-note' else 'https://simonhc.com/passive-income/fcn/'
    Q.append(dict(no=i, entry=eid, topic=e['name'], status='DRAFT・待 Simon 審核・未發布',
        fb=f"【{e['name']}，先算風險再看收益】\n{e['summary']}\n\n查到的數字：\n" + '\n'.join('・' + x for x in fact_lines) + f"\n\n最常見的失敗：{fail}\n最大的風險：{risk}\n\n看懂價差，先算風險。完整研究與來源：{url}\n（研究初稿，不是投資建議）",
        short_video=dict(hook=f"{e['name']}真的是被動收入嗎？", beats=[e['summary'][:60], (fact_lines[0] if fact_lines else '數字待查證'), f'風險：{risk}', f'失敗案例：{fail}', '完整試算在 Simon 被動收入研究所'], length_sec=60),
        newsletter=f"{e['name']}：{e['summary'][:90]}… 重點數字 {len(f)} 項、附來源。{url}",
        sources=[S[x['src']]['url'] for x in f]))
json.dump(dict(note='草稿只供 Simon 審核，系統不會自動發布或寄送；電子報目前沒有寄送紀錄、沒有訂閱名單。', items=Q), open(DOCS / 'CONTENT_QUEUE.json', 'w'), ensure_ascii=False, indent=1)
md = ['# 內容佇列（30 則草稿・待 Simon 審核・未發布）\n', '> 系統不會自動發布或寄送。每則只引用研究頁中已附來源的事實。\n']
for q in Q:
    md += [f"\n## {q['no']}. {q['topic']}\n", '**FB 貼文草稿**\n', '```', q['fb'], '```', f"**短影音（{q['short_video']['length_sec']} 秒）**：開場「{q['short_video']['hook']}」→ " + ' → '.join(q['short_video']['beats']), f"\n**電子報摘要**：{q['newsletter']}"]
(DOCS / 'CONTENT_QUEUE.md').write_text('\n'.join(md), encoding='utf-8'); print(len(Q), '則草稿')
