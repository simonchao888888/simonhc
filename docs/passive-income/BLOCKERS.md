# 阻塞與待辦（V10，2026-12-13；由 gen_tasks.py 狀態整理）

## B1 國際比較搜尋額度用盡（影響 74 個模式）
本輪所有研究代理人共用的 WebSearch 額度（200 次）用完，以下模式的國際搜尋紀錄如實記為「尚未搜尋」，研究頁顯示「待補搜」。沒有編造任何搜尋紀錄或案例。
**解法**：Simon 傳下一則訊息開新一輪，執行 `python3 scripts/passive_income/v10/run_research_queue.py --status BLOCKED --batch 10` 分批補搜。

模式（BLOCKED，其餘通過自動門檻）：stock-lending、settlement-lending、short-cover-lending、etf-lending、private-lending、p2p-lending、receivables-financing、mortgage-note、farmland-lease、industrial-land-lease、surface-rights、parking-space、telecom-tower、solar-site-lease、rental-management-service、self-service-lockers、shared-studio、luxury-car-rental、scooter-rental、e-bike-rental、truck-rental、vessel-leasing、aircraft-leasing、vending-machine、claw-machine、automated-coffee-kiosk、water-refill-station、ice-vending、power-bank-kiosk-host、rooftop-solar、aquavoltaics、battery-swap-site-lease、wind-project、energy-performance-contract、renewable-energy-certificates、farm-machinery-rental、greenhouse-lease、smart-farm-equipment、cold-storage-rental、orchard-rights、aquaculture-facility、agri-processing-equipment、irrigation-equipment、drying-equipment、font-licensing、industrial-design-licensing、youtube-channel、website-ads、blog-affiliate、podcast、domain-leasing、e-commerce-revenue-share、private-equity、franchise-royalties、operating-rights-licensing、crypto-staking、crypto-lending、defi-yield、validator-node、covered-call、cash-secured-put、option-income-etf、commercial-annuity、labor-pension-monthly、labor-insurance-old-age-pension、national-pension

## B2 來源少於 2 個（QA_FAILED，10 篇）
bond-lending、building-land-lease、billboard-wall、land-lease、container-leasing、lighting-rental、self-service-pet-wash、small-hydro、agribusiness-equity、private-company-equity。需在下一輪搜尋時補第二個獨立來源；在補齊前頁面維持研究初稿、不進排名。

## B3 最低資金未查證（170 篇）
未知一律顯示「待查證」（null），本輪把 28 篇原本沒有依據填 0 的頁面改為 null 或保留有說明的 0（例如「屋主不需出資」）。

## B4 匯率
只有 USD（央行 2026-12-10）可換算新台幣；JPY、GBP、HKD、EUR、SGD、AUD、CAD、KRW、CHF 案例只顯示原幣，待取得同日官方匯率。

## B5 網路白名單
建置環境只能連到套件庫與 GitHub；來源網址的 HTTP 狀態檢查記為「未測」。S&P 500 回測資料取自 GitHub 上的 datasets/s-and-p-500（月平均價）。

## B6 人工審核
全部 210 篇維持「研究初稿・待 Simon 審核」；RELEASE_READY 需 Simon 審核後才會出現（目前 0）。

## B7 未執行的檢查
Lighthouse 未執行（記為未測）。響應式檢查已用 Playwright 在 390／768／1440／1920 執行（無水平捲軸、無 JS 錯誤）。

## B8 非本專案
`tests/consistency.py`（新竹房產站：首頁／llms.txt 與實價登錄數字一致性）在 2026-12-12 實價登錄自動更新後失敗，與被動收入研究所無關，未修改。
