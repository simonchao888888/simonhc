"""每週社群內容草稿包（不發布）：7 篇 FB 貼文、5 支 30–60 秒短影音腳本、3 張研究圖卡規格、1 封週報草稿、1 篇 Simon 個人品牌長文大綱。
規則：只用研究頁中「附來源」的事實；收入與風險並列；每則附研究頁網址＋UTM；不虛構爭議、案例或收益率；不自動發布到任何平台。
輪替：依 ISO 週次從研究頁中挑選（可重現，同一週結果固定）。
用法：python3 scripts/passive_income/v12/weekly_content.py [YYYY-Www] → docs/passive-income/content/<週>.json 與 .md
"""
import json, sys, datetime, pathlib, hashlib
ROOT = pathlib.Path(__file__).resolve().parents[3]
D = ROOT / 'src/data/passive_income'
E = json.load(open(D / 'entries.json')); S = {s['id']: s for s in json.load(open(D / 'sources.json'))}
TASKS = {t['entry']: t for t in json.load(open(ROOT / 'docs/passive-income/MASTER_TASKS.json'))['tasks'] if t.get('entry')}
wk = sys.argv[1] if len(sys.argv) > 1 else '%d-W%02d' % datetime.date.today().isocalendar()[:2]
ok = [e for e in E if TASKS.get(e['id'], {}).get('status') in ('HUMAN_REVIEW_REQUIRED', 'BLOCKED') and any(f.get('src') in S for f in e.get('facts', []))]
ok.sort(key=lambda e: hashlib.sha256((wk + e['id']).encode()).hexdigest())
def URL(e, ch, c):
    med = 'social' if ch in ('facebook', 'instagram', 'youtube') else 'email'
    return f"https://simonhc.com/passive-income/{e['id']}/?utm_source={ch}&utm_medium={med}&utm_campaign=pi-{wk.lower()}-{c}"
def facts(e, n=2): return [f for f in e['facts'] if f.get('src') in S][:n]
def ftxt(f): return f"{f['k']}：{f['v']}（{S[f['src']]['title'][:28]}，{f['date']}）"
def first(e, k, d='—'): return (e.get(k) or [d])[0]
pick = ok[:16]
fb = [dict(no=i + 1, entry=e['id'], hook=f"{e['name']}，真的是被動收入嗎？" if i % 2 == 0 else f"{e['name']}：先算風險，再看收益",
           body='\n'.join([e['summary'], '', '查得到的數字：'] + ['・' + ftxt(f) for f in facts(e)] + ['', f"收入面：{first(e, 'pros')}", f"風險面：{first(e, 'cons')}", f"實用結論：{first(e, 'steps', '先看完整研究再決定')}"]),
           cta=URL(e, 'facebook', f'fb{i + 1}'), note='研究初稿，非投資建議') for i, e in enumerate(pick[:7])]
vids = []
for i, e in enumerate(pick[7:12]):
    f1 = facts(e, 1)
    vids.append(dict(no=i + 1, entry=e['id'], length_sec=45, hook=f"{e['name']}，大家只說賺多少，沒人講這件事", scenes=[
        dict(t='0–5 秒', line=f"{e['name']}，真的能每月穩定收錢嗎？"), dict(t='5–20 秒', line=ftxt(f1[0]) if f1 else '公開數據不足，本站標示待查證'),
        dict(t='20–35 秒', line=f"但要注意：{first(e, 'failures', first(e, 'cons'))}"), dict(t='35–45 秒', line='完整成本、稅與本金風險，看 Simon 被動收入研究所，連結在留言。')],
        cta=URL(e, 'youtube', f'v{i + 1}')))
def row(e, k):
    p, c = e.get('pros') or [], e.get('cons') or []
    return [p[k] if k < len(p) else '—', c[k] if k < len(c) else '—']
cards = [dict(no=i + 1, entry=e['id'], size='1080x1350', title=e['name'], left='收入', right='風險', rows=[row(e, k) for k in range(3)],
              footer=f"資料：{S[facts(e, 1)[0]['src']]['title'][:30]}" if facts(e, 1) else '資料待查證', cta=URL(e, 'instagram', f'c{i + 1}')) for i, e in enumerate(pick[12:15])]
nl = dict(subject=f"本週研究：{pick[0]['name']}、{pick[1]['name']}與{pick[2]['name']}", items=[dict(title=e['name'], summary=e['summary'][:100], url=URL(e, 'newsletter', 'weekly')) for e in pick[:5]],
          reminder='借款與質押拿到的是負債，不是收入；年化票息不是預期報酬。', status='草稿・待 Simon 審核・寄信服務通過實測前不寄送')
lf_e = pick[15] if len(pick) > 15 else pick[0]
lf = dict(title=f"我用『看懂價差，先算風險』看{lf_e['name']}", entry=lf_e['id'], outline=[
    '開場：Simon 2010 年開始投資不動產、2025 年起全職投資；用同一套方法看另一種資產（只寫經 Simon 確認的經驗，其餘標示為外部研究）',
    '研究頁的數字與來源（只引用研究頁事實，不另加數字）', '收入從哪裡來、成本與本金回收', '最壞情況與失敗模式', '我會怎麼評估（請 Simon 依自身經驗補寫）'],
    cta=URL(lf_e, 'facebook', 'long'), status='大綱・需 Simon 親自撰寫個人經驗段落')
pack = dict(week=wk, generated=datetime.date.today().isoformat(), rule='全部為草稿：不自動發布、不虛構案例或收益；每則只引用研究頁中附來源的事實。', facebook=fb, short_video=vids, cards=cards, newsletter=nl, longform=lf)
out = ROOT / 'docs/passive-income/content'; out.mkdir(parents=True, exist_ok=True)
json.dump(pack, open(out / f'{wk}.json', 'w'), ensure_ascii=False, indent=1)
md = [f'# 每週內容草稿包 {wk}（待 Simon 審核・不自動發布）']
md += ['## Facebook 貼文（7）'] + [f"### {x['no']}. {x['hook']}\n```\n{x['body']}\n\n{x['cta']}\n```" for x in fb]
md += ['## 短影音腳本（5）'] + [f"### {x['no']}. {x['hook']}（{x['length_sec']} 秒）\n" + '\n'.join(f"- {s['t']}：{s['line']}" for s in x['scenes']) + f"\n- 連結：{x['cta']}" for x in vids]
md += ['## 研究圖卡規格（3）'] + [f"### {x['no']}. {x['title']}（{x['size']}）\n" + '\n'.join(f"- 收入：{r[0]}｜風險：{r[1]}" for r in x['rows']) + f"\n- {x['footer']}\n- {x['cta']}" for x in cards]
md += ['## 研究週報草稿', f"主旨：{nl['subject']}", '\n'.join(f"- [{i['title']}]({i['url']})：{i['summary']}" for i in nl['items']), f"提醒：{nl['reminder']}", f"狀態：{nl['status']}"]
md += ['## Simon 個人品牌長文', f"### {lf['title']}", '\n'.join(f'{i + 1}. {o}' for i, o in enumerate(lf['outline'])), f"連結：{lf['cta']}"]
(out / f'{wk}.md').write_text('\n\n'.join(md), encoding='utf-8')
print(wk, len(fb), len(vids), len(cards))
