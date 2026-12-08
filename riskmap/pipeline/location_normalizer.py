"""地名正規化：臺→台、舊行政區名、缺字尾、門牌與巷弄移除（只保留到路段）。"""
import re
from .common import tw
ALIAS = {('彰化縣','員林鎮'):'員林市', ('苗栗縣','頭份鎮'):'頭份市', ('基隆市','中山'):'中山區', ('基隆市','仁愛'):'仁愛區',
         ('基隆市','信義'):'信義區', ('基隆市','中正'):'中正區', ('基隆市','安樂'):'安樂區', ('基隆市','暖暖'):'暖暖區', ('基隆市','七堵'):'七堵區'}
def district(city, dist, towns):
    city, dist = tw(city), tw(dist)
    dist = ALIAS.get((city, dist), dist)
    rec = towns.get((city, dist))
    return rec  # None = 無法對應（例如原始資料寫「屏東縣」、或報導寫「信義區或大安區」）
NUM_LANE = re.compile(r'(\d+|[一二三四五六七八九十]+)(巷|弄).*$')
def road(s):
    s = tw((s or '').strip())
    if re.fullmatch(r'[-－?]*', s): return ''
    s = re.sub(r'\d+號.*$', '', s)
    if re.search(r'(路|街|大道)(\d+|[一二三四五六七八九十]+段)?(\d+|[一二三四五六七八九十]+)(巷|弄)', s): s = NUM_LANE.sub('', s)
    return s.strip()
