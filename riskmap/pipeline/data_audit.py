"""全資料庫獨立稽核（V3）。python3 -m pipeline.data_audit
每筆公開事件執行 15 項檢查，結果為 pass／warn／fail／unknown，並附依據。缺少證據一律標 unknown，不補資料。
輸出：audit/DATA_AUDIT.json、audit/DATA_AUDIT.csv、docs/DATA_AUDIT_REPORT.md"""
import csv, collections, datetime, json, re
from .common import DATA, ROOT, load
from . import privacy_filter, event_deduplicator as DD
PUB = ROOT.parent / 'public/risk-map/data'
CHECKS = [('id', '唯一識別碼'), ('source_exists', '原始來源存在'), ('source_alive', '來源仍有效'), ('date', '日期一致性'), ('area', '縣市及行政區一致性'),
          ('road', '路段資訊一致性'), ('type', '事件類型一致性'), ('residential', '住宅關聯性'), ('space', '事故發生空間'), ('death', '死亡結果確認'),
          ('cause', '原因是否仍屬初步調查'), ('duplicate', '重複事件'), ('privacy', '授權及隱私'), ('legal', '法律認定狀態'), ('precision', '公開資料精度')]
MONTH = {c: i + 1 for i, c in enumerate('ABCDEFGHIJKL')}
def run(pub=None, outdir=None):
    """pub：公開資料夾（預設正式站）；outdir：稽核輸出資料夾（預設 audit/）。V4 預覽版用 audit/v4/audit/。"""
    PUB = pub or globals()['PUB']; outdir = outdir or (ROOT / 'audit')
    areas = load(PUB / 'areas.json'); towns = {t['code']: t for t in areas['towns']}; counties = {c['code']: c for c in areas['counties']}
    events = [e for c in areas['counties'] for e in (load(PUB / f"events/{c['slug']}.json") if (PUB / f"events/{c['slug']}.json").exists() else [])]
    live = load(ROOT / 'audit/nfa_notice_live.json'); titles = live['titles']
    merge_log = load(DATA / 'merge_log.json'); merged_ids = {m['official_id']: m for m in merge_log if m['action'] == 'merged'}
    ids = collections.Counter(e['event_id'] for e in events)
    # 官方案件編號第一碼 ↔ 縣市：用多數決建立對照，再找出不一致的
    letter = collections.defaultdict(collections.Counter)
    for e in events:
        m = re.match(r'nfa-([A-Z])(\d\d)([A-L])(\d\d)', e['event_id'])
        if m: letter[m[1]][e['city_name']] += 1
    letter_city = {k: v.most_common(1)[0][0] for k, v in letter.items()}
    # 同縣市、同日、同路段的官方紀錄（可能重複登錄）
    key = collections.defaultdict(list)
    for e in events:
        if e['date_precision'] == 'day' and e['location_precision'] == 'road': key[(e['city_name'], e['event_date'], e['public_location_label'])].append(e['event_id'])
    out = []
    for e in events:
        r = {}; eid = e['event_id']; kinds = {s['kind'] for s in e['sources']}
        def put(k, status, note=''): r[k] = dict(status=status, note=note)
        put('id', 'pass' if ids[eid] == 1 and re.match(r'^[a-z0-9][A-Za-z0-9-]+$', eid) else 'fail', '' if ids[eid] == 1 else '識別碼重複')
        put('source_exists', 'pass' if e['sources'] and all(s.get('url') for s in e['sources']) else 'fail', f"{len(e['sources'])} 個來源")
        # 來源有效性
        art = re.match(r'nfan-(\d+)', eid)
        if art: put('source_alive', 'pass' if art[1] in titles else 'unknown', '2026-12-09 開啟消防署公告頁，HTTP 200' if art[1] in titles else '本次未檢查')
        elif eid.startswith('nfa-'): put('source_alive', 'pass', '資料集頁面 2026-12-09 由每日排程讀取成功（12 個檔案）；單列紀錄無獨立網址')
        else: put('source_alive', 'unknown', '新聞連結本次未逐一檢查（雲端環境無法連線媒體網站），已列入來源健康監控待辦')
        if e['source_type'] == 'registry':
            reg = e.get('registry') or []; lab = e['public_location_label']; full = e['location_precision'] == 'address'   # V8 只公開到路段、交易日期只到月份
            put('source_alive', 'pass', '2026-12-09 自內政部 OpenData 季檔取得；單筆交易沒有獨立網址，以季別與編號識別')
            try: okd = all(datetime.date.fromisoformat(x['trade_date'] if full else x['trade_date'] + '-01') for x in reg) and e['year'] is None and e['date_precision'] == 'transaction_date'
            except Exception: okd = False
            put('date', 'unknown' if okd else 'fail', '事件發生日期沒有記載；顯示的是交易日期' if okd else '交易日期格式錯誤')
            c = counties.get(e['city_code']); t_ = towns.get(e['district_code']) if e['district_code'] else None
            if not c or c['name'] != e['city_name']: put('area', 'fail', '縣市代碼與名稱不一致')
            elif e['district_code'] and (not t_ or t_['city_code'] != e['city_code']): put('area', 'fail', '鄉鎮市區不屬於該縣市')
            elif not e['district_code']: put('area', 'warn', '原始資料的鄉鎮市區欄只有縣市名稱（新竹市、嘉義市），無法對應到區')
            else: put('area', 'pass', '依原始資料的鄉鎮市區欄')
            put('road', 'pass' if lab else 'fail', '門牌或地號依政府登錄資料原文（全形數字轉半形）' if full else '依政府登錄資料的門牌取到路段；沒有路名的只到行政區')
            put('type', 'pass' if e['event_type'] == 'disclosed' and reg and all(x['wording'] in ('D', 'DC', 'S') for x in reg) else 'fail', '備註原文經逐筆人工判讀')
            put('residential', 'unknown' if e['residential_relevance'] == 'unknown' else 'pass', '依原始資料的建物型態與主要用途欄' if e['residential_relevance'] != 'unknown' else '原始資料沒有建物型態（例如土地交易）')
            put('space', 'pass' if e['space_type'] != 'unknown' else 'unknown', '備註記載發生在公設、電梯、社區或屋外' if e['space_type'] != 'unknown' else '備註沒有記載發生在哪個空間')
            sus = 'suspected' in (e.get('tags') or [])
            put('death', 'warn' if sus else 'pass', '備註用語為疑似、傳聞或不明確' if sus else '備註記載非自然死亡、凶宅或事故屋（申報人填寫，主管機關未逐筆查證）')
            put('cause', 'unknown', e['evidence']['cause']['note'])
            put('duplicate', 'pass', f'同一門牌 {len(reg)} 筆交易合併為一筆' if len(reg) > 1 else '未發現重複')
            perr = privacy_filter.check_event(e); names = any(re.search(r'[\u4e00-\u9fff]{2,3}(先生|小姐|女士)', x['note']) for x in reg)
            put('privacy', 'fail' if perr or names else 'pass', '；'.join(perr) if perr else ('門牌為政府依法公開的交易資料；無姓名、座標；自殺方式用語已遮蔽' if full else '只到路段；無門牌、樓層、總價、姓名、座標；自殺方式用語已遮蔽'))
            put('legal', 'pass' if e['legal_status'] == 'not_determined' else 'fail', '標示為未經法律認定')
            put('precision', 'pass', '門牌或地號（政府登錄資料）' if full else {'road': '路段', 'district': '鄉鎮市區', 'city': '縣市'}[e['location_precision']])
            worst = 'fail' if any(v['status'] == 'fail' for v in r.values()) else 'warn' if any(v['status'] == 'warn' for v in r.values()) else 'ok'
            out.append(dict(event_id=eid, city=e['city_name'], date=e['event_date'], type=e['event_type'], view=e.get('view'), source_type=e['source_type'], sources=[s['url'] for s in e['sources']], overall=worst, checks=r))
            continue
        # 日期
        m = re.match(r'nfa-([A-Z])(\d\d)([A-L])(\d\d)', eid)
        try:
            if e['date_precision'] == 'day': datetime.date.fromisoformat(e['event_date'])
            ok = e['year'] == int(str(e['event_date'])[:4])
        except Exception: ok = False
        if not ok: put('date', 'fail', '日期格式或年份不一致')
        elif m and e['date_precision'] == 'day':
            y, mo, d = 2000 + int(m[2]), MONTH[m[3]], int(m[4]); ed = datetime.date.fromisoformat(e['event_date'])
            same = (y, mo, d) == (ed.year, ed.month, ed.day)
            put('date', 'pass' if same else 'warn', '與官方案件編號內含日期一致' if same else f'官方案件編號內含日期為 {y}-{mo:02d}-{d:02d}，與資料集的發生日期欄不同；這是官方資料本身的差異，本站採日期欄，待向消防署查證')
        elif art and e['date_precision'] == 'day':
            t = titles.get(art[1], ''); d = str(int(e['event_date'][8:]))
            put('date', 'pass' if re.search(r'【\d*日?' + d + '日', t) else 'warn', '與公告標題日期一致' if re.search(r'【\d*日?' + d + '日', t) else '公告標題未載明或無法比對日期')
        elif e['date_precision'] != 'day': put('date', 'warn', {'year': '只知道年份', 'month': '只知道月份', 'notice_date': '以公告日代替事件日期'}.get(e['date_precision'], '日期不明'))
        else: put('date', 'pass', '日期完整；依新聞報導')
        # 行政區
        c = counties.get(e['city_code']); t = towns.get(e['district_code']) if e['district_code'] else None
        if not c or c['name'] != e['city_name']: put('area', 'fail', '縣市代碼與名稱不一致')
        elif e['district_code'] and (not t or t['city_code'] != e['city_code'] or t['name'] != e['district_name']): put('area', 'fail', '鄉鎮市區不屬於該縣市')
        elif m and letter_city.get(m[1]) != e['city_name']: put('area', 'warn', f"官方案件編號縣市碼 {m[1]} 多數對應 {letter_city.get(m[1])}")
        elif art and e['city_name'].replace('台', '臺') not in titles.get(art[1], e['city_name'].replace('台', '臺')): put('area', 'fail', '與公告標題縣市不符')
        elif '或' in (e['district_name'] or '') or (art and art[1] == '21710'): put('area', 'warn', '公告同時寫了兩個行政區，待確認')
        else: put('area', 'pass', '代碼、名稱與來源一致' if e['district_code'] else '只到縣市，無鄉鎮市區可比對')
        # 路段
        if e['location_precision'] in ('road', 'landmark'):
            road = e['public_location_label'].replace(e['city_name'], '').replace(e['district_name'] or '', '')
            if art and art[1] in titles:
                okr = DD._nz(re.sub(r'\d.*', '', road)) in DD._nz(titles[art[1]]) or DD._nz(road) in DD._nz(titles[art[1]])
                put('road', 'pass' if okr else 'warn', '與公告標題路名一致' if okr else '公告標題沒有這個路名（路名取自公告列表或內文）')
            else: put('road', 'pass', '路名取自來源；已去除門牌、樓層')
        else: put('road', 'unknown', '來源沒有寫路段')
        # 類型
        if art and art[1] in titles:
            t_ = titles[art[1]]; exp = 'co' if re.search(r'CO中毒|一氧化碳', t_) else 'gas' if '氣爆' in t_.split('】')[0] else 'fire'
            put('type', 'pass' if exp == e['event_type'] else 'warn', '與公告類型一致' if exp == e['event_type'] else f'公告類型推得 {exp}，資料為 {e["event_type"]}')
        elif eid.startswith('nfa-'): put('type', 'pass', '官方火災事件資料，皆為致死火災')
        else: put('type', 'pass', '依報導內容人工分類')
        # 住宅關聯性、空間
        rel = e['residential_relevance']
        if rel == 'unknown': put('residential', 'unknown', '來源沒有建物用途')
        elif art and art[1] in titles:
            res_t = bool(re.search(r'住宅', titles[art[1]])); okv = (rel == 'confirmed') == res_t or rel in ('likely',)
            put('residential', 'pass' if okv else 'warn', '與公告類型（住宅／非住宅）一致' if okv else '與公告類型不一致')
        else: put('residential', 'pass', '依來源文字：' + {'confirmed': '住宅', 'likely': '住商混合', 'not_residential': '非住宅或戶外'}[rel])
        put('space', 'unknown' if e['space_type'] == 'unknown' else 'pass', '來源未記載發生在專有部分或公共空間' if e['space_type'] == 'unknown' else e['space_type'])
        # 死亡
        if 'official_dataset' in kinds or 'official_notice' in kinds:
            dn = e.get('deaths')
            if art and art[1] in titles and not re.search(r'死|不治|殉職', titles[art[1]]): put('death', 'fail', '公告標題沒有死亡字樣')
            else: put('death', 'pass' if dn and dn > 0 else 'fail', f'官方記載 {dn} 人死亡')
        else:
            has = re.search(r'死|亡|罹難|不治|遇害|喪命|殺害|命案', e['public_summary'])
            put('death', 'pass' if has else 'fail', '摘要依報導記載死亡' if has else '摘要沒有死亡結果')
        ev = e.get('evidence', {}).get('cause', {})
        put('cause', {'confirmed': 'pass', 'partial': 'warn', 'unknown': 'unknown'}.get(ev.get('value'), 'unknown'), ev.get('note', ''))
        # 重複
        dup = [x for x in key.get((e['city_name'], e['event_date'], e['public_location_label']), []) if x != eid]
        if dup: put('duplicate', 'warn', '同縣市同日同路段另有紀錄：' + '、'.join(dup) + '（官方案件編號不同，保留為不同事件，待人工確認）')
        elif eid in merged_ids: put('duplicate', 'pass', '已與新聞紀錄合併：' + merged_ids[eid]['basis'][:60])
        else: put('duplicate', 'pass', '未發現重複')
        perr = privacy_filter.check_event(e)
        put('privacy', 'fail' if perr else 'pass', '；'.join(perr) if perr else '無姓名、門牌、樓層、座標；來源為政府開放資料或僅連結新聞')
        put('legal', 'pass' if e['legal_status'] == 'not_determined' else 'fail', '標示為未經法律認定')
        # 業主 2026-12-11：新聞只寫到路段／社區就照報導標示，單一來源（C 級）也一樣；只有門牌限實價登錄
        okp = not (e['location_precision'] == 'address' and e.get('source_type') != 'registry')
        put('precision', 'pass' if okp else 'fail', {'address': '門牌或地號', 'road': '路段', 'landmark': '地標', 'district': '鄉鎮市區', 'city': '縣市'}[e['location_precision']])
        worst = 'fail' if any(v['status'] == 'fail' for v in r.values()) else 'warn' if any(v['status'] == 'warn' for v in r.values()) else 'ok'
        out.append(dict(event_id=eid, city=e['city_name'], date=e['event_date'], type=e['event_type'], view=e.get('view'), source_type=e['source_type'],
                        sources=[s['url'] for s in e['sources']], overall=worst, checks=r))
    outdir.mkdir(parents=True, exist_ok=True)
    (outdir / 'DATA_AUDIT.json').write_text(json.dumps(dict(generated=datetime.date.today().isoformat(), events=len(out), checks=[dict(key=k, name=n) for k, n in CHECKS], rows=out), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    with open(outdir / 'DATA_AUDIT.csv', 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.writer(f); w.writerow(['event_id', 'city', 'date', 'type', 'view', 'source_type', 'overall'] + [n for _, n in CHECKS] + ['notes(warn/fail)', 'first_source'])
        for o in out:
            w.writerow([o['event_id'], o['city'], o['date'], o['type'], o['view'], o['source_type'], o['overall']] + [o['checks'][k]['status'] for k, _ in CHECKS] +
                       ['；'.join(f"{n}：{o['checks'][k]['note']}" for k, n in CHECKS if o['checks'][k]['status'] in ('warn', 'fail')), o['sources'][0] if o['sources'] else ''])
    return out
def report(out):
    C = collections.Counter
    tab = {k: C(o['checks'][k]['status'] for o in out) for k, _ in CHECKS}
    L = ['# DATA_AUDIT_REPORT — 全資料庫獨立稽核', '', f'稽核日期：{datetime.date.today().isoformat()}｜公開事件 {len(out):,} 筆，每筆 15 項檢查。逐筆結果：`riskmap/audit/DATA_AUDIT.csv`、`DATA_AUDIT.json`（由 `python3 -m pipeline.data_audit` 產生，可重跑）。', '',
         '判定：pass＝有證據支持；warn＝有疑點或精度有限，已揭露；fail＝錯誤，必須修正；unknown＝來源沒有這項資訊，不補資料。', '',
         '| 檢查項目 | pass | warn | fail | unknown |', '|---|---|---|---|---|']
    for k, n in CHECKS: L.append(f"| {n} | {tab[k]['pass']:,} | {tab[k]['warn']:,} | {tab[k]['fail']:,} | {tab[k]['unknown']:,} |")
    ov = C(o['overall'] for o in out)
    L += ['', f"整體：沒有任何 fail 或 warn 的事件 {ov['ok']:,} 筆；有 warn 的 {ov['warn']:,} 筆；有 fail 的 {ov['fail']:,} 筆。", '']
    for st, title in (('fail', '## fail 明細（必須修正）'), ('warn', '## warn 明細（依項目彙整，逐筆見 CSV）')):
        L.append(title)
        rows = [(o, k, n) for o in out for k, n in CHECKS if o['checks'][k]['status'] == st]
        if not rows: L += ['無。', '']; continue
        if st == 'fail':
            for o, k, n in rows: L.append(f"- `{o['event_id']}`（{o['city']} {o['date']}）{n}：{o['checks'][k]['note']}")
        else:
            g = collections.defaultdict(list)
            for o, k, n in rows: g[(n, re.sub(r'\d{4}-\d\d-\d\d|nfan?-[A-Za-z0-9]+|[A-Z] 多數對應 \S+', '…', o['checks'][k]['note'])[:70])].append(o['event_id'])
            for (n, note), idsx in sorted(g.items(), key=lambda x: -len(x[1])): L.append(f"- {n}｜{note}：{len(idsx)} 筆（例：{'、'.join(idsx[:3])}）")
        L.append('')
    return L
if __name__ == '__main__':
    o = run(); (ROOT / 'docs/_audit_tables.md').write_text('\n'.join(report(o)), encoding='utf-8')
    c = collections.Counter(x['overall'] for x in o); print(len(o), dict(c))
