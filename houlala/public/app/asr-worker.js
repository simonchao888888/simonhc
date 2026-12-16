// 自動辨識字幕：在瀏覽器背景執行 Whisper（transformers.js），聲音不會上傳
// 模型第一次使用時從 Hugging Face 下載並快取在瀏覽器
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';

env.allowLocalModels = false;
env.useBrowserCache = true;

let asr = null, cur = '';
const post = (o) => self.postMessage(o);

async function load(model) {
  if (asr && cur === model) return asr;
  if (asr) { try { await asr.dispose(); } catch (e) {} asr = null; }
  const files = {};
  const progress = (p) => {
    if (p.status === 'progress' && p.file) { files[p.file] = [p.loaded || 0, p.total || 0]; const a = Object.values(files); const loaded = a.reduce((s, x) => s + x[0], 0), total = a.reduce((s, x) => s + x[1], 0); post({ type: 'load', loaded, total }); }
  };
  let device = 'wasm';
  try { if (self.navigator?.gpu && (await self.navigator.gpu.requestAdapter())) device = 'webgpu'; } catch (e) {}
  const opts = device === 'webgpu'
    ? { device, dtype: { encoder_model: 'fp32', decoder_model_merged: 'q4' }, progress_callback: progress }
    : { device, dtype: 'q8', progress_callback: progress };
  try { asr = await pipeline('automatic-speech-recognition', model, opts); }
  catch (e) {
    if (device !== 'webgpu') throw e;
    device = 'wasm'; asr = await pipeline('automatic-speech-recognition', model, { device, dtype: 'q8', progress_callback: progress });
  }
  cur = model; post({ type: 'ready', device });
  return asr;
}

self.onmessage = async (e) => {
  const { id, audio, model } = e.data;
  try {
    const p = await load(model);
    post({ type: 'run', id });
    const out = await p(audio, { language: 'chinese', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
    post({ type: 'done', id, chunks: (out.chunks || []).map((c) => ({ s: c.timestamp[0], e: c.timestamp[1], text: c.text })), text: out.text });
  } catch (err) {
    post({ type: 'error', id, message: String(err && err.message || err) });
  }
};
