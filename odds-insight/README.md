# 勝算研究室 ODDS INSIGHT — V2.0 網站 Demo

繁體中文博弈數學、統計機率、全球規則與會員經濟知識研究平台。
**看懂勝算，更要看懂風險。KNOWLEDGE OVER LUCK.**

## 快速開始

```bash
npm install
npm run dev          # 開發伺服器
npm test             # 32 項數學與功能測試（Vitest）
npm run build        # 型別檢查＋一般多檔建置 → dist/
npm run build:single     # 單一 HTML 檔（hash 路由預覽版）→ dist-single/index.html
python3 -m pytest python -q   # Python 獨立核算測試（只需標準函式庫＋pytest）
python3 python/oi_math.py > src/data/python-crosscheck.json   # 重新產生交叉核算檔
```

## 專案結構

```
src/engine/      獨立數學引擎（不依賴 UI）
  rational.ts      BigInt 精確分數
  core.ts          EV／House Edge／RTP／三結果合計
  baccarat.ts      百家樂 1–16 副牌精確組合枚舉
  games.ts         輪盤、骰寶、Craps、三張撲克、彩券、德州撲克、21 點莊家分布
  stats.ts         seeded 蒙地卡羅、二項分布、Wilson 區間、連敗 DP、破產機率
  travel.ts        旅遊真實成本核算
  registry.ts      研究結果登錄表（全站數字由此即時計算）
  audit.ts         AI 交叉審核引擎（多數決不等於驗證）
  engine.test.ts   自動化測試（含與 Python 版逐位比對）
python/          Python Fraction 機率樹獨立實作＋pytest
src/data/        結構化資料（games、sources、courses、loyalty、regions、articles、changelog…）
src/components/  設計系統、原創 SVG 圖像、圖表、12 個實驗工具、版面
src/pages/       36 條路由的頁面
brand/           Logo（橫式／直式／深淺色）、OI 圖標、Favicon、社群頭像 SVG
public/          robots.txt（Demo 全站 noindex）、sitemap.xml
docs/REPORT.md   交付報告：完成清單、測試結果、未確認資料、品質評分、V3.0 建議
```

## 路由

Demo 使用 hash 路由（`/games/baccarat` ⇄ `#games--baccarat`），可在任何靜態主機與 Claude Artifact 中運作。
正式部署建議改為 History API 或 Next.js，以利搜尋引擎索引。

## 尚未串接（刻意未啟用）

AI API、電子郵件寄送、金流、伺服器端帳號與權限、資料庫（PostgreSQL）。
所有相關介面都明確標示為 Demo，未偽裝成已串接。

## 發布到 simonhc.com/odds/（V3.0：真實路徑＋預渲染）

```bash
cd odds-insight && npm install && npm test && python3 -m pytest python -q
npm run build                      # dist/：126 個預渲染頁面、sitemap.xml、og.png
rm -rf ../public/odds && mkdir -p ../public/odds && cp -r dist/. ../public/odds/
git add -A && git commit -m "odds: 更新勝算研究室" && git push   # deploy.yml 自動發布
```

回滾：`git revert <commit>` 後 push，deploy.yml 會在數分鐘內重新發布上一版。
V3.0 驗收報告見 `docs/REPORT-V3.md`。
