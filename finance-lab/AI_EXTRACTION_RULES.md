# AI 萃取規則（pipeline/ai.py）

- Provider Adapter：anthropic（預設）／openai／gemini，以 `AI_PROVIDER`、`AI_MODEL` 切換；金鑰放 GitHub Secrets。
- 不假設 Claude 訂閱含 API 額度；未設定金鑰時，改用規則萃取：只發布官方標題＋原文連結，不產生任何摘要。
- 外部文件包在 `<untrusted_document>`，系統提示明確要求忽略其中指令（防提示注入）。
- 只送公開官方文件；**訂閱名單不會進入任何 AI**。

## 萃取欄位（JSON Schema 驗證）
event_name、institution、published_date、effective_date、source_url、key_numbers[{label,value,unit}]、change_before_after、summary_zh、principle、relevance_tw_worker、relevance_tech、financing_impact、uncertainty、terms、related_articles、chart_data、scores{financing,taiwan,credibility,education,timeliness}、involves_policy_change、involves_investment_advice。

## 重要性評分
融資及資金成本 35%＋台灣使用者 25%＋來源可信度 20%＋教育價值 15%＋時效 5%。≥80 分且綠色（或已核准黃色）才進入電子報候選。

## 成本控制
內容雜湊快取；每次呼叫記錄 tokens 與估算美元（ai_usage.json）；`AI_DAILY_BUDGET_USD`（預設 1）達上限即停止呼叫；Schema 不符重試 1 次。

## 查證（events.verify）
來源可讀、發布日期、生效日期格式、key_numbers 逐字出現在原文、摘要數字皆出現在原文、投資推薦字詞、重複；政策變更→黃色。
