#!/usr/bin/env python3
"""檢查人工判讀新聞（src/data/news.json）是否過期。
過期條件：最新一則判讀超過 10 天，或央行理監事會月份（3/6/9/12 月）已過 20 日卻還沒有當季會議紀錄。
過期時輸出提醒文字並以 exit 1 結束，讓 GitHub Actions 開 Issue 通知站長。"""
import json, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

d = json.load(open(Path(__file__).parent.parent / "src/data/news.json", encoding="utf-8"))
today = datetime.now(timezone(timedelta(hours=8))).date()
latest = max(n["date"] for n in d["news"])
age = (today - datetime.strptime(latest, "%Y-%m-%d").date()).days
problems = []
if age > 10:
    problems.append(f"「今日房市焦點」最新一則判讀是 {latest}，已經 {age} 天沒有更新。")
q_month = max(m for m in (3, 6, 9, 12) if m <= today.month) if today.month >= 3 else 12
q_year = today.year if today.month >= 3 else today.year - 1
meet = f"{q_year}-{q_month:02d}"
passed = not (q_year == today.year and q_month == today.month and today.day < 20)
if passed and not any(m["date"].startswith(meet) for m in d["meetings"]):
    problems.append(f"{q_year} 年 {q_month} 月央行理監事會還沒有寫進政策頁（meetings）。")
if problems:
    print("\n".join(problems))
    sys.exit(1)
print(f"OK：最新判讀 {latest}（{age} 天前），{meet} 理監事會已收錄或尚未召開")
