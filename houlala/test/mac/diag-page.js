/* 診斷匯出（給 ios.mjs 的 diag 模式用）：每種畫布能不能讀、三種畫法各跑一次並寫出真正的錯誤、顯示卡畫法匯出全片後解碼回來截圖
   成片是測試影片（示意人像＋合成語音），截圖以文字印在記錄裡 */
async function hlDiag(log, q) {
  const A = window.HLApp, w = (ms) => new Promise((r) => setTimeout(r, ms)), msg = (e) => e && [e.name, e.message, e.cause && (e.cause.name + '：' + e.cause.message + ' ' + String(e.cause.stack || '').split('\n').slice(0, 4).join(' < '))].filter(Boolean).join('｜').slice(0, 700);
  const lim = (p, ms) => Promise.race([p, w(ms).then(() => { throw new Error('逾時'); })]), t = async (n, f) => { const t0 = performance.now(); let r; try { r = await lim(Promise.resolve().then(f), 15000); } catch (e) { r = '✗ ' + msg(e); } log({ 測: n, 結果: r ?? 'ok', 毫秒: Math.round(performance.now() - t0) }); };
  while (A.job && A.job.state === 'run') { A.job.cancel(); await w(200); }
  // 一、各種畫布能不能讀
  const mk = (W, H, o, off) => { const c = off ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', o); g.fillStyle = '#c86432'; g.fillRect(0, 0, W, H); return c; }, cpu = { willReadFrequently: true };
  const px = (src) => { const g = mk(8, 8, cpu).getContext('2d', cpu); g.clearRect(0, 0, 8, 8); g.drawImage(src, 0, 0, 8, 8); return [...g.getImageData(4, 4, 1, 1).data].join(','); };
  for (const [n, W, H, o, off] of [['小・讀取用', 36, 64, cpu], ['小・一般', 36, 64], ['大・讀取用', 1080, 1920, cpu], ['大・一般', 1080, 1920], ['大・Offscreen', 1080, 1920, undefined, 1], ['大・Offscreen 讀取用', 1080, 1920, cpu, 1]]) {
    await t(n + '：直接讀', () => [...mk(W, H, o, off).getContext('2d', o).getImageData(1, 1, 1, 1).data].join(',')); await t(n + '：貼到讀取用再讀', () => px(mk(W, H, o, off)));
    await t(n + '：當花紋', () => { const g = mk(8, 8, cpu).getContext('2d', cpu); g.fillStyle = g.createPattern(mk(W, H, o, off), 'repeat'); g.fillRect(0, 0, 8, 8); return [...g.getImageData(4, 4, 1, 1).data].join(','); });
    await t(n + '：轉成影格再讀', () => { const f = new VideoFrame(mk(W, H, o, off), { timestamp: 0 }); try { return px(f); } finally { f.close(); } });
  }
  const M = HLGL.mix(); M.start(1080, 1920); const red = () => M.box(0, 0, 1080, 1920, '#c86432');
  await t('顯示卡畫布：readPixels', () => { red(); const d = new Uint8Array(4); M.gl.readPixels(5, 5, 1, 1, M.gl.RGBA, M.gl.UNSIGNED_BYTE, d); return [...d].join(','); }); await t('顯示卡畫布：貼到讀取用再讀', () => { red(); return px(M.canvas); });
  await t('顯示卡畫布：轉成影格再讀', () => { red(); const f = new VideoFrame(M.canvas, { timestamp: 0 }); try { return px(f); } finally { f.close(); } }); await t('濾鏡畫布（保留緩衝）：貼到讀取用再讀', () => { const c = HLGL.draw(mk(1080, 1920, cpu), 1080, 1920, { b: 1, c: 1, s: 1, sep: 0 }, 0); return c ? px(c) : '沒有'; }); M.rest();
  // 二、三種畫法各試跑
  for (const path of ['w', 'd', 'g']) await t('試跑 ' + path, async () => { const j = A.startJob(q, { bench: 45, path }); await lim(j.done, 14000); return `${j.state} 每秒 ${(j.fps || 0).toFixed(1)} 格 ${j.state === 'done' ? '核對差 ' + (j.gx?.diff ?? '—') : msg(j.error)}`; });
  await t('編碼再解碼核對', async () => { localStorage.removeItem('hl:gxok'); const r = await A.gxProof(q); return `${r ? '一致' : '不一致'}，${A.gxDiff}`; });
  // 三、顯示卡畫法匯出全片，再解碼回來
  for (const nochk of [0, 1]) {
    const t0 = performance.now(), j = A.startJob(q, { path: 'g', nochk }); await lim(j.done, 240e3).catch((e) => { j.cancel(); log({ 全片: '逾時', 進度: j.p }); });
    log({ 全片: nochk ? '不核對' : '核對', 狀態: j.state, 錯誤: msg(j.error), 秒: +((performance.now() - t0) / 1000).toFixed(1), 每秒: +(j.fps || 0).toFixed(1), 格數: Math.round(j.dur * 30), 大小: j.blob && j.blob.size, 核對差: j.gx?.diff }); if (!j.blob) continue;
    const v = await HLVD.open(new File([j.blob], 'o.mp4', { type: 'video/mp4' })), c = mk(270, 480, cpu), g = c.getContext('2d', cpu); if (!v) { log({ 解碼: '打不開成片' }); break; } log({ 成片: [v.displayW, v.displayH, v.samples.length + ' 格', '最後一格 ' + Math.max(...v.samples.map((x) => x.cts)).toFixed(3)] });
    for (const s of [0, .5, 1.5, 5, 20, 60, 100, j.dur - 1]) if (s < j.dur) for await (const f of HLVD.frames(v, [[s, s + .1]])) { if (f.timestamp / 1e6 < s - .02) { f.close(); continue; } g.drawImage(f, 0, 0, 270, 480); const ts = f.timestamp / 1e6; f.close(); const u = c.toDataURL('image/jpeg', .7).split(',')[1]; for (let i = 0; i < u.length; i += 6000) log({ 圖: s.toFixed(2), 時間: ts, n: i / 6000, d: u.slice(i, i + 6000) }); break; }
    // 聲音：成片和原片依剪輯點接起來的聲音，每隔一段比一次位置差多少
    await t('成片聲音', async () => {
      const dec = async (b) => (await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await b.arrayBuffer())), o = await dec(j.blob), B = o.getChannelData(0), c0 = A.clips[0], S = (await A.decode16k(c0)), E = new Float32Array(Math.ceil(A.total * 8000) + 8000); let at = 0;
      for (const x of A.segs.filter((x) => !x.outro)) { const n = Math.round((x.e - x.s) * 8000), i0 = Math.round(x.s * 8000); for (let i = 0; i < n; i++) E[at + i] = S[(i0 + i) * 2] || 0; at += n; }
      const out = []; for (let k = 0; k < 12; k++) { const p = Math.floor((at - 40000) * k / 12) + 8000, N = 12000; let e = 0; for (let i = 0; i < N; i++) e += E[p + i] ** 2; if (e / N < 1e-4) continue; let b = -1, bl = 0; for (let l = -1600; l <= 1600; l += 4) { let s = 0; for (let i = 0; i < N; i += 2) s += E[p + i] * (B[p + l + i] || 0); if (s > b) { b = s; bl = l; } } for (let l = bl - 4; l <= bl + 4; l++) { let s = 0; for (let i = 0; i < N; i++) s += E[p + i] * (B[p + l + i] || 0); if (s > b) { b = s; bl = l; } } out.push(+(bl / 8).toFixed(1)); }
      let pk = 0; for (const x of B) pk = Math.max(pk, Math.abs(x)); return `長 ${o.duration.toFixed(3)} 秒（影片 ${j.dur.toFixed(3)}），峰值 ${pk.toFixed(2)}，偏移毫秒 ${out.join(' ')}`;
    });
    break;
  }
}
