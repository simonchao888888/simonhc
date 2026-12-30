"""更正紀錄、作業紀錄與來源標題的公開版（最小揭露）。python3 -m pipeline.v4_build <輸出> --registry road（V8）時使用；原始紀錄（data/corrections_log.json、data/ops_runs.json）不變。
為什麼：原始紀錄是查證過程的工作筆記，寫了哪家報導怎麼描述當事人、債務、親屬關係、年齡、樓層，也寫了還沒有收錄的線索。
這些不需要公開；公開的部分只留「哪一天、哪一筆、改了哪些欄位」，撤下的才寫原因類別。"""
import re
# 新聞來源的標題一律用中性寫法（媒體：地點＋類型）。每日排程收的新聞本來就這樣寫，這裡處理早期照抄原標題的三百多則：
# 原標題常有血腥字眼、年齡、樓層或對當事人的指控。媒體、日期與連結不變，要看原標題可以點原文。
_KIND = {'fire': '致死火災', 'homicide': '命案', 'suicide': '死亡事件', 'co': '一氧化碳中毒', 'gas': '氣爆', 'other': '死亡事件'}
def news_titles(e):
    raw = lambda s: s['kind'] == 'news' and not s['title'].startswith('（')
    if not any(raw(s) for s in e['sources']): return e
    return dict(e, sources=[dict(s, title=f"（{s['publisher']}：{e['public_location_label']}{_KIND.get(e['event_type'], '死亡事件')}報導）") if raw(s) else s for s in e['sources']])

# 「資料限制」只留讀者需要的：查了幾次、哪一天查的是工作筆記；「本站不寫…」每筆都一樣，寫在編輯政策就好。
def caveat(t):
    if not t: return t
    t = re.sub(r'（(?:[^（）]|（[^（）]*）)*(?:另搜|match\.py)(?:[^（）]|（[^（）]*）)*）', '', t)
    t = re.sub(r'一家(?:報導)?，(?:但)?(?:這次)?(?:沒有另搜第二家|另搜(?: ?\d+ ?次)?，?沒有找到第二家)(?:媒體)?(?=[。；])', '一家報導', t)
    t = re.sub(r'(?:^|(?<=[。；]))\s*(?:這次)?(?:沒有另搜第二家|另搜(?: ?\d+ ?次)?，?沒有找到第二家)(?:媒體)?[。；]', '', t)
    t = re.sub(r'(?:這次)?沒有另搜', '還沒有另外找', t); t = re.sub(r'(?:這次)?(?:各)?另搜(?: ?\d+ ?次)?，?', '另外搜尋過，', t); t = re.sub(r'（搜 ?\d+ ?次）|(?<=[沒結])搜 ?\d+ ?次', '', t); t = re.sub(r'(?:搜尋?|再搜) ?\d+ ?次', '搜尋後', t)
    t = re.sub(r'(?:^|(?<=[。]))\s*本站(?:一律)?不寫[^。]*。', '', t); t = re.sub(r'[；，]本站(?:一律)?不寫[^。；]*(?=[。；])', '', t); t = re.sub(r'(?:^|(?<=[。]))\s*本站不寫[^。]*$', '', t)
    t = re.sub(r'\s*(?<=[。；）])\s+(?=[\u4e00-\u9fff（「])', '', t).strip(); return t

ASPECT = [('位置', r'地點|路段|行政區|縣市|路名|位置|定位|社區名稱|地標|\baddr\b|\bdist\b|嘉義市|三重區|中壢區|朴子市'), ('日期', r'日期|案發日|發現日|某一天|\bdate\b'), ('類型', r'類型|型態|\btype\b|\bkind\b|改為刑案|事件類別'),
          ('建物用途', r'建物用途|由「住宅命案」|由「住處附近」|改標為非建物'), ('查證等級', r'\blvl\b|級數|多方查證改為單一|B 級改為 C'), ('死亡人數', r'死亡人數|\bdeaths\b'), ('摘要', r'摘要|summary|改寫說明|判決|起訴|後續結果|羈押|偵結|偵辦'), ('註記', r'註記|\bwarn\b|注意事項|加註|類別說明'),
          ('來源標題', r'來源標題'), ('來源', r'來源(?!標題)|報導|獨立|新聞網')]
WHY = [('duplicate', r'同一起|同一件', '和另一筆是同一起事件，避免重複計算'), ('place', r'倉庫|戶外|不發生在住宅|沒有寫明店面|沒有寫案發地點|空屋', '重新核對後，不能確認發生在住宅'), ('area', r'縣市只能推定', '來源沒有寫明案發的行政區'),
       ('fact', r'沒有記載死亡結果|沒有得到證實', '來源不足以確認死亡結果'), ('cause', r'疾病|意外|營養不良', '後續查證不屬於收錄範圍')]
_REGION = re.compile(r'[\u4e00-\u9fff]{2}[縣市](?:[\u4e00-\u9fff]{1,3}[鄉鎮市區](?![\u4e00-\u9fff]?公所))?')

def action(text):
    """工作筆記的處理說明 → 只寫改了哪些欄位。"""
    if re.search(r'撤下|下架', text): return '撤下'
    f = [n for n, p in ASPECT if re.search(p, text)]; out = []
    if re.search(r'合併|併入|刪除重複', text): out.append('合併重複的紀錄')
    if '拆成' in text: out.append('拆成兩筆紀錄')
    if f: out.append(('補充來源' if f == ['來源'] else '更新' + '、'.join(f)))
    if re.search(r'C 升|升為 ?B|升 ?B', text): out.append('升為 B 級（兩家以上獨立媒體）')
    return '；'.join(out) or '補充資料'

def why(reason): return next((t for _, p, t in WHY if re.search(p, reason)), '重新查證後不符合收錄條件')

def corrections(rows, events, withdrawn):
    by = {e['event_id']: e for e in events}; by.update({m: e for e in events for m in e.get('merged_from') or []}); out = []
    for c in rows:
        e = by.get(c['event_id']); act = action(c['action']); gone = c['event_id'] in withdrawn and not e
        if e: lab = f"{e['public_location_label']}（{e['event_date'] or '日期不明'}）"
        else: m = _REGION.search(c['label']); lab = (m[0] if m else '') + ('（已撤下的紀錄）' if gone else '（已改編號或合併的紀錄）')
        out.append(dict(date=c['date'], event_id=c['event_id'], label=lab, action=act, reason=why(withdrawn[c['event_id']]['reason']) if act == '撤下' and gone else ''))
    return out

def runs(rows):
    """作業紀錄：只留日期、作業名稱與數字。"""
    keep = ('date', 'sources_ok', 'sources_failed', 'candidates', 'reviewed', 'added', 'duplicates', 'pending', 'version', 'status')
    return [dict({k: r.get(k) for k in keep}, task=re.sub(r'\s*（[\s\S]*$', '', r['task']).strip()) for r in rows]
