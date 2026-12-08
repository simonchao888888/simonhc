"""判斷這次執行對 src/data 的變動是否「實質」（給每 15 分鐘的事件排程決定要不要 commit）。

每次執行都會更新時間戳、重要性分數（含時效）、執行紀錄；若這些也 commit，main 每天會多出近百個 commit，
並觸發同樣次數的網站重建。實質變動才值得立刻發布：
  - 事件／待審清單的項目增減，或標題、連結、查證結果、AI 摘要等內容改變（不看分數與擷取時間）
  - 指標數值、資料期間或狀態改變（不看擷取時間）
  - 來源健康狀態改變（正常 ↔ 錯誤）
  - 新增或刪除檔案、或其他資料檔有非時間戳的變動
只有時間戳／分數／執行紀錄變動時回傳 False，由工作流程改成「每小時最多保存一次心跳」。

用法（在 finance-lab/ 執行，需先 git add src/data）：
  python3 -m pipeline.changes   → exit 0：有實質變動；exit 1：只有時間戳等變動
"""
from __future__ import annotations
import json, subprocess, sys

LOG_FILES = {"automation_log.json", "automation_jobs.json", "sources_health_view.json", "probe.json", "media_usage.json", "ai_usage.json"}
TIME_KEYS = {"updated_at", "generated_at", "at", "fetched_at", "collected_at", "checked_at", "last_checked"}
ITEM_VOLATILE = TIME_KEYS | {"score", "scores"}


def _strip(obj, keys):
    if isinstance(obj, dict):
        return {k: _strip(v, keys) for k, v in obj.items() if k not in keys}
    if isinstance(obj, list):
        items = [_strip(v, keys) for v in obj]
        if items and all(isinstance(v, dict) and "id" in v for v in items):
            items.sort(key=lambda v: str(v["id"]))   # 依分數排序的清單：順序變動不算實質變動
        return items
    return obj


def normalize(name: str, obj):
    """把一個資料檔轉成「只含實質內容」的形式；兩版 normalize 後相同就代表沒有實質變動。"""
    base = name.rsplit("/", 1)[-1]
    if base in LOG_FILES:
        return None
    if base == "sources_health.json" and isinstance(obj, dict):
        return {k: (v or {}).get("health_status") for k, v in obj.items()}
    return _strip(obj, ITEM_VOLATILE)


def meaningful(name: str, old_text: str | None, new_text: str | None) -> bool:
    base = name.rsplit("/", 1)[-1]
    if base in LOG_FILES:
        return False
    if old_text is None or new_text is None:      # 新增或刪除檔案
        return True
    try:
        return normalize(name, json.loads(old_text)) != normalize(name, json.loads(new_text))
    except json.JSONDecodeError:
        return old_text != new_text


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def staged_changes(path: str = "src/data") -> list[tuple[str, str]]:
    """回傳 [(狀態, 路徑)]，路徑相對於目前資料夾；狀態 A／M／D（rename 視為刪除＋新增）。"""
    out = []
    for line in _git("diff", "--cached", "--name-status", "--no-renames", "--relative", "--", path).splitlines():
        st, _, p = line.partition("\t")
        out.append((st[:1], p))
    return out


def _show(spec: str) -> str | None:
    r = subprocess.run(["git", "show", spec], capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else None


def has_meaningful_changes(path: str = "src/data") -> tuple[bool, list[str]]:
    reasons = []
    for st, p in staged_changes(path):
        old = None if st == "A" else _show(f"HEAD:./{p}")
        new = None if st == "D" else _show(f":./{p}")      # 暫存區版本
        if meaningful(p, old, new):
            reasons.append(f"{st} {p}")
    return bool(reasons), reasons


if __name__ == "__main__":
    ok, why = has_meaningful_changes()
    print("有實質變動：" + "、".join(why) if ok else "只有時間戳／分數／執行紀錄變動")
    sys.exit(0 if ok else 1)
