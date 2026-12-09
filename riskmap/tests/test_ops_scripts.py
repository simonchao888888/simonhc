"""Mac 每日更新腳本的靜態檢查（不需要 Mac；python3 -m unittest tests.test_ops_scripts）。
背景：2026-12-09 第一次在 Mac mini 安裝時，macOS 內建 bash 3.2 把「$PY（」的全形括號第一個位元組
當成變數名稱的一部分，set -u 之下以 unbound variable 中止。端對端模擬測試見 tests/ops_e2e.sh。"""
import pathlib, re, subprocess, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPTS = [ROOT / 'ops/install_mac.sh', ROOT / 'ops/daily_update.sh']
BASH4_ONLY = [(rb'declare\s+-A', '關聯陣列'), (rb'\b(mapfile|readarray|coproc)\b', 'mapfile／coproc'), (rb'&>>', '&>>'), (rb'\|&', '|&'),
              (rb';;&|;&', 'case 的 ;& ;;&'), (rb'\$\{[A-Za-z_][A-Za-z0-9_]*(,,|\^\^|,|\^)\}', '大小寫轉換'), (rb'\[\[\s+-v\s', '[[ -v ]]'),
              (rb'local\s+-n', 'nameref'), (rb"printf\s+['\"]%\(", 'printf %(...)T'), (rb'\$\{[A-Za-z_][A-Za-z0-9_]*@[A-Za-z]\}', '${var@X}')]
class OpsScripts(unittest.TestCase):
    def test_every_variable_is_braced(self):
        for p in SCRIPTS:
            for i, line in enumerate(p.read_bytes().split(b'\n'), 1):
                m = re.search(rb'\$[A-Za-z_][A-Za-z0-9_]*', line)
                self.assertIsNone(m, f'{p.name}:{i} 變數要寫成 ${{VAR}}：{line.decode("utf-8", "replace").strip()[:80]}')
    def test_no_special_param_glued_to_non_ascii(self):
        for p in SCRIPTS:
            for i, line in enumerate(p.read_bytes().split(b'\n'), 1):
                self.assertIsNone(re.search(rb'\$[0-9@#?*!](?=[\x80-\xff])', line), f'{p.name}:{i}')
    def test_no_bash4_only_syntax(self):
        for p in SCRIPTS:
            code = b'\n'.join(l for l in p.read_bytes().split(b'\n') if not l.lstrip().startswith(b'#'))
            for pat, name in BASH4_ONLY:
                self.assertIsNone(re.search(pat, code), f'{p.name} 使用了 bash 4 以後才有的 {name}')
    def test_syntax(self):
        for p in SCRIPTS:
            r = subprocess.run(['bash', '-n', str(p)], capture_output=True, text=True)
            self.assertEqual(r.returncode, 0, r.stderr)
    def test_file_list_covers_pipeline(self):
        listed = [l.strip() for l in (ROOT / 'ops/mac_files.txt').read_text().splitlines() if l.strip()]
        for l in listed:
            self.assertTrue(l.startswith('riskmap/') and '..' not in l, l)
            self.assertTrue((ROOT.parent / l).is_file(), f'清單裡的檔案不存在：{l}')
        missing = {f'riskmap/pipeline/{p.name}' for p in (ROOT / 'pipeline').glob('*.py')} - set(listed)
        self.assertFalse(missing, f'mac_files.txt 漏了：{sorted(missing)}')
    def test_notifications_pass_text_as_argument(self):
        for p in SCRIPTS:
            for line in p.read_text(encoding='utf-8').splitlines():
                if 'osascript -e' in line:
                    self.assertIn("-e 'on run argv'", line, f'{p.name}：通知文字必須用參數傳入，不可拼進 AppleScript')
                    self.assertNotRegex(line.split("-e 'end run'")[0], r'\$\{?[A-Za-z0-9_]')
if __name__ == '__main__':
    unittest.main()
