# CHANGELOG

## 2026-12-19 11:42 自動衝刺（第 1 次）
- 進度：QA_FAILED 10 → 0、BLOCKED 66 → 54、HUMAN_REVIEW_REQUIRED 133 → 155。
- 研究 22 頁（重寫運作方式、台灣現況、成本、稅務、法規、失敗情境、步驟）：
  - 出借與股權：bond-lending、private-company-equity、agribusiness-equity、stock-lending、etf-lending、settlement-lending、short-cover-lending
  - 土地與空間：building-land-lease、land-lease、billboard-wall、industrial-land-lease、surface-rights
  - 運輸與器材：container-leasing、lighting-rental、aircraft-leasing、vessel-leasing、truck-rental
  - 自助機台與能源：small-hydro、self-service-pet-wash、vending-machine、ice-vending、water-refill-station
- 新增來源 46 個、國際與台灣案例 35 筆（全站案例 218 → 253）。網路查詢 100 次（單次執行上限）用完。
- 更正：land-lease 三七五減租條例適用方向寫反；small-hydro 躉購費率級距；settlement-lending 移除沒有來源的 100 萬元常見資金；地上權與交割借券流程圖改成與內文一致。
- 示意圖：全站 209 張（117 張照片、92 張流程圖）逐張看過；20 張照片與內容不符或以品牌、真人為主體。
  - 已換 14 張（開放授權，作者與授權已登錄）：p2p-lending、mini-storage、digital-products、corporate-dormitory、business-center、cloud-kitchen、office-factory-rental、billboard-wall、shared-studio、lens-rental、pa-system-rental、gpu-compute-rental、stock-footage、line-stickers。
  - 查兩輪沒有合適開放授權圖、暫留原圖 6 張：digital-savings、game-console-rental、water-refill-station（更正替代文字）、online-course、aquaculture-facility、car-rental。
  - 管線修正：Openverse 額度用完時改為直接略過，搜尋由 60 分鐘以上縮短到約 5 分鐘。
- 查不到（7 天內不重查）：
  - 散戶借券成交率、交割借券與標借近期成交金額、個人出借債券的公開管道、未上市公司股東實際報酬。
  - 私有建地、工業地、看板租金行情，私人地主設定地上權的成交資料。
  - P&R 最終清償率；燈具購入價、船價、台灣小貨車出租率與單車淨利；台灣包船淨利。
  - 小水力官方每瓩期初設置成本；寵物洗澡機、製冰販賣機、加水站的台灣設備售價與營收；台灣單台販賣機營業額統計。
- 待人工複核：民法、公司法、證交法、水利法、動物保護法、食安法等條號多依既有知識撰寫，本次未逐條連線核對；台北市廣告物條例讀到的版本為 2016 年公布版，頁面未列後續修正。
- 機制：新增 scripts/passive_income/patches/（研究補強檔，build_data.py 自動套用）與 image_reviews.json（圖片逐張複核結論）。

## V12.0（2026-12-14）品牌流量入口與名單收集
- SIMON HC 中央名單服務（finance.simonhc.com/api/crm/*）：12 張資料表、雙重確認、一鍵退訂、偏好、興趣分群、諮詢需求、匿名事件、個資查詢刪除、後台與稽核、7 封歡迎信排程（預設關閉）。
- 新頁面：免費資產現金流健檢 /checkup/、房東及閒置資產活化健檢 /landlord/、研究手冊 /guide/（摘要）＋ /guide/full/＋PDF、提出需求 /contact/、行銷儀表板 /admin/marketing/（noindex）。
- 首頁改為 14 區塊結構（主 CTA＝免費健檢），移除重複區塊；研究頁加下一步、跨品牌導流、訂閱表單；未過品質門檻的 10 篇 noindex。
- 隱私權政策依個資法第 8 條改寫；每週內容草稿包產生器。
- 電子報：寄信服務未開通，前台如實顯示「開通中」，未宣稱已運作。

## V10.0（2026-12-13）
- 新增 6 種收入模式研究頁：FCN、ELN／RCN、Autocallable、保本型結構型商品、雙元貨幣、設備融資租賃（候選 203 → 209）。
- FCN 研究中心 /passive-income/fcn/：條款名詞、到期損益比較（FCN／Sell Put／Covered Call／持股）、瀏覽器端 Worst-of 路徑模擬、台港新瑞真實條款、S&P 500 1871–2026 回測與限制、專業投資人與疊券。
- 財務模型 14 → 32 種（31 個試算器＋FIRE），全部有自動測試；每個研究頁對應模型或明確「不提供試算」理由。
- 全球實證資料庫 18 → 218 筆（4 個研究代理人＋首席研究員），國際搜尋紀錄 207 個模式，研究頁顯示搜尋紀錄與「待補搜」。
- 首頁改為「你想解決什麼問題」入口；統計改由 pi-stats.ts 單一來源計算，分開顯示研究頁 210 篇＝209 種模式＋1 篇方法論。
- 搜尋改用共用模組 pi-search.mjs，27 個中英文、縮寫、別名測試案例。
- 未知不得填 0：28 篇最低資金修正。
- 持久化：CLAUDE.md、MASTER_SPEC／TASKS／PROGRESS／RESEARCH_STANDARD／QUALITY_GATES／BLOCKERS／RELEASE_CHECKLIST／COST_LOG、執行器腳本、內部進度頁 /passive-income/admin/progress/、30 則內容草稿（未發布）。
- 回滾點：main c5cb6a18（V10 上線前最後一版，含 V9 1c2c81d1）。上線 commit 3690ac37，部署工作流程 49058464487 成功；上線後已抽查 FCN 研究中心、首頁統計、設備融資租賃研究頁。
