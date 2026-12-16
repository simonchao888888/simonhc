# HOULALA.WIN 火辣辣 AI 影像工作室（對外行銷網站）

- 純靜態網站，檔案在 `site/`，內容集中在 `site/data.js`（三大服務、創辦人 Tingna 的故事、故事插圖 illustrations、活動、FAQ）。故事插圖在 `site/assets/`，每一格可在 `illustrations` 逐張更換圖片、標註、焦點與替代文字。
- 只顯示已發布、已取得授權、非示意的作品；沒有真實素材的區塊（作品集、短影音、AI 展示、案例、幕後）會自動隱藏。
- 不含後台。影片生成與管理在 Mac mini 的火辣辣 AI 自媒體專案，與本站獨立。
- 預約表單沒有後端：訪客填完後，網站把內容整理成訊息，讓訪客用 Facebook 私訊或 Email 傳送。
- 部署：Cloudflare Worker「houlala」（Workers Builds，根目錄 `/houlala`），網域 houlala.win。
- 更新作品：在 `site/data.js` 把作品的 `video_url`、`thumbnail_url` 填好，`status:'published'`、`visibility:'public'`、`rights_status:'cleared'`、`consent_status:'cleared'`（或 `not_required`）、`is_demo:false`，推上 main 即自動上線。
