# BLOCKERS｜需要站長處理或尚未解決的事項

## 一、需要站長親自完成（一次性設定，也列在 /admin/setup/）
| # | 事項 | 為什麼無法代勞 | 影響 |
|---|---|---|---|
| 1 | ✅ 合併到 main（2026-12-08，PR #2、#3） | — | 已完成 |
| 2 | ✅ Cloudflare Worker＋D1＋finance.simonhc.com（Workers Builds 自動部署）；⏳ 後台密碼 `ADMIN_TOKEN` 仍需在 Cloudflare 新增（DEPLOYMENT.md 第二節） | 後台密碼必須由本人設定與保管 | 後台與一次性設定中心目前無法登入 |
| 3 | 郵件服務帳號（建議 Resend Pro）＋ simonhc.com 寄件網域驗證（SPF/DKIM/DMARC）＋把 `RESEND_API_KEY` 加到 Worker（Simon 決定稍後處理） | 需付費方案、網域所有權驗證與修改正式 DNS；不可擅自購買或改 DNS | 訂閱表單顯示「即將開放」，不會寄任何信 |
| 4 | ✅ 營運主體：Simon Chao（個人經營）（V5.3）。若改以公司名義經營，請提供公司名稱與地址 | — | 已顯示於頁尾、隱私權政策與電子報 |
| 5 | AI API 金鑰（選用） | 需另開 API 帳戶並付費；Claude 訂閱不含 API 額度 | 目前規則萃取：只發布官方標題與連結，不產生摘要 |
| 6 | ✅ 授權測試信箱：`TEST_RECIPIENTS = simon.chao888@gmail.com`（wrangler.toml） | — | 寄信服務設定後即可寄測試信 |
| 7 | 30 篇文章真人審閱 | AI 不得自行宣稱完成專業審核 | 文章標示「尚待真人專業審閱」 |
| 9 | **GH_DISPATCH_TOKEN**（V5.2 新增）：在 GitHub 建立只限 simonhc repo、權限 Actions: Read and write 的 fine-grained token，加到 Cloudflare Worker secret `GH_DISPATCH_TOKEN` | Token 代表本人帳號權限，必須本人建立 | 未設定時 Worker 不觸發管線，只靠 GitHub 內建排程（12/8 實測只觸發 2 次，06:30 電子報排程沒有執行） |
| 10 | 品牌網域信箱（例如 hello@simonhc.com 聯絡信箱、daily@simonhc.com 寄件信箱）：可用 Cloudflare Email Routing（免費）轉寄到 Gmail；寄件信箱需搭配郵件服務完成 SPF／DKIM／DMARC | 需修改正式 DNS 與郵件帳號，必須本人操作 | 目前聯絡信箱為個人 Gmail |
| 11 | Simon 介紹「17 年科技產業專案業務經驗」請本人再確認（V5.3 規格提供） | 品牌資料須由本人確認 | 已上線於首頁與關於頁 |
| 12 | V6.0 新文章與 60 種工具資料庫的律師／專業審閱 | 法律解釋須由專業人士確認 | 已核對條文原文，標示待審閱 |
| 13 | 200 篇文章目標（目前 36 篇） | 長期內容工程，需逐篇查證 | 未經查證不發布 |
| 14 | 當舖、汽車、合會、法律等情境的真實授權照片 | 需逐張確認授權 | 目前使用本站原創分類插圖 |
| 15 | 法務部法規、行政院公報、警政署、評議中心等新官方來源的自動擷取 | 需逐一驗證端點與使用條款 | 尚未加入排程 |
| 8 | 7 天連續排程測試 | 需 main 上的排程連續運作 7 天 | 從排程第一次在 main 觸發起算，尚不能宣稱通過 |

## 二、技術上仍未解決
| # | 問題 | 現況 | 下一步 |
|---|---|---|---|
| T1 | 台灣 GDP 機器可讀端點 | 台灣 CPI 已接通（主計總處 XML，2026-10 年增率 2.33%）；GDP 只找到新聞稿 PDF，網站顯示「端點驗證中」，不放假數字 | 尋找國民所得開放資料集或解析新聞稿 |
| T2 | 五大銀行新承做購屋貸款利率 | ✅ 2026-12-09 已解決：依附件實際版面（1 月列為「年＋月」、其餘列只有月份）重寫解析器並補相對連結；2026-10 為 2.312%，附表歷年各月一併補齊 | — |
| T3 | 購置住宅貸款餘額 | ✅ 已解決：改用 Accept */* 並支援 2026M10 格式，2026-10 為 120,947 億元 | — |
| T4 | 美元兌新台幣 | ✅ 2026-12-09 改接央行 OpenData API（台北外匯市場銀行間收盤，data.gov.tw 7232），取不到時自動改用 FRED 並在頁面註明 | — |
| T5 | 既有 EP53–EP72 課程 | repo、記憶與對話紀錄中都找不到課程檔案 | 請提供檔案位置後整合為文章或影音頁 |
| T6 | 熱門內容／網站回訪統計 | 後台尚無流量資料來源 | 建議開啟 Cloudflare Web Analytics（免費、無 Cookie）後串接 |
| T7 | 台灣央行 2026 年 12 月與 2027 年理監事會日期 | 官方尚未查到公告 | 公告後加入 calendar.json |
| T8 | GitHub 排程不準時（V5.2：Worker 觸發程式已完成，等第 9 項 Token） | 合併後 40 分鐘仍未見排程觸發；同 repo 主站「Update news」設定每 6 小時，實際常晚 1–2 小時、一天只跑 2 次。手動執行（workflow_dispatch）則幾秒內開始。網站資料晚一點更新可接受，但 06:30 產生電子報、07:30 寄送不能依賴 GitHub 排程 | 開放寄信前：由 Worker 的 Cloudflare Cron 準時呼叫 GitHub「手動執行」API 觸發管線（需 Simon 建立只限 simonhc、Actions 寫入權限的 GitHub 細粒度 Token，存成 Worker secret），GitHub 排程保留為備援 |
| T9 | 內部金鑰自動產生的結果 | PR #3 部署已帶入檢查，但上線驗證時瀏覽器連線中斷，尚未看到結果 | 看 Cloudflare 建置紀錄 `[ensure-secrets]` 行或 `/api/health` 的 `features.report` |
| T10 | 官方事件照片（圖庫 tier 1） | Fed、央行、ECB 官網照片的授權條款各不相同，未逐一確認前不收錄；目前新聞配圖用 Wikimedia Commons 上已標明公有領域或 CC 授權的機構建築照片 | 逐一確認官網使用條款後，加進 catalog.json 並標 tier 1 |
| T11 | 部分示意照片解析度只有約 1000px | Openverse 收錄的 rawpixel、StockSnap 圖片只提供約 1000px 版本（原尺寸需登入下載，不繞過），已補原生寬度並只用在小版位 | 有 Pexels 金鑰後可改用 Pexels 高解析度同類照片 |
