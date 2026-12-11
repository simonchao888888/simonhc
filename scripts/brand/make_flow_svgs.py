"""為金融與抽象權利類收入模式產生專屬「收入流程圖」SVG（自行設計，無第三方授權問題）。
輸出 public/pi-img/f-<id>.svg（1200×750）與 src/data/passive_income/flow_images.json。"""
import json, html, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT / 'scripts/brand'))
from flows import FLOWS
C = {c['id']: c for c in json.load(open(ROOT / 'src/data/passive_income/candidates.json'))}
DOM = {'deposits': 'finance', 'equities': 'finance', 'fixed-income': 'finance', 'lending': 'finance', 'special': 'finance', 'knowledge': 'digital', 'software': 'digital', 'traffic': 'digital', 'ip': 'digital', 'energy': 'energy', 'agri': 'energy', 'residential': 'property', 'commercial': 'property', 'land-space': 'property', 'space-ops': 'property'}
COL = {'finance': ('#0B1F33', '#1F4E79'), 'digital': ('#1B1838', '#3E3A73'), 'energy': ('#0F2A1A', '#2E6B3F'), 'property': ('#10302D', '#2E5E5A')}
out = {}
def box(x, label, sub, fill):
    return (f'<rect x="{x}" y="300" width="300" height="170" rx="18" fill="{fill}" stroke="#C9A96E" stroke-width="2"/>'
            f'<text x="{x+150}" y="352" text-anchor="middle" font-size="22" fill="#C9A96E" letter-spacing="4">{sub}</text>'
            f'<text x="{x+150}" y="405" text-anchor="middle" font-size="{30 if len(label) <= 9 else 25 if len(label) <= 11 else 20}" font-weight="700" fill="#fff">{html.escape(label)}</text>')
for cid, (a, b, c, risk) in FLOWS.items():
    cand = C[cid]; d = DOM.get(cand['cat20'], 'finance'); bg, mid = COL[d]
    arrow = lambda x: f'<path d="M{x} 385 h44" stroke="#C9A96E" stroke-width="4" fill="none"/><path d="M{x+44} 373 l16 12 l-16 12 z" fill="#C9A96E"/>'
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 750" role="img" aria-label="{html.escape(cand["name"])}收入流程圖">'
           f'<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{bg}"/><stop offset="1" stop-color="{mid}"/></linearGradient></defs>'
           f'<rect width="1200" height="750" fill="url(#g)"/><g font-family="Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif">'
           f'<text x="90" y="140" font-size="22" fill="#C9A96E" letter-spacing="6">收入流程圖</text>'
           f'<text x="90" y="205" font-size="{54 if len(cand["name"]) <= 12 else 42}" font-weight="800" fill="#fff">{html.escape(cand["name"])}</text>'
           + box(90, a, '投　入', 'rgba(255,255,255,.06)') + arrow(400) + box(460, b, '運　作', 'rgba(255,255,255,.10)') + arrow(770) + box(830, c, '收　入', 'rgba(201,169,110,.22)')
           + f'<text x="90" y="590" font-size="24" fill="#E9E4D8">主要風險：{html.escape(risk)}</text>'
           f'<text x="90" y="680" font-size="18" fill="#A9B4BF">SIMON HC・Simon 被動收入研究所｜本站自製示意圖</text></g></svg>')
    (ROOT / 'public/pi-img' / f'f-{cid}.svg').write_text(svg)
    out[cid] = dict(file=f'/pi-img/f-{cid}.svg', subject=f'{cand["name"]}收入流程圖：{a}→{b}→{c}', license='本站自製', w=1200, h=750)
(ROOT / 'src/data/passive_income/flow_images.json').write_text(json.dumps(out, ensure_ascii=False, indent=1))
print(len(out))
