# V9.3 功能完成度矩陣（2026-12-22）

正式網站檢查（2026-12-21 23:5x 以 WebFetch 讀取 finance.simonhc.com）：主選單仍為「融資百科、學習中心、槓桿實驗室…」，首頁沒有銀行 VIP；/bank-vip/ 無法開啟。原因：PR #24（V8.0＋V9.2＋V9.3）尚未合併到 main，Workers Builds 只部署 main。

| 功能 | 狀態 | 證據 |
|---|---|---|
| /bank-vip/ 名錄、搜尋、篩選、四家比較 | 已開發・尚未部署 | tests/e2e/v93check.mjs 74/74；tests/screenshots/v93/*_bankvip.png、*_compare4.png |
| /bank-vip/<代碼>/ 69 頁詳細頁（45 個欄位、版本紀錄、來源） | 已開發・尚未部署 | *_bankdetail.png |
| /bank-vip/rankings/（公開門檻、跨行轉帳公開數字並列） | 已開發・尚未部署 | *_rankings.png |
| 權益分類比較（融資、存匯、跨轉、機場、生活、私銀）、優惠到期與版本 | 已開發・尚未部署 | /bank-vip/#benefits、#events |
| 入口：桌面選單、手機選單、首頁主視覺、六大研究中心、VIP 區塊、頁尾、sitemap、站內搜尋 | 已開發・尚未部署 | v93check 全數通過（sitemap 71 個 bank-vip 網址；搜尋「國泰世華 VIP」有結果） |
| 首頁六大研究中心（16:9 真實照片，3×2／2×3） | 已開發・尚未部署 | *_home.png |
| demo.html 設計母版、共用元件（v9/SectionHeading、PhotoCategoryCard、RateCard、BankCard、SourceReference、RiskDisclosure） | 已開發・尚未部署 | src/components/v9/ |
| 圖片錯配修正（當舖、標會、租賃、債券）、分類照片封面 | 已開發・尚未部署 | docs/IMAGE_AUDIT_V92.md |
| 美債財政部 CSV＋H.15＋FRED、Policy Registry、全球央行、新聞中心 | 已開發・尚未部署（V8.0） | docs/V80_REPORT.md |
| 銀行官方來源每日監測 | 已開發・已在 GitHub Actions 分支實跑（62 基準、7 連線失敗） | src/data/bank_watch.json |
| 69 家 VIP 逐項查證 | 尚未完成（27 部分官方資料、9 明確門檻、42 僅名錄） | src/data/banks.json |
| 與金管會銀行局名錄核對 | 外部權限阻斷（金管會網站對排程主機回 403），需人工 | BLOCKERS V9-3 |
| AI 新聞摘要、變動內容 AI 萃取 | 外部權限阻斷（未設定 AI 金鑰，付費） | BLOCKERS V8-1 |
| 金管會新聞來源 | 外部阻斷（403） | BLOCKERS V8-3 |
| 美國 PCE | 外部阻斷（FRED 403、BEA 需金鑰） | BLOCKERS V8-2 |
