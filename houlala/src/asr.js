// 雲端字幕辨識（Cloudflare Workers AI，whisper-large-v3-turbo）
// - 只收 16 kHz 單聲道 WAV（PCM 16-bit 或 IMA ADPCM 壓縮），一段最長 31 秒；影片本身不會送到這裡
// - 聲音與辨識結果只在記憶體中轉手，不寫入資料庫、檔案或記錄（錯誤記錄只記錯誤名稱）
// - 只使用免費額度：全站每日總量、每個 IP 每日用量、單支影片長度都有上限；超過就拒絕，由前端改用本機辨識
export const ASR_MODEL = '@cf/openai/whisper-large-v3-turbo';
export const NEU_PER_SEC = 46.63 / 60; // 官方計價：每分鐘聲音 46.63 neurons；免費額度每日 10,000，00:00 UTC 重置
const MAX_CHUNK = 31;

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
export const utcDay = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const nextReset = (t = Date.now()) => Date.parse(utcDay(t) + 'T00:00:00Z') + 86400e3;

export const limits = (env) => ({
  site: +env.AI_SITE_NEURONS || 9000, // 全站每日 neurons 上限（免費額度 10,000，留 1,000 緩衝）
  ip: +env.ASR_IP_SECONDS || 10800, // 每個 IP 每日秒數
  job: +env.ASR_JOB_SECONDS || 1200, // 單支影片最長秒數
});

// ---------- 用量（D1：只存日期、每日換鹽的 IP 代碼、秒數；不含任何內容）----------
let tableReady = false, saltDay = '', saltVal = '';
async function ensure(env) {
  if (tableReady) return;
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS ai_usage (day TEXT NOT NULL, k TEXT NOT NULL, sec REAL NOT NULL DEFAULT 0, neu REAL NOT NULL DEFAULT 0, PRIMARY KEY (day, k))').run();
  tableReady = true;
}
// 每天一把隨機鹽，隔天連同 IP 代碼一起刪除，之後就無法比對回原本的 IP
async function daySalt(env, day) {
  if (saltDay === day && saltVal) return saltVal;
  const key = 'ai_salt:' + day, r = await env.DB.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO NOTHING').bind(key, hex(crypto.getRandomValues(new Uint8Array(16)))).run();
  if (r.meta.changes) {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM settings WHERE k LIKE 'ai_salt:%' AND k != ?1").bind(key),
      env.DB.prepare("DELETE FROM ai_usage WHERE day < ?1 AND k != 'all'").bind(day),
    ]);
  }
  saltVal = (await env.DB.prepare('SELECT v FROM settings WHERE k = ?1').bind(key).first()).v; saltDay = day;
  return saltVal;
}
export async function ipKey(env, ip, day = utcDay()) { await ensure(env); return 'i:' + (await sha(await daySalt(env, day) + '|' + ip)).slice(0, 32); }

/* 先扣再用：三個上限在同一句 SQL 內檢查，全部通過才會寫入（同時送出多段也不會超過） */
export async function reserve(env, { ipk, job, sec, neu, day = utcDay() }) {
  const L = limits(env);
  const r = await env.DB.prepare(`INSERT INTO ai_usage (day, k, sec, neu)
    SELECT ?1, v.k, ?4, ?5 FROM (SELECT 'all' AS k UNION ALL SELECT ?2 UNION ALL SELECT ?3) AS v
    WHERE NOT EXISTS (SELECT 1 FROM ai_usage WHERE day = ?1 AND k = 'closed')
      AND COALESCE((SELECT neu FROM ai_usage WHERE day = ?1 AND k = 'all'), 0) + ?5 <= ?6
      AND COALESCE((SELECT sec FROM ai_usage WHERE day = ?1 AND k = ?2), 0) + ?4 <= ?7
      AND COALESCE((SELECT sec FROM ai_usage WHERE day = ?1 AND k = ?3), 0) + ?4 <= ?8
    ON CONFLICT(day, k) DO UPDATE SET sec = sec + excluded.sec, neu = neu + excluded.neu`)
    .bind(day, ipk, 'j:' + job, sec, neu, L.site, L.ip, L.job * 1.03).run(); // 單支上限留 3%：每段聲音的長度會進位
  if (r.meta.changes) return { ok: true };
  const u = await usage(env, ipk, day, job);
  return { ok: false, why: u.closed || u.siteNeu + neu > L.site ? 'site' : u.ipSec + sec > L.ip ? 'ip' : 'job' };
}
// 辨識失敗：退還這個 IP 與這支影片的用量；全站總量不退（無法確定平台是否已計費，寧可少用）
export const refund = (env, { ipk, job, sec, day = utcDay() }) => env.DB.prepare('UPDATE ai_usage SET sec = MAX(0, sec - ?1) WHERE day = ?2 AND k IN (?3, ?4)').bind(sec, day, ipk, 'j:' + job).run();
export async function usage(env, ipk, day = utcDay(), job = '') {
  await ensure(env);
  const { results } = await env.DB.prepare("SELECT k, sec, neu FROM ai_usage WHERE day = ?1 AND k IN ('all', 'closed', ?2, ?3)").bind(day, ipk, 'j:' + job).all();
  const g = (k) => results.find((r) => r.k === k) || { sec: 0, neu: 0 };
  return { siteNeu: g('all').neu, siteSec: g('all').sec, ipSec: g(ipk).sec, jobSec: g('j:' + job).sec, closed: results.some((r) => r.k === 'closed') };
}
// 平台回覆「免費額度用完」時，當天不再嘗試（也避免帳號若是付費方案時產生費用）
export const closeToday = (env, day = utcDay()) => env.DB.prepare("INSERT INTO ai_usage (day, k) VALUES (?1, 'closed') ON CONFLICT(day, k) DO NOTHING").bind(day).run();
export const isQuotaError = (e) => /neuron|daily free|allocation|quota|\b4006\b|\b3036\b/i.test(String(e && e.message || e));

// ---------- 聲音格式 ----------
/* 讀 WAV 標頭：回傳 { sec } 或 { error }；秒數由資料長度計算，不採信前端自報的數字 */
export function readWav(u8) {
  if (u8.length < 60) return { error: '聲音資料太短' };
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), tag = (o) => String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return { error: '聲音格式不正確' };
  let o = 12, f = null, data = 0;
  while (o + 8 <= u8.length) {
    const t = tag(o), n = dv.getUint32(o + 4, true);
    if (t === 'fmt ') f = { fmt: dv.getUint16(o + 8, true), ch: dv.getUint16(o + 10, true), sr: dv.getUint32(o + 12, true), align: dv.getUint16(o + 20, true), bits: dv.getUint16(o + 22, true) };
    if (t === 'data') { data = Math.min(n, u8.length - o - 8); break; }
    o += 8 + n + (n & 1);
  }
  if (!f || !data) return { error: '聲音格式不正確' };
  if (f.ch !== 1 || f.sr !== 16000) return { error: '只接受 16 kHz 單聲道' };
  let sec;
  if (f.fmt === 1 && f.bits === 16) sec = data / 2 / f.sr;
  else if (f.fmt === 0x11 && f.bits === 4 && f.align >= 32 && f.align <= 4096) sec = Math.ceil(data / f.align) * ((f.align - 4) * 2 + 1) / f.sr;
  else return { error: '只接受 PCM 或 IMA ADPCM' };
  return sec > MAX_CHUNK ? { error: `一段最長 ${MAX_CHUNK} 秒` } : { sec };
}
function b64(u8) {
  if (typeof u8.toBase64 === 'function') return u8.toBase64();
  let s = ''; for (let i = 0; i < u8.length; i += 32766) s += btoa(String.fromCharCode.apply(null, u8.subarray(i, i + 32766))); return s; // 32766 是 3 的倍數，可以直接相接
}
const r3 = (n) => (Number.isFinite(+n) ? Math.round(+n * 1000) / 1000 : null);
// 只留需要的欄位
function slim(r) {
  return (r.segments || []).map((g) => ({ s: r3(g.start), e: r3(g.end), t: String(g.text || ''), np: r3(g.no_speech_prob), lp: r3(g.avg_logprob), cr: r3(g.compression_ratio),
    w: Array.isArray(g.words) ? g.words.map((w) => [String(w.word || ''), r3(w.start), r3(w.end)]) : null }));
}
// 本機開發沒有 Workers AI：用固定句子模擬（只在 ASR_MOCK=1 的 dev 環境）
function mock(sec, mode) {
  if (mode === 'fail') throw new Error('AiError: 3040: Capacity temporarily exceeded');
  if (mode === 'quota') throw new Error('AiError: 4006: you have used up your daily free allocation of 10,000 neurons');
  const t = ['大家好', '今天跟大家聊一聊房價', '記得看到最後'], n = Math.max(1, Math.floor(sec / 4)), segments = [];
  for (let i = 0; i < n; i++) { const text = t[i % 3], s = i * 4 + .3, d = 2.6 / [...text].length; segments.push({ start: s, end: s + 2.6, text, words: [...text].map((w, j) => ({ word: w, start: s + j * d, end: s + (j + 1) * d })) }); }
  return { text: segments.map((x) => x.text).join(''), segments };
}

/* 請求內容：[4 位元組 JSON 長度][JSON {job, words}][WAV]。常用詞放在內容裡，不放網址或標頭，避免被存取記錄留下 */
export async function handleAsr(request, env, ip, json, err) {
  if (!env.AI && env.ASR_MOCK !== '1') return err('雲端辨識尚未啟用', 503);
  const len = +request.headers.get('content-length') || 0; if (len > 1100000) return err('聲音資料太大', 413);
  const ab = await request.arrayBuffer(); if (ab.byteLength > 1100000 || ab.byteLength < 70) return err('聲音資料大小不正確', 413);
  const n = new DataView(ab).getUint32(0, true); if (n > 4000 || n + 60 > ab.byteLength) return err('請求格式不正確');
  let head; try { head = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n))); } catch (e) { return err('請求格式不正確'); }
  const job = String(head.job || ''); if (!/^[a-z0-9]{8,40}$/i.test(job)) return err('請求格式不正確');
  const wav = new Uint8Array(ab, 4 + n), info = readWav(wav); if (info.error) return err(info.error);
  const day = utcDay(), sec = Math.max(1, info.sec), neu = sec * NEU_PER_SEC, ipk = await ipKey(env, ip, day);
  const rs = await reserve(env, { ipk, job, sec, neu, day });
  if (!rs.ok) return json({ ok: false, quota: rs.why, error: { site: '今天全站的雲端辨識額度用完了', ip: '你今天的雲端辨識額度用完了', job: '單支影片最長 20 分鐘' }[rs.why], resetAt: nextReset() }, 429);
  const words = (Array.isArray(head.words) ? head.words : []).map((w) => String(w).replace(/[\s，,、。]+/g, '').slice(0, 12)).filter(Boolean).slice(0, 40);
  const input = { audio: b64(wav), task: 'transcribe', language: 'zh', beam_size: 5, condition_on_previous_text: false, vad_filter: false,
    initial_prompt: `以下是台灣的繁體中文影片字幕，有標點符號。${words.length ? `可能出現：${words.join('、')}。` : ''}` };
  const o = head.opt || {}; // 調校參數（只接受白名單）
  if (typeof o.vad === 'boolean') input.vad_filter = o.vad; if ([1, 2, 3, 5].includes(o.beam)) input.beam_size = o.beam; if (o.noPrompt) delete input.initial_prompt;
  const t0 = Date.now();
  let r;
  try { r = env.AI ? await env.AI.run(ASR_MODEL, input) : mock(info.sec, o.mock); }
  catch (e) {
    await refund(env, { ipk, job, sec, day });
    if (isQuotaError(e)) { await closeToday(env, day); return json({ ok: false, quota: 'site', error: '今天全站的雲端辨識額度用完了', resetAt: nextReset() }, 429); }
    console.error('asr', e && e.name); // 不記錄內容
    return err('雲端辨識暫時失敗', 502);
  }
  return json({ ok: true, sec: r3(info.sec), ms: Date.now() - t0, segs: slim(r), text: String(r.text || '') });
}
export async function handleQuota(env, ip, json) {
  const on = !!env.AI || env.ASR_MOCK === '1'; if (!on) return json({ ok: true, on: false });
  const L = limits(env), u = await usage(env, await ipKey(env, ip));
  const siteLeft = u.closed ? 0 : Math.max(0, Math.floor((L.site - u.siteNeu) / NEU_PER_SEC));
  return json({ ok: true, on: true, ipLeft: Math.max(0, Math.floor(L.ip - u.ipSec)), siteLeft, jobMax: L.job, resetAt: nextReset() });
}
