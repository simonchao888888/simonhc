# CLAUDE.md — simonhc.com

全站為 Astro 靜態網站，推送 main 會觸發 Deploy 工作流程。回覆 Simon 一律用中文；可以直接上線，上線後有問題他會再提出。

## 被動收入研究所（/passive-income/）
- 規格與進度：`docs/passive-income/MASTER_SPEC.md`（V10 主規格）、`PROGRESS.json`、`MASTER_TASKS.json`、`BLOCKERS.md`。新工作階段先跑 `bash scripts/passive_income/v10/resume_project.sh`。
- 資料管線：`python3 scripts/passive_income/build_data.py` 產生 `src/data/passive_income/*.json`。研究頁在 `entries_*.py`／`entries_v10.py`（以 `seed` 對應 `taxonomy.py` 的中文名稱），來源在 `sources_*.py`。
- 國際案例：研究代理人只寫 `scripts/passive_income/gcases/agent_*.py`，用 `gcases/validate_agent.py` 驗證；整合者執行 `scripts/passive_income/v10/merge_research.py` 合併。`entry_id` 用候選模式 id。
- 財務模型：`src/lib/pi-calc.mjs`（單一公式來源）、模式對應 `src/lib/pi-models.mjs`；測試 `node tests/calc10.test.mjs`。
- 公開統計只從 `src/lib/pi-stats.ts` 讀，不手填完成率。
- 發布前：`python3 scripts/passive_income/v10/release_check.py` 必須 PASS。

## 不可違反
- 不捏造案例、收益、報酬率；未知寫 null／未揭露，不填 0。企業財報不能冒充個人案例；海外報酬不能冒充台灣報酬。
- 年化票息不是預期報酬；FCN 等非保本結構型商品不得稱保本。
- 所有研究頁維持「研究初稿・待 Simon 審核」，AI 不得標示已審核；不提供個人化投資建議。
- 引用改寫，直接引述少於 15 字；不繞過付費牆；不改 Simon 的形象照或公開實績；不猜社群帳號網址。
- 不新增付費 API、不建立無限循環背景任務、不關閉安全權限；工作階段結束後不會有背景程式繼續跑，不要宣稱會。
- 電子報與社群內容只產生草稿，不自動發布、不假裝寄送、不建立假訂閱名單。
