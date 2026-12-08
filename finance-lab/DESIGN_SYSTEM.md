# 設計系統（實作於 src/styles/fin.css）

## 色彩
| Token | 色碼 | 用途 | 對比（白底） |
|---|---|---|---|
| --navy | #10243A | 頁首、頁尾、標題 | 15.6:1 |
| --blue | #2457A6 | 連結、主按鈕、圖表主序列 | 7.0:1 |
| --gold | #B89B62 | 強調線、章節標記、CTA 底色（深色字） | 裝飾用，不作小字 |
| --gold-ink | #7A6331 | 需要金色文字時使用 | 5.6:1 |
| --mist | #F4F6F9 | 區塊底色 | — |
| --muted | #5A6675 | 次要文字 | 5.9:1 |
| 狀態 | 綠 #1F7A4D／黃 #8A6A00／紅 #B3261E | 查證分級徽章 | 皆 ≥ 4.5:1 |

## 字體
Inter（英文、數字、tabular nums）＋ Noto Sans TC（中文），系統字型後備。內文 16.5px／行高 1.75。

## 元件
Header（sticky、金色底線、手機抽屜選單）、PageHead（kicker＋h1＋lead）、Card、KPI、Badge（綠黃紅灰）、Notice、Chart（純 SVG＋數值表格替代文字）、Subscribe（深藍卡片、蜜罐、Turnstile 選用）、Tool（表單＋結果面板）、EventList。

## 無障礙（WCAG 2.2 AA 目標）
跳到主要內容連結；所有表單有 label；focus-visible 外框；按鈕最小高度 44px；圖表附數值表格；prefers-reduced-motion；lang="zh-Hant-TW"；每頁單一 h1。E2E 自動檢查 alt、h1、label、水平捲動。

## 版面
最大寬 1160px；斷點 980px（選單）、900px（工具雙欄）、760px（文章側欄）。
