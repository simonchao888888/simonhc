// 首頁模組的順序與開關：前台（lib/renovation.ts）和後台共用同一套規則
/** saved：後台存的 [{id,on}]；M：modules.json。之後新增的模組，接在預設的前一個模組後面 */
export function mergeHome(saved, M) {
  const L = (Array.isArray(saved) ? saved : []).filter((x) => M.some((m) => m.id === x.id)).map((x) => ({ id: x.id, on: x.on !== false }));
  M.forEach((m, i) => { if (!L.some((x) => x.id === m.id)) L.splice(i ? L.findIndex((x) => x.id === M[i - 1].id) + 1 : 0, 0, { id: m.id, on: true }); });
  return L;
}
/** 可以換成自己照片的位置：[模組, 名稱, 預設的 3D 示意圖] */
export const SLOT = { 'worry-1': ['worries', '錢花了，租金卻沒多多少', 'suite'], 'worry-2': ['worries', '隔間、加浴室會不會被檢舉', 'iso-w'], 'worry-3': ['worries', '報價一直往上加', 'hall-w'], 'worry-4': ['worries', '跟家人一起繼承', 'hall-a'], vacancy: ['vacancy', '空著的房子', 'hall-b'], final: ['', '頁尾大圖', 'living-night'] };
