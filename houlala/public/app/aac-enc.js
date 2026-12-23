// 備援的 AAC 聲音編碼（背景執行緒）：瀏覽器沒有內建 AAC 編碼器時才載入（例如 iOS 16.4～18 的 Safari）
// 輸入 48 kHz 雙聲道，輸出一格一格的原始 AAC（去掉 ADTS 標頭，直接放進 MP4）
const post = (m, t) => self.postMessage(m, t || []);
let M = null, h = 0, skip = 0, rate = 48000;
function drain() {
  const len = M._ae_output_len(h); if (!len) return null;
  const p = M._ae_output_ptr(h), u = M.HEAPU8.subarray(p, p + len), sizes = [], out = new Uint8Array(len); let i = 0, o = 0;
  while (i + 7 <= len) { // ADTS：每格 7 位元組標頭＋資料
    const L = ((u[i + 3] & 3) << 11) | (u[i + 4] << 3) | (u[i + 5] >> 5); if (L < 7 || i + L > len) break;
    out.set(u.subarray(i + 7, i + L), o); o += L - 7; sizes.push(L - 7); i += L;
  }
  M._ae_output_reset(h); return { sizes, data: out.slice(0, o) };
}
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === 'init') {
      M = await (await import('./vendor/aac.wasm.mjs')).default(); rate = m.rate;
      h = M._ae_create(m.rate, 2, m.bitrate); if (!h) throw new Error('AAC 編碼器無法啟動（' + M._ae_error() + '）');
      skip = M._ae_delay(h); // 編碼器會讓聲音晚一格：先丟掉相同長度的開頭，聲音和畫面才會對齊
      post({ type: 'ready', frame: M._ae_frame_length(h) });
    } else if (m.type === 'pcm') {
      let l = m.l, r = m.r; if (skip) { const k = Math.min(skip, l.length); l = l.subarray(k); r = r.subarray(k); skip -= k; }
      for (let i = 0; i < l.length; i += rate) {
        const a = l.subarray(i, i + rate), b = r.subarray(i, i + rate), n = a.length, k = M._ae_input(h, n) >> 2;
        M.HEAPF32.set(a, k); M.HEAPF32.set(b, k + n); const c = M._ae_encode(h, n); if (c < 0) throw new Error('AAC 編碼失敗（' + c + '）');
      }
      const d = drain(); post({ type: 'out', id: m.id, ...(d || { sizes: [], data: new Uint8Array(0) }) }, d ? [d.data.buffer] : []);
    } else if (m.type === 'end') {
      const c = M._ae_flush(h); if (c < 0) throw new Error('AAC 編碼失敗（' + c + '）');
      const d = drain(); M._ae_destroy(h); h = 0; post({ type: 'out', id: m.id, ...(d || { sizes: [], data: new Uint8Array(0) }) }, d ? [d.data.buffer] : []);
    }
  } catch (err) { post({ type: 'error', message: String(err && err.message || err) }); }
};
