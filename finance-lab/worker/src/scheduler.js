// 資料管線準時排程：由 Cloudflare Cron 觸發 GitHub Actions（GitHub 內建 cron 常延遲或略過）
// 資料管線排程表（台北時間）：05:00 全部擷取、06:00 產生網站與電子報（07:30 寄送前完成）、12:00 與 18:00 加跑每日、
// 其餘整點只擷取官方新事件；週一 06:00 加週報、每月 1 日 06:00 加月報。
export function pipelinePlan(d) {
  const tp = new Date(d.getTime() + 8 * 3600e3);              // 台北時間
  const h = tp.getUTCHours(), dow = tp.getUTCDay(), dom = tp.getUTCDate();
  if (h === 5) return ['all'];
  if (h === 6) return ['daily', ...(dow === 1 ? ['weekly'] : []), ...(dom === 1 ? ['monthly'] : [])];
  if (h === 12 || h === 18) return ['daily'];
  if (h >= 7 && h <= 23) return ['events'];
  return [];                                                   // 深夜 00–04 不跑，官方來源也很少發布
}

/** 觸發 GitHub Actions 工作流程（需要 GH_DISPATCH_TOKEN）。不回傳金鑰 */
export async function dispatchWorkflow(env, file, inputs, label) {
  if (!env.GH_DISPATCH_TOKEN) return { ok: false, skipped: true, message: '未設定 GH_DISPATCH_TOKEN，改靠 GitHub 內建排程（可能延遲）' };
  const repo = env.GH_REPO || 'simonchao888888/simonhc';
  const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${file}/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'simon-finance-worker', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' },
    body: JSON.stringify({ ref: 'main', ...(inputs ? { inputs } : {}) }),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  if (r.status === 204) return { ok: true, message: `已觸發 ${label}` };
  return { ok: false, message: `觸發 ${label} 失敗：HTTP ${r.status} ${(await r.text()).slice(0, 160)}` };
}
export const dispatchPipeline = (env, stage) => dispatchWorkflow(env, 'finance-pipeline.yml', { stage }, stage);
