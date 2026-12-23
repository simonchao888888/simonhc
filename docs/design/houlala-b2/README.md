# 火辣辣 AI Editor B2.0 開發交付包
1. 解壓縮整包，直接開啟 index.html，或執行 `python3 -m http.server 8080` 後開啟 http://localhost:8080。
2. 原型支援四頁導覽、模板分類、模板套用示意、真實本機影片預覽、示範逐字稿標記/復原、字幕樣式預覽及比例調整。並非正式 AI 剪輯器；不執行真實裁切、轉錄、渲染、登入或付款。無外部圖片/字體/網路依賴，圖像以抽象示意取代真實案例。
3. 將整包放入現有專案的 `docs/design/houlala-b2/`（不要覆蓋現有檔案），讓 Claude Code 讀取 CLAUDE_PROMPT.md 及 ACCEPTANCE.md。不要直接把原型部署成正式站。
4. 原站公開首頁查核：2026-12-23 https://edit.houlala.win/ 。公開說明有30套模板、瀏覽器本機字幕及剪輯、學員一年、免登入體驗與即時錄製匯出。工作台及會員頁本次公開工具無法讀取，需 Claude 在原始碼與實機確認。
5. 競品來源：https://play.google.com/store/apps/details?hl=zh_TW&id=com.meitu.action 及 https://apps.apple.com/tw/app/id6446305602 。功能為官方商店宣稱，非獨立實測。
