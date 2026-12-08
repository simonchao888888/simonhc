// 部署時自動產生內部金鑰（scripts/ensure-secrets.mjs）的安全測試：只新增缺少的、絕不覆寫、看不懂清單就不動。
// 用假的 wrangler 記錄呼叫，不會連到 Cloudflare。執行：node --test test/secrets.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSecretNames } from '../scripts/secret-names.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'ensure-secrets.mjs');

// 假 wrangler：`secret list` 依 LIST_MODE 回應；`secret put` 把「名稱與值長度」記到 calls.log（不記值本身）
function sandbox(listMode) {
  const dir = mkdtempSync(join(tmpdir(), 'ensure-secrets-'));
  mkdirSync(join(dir, 'node_modules', 'wrangler', 'bin'), { recursive: true });
  writeFileSync(join(dir, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), `
const fs = require('fs'); const [cmd, sub, key] = process.argv.slice(2);
const mode = ${JSON.stringify(listMode)};
if (cmd === 'secret' && sub === 'list') {
  if (mode === 'fail') { console.error('auth error'); process.exit(1); }
  if (mode === 'garbage') { console.log('⛅️ wrangler\\nsomething went wrong'); process.exit(0); }
  console.log('⛅️ wrangler 4.x\\n───\\n' + JSON.stringify(mode.map((name) => ({ name, type: 'secret_text' }))));
  process.exit(0);
}
if (cmd === 'secret' && sub === 'put') {
  const v = fs.readFileSync(0, 'utf8');
  fs.appendFileSync(${JSON.stringify(join(dir, 'calls.log'))}, key + ' ' + v.length + ' ' + /^[A-Za-z0-9+/]{43}=$/.test(v) + '\\n');
  process.exit(0);
}
process.exit(2);
`);
  writeFileSync(join(dir, 'package.json'), '{"type":"commonjs"}');
  return dir;
}
function run(dir, env) {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: dir, encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
  const calls = existsSync(join(dir, 'calls.log')) ? readFileSync(join(dir, 'calls.log'), 'utf8').trim().split('\n') : [];
  rmSync(dir, { recursive: true, force: true });
  return { status: r.status, out: r.stdout + r.stderr, calls };
}
const builds = { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' };

test('解析 wrangler secret list 輸出（含前置提示文字）', () => {
  assert.deepEqual(parseSecretNames('[{"name":"HASH_KEY","type":"secret_text"}]'), ['HASH_KEY']);
  assert.deepEqual(parseSecretNames('⛅️ wrangler 4.1\n──\n[\n  {"name":"A","type":"secret_text"},\n  {"name":"B","type":"secret_text"}\n]\n'), ['A', 'B']);
  assert.deepEqual(parseSecretNames('[]'), []);
  assert.equal(parseSecretNames('Error: not authorized'), null);
  assert.equal(parseSecretNames('[{"foo":1}]'), null);
  assert.equal(parseSecretNames(''), null);
});

test('本機或預覽分支：完全不動作', () => {
  assert.deepEqual(run(sandbox([]), {}).calls, []);
  assert.deepEqual(run(sandbox([]), { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'feature-x' }).calls, []);
});

test('正式分支且沒有金鑰：兩把都隨機產生（32 bytes base64），輸出不含金鑰值', () => {
  const r = run(sandbox([]), builds);
  assert.equal(r.status, 0);
  assert.deepEqual(r.calls, ['HASH_KEY 44 true', 'EMAIL_ENC_KEY 44 true']);
  assert.doesNotMatch(r.out, /[A-Za-z0-9+/]{43}=/);
});

test('已有金鑰：絕不覆寫，只補缺少的', () => {
  assert.deepEqual(run(sandbox(['HASH_KEY', 'EMAIL_ENC_KEY', 'RESEND_API_KEY']), builds).calls, []);
  assert.deepEqual(run(sandbox(['EMAIL_ENC_KEY']), builds).calls, ['HASH_KEY 44 true']);
});

test('讀不到或看不懂 secret 清單：不做任何變更，部署也不失敗', () => {
  const a = run(sandbox('fail'), builds);
  assert.equal(a.status, 0); assert.deepEqual(a.calls, []);
  const b = run(sandbox('garbage'), builds);
  assert.equal(b.status, 0); assert.deepEqual(b.calls, []);
});

test('GitHub Actions 手動維護：ENSURE_SECRETS=1 才動作', () => {
  assert.deepEqual(run(sandbox(['HASH_KEY']), { ENSURE_SECRETS: '1' }).calls, ['EMAIL_ENC_KEY 44 true']);
});
