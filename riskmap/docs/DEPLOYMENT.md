# DEPLOYMENT

## 現況
| 環境 | 位置 | 狀態 |
|---|---|---|
| 正式（V2） | https://simonhc.com/risk-map/ ← `main`（合併提交 92827ba，2026-12-09 06:2x 上線） | 運作中 |
| V1 備份 | tag `risk-map-v1`（80d4010）、`riskmap/backup_v1/` | 回滾用 |
| Staging 預覽 | Claude 私人 artifact（只有業主看得到，staging 版 noindex） | 見最終報告連結 |

主站部署鏈：push `main` → GitHub Actions `deploy.yml`（`npm run build` = Astro＋`scripts/hash_assets.mjs`）→ `gh-pages` → Cloudflare Worker「simonhc」讀 raw 檔回應（約 5 分鐘快取）。`public/risk-map/` 內的檔案原樣複製，不經 Astro 處理。

## 上線步驟（2026-12-09 業主同意後已執行）
```bash
git checkout main && git pull
git merge --no-ff risk-map-v2 -m "risk-map V2 上線"
git push origin main            # 觸發 deploy.yml，約 2–3 分鐘後 gh-pages 更新，再約 5 分鐘 Worker 快取更新
```
上線後檢查（約 10 分鐘內）：
1. https://simonhc.com/risk-map/ 、/map/、/statistics/、/events/?city=taipei、/city/hsinchu-city/ 皆 200，Console 無錯誤。
2. V1 舊分享連結 `https://simonhc.com/risk-map/#f-D18D08H1` 會轉到 `/risk-map/events/?id=nfa-D18D08H1`。
3. https://simonhc.com/robots.txt 有 `Sitemap: https://simonhc.com/risk-map/sitemap.xml`。
4. 主站其他頁（首頁、/news/、/ai-video/、/feedback/）正常。
5. Google Search Console 提交 `risk-map/sitemap.xml`（業主帳號）。

## 回滾
**方法 A（建議）**：還原合併提交
```bash
git checkout main && git pull
git revert -m 1 92827ba   # V2 合併提交；之後的修正提交 4a46073、618f1ec 也一併 revert
git push origin main
```
**方法 B（只還原風險地圖）**：
```bash
git checkout main
git rm -r -q public/risk-map && git checkout risk-map-v1 -- public/risk-map
git commit -m "risk-map 回滾至 V1" && git push origin main
```
`riskmap/backup_v1/index.html` 與 `og.jpg` 另有備份（SHA256SUMS 可驗證）。回滾後 Worker 快取約 5 分鐘內更新；如需立即生效，在 Cloudflare 後台對 `/risk-map/*` 清除快取。

## 每日資料更新（Mac mini）
- 腳本：`riskmap/ops/daily_update.sh`（只抓消防署新公告到審核佇列，**不自動公開、不 push**）。
- 排程：`riskmap/ops/com.simonhc.riskmap.daily.plist`（launchd，每天 07:17）。安裝步驟寫在 plist 註解。
- 審核後發布：`python3 -m pipeline.run build && python3 site/build_site.py && python3 docs/gen_docs.py`，執行測試，再 commit／push（正式發布仍需人工確認）。
- 建議節奏：每日抓取→佇列；每週人工審核一次並發布；每月 `docs/gen_docs.py` 更新涵蓋率、檢查來源健康度。

## 秘密資訊
repo 內沒有任何 API Key、密碼或權杖（已用 `git grep -nE "(api[_-]?key|secret|token|password)\s*[:=]"` 檢查）。未來的 D1、Resend、Turnstile 金鑰一律放 Cloudflare Worker Secrets，不進 GitHub。

## 上線紀錄
- 2026-12-09：合併 V2（92827ba），正式網域驗證：30 個 sitemap 網址＋資料檔＋主站 5 頁全部 200；V1 舊連結轉址正常；台北篩選 94 筆、新竹市地圖 23 筆與資料一致；16 個統計區塊全部繪製；Console 無錯誤。
- 修正 4a46073：首頁標題不重複品牌名、手機地圖縮放避開底部列表。
- 修正 618f1ec：CSS／JS 以內容雜湊當版本（Worker 對資產回 `max-age=3600`，原本程式更新可能延遲一小時）。
