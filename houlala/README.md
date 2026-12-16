# HOULALA.WIN 火辣辣 AI 影像工作室（對外行銷網站）

- 純靜態網站，檔案在 `site/`，內容集中在 `site/data.js`（三大服務、創辦人 Tingna 的故事、故事插圖 illustrations、活動、FAQ）。故事插圖在 `site/assets/`，每一格可在 `illustrations` 逐張更換圖片、標註、焦點與替代文字。
- 只顯示已發布、已取得授權、非示意的作品；沒有真實素材的區塊（作品集、短影音、AI 展示、案例、幕後）會自動隱藏。
- 不含後台。影片生成與管理在 Mac mini 的火辣辣 AI 自媒體專案，與本站獨立。
- 預約表單沒有後端：訪客填完後，網站把內容整理成訊息，讓訪客用 Facebook 私訊或 Email 傳送。
- 部署：Cloudflare Worker「houlala」（Workers Builds，根目錄 `/houlala`），網域 houlala.win。
- 作品館（HOULALA ORIGINALS）：所有作品集中在 `site/data.js` 的「影音作品資料」區，欄位說明寫在該區開頭的註解。
- 上架一支作品：
  1. 封面圖（建議 WebP，另存一張寬 800 的小圖）與影片放進 `site/assets/works/`；影片也可以直接填 YouTube／Shorts 或其他平台網址。
  2. 在 `site/data.js` 複製一筆 `W({...})`，填 `slug`、`title`、`subtitle`、`category`、`industry`、`service`、`video_url`、`thumbnail_url`、`thumbnail_small`、`duration`（真實秒數）、`aspect_ratio`。
  3. 取得當事人同意後設定 `status:'published'`、`visibility:'public'`、`rights_status:'cleared'`、`consent_status:'cleared'`（或 `not_required`）。四項缺一項就不會公開。
  4. 在 `houlala/` 執行 `node tools/gen_pages.mjs`，產生 `/portfolio/<slug>/` 獨立頁與 sitemap，再推送到 `houlala-site` 分支即自動上線。
- 下架：把 `status` 改成 `'archived'`，重新執行 `node tools/gen_pages.mjs`。
- Demo 示意作品（`is_demo:true`，共 24 筆）只在非正式網域的預覽出現，houlala.win 永遠不顯示。換成真實作品時直接改那一筆：填入真實影片與封面、`is_demo:false`、`nature:'正式作品'`，並完成第 3 步的授權設定；不需要的 Demo 整筆刪除即可。
- 預覽時在網址加 `?demo=0` 可以看正式網站實際會顯示的樣子。
- 本站是靜態行銷網站，沒有登入後台；作品上下架以編輯 `site/data.js` 進行。
