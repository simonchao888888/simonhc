# 勝算研究室 ODDS INSIGHT — V3.1

繁體中文博弈數學、統計機率、全球規則與會員經濟知識研究平台。
**看懂勝算，更要看懂風險。KNOWLEDGE OVER LUCK.**

## 快速開始

```bash
npm install
npm run dev          # 開發伺服器
npm test             # 44 項數學與功能測試（Vitest）
npm run evidence     # 實際執行全部測試與求解器，結果寫入 src/data/test-evidence.json（研究證據中心顯示）
npm run build        # 型別檢查＋一般多檔建置 → dist/
npm run build:single     # 單一 HTML 檔（hash 路由預覽版）→ dist-single/index.html
python3 -m pytest python -q   # Python 獨立核算測試（11 項；三張撲克比對另需 numpy）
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

## 發布到 simonhc.com/odds/（V3.1）

```bash
cd odds-insight && npm install
npm run evidence                   # 1. 實際執行 8 組測試並記錄時間與結果（失敗會如實記錄）
# 2. 先把原始碼（含 test-evidence.json）commit，取得原始碼 commit ID
OI_COMMIT=$(git rev-parse HEAD) npm run build   # 3. 建置：頁尾與研究證據頁會顯示這個 commit
# 4. 部署：保留舊的 assets，避免 CDN 快取中的舊 HTML 找不到舊的 JS
mkdir -p ../public/odds && cp -r ../public/odds/assets /tmp/odds-old-assets 2>/dev/null
rm -rf ../public/odds && mkdir -p ../public/odds && cp -r dist/. ../public/odds/ && cp -n /tmp/odds-old-assets/* ../public/odds/assets/ 2>/dev/null
git add -A && git commit -m "odds: 更新勝算研究室" && git push   # deploy.yml 自動發布
```

- 研究證據中心的 JSON／CSV 與研究程式由 `scripts/prerender.mjs` 寫到 `dist/evidence/`。
- 是否開放搜尋引擎索引由 `src/data/publish.ts` 的品質閘門決定；不要手動移除 noindex。
- 版本號在 `src/lib/version.ts`；建置時間與 commit 由 `scripts/build.mjs` 注入。

回滾：`git revert <commit>` 後 push，deploy.yml 會在數分鐘內重新發布上一版。
驗收報告：V3.0 見 `docs/REPORT-V3.md`，V3.1 見 `docs/REPORT-V3.1.md`。
