# V4.0 發布與回滾說明

業主 2026-12-14 決定：**V4 先放預覽網址，看過再切換**。

**2026-12-22 更新：業主看過 V7 預覽後同意切換，正式站 https://simonhc.com/risk-map/ 已改由 V7（V4 架構＋V7 介面）建置**（`site/PRODUCTION_EDITION`=v7，每日排程的 `python3 site/build_site.py` 會自動改建 V7）。原有網址全部保留，sitemap 只多了 checklist/ 與 disclosures/。回滾見 `docs/V7_REPORT.md`。以下為切換前的說明，保留備查。

## 預覽版
- 網址：https://simonhc.com/risk-map-preview/（每頁 `noindex`、不寫 sitemap；canonical 指向預覽網址本身）
- 內容：輸出到 `public/risk-map-preview/`。推送 main 後，GitHub Actions「Deploy」會和整個 simonhc.com 一起發布。
- 重建：在 `riskmap/` 執行 `bash site/v4/build.sh`，依序做這四件事：
  1. V4 資料：`python3 -m pipeline.v4_build`
  2. V4 稽核：輸出到 `audit/v4/audit/`
  3. 網站：`python3 site/v4/build_v4.py`
  4. 查證清單 PDF：`site/v4/tools/make_pdf.cjs`
- 每日排程也會跑這支腳本（手冊 `docs/DAILY_NEWS_CRAWL.md` 第 3 步），讓預覽版的資料跟正式站同步。預覽版建置失敗不影響正式站。

## V6.0 介面（2026-12-21）
- 預覽版已換成 V6 介面：品牌統一為「凶宅研究所」、首頁重構、地圖五種模式、地圖工作台與手機版。改動都在 `site/v4/`（`build_v4.py`、`assets/v4.css`、`map.js`、`gis.js`、`home-map.js`、`favicon.svg`）；資料管線沒有改。
- 正式站 V3 只改了品牌文字（`site/build_site.py` 的 BRAND 等常數與首頁 SEO 標題／描述）與分享圖，版型不變。
- 外部服務：OpenFreeMap 向量圖磚（`tiles.openfreemap.org`，免金鑰）、國土測繪中心 OpenData 版臺灣通用電子地圖（`wmts.nlsc.gov.tw`），都只在使用者選「淺色街道」「深色研究」或首頁地圖載入時才連線；任何一個連不到都會自動退回行政區分色。網站目前沒有 CSP 設定，不需要另外開白名單；日後若加 CSP，要把這兩個網域加進 `connect-src`、`img-src`（OpenFreeMap 字型也在同網域）。
- 切換上線的步驟不變（下方「切換上線」）。

## 架構（為什麼正式站不受影響）
| 項目 | 正式站（V3） | 預覽版（V4） |
|---|---|---|
| 資料管線 | `pipeline.run build` → `public/risk-map/data` | `pipeline.v4_build` → `public/risk-map-preview/data` |
| 實價登錄分組 | 同門牌字串（306 筆） | 同門牌＋同移轉層次（310 筆，可人工回復） |
| 網站產生器 | `site/build_site.py`（未修改） | `site/v4/build_v4.py`：以模組匯入 V3 產生器，只覆寫版型、首頁、證據卡等 |
| 資產 | `site/assets/` | `site/assets/`，加上 `site/v4/assets/`（`v4.css`、`map.js`、`stats.js`、PDF） |
| 稽核 | `audit/DATA_AUDIT.*` | `audit/v4/audit/DATA_AUDIT.*` |

共用程式只做了兩項向下相容的修改，都有參數，預設值維持原行為，pytest 確認正式站結果不變：
- `pipeline/registry_import.py`：加了 `by_unit`
- `pipeline/data_audit.py`：加了 `pub`、`outdir`

## 切換上線（業主核准後）
1. 在 `riskmap/` 執行 `bash site/v4/switch_to_production.sh`（只在本機建置到 `public/risk-map/`，不會推送）。
2. 修改 `docs/DAILY_NEWS_CRAWL.md` 第 3 步，把正式站建置指令換成：
   - `python3 -m pipeline.v4_build ../public/risk-map/data`
   - V4 稽核
   - `python3 site/v4/build_v4.py --production`

   每日排程才不會用 V3 覆蓋 V4。
3. 跑測試：
   - `python3 -m pytest -q tests/`
   - `bash tests/ops_e2e.sh`
   - 用 `node tests/v4_e2e.cjs http://127.0.0.1:8765/risk-map/` 對正式路徑跑瀏覽器測試
4. 決定是否刪除 `public/risk-map-preview/`，然後 commit、推送 main。
5. 到 Google Search Console 重新提交 `https://simonhc.com/risk-map/sitemap.xml`（V4 正式模式 107 頁可索引）。
6. 司法研究與知識文章在律師審查前維持 noindex；審查完成後，把 `build_v4.py` 的 `LEGAL_REVIEWED` 改成 `True`。

## 回滾
- **預覽階段**：正式站沒有變動。要撤掉預覽版，執行 `git rm -r public/risk-map-preview` 後推送。
- **切換之後**：
  - 用 `git revert -m 1 <切換的合併 commit>` 還原，推送後自動部署。
  - 或在 `riskmap/` 執行 `python3 -m pipeline.run build && python3 site/build_site.py`；V3 產生器一直保留在 repo。
- **完整備份**：分支 `backup/risk-map-v3.2.4-pre-v4`，指向 V4 開工前的 main（commit `012e2d15`）。
  - 這個環境不能推送 git tag，所以用分支當回滾點。
  - 資料檔都在 git 版本控制內，任何 commit 都能還原。

## 費用與服務
- 沒有新增付費服務。
- OpenFreeMap 是免費、免金鑰的公共圖磚服務（官方鼓勵捐款，非必要）。
- 其他都是靜態檔案，在既有的 GitHub Actions 與 Cloudflare Worker 上執行。
