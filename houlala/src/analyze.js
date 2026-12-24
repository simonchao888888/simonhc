// 逐字稿內容分析（Cloudflare Workers AI 文字模型）：標題、重點詞、段落位置、建議模板與配樂情緒
// - 只收文字；逐字稿與結果只在記憶體中轉手，不寫入資料庫、檔案或記錄（錯誤記錄只記錯誤名稱）
// - 和字幕辨識共用同一套免費額度上限（asr.js 的 ai_usage），花掉的額度換算成「辨識秒數」一起計算
// - 這裡只檢查格式；「標題與重點詞必須出自逐字稿」由前端 pack.js 在繁體轉換後再驗一次
import { NEU_PER_SEC, reserve, ipKey, isQuotaError, closeToday, nextReset, utcDay } from './asr.js';

export const TEMPLATES = ['talk', 'house', 'finance', 'kara', 'news', 'vlog', 'ecom', 'cinema'];
export const MOODS = ['輕快', '溫馨', '動感', 'Lo-fi', '電影感', '可愛搞笑', '時尚', '科技', '浪漫', '懸疑', '運動'];
// 每百萬字元單位（token）的 neurons：[模型, 輸入, 輸出]。只用免費方案能用的模型；第一個失敗（例如下架），或尖峰時間排隊太久，才問第二個
const MODELS = [['@cf/zai-org/glm-4.7-flash', 5500, 36400], ['@cf/google/gemma-4-26b-a4b-it', 9091, 27273]];
const MAX_LINES = 500, MAX_CHARS = 9000, OUT_A = 300, OUT_B = 420, SLOW = 2600, BUSY = 600e3; let busyAt = 0; // SLOW：平常約 2 秒會回答，過了這個時間就同時問第二個模型。BUSY：十分鐘內有變慢過（例如額度剛重置的尖峰），一開始就兩個一起問，才趕得上前端的 6 秒

/* 標題與段落、重點詞分成兩個請求同時送，等待時間約少一半 */
const HEAD = '下面是一支口播影片的逐字稿，每行開頭的數字是行號。只輸出 JSON，用台灣繁體中文，不要解釋。\n';
const SYS_A = `你是台灣的短影音剪輯師。${HEAD}titles：5 個標題，每個 6 到 12 個字，角度各不相同（問句、結論、數字、對比），讓人想停下來看。字詞和數字都要取自逐字稿，不可以加入逐字稿沒有的事實、地名、數字或承諾，不寫「必看」「秘密」這類空話。
hook：前 6 行裡最能讓人停下來看的那一行的行號。turn：語氣轉折或揭露重點的行號，最多 4 個。end：說出結論的行號，不選「按讚訂閱」那種結尾。
template：talk 知識口播、house 房產開箱、finance 財經觀點、kara 快節奏逐字、news 新聞快報、vlog 生活日常、ecom 好物開箱、cinema 故事感，選最適合的一個。
mood：從 ${MOODS.join('、')} 選一個配樂情緒。`;
const SYS_B = `你是台灣的短影音字幕設計師。${HEAD}keys：挑出最值得放大變色的重點詞，寫成「行號:詞」，例如「3:現金流」。詞必須一字不差出現在那一行，2 到 6 個字，選名詞、結論或數字（連同單位，例如「1580萬」「2.5%」），不選單一個字，也不選「我們、這個、然後、就是、可以」。每兩到三行最多挑一個，從頭到尾平均分布，最多 20 個。`;
const SCHEMA_A = { type: 'object', properties: { titles: { type: 'array', items: { type: 'string' }, minItems: 5, maxItems: 5 }, hook: { type: 'integer' }, turn: { type: 'array', items: { type: 'integer' }, maxItems: 4 }, end: { type: 'integer' }, template: { type: 'string', enum: TEMPLATES }, mood: { type: 'string', enum: MOODS } }, required: ['titles', 'hook', 'turn', 'end', 'template', 'mood'] };
const SCHEMA_B = { type: 'object', properties: { keys: { type: 'array', items: { type: 'string' }, maxItems: 20 } }, required: ['keys'] };

// 不同模型回傳的外層格式不一樣，統一取出文字或物件
export function outText(r) {
  if (!r) return ''; if (r.response != null) return r.response; const m = r.choices?.[0]?.message; if (m) return m.content ?? '';
  if (typeof r.output_text === 'string') return r.output_text; if (Array.isArray(r.output)) return r.output.flatMap((o) => (o.type === 'reasoning' ? [] : o.content || [])).map((c) => c.text || '').join(''); return '';
}
export function parseJson(x) {
  if (x && typeof x === 'object') return x; let t = String(x || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[\s\S]*?(?=\{)/, ''); const e = t.lastIndexOf('}'); if (e < 0) return null; t = t.slice(0, e + 1);
  try { return JSON.parse(t); } catch (err) { return null; }
}
const half = (t) => String(t).replace(/[０-９％．]/g, (c) => (c === '％' ? '%' : c === '．' ? '.' : String.fromCharCode(c.charCodeAt(0) - 0xfee0))).replace(/(\d),(?=\d{3})/g, '$1');
const NUM = /[0-9０-９]|[一二兩三四五六七八九十百千萬]{2,}|[一二兩三四五六七八九十幾][成萬千百坪年%％]/;
/* 固定輸出格式；n＝逐字稿行數。行號對外一律從 0 開始；不合格的欄位直接丟掉 */
export function clean(d, lines) {
  if (!d || typeof d !== 'object') return null; const n = lines.length, idx = (v) => { const k = Math.round(+v) - 1; return Number.isInteger(k) && k >= 0 && k < n ? k : null; }, str = (v, m) => String(v ?? '').replace(/[\r\n\t*<>]/g, '').trim().slice(0, m), seen = new Set(), keys = [];
  for (const x of Array.isArray(d.keys) ? d.keys.slice(0, 60) : []) {
    const m = typeof x === 'string' ? x.match(/^\s*(\d+)\s*[:：、.\-]?\s*(.+)$/) : x && typeof x === 'object' ? [0, x.n ?? x.line ?? x.i, x.w ?? x.word ?? x.key] : null; if (!m) continue;
    const i = idx(m[1]), w = str(m[2], 12); if (i == null || seen.has(i) || w.length < 1) continue; seen.add(i); keys.push([i, w]);
  }
  // 標題最多 14 個字（標點不算），裡面的數字要在逐字稿出現過；字詞由前端再驗一次
  const all = half(lines.join('')), titles = [...new Set((Array.isArray(d.titles) ? d.titles : []).map((t) => str(t, 40).replace(/^(?:["'「『\s]|\d+[.、]\s*)+|["'」』\s]+$/g, '')))].filter((t) => { const n = t.replace(/[，。？！、：；…\s,.?!:;]/g, '').length; return n >= 4 && n <= 14 && (half(t).match(/\d+(?:\.\d+)?/g) || []).every((x) => all.includes(x)); }).slice(0, 3);
  return { titles, keys: keys.sort((a, b) => a[0] - b[0]), hook: idx(d.hook), turn: [...new Set((Array.isArray(d.turn) ? d.turn : [d.turn]).map(idx).filter((v) => v != null))].sort((a, b) => a - b).slice(0, 5),
    num: lines.map((t, i) => (NUM.test(t) ? i : -1)).filter((i) => i >= 0), end: idx(d.end), template: TEMPLATES.includes(d.template) ? d.template : '', mood: MOODS.includes(d.mood) ? d.mood : '' };
}
const mock = (lines) => ({ response: { titles: [lines[0], lines[lines.length >> 1], lines[lines.length - 1]].map((t) => String(t).slice(0, 14)), keys: lines.map((t, i) => (i % 2 ? '' : `${i + 1}:${[...t].slice(0, 3).join('')}`)).filter(Boolean).slice(0, 24), hook: 1, turn: [Math.min(3, lines.length)], end: lines.length, template: 'talk', mood: '輕快' } });

export async function handleAnalyze(request, env, ip, json, err) {
  if (!env.AI && env.ASR_MOCK !== '1') return err('內容分析尚未啟用', 503);
  if ((+request.headers.get('content-length') || 0) > 60000) return err('逐字稿太長', 413);
  let b; try { const t = await request.text(); if (t.length > 40000) return err('逐字稿太長', 413); b = JSON.parse(t); } catch (e) { return err('請求格式不正確'); }
  const job = String(b?.job || ''); if (!/^[a-z0-9]{8,40}$/i.test(job) || !Array.isArray(b.lines)) return err('請求格式不正確');
  const lines = b.lines.map((x) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)), chars = lines.reduce((n, x) => n + x.length + 3, 0); if (!lines.length || lines.length > MAX_LINES || chars > MAX_CHARS) return err('逐字稿長度不正確', 413);
  const day = utcDay(), ipk = await ipKey(env, ip, day), top = (M) => ((chars * 1.2 + 500) * 2 * M[1] + (OUT_A + OUT_B) * M[2]) / 1e6, neu = MODELS.reduce((n, M) => n + top(M), 0), [rs, bz] = await Promise.all([reserve(env, { ipk, job: 'a' + job, sec: neu / NEU_PER_SEC, neu, day }), env.DB.prepare("SELECT v FROM settings WHERE k = 'ai_busy'").first()]); // 先用上限扣，拿到實際用量再還差額
  if (!rs.ok) return json({ ok: false, quota: rs.why, error: rs.why === 'site' ? '今天全站的雲端額度用完了' : '你今天的雲端額度用完了', resetAt: nextReset() }, 429);
  const text = lines.map((x, i) => `${i + 1} ${x}`).join('\n'), t0 = Date.now(), busy = t0 - Math.max(busyAt, +bz?.v || 0) < BUSY, by = []; let used = 0, quota = false, slow = false;
  // 第一個模型先答；失敗就換下一個，太久沒回應就兩個一起等，誰先有結果就用誰的。還沒回答的也照上限記帳，不會少算額度
  const ask = (sys, schema, max) => new Promise((res) => {
    let k = 0, open = 0, end = false, timer; const fin = (d) => { if (end) return; end = true; clearTimeout(timer); res(d); };
    const next = async () => {
      clearTimeout(timer); if (end) return; if (k >= MODELS.length) { if (!open) fin(null); return; }
      const at = k, [model, IN, OUT] = MODELS[k++], cost = (i, o) => (i * IN + o * OUT) / 1e6, guess = cost(chars * 1.2 + 500, max); open++; used += guess; if (k < MODELS.length) { if (busy) next(); else timer = setTimeout(() => { slow = true; next(); }, SLOW); }
      try {
        const r = env.AI ? await env.AI.run(model, { messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], max_tokens: max, temperature: .3, response_format: { type: 'json_schema', json_schema: schema }, chat_template_kwargs: { enable_thinking: false } }) : mock(lines), u = r?.usage;
        if (!end) used += cost(u?.prompt_tokens ?? chars * 1.2 + 500, u?.completion_tokens ?? max) - guess; const d = parseJson(outText(r)); open--; if (d) { if (!end) by.push(at + 1); return fin(d); }
      } catch (e) { open--; if (!end) used -= guess; if (isQuotaError(e)) { quota = true; return fin(null); } if (!end) console.error('analyze', String(e && e.name || 'Error')); } // 不記錄內容
      next();
    };
    next();
  });
  const [A, B] = await Promise.all([ask(SYS_A, SCHEMA_A, OUT_A), ask(SYS_B, SCHEMA_B, OUT_B)]);
  if (quota) { await closeToday(env, day); if (!A && !B) return json({ ok: false, quota: 'site', error: '今天全站的雲端額度用完了', resetAt: nextReset() }, 429); }
  if (used < neu) await env.DB.prepare('UPDATE ai_usage SET sec = MAX(0, sec - ?1), neu = MAX(0, neu - ?2) WHERE day = ?3 AND k IN (?4, ?5, ?6)').bind((neu - used) / NEU_PER_SEC, neu - used, day, 'all', ipk, 'j:a' + job).run();
  if (slow) { busyAt = Date.now(); await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('ai_busy', ?1) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(String(busyAt)).run(); } // 只記時間
  const d = clean({ ...(A || {}), keys: B?.keys }, lines);
  if (!d || (!d.titles.length && !d.keys.length)) return json({ ok: false, error: '內容分析沒有結果' }, 502);
  return json({ ok: true, ms: Date.now() - t0, neu: Math.round(used * 10) / 10, by, ...d }); // by：兩個問題各由第幾個模型回答
}
