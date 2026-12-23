# 第二輪工作｜說明（2026-12-23 起）

第一輪 777 個切片已搜完。業主 2026-12-23 指示：至少到 2026-12-30 不用照原先的用量上限，持續執行。收錄標準不變（見 `DAILY_NEWS_CRAWL.md`）。

## 工作清單 `data/round2_queue.json`

| pool | 內容 | 做完的樣子 |
|---|---|---|
| `official_use` | 消防署火警只有路段與起火原因，網站標「不一定發生在住宅」 | 找到當年報導，確認建物用途並附來源（一家即可） |
| `second_source` | 單一來源的 C 級事件（已另搜 2 次以上的不列） | 找到不同媒體集團的第二家，升 B |
| `leads` | 舊線索 | 收錄、結案，或寫明還缺什麼 |
| `slices` | 搜尋次數 5 次以下的切片 | 用行政區名補查 2–4 次 |

## 指令（在 `riskmap/` 執行）

```
python3 -m pipeline.round2 status
python3 -m pipeline.round2 claim --pool official_use --n 60 --by 0923-1619 --out /暫存/claim.json
python3 -m pipeline.round2 apply 結果*.json --run "第 57 次" --dry   # 先試跑看退回原因
python3 -m pipeline.round2 apply 結果*.json --run "第 57 次"
python3 -m pipeline.round2 release --by 0923-1619                    # 沒做完的放回去
```

- 領完立刻只提交 `round2_queue.json` 並推到 main，其他工作階段才看得到。4 小時沒做完會自動可以再領。
- `apply` 會退回：來源網址不在 `read`、日期早於事件、含門牌／樓層／自殺方式用語、B 級不是兩家不同集團、網址已用在別筆。退回的要回頭看原文，不要為了通過而改寫事實。
- `init` 可以重跑，只會加入新出現的項目。

## 結果檔格式（JSON 陣列，每個領取項目一筆）

共同欄位：`key`、`outcome`、`searches`、`fetches`（這一筆實際用的次數，含失敗）、`read`（**確實開啟並讀到內文**的網址）。
可另附 `extra_events`（搜尋順帶找到、資料庫沒有的事件，格式同 `news_national.json`）、`new_leads`（`slice`、`desc`、`url`、`why`）、`merge`（`news`、`official`、`reason`）。

- `official_use`：`outcome` 是 `confirmed`／`not_found`／`unclear`。`confirmed` 要有
  `building_use`（`residential` 住宅、`mixed` 店面或工廠兼住家、`non_residential`、`outdoor` 含車輛與空地）、`caveat`（公開註記，寫哪家報導怎麼寫、哪些欄位依消防署）、`src`、`reason`（怎麼確認是同一件）。
  確認同一件至少要「日期相差一天內＋縣市行政區相符＋死亡人數或路名或起火原因其中一項相符」。報導時還沒有人死亡的要在 `caveat` 寫明。
- `second_source`：`found`／`not_found`。`found` 要有 `src_add`、`reason`，並重寫 `warn`（原本寫「只有一家」的句子要拿掉）。報導補出路名時加 `addr`、`lvl: "路段"`。第二家也要寫出死亡結果。
- `leads`：`new_event`（附 `event`）／`close`（附 `note`）／`keep`（附 `note`，可用 `desc` 重寫還缺什麼）。
- `slices`：`outcome: "done"`、`searches`、`note`（查了哪些行政區、結果如何），事件放 `extra_events`。

媒體集團只算一家：中時／中國時報／中天／CTWANT；聯合／經濟日報；公視／華視；鏡週刊／鏡新聞；中央社稿不論刊在哪裡都算中央社；Yahoo、PChome、LINE TODAY 以頁面標示的原始媒體為準，沒標示就不能當來源。

## 實測（隨時補充）

- 2026-12-23：開啟原文每小時額度由所有工作階段共用，整點（台北時間）恢復；一小時大約只能開 160–250 頁，開 25 分鐘就會用完。搜尋不受這個額度影響，但 6 組同時搜會被限流（HTTP 429，可能十幾分鐘才恢復），所以分兩階段做：先搜尋、把候選網址記下來，整點後再集中開啟，最多 3 組同時開。
- 網址只有在「自己這個工作階段或子任務的搜尋結果」出現過才能開，所以搜尋和開啟要由同一個子任務做。
- 消防署火警用「行政區＋路名＋火警＋年月日＋N死」，2 人以上死亡的 100 多筆有九成一次就找到，開 1 頁就夠。中央社、中時、自由時報、ETtoday、TVBS 都好開而且有日期；聯合新聞網常沒有日期。
- 兩個工作階段同時改資料檔而衝突時：先回到最新 main，再重跑 `apply`（結果檔要留著），不要手動解 JSON 衝突；`public/` 一律重新建置。
- 2026-12-23（20:19 場次）：5 個子任務同時跑約 40 分鐘、再 3 個跑約 15 分鐘，共搜尋 391 次、開啟 247 次，沒有碰到每小時上限（其他工作階段沒在用時）。子任務各自先搜再開、每次只開 1 頁就不會被限流。2024 年 1 人死亡的消防署火警約七成找得到報導；extended 搜尋到後段常只回傳沒有標題的網址，這類多半列 not_found。
- 整合時要注意：子任務順帶找到的同一事件可能各收一次（這次淡水忠愛街、崙背火警），合併來源只留一筆；子任務自創的 `extra_read` 等欄位要併進 `read`；`official_corrections` 的來源會標成「新聞查證」，消防署災情公告不要放進去；頁面沒有日期的報導不能當來源（`apply` 會退回）；未成年人事件只標到行政區。最新事件不在清單裡，可附在任一自己領取項目的 `extra_events`（`read` 要一起併入）。
