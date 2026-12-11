"""查證等級檢查。A：官方原始紀錄。B：兩個以上「獨立」來源（同一家媒體或轉載同一新聞稿只算一個）。
C：單一可信來源。D：來源不足或矛盾，不公開。檢查不通過者降級或送審核佇列。"""
import re
def publisher_key(p):
    p = re.sub(r'（.*?）|\(.*?\)', '', p or '').strip()
    p = re.sub(r'^(經|via)', '', p)
    alias = {'聯合報':'聯合', '聯合新聞網':'聯合', '經濟日報':'聯合', '中國時報':'中時', '中時新聞網':'中時', '工商時報':'中時',
             '自由時報':'自由', '自由時報電子報':'自由', 'Taipei Times':'自由', '公視新聞網':'公視', '公共電視':'公視', 'Yahoo奇摩新聞':'Yahoo', 'ETtoday':'ETtoday', 'ETtoday新聞雲':'ETtoday'}
    return alias.get(p, p)
# 轉載平台與入口網站：內容多為其他媒體或通訊社稿件，不算獨立來源
AGGREGATORS = {'Yahoo', 'Yahoo奇摩新聞', 'PChome 新聞', 'PChome新聞', 'MSN', 'LINE TODAY', '台灣英文新聞', '新浪新聞',
               '台灣凶宅網'}   # 民間凶宅網站只當線索，不算查證來源
def independent_count(sources):
    """獨立媒體家數：同集團算一家；轉載平台與民間線索網站不計。"""
    return len({publisher_key(s['publisher']) for s in sources if s['kind'] == 'news' and publisher_key(s['publisher']) not in AGGREGATORS})
def verify(e):
    notes = []
    official = any(s['kind'].startswith('official') for s in e['sources'])
    if e['verification_level'] == 'A' and not official:
        e['verification_level'] = 'B'; notes.append('沒有官方來源，A 降為 B')
    if e['verification_level'] == 'B' and not official and independent_count(e['sources']) < 2:
        e['verification_level'] = 'C'; notes.append('獨立新聞來源不足 2 家，B 降為 C')
        if e['location_precision'] in ('road', 'landmark'):
            e['location_precision'] = 'city'; e['public_location_label'] = e['city_name']; e['road'] = None
            e['district_name'] = e['district_code'] = None
    if not e['sources']:
        e['verification_level'] = 'D'; e['publication_status'] = 'review'; notes.append('沒有來源')
    return notes
