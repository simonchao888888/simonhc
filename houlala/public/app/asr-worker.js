// 本機隱私模式的字幕辨識：在瀏覽器背景執行 Whisper（transformers.js），聲音與文字都不離開這台裝置
// 模型第一次使用時從 Hugging Face 下載並快取在瀏覽器
// Whisper 每次都以 30 秒為單位計算，所以一次給接近 30 秒的聲音，請模型標出每句的時間，不再把短句一段段分開算
// 不用 pipeline（長段落時常陷入重複迴圈），直接呼叫模型：限制輸出長度、禁止重複片語、可加「常用詞」提示
const post = (o) => self.postMessage(o);
let T = null;
try {
  T = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm');
  T.env.allowLocalModels = false;
  T.env.useBrowserCache = true;
  post({ type: 'hello' });
} catch (e) {
  post({ type: 'fatal', stage: 'import', message: String(e && e.message || e) });
}

let cur = '', proc = null, mdl = null, ids = null, device = 'wasm';
async function load(model, lite, gpu) {
  if (mdl && cur === model + gpu) return;
  if (mdl) { try { await mdl.dispose(); } catch (e) {} mdl = null; }
  const files = {};
  const progress_callback = (p) => {
    if (p.status === 'progress' && p.file) { files[p.file] = [p.loaded || 0, p.total || 0]; const a = Object.values(files); post({ type: 'load', loaded: a.reduce((s, x) => s + x[0], 0), total: a.reduce((s, x) => s + x[1], 0) }); }
  };
  // 沒有跨來源隔離時瀏覽器只給一個執行緒；手機（lite）固定用一個，最省記憶體
  try { const w = T.env.backends?.onnx?.wasm; if (w && lite) w.numThreads = 1; } catch (e) {}
  let ad = null; device = 'wasm';
  if (gpu) { try { ad = await self.navigator?.gpu?.requestAdapter(); if (ad) device = 'webgpu'; } catch (e) {} }
  proc = await T.AutoProcessor.from_pretrained(model, { progress_callback });
  // 手機的 GPU 支援半精度時用半精度模型（下載量與記憶體約一半）
  const half = lite && !!ad?.features?.has?.('shader-f16'), dtype = half ? { encoder_model: 'fp16', decoder_model_merged: 'q4f16' } : { encoder_model: 'fp32', decoder_model_merged: 'q4' };
  if (device === 'webgpu') post({ type: 'gpu', on: true });
  try { mdl = await T.WhisperForConditionalGeneration.from_pretrained(model, { device, dtype: device === 'webgpu' ? dtype : 'q8', progress_callback }); }
  catch (e) {
    if (device !== 'webgpu') throw e;
    post({ type: 'gpu', on: false, bad: true }); device = 'wasm';
    mdl = await T.WhisperForConditionalGeneration.from_pretrained(model, { device, dtype: 'q8', progress_callback });
  }
  const [SOP, SOT, ZH, TR, NOTS, EOT] = proc.tokenizer.convert_tokens_to_ids(['<|startofprev|>', '<|startoftranscript|>', '<|zh|>', '<|transcribe|>', '<|notimestamps|>', '<|endoftext|>']);
  ids = { SOP, SOT, ZH, TR, NOTS, EOT }; cur = model + gpu;
  post({ type: 'ready', device });
}
// 提示詞被模型「照念」：同一個常用詞在一段裡出現太多次
const echo = (t, words) => (words || []).some((w) => w && t.split(w).length > 4);
// 結果太短或幾乎都是重複的字，視為失敗（len 是有人講話的秒數）
const bad = (t, len) => { const c = [...t.replace(/[\s，。、,.!?！？【】「」]/g, '')]; return c.length < Math.max(2, len * 1.2) || new Set(c).size < Math.min(40, c.length) * .3; };
// 解讀時間標記：<|0.00|>文字<|3.20|><|3.20|>文字<|6.10|>
function parse(arr, len) {
  const TB = ids.NOTS + 1, segs = []; let st = 0, buf = [];
  const flush = (e) => { const t = proc.tokenizer.decode(buf, { skip_special_tokens: true }).trim(); buf = []; if (t) segs.push({ s: Math.min(st, len), e: Math.max(Math.min(e, len), Math.min(st, len) + .1), t }); };
  for (const x of arr) { if (x >= TB) { const t = (x - TB) * .02; if (buf.length) flush(t); st = t; } else if (x < ids.EOT) buf.push(x); }
  if (buf.length) flush(len);
  return segs;
}
async function gen(feat, prompt, len) {
  const init = [ids.SOT, ids.ZH, ids.TR]; if (prompt) init.unshift(ids.SOP, ...proc.tokenizer.encode(' ' + prompt, { add_special_tokens: false }).slice(-100));
  const seq = await mdl.generate({ inputs: feat, decoder_input_ids: init, return_timestamps: true, max_new_tokens: Math.min(400, Math.round(len * 9 + 24)), no_repeat_ngram_size: 6 });
  const segs = parse((seq.tolist ? seq.tolist()[0] : seq[0]).map(Number).slice(init.length), len); return { segs, text: segs.map((x) => x.t).join('') };
}

self.onmessage = async (e) => {
  const { id, audio, model, lite, gpu, prompt, words, speech } = e.data;
  if (!T) { post({ type: 'error', id, stage: 'import', message: '語音辨識程式沒有載入成功' }); return; }
  let stage = 'model';
  try {
    await load(model, lite, !!gpu);
    stage = 'run';
    const len = audio.length / 16000, talk = Math.min(len, speech || len), { input_features } = await proc(audio);
    let r = await gen(input_features, prompt, len);
    // 最多重跑一次：不加提示詞；手機 GPU 算出來的結果不能用時，改用一般模式重算
    if (bad(r.text, talk) || (prompt && echo(r.text, words))) {
      if (device === 'webgpu' && lite) { post({ type: 'gpu', on: false, bad: true }); await load(model, lite, false); }
      const r2 = await gen(input_features, '', len); if (!bad(r2.text, talk) || r2.text.length > r.text.length) r = r2;
    }
    post({ type: 'done', id, segs: r.segs, text: r.text, device });
  } catch (err) {
    post({ type: 'error', id, stage, message: String(err && err.message || err) });
  }
};
