#!/usr/bin/env python3
"""檢查人工判讀新聞（src/data/news.json）是否過期。
過期條件：判讀新聞超過 4 天沒有檢查（排程每 3 天更新 updated），或央行理監事會月份（3/6/9/12 月）已過 20 日卻還沒有當季會議紀錄。
過期時輸出提醒文字並以 exit 1 結束，讓 GitHub Actions 開 Issue 通知站長。"""
import json, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

d = json.load(open(Path(__file__).parent.parent / "src/data/news.json", encoding="utf-8"))
today = datetime.now(timezone(timedelta(hours=8))).date()
latest = d["updated"]
age = (today - datetime.strptime(latest, "%Y-%m-%d").date()).days
problems = []
if age > 4:
    problems.append(f"判讀新聞與政策頁最後檢查是 {latest}，已經 {age} 天沒有更新（排程應每 3 天更新一次）。")
q_month = max(m for m in (3, 6, 9, 12) if m <= today.month) if today.month >= 3 else 12
q_year = today.year if today.month >= 3 else today.year - 1
meet = f"{q_year}-{q_month:02d}"
passed = not (q_year == today.year and q_month == today.month and today.day < 20)
if passed and not any(m["date"].startswith(meet) for m in d["meetings"]):
    problems.append(f"{q_year} 年 {q_month} 月央行理監事會還沒有寫進政策頁（meetings）。")
root = Path(__file__).parent.parent / "src/data"
ALL = "--all" in sys.argv  # 加 --all 才一併檢查實價登錄與樂居（GitHub Actions 用）
def days(x): return (today - datetime.strptime(x[:10], "%Y-%m-%d").date()).days
syn = json.load(open(root / "build.json", encoding="utf-8"))["meta"]["synced"]
if ALL and days(syn) > 12:
    problems.append(f"實價登錄統計最後同步是 {syn}，已經 {days(syn)} 天（內政部每月 1、11、21 日公布，應每 10 天更新）。")
lj = json.load(open(root / "leju.json", encoding="utf-8"))["checked"]
if ALL and days(lj) > 16:
    problems.append(f"預售建案的樂居對照最後檢查是 {lj}，已經 {days(lj)} 天（排程應每兩週更新）。")
if problems:
    print("\n".join(problems))
    sys.exit(1)
print(f"OK：最後檢查 {latest}（{age} 天前），{meet} 理監事會已收錄或尚未召開")
