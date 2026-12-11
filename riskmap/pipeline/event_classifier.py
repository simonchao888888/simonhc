"""事件類型、建物用途、空間類型、住宅關聯性分類。只依原始資料文字判斷，判斷不了就標 unknown，不推測。"""
import re
TYPE_LABEL = {'fire':'致死火災','co':'一氧化碳中毒','gas':'瓦斯氣爆','homicide':'刑事命案','suicide':'自殺相關','other':'其他非自然死亡','disclosed':'交易揭露的非自然死亡'}
def official_type(cause):
    if '自殺' in cause or '自焚' in cause: return 'suicide'
    if '一氧化碳' in cause: return 'co'
    if '氣爆' in cause: return 'gas'
    return 'fire'
def news_type(e):
    t = e.get('type') or ''
    if '氣爆' in e.get('kind',''): return 'gas'
    if t == '刑案': return 'homicide'
    if t == '自殺': return 'suicide'   # 業主 2026-12-11：自殺相關案件納入凶宅範疇；不記錄、不顯示方式
    if '一氧化碳' in t or '一氧化碳' in e.get('kind',''): return 'co'
    if '火' in t or '火' in e.get('kind',''): return 'fire'
    return 'other'
# 消防署公告「類型」或新聞「事件類別」文字 → 建物用途
def building_from_text(s):
    s = s or ''
    if re.search(r'戶外|門前|路邊|騎樓', s): return 'outdoor', 'outdoor'
    if re.search(r'附近', s): return 'unknown', 'nearby'
    if re.search(r'旅館|摩鐵|汽車旅館', s): return 'non_residential', 'non_residential'
    if re.search(r'店面兼住家|店面|透天.*行|住商', s) and re.search(r'住|家', s): return 'mixed', 'unknown'
    if re.search(r'樓梯間|公共', s): return 'residential', 'common_area'
    if re.search(r'工廠|診所|宮廟|餐飲|倉庫|店面|動物醫院|職業災害|工安', s): return 'non_residential', 'non_residential'
    if re.search(r'住宅|公寓|透天|大樓|民宅|住家|套房|出租|租屋|鐵皮屋|住處', s): return 'residential', 'unknown'
    return 'unknown', 'unknown'
def relevance(building, space, cause=''):
    if cause == '燃燒雜草' or building == 'outdoor': return 'not_residential'
    if building == 'residential': return 'confirmed'
    if building == 'mixed': return 'likely'
    if building == 'non_residential': return 'not_residential'
    return 'unknown'
