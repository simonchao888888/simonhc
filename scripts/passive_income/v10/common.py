"""V10 共用：路徑與資料載入。所有狀態都由資料與確定性檢查算出，不手填。"""
import json, pathlib, re, html as H
ROOT = pathlib.Path(__file__).resolve().parents[3]
D = ROOT / 'src/data/passive_income'
DOCS = ROOT / 'docs/passive-income'
DIST = pathlib.Path('/home/claude/build/dist/passive-income')
if not DIST.exists(): DIST = ROOT / 'dist' / 'passive-income'  # 沒有舊的建置目錄時，讀 repo 內的 dist
def load(n): return json.load(open(D / n, encoding='utf-8'))
def page_text(slug):
    """研究頁正文字數（去標籤、去 script/style、去導覽）。沒有建置產物時回傳 None（記為未測）。"""
    p = DIST / slug / 'index.html'
    if not p.exists(): return None
    s = p.read_text(encoding='utf-8')
    m = re.search(r'<main[^>]*>(.*)</main>', s, re.S); s = m.group(1) if m else s
    s = re.sub(r'<(script|style|nav|svg)[^>]*>.*?</\1>', ' ', s, flags=re.S)
    s = H.unescape(re.sub(r'<[^>]+>', ' ', s))
    return len(re.sub(r'\s+', '', s))
