// 逐字稿內容分析（Cloudflare Workers AI 文字模型）：標題、重點詞、段落位置、建議模板與配樂情緒
// - 只收文字；逐字稿與結果只在記憶體中轉手，不寫入資料庫、檔案或記錄（錯誤記錄只記錯誤名稱）
// - 和字幕辨識共用同一套免費額度上限（asr.js 的 ai_usage），花掉的額度換算成「辨識秒數」一起計算
// - 這裡只檢查格式；「標題與重點詞必須出自逐字稿」由前端 pack.js 在繁體轉換後再驗一次
import { NEU_PER_SEC, reserve, ipKey, isQuotaError, closeToday, nextReset, utcDay } from './asr.js';

export const TEMPLATES = ['talk', 'house', 'finance', 'kara', 'news', 'vlog', 'ecom', 'cinema'];
export const MOODS = ['輕快', '溫馨', '動感', 'Lo-fi', '電影感', '可愛搞笑', '時尚', '科技', '浪漫', '懸疑', '運動'];
// 每百萬字元單位（token）的 neurons：[輸入, 輸出]
const MODELS = {
  q: ['@cf/qwen/qwen3-30b-a3b-fp8', 4625, 30475], g: ['@cf/google/gemma-4-26b-a4b-it', 9091, 27273], z: ['@cf/zai-org/glm-4.7-flash', 5500, 36400],
  o: ['@cf/openai/gpt-oss-20b', 18182, 27273], m: ['@cf/mistralai/mistral-small-3.1-24b-instruct', 31876, 50488],
};
const MAX_LINES = 500, MAX_CHARS = 9000, MAX_OUT = 560;

const SYSTEM = `你是台灣的短影音剪輯師。使用者會給你一支口播影片的逐字稿，每行開頭的數字是行號。請分析後只輸出 JSON，用台灣繁體中文，不要解釋。
titles：3 個標題，每個 6 到 14 個字，角度不同（例如問句、重點結論、數字或對比），要讓人想停下來看。只能用逐字稿裡真的說過的事，不可以加入逐字稿沒有的事實、數字、地名或承諾。
keys：挑出最重要的句子，每句一個重點詞，寫成「行號:詞」，例如「3:現金流」。詞必須一字不差出現在那一行，2 到 6 個字，選名詞、數字或結論，不選「我們、這個、然後、就是」。平均分布在整支影片，最多 24 個。
hook：前 6 行裡最能讓人停下來看的那一行的行號。turn：語氣轉折或揭露重點的行號，最多 5 個。end：說出結論的行號。
template：talk 知識口播、house 房產開箱、finance 財經觀點、kara 快節奏逐字、news 新聞快報、vlog 生活日常、ecom 好物開箱、cinema 故事感，選最適合的一個。
mood：從 ${MOODS.join('、')} 選一個配樂情緒。`;
const SCHEMA = { type: 'object', properties: {
  titles: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 }, keys: { type: 'array', items: { type: 'string' }, maxItems: 24 },
  hook: { type: 'integer' }, turn: { type: 'array', items: { type: 'integer' }, maxItems: 5 }, end: { type: 'integer' },
  template: { type: 'string', enum: TEMPLATES }, mood: { type: 'string', enum: MOODS },
}, required: ['titles', 'keys', 'hook', 'turn', 'end', 'template', 'mood'] };

// 不同模型回傳的外層格式不一樣，統一取出文字或物件
export function outText(r) {
  if (!r) return ''; if (r.response != null) return r.response; const m = r.choices?.[0]?.message; if (m) return m.content ?? '';
  if (typeof r.output_text === 'string') return r.output_text; if (Array.isArray(r.output)) return r.output.flatMap((o) => (o.type === 'reasoning' ? [] : o.content || [])).map((c) => c.text || '').join(''); return '';
}
export function parseJson(x) {
  if (x && typeof x === 'object') return x; let t = String(x || '').replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[\s\S]*?(?=\{)/, ''); const e = t.lastIndexOf('}'); if (e < 0) return null; t = t.slice(0, e + 1);
  try { return JSON.parse(t); } catch (err) { return null; }
}
const NUM = /[0-9０-９]|[一二兩三四五六七八九十百千萬]{2,}|[一二兩三四五六七八九十幾][成萬千百坪年%％]/;
/* 固定輸出格式；n＝逐字稿行數。行號對外一律從 0 開始；不合格的欄位直接丟掉 */
export function clean(d, lines) {
  if (!d || typeof d !== 'object') return null; const n = lines.length, idx = (v) => { const k = Math.round(+v) - 1; return Number.isInteger(k) && k >= 0 && k < n ? k : null; }, str = (v, m) => String(v ?? '').replace(/[\r\n\t*<>]/g, '').trim().slice(0, m), seen = new Set(), keys = [];
  for (const x of Array.isArray(d.keys) ? d.keys.slice(0, 60) : []) {
    const m = typeof x === 'string' ? x.match(/^\s*(\d+)\s*[:：、.\-]?\s*(.+)$/) : x && typeof x === 'object' ? [0, x.n ?? x.line ?? x.i, x.w ?? x.word ?? x.key] : null; if (!m) continue;
    const i = idx(m[1]), w = str(m[2], 12); if (i == null || seen.has(i) || w.length < 1) continue; seen.add(i); keys.push([i, w]);
  }
  const titles = (Array.isArray(d.titles) ? d.titles : []).map((t) => str(t, 30).replace(/^["'「『\d.、\s]+|["'」』\s]+$/g, '')).filter(Boolean).slice(0, 3);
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
  const [model, IN, OUT] = MODELS[b.m] || MODELS.q, day = utcDay(), ipk = await ipKey(env, ip, day);
  const neu = ((chars * 1.2 + 900) * IN + MAX_OUT * OUT) / 1e6, sec = neu / NEU_PER_SEC, rs = await reserve(env, { ipk, job: 'a' + job, sec, neu, day }); // 先用上限扣，拿到實際用量再補差額
  if (!rs.ok) return json({ ok: false, quota: rs.why, error: rs.why === 'site' ? '今天全站的雲端額度用完了' : '你今天的雲端額度用完了', resetAt: nextReset() }, 429);
  const text = lines.map((x, i) => `${i + 1} ${x}`).join('\n'), t0 = Date.now(), input = { messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: text + (b.m === 'q' || !b.m ? '\n/no_think' : '') }], max_tokens: MAX_OUT, temperature: .3, response_format: { type: 'json_schema', json_schema: SCHEMA } };
  if (/glm|gemma|qwen/.test(model)) input.chat_template_kwargs = { enable_thinking: false }; if (/gpt-oss/.test(model)) input.reasoning = { effort: 'low' };
  let r; try { r = env.AI ? await env.AI.run(model, input) : mock(lines); }
  catch (e) {
    if (isQuotaError(e)) { await closeToday(env, day); return json({ ok: false, quota: 'site', error: '今天全站的雲端額度用完了', resetAt: nextReset() }, 429); }
    console.error('analyze', e && e.name); return json({ ok: false, error: '內容分析暫時失敗', ...(b.m ? { why: String(e && e.message || e).slice(0, 200) } : {}) }, 502); // 不記錄內容
  }
  const u = r?.usage, used = u?.prompt_tokens ? (u.prompt_tokens * IN + (u.completion_tokens || 0) * OUT) / 1e6 : neu, d = clean(parseJson(outText(r)), lines);
  if (used < neu) await env.DB.prepare('UPDATE ai_usage SET sec = MAX(0, sec - ?1), neu = MAX(0, neu - ?2) WHERE day = ?3 AND k IN (?4, ?5, ?6)').bind((neu - used) / NEU_PER_SEC, neu - used, day, 'all', ipk, 'j:a' + job).run();
  if (!d || (!d.titles.length && !d.keys.length)) return json({ ok: false, error: '內容分析沒有結果', ...(b.m ? { raw: JSON.stringify(r).slice(0, 1500) } : {}) }, 502);
  return json({ ok: true, ms: Date.now() - t0, neu: Math.round(used * 10) / 10, ...d, ...(b.m ? { usage: u } : {}) });
}
