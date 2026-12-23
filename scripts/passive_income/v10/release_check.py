"""發布前檢查：全部測試與驗證，任何一項失敗即停止（規格第 25 節停止條件）。需先 npm run build。"""
import os, subprocess, sys
from common import ROOT
B = '/home/claude/build' if os.path.isdir('/home/claude/build') else ROOT  # 舊環境另有建置目錄；沒有就用 repo 本身
steps = [('python3 scripts/passive_income/v10/validate_research.py', ROOT), ('node tests/calc10.test.mjs', ROOT), ('node tests/pi_consistency.test.mjs', ROOT), ('node tests/search.test.mjs', ROOT), ('node tests/tools.test.mjs', ROOT),
         ('node tests/pi.test.mjs', B), ('node tests/brand.test.mjs', B), ('node tests/v8.test.mjs', B), ('python3 tests/pi_links.py', B), ('python3 tests/pi_e2e.py', B), ('node tests/pi_stage1_e2e.mjs http://localhost:8811', ROOT), ('node tests/pi_stage2_e2e.mjs http://localhost:8811', ROOT)]
fail = []
for cmd, cwd in steps:
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True)
    print(('✔ ' if r.returncode == 0 else '✘ ') + cmd); 
    if r.returncode: fail.append(cmd); print((r.stdout + r.stderr)[-800:])
print('release_check:', 'PASS' if not fail else f'FAIL {fail}'); sys.exit(1 if fail else 0)
