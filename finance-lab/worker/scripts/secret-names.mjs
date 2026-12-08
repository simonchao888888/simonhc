// 從 `wrangler secret list --format json` 的輸出找出 secret 名稱；看不懂時回傳 null（呼叫端必須因此「不做任何變更」）。
export function parseSecretNames(stdout) {
  const text = String(stdout || '').trim();
  const starts = [0, ...[...text.matchAll(/\n\[/g)].map((m) => m.index + 1)]; // 前面可能有提示文字
  for (const i of starts) {
    try {
      const arr = JSON.parse(text.slice(i));
      if (Array.isArray(arr) && arr.every((s) => s && typeof s.name === 'string')) return arr.map((s) => s.name);
    } catch { /* 試下一個位置 */ }
  }
  return null;
}
