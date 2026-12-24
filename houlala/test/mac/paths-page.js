/* 同一台裝置、同一段影片，強制用三種畫法各真的匯出兩次（不是試跑），看試跑挑的是不是真的最快（給 ios.mjs 的 paths 模式用）
   w 中間畫布、d 直接畫、g 顯示卡合成。每次都匯出前 30 秒，存成檔案後丟掉 */
async function hlPaths(log, q) {
  const A = window.HLApp, w = (ms) => new Promise((r) => setTimeout(r, ms)), c = A.clips[0]; while (A.job?.state === 'run') { A.job.cancel(); await w(200); }
  A.stopPlay(); A.S.outro.on = false; c.out = Math.min(c.out, c.in + 32); A.rebuild(); await w(500); log({ 測: '範圍', 成片秒數: +(A.total / A.S.speed).toFixed(1), 畫質: q, 模板: A.S.tpl });
  for (const [n, order] of [['第一輪', 'wdg'], ['第二輪', 'gdw']]) for (const path of order) {
    const b = A.startJob(q, { bench: 45, path }); await b.done; const j = A.startJob(q, { path }); await j.done;
    log({ 測: n, 畫法: path, 試跑每秒: +(b.fps || 0).toFixed(1), 正式每秒: +(j.fps || 0).toFixed(1), 秒: +(j.took || 0).toFixed(1), 狀態: j.state, 錯誤: j.why, 等解碼: +(j.tm.dec / 1000).toFixed(1), 畫面: +(j.tm.draw / 1000).toFixed(1), 等編碼: +(j.tm.enc / 1000).toFixed(1), 等聲音: +(j.tm.aud / 1000).toFixed(1) }); await w(500);
  }
}
