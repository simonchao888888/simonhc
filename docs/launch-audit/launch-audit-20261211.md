# SIMON HC V7.0 正式上線驗收報告（2026-12-11）

範圍：https://simonhc.com/passive-income/（主要）、https://simonhc.com/（母網站）、新增品牌中心 https://simonhc.com/brands/。
原則：不換框架、不改既有網址、保留既有功能與 SEO；只做可逆的修正與新增。

## 結論：GO（有條件）

被動收入研究所可以正式公開宣傳。P0 中會造成錯誤或誤導的問題已修正並上線；電子報改為「尚未開放訂閱」（不收 Email），不構成阻斷。
宣傳前仍須由 Simon 本人完成的事項見「尚未完成事項」第 1～3 點。

## 一、上線前發現的問題與修正

| # | 等級 | 問題 | 處理 |
|---|---|---|---|
| 1 | P0 | 研究所首頁、分類頁、領域頁的分享圖指向不存在的 `/pi-og.jpg`（Facebook 分享沒有圖片） | 新增正式分享圖 `og-launch.jpg`（1200×630）；33 篇研究各自一張分享圖；分類、領域頁改用正式分享圖（原本是 WebP 或 SVG，Facebook 不一定支援） |
| 2 | P0 | 工具頁標題寫「13 種」、首頁寫「14 種」 | 原因是工具頁標題寫死，不是快取。改為由程式計算（13 個試算器＋財務自由計算機＝14） |
| 3 | P0 | 電子報表單可送出，寄信服務未啟用時仍會把 Email 存進資料庫並顯示「已收到申請」 | 新增設定 `newsletterOpen=false`：表單整個停用，不收 Email，明確寫「尚未開放訂閱」；頁首按鈕改為「研究週報」 |
| 4 | P1 | 研究方法頁「引用 96 筆來源」與首頁「156 筆」看起來矛盾 | 改寫為「來源庫共 156 筆：研究與案例引用 96 筆，另 60 筆用於競品與方法研究」 |
| 5 | P1 | 創辦人資料寫「實戰約 15 年」，未反映 2025 年起全職 | 創辦人資料檔（`src/data/founder.json`，所有網站共用）改為「2010 年開始投資、2025 年起全職、買賣實戰 250 間以上、17 年科技產業專案業務經驗」 |
| 6 | P1 | 研究所沒有錯誤回報入口 | 每篇研究底部新增「回報這篇研究的錯誤」，自動帶入頁面網址到 /report/ |
| 7 | P2 | 無障礙：品牌連結的 aria-label 與可見文字不一致、金色小字對比不足 | 已修正（Lighthouse 無障礙 100） |

六大／八大領域：前台一律是「八大資產領域」（底層 20 大細分類）；「六大」只出現在程式註解（V5 舊版），前台沒有混用。

## 二、品牌整合（P1）

- 中央品牌設定：`src/data/brand-registry.json`（欄位依指令 14 項；含 status、last_verified_at）。
- 品牌中心：/brands/（主標、創辦人、三大事業領域、品牌卡片、最新研究、免費工具、社群、聯絡）。
- 創辦人頁：/brands/founder/（Simon 本人提供的照片，未經 AI 生成）。
- 母品牌導覽列（SIMON HC 標誌、探索品牌 Mega Menu、關於 Simon、Facebook、品牌中心）：已加到新竹房產情報站全站、被動收入研究所全站、品牌中心。手機版為可展開選單；點外面或按 Esc 會收合。
- 共用母品牌 Footer：同上三處；各站原本的 Footer 與專屬聲明保留在下方。
- 研究頁底部：追蹤 Simon 哥、分享本篇研究（Facebook 分享網址＝正式文章網址）、閱讀相關研究、回到品牌中心、錯誤回報；金融類研究導到金融知識研究所、不動產類導到新竹租金行情（只在內容相關時出現）。
- 跨品牌導流規則（`content_routes`）：租金行情→住宅出租研究、房貸政策→資產活化與融資、Simon 哥觀點→資產活化地圖。每頁最多一則。

### 品牌盤點（2026-12-11 實際打開確認）

| 品牌 | 網址 | 狀態 | 說明 |
|---|---|---|---|
| 新竹房產情報站 | https://simonhc.com/ | live | 正常 |
| Simon 被動收入研究所 | https://simonhc.com/passive-income/ | live | 正常 |
| 台灣凶宅資料研究所（房產事件地圖） | https://simonhc.com/risk-map/ | live | 分享圖品牌名與頁面標題不一致，待統一 |
| Simon 金融知識研究所 | https://finance.simonhc.com/ | live | 頁尾「營運主體：待設定」 |
| 勝算研究室 ODDS INSIGHT | https://simonhc.com/odds/ | live | 獨立品牌、18+、不與被動收入或金融研究互相導流 |
| 知行圖譜 | https://insight.simonhc.com/ | beta | 營運者與客服未填、商標檢索中；只在品牌中心標「公開測試」，不進導覽 |
| AI 短影音平台 | https://simonhc.com/ai-video/ | coming_soon | 該網址目前只是一頁 12/12 實體課報名頁，不是品牌平台；不放前台 |
| 都更、投資學院 | — | 不存在 | 原始碼與網站都沒有找到，未列入 |

母品牌導覽與 Footer 尚未加到：風險地圖、勝算研究室、金融知識研究所、知行圖譜（各自獨立建置，需分別改版，排入下一批，不影響本次上線）。

## 三、電子報驗收

| 項目 | 結果 |
|---|---|
| Email 格式驗證、同意勾選、雙重確認、重複訂閱、退訂 | 程式已具備（`cloudflare/worker.js` `/api/subscribe`），但**未做實際寄信測試** |
| 確認信寄送 | **未完成**：沒有寄信服務帳號（Resend）與 `RESEND_API_KEY`，也沒有經授權的測試信箱 |
| SPF／DKIM／DMARC | **未設定**（需在網域 DNS 設定，Simon 本人操作） |
| 前台狀態 | 已停用訂閱表單，明確顯示「尚未開放訂閱」，不收、不存任何 Email |

依指令未購買寄信服務、未寄任何信。

## 四、Facebook 與分享預覽

- 確認使用的粉絲專頁：https://www.facebook.com/simonchao888/（Simon 本人提供）。舊資料的 facebook.com/simon591 未在任何網站頁面使用。個人帳號與粉絲專頁的分工待 Simon 確認。
- og:title、og:description、og:image（絕對網址、1200×630 JPG）、og:url、og:type（研究頁為 article）、canonical：自動測試逐頁檢查 33 篇研究全部通過。
- Facebook Sharing Debugger：需要登入 Facebook，本環境無法使用；改以上述標籤檢查與上線後抓取正式網頁確認。上線後請 Simon 用 https://developers.facebook.com/tools/debug/ 貼上首頁網址按「Scrape Again」，以清除 Facebook 的舊快取（舊快取會是沒有圖片的版本）。
- 宣傳連結 UTM：`https://simonhc.com/passive-income/?utm_source=facebook&utm_medium=organic_social&utm_campaign=passive_income_launch_20261211`

## 五、流量追蹤

- 既有分析：站上自建的 `/api/event`、`/api/visit`（Cloudflare D1，只記事件名稱計數，不用 Cookie、不收個資）。沒有發現 GA4。
- 標準事件名稱：brand_switch、research_view、calculator_start、calculator_complete、compare_start、facebook_click、newsletter_signup、line_click、consultation_request。
  前端以標準名稱記錄，送到伺服器時對應到既有計數名稱（例如 research_view→pi_view），同一事件只計一次。
- brand_switch、calculator_complete 兩個新名稱已加進 worker 白名單，**需 Simon 在 Cloudflare 後台重新部署 worker 後才會計數**（在那之前伺服器會拒收，不影響網站功能）。
- 事件只送名稱，不送任何金額、貸款、Email。

## 六、實際測試結果（本機建置版，2026-12-11）

| 測試 | 結果 |
|---|---|
| 研究所單元測試 | 75／75 |
| 品牌整合測試（新增 `tests/brand.test.mjs`） | 13／13 |
| 瀏覽器端對端（搜尋、篩選、收藏、比較、資產活化地圖、全部試算、儀表板匯出與清除、表單） | 46／46 |
| 試算公式與資料一致性 | tools ok、consistency ok |
| 內部連結 | 研究所 11,901 個連結 0 斷鏈；品牌中心與主站 739 個連結 0 斷鏈 |
| 390／768／1440 無水平溢出、JS 錯誤 | 7 個頁面 × 3 種寬度全部無溢出、0 個 JS 錯誤；母品牌選單三種寬度都能開啟、Esc 可收合 |

Lighthouse（行動版模擬、本機伺服器；Google 字型在測試環境被擋，正式網站數字會略有不同）：

| 頁面 | 效能 | 無障礙 | 最佳做法 | SEO | LCP |
|---|---|---|---|---|---|
| /passive-income/ | 95 | 100 | 96 | 100 | 2.9 秒 |
| /passive-income/high-dividend-etf/ | 97 | 100 | 96 | 100 | 2.4 秒 |
| /passive-income/tools/ | 99 | 100 | 96 | 100 | 1.9 秒 |
| /brands/ | 98 | 100 | 96 | 100 | 2.3 秒 |
| /brands/founder/ | 100 | 100 | 96 | 100 | 1.5 秒 |

最佳做法 96 的扣分來自本機沒有 `/api/visit` 等後端（主控台 404），正式網站不會出現。

截圖：`docs/launch-audit/screens/`（pi-home、brands、founder、research、tools、newsletter、hsinchu-home、brandmenu 各 390／768／1440，另有 research-follow、brand-footer、newsletter-closed）。改版前截圖未保留；改版前版本可由備份分支重現。

## 七、SEO

- 未更改任何既有網址；canonical、sitemap 沿用。品牌中心兩頁自動進入 sitemap。
- 資料不足、待法規確認的研究頁維持 noindex；正式網站未誤用 noindex。
- 新增 Organization（含 subOrganization）、Person 結構化資料。

## 八、尚未完成事項（需要 Simon 本人或授權）

1. 確認創辦人實績：「累積教學學員 200 人以上」尚未確認，**目前未公開顯示**；確認後在 `founder.json` 加入即可。
2. 確認 facebook.com/simon591 是否仍經營，以及個人帳號與粉絲專頁的分工。
3. 上線後到 Facebook Sharing Debugger 重新抓取首頁與一篇研究頁。
4. 電子報：申請寄信服務、設定 SPF／DKIM／DMARC、提供授權測試信箱 → 實測後把 `newsletterOpen` 改為 true。
5. Cloudflare 後台重新部署 worker（新事件白名單）。
6. LINE 官方帳號網址（驗證後填入 `brand-registry.json` 與研究所設定）。
7. 其他子網站（風險地圖、勝算研究室、金融知識研究所、知行圖譜）加上母品牌導覽與 Footer。
8. 研究初稿人工審核（目前 0 篇）、L3 實戰案例。

## 九、重大風險

- 研究內容仍為初稿、未經人工審核：首頁公告與每頁都已標示，宣傳文案不可寫成「已完成研究」。
- 不可宣稱台灣第一、最大、最權威（品牌中心與公告都沒有這類用語，已列入自動測試）。

## 十、版本、備份與回復方案

- 上線前備份：分支 `backup/pre-v7-20261211`（＝上線前的 main）。
- 回復方法：`git revert <V7 提交>` 後推到 main，或把 main 重設為備份分支後推送；GitHub Actions 會自動重新發布。
- 關閉電子報不需回復；要開放時只改設定檔一行。

## 十一、實際成本

0 元（未新增任何付費服務）。
