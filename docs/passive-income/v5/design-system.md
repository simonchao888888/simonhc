# Simon 被動收入研究所 V5 設計系統

原始碼：`src/styles/pi.css`（唯一樣式來源）、`src/layouts/PiLayout.astro`（版頭版尾）、`src/lib/pi-charts.mjs`（圖表）。

## 1. 色彩
| 名稱 | 色碼 | 用途 |
|---|---|---|
| Navy | #102C40 | 品牌主色、標題、主要按鈕 |
| Deep | #0B1E2D | 版頭工具列、頁尾 |
| Gold | #B99B60 | 強調線、訂閱按鈕、已選狀態（文字用 #7A6230 以達 AA 對比） |
| Ivory | #F7F7F2 | 頁面底色 |
| Ink | #172B3A | 內文 |
| Secondary | #65747D | 次要文字 |
| Border | #E3E6E5 | 邊框、分隔線 |
| Positive | #26745E | 獲利、正數 |
| Negative | #B54848 | 虧損、警示 |
| Warning | #B8863B | 注意 |

圖表類別色（依固定順序，不輪替；已用 dataviz 驗證器測過色盲區分度與對比）：`#2370cd` 投資收益、`#0b9e7c` 租賃收入、`#e0692e` 營運利潤、`#b8860b` 第四類／本金回收、`#6B7785` 融資／提領／稅。

## 2. 字型
- 內文：Noto Sans TC（17px、行高 1.75）
- 大標：Noto Serif TC 700
- 數字與英文眉標：Inter（等寬數字 `tabular-nums`）
- Google Fonts 以 `media=print onload` 非阻塞載入，失敗時退回系統字型。

## 3. 間距與版面
- 8px 基準：`--s1`～`--s8`（8／16／24／32／40／48／64／96）
- 內容寬 1280～1440px（`.wrap`），桌機 12 欄、手機 4 欄邏輯
- 斷點：1240／1100／860／600
- 研究頁 70／30：`.rlayout` 主欄＋`.raside` sticky 側欄

## 4. 元件
| 元件 | class |
|---|---|
| 版頭（工具列、導覽、搜尋、收藏數、訂閱、手機抽屜） | `.ph-util` `.ph` `.ph-nav` `.ph-act` `.ph-search` `.ph-drawer` |
| 按鈕 | `.btn` `.btn.ghost` `.btn.gold` `.btn.sm`（最小 44px 觸控高度） |
| 標籤 | `.pill`（`.gold` 收入、`.fin` 融資、`.warn` 執照）、`.st-*` 研究狀態 |
| 圖片卡 | `.icard`、`.lcard`、`.asset`；照片右下 `.credit` 授權標示 |
| 指標 | `.stats` `.corem` `.kv` `.metrics` |
| 圖表外框 | `figure.chart` > `h3.ct` 標題＋`.meta`（單位／期間）＋SVG＋`.legend`＋`.src`（來源）；長條、格子皆有 `data-tip` 提示框 |
| 試算器 | `.calc5`（滑桿＋數字輸入、`.std4` 四項標準數字、情境圖、公式） |
| 比較表 | `.cmpwrap` `.cmpt`（首欄 sticky、`.diff` 只顯示差異） |
| 表單 | `.piform`（必填檢查、防機器人隱藏欄位、送 `/api/feedback`） |

## 5. 圖片規範
- 只用 CC0、公眾領域、CC BY、CC BY-SA；一律標示「情境示意」；不盜連。
- WebP 640／960／1280／1920，`srcset`＋`sizes`，首屏圖 `fetchpriority=high`＋preload，其餘 lazy；以平均色作為載入底色，寬高寫死避免位移。
- 清單：`image-licenses.md`；管線：`scripts/passive_income/pi_images.py`＋GitHub Actions `pi-images.yml`。

## 6. 無障礙
- 文字對比 AA；連結在段落內有底線；焦點外框金色 2px。
- 標題層級不跳級；圖表 SVG 有 `role="img"` 與 `aria-label`；切換鈕用 `aria-pressed`。
