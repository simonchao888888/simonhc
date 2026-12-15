"""SIMON HC 研究週報：從各品牌資料庫自動組出一期內容（草稿）。
規則：每一則都來自既有資料檔並附連結或來源；查不到就不放（不補、不估）；不做市場預測、不推薦金融商品。
資料來源：
  房地產   src/content/weekly/*.md（新竹房市週報，實價登錄自動整理）＋ src/data/news_feed.json（新聞標題連原文）
  融資知識 finance-lab/src/data/instruments.json（每週輪替一種）＋ indicators.json（央行重貼現率、房貸利率）
  被動收入 src/data/passive_income/entries.json（每週輪替、只取附來源事實）
  凶宅資料 public/risk-map/data/aggregates.json、manifest.json
用法：python3 scripts/newsletter/build_issue.py [YYYY-MM-DD 寄送日] → src/data/hc_weekly/latest.json 與 issues/<日期>.json
"""
import json, re, sys, datetime, hashlib, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
J = lambda p: json.load(open(ROOT / p, encoding='utf-8'))
today = datetime.date.today()
send = datetime.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else today + datetime.timedelta(days=(5 - today.weekday()) % 7 or 7)  # 下一個週六
wk = '%d-W%02d' % send.isocalendar()[:2]
rot = lambda items, key: sorted(items, key=lambda x: hashlib.sha256((wk + key(x)).encode()).hexdigest())
U = lambda url, c: url + ('&' if '?' in url else '?') + f'utm_source=newsletter&utm_medium=email&utm_campaign=hc-weekly-{send.isoformat()}-{c}'

# 房地產：最新一期新竹房市週報＋本週新聞
wfiles = sorted((ROOT / 'src/content/weekly').glob('*.md'))
wmd = wfiles[-1].read_text(encoding='utf-8'); wid = wfiles[-1].stem
fm = dict(re.findall(r'^(\w+):\s*(.*)$', wmd.split('---')[1], re.M))
highlights = json.loads(fm.get('highlights', '[]'))
feed = J('src/data/news_feed.json')
cut = (send - datetime.timedelta(days=8)).isoformat()
news = [n for n in feed['items'] if n.get('date', '') >= cut]
news.sort(key=lambda n: (n.get('date', ''), n.get('time', '')), reverse=True)  # 最新在前
hs = [n for n in news if n.get('scope') == 'hsinchu'][:3] + [n for n in news if n.get('scope') != 'hsinchu'][:2]
realestate = dict(
    title='房地產：新竹房市與全台新聞',
    lead=fm.get('description', '').strip('"'),
    points=[h for h in highlights[1:5] if h.rstrip('。') not in fm.get('description', '')][:3],
    news=[dict(title=n['title'], source=n['source'], date=n['date'], url=n['link']) for n in hs],
    more=dict(label=f'看完整新竹房市週報（{wid}）', url=U(f'https://simonhc.com/weekly/{wid}/', 're')),
    source='內政部實價登錄（新竹房產情報站自動整理）；新聞僅列標題並連到原文')

# 融資知識：本週一種融資方式＋相關利率
inst = J('finance-lab/src/data/instruments.json')['items']
legal = [i for i in inst if '合法' in str(i.get('legal_status', '')) and i.get('summary')]
pick = rot(legal, lambda i: i['instrument_id'])[0]
ind = {i['id']: i for i in J('finance-lab/src/data/indicators.json')['items']}
def rate(k, label):
    i = ind.get(k)
    if not i or i.get('value') is None: return None
    v = i['value']; v = f'{v[0]}%–{v[1]}%' if isinstance(v, list) else f'{v}%'
    when = f"自 {i.get('period')} 起適用" if k == 'tw_rediscount' else f"{i.get('period')} 資料"
    return dict(label=label, value=v, period=i.get('period'), when=when, origin=i.get('origin'), url=i.get('page'))
rates = [r for r in (rate('tw_rediscount', '央行重貼現率'), rate('tw_mortgage_rate', '五大銀行新承做房貸利率')) if r]
financing = dict(
    title='融資知識：本週認識一種資金來源',
    name=pick['name_zh_tw'], summary=pick['summary'],
    facts=[f"契約類型：{pick.get('contract_type', '—')}", f"利息怎麼算：{pick.get('interest_calculation', '—')}", f"還款方式：{pick.get('repayment_structure', '—')}", f"主管機關：{pick.get('regulator', '—')}"],
    url=U(f"https://finance.simonhc.com/instruments/{pick['instrument_id']}/", 'fin'),
    rates=rates, reminder='借來的錢是負債，不是收入；先算總成本與最壞情況再決定。',
    source='Simon 金融知識研究所（融資方式資料庫）；利率取自官方公布資料')

# 被動收入研究：每週輪替 2 篇，只用附來源的事實
E = J('src/data/passive_income/entries.json'); S = {s['id']: s for s in J('src/data/passive_income/sources.json')}
T = {t['entry']: t for t in J('docs/passive-income/MASTER_TASKS.json')['tasks'] if t.get('entry')}
ok = [e for e in E if T.get(e['id'], {}).get('status') in ('HUMAN_REVIEW_REQUIRED', 'BLOCKED') and any(f.get('src') in S for f in e.get('facts', []))]
pi_items = []
for e in rot(ok, lambda e: e['id'])[:2]:
    f = next(f for f in e['facts'] if f.get('src') in S)
    pi_items.append(dict(name=e['name'], summary=e['summary'], fact=f"{f['k']}：{f['v']}", fact_source=f"{S[f['src']]['title']}（{f['date']}）", risk=(e.get('cons') or ['—'])[0], url=U(f"https://simonhc.com/passive-income/{e['id']}/", 'pi')))
passive = dict(title='被動收入研究：收入與風險一起看', items=pi_items, source='Simon 被動收入研究所（研究初稿，待 Simon 審核）')

# 凶宅資料
agg = J('public/risk-map/data/aggregates.json')['totals']; man = J('public/risk-map/data/manifest.json')
riskmap = dict(title='凶宅資料更新', text=f"資料庫目前收錄 {agg['events']:,} 筆特殊事件紀錄，涵蓋 {agg['counties_with_events']} 個縣市、{agg['districts_with_events']} 個鄉鎮市區；資料截至 {man.get('data_as_of')}。",
               tip='租屋、買房前，可以先用路名查詢附近是否有紀錄；資料僅供參考，仍應向屋主、仲介或管委會查證。', url=U('https://simonhc.com/risk-map/', 'risk'), source='台灣凶宅資料研究所（官方公告、新聞與登記資料整理）')

TOOLS = [('免費資產現金流健檢', '60 秒算出你的現金流目標需要多少收益率', 'https://simonhc.com/passive-income/checkup/'),
         ('房東及閒置資產活化健檢', '空屋、店面、車位每年少賺多少', 'https://simonhc.com/passive-income/landlord/'),
         ('財務自由倒數計算機', '多少資產、還要幾年', 'https://simonhc.com/passive-income/fire/'),
         ('房貸月付金試算', '成數、年限、寬限期一次算', 'https://finance.simonhc.com/tools/mortgage/')]
t = TOOLS[send.isocalendar()[1] % len(TOOLS)]
tool = dict(title='本週實用工具', name=t[0], desc=t[1], url=U(t[2], 'tool'))

issue = dict(
    brand='SIMON HC 研究週報', issue_date=send.isoformat(), week=wk, status='草稿・尚未寄出（寄信服務開通並通過測試後才會寄送）',
    headline=f"本週重點：{(highlights[1] if len(highlights) > 1 else realestate['lead']).rstrip('。')}；融資知識認識「{pick['name_zh_tw']}」",
    sections=dict(realestate=realestate, financing=financing, passive=passive, riskmap=riskmap, tool=tool),
    simon_view=None,  # Simon 觀點：由 Simon 親自填寫；未填寫則不顯示
    order_default=['realestate', 'financing', 'passive', 'riskmap', 'tool'],
    interest_map={'real-estate': 'realestate', 'hsinchu': 'realestate', 'activation': 'passive', 'financing': 'financing', 'stocks-etf': 'financing', 'bonds': 'financing', 'fcn': 'passive', 'retirement': 'passive', 'equipment': 'passive', 'digital': 'passive', 'business-ai': 'passive', 'risk-map': 'riskmap'},
    disclaimer='本週報為一般研究與教育資訊，不是投資、稅務或法律建議；不推薦或銷售任何金融商品，不保證任何收益。房市新聞僅列標題並連到原文。',
    generated_at=datetime.datetime.now().isoformat(timespec='minutes'))
out = ROOT / 'src/data/hc_weekly'; (out / 'issues').mkdir(parents=True, exist_ok=True)
json.dump(issue, open(out / 'issues' / f'{send.isoformat()}.json', 'w'), ensure_ascii=False, indent=1)
json.dump(issue, open(out / 'latest.json', 'w'), ensure_ascii=False, indent=1)
(ROOT / 'public/data').mkdir(parents=True, exist_ok=True)
json.dump(issue, open(ROOT / 'public/data/hc-weekly-latest.json', 'w'), ensure_ascii=False)  # 寄信 Worker 讀這份
print('issue', send, '| 房產新聞', len(hs), '| 融資', pick['name_zh_tw'], '| 利率', len(rates), '| 被動收入', [p['name'] for p in pi_items])
