// 雲端辨識 API：格式檢查、每 IP／單支／全站上限、失敗退還、額度用完、不留內容
// 先開：npx wrangler dev --env dev --local --port 8801 --persist-to <空資料夾> --var ASR_IP_SECONDS:100 --var ASR_JOB_SECONDS:60 --var AI_SITE_NEURONS:140
import '../public/app/asr-audio.js';
import { execSync } from 'node:child_process';
const B = process.env.BASE || 'http://localhost:8801', PERSIST = process.env.PERSIST || '';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const { adpcmWav, SR } = globalThis.HLA;
const tone = (sec) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => .3 * Math.sin(i / 11));
const body = (head, wav) => { const h = new TextEncoder().encode(JSON.stringify(head)), u = new Uint8Array(4 + h.length + wav.length); new DataView(u.buffer).setUint32(0, h.length, true); u.set(h, 4); u.set(wav, 4 + h.length); return u; };
const send = async (head, sec, { origin = B, raw } = {}) => { const r = await fetch(B + '/api/asr', { method: 'POST', headers: { origin, 'content-type': 'application/octet-stream' }, body: raw || body(head, adpcmWav(tone(sec))) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const quota = () => fetch(B + '/api/asr/quota').then((r) => r.json());

let q = await quota(); ok(q.on && q.ipLeft === 100 && q.jobMax === 60 && q.siteLeft > 170, '查詢額度（不用登入）');
let r = await send({ job: 'jobaaaa1' }, 20); ok(r.s === 200 && r.j.segs.length === 5 && r.j.segs[0].w.length === 3, '辨識一段，回傳句子與逐字時間');
q = await quota(); ok(q.ipLeft === 79 || q.ipLeft === 80, `扣掉 20 秒（剩 ${q.ipLeft}）`);
ok((await send({ job: 'jobaaaa1' }, 20, { origin: 'https://evil.example' })).s === 403, '其他網站不能呼叫');
ok((await send({ job: '壞' }, 5)).s === 400, '工作代碼格式錯誤被拒');
ok((await send({ job: 'jobaaaa1' }, 33)).s === 400, '一段超過 31 秒被拒');
ok((await send({}, 0, { raw: new Uint8Array(5000) })).s === 400, '不是聲音檔被拒');
ok((await send({}, 0, { raw: new Uint8Array(1200000) })).s === 413, '太大的檔案被拒');
q = await quota(); const before = q.ipLeft;
r = await send({ job: 'jobaaaa1', opt: { mock: 'fail' } }, 20); ok(r.s === 502, '平台暫時失敗回 502'); q = await quota(); ok(q.ipLeft === before, '失敗會退還這個 IP 的用量');
r = await Promise.all([1, 2, 3].map(() => send({ job: 'jobaaaa1' }, 20))); ok(r.filter((x) => x.s === 200).length === 2 && r.some((x) => x.s === 429 && x.j.quota === 'job'), '同時送出：單支影片上限 60 秒，不會超過');
r = await Promise.all([1, 2, 3].map((i) => send({ job: 'jobbbbb' + i }, 20))); ok(r.filter((x) => x.s === 200).length === 1 && r.filter((x) => x.j.quota === 'ip').length === 2, '每個 IP 上限 100 秒（同時送出也不會超過）');
ok(r.find((x) => x.s === 429).j.resetAt > Date.now(), '告知重置時間');
if (PERSIST) {
  const sql = (c) => execSync(`npx wrangler d1 execute houlala-dev --env dev --local --persist-to ${PERSIST} --json --command "${c}"`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  const rows = JSON.parse(sql('SELECT * FROM ai_usage'))[0].results; ok(rows.length >= 3 && rows.every((x) => Object.keys(x).sort().join() === 'day,k,neu,sec'), '資料庫只有日期、代碼、秒數');
  ok(!/127\.0\.0\.1|local|房價|大家好/.test(JSON.stringify(rows)), '資料庫沒有 IP 原文與字幕內容');
  sql("DELETE FROM ai_usage WHERE k LIKE 'i:%'");
  r = await send({ job: 'jobccccc1' }, 25); ok(r.s === 200, '清掉 IP 用量後可再用'); r = await send({ job: 'jobccccc2' }, 30); r = await send({ job: 'jobccccc3' }, 30); ok(r.s === 429 && r.j.quota === 'site', '全站每日上限');
  sql("DELETE FROM ai_usage"); r = await send({ job: 'jobddddd1', opt: { mock: 'quota' } }, 5); ok(r.s === 429 && r.j.quota === 'site', '平台免費額度用完 → 當天停用');
  r = await send({ job: 'jobddddd2' }, 5); q = await quota(); ok(r.s === 429 && q.siteLeft === 0, '停用後不再呼叫平台');
}
