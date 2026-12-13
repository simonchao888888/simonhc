"""整合者：驗證所有代理人檔案 → 重建資料 → 重算任務佇列。代理人只寫 gcases/agent_*.py，由這支腳本統一合併。
用法：python3 merge_research.py
"""
import subprocess, sys
from common import ROOT
for cmd in (['python3', 'scripts/passive_income/v10/validate_research.py'], ['python3', 'scripts/passive_income/build_data.py'], ['python3', 'scripts/passive_income/v8_reports.py'], ['python3', 'scripts/brand/make_flow_svgs.py'], ['python3', 'scripts/brand/make_og.py'], ['python3', 'scripts/passive_income/v10/gen_tasks.py']):
    print('▶', ' '.join(cmd)); r = subprocess.run(cmd, cwd=ROOT)
    if r.returncode: print('失敗，停止合併'); sys.exit(r.returncode)
