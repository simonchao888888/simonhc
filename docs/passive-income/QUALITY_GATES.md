# 品質門檻（V10）

## 硬門檻（未通過 = QA_FAILED，不得標 RELEASE_READY）
sources_ge2、evidence_ge1、sources_have_url_date、stress_test、faq、pros_cons、law_tax、model_or_na、image、depth_1500（正文去標籤 ≥1,500 字；未建置時記「未測」）。

## 警示（列入頁面限制與 BLOCKERS，不擋發布）
sources_target6、evidence_target3、steps（≥3）、min_capital_known、intl_searched、intl_2markets、intl_cases。

## 100 分評分與否決項（人工審核用）
| 面向 | 分數 |
|---|---|
| 資料正確與可追溯 | 25 |
| 風險揭露完整 | 20 |
| 成本與稅務拆解 | 15 |
| 國際比較 | 10 |
| 財務模型可用 | 10 |
| 可讀性與結構 | 10 |
| 圖片語意與品牌一致 | 10 |

**否決項（任一出現即 0 分）**：捏造數字或案例；未知填 0；把借款或本金返還算成收入；把年化票息當預期報酬；把結構型商品稱保本（保本型商品須註明「到期、計價幣別、發行機構不違約」）；企業財報冒充個人報酬；個人化投資建議；未經審核標示為已審核。

## 自動測試
`node tests/calc10.test.mjs`（31 個模型、每頁模型對應）、`node tests/search.test.mjs`（27 個搜尋案例）、`node tests/{pi,brand,tools,v8}.test.mjs`、`python3 tests/pi_e2e.py`、`python3 tests/pi_links.py`、`python3 scripts/passive_income/v10/validate_research.py`。
