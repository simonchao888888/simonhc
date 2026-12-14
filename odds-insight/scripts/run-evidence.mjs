// 實際執行全部數學測試與求解器，並把「真實的執行結果與時間」寫入 src/data/test-evidence.json。
// 研究證據中心顯示的測試時間與結果只來自這個檔案；未執行的項目不會出現，失敗會如實記錄為失敗。
// 用法：npm run evidence（建議在 npm run build 之前執行）
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const tmp = mkdtempSync(join(tmpdir(), 'oi-evidence-'));
const sh = (c, opts = {}) => execSync(c, { encoding: 'utf8', maxBuffer: 64 << 20, ...opts });
const results = [];
async function step(name, command, fn) {
  const t0 = Date.now();
  let passed = false, detail = '';
  try { ({ passed, detail } = await fn()); } catch (e) { passed = false; detail = String(e.message ?? e).split('\n').slice(0, 6).join(' ').slice(0, 400); }
  results.push({ name, command, passed, detail, durationMs: Date.now() - t0 });
  console.log(`${passed ? '通過' : '失敗'}｜${name}｜${detail}`);
}
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

await step('TypeScript 型別檢查', 'npx tsc --noEmit', () => { sh('npx tsc --noEmit'); return { passed: true, detail: '0 個型別錯誤' }; });

await step('TypeScript 數學引擎單元測試（Vitest）', 'npx vitest run', () => {
  const out = join(tmp, 'vitest.json');
  try { sh(`npx vitest run --reporter=json --outputFile=${out}`, { stdio: 'pipe' }); } catch { /* 失敗時仍讀取報告 */ }
  const j = JSON.parse(readFileSync(out, 'utf8'));
  return { passed: j.numFailedTests === 0 && j.numTotalTests > 0, detail: `${j.numPassedTests}/${j.numTotalTests} 項通過` };
});

await step('Python 數學測試（pytest）', 'python3 -m pytest -q python/', () => {
  let out = '', ok = true;
  try { out = sh('python3 -m pytest -q python/ -p no:cacheprovider', { stdio: 'pipe' }); } catch (e) { out = String(e.stdout ?? ''); ok = false; }
  const m = out.match(/(\d+) passed/), f = out.match(/(\d+) failed/);
  return { passed: ok && !!m && !f, detail: `${m ? m[1] : 0} 項通過${f ? `、${f[1]} 項失敗` : ''}` };
});

await step('Python Fraction 交叉核算（31 項）重新計算並比對', 'python3 python/oi_math.py', () => {
  const fresh = JSON.parse(sh('python3 python/oi_math.py'));
  const saved = JSON.parse(readFileSync('src/data/python-crosscheck.json', 'utf8'));
  return { passed: sameJson(fresh, saved), detail: `${Object.keys(fresh).length} 項，與網站使用的 python-crosscheck.json ${sameJson(fresh, saved) ? '完全相同' : '不同'}` };
});

await step('21 點無限副牌模型（Python）重新計算並比對', 'python3 python/blackjack_inf.py', () => {
  const fresh = JSON.parse(sh('python3 python/blackjack_inf.py'));
  const saved = JSON.parse(readFileSync('src/data/blackjack-python.json', 'utf8'));
  return { passed: sameJson(fresh, saved), detail: `S17 莊家優勢 ${fresh['blackjack-inf-s17'].house_edge_pct}%、H17 ${fresh['blackjack-inf-h17'].house_edge_pct}%，與已發布資料${sameJson(fresh, saved) ? '相同' : '不同'}` };
});

await step('三張撲克 Ante/Play C 求解器重新編譯、執行並比對', 'cc -O2 python/tcp_solver.c && ./tcp_solver', () => {
  sh(`cc -O2 -o ${tmp}/tcp python/tcp_solver.c`);
  const fresh = JSON.parse(sh(`${tmp}/tcp`));
  const saved = JSON.parse(readFileSync('src/data/tcp-solver.json', 'utf8'));
  return { passed: sameJson(fresh, saved), detail: `表 A 期望值分子 ${fresh.A.ev_num} ÷ ${fresh.A.den}，與已發布資料${sameJson(fresh, saved) ? '相同' : '不同'}` };
});

await step('三張撲克 Ante/Play Python（numpy）獨立重算並比對 C 結果', 'python3 python/tcp_check.py', () => {
  const out = sh(`cd ${tmp} && python3 ${process.cwd()}/python/tcp_check.py ${process.cwd()}/src/data/tcp-solver.json`);
  return { passed: out.includes('C 與 Python 結果完全一致'), detail: out.split('\n')[0] };
});

await step('電子撲克 C 求解器重新編譯、執行並比對', 'cc -O2 python/vp_solver.c && ./vp_solver', () => {
  sh(`cc -O2 -o ${tmp}/vp python/vp_solver.c`);
  const fresh = JSON.parse(sh(`${tmp}/vp`));
  const saved = JSON.parse(readFileSync('src/data/vp-solver.json', 'utf8'));
  return { passed: sameJson(fresh, saved), detail: `9/6 返還率 ${fresh['9/6'].rtp}、8/5 ${fresh['8/5'].rtp}，與已發布資料${sameJson(fresh, saved) ? '相同' : '不同'}` };
});

await step('德州撲克經典牌局 C 求解器（21 組 5 張演算法）重新編譯、執行並比對', 'cc -O2 python/holdem_solver.c && ./holdem < python/holdem-hands.txt', () => {
  sh(`cc -O2 -o ${tmp}/holdem python/holdem_solver.c`);
  const fresh = JSON.parse(sh(`${tmp}/holdem < python/holdem-hands.txt`));
  const saved = JSON.parse(readFileSync('src/data/holdem-replays.json', 'utf8'));
  const known = [1302540, 1098240, 123552, 54912, 10200, 5108, 3744, 624, 40];
  const okCats = sameJson(fresh.five_card_categories, known), okHands = sameJson(fresh.hands, saved);
  return { passed: okCats && okHands, detail: `5 張牌型組合數${okCats ? '等於' : '不等於'}公認數字；${Object.keys(fresh.hands).length} 手牌 × 4 個時點與網站快照${okHands ? '完全相同' : '不同'}` };
});

await step('德州撲克經典牌局 Python（第三套寫法）重算翻牌後各街並比對', 'python3 python/holdem_check.py', () => {
  const out = sh('python3 python/holdem_check.py python/holdem-hands.txt src/data/holdem-replays.json');
  const last = out.trim().split('\n').pop();
  return { passed: last.includes('完全一致'), detail: last };
});

const ver = (c) => { try { return sh(c).split('\n')[0].trim(); } catch { return '未知'; } };
const evidence = {
  runAt: new Date().toISOString(),
  environment: { node: process.version, python: ver('python3 --version'), cc: ver('cc --version'), os: ver('uname -sr') },
  passed: results.filter((r) => r.passed).length,
  total: results.length,
  results,
};
writeFileSync('src/data/test-evidence.json', JSON.stringify(evidence, null, 1) + '\n');
console.log(`\n${evidence.passed}/${evidence.total} 項通過，已寫入 src/data/test-evidence.json`);
if (evidence.passed !== evidence.total) process.exitCode = 1;
