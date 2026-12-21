"""Simon 金融早報產生器：只使用已查證（綠色或已審核）的內容；沒有新聞時改用已查證教育內容，不捏造市場資訊。
輸出 src/data/newsletters/YYYY-MM-DD.json（含 HTML、純文字、網頁版資料）。"""
from __future__ import annotations
import html, json, re, sys
from datetime import date, timedelta
from .common import DATA, ROOT, iso, load, log, now, save, pct

SITE = "https://finance.simonhc.com"
CAT = {"mortgage": "房屋融資", "credit": "個人信用及銀行授信", "asset": "資產融資", "business": "企業融資", "basics": "金融基礎知識", "tech": "科技業金融知識", "risk": "金融風險教育"}
WEEKDAY = "一二三四五六日"


def articles() -> list[dict]:
    out = []
    for p in sorted((ROOT / "src/content/articles").glob("*.md")):
        t = p.read_text("utf-8")
        fm = t.split("---", 2)[1] if t.startswith("---") else ""
        g = lambda k: (re.search(rf"^{k}:\s*(.+)$", fm, flags=re.M) or [None, ""])[1].strip().strip("'\"")
        summ = re.findall(r"^\s+-\s+(.+)$", fm.split("summary:", 1)[1].split("\n", 1)[1] if "summary:" in fm else "", flags=re.M)
        summ = [s.strip().strip("'\"") for s in summ][:3]
        out.append({"slug": p.stem, "title": g("title"), "description": g("description"), "category": g("category"), "order": int(g("order") or 99), "summary": summ,
                    "theme": g("theme") or None, "cover": g("cover") or None, "case": chart_case(fm), "sources": sources_of(fm)[:2]})
    return sorted(out, key=lambda a: a["order"])


def chart_case(fm: str) -> dict | None:
    """文章 frontmatter 的 chart（假設案例）→ 電子報「數字案例」：標題、前 3 組數值、假設說明。"""
    m = re.search(r"^chart:\n((?:[ ]{2}.*\n?)+)", fm, flags=re.M)
    if not m:
        return None
    b = m.group(1)
    title = re.search(r'^  title:\s*"?(.+?)"?\s*$', b, flags=re.M)
    unit = re.search(r'^  unit:\s*"?(.+?)"?\s*$', b, flags=re.M)
    labels = re.search(r"^  labels:\s*\[(.+)\]", b, flags=re.M)
    vals = re.search(r"values:\s*\[([^\]]+)\]", b)
    note = re.search(r'^  note:\s*"?(.+?)"?\s*$', b, flags=re.M)
    if not (title and labels and vals):
        return None
    ls = [x.strip().strip("'\"") for x in labels.group(1).split(",")]
    vs = [x.strip() for x in vals.group(1).split(",")]
    u = unit.group(1) if unit else ""
    pairs = [f"{l}：{float(v):,.10g} {u}".rstrip() for l, v in zip(ls, vs)][:3]
    return {"title": title.group(1), "pairs": pairs, "note": note.group(1) if note else ""}


def sources_of(fm: str) -> list[dict]:
    return [{"name": n, "url": u} for n, u in re.findall(r'\{\s*name:\s*"([^"]+)",\s*url:\s*"([^"]+)"\s*\}', fm)]


def pick_quiz(day: date, slug: str | None) -> dict | None:
    items = load("quiz.json", {"items": []}).get("items", [])
    if not items:
        return None
    own = [q for q in items if slug and q.get("article") == slug]
    return own[0] if own else items[day.toordinal() % len(items)]


LEVERAGE_TIPS = [
    {"title": "槓桿倍數＝總資產 ÷ 自有資金", "body": "5 倍槓桿代表資產下跌 20% 自有資金就歸零。先算出你的倍數，再決定能承受多大的波動。", "url": f"{SITE}/tools/leverage/"},
    {"title": "短期債務比例越高，再融資風險越大", "body": "1 年內到期的借款越多，越依賴「借新還舊」。利率上升或銀行緊縮時，最先出問題的就是短債。", "url": f"{SITE}/tools/debt-maturity/"},
    {"title": "擔保品下跌時，追繳不等你", "body": "股票或債券質押的維持率跌破門檻就要補繳，否則可能被處分。先算出擔保品再跌多少會被追繳。", "url": f"{SITE}/tools/pledge/"},
    {"title": "利率上升 1 個百分點，月付增加多少？", "body": "機動利率借款的月付會跟著利率走。用壓力測試看月付占收入比例是否仍在可承受範圍。", "url": f"{SITE}/tools/rate-stress/"},
    {"title": "複合風險比單一風險可怕", "body": "資產下跌、利率上升、收入減少常常同時發生。壓力測試請一起看，而不是只看一種情境。", "url": f"{SITE}/lab/"},
]


def pick_instrument(day: date) -> dict | None:
    """每日一種融資工具：依日期輪播 60 種資金工具（高風險警示類只在每月 1 日以防詐主題出現）"""
    items = load("instruments.json", {"items": []}).get("items", [])
    pool = [i for i in items if i.get("is_funding_source")]
    if not pool:
        return None
    if day.day == 1:
        warn = [i for i in items if not i.get("is_funding_source")]
        if warn:
            pool = warn
    i = pool[day.toordinal() % len(pool)]
    return {"title": f"{i['name_zh_tw']}（{i['name_en']}）", "body": f"{i['summary']} 契約類型：{i['contract_type']}。主要風險：{'、'.join(i['risk_dimensions'])}。",
            "url": f"{SITE}/instruments/{i['instrument_id']}/"}


MONITOR = ["fed_target", "us_10y", "us_10y2y", "tw_rediscount", "tw_mortgage_rate", "tw_interbank", "tw_m2", "usd_twd"]


def pick_article(day: date, arts: list[dict]) -> dict | None:
    return arts[day.toordinal() % len(arts)] if arts else None


def media_lib() -> dict:
    return {a["asset_id"]: a for a in load("media.json", {"assets": []}).get("assets", [])}


def img(a: dict | None) -> dict | None:
    """電子報用圖片：JPEG（郵件軟體普遍支援）、附 ALT 與授權署名。"""
    if not a:
        return None
    credit = "" if a.get("provider") == "brand" else f"{a.get('author') or ''}／{a.get('provider_name')}／{a.get('license_name')}".lstrip("／")
    return {"asset_id": a["asset_id"], "url": f"{SITE}{a['storage_path']}-{a['jpeg_width']}.jpg", "alt": a["alt_text"], "credit": credit, "source": a.get("source_url")}


def pick_images(lead: list[dict], art: dict | None) -> tuple[dict | None, dict]:
    """封面一張＋每個新聞區塊第一則各一張（最多 3 張），避免同封信重複用圖。"""
    from .media import matcher
    lib = media_lib()
    if not lib:
        return None, {}
    asg = load("media_assignments.json", {}).get("events", {})
    used, per = set(), {}

    def first_free(ids):
        for i in ids:
            if i in lib and i not in used:
                used.add(i)
                return lib[i]
        return None

    manual = load("media_overrides.json", {}).get("targets", {})  # 後台人工換圖優先

    def cands(e):
        auto = (asg.get(e["id"]) or {}).get("candidates") or matcher.match(e, list(lib.values()), use_ai=False)["candidates"]
        return ([manual[f"event:{e['id']}"]] if f"event:{e['id']}" in manual else []) + auto

    cover = None
    if lead:
        cover = first_free(cands(lead[0]))  # V5.3：封面也只用配對引擎 80 分以上的候選（或品牌插圖）
    elif art:
        cover = first_free([art.get("cover") or ""] + [a["asset_id"] for a in lib.values() if a["category"] == (art.get("theme") or "banking") and a.get("tier") in (2, 3)])
    for e in lead[:2]:
        per[e["id"]] = img(first_free(cands(e)))
    return img(cover), per


def fmt_ind(i: dict) -> str | None:
    if i.get("value") is None:
        return None
    v = i["value"]
    val = f"{pct(v[0])}–{pct(v[1])}" if isinstance(v, list) else pct(v) if i['unit'] == '%' else f"{v:,.2f}{'' if i['unit'] in ('千人', '億元', '新台幣／美元') else i['unit']}".replace(".00億", "億")
    if i["unit"] in ("千人", "億元"):
        val = f"{v:,.0f} {i['unit']}"
    if i["unit"] == "新台幣／美元":
        val = f"{v:.3f}"
    if i["unit"] == "百分點":
        val = f"{v:+.2f} 個百分點"
    tag = "（資料延遲）" if i.get("status") == "stale" or i.get("stale") else ""
    if i.get("freq") == "event":  # 政策利率：標示起適用日，不把擷取日當成新數據
        h = i.get("history") or []
        when = f"自 {(h[-1]['date'] if h else i['period'])[:10]} 起適用"
    else:
        when = f"資料期間 {i['period'][:10] if i.get('freq') == 'daily' else i['period'][:7]}"
    return f"{i['name']}：{val}（{when}）{tag}"


def build(day: date | None = None, late: bool = False) -> dict:
    day = day or now().date()
    events = load("events.json", {"items": []})["items"]
    inds = load("indicators.json", {"items": []})["items"]
    cal = load("calendar.json", {"items": []})["items"]
    notes = load("notes.json", {"items": []})["items"]
    issues = sorted(p.stem for p in (DATA / "newsletters").glob("*.json")) if (DATA / "newsletters").exists() else []
    number = len([i for i in issues if i < day.isoformat()]) + 1
    since = (day - timedelta(days=1)).isoformat()
    weekend = day.weekday() >= 5
    # 只收綠色（或已審核通過）且 ≥80 分的事件；週末放寬到 7 天做一週回顧
    window = (day - timedelta(days=7)).isoformat() if weekend else since
    fresh = [e for e in events if (e.get("published") or "")[:10] >= window and e.get("newsletter_candidate")]
    fresh.sort(key=lambda e: (e.get("importance") != "rate_decision", ))  # 央行利率決議永遠排第一（穩定排序，其餘維持時間順序）
    glob_ = [e for e in fresh if e["country"] != "TW"][:4]
    tw = [e for e in fresh if e["country"] == "TW"][:4]
    mode = "weekly_review" if weekend and fresh else "knowledge_special" if weekend else "daily" if fresh else "knowledge_feature"
    arts = articles()
    art = pick_article(day, arts)
    upcoming = [c for c in cal if day.isoformat() <= c["date"] <= (day + timedelta(days=7)).isoformat()][:6]
    note = notes[day.toordinal() % len(notes)] if notes else None
    by = {i.get("id"): i for i in inds}
    data_lines = [x for x in (fmt_ind(by[k]) for k in MONITOR if k in by) if x]
    if len(data_lines) < 4:
        data_lines = [x for x in (fmt_ind(i) for i in inds) if x][:8]
    quiz = pick_quiz(day, art and art["slug"])

    def ev(e):
        ex = (not e.get("needs_review_extract") and e.get("extract")) or {}
        return {"title": ex.get("title_zh") or e["title"], "institution": e["institution"], "date": (e.get("published") or "")[:10], "url": e["url"],
                "summary": e.get("decision_summary") or ex.get("summary_zh"), "impact": ex.get("financing_impact"), "web": f"{SITE}/daily/#{e['id']}"}

    sections = [
        {"no": "01", "title": "全球金融政策", "items": [ev(e) for e in glob_], "empty": "過去 24 小時沒有新的已查證全球金融政策公告。"},
        {"no": "02", "title": "台灣金融政策", "items": [ev(e) for e in tw], "empty": "過去 24 小時沒有新的已查證台灣金融政策公告。"},
        {"no": "03", "title": "每日融資知識", "article": art and {**art, "url": f"{SITE}/articles/{art['slug']}/", "category_name": CAT.get(art["category"], "")}},
        {"no": "04", "title": "資金成本觀測站", "lines": data_lines, "url": f"{SITE}/data/", "empty": "數據擷取中，請至網站核心數據頁查看最新狀態。"},
        {"no": "05", "title": "金融事件行事曆", "calendar": upcoming, "url": f"{SITE}/calendar/", "empty": "未來 7 天沒有已排定的重點事件。"},
        {"no": "06", "title": "Simon 金融知識筆記", "note": note},
        {"no": "07", "title": "今日小測驗", "quiz": quiz},
    ]
    if mode == "knowledge_feature":  # 沒有新的重大官方公告：以已查證教育專題為主，政策欄位明確說明
        sections[0]["empty"] = "今天沒有新的已查證重大官方公告，本期以已查證的金融教育專題為主。"
        sections = [sections[2], sections[0], sections[1], *sections[3:]]
    label = {"daily": "", "weekly_review": "｜週末一週回顧", "knowledge_special": "｜週末知識專題", "knowledge_feature": "｜今日知識專題"}[mode]
    lead_title = ((glob_ + tw)[0].get("decision_summary") or (glob_ + tw)[0]["title"]) if (glob_ + tw) else (art["title"] if art else "今日金融知識")
    leads = [x for x in (glob_[:1] + tw[:1]) if x]
    cover, per = pick_images(leads, art)
    for s_ in sections:
        for x, e in zip(s_.get("items") or [], (glob_ if s_["no"] == "01" else tw if s_["no"] == "02" else [])):
            if per.get(e["id"]):
                x["image"] = per[e["id"]]
    inst = pick_instrument(day)
    if inst:  # V6.0：每日一種融資工具（放在第 2 欄）＋金融槓桿風險提醒（放在測驗前）
        sections.insert(1, {"no": "", "title": "每日一種融資工具", "note": inst})
    qi = next((k for k, x in enumerate(sections) if "quiz" in x), len(sections))
    sections.insert(qi, {"no": "", "title": "金融槓桿風險提醒", "note": LEVERAGE_TIPS[day.toordinal() % len(LEVERAGE_TIPS)]})
    for k, s_ in enumerate(sections, 1):  # 重新編號
        s_["no"] = f"{k:02d}"
    subject = f"Simon 金融早報 第 {number} 期{label}：{lead_title[:40]}"
    issue = {"date": day.isoformat(), "number": number, "mode": mode, "subject": subject, "sections": sections,
             "built_at": iso(), "web_url": f"{SITE}/newsletter/{day.isoformat()}/", "event_ids": [e["id"] for e in glob_ + tw],
             "cover": cover, "og_image": f"{SITE}/social/og/newsletter-{day.isoformat()}.jpg"}
    if late:  # 07:20 以後才補產生：只發布網頁版，寄送工作不會再寄這一期
        issue.update(late=True, delivery_note="本期因排程延遲於寄送時間後補產生，只發布網頁版，未以 Email 寄出。")
    issue["html"] = render_html(issue)
    issue["text"] = render_text(issue)
    save(f"newsletters/{day.isoformat()}.json", issue)
    log("newsletter", "ok", f"第 {number} 期（{mode}）已產生，事件 {len(glob_) + len(tw)} 則")
    return issue


E = lambda s: html.escape(str(s or ""))


def cover_row(i: dict) -> str:
    c = i.get("cover")
    if not c:
        return ""
    cr = f'<div style="padding:4px 24px 0;color:#8A94A3;font-size:11px">封面圖片：{E(c["credit"])}</div>' if c.get("credit") else ""
    return (f'<tr><td style="padding:0"><a href="{E(i["web_url"])}"><img src="{E(c["url"])}" width="640" alt="{E(c["alt"])}" '
            f'style="display:block;width:100%;max-width:640px;height:auto;border:0"></a>{cr}</td></tr>')


def render_html(i: dict) -> str:
    d = date.fromisoformat(i["date"])
    rows = []
    for s in i["sections"]:
        body = ""
        if "items" in s:
            body = "".join((f'<a href="{E(x["web"])}"><img src="{E(x["image"]["url"])}" width="592" alt="{E(x["image"]["alt"])}" style="display:block;width:100%;max-width:592px;height:auto;border:0;border-radius:6px;margin:0 0 8px"></a>' if x.get("image") else "")
                           + f'<p style="margin:0 0 14px"><a href="{E(x["web"])}" style="color:#10243A;font-weight:700;text-decoration:none">{E(x["title"])}</a><br><span style="color:#5A6675;font-size:13px">{E(x["institution"])}・{E(x["date"])}</span>'
                           + (f'<br>{E(x["summary"])}' if x["summary"] else "")
                           + f'<br><a href="{E(x["url"])}" style="color:#2457A6;font-size:13px">官方原文</a>｜<a href="{E(x["web"])}" style="color:#2457A6;font-size:13px">網站完整內容</a></p>' for x in s["items"]) or f'<p style="color:#5A6675">{E(s["empty"])}</p>'
        elif "article" in s and s["article"]:
            a = s["article"]
            body = f'<p style="margin:0 0 6px"><b>{E(a["title"])}</b>（{E(a["category_name"])}）</p><ul style="margin:0 0 8px;padding-left:20px">' + "".join(f"<li>{E(x)}</li>" for x in a["summary"]) + "</ul>"
            if a.get("case"):
                c = a["case"]
                body += (f'<div style="background:#F4F6F9;border-radius:6px;padding:10px 12px;margin:0 0 8px"><b style="font-size:13px;color:#7A6331">數字案例</b><br><span style="font-size:14px">{E(c["title"])}</span>'
                         + "".join(f'<br>・{E(x)}' for x in c["pairs"]) + (f'<br><span style="color:#5A6675;font-size:12px">{E(c["note"])}</span>' if c["note"] else "") + "</div>")
            if a.get("sources"):
                body += '<p style="margin:0 0 6px;font-size:13px;color:#5A6675">官方依據：' + "、".join(f'<a href="{E(x["url"])}" style="color:#2457A6">{E(x["name"])}</a>' for x in a["sources"]) + "</p>"
            body += f'<a href="{E(a["url"])}" style="color:#2457A6">閱讀 3 分鐘完整圖文 →</a>'
        elif "lines" in s:
            body = ("<ul style=\"margin:0;padding-left:20px\">" + "".join(f"<li>{E(x)}</li>" for x in s["lines"]) + "</ul>" if s["lines"] else f'<p style="color:#5A6675">{E(s["empty"])}</p>') + f'<p style="margin:8px 0 0"><a href="{E(s["url"])}" style="color:#2457A6;font-size:13px">看歷史圖表與資料來源 →</a></p>'
        elif "calendar" in s:
            body = ("<ul style=\"margin:0;padding-left:20px\">" + "".join(f"<li>{E(c['date'])}（{WEEKDAY[date.fromisoformat(c['date']).weekday()]}）{E(c['title'])}</li>" for c in s["calendar"]) + "</ul>") if s["calendar"] else f'<p style="color:#5A6675">{E(s["empty"])}</p>'
        elif "note" in s and s["note"]:
            body = f'<p style="margin:0 0 6px"><b>{E(s["note"]["title"])}</b></p><p style="margin:0">{E(s["note"]["body"])}</p>' + (f'<p style="margin:6px 0 0"><a href="{SITE}/articles/{E(s["note"]["article"])}/" style="color:#2457A6;font-size:13px">延伸閱讀 →</a></p>' if s["note"].get("article") else "") + (f'<p style="margin:6px 0 0"><a href="{E(s["note"]["url"])}" style="color:#2457A6;font-size:13px">看完整說明與試算 →</a></p>' if s["note"].get("url") else "")
        elif "quiz" in s and s["quiz"]:
            q = s["quiz"]
            body = (f'<p style="margin:0 0 6px"><b>{E(q["q"])}</b></p><ol type="A" style="margin:0 0 10px;padding-left:22px">' + "".join(f"<li>{E(o)}</li>" for o in q["options"]) + "</ol>"
                    + f'<p style="margin:0;color:#5A6675;font-size:13px">答案：{"ABCD"[q["answer"]]}。{E(q["explain"])}</p>')
        if not body:
            continue
        rows.append(f'<tr><td style="padding:18px 24px;border-top:1px solid #DCE2EA"><div style="color:#7A6331;font-weight:700;font-size:12px;letter-spacing:2px">{s["no"]}</div><h2 style="margin:2px 0 10px;font-size:18px;color:#10243A">{E(s["title"])}</h2>{body}</td></tr>')
    return f"""<!DOCTYPE html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{E(i['subject'])}</title></head>
<body style="margin:0;background:#F4F6F9;font-family:'Noto Sans TC','PingFang TC','Microsoft JhengHei',Arial,sans-serif;color:#1B2533;line-height:1.7;font-size:15px">
<div style="display:none;max-height:0;overflow:hidden">{E(i['subject'])}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:16px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFFFFF;border-radius:10px;overflow:hidden">
<tr><td style="background:#10243A;padding:20px 24px;border-bottom:3px solid #B89B62"><div style="color:#B89B62;font-weight:700;font-size:13px;letter-spacing:3px">SIMON FINANCE DAILY</div><div style="color:#FFFFFF;font-size:22px;font-weight:700">Simon 金融早報</div><div style="color:#C9D3E0;font-size:13px">{d.year} 年 {d.month} 月 {d.day} 日（{WEEKDAY[d.weekday()]}）・第 {i['number']} 期・<a href="{E(i['web_url'])}" style="color:#FFFFFF">網頁版</a></div></td></tr>
{cover_row(i)}{''.join(rows)}
<tr><td style="padding:18px 24px;background:#F4F6F9;color:#5A6675;font-size:12px;line-height:1.6">本電子報僅供金融教育參考，不構成投資、貸款、保險或稅務建議；不推薦個股、不銷售金融商品。內容經自動查證規則篩選，涉及政策變更者須經人工審核後才收錄。<br>
你收到這封信是因為你在 finance.simonhc.com 訂閱並完成 Email 確認。<a href="{{{{PREFS_URL}}}}" style="color:#2457A6">訂閱偏好設定</a>｜<a href="{{{{UNSUB_URL}}}}" style="color:#2457A6">一鍵取消訂閱</a>｜<a href="{SITE}/privacy/" style="color:#2457A6">隱私權政策</a><br>
營運主體：{{{{OPERATOR}}}}｜聯絡：{{{{CONTACT}}}}</td></tr>
</table></td></tr></table></body></html>"""


def render_text(i: dict) -> str:
    out = [f"Simon 金融早報｜第 {i['number']} 期｜{i['date']}", f"網頁版：{i['web_url']}", ""]
    for s in i["sections"]:
        out.append(f"【{s['no']} {s['title']}】")
        if "items" in s:
            out += [f"・{x['title']}（{x['institution']} {x['date']}）\n  {x['summary'] or ''}\n  官方原文：{x['url']}" for x in s["items"]] or [s["empty"]]
        elif "article" in s and s["article"]:
            a = s["article"]; out += [a["title"], *[f"・{x}" for x in a["summary"]]]
            if a.get("case"):
                out += [f"數字案例：{a['case']['title']}", *[f"  ・{x}" for x in a["case"]["pairs"]]]
            out += [*[f"官方依據：{x['name']} {x['url']}" for x in a.get("sources", [])], a["url"]]
        elif "lines" in s:
            out += [f"・{x}" for x in s["lines"]] or [s["empty"]]
        elif "calendar" in s:
            out += [f"・{c['date']} {c['title']}" for c in s["calendar"]] or [s["empty"]]
        elif "note" in s and s["note"]:
            out += [s["note"]["title"], s["note"]["body"], *([s["note"]["url"]] if s["note"].get("url") else [])]
        elif "quiz" in s and s["quiz"]:
            q = s["quiz"]
            out += [q["q"], *[f"  {'ABCD'[k]}. {o}" for k, o in enumerate(q["options"])], f"答案：{'ABCD'[q['answer']]}。{q['explain']}"]
        out.append("")
    out += ["——", "僅供金融教育參考，不構成投資、貸款、保險或稅務建議。", "訂閱偏好：{{PREFS_URL}}", "取消訂閱：{{UNSUB_URL}}", "營運主體：{{OPERATOR}}｜聯絡：{{CONTACT}}"]
    return "\n".join(out)


if __name__ == "__main__":
    d = date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else None
    print(json.dumps({k: v for k, v in build(d).items() if k not in ("html", "text")}, ensure_ascii=False, indent=1)[:2000])
