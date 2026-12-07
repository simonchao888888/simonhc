# 進度紀錄（progress.md）

## 2026-12-07（第 1 次工作）

### 實際成果與證據
| 成果 | 證據 |
|---|---|
| 既有網站盤點：Astro 靜態站、GitHub Pages＋Cloudflare Worker、D1 事件計數、V4 設計系統、本站實價登錄租金資料 | 沿用 Base.astro、v4.css、/api/event、`/rent/` 的毛租金報酬率 |
| 競品研究 17 個網站（台灣 11、海外 6） | competitor-analysis.md，未知數據標「未知」 |
| 市場驗證計畫 | market-validation.md（5 個假設、門檻、停損條件） |
| 研究資料庫 30 種初稿＋100 種清單 | `src/data/passive_income/*.json`；63 筆來源（A/B/C 分級） |
| MVP 網站 37 頁 | `/passive-income/` 首頁問卷、百科篩選、30 研究頁（7 種圖表）、比較、模擬器、FIRE、方法論、驗證儀表板 |
| 五項指標公式 v0.1 | `src/lib/pi-calc.mjs`、scoring-model.md |
| 內容生產系統 | `content/passive-income/drafts/` 30 份（SEO 大綱、30/60 秒腳本、FB、LINE、摘要、FAQ、教學案例）＋ schedule.json，全部「待審核」 |
| 事件追蹤 | `public/pi-track.js`＋worker.js 白名單 9 個事件 |
| 測試 | tests/pi.test.mjs 23 項通過；既有測試仍通過；手機 390px 無破版 |
| 預覽 | Claude artifact「Simon 被動收入研究所」 |

### 研究中的重要發現（供 Simon 審核）
- 新竹整層出租：以本站中位數全額現金試算，稅前淨收益率約 1.59%，低於臺銀一年期定存 1.70%。
- 二房東：以新竹市 3 房中位數 21,000 元承租、每房轉租 8,000 元，扣空租與裝修攤提後年虧約 6.2 萬。
- 自助洗衣：業者常說 4~5 年回本；以同一來源營收中間值並計入 12 年設備汰換，年淨利為負，損益平衡需年營收約 91 萬。
- 高股息 ETF SPI 最高的原始結果被「高本金風險上限 B」規則壓到 B，避免誤導。
- 「SPI」與美國 Smart Passive Income 品牌縮寫相同，需決定是否更名。

### 問題與限制
- 所有研究皆為初稿，未經 Simon 審核，因此 `publish=false`、未合併正式站。
- 12 種模式缺可查證收益數據（不評分）、5 種含關鍵假設（不評分）。
- 經營者訪談 0 筆；問卷已建立。
- 無搜尋量工具，關鍵字量級未知。
- LINE 官方帳號未開通；按鈕顯示「籌備中」。
- 成本假設（房屋稅、修繕、設備單價、光電每瓩造價與發電量）需以實際稅單與報價替換。

## 已完成清單
README、PRD、competitor-analysis、market-validation、research-methodology、data-sources、scoring-model、cost-control、progress、test-report、deployment；網站原始碼；研究資料庫；30 種研究初稿；比較工具；現金流試算器；FIRE 計算機；圖文視覺化；資料來源清單；測試；成本紀錄（0 元）；商業驗證儀表板（/passive-income/dashboard/）。

## 未完成清單
- [ ] Simon 審核 30 筆研究（數字、措辭、評等）
- [ ] 開通 LINE 官方帳號並填 `lineUrl`
- [ ] 合併 main 上線（需授權）
- [ ] 造訪統計依路徑分組（Worker 修改）
- [ ] 新竹車位、店面租金統計（可由實價登錄租賃資料計算）
- [ ] 第 31~100 種研究
- [ ] 經營者訪談（目標每類至少 2 位）
- [ ] 三種付費商品的預售頁與法規審查（投顧／經紀業）

## 下一步（建議順序）
1. Simon 審核前 10 種（金融 5＋新竹不動產 5），通過即可先上線。
2. 開通 LINE、上線、接 Search Console。
3. 用本站實價登錄資料補新竹車位與店面租金，讓車位出租可評分。
4. 開始第 1 批經營者訪談（自助洗衣、包租代管）。
