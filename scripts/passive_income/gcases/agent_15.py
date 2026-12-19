"""研究代理人 15：YouTube 頻道、網站廣告、聯盟行銷、網域出租、備兌買權、現金擔保賣權。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a15-cboe-put-factsheet': dict(t='Cboe：S&P 500 PutWrite Index（PUT）指數說明書（資料至 2026/11/30）', u='https://cdn.cboe.com/resources/indices/factsheet/CboeGlobalIndices_PUT-Index.pdf', g='A',
     note='每月賣出平價 SPX 賣權、資金放美國國庫券；2007/1/3 起年化 7.0%、波動 10.7%、最大回撤 -32.7%；同期 S&P 500 含息 10.6%、15.4%、-50.9%；近 1、3、5、10 年年化 8.5%、11.9%、8.6%、8.0%；2022 年 -7.7%（S&P 500 為 -18.1%），2018 年 -5.9%（S&P 500 為 -4.4%）；2007/6/20 上線前為回溯計算'),
 'a15-spdji-bxm-2026': dict(t='S&P Dow Jones Indices：Defining Paths with Options-Based Index Strategies（2026 年 2 月）', u='https://www.spglobal.com/spdji/en/documents/research/research-defining-paths-with-options-based-index-strategies.pdf', g='A',
     note='BXM 於 2000/1~2025/12 年化 5.3%、波動 11.1%，同期 S&P 500 含息 8.1%、15.3%；近 10 年 7.3% 對 14.8%；S&P 500 下跌年 BXM 平均多 7.8%，上漲逾 10% 的年度平均少 9.3%；2002 年 4 月上線前為回溯計算'),
 'a15-future-fy2026': dict(t='Nasdaq.com：Future plc FY2026 下半年法說重點', u='https://www.nasdaq.com/articles/future-h2-earnings-call-highlights', g='B',
     note='英國出版集團 FY2026 營收 7.10 億英鎊（年減 4%）、EBITDA 1.80 億英鎊（25%）；電商收入年減 18%、程式化廣告年減 26%、直售廣告年增 13%、網站工作階段年減 21%；FY2027 財測假設工作階段再減 40%'),
 'a15-dnw-lto-2025': dict(t='Domain Name Wire：Lease to own is picking up（2025/10/13）', u='https://domainnamewire.com/2025/10/13/lease-to-own-is-picking-up/', g='C',
     note='作者 Andrew Allemann 自述：2025 年至 10/10 賣出 27 個網域，7 個是租購；租購累計 12 筆、2 筆中途取消；原本期數 12~36 個月，現在多設最長 14 個月；一筆一次付清價 1.3 萬美元的租購只收到 400 美元就取消；未揭露持有總數、總營收與成本'),
}

CASES = [
 C(case_id='a15-global-youtube-revenue-share', entry_id='youtube-channel', case_name='YouTube 官方分潤：長影片 55%、Shorts 45%', country='GLOBAL', operator_name='YouTube（Google）', operator_type='平台',
   business_model='平台把影片廣告收入按比例分給加入合作夥伴計畫的創作者', asset_type='影片內容', reporting_period='2026-12-07 查閱時之說明', original_currency='NA', accessed_at=D,
   source_type='平台官方說明', evidence_type='J', source='google-ypp-share',
   metrics=[M('revenue_share', 55, '長影片分給創作者的收入', '可分潤的廣告收入', '官方現行說明', note='Shorts 為 45%；這是分潤比例，不是利潤率')],
   calculation_method='直接採用平台公布比例，未推算收入。',
   case_limitations='只有制度比例，沒有每千次收益、製作成本與創作者淨利；比例與計算基礎可能調整。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣創作者適用同一計畫，但每千次收益取決於觀眾所在地、題材與廣告需求。'),
 C(case_id='a15-tw-alisasa-ads-2022', entry_id='youtube-channel', case_name='愛莉莎莎：月廣告收入約 4,527 美元，自稱沒有業配會賠錢', country='TW', operator_name='愛莉莎莎', operator_type='個人創作者',
   business_model='經營 YouTube 頻道，收入來自廣告分潤與業配', asset_type='YouTube 頻道', asset_count='1 個頻道', reporting_period='2022 年報導所述單月', original_currency='USD', accessed_at=D,
   gross_revenue=4_527, source_type='媒體報導之創作者自述', evidence_type='H', source='newtalk-alisasa', outcome='創作者稱單靠廣告不足以支付成本',
   calculation_method='採報導的單月廣告收入，未年化；沒有扣除製作與人事成本。',
   case_limitations='2022 年單月自述，沒有後台佐證；未取得成本明細與業配收入，不能推算淨利或代表多數頻道。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='報導提到台灣觀眾每千次觀看約 2 美元，屬當時單一創作者經驗，不是官方統計。'),
 C(case_id='a15-gb-future-programmatic-fy2026', entry_id='website-ads', case_name='Future plc：一年內程式化廣告減 26%、網站流量減 21%', country='GB', operator_name='Future plc', operator_type='上市公司',
   business_model='經營多個內容網站與雜誌，靠廣告、電商導購、比價與訂閱賺錢', asset_type='內容網站與雜誌品牌', reporting_period='FY2026', original_currency='GBP', accessed_at=D,
   gross_revenue=710_000_000, source_type='法說會重點報導', evidence_type='C', source='a15-future-fy2026', outcome='流量與程式化廣告衰退',
   metrics=[M('EBITDA_margin', 25, 'EBITDA 1.80 億英鎊', '集團營收 7.10 億英鎊', 'FY2026', incl_dep=False, note='整個集團，含雜誌、比價與 B2B，不是網站廣告的利潤率')],
   calculation_method='採報導列出的金額與利潤率；衰退幅度為年增減率。',
   case_limitations='集團數字，未揭露單一網站；報導沒有寫程式化廣告金額，也沒有把衰退全歸因於 AI。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可參考流量風險；台灣中文網站的廣告單價與規模不同，營收與利潤率不能套用。'),
 C(case_id='a15-tw-vocus-ad-share', entry_id='website-ads', case_name='方格子創作者：7,734 次瀏覽，廣告收入 25 元', country='TW', operator_name='普普文創（創作者自述）', operator_type='個人創作者',
   business_model='在內容平台發表文章，按瀏覽取得廣告分潤', asset_type='平台文章', reporting_period='自述的單一月份', original_currency='TWD', accessed_at=D,
   gross_revenue=25, source_type='創作者自述', evidence_type='H', source='vocus-ad-share-case',
   calculation_method='25 元除以 7,734 次，再乘 1,000，約每千次瀏覽 3.2 元，為本站計算。',
   case_limitations='單一作者、單一月份；屬內容平台分潤，不是自有網站的 AdSense 單價，也沒有扣寫作時間。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣實例，但樣本只有一人，不能當成市場平均。'),
 C(case_id='a15-gb-future-ecommerce-fy2026', entry_id='affiliate-marketing', case_name='Future plc：電商導購收入一年減少 18%', country='GB', operator_name='Future plc', operator_type='上市公司',
   business_model='以評測與選購文章導流到零售商，取得電商收入', asset_type='評測與內容網站', reporting_period='FY2026', original_currency='GBP', accessed_at=D,
   source_type='法說會重點報導', evidence_type='C', source='a15-future-fy2026', outcome='電商收入衰退，下半年減幅縮小',
   calculation_method='電商收入金額未揭露，營收欄留空；只採報導的年減 18%（上半年減 24%、下半年減 9%），不推算金額。',
   case_limitations='沒有揭露電商收入金額、佣金率、訂單數與該業務利潤；大型出版集團不能代表個人部落客。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣已有蝦皮等分潤計畫，但佣金、客單價與流量來源不同，只能參考風險方向。'),
 C(case_id='a15-us-allemann-lease-to-own', entry_id='domain-leasing', case_name='網域投資人 Allemann：27 筆成交中 7 筆採租購', country='US', operator_name='Andrew Allemann', operator_type='個人投資人',
   business_model='持有網域並在市集出售，部分讓買方分期租購，付清後才移轉', asset_type='網域名稱', asset_count='2025 年至 10/10 售出 27 個；持有總數未揭露', reporting_period='2025 年 1 月 1 日~10 月 10 日', original_currency='USD', accessed_at=D,
   source_type='投資人自述文章', evidence_type='H', source='a15-dnw-lto-2025', outcome='租購累計 12 筆，2 筆中途取消',
   calculation_method='7÷27 約 26%、2÷12 約 17%，皆為本站以自述筆數計算。',
   case_limitations='未揭露持有數、總收入、購入成本、續約費與淨利；作者是資深從業者，且租購多數尚未到期，取消率可能再變。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣人可在海外市集上架，但中文與 .tw 網域沒有查到公開的租購成交統計。'),
 C(case_id='a15-us-bxm-2000-2025', entry_id='covered-call', case_name='美國 BXM 備兌買權指數：26 年年化 5.3%，低於大盤 8.1%', country='US', operator_name='Cboe S&P 500 BuyWrite Index（BXM）', operator_type='指數',
   business_model='持有 S&P 500 並按月賣出平價買權的規則化策略', asset_type='股價指數與指數選擇權', reporting_period='2000 年 1 月~2025 年 12 月', original_currency='USD', accessed_at=D,
   source_type='指數公司研究報告', evidence_type='E', source='a15-spdji-bxm-2026', outcome='波動較低，長期報酬也較低',
   metrics=[M('annualized_return', 5.3, '含息總報酬', '期初指數', '2000/1~2025/12', note='同期 S&P 500 為 8.1%；波動 11.1% 對 15.3%；未扣交易成本、稅與管理費')],
   calculation_method='直接採報告的年化月報酬。',
   case_limitations='指數不能直接投資，沒有扣實際交易成本；2002 年 4 月上線前是回溯計算，過去績效不代表未來。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣標的、波動、稅費與流動性不同，這是美國指數的歷史報酬，不能當成台灣報酬。'),
 C(case_id='a15-us-put-2007-2026', entry_id='cash-secured-put', case_name='美國 PUT 賣權指數：年化 7.0%，最大回撤 -32.7%', country='US', operator_name='Cboe S&P 500 PutWrite Index（PUT）', operator_type='指數',
   business_model='把資金放國庫券，每月賣出平價 S&P 500 賣權', asset_type='指數選擇權與國庫券', reporting_period='2007 年 1 月 3 日~2026 年 11 月 30 日', original_currency='USD', accessed_at=D,
   source_type='指數公司說明書', evidence_type='E', source='a15-cboe-put-factsheet', outcome='波動與回撤較低，長期報酬低於大盤',
   metrics=[M('annualized_return', 7.0, '指數總報酬', '期初指數', '2007/1/3~2026/11/30', note='同期 S&P 500 含息 10.6%；最大回撤 -32.7% 對 -50.9%；未扣個人交易成本與稅')],
   calculation_method='直接採說明書數字。',
   case_limitations='指數不能直接投資；2007/6/20 上線前為回溯計算；最大回撤採月底值，月中跌幅可能更大。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='美國指數選擇權流動性與台灣個股選擇權不同，這個歷史數字不能當成台灣報酬。'),
]

_AI = 'Google AI Overviews click-through rate publishers traffic decline study Pew Research 8% vs 15% Similarweb zero-click news 2025 2026'
_FU = 'affiliate commerce revenue decline 2025 annual results publisher Future plc OR NerdWallet affiliate revenue organic search traffic AI full year 2025'
_FT1 = '公平會 薦證廣告 網紅 未揭露利益關係 罰鍰 公平交易法第25條 聯盟行銷 分潤 2025 2026'
_FT2 = '網紅 代言 開箱 分潤連結 未揭露 公平會 重罰 萬元 薦證廣告 社群網站 貼文 利益關係 處分'
_IDX = 'Cboe BXM PUT index long-term annualized return standard deviation maximum drawdown vs S&P 500 since 1986 2025'
_TFX = '期貨交易稅 股票選擇權 權利金 千分之一 臺指選擇權 賣方保證金 A值 B值 計算 期交所 股票選擇權 契約乘數 2000股'
_OPTNOTE = '期交所契約規格與保證金算法已開啟；沒有取得期交稅率原文與個股選擇權成交量統計。'
SEARCH_LOG = {
 'youtube-channel': dict(markets=['TW'], queries=['財政部 網紅 YouTuber 課稅 營業稅 綜合所得稅 境外平台 分潤 銷售額 10萬元 稅籍登記 網路銷售勞務 2025 2026'], date=D, found=True,
    note='查詢額度優先用在台灣新稅制，海外創作者收入未搜尋，待補搜；分潤比例與愛莉莎莎案例沿用站內既有來源。所得稅細則沒有取得原文。'),
 'website-ads': dict(markets=['US', 'GB'], queries=[_AI, _FU], date=D, found=True, note='台灣數字沿用站內既有的方格子創作者自述；沒有查到台灣 AdSense 官方單價。'),
 'affiliate-marketing': dict(markets=['TW', 'US', 'GB'], queries=[_FT1, _FT2, _FU], date=D, found=True, note='公平會兩次搜尋都沒有取得可開啟的薦證廣告原文與裁罰案，不填罰鍰數字；美國個別公司未開啟內文。'),
 'domain-leasing': dict(markets=['TW', 'US'], queries=['TWNIC .tw 網域名稱爭議處理 專家小組 決定 2025 三要件 費用 科技法律研究所 台北律師公會 移轉', 'domain name investor annual results 2025 portfolio sell-through rate average sale price renewal costs profit lease-to-own income report'], date=D, found=True, note='沒有查到台灣網域租賃成交資料；Allemann 的年度成績只有音檔，頁面沒有數字。'),
 'covered-call': dict(markets=['TW', 'US'], queries=[_IDX, _TFX], date=D, found=True, note=_OPTNOTE + 'BXM 說明書未能開啟，最大回撤未取得。'),
 'cash-secured-put': dict(markets=['TW', 'US'], queries=[_IDX, _TFX], date=D, found=True, note=_OPTNOTE),
}
