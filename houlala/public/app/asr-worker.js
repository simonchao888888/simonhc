// 自動辨識字幕：在瀏覽器背景執行 Whisper（transformers.js），聲音不會上傳
// 模型第一次使用時從 Hugging Face 下載並快取在瀏覽器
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

let cur = '', proc = null, mdl = null, ids = null;
async function load(model, lite) {
  if (mdl && cur === model) return;
  if (mdl) { try { await mdl.dispose(); } catch (e) {} mdl = null; }
  const files = {};
  const progress_callback = (p) => {
    if (p.status === 'progress' && p.file) { files[p.file] = [p.loaded || 0, p.total || 0]; const a = Object.values(files); post({ type: 'load', loaded: a.reduce((s, x) => s + x[0], 0), total: a.reduce((s, x) => s + x[1], 0) }); }
  };
  // 手機（lite）一律用一般模式、單執行緒，最省記憶體；電腦有 GPU 才用 GPU 加速
  try { const w = T.env.backends?.onnx?.wasm; if (w && lite) w.numThreads = 1; } catch (e) {}
  let device = 'wasm';
  if (!lite) { try { if (self.navigator?.gpu && (await self.navigator.gpu.requestAdapter())) device = 'webgpu'; } catch (e) {} }
  proc = await T.AutoProcessor.from_pretrained(model, { progress_callback });
  try {
    mdl = await T.WhisperForConditionalGeneration.from_pretrained(model, { device, dtype: device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8', progress_callback });
  } catch (e) {
    if (device !== 'webgpu') throw e;
    device = 'wasm'; mdl = await T.WhisperForConditionalGeneration.from_pretrained(model, { device, dtype: 'q8', progress_callback });
  }
  const [SOP, SOT, ZH, TR, NOTS] = proc.tokenizer.convert_tokens_to_ids(['<|startofprev|>', '<|startoftranscript|>', '<|zh|>', '<|transcribe|>', '<|notimestamps|>']);
  ids = { SOP, SOT, ZH, TR, NOTS }; cur = model;
  post({ type: 'ready', device });
}
// 結果太短或幾乎都是重複的字，視為失敗
// 提示詞被模型「照念」：同一個常用詞在一小段裡出現兩次以上
const echo = (t, words) => (words || []).some((w) => w && t.split(w).length > 2);
const bad = (t, len) => { const c = [...t.replace(/[\s，。、,.!?！？【】「」]/g, '')]; return c.length < Math.max(2, len * 1.2) || new Set(c).size < c.length * .35; };
async function gen(feat, init, len) {
  const seq = await mdl.generate({ inputs: feat, decoder_input_ids: init, max_new_tokens: Math.round(len * 8 + 12), no_repeat_ngram_size: 4 });
  const arr = (seq.tolist ? seq.tolist()[0] : seq[0]).map(Number);
  return proc.tokenizer.decode(arr.slice(init.length), { skip_special_tokens: true }).trim();
}

self.onmessage = async (e) => {
  const { id, audio, model, lite, prompt, words } = e.data;
  if (!T) { post({ type: 'error', id, stage: 'import', message: '語音辨識程式沒有載入成功' }); return; }
  let stage = 'model';
  try {
    await load(model, lite);
    stage = 'run';
    const len = audio.length / 16000, { input_features } = await proc(audio);
    const base = [ids.SOT, ids.ZH, ids.TR, ids.NOTS];
    let text;
    if (prompt) {
      const p = proc.tokenizer.encode(' ' + prompt, { add_special_tokens: false }).slice(-100);
      text = await gen(input_features, [ids.SOP, ...p, ...base], len);
      if (bad(text, len) || echo(text, words)) { const t2 = await gen(input_features, base, len); if (!bad(t2, len) || t2.length > text.length) text = t2; }
    } else text = await gen(input_features, base, len);
    post({ type: 'done', id, text });
  } catch (err) {
    post({ type: 'error', id, stage, message: String(err && err.message || err) });
  }
};
