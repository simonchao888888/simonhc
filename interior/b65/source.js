export function samplePlan() {
  const s = 80, o = 70, c = document.createElement('canvas');
  c.width = 14 * s + o * 2; c.height = 10 * s + o * 2;
  const x = c.getContext('2d'), P = (v) => o + v * s;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#111';
  const H = (y, a, b, t, gaps = []) => { const ht = (t * s) / 2; let cur = a; for (const [g0, g1] of [...gaps, [b, b]]) { if (g0 > cur) x.fillRect(P(cur) - ht, P(y) - ht, (g0 - cur) * s + ht * 2, ht * 2); cur = g1; } };
  const V = (X, a, b, t, gaps = []) => { const ht = (t * s) / 2; let cur = a; for (const [g0, g1] of [...gaps, [b, b]]) { if (g0 > cur) x.fillRect(P(X) - ht, P(cur) - ht, ht * 2, (g0 - cur) * s + ht * 2); cur = g1; } };
  H(0, 0, 14, 0.2, [[1, 3], [7.2, 9], [11, 13]]); H(10, 0, 14, 0.2, [[1.5, 6.5], [12, 13.3]]);
  V(0, 0, 10, 0.2, [[6, 8.5]]); V(14, 0, 10, 0.2, [[1, 3], [4.6, 5.6]]);
  H(4, 0, 14, 0.12, [[3.3, 4.2], [4.85, 5.65], [6.6, 7.5], [10.3, 11.2]]);
  V(4.5, 0, 4, 0.12, [[0.7, 1.5]]); V(6.3, 0, 4, 0.12); H(2.3, 4.5, 6.3, 0.12); V(10, 0, 4, 0.12);
  H(7, 11.2, 14, 0.12, [[12.9, 13.8]]); V(11.2, 7, 10, 0.12);
  // 窗（細三線）
  x.strokeStyle = '#333'; x.lineWidth = 1.5;
  const win = (x0, y0, x1, y1) => { for (const k of [-0.06, 0, 0.06]) { x.beginPath(); if (y0 === y1) { x.moveTo(P(x0), P(y0 + k)); x.lineTo(P(x1), P(y1 + k)); } else { x.moveTo(P(x0 + k), P(y0)); x.lineTo(P(x1 + k), P(y1)); } x.stroke(); } };
  win(1, 0, 3, 0); win(7.2, 0, 9, 0); win(11, 0, 13, 0); win(1.5, 10, 6.5, 10); win(12, 10, 13.3, 10); win(0, 6, 0, 8.5); win(14, 1, 14, 3);
  // 門片與開門弧線
  x.lineWidth = 3; x.strokeStyle = '#222';
  const door = (hx, hy, r, a0, a1) => { x.beginPath(); x.moveTo(P(hx), P(hy)); x.lineTo(P(hx) + Math.cos(a0) * r * s, P(hy) + Math.sin(a0) * r * s); x.stroke(); x.beginPath(); x.arc(P(hx), P(hy), r * s, Math.min(a0, a1), Math.max(a0, a1)); x.stroke(); };
  const U = -Math.PI / 2;
  door(3.3, 4, 0.9, U, 0); door(4.85, 4, 0.8, U, 0); door(6.6, 4, 0.9, U, 0); door(10.3, 4, 0.9, U, 0);
  door(4.5, 0.7, 0.8, 0, Math.PI / 2); door(13.8, 7, 0.9, Math.PI / 2, Math.PI); door(14, 4.6, 1.0, Math.PI / 2, Math.PI);
  // 文字與尺寸
  x.fillStyle = '#555'; x.font = '26px "Noto Sans TC", sans-serif'; x.textAlign = 'center';
  for (const [t, a, b] of [['主臥室', 2.2, 2], ['浴室', 5.4, 1.2], ['浴室', 5.4, 3.2], ['臥室', 8.2, 2], ['臥室', 12, 2], ['客廳', 3.5, 7.5], ['餐廳', 8.5, 7.5], ['廚房', 12.6, 8.6], ['玄關', 12.6, 5.6]]) x.fillText(t, P(a), P(b));
  x.strokeStyle = '#666'; x.lineWidth = 1; x.font = '18px Manrope, sans-serif'; x.fillStyle = '#666';
  const dy = -0.45; x.beginPath(); x.moveTo(P(0), P(dy)); x.lineTo(P(14), P(dy)); x.stroke();
  let prev = 0; for (const v of [4.5, 6.3, 10, 14]) { x.beginPath(); x.moveTo(P(v), P(dy - 0.1)); x.lineTo(P(v), P(dy + 0.1)); x.stroke(); x.fillText(String(Math.round((v - prev) * 1000)), P((v + prev) / 2), P(dy - 0.12)); prev = v; }
  return c;
}

export async function pdfToCanvas(file, ok) { // ok(canvas)：這一頁看得出平面圖嗎；最多找前 8 頁
  if (!window.pdfjsLib) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/pdf.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('PDF 模組載入失敗')); document.head.appendChild(sc); });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  let first = null;
  for (let n = 1; n <= Math.min(8, pdf.numPages); n++) {
    const page = await pdf.getPage(n), vp0 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 1800 / Math.max(vp0.width, vp0.height) });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.page = n;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    first ||= c; if (!ok || ok(c)) return c;
  }
  return first;
}
