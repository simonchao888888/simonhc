# Simon 被動收入研究所（Simon Passive Income Lab）

建在新竹房產情報站（simonhc.com）之下的子站：`/passive-income/`。台灣被動收入研究、比較、現金流試算及財務自由教育平台。

## 目前狀態
- 分支：`feature/passive-income-lab`（**未合併 main、未部署正式站**）。
- 內容：30 種研究初稿（review＝draft，待 Simon 審核）、100 種研究清單。
- `src/data/passive_income/config.json` 的 `publish=false`：頁面 noindex、不進 sitemap、頂端顯示「研究初稿」橫幅。

## 檔案
| 路徑 | 用途 |
|---|---|
| `scripts/passive_income/entries_*.py`、`sources.py` | 研究資料本體（人工維護） |
| `scripts/passive_income/build_data.py` | 驗證並輸出 `src/data/passive_income/*.json` |
| `scripts/passive_income/gen_content.mjs` | 產生各通路內容草稿到 `content/passive-income/drafts/` |
| `src/lib/pi-calc.mjs` | 所有公式（頁面、圖表、試算器、測試共用） |
| `src/lib/pi-svg.mjs` | 由資料產生 SVG 圖表 |
| `src/pages/passive-income/` | 首頁、百科、30 個研究頁、比較、模擬器、FIRE、方法論、驗證儀表板 |
| `public/pi-track.js` | 事件追蹤（送既有 `/api/event`） |
| `tests/pi.test.mjs` | 公式、資料、頁面測試 |

## 指令
```bash
python3 scripts/passive_income/build_data.py   # 改資料後
node scripts/passive_income/gen_content.mjs     # 重新產生內容草稿
npm run build && node tests/pi.test.mjs         # 建置＋測試
```

## 文件
PRD.md、competitor-analysis.md、market-validation.md、research-methodology.md、data-sources.md、scoring-model.md、cost-control.md、progress.md、test-report.md、deployment.md
