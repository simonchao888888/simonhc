# Houlala 剪輯器：一鍵成片優化（B2.1）動工前備份

- 備份點：commit `44a34b73`（B2.0 正式版，2026-12-23 上線；動工前已比對 18 個線上檔案與這個 commit 完全相同）。
- 更早的版本：`3a3672f9`（B1）。

## 還原方式（擇一）
1. **Cloudflare 後台（最快）**：simon.chao888 帳號 → Workers → `houlala-editor` → Deployments → 選 2026-12-23 B2.0 那一版 → Rollback。
2. **Git**：在 `main` 執行下面兩行後推送，約 2～4 分鐘自動部署回舊版。
   ```bash
   git checkout 44a34b73 -- houlala
   git commit -m "Houlala：退回 B2.0"
   ```

## 資料
- D1 只新增資料表（雲端辨識用量），不更動、不刪除既有會員、開通碼、訂單資料；退回舊版後新表會閒置，不影響舊版。
- 專案存在使用者自己的瀏覽器。新版只新增欄位，舊專案可以在新版開啟。
