// 把 migrations/*.sql 內嵌成 src/schema.js（Worker 首次啟動時自動建立資料表，不需另外跑 migration）
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const files = readdirSync(new URL('./migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();
const sql = files.map((f) => readFileSync(new URL(`./migrations/${f}`, import.meta.url), 'utf8')).join('\n');
const stmts = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n').split(/;\s*\n/).map((s) => s.trim()).filter((s) => s && !/^PRAGMA/i.test(s));
writeFileSync(new URL('./src/schema.js', import.meta.url), `// 由 scripts_embed_schema.mjs 自動產生，請勿手動修改\nexport const SCHEMA_VERSION = ${JSON.stringify(files.join(','))};\nexport const STATEMENTS = ${JSON.stringify(stmts, null, 1)};\n`);
console.log(`embedded ${stmts.length} statements from ${files.join(', ')}`);
