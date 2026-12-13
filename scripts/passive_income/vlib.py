"""V9（2026-12-11 起）：把原本只有 L1 一句話的 171 種候選模式，逐一補成完整研究頁（L2 研究初稿）。
每筆的事實都附來源與日期；查不到公開數字者寫「未揭露」並說明查過什麼，不用 0、不編造。
seed＝對應 taxonomy.SEEDS 的中文名稱，build_data 會用它把候選模式連到研究頁。"""
V9 = "2026-12-11"
CAT_OF = {**{k: 'finance' for k in ('deposits', 'equities', 'fixed-income', 'lending', 'special')},
          **{k: 'realestate' for k in ('residential', 'commercial', 'land-space', 'space-ops')},
          **{k: 'business' for k in ('vehicles', 'industrial', 'pro-gear', 'consumer-rental', 'self-service', 'energy', 'agri')},
          **{k: 'digital' for k in ('knowledge', 'software', 'ip', 'traffic')}}
REQ = ('id', 'seed', 'name', 'en', 'cat20', 'summary', 'how', 'income', 'tw', 'minCapital', 'typicalCapital', 'setupHours', 'monthlyHours',
       'skill', 'fixedCosts', 'variableCosts', 'tax', 'law', 'financing', 'capexReserve', 'pros', 'cons', 'failures', 'principalRisk',
       'liquidity', 'passivity', 'rciCapital', 'rciSystem', 'recessionRisk', 'scaleCost', 'steps', 'facts', 'sources', 'credibility', 'faq', 'drawdown')
NEW = []

def R(**k):
    miss = [x for x in REQ if x not in k]
    assert not miss, (k.get('id'), miss)
    k['cat'] = CAT_OF[k['cat20']]
    k.setdefault('cases', []); k.setdefault('scenario', None); k.setdefault('stress', None)
    for f in k['facts']: f.setdefault('date', V9)
    k.setdefault('updated', V9)
    assert k['stress'], (k['id'], '需要壓力測試情境')
    NEW.append(k)

def F(k, v, src, date=V9): return dict(k=k, v=v, src=src, date=date)
def cap(v, note): return dict(v=v, note=note)

