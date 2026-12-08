# MEDIA_LIBRARY｜圖庫與自動配圖（V5.1）

網站、電子報與社群分享圖用到的每一張照片，都來自這套圖庫。原則：**只用允許商用與改作的授權、每張都標示作者與授權、新聞不用 AI 生成照片、圖表一律由程式依公式繪製。**

## 1. 圖片從哪裡來

| 優先順序 | 層級 | 說明 | 目前狀態 |
|---|---|---|---|
| 1 | 官方事件圖片（tier 1） | 發布機構提供、可合法使用的事件照片，只配給同一機構的新聞 | 尚未收錄（各央行官網照片授權不一，未逐一確認前不收） |
| 2 | 本站品牌圖庫（tier 2） | Simon 自己拍攝或委託製作的照片 | 待 Simon 提供 |
| 3 | 開放授權圖庫（tier 3） | Wikimedia Commons、Openverse（rawpixel、StockSnap 等）、Pexels | **97 張**（首頁主視覺 3、八大主題 94） |
| 4 | 已授權 AI 主題插圖（tier 4） | 只做抽象主題插圖；**新聞一律不用**、不做需要精確數值的圖表 | 未啟用（需在一次性設定中心設定 IMAGE_AI_*） |
| 5 | 品牌預設封面（tier 5） | `pipeline/media/brand.py` 以程式繪製的八張線條插圖 | 8 張，最後一層備援 |

允許的授權：CC0、公有領域、CC BY、CC BY-SA、Pexels License。不收：NC（禁止商用）、ND（禁止改作）、只有 GFDL、合理使用、授權不明、標示人格權或商標限制的檔案。不抓 Google 圖片搜尋結果、不買付費圖庫。

CC BY-SA 照片：網站與電子報原圖照用（署名）；社群分享圖是「加上文字的改作」，圖上直接署名並依 CC BY-SA 釋出。

## 2. 流程

```
queries.json ──(功能分支推送)──► discover.py：搜尋各來源 → media-review/<組>.jpg 縮圖總表＋candidates.json
                                         │ 人工目視挑選
                                         ▼
catalog.json ──(推送)──► build.py：查授權 → 下載 → 依主體位置裁成 3:2 母版 → AVIF／WebP（480/960/1600，主視覺加 1920）＋ JPEG 960
                                    → 內容雜湊＋感知雜湊去重 → src/data/media.json（每張含 20 個必填欄位）
資料管線 media 階段（每次 events 之後）：assign.py → 新聞配圖排序 media_assignments.json、使用頻率 media_usage.json
                                         ← 後台人工換圖／重新分類（Worker D1 media_overrides → media_overrides.json）
網站建置：src/lib/media.ts 依「人工指定 ＞ 配對引擎 ＞ 主題圖庫 ＞ 品牌封面」挑圖，同一頁不重複
```

兩個步驟都由 GitHub Actions「Finance media」執行（工作環境連不到圖片來源）。探索只跑新加入的組別；要重跑舊組別，把組名加進 `queries.json` 的 `refresh`。

## 3. 新增或更換圖片

1. （需要新候選時）在 `pipeline/media/queries.json` 新增一個組別與查詢字，推送到功能分支，等縮圖總表產生。
2. 在 `pipeline/media/catalog.json` 加一行：`id`（英數與連字號）、`provider`、`ref`（Commons 檔名或 Openverse id，取自 candidates.json）、`category`（八大主題代碼或 hero）、`subcategory`、`tags`（新聞配對用的中英文關鍵字）、`institution`（fed／cbc／ecb／boe…）、`country`、`subject`（主體在原圖的位置百分比）、`roles`（hero、banner）、`alt`（中文替代文字，描述畫面，不要寫圖上沒有的事）。
3. 推送後 GitHub Actions 自動建庫並 commit `public/media/` 與 `src/data/media.json`。授權不符、下載失敗或重複的圖會被略過，原因寫在 `src/data/media_status.json`，後台「圖庫管理」也看得到。

裁切：`subject` 是主體在原圖的位置；建置時以它為中心裁成 3:2 母版，再換算成主體在母版中的位置存為 `focal`，網站當 CSS `object-position`、社群圖當二次裁切中心，所以不同版位（橫幅、方形縮圖、手機直式）主體都留在畫面內。檔名含「原圖內容＋裁切＋壓縮版本」雜湊，換圖或改壓縮參數就換檔名，配合 `/media/` 一年 immutable 快取不會拿到舊圖。

## 4. 新聞配圖引擎（pipeline/media/matcher.py）

- 主題判斷：標題命中 ×2、摘要命中 ×1、發布機構預設主題 +1.5（Fed／央行 → 全球金融政策、金管會 → 銀行）；規則信心低於 0.4 且已設定 AI 時，才請 AI 只做「八選一」主題分類（只送標題與摘要，不含個資）。
- 圖片排序：同機構官方圖 → 同機構圖庫照（Fed 新聞配聯準會、台灣央行新聞配央行大樓）→ 主題圖庫（同國家、標籤命中優先，其餘依穩定雜湊）→ 品牌預設封面。同一則新聞重跑結果相同。
- 網站同一頁、同一封電子報不重複用圖；被排第一的圖片計入使用頻率。

## 5. 版面與效能

- `<picture>`：AVIF → WebP → JPEG，標明寬高（不位移），首屏主視覺 `fetchpriority=high` 並 preload，其餘延遲載入。
- 檔案大小（建置時檢查）：最小尺寸 ≤150KB、主視覺最大尺寸 ≤350KB；目前最大的主視覺檔 307KB（WebP 1920）。
- 電子報只用 JPEG（相容所有郵件軟體），每張有 ALT 與署名，關閉圖片時版面仍可讀。

## 6. 後台

- `/admin/media/`：圖庫搜尋、分類與授權篩選、使用頻率；登入後可「指定版位圖片」（article:<slug>、topic:<主題>、event:<12 碼>）與「重新分類」。送出後存在 Worker D1，下一次資料管線執行時套用，網站重新部署後生效。
- `/admin/setup/`：Pexels、Unsplash、AI 圖片服務的金鑰狀態（依上次圖庫建置）。
- `/credits/`：公開的圖片來源與授權清單。
