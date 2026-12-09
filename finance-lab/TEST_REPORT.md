# 測試報告（2026-12-08，V5.1 品牌視覺升級後更新）

## V5.2 營運品質升級（feat/finance-v52，2026-12-09）

### 測試結果
| 測試 | 結果 | 證據 |
|---|---|---|
| 資料管線單元測試 | 58/58 通過 | `python3 -m unittest discover -s pipeline/tests -t .`（新增：央行 OpenData 月資料 CSV、五大銀行附表實際版面、無新聞日知識專題＋小測驗、政策利率不得以擷取日標示） |
| 真實端點執行 | 成功 | GitHub Actions run 48210771960（feat/finance-v52，stage=indicators）：20 項指標 19 項 ok，最新期別：美債 2026-12-07、台灣拆款／M2／10 年公債／房貸利率 2026-10、逾放比 2026-09；台灣 GDP 維持「端點驗證中」 |
| 公式單元測試 | 24/24 通過 | `node --test tests/*.test.mjs` |
| Worker 單元＋端對端 | 18/18、27/27 通過 | `cd worker && npm test`：含訂閱→確認→寄送（dev_outbox）→一鍵退訂、竄改 token 被拒、後台 401、Webhook 簽章與防重放、排程表與觸發（無 Token 時跳過、不洩漏 Token） |
| 瀏覽器端對端 | 648/648 通過 | `node tests/e2e/run.mjs`（建置後全部頁面） |
| 版面寬度 390／768／1440 | 三種寬度水平溢位 0 | Playwright 整頁截圖（改版前＝main 建置、改版後＝本分支建置） |
| 網站建置 | 成功 | `npm run build`（新增 /status/） |

### AI 萃取
程式已完成（pipeline/ai.py：Anthropic／OpenAI／Gemini、JSON 結構驗證、每日預算 1 美元），但 GitHub 沒有 AI 金鑰，管線紀錄為「AI 未設定金鑰，改用規則萃取」。網站與電子報只在有 AI 結果時顯示「AI 重點摘要」標籤；目前顯示的是規則連結的教育內容，並明確標示「不是 AI 生成的新聞解讀」。

### 郵件寄送
正式環境未設定郵件服務（訂閱表單顯示「即將開放」，寄送總開關關閉），因此本次沒有寄出任何信，也沒有寄送紀錄。訂閱／確認／寄送／退訂全流程只在本機 D1＋dev_outbox 端對端測試驗證。

### 95 分品質門檻（10 類各 10 分，誠實評分）
| 類別 | 分數 | 說明 |
|---|---|---|
| 1 內容正確性 | 9 | CPI／PCE、Simon 經歷、信用管制已人工核對官方原文；30 篇文章仍待真人專業審閱 |
| 2 資料新鮮度與標示 | 9 | 19/20 指標有真實資料；政策利率標示起適用日；GDP 待接 |
| 3 首頁資訊架構 | 10 | 依規格 10 區塊順序，三種寬度無溢位 |
| 4 品牌視覺與圖片 | 9 | 沿用 V5.1 圖庫（105 張，授權見 /credits/、MEDIA_LIBRARY.md） |
| 5 重點文章完整度 | 9 | 7 篇補制度流程與修訂日期；其餘項目 V5.1 已具備 |
| 6 工具與圖解 | 9 | 8 個試算工具、10 張公式圖解，公式測試通過 |
| 7 電子報內容 | 9 | 7 個欄位含資金成本、數字案例、測驗、官方依據；無新聞日改知識專題 |
| 8 排程獨立運作 | 6 | Worker 觸發程式完成，但缺 GH_DISPATCH_TOKEN；GitHub 內建排程 12/8 只觸發 2 次 |
| 9 訂閱／寄送／退訂 | 5 | 本機全流程通過；正式環境未接郵件服務 |
| 10 AI 萃取 | 5 | 程式完成，缺金鑰 |
| **合計** | **80** | 未達 95；差距全部來自需要 Simon 本人提供的設定（第 8–10 類） |

阻斷性問題檢查：重大數據錯誤 0、個資外洩 0、未授權寄送 0、退訂失效 0（本機驗證）。

## V5.1 品牌視覺升級（feat/finance-visual）

| 類別 | 範圍 | 結果 | 證據 |
|---|---|---|---|
| 圖庫建置（GitHub Actions「Finance media」） | 99 張開放授權照片＋8 張品牌封面；授權檢查、下載、主體位置裁切、AVIF／WebP／JPEG、內容雜湊＋感知雜湊去重 | 通過：略過 0 張、超過大小上限 0 個檔案 | src/data/media.json、media_status.json、Actions 執行紀錄 48097302318 |
| 圖庫單元測試 | 授權規則（NC／ND／GFDL／不明一律拒收）、裁切與主體換算、去重、20 個必填欄位、檔案存在且大小與紀錄一致、每個檔案在大小上限內（縮圖 150KB／中圖 250KB／大圖 350KB）、每主題 ≥5 張、總數 ≥60 | **通過** | pipeline/tests/test_media.py |
| 新聞配圖引擎 | Fed 新聞配聯準會、央行新聞配央行大樓、房貸新聞配住宅、公債與資安新聞分類、機構本業以外主題改用主題圖、標籤相關度優先、不用其他機構照片、不用 AI 照片、品牌封面墊底、結果穩定 | **10/10** | pipeline/tests/test_media.py（MatcherTest） |
| 管線全部測試 | 含上列與既有 38 項 | **55/55** | `python3 -m unittest discover -s pipeline/tests -t .` |
| 公式 | 圖解與試算共用公式 | **24/24** | `node --test tests/*.test.mjs` |
| Worker | 單元 14、端對端 27（含 media_overrides 建表） | **14/14、27/27** | `cd worker && npm test` |
| 瀏覽器（42 頁 × 桌機／手機，另加三種裝置的圖片檢查） | 200、無 JS 錯誤、alt、單一 h1、表單標籤、無水平捲動、canonical、試算器、閱讀模式、選單、訂閱狀態、內部連結；**新增**：首頁圖片完全不重複、長清單重複間隔 ≥5、所有圖片標寬高、主視覺優先載入、每張照片都列在 /credits/、首頁搜尋與訂閱在第一屏 | **648/648** | tests/e2e/run.mjs |
| 電子報圖片 | 封面與新聞小圖不重複、JPEG、ALT、署名；關閉圖片時以 ALT 呈現、版面可讀 | 通過（本機渲染比對） | pipeline/newsletter.py |
| 社群分享圖 | 30 篇 × 1200×630／1080×1080／1080×1920，另首頁、8 個主題、電子報 OG；中文斷行、署名 | 130 張，約 7 秒 | scripts/social_images.py |

### 改版前後指標（本機 Chromium，同一台機器；LCP 為本機數值，僅供相對比較）
| 頁面 | 裝置 | 首屏載入的圖片 | 傳輸量 | LCP（本機） | CLS | 破圖 | 重複 | 橫向溢出 |
|---|---|---|---|---|---|---|---|---|
| / | desktop | 0 → **16** | 45 → 490 KB | 252 → 504 ms | 0 → 0 | 0 | 0 | 無 |
| / | tablet | 0 → **14** | 45 → 352 KB | 844 → 164 ms | 0 → 0 | 0 | 0 | 無 |
| / | mobile | 0 → **14** | 45 → 297 KB | 880 → 144 ms | 0 → 0 | 0 | 0 | 無 |
| /articles/mortgage-basics/ | desktop | 0 → **1** | 45 → 170 KB | 156 → 156 ms | 0 → 0 | 0 | 0 | 無 |
| /articles/mortgage-basics/ | tablet | 0 → **1** | 45 → 170 KB | 112 → 128 ms | 0 → 0 | 0 | 0 | 無 |
| /articles/mortgage-basics/ | mobile | 0 → **1** | 45 → 118 KB | 100 → 148 ms | 0 → 0 | 0 | 0 | 無 |
| /learn/mortgage/ | desktop | 0 → **5** | 27 → 273 KB | 112 → 144 ms | 0 → 0 | 0 | 0 | 無 |
| /learn/mortgage/ | tablet | 0 → **5** | 27 → 176 KB | 84 → 148 ms | 0 → 0 | 0 | 0 | 無 |
| /learn/mortgage/ | mobile | 0 → **5** | 27 → 132 KB | 64 → 104 ms | 0 → 0 | 0 | 0 | 無 |
| /daily/ | desktop | 0 → **21** | 73 → 407 KB | 88 → 148 ms | 0 → 0 | 0 | 1 | 無 |
| /daily/ | tablet | 0 → **20** | 73 → 388 KB | 92 → 132 ms | 0 → 0 | 0 | 1 | 無 |
| /daily/ | mobile | 0 → **12** | 73 → 299 KB | 96 → 104 ms | 0 → 0 | 0 | 0 | 無 |
| /topics/realestate/ | desktop | — → **8** | — → 347 KB | — → 136 ms | — → 0 | 0 | 0 | 無 |
| /topics/realestate/ | tablet | — → **8** | — → 249 KB | — → 136 ms | — → 0 | 0 | 0 | 無 |
| /topics/realestate/ | mobile | — → **6** | — → 180 KB | — → 136 ms | — → 0 | 0 | 0 | 無 |

desktop: 搜尋框底部 476px、訂閱表單底部 688px、視窗高度 900px

tablet: 搜尋框底部 405px、訂閱表單底部 655px、視窗高度 1112px

mobile: 搜尋框底部 356px、訂閱表單底部 571px、視窗高度 844px

首屏位置（改版後）：搜尋與訂閱表單底部都小於視窗高度 → 三種裝置都在第一屏。對照截圖：docs/visual/compare-*.jpg。

### V5.1 品質門檻（誠實版）
| 項目 | 配分 | 得分 | 依據／扣分原因 |
|---|---|---|---|
| 01 品牌定位與視覺系統 | 10 | 9 | 深海軍藍、金融藍、香檳金、霧灰；正式 Logo 仍為自繪標誌 |
| 02 首頁主視覺 | 10 | 10 | 指定標語與副標、國際金融城市照片＋漸層、搜尋與訂閱在三種裝置第一屏（實測） |
| 03 八大主題圖片 | 10 | 10 | 99 張（≥60），每主題 8–19 張專屬照片，首頁不重複 |
| 04 新聞配圖引擎 | 10 | 9 | 規則＋可選 AI 分類、同機構優先、不用其他機構與 AI 照片；官方事件照片（tier 1）尚未收錄（BLOCKERS T10） |
| 05 Media Asset Library | 10 | 10 | 20 欄位、搜尋、去重、授權、使用頻率、後台換圖與重新分類 |
| 06 Image Provider Adapter | 5 | 4 | Commons、Openverse 運作；Pexels 需金鑰、Unsplash 依條款不用、AI 轉接器未啟用 |
| 07 金融圖解 | 10 | 10 | 10 張，公式計算並標示假設、公式、依據與數值表 |
| 08 電子報圖片 | 10 | 9 | 封面＋新聞小圖、ALT、署名、關閉圖片可讀、OG；寄信服務未開放，尚未在 Gmail／Outlook 實收驗證 |
| 09 社群分享圖 | 5 | 5 | 三種尺寸、中文排版、署名、不自動發布 |
| 10 效能 | 10 | 9 | AVIF／WebP、尺寸上限、延遲載入、主視覺優先、CLS 0、手機首頁約 300KB；部分示意照片只有約 1000px（BLOCKERS T11） |
| 11–12 自主執行與品質門檻 | 10 | 10 | 全部測試通過、三種裝置截圖、改版前後對照、本報告 |
| **合計** | 100 | **95** | 達到 V5.1 的 95 分門檻 |

**V5.1 阻斷缺陷檢查**：破圖 0／首頁重複圖 0／未授權圖片 0（每張都有授權與來源頁，NC、ND、不明授權一律拒收）／AI 圖冒充新聞 0（未使用 AI 圖）／股票債券圖片延伸為投資推薦 0（主題頁與圖說標示僅供教育）／Google 圖片 0／付費圖庫 0。

---

# 測試報告（2026-12-08，上線後更新）

| 類別 | 範圍 | 結果 | 證據 |
|---|---|---|---|
| Financial Formula / Unit | 本息／本金攤還、寬限期、APR（IRR）、維持率、現金流、複利、通膨、壓力測試、邊界值 | **24/24** | tests/reports/formula.txt |
| Pipeline（Crawler、AI Schema、查證、電子報、Security） | RSS／FRED／央行表格／CSV 解析、時區、URL 標準化、去重、Schema 驗證、10 項查證、綠黃紅、週末模式、不捏造、寄送前檢查、SSRF、日誌遮罩 | **38/38**（含 15 分鐘排程「實質變動」判斷 7 項） | pipeline/tests/ |
| Worker 路由與金鑰（單元） | 缺金鑰／未設定寄信時回 503 而非 500、非同步錯誤回 JSON、安全標頭、health 只回布林值；部署時自動補金鑰：只新增不覆寫、讀不到清單不動、不輸出金鑰值 | **14/14** | worker/test/router.test.mjs、secrets.test.mjs |
| Worker API／Email／Double Opt-in／Unsubscribe／Webhook／Duplicate Send／Security | 雙重確認、重送限制、蜜罐、CSRF、未確認者不寄、token 一次性、偏好、只寄 active、冪等不重寄、一鍵退訂（GET 不退）、抑制名單、寄送總開關、後台 401、測試信白名單、Svix 簽章與防重放、投訴抑制、Brevo token、回報驗證、個資刪除、名單匯出、限流、稽核 | **27/27** | tests/reports/worker-e2e.txt |
| Database Migration | 乾淨 D1 套用 0001_init.sql（每次 E2E 前重建） | 通過 | test/run-e2e.sh |
| Integration（真實瀏覽器 + Worker + 靜態網站） | 首頁訂閱 → 確認信 → 確認頁 → 後台 → 偏好 → 退訂 | **6/6** | tests/e2e/integration.mjs、screenshots/integration_unsubscribed.png |
| Responsive / Accessibility / SEO / 連結（桌面 1366 + 手機 390） | 34 頁 × 2 尺寸：HTTP 200、無 JS 錯誤、alt、單一 h1、表單標籤、無水平捲動、canonical；試算器即時更新與邊界訊息、試算不發外部請求、三種閱讀模式、手機選單、內部連結、訂閱表單「即將開放」狀態 | **494/494** | tests/e2e-result.json、tests/screenshots/ |
| Crawler（正式網路） | GitHub Actions 實際擷取 7 個來源、8 項指標 | 通過（購屋貸款餘額修正待驗） | src/data/sources_health.json、automation_log.json |
| Scheduler | workflow 語法、階段對應、冪等、鎖 | 通過（YAML 驗證）；**7 天持續排程測試：尚未開始（等 main 排程第一次觸發）** | .github/workflows/finance-pipeline.yml |
| 正式環境資料管線鏈（2026-12-08 17:54 台北） | main 手動執行 collect → 9 來源正常、commit → Finance deploy 重建並記錄 tree；再執行 events → 只有時間戳變動不 commit → Finance deploy 略過重建 | 通過 | GitHub Actions 執行紀錄 48034070145、48034584328、48034636856 |
| 正式站上線驗證（2026-12-08 17:17 台北） | 40 個網址：頁面 200、不存在頁面 404、API 404 為 JSON；`/api/health` ok；安全標頭；首頁指標與官方事件為真實資料 | 通過；**發現訂閱 API 回 HTML 500**（缺金鑰與寄信設定）→ PR #3 修正並重新部署（Workers Builds 檢查通過，版本 0b325f69） | 本次對話的瀏覽器實測；GitHub 檢查紀錄 |
| Failure Recovery | 無網路時全部來源失敗但管線不中斷；保留上次資料；Schema 失敗重試；郵件服務全失敗中止 | 通過（本機離線演練＋單元測試） | pipeline 乾跑紀錄 |

## 未能在此環境驗證
- 實際郵件寄達率、SPF/DKIM/DMARC（需站長的郵件服務與 DNS；Simon 決定稍後設定）。
- PR #3 部署後的正式站行為（訂閱回「即將開放」、`features.report`）：部署成功，但驗證時瀏覽器連線中斷、工作環境的網路不允許連到正式站，待下次確認。
- 7 天連續排程（需時間）。

## 95 分品質門檻（現況評分，誠實版）
| 項目 | 配分 | 得分 | 依據／扣分原因 |
|---|---|---|---|
| 品牌形象與視覺 | 15 | 14 | 設計系統完整、OG 圖；正式 Logo 待提供 |
| UI/UX 及行動裝置 | 15 | 14 | 492 項檢查通過；尚未做專業無障礙稽核工具（axe）全站掃描 |
| 融資教育內容 | 15 | 13 | 30 篇官方來源查證；尚待 Simon 真人審閱、EP53–72 課程未找到 |
| 金融資訊自動更新 | 15 | 12 | 10/12 指標與 9 個來源實際運行；台灣 GDP、五大銀行房貸利率待接；AI 萃取未設定金鑰 |
| Email 訂閱及寄送 | 15 | 10 | 流程完整且 E2E 通過、Worker 已部署；尚無正式郵件服務 |
| 資料正確性 | 10 | 9 | 全部數值來自官方擷取、無模擬數據；匯率序列延遲已註明 |
| SEO 及搜尋 | 5 | 5 | meta、canonical、OG、Article/Breadcrumb/Organization/HowTo/Dataset/DefinedTerm Schema、sitemap、robots、RSS、Pagefind |
| 效能與穩定性 | 5 | 4 | 純靜態、容錯；7 天測試未完成 |
| 資安與隱私 | 5 | 4 | 加密、簽章、限流、CSRF、SSRF；建議後台再加 Cloudflare Access |
| **合計** | 100 | **85** | 網站已上線；電子報未達 95 分正式發布門檻 |

**發布阻斷缺陷檢查**：虛假金融資訊 無／重大資安漏洞 未發現／未經同意寄送 無（未確認者不寄，已測）／退訂失效 無（已測）／重複大量寄送 無（冪等已測）／未授權金融推薦 無／正式資料庫遭破壞 無／金鑰或名單外洩 無（repo 無金鑰，.dev.vars 已忽略）。
**達到 95 分所需**：完成 BLOCKERS 第一節 2（後台密碼）、3、4（+5 分）、台灣指標接通與 AI 金鑰（+4 分）、7 天排程（+1 分）、文章真人審閱（+2 分）。
