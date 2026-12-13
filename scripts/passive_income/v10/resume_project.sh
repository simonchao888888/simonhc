#!/usr/bin/env bash
# 新的工作階段接手：讀規格與進度 → 重算佇列 → 列出下一批 → 驗證。不會啟動背景常駐程式。
set -e
cd "$(dirname "$0")/../../.."
echo "== 規格：docs/passive-income/MASTER_SPEC.md；阻塞：docs/passive-income/BLOCKERS.md"
python3 scripts/passive_income/v10/gen_tasks.py | head -25
python3 scripts/passive_income/v10/run_research_queue.py --batch 8
python3 scripts/passive_income/v10/validate_research.py
