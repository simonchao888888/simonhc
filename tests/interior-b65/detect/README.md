# 平面圖辨識測試

所有圖片都是 `gen.js` 依 `layouts.js`、`cases.js` 以固定種子即時合成的**合成圖，不是真實建案圖**，成績不能說成真實平面圖的辨識率。仍缺：至少 20 張有使用權並經人工標註的真實平面圖。

- `node eval.cjs b50|b60 dev|hold|hard|neg [--shots 目錄] [--out 檔名]`：呼叫實際 `buildPlan`（先 `export NODE_PATH=$(npm root -g)`）
- `node furnish.cjs dev|hold [份/共幾份]`：自動配置的碰撞、通道、鏡頭
- `node real.cjs <資料夾>`：真實圖評測，標準答案＝在網站修正後匯出的專案檔（不得入庫）
- `node compat.cjs`：舊專案逐格相容、人工校正、Worker
- `node ocr.cjs dev|hold`：房名文字辨識（單一字型）
- 房間以 IoU ≥ 0.7 配對；客廳／客餐廳視為同型；落地窗判為門或窗都算對；牆容許 2 格誤差（原圖長邊 300 格）
- `results/b60-hold-first.*` 是保留集第一次執行的成績；之後看過錯誤並修正，`b60-hold.*` 已非乾淨的保留集成績
- `dev` 開發集、`hold` 保留集、`hard` 刻意惡化的壓力組、`neg` 非平面圖
