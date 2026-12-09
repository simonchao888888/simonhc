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

## 每日資料更新（Mac）
在負責每日更新的 Mac（建議 Mac mini）打開「終端機」，貼上一行：
```bash
curl -fsSL https://raw.githubusercontent.com/simonchao888888/simonhc/main/riskmap/ops/install_mac.sh | bash
```
需要 Python 3.9 以上（macOS 命令列工具內建的 3.9 即可）。安裝程式會：找到可用的 Python 3 → 建立 `~/riskmap-daily/` → 立即試跑一次並顯示結果 → 設定 launchd 每天 07:17 執行（`com.simonhc.riskmap.daily`，睡眠錯過會補跑）→ 結果寫在 `~/riskmap-daily/安裝結果.txt`（也複製一份到「下載」）。可重複執行，重跑等於修復。最後一行顯示 `RISKMAP-INSTALL-OK` 才算成功；顯示 `RISKMAP-INSTALL-CHECK` 代表抓取或排程有問題（畫面與紀錄會寫原因）。

每日工作（`riskmap/ops/daily_update.sh`）：
1. 從 GitHub 下載最新程式與「已收錄事件」清單（先驗證能載入才替換；失敗就沿用現有版本）。程式修正推上 main 後，隔天自動生效。
2. 抓消防署災情訊息最新 3 頁 → 新的致死事件只寫入 `review_queue_candidates.json` 與 `~/riskmap-daily/待審核清單.txt`，**不自動公開、不推送任何東西**；自殺與無死亡公告自動排除；已收錄或已在佇列的不重複加入。
3. 每週一檢查消防署火災開放資料是否出了新年度檔案（目前收錄到 2024）。
4. 有新候選或抓取失敗時跳出 macOS 通知；紀錄保留 30 天（`~/riskmap-daily/logs/`）。

審核與發布：把待審清單交給 Claude（或自行查看公告連結）→ 確認後在佇列 JSON 該筆加上 `"status": "published"` 或 `"rejected"`（不要刪除，避免隔天又出現）→ 已確認事件加入 `riskmap/data/raw/nfa_official_rows.json` → `python3 -m pipeline.run build && python3 site/build_site.py && python3 docs/gen_docs.py` → 測試 → commit／push（正式發布仍需人工確認）。

解除安裝：`bash ~/riskmap-daily/uninstall.sh`。

## 秘密資訊
repo 內沒有任何 API Key、密碼或權杖（已用 `git grep -nE "(api[_-]?key|secret|token|password)\s*[:=]"` 檢查）。未來的 D1、Resend、Turnstile 金鑰一律放 Cloudflare Worker Secrets，不進 GitHub。

## 上線紀錄

### V3.1 上線（2026-12-10 07:12，業主於對話中回覆「請直接上架」）
- 合併提交 `765b948`（分支 `risk-map-v3.1` 併入 main）；合併前的 main 是 `c5a34ba`。只變更 `public/risk-map/` 與 `riskmap/`。
- 上線後在正式網域檢查（07:20 前後，瀏覽器直接讀 simonhc.com，略過快取）：sitemap 52 個網址＋政策、方法、統計、事件庫篩選、4 張實價登錄證據卡、主站 4 頁，共 64 個網址全部 200；資料版本 `f9912d1b5eee`；事件 1,462、實價登錄 306、三類 345／1,064／53；非實價登錄事件的公開文字沒有門牌；實價登錄證據卡有登錄表、求助專線、noindex，沒有自殺方式用語。
- 回復方式：`git revert -m 1 765b948` 後推送 main。

### V3.0 上線（2026-12-09 19:30，業主於對話中同意）
- 合併提交 `6eb7488`（分支 `risk-map-v3` 的 Sprint 1＋2 併入 main）；合併前的 main 是 `4ad1998`。只變更 `public/risk-map/` 與 `riskmap/`。
- 上線後在正式網域檢查（2026-12-09 19:40 前後，以瀏覽器從 simonhc.com 直接讀取，略過快取）：
  - sitemap 52 個網址＋新頁面、證據卡樣本、資料檔、主站 4 頁，共 64 個網址全部回應 200。
  - 資料版本 `ad2c8ce1ff80`；事件 1,156 筆；三類資料 66／1,046／44；index.json 已有 `ev` 欄。
  - 首頁事實列、分類入口、22 張縣市卡的數字與資料一致。
  - 統計中心以網址 `?city=新竹市&view=residential` 開啟：顯示 12 筆、20 張圖表卡、14 張圖表與 6 個表格區塊全部繪出。
- 回復方式：`git revert -m 1 6eb7488` 後推送 main；或 `git checkout 4ad1998 -- public/risk-map` 後提交。（本機已建立 tag `risk-map-v2.2-pre-v3`，但這個環境推不上標籤，請以上面的提交編號為準。）
- 尚未在正式網域測試：Safari／WebKit、真實手機。
- 2026-12-09：合併 V2（92827ba），正式網域驗證：30 個 sitemap 網址＋資料檔＋主站 5 頁全部 200；V1 舊連結轉址正常；台北篩選 94 筆、新竹市地圖 23 筆與資料一致；16 個統計區塊全部繪製；Console 無錯誤。
- 修正 4a46073：首頁標題不重複品牌名、手機地圖縮放避開底部列表。
- 修正 618f1ec：CSS／JS 以內容雜湊當版本（Worker 對資產回 `max-age=3600`，原本程式更新可能延遲一小時）。
- 2026-12-09 10:31：Mac mini（Simon的Mac mini）每日更新安裝成功。第一次（09:50）因 bash 3.2 相容性問題失敗，修正後重跑：Python 3.9.6（/usr/bin/python3）、程式版本 6159370、試跑讀到消防署 45 則公告、新候選 0 筆、開放資料 12 個檔案無新年度、launchd 排程 `com.simonhc.riskmap.daily` 已啟用（每天 07:17）。消防署網站接受本程式的連線。
