// 部署時檢查 Worker 的內部金鑰；缺少才在 Cloudflare 端隨機產生並存成 Worker secret。
//
// 由 wrangler.toml 的 [build] 在每次 `wrangler deploy` 前呼叫。只在下列情況動作，其餘一律直接結束：
//   - Cloudflare Workers Builds 的正式分支（WORKERS_CI=1 且 WORKERS_CI_BRANCH=main），或
//   - 明確設定 ENSURE_SECRETS=1（GitHub Actions 的手動維護流程）。
// 本機 `wrangler dev`、預覽分支建置都不會碰到正式 Worker。
//
// 安全規則：
//   - 只處理 HASH_KEY、EMAIL_ENC_KEY 兩把「內部」金鑰（隨機 32 bytes）；不產生後台密碼、不碰寄信服務金鑰。
//   - 只新增缺少的金鑰，絕不覆寫：EMAIL_ENC_KEY 一旦更換，已加密的 Email 將無法解密。
//   - 讀不到或看不懂現有 secret 清單時，什麼都不做（寧可缺金鑰讓功能顯示「即將開放」，也不冒覆寫的風險）。
//   - 金鑰值只在記憶體中產生並直接交給 wrangler，不寫檔、不輸出到日誌。
//   - 任何錯誤都只記錄並結束（exit 0），不讓部署失敗。
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseSecretNames } from './secret-names.mjs';

const KEYS = ['HASH_KEY', 'EMAIL_ENC_KEY'];
const log = (m) => console.log(`[ensure-secrets] ${m}`);

const inBuilds = process.env.WORKERS_CI === '1' && process.env.WORKERS_CI_BRANCH === 'main';
if (!(inBuilds || process.env.ENSURE_SECRETS === '1') || process.env.ENSURE_SECRETS_RUNNING) process.exit(0);

const bin = join(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');
if (!existsSync(bin)) { log('找不到 wrangler，略過'); process.exit(0); }
const env = { ...process.env, ENSURE_SECRETS_RUNNING: '1' };
const wrangler = (args, input) => spawnSync(process.execPath, [bin, ...args], { env, input, encoding: 'utf8', timeout: 120_000 });

const list = wrangler(['secret', 'list', '--format', 'json']);
if (list.status !== 0) { log(`無法讀取現有 secret 清單（exit ${list.status}），略過，不會變更任何金鑰`); process.exit(0); }
const names = parseSecretNames(list.stdout);
if (!names) { log('secret 清單格式無法解析，略過，不會變更任何金鑰'); process.exit(0); }

for (const key of KEYS) {
  if (names.includes(key)) { log(`${key}：已存在，保留不動`); continue; }
  const put = wrangler(['secret', 'put', key], randomBytes(32).toString('base64'));
  log(put.status === 0 ? `${key}：已在 Cloudflare 端隨機產生並儲存（值不會顯示）` : `${key}：設定失敗（exit ${put.status}），下次部署會再檢查`);
}
