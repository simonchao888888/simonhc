// off：預設不放在首頁的模組，後台可以打開
// 首頁模組的順序與開關：前台（lib/renovation.ts）和後台共用同一套規則
/** 2026-12-31 B6.0 換了首頁區塊：更早存的排序（裡面沒有 flagship）不再適用，改用預設。saved：後台存的 [{id,on}]；M：modules.json。之後新增的模組，接在預設的前一個模組後面 */
export function mergeHome(saved, M) {
  const L = (Array.isArray(saved) && (!M.some((m) => m.id === 'flagship') || saved.some((x) => x.id === 'flagship')) ? saved : []).filter((x) => M.some((m) => m.id === x.id)).map((x) => ({ id: x.id, on: x.on !== false }));
  M.forEach((m, i) => { if (!L.some((x) => x.id === m.id)) L.splice(i ? L.findIndex((x) => x.id === M[i - 1].id) + 1 : 0, 0, { id: m.id, on: !m.off }); });
  return L;
}
/** 可以換成自己照片的位置：[模組, 名稱, 預設的 3D 示意圖] */
export const SLOT = { 'worry-1': ['worries', '屋主的擔心（左邊大圖）', 'hall-w'], final: ['', '頁尾大圖', 'living-night'] };
