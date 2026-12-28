"""網路連接器（在 Mac mini 上執行；雲端預覽環境沒有對外網路）。
共通機制：逾時、指數退避重試、速率限制、每個來源各自失敗不影響其他來源。"""
import re, time, csv, io, json, urllib.request, urllib.error
# 誠實標示身分的爬蟲 UA（業界慣用格式：compatible; 名稱/版本; +說明網址），不偽裝成瀏覽器
UA = {'User-Agent': 'Mozilla/5.0 (compatible; simonhc-riskmap/2.0; +https://simonhc.com/risk-map/methodology/)'}
def _curl(url, timeout):
    """macOS 內建 curl 使用系統憑證庫；Python 憑證設定不完整時當備援。"""
    import shutil, subprocess
    if not shutil.which('curl'): return None
    r = subprocess.run(['curl', '-fsSL', '--max-time', str(timeout), '-A', UA['User-Agent'], url], capture_output=True)
    return r.stdout if r.returncode == 0 else None
def http_get(url, timeout=20, retries=3, min_interval=0.5, _last=[0.0]):
    wait = max(0.0, min_interval - (time.time() - _last[0]))
    if wait: time.sleep(wait)
    for i in range(retries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                _last[0] = time.time(); return r.read()
        except Exception as e:           # 憑證、逾時、連線中斷、讀取不完整等，一律改用 curl 再試
            body = _curl(url, timeout)
            if body: _last[0] = time.time(); return body
            if i == retries - 1: raise
            time.sleep(2 ** i)            # 1, 2 秒退避
# ---------- 消防署災情訊息 ----------
import os
NOTICE_LIST = os.environ.get('RISKMAP_NOTICE_LIST', 'https://www.nfa.gov.tw/cht/index.php?code=list&ids=22&page={}')
ROW = re.compile(r'<tr>\s*<td><a href="[^"]*article_id=(\d+)"[^>]*>([^<]+)</a></td>[\s\S]*?(\d{3})-(\d\d)-(\d\d)')
def parse_notice_list(html):
    return [dict(id=int(m[1]), title=m[2].replace('\u200b', '').strip(), published=f'{int(m[3]) + 1911}-{m[4]}-{m[5]}') for m in ROW.finditer(html)]
DEATH = re.compile(r'死亡|焦屍|身亡|罹難|不治|殉職'); NO_DEATH = re.compile(r'無死亡|無人死亡|無傷亡')
BUILDING = re.compile(r'^【[^】]*(住宅|店面|診所|宮廟|工廠|餐飲|公寓|大樓|一氧化碳|CO中毒|氣爆|旅館|宿舍)')
# 業主 2026-12-11 起自殺相關事件納入（類型標「自殺相關」）；標題裡的方式用語在 row 內改寫成「自殺」
SUICIDE = re.compile(r'自殺|自焚|燒炭')
HEAD = re.compile(r'^(?:(\d+)[月日])?(\d+)日(?:\d\d:\d\d)?(.{2}[縣市])(.{1,3}?[區鄉鎮市])(.*?)(?:「|某|住宅|火災|店面|宮廟|工廠|餐飲|診所|氣爆|一氧化碳|CO)')
def notice_to_row(n):
    """回傳 (row, needs_review) 或 None。row 格式同 nfa_official_rows：[年,縣市,區,路,月日,類型,死亡,'',公告編號]"""
    t = n['title']
    if not DEATH.search(t) or NO_DEATH.search(t) or not BUILDING.search(t): return None
    cat = re.match(r'^【([^】]+)】', t)[1]
    body = (re.match(r'^【[^】]+】【([^】]+)】', t) or [None, ''])[1]
    m = HEAD.match(body)
    y, mo, d = map(int, n['published'].split('-'))
    day = int(m[2]) if m else d
    if m and m[1]: mo = int(m[1])
    elif day > d:
        mo -= 1
        if mo == 0: mo, y = 12, y - 1
    road = (m[5] if m else '')
    road = re.sub(r'\d+號.*', '', road); road = re.sub(r'(\d+|[一二三四五六七八九十]+)(巷|弄).*$', '', road)
    clean = re.sub(r'[(（]\d+歲[)）]', '', body); dead = 0
    for mm in re.finditer(r'(?<!\d)(\d+)(?![\d歲])\s*(?:人|男|女|名)?[^，、；(（\d]{0,12}?(?:死亡|身亡|殉職|焦屍)', clean): dead += int(mm[1])
    review = (not m) or dead == 0 or bool(re.search(r'區|生機', road))
    if SUICIDE.search(t): cat = '自殺'
    row = [y, (m[3] if m else '').replace('臺', '台'), m[4] if m else '', road, f'{mo:02d}{day:02d}', cat, dead or None, '', n['id']]
    return row, review
# ---------- 消防署火災開放資料 ----------
DATASET_API = os.environ.get('RISKMAP_DATASET_API', 'https://data.gov.tw/api/v2/rest/dataset/13764')
def opendata_resources():
    d = json.loads(http_get(DATASET_API))
    return [(r.get('resourceDescription'), r.get('resourceDownloadUrl')) for r in d['result']['distribution']]
def parse_fire_csv(text):
    """回傳 [年,縣市,區,路,月日,起火原因,死亡,案件編號]，只留死亡 ≥1；起火原因為自殺／自焚者統一寫「自殺」。"""
    sep = '\t' if '\t' in text.split('\n', 1)[0] else ','
    rows = []
    for c in csv.reader(io.StringIO(text), delimiter=sep):
        if len(c) < 9 or not c[7].strip().isdigit() or int(c[7]) < 1: continue
        if re.search(r'自殺|自焚', c[6]): c[6] = '自殺'
        m = re.match(r'^[A-Za-z]+(\d\d)', c[3].strip()); y = 2000 + int(m[1]) if m else None
        t = c[4].strip(); mm = re.match(r'^\d+-(\d\d)-(\d\d)', t) or re.match(r'^(\d\d):(\d\d)', t)
        rows.append([y, c[0].strip().replace('臺', '台'), c[1].strip(), c[2].strip(), (mm[1] + mm[2]) if mm else '', c[6].strip(), int(c[7]), c[3].strip()])
    return rows
