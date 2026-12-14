# SEO 與社群內容規格（V12）

## 研究頁（210 篇）
- Title：「{模式名稱}：真實淨現金流、稅費與風險」；Meta description：研究摘要前 150 字；H1＝模式名稱；canonical、breadcrumb（研究所首頁→收入大全→領域→分類→頁面）、FAQ 與 Article 結構化資料、圖片 ALT（圖片稽核）、作者與「研究初稿・待 Simon 審核」、來源與查證日期——V8～V10 已具備，V12 沿用。
- V12 新增：每頁「下一步」（免費健檢、試算本模式、研究手冊）、依分類的跨品牌延伸閱讀、頁尾訂閱表單（行銷同意不預先勾選）。
- 索引規則：未通過品質硬門檻（QA_FAILED，目前 10 篇）與「資料不足／待法規確認」的頁面 `noindex` 並排除於 sitemap；完整版手冊、隱私權、週報、需求表單、後台不進 sitemap。

## 主題群集（樞紐頁 → 研究頁）
| 群集 | 樞紐頁 |
|---|---|
| 被動收入大全 | /passive-income/library/ |
| 100 萬現金流 | /passive-income/million/、/passive-income/checkup/ |
| 房地產出租 | /passive-income/domain/property/、/passive-income/landlord/ |
| 股票借券 | /passive-income/stock-lending/、/passive-income/category/lending/ |
| FCN 結構型商品 | /passive-income/fcn/ |
| 自助洗衣 | /passive-income/category/self-service/ |
| 車輛及遊艇出租 | /passive-income/domain/transport/ |
| 設備租賃 | /passive-income/domain/equipment/ |
| 退休及財務自由 | /passive-income/retirement/、/passive-income/fire/ |
不新增大量重複或缺乏研究價值的 SEO 文章；長尾主題庫即既有 209 種收入模式研究頁。

## UTM 命名規則
`utm_source`＝平台（facebook、instagram、youtube、line、newsletter、threads）；`utm_medium`＝social／email／referral；`utm_campaign`＝`pi-{ISO 週}-{內容代碼}`（例 `pi-2026-w51-fb1`）、歡迎信 `welcome-d{天數}`。跨品牌連結不加 UTM，改由 `brand_switch` 事件計數。

## 每週社群草稿包
`python3 scripts/passive_income/v12/weekly_content.py` → `docs/passive-income/content/{週}.md／.json`：7 篇 FB、5 支 45 秒短影音、3 張 1080×1350 圖卡規格、1 封週報草稿、1 篇 Simon 長文大綱，全部附研究頁網址＋UTM，只引用研究頁中附來源的事實，不自動發布。
