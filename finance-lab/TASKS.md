# TASKS

## 已完成
- [x] P0 盤點：既有 simonhc（Astro＋Actions＋Worker＋D1）、網路、官方端點
- [x] P1 設計系統、首頁 10 屏
- [x] P2 四大融資入口＋7 類學習頁＋文章模板（三種讀法）
- [x] P3 D1 25 張表、雙重確認、偏好、退訂、個資、回報
- [x] P4 Email Adapter（Resend／Brevo／dev log）＋電子報 HTML/純文字模板
- [x] P5 Fed、FRED、央行、金管會、ECB 來源接通（Actions 實測）
- [x] P6 AI Adapter＋Schema＋預算＋規則萃取；10 項查證＋綠黃紅分級
- [x] P7 排程 workflow＋Worker cron＋冪等＋開關
- [x] P8 12 指標頁（10 項有真實資料）＋8 個試算工具
- [x] P9 管理後台＋一次性設定中心
- [x] P10 30 篇文章、151 名詞、SEO（meta、canonical、OG、Schema、sitemap、robots、RSS、Pagefind）
- [x] P11 測試：公式 24、管線 38、Worker 單元 14＋E2E 27、瀏覽器 494 項、整合 6 項
- [x] P12 上線：main 合併、Workers Builds 自動部署、finance.simonhc.com、D1、自動建表、部署時自動補內部金鑰
- [x] 上線修正：訂閱 500、表單「即將開放」、安全標頭、自動 commit 頻率
- [x] V5.1 品牌視覺升級：首頁主視覺（台北天際線＋深海軍藍）、八大主題頁、97 張授權照片圖庫、新聞配圖引擎、10 張公式圖解、文章封面、電子報圖片、社群分享圖、後台圖庫管理、圖片來源頁（MEDIA_LIBRARY.md）

## 進行中
- [ ] T1–T4 台灣指標端點（見 BLOCKERS）
- [ ] 確認 main 排程開始執行（BLOCKERS T8）與內部金鑰已產生（T9）
- [ ] 7 天排程測試（從 main 排程第一次觸發起算）

## 待站長
- [ ] BLOCKERS 第一節 1–8 項

## 下一步建議
- [ ] 外部上線監控（例如每 3 小時檢查頁面、API、資料新鮮度的 GitHub 工作流程；需 Simon 同意新增）
- [ ] 安全標頭補 Content-Security-Policy（先用 Report-Only 觀察）
- [ ] Worker 偵測 EMAIL_ENC_KEY 被更換（存金鑰指紋，變更時警示）
- [ ] Cloudflare Web Analytics → 後台熱門內容
- [ ] Simon 審閱 30 篇文章並補實戰觀點
- [ ] Simon 提供自己拍攝的照片（新竹物件、看屋、簽約現場）作為品牌圖庫（tier 2），取代部分開放授權照片
- [ ] 官方事件照片（tier 1）：逐一確認 Fed、央行等官網照片的使用條款後再收錄
- [ ] 第二批文章（例：青安貸款、房地合一稅與融資、信用卡循環利率）
