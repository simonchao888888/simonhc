"""研究代理人 10：農地、車位、屋頂基地台、光電場地、屋頂光電、換電站場地。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a10-farminguk-rents-2025': dict(t='FarmingUK：Farm rents diverge as informal agreements hit decade high（2026-02-19）', u='https://www.farminguk.com/news/farm-rents-diverge-as-informal-agreements-hit-decade-high_68040.html', g='B',
     note='英格蘭 2024/25 年度每公頃租金：農場商業租約（FBT）230 英鎊，名目增 4%、實質約持平；完整農業租約 174 英鎊，名目減 6%；非正式協議 253 英鎊，名目增 8%；季節性 166 英鎊。依類型，酪農 285 英鎊最高、條件不利區放牧 93 英鎊最低。數據取自 Farm Business Income 調查結果'),
 'a10-fb-cashrent-2026': dict(t='美國農業局聯合會：Farmland values climb to new highs as cash rents hold near records（2026-08-04）', u='https://www.fb.org/intel/markets/farmland-values-climb-to-new-highs-as-cash-rents-hold-near-records', g='B',
     note='引用 USDA NASS 2026 年土地價值摘要：美國耕地均價每英畝 6,020 美元（年增 3.3%）、現金地租每英畝 160 美元（年減 1 美元）；灌溉地 244 美元、非灌溉地 146 美元；牧草地價 2,000 美元、租金 16.5 美元'),
 'a10-akippa-owner': dict(t='akippa：駐車場オーナー向けページ', u='https://www.akippa.com/owner', g='B',
     note='車位主初期費用與月費 0 日圓；每筆停車費的 46.3% 為車位主報酬，其餘為平台手續費；收益事例為住宅區每月 5,000 日圓、市中心 16,000 日圓、活動場館周邊 22,000 日圓；月底結算、次月底付款；會員逾 470 萬人'),
 'a10-ispreview-mast-2026': dict(t='ISPreview UK：Telecoms operators accused of new tactic to reduce rents on UK mast sites（2026-04-22）', u='https://ispreview.co.uk/index.php/2026/04/telecoms-operators-accused-of-new-tactic-to-reduce-rents-on-uk-mast-sites.html', g='B',
     note='英國 2017 年修訂電子通訊法規前，大型基地台的地主常收每年約 5,000~7,000 英鎊；修訂後據報有業者把數千英鎊的租金砍到只剩數十英鎊；報導沒有列出具體站點與公司'),
 'a10-wisc-solar-faq': dict(t='威斯康辛大學麥迪遜分校推廣部：Solar Economics FAQ', u='https://economicdevelopment.extension.wisc.edu/reset/economics-faq/', g='A',
     note='威斯康辛州光電土地年租每英畝約 500 至 1,500 美元以上，來自推廣專員與地主的訪談；租期通常 25~35 年；開發與許可階段給付較低；該州農地平均租金 2024 年每英畝 158 美元、2025 年 183 美元'),
 'a10-meti-fit-2026': dict(t='日本經濟產業省：2026 年度以降の買取価格・賦課金単価等（2026-03-19）', u='https://www.meti.go.jp/press/2025/03/20260319004/20260319004.html', g='A',
     note='2026 年度住宅用（未滿 10kW）採初期投資支援：前 4 年每度 24 日圓、第 5~10 年 8.3 日圓；10kW 以上屋頂型前 5 年 19 日圓、第 6~20 年 8.3 日圓；地面型事業用 2027 年度起不再支援；再エネ賦課金每度 4.18 日圓'),
 'a10-cnev-nio-poly': dict(t='CnEVPost：Nio Power teams up with Poly Property（2026-11-11）', u='https://cnevpost.com/2026/11/11/nio-power-teams-up-poly-property-swap-network', g='B',
     note='2026-11-11 於上海簽約，保利物業提供全國住宅社區、商業綜合體、辦公樓與產業園區場地供蔚來能源設站；公告未揭露站數、投資額、租金或分潤條件'),
}

CASES = [
 C(case_id='a10-gb-farm-rents-2025', entry_id='farmland-lease', case_name='英格蘭農場租金：商業租約平均每公頃 230 英鎊', country='GB', operator_name='英格蘭農地出租人與承租農場（整體統計）', operator_type='產業統計',
   business_model='地主依不同租約類型把農地租給農場經營者，按年收租', asset_type='農地', reporting_period='2024/25 年度', original_currency='GBP',
   source_type='媒體整理官方調查', evidence_type='D', source='a10-farminguk-rents-2025', metrics=[],
   calculation_method='直接引用每公頃平均租金：商業租約 230、完整農業租約 174、非正式協議 253、季節性 166 英鎊；來源沒有地價，因此不計算收益率。',
   case_limitations='是各類租約的平均數，酪農 285 英鎊與條件不利區放牧 93 英鎊差距很大；未扣地主的稅費、修繕與管理成本。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣可透過農會與農地銀行媒合出租，但農地規模小、租約制度不同；本次沒有查到台灣全國平均租金，不能拿英國數字代替。'),
 C(case_id='a10-us-cash-rent-2026', entry_id='farmland-lease', case_name='美國耕地現金地租：每英畝 160 美元，約為地價的 2.7%', country='US', operator_name='美國耕地出租人（USDA 全國統計）', operator_type='產業統計',
   business_model='地主收固定現金地租，耕作盈虧由承租農民負擔', asset_type='耕地', reporting_period='2026 年', original_currency='USD',
   source_type='產業團體引用政府調查', evidence_type='D', source='a10-fb-cashrent-2026',
   metrics=[M('gross_yield', 2.66, '現金地租每英畝 160 美元', '耕地均價每英畝 6,020 美元', '2026 年', note='本站以兩個全國平均相除，不是同一批土地的實際收益')],
   calculation_method='160 ÷ 6,020 ＝ 2.66%，未扣財產稅、保險與管理費，也未計入地價漲跌。',
   case_limitations='平均地價與平均地租的樣本未必是同一批土地；灌溉地 244 美元、非灌溉地 146 美元，差距明顯。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可借用「地租除以地價」的檢查方法；台灣農地價格常反映農業以外的期待，收益率須用當地成交價與實際租約重算。'),
 C(case_id='a10-jp-akippa-owner', entry_id='parking-space', case_name='akippa 車位共享：車位主分得停車費的 46.3%', country='JP', operator_name='akippa 株式会社', operator_type='平台業者',
   business_model='車位主把閒置車位登錄平台，以日或時段出租，平台抽成後付款', asset_type='住宅、月極或店家閒置車位', reporting_period='2026-12-19 查閱之現行方案', original_currency='JPY',
   source_type='平台官方招募頁', evidence_type='F', source='a10-akippa-owner',
   metrics=[M('revenue_share', 46.3, '車位主報酬', '每筆停車費', '現行方案', note='平台宣傳的收益事例：住宅區每月 5,000、市中心 16,000、活動場館周邊 22,000 日圓')],
   calculation_method='直接引用平台公布的分配比例與收益事例，沒有推算年收入或報酬率。',
   case_limitations='收益事例由平台挑選，不是全體車位主的平均或中位數；沒有揭露登錄後的使用率，也未扣稅與車位持有成本。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣社區車位能否供外人臨停，先看規約與門禁；按月出租與臨停共享的管理、稅務及營業性質也可能不同。'),
 C(case_id='a10-gb-mast-rent-cut', entry_id='rooftop-telecom-site', case_name='英國基地台場地：修法後租金由數千英鎊被壓低', country='GB', operator_name='英國基地台場地地主（媒體綜合報導）', operator_type='地主群體',
   business_model='地主或屋主出租場地供電信業者或鐵塔公司設置設備', asset_type='基地台場地', reporting_period='2017 年修法前後（2026-04 報導）', original_currency='GBP',
   source_type='產業媒體', evidence_type='J', source='a10-ispreview-mast-2026', metrics=[], outcome='租金下修爭議',
   calculation_method='只引用報導的租金水準與制度變動：修法前常見每年約 5,000~7,000 英鎊，修法後據報有案例降到數十英鎊；不計算平均降幅。',
   case_limitations='這是媒體轉述，沒有具名站點、公司或統計樣本；談的是大型基地台場地，不專指屋頂。證據類型標為制度，是因為案例重點在法規改變租金。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣的限制主要在公寓大廈頂層所有權人同意與業者選點需求；英國例子提醒長約租金也會因制度或續約談判而改變。'),
 C(case_id='a10-us-wi-solar-lease', entry_id='solar-site-lease', case_name='威斯康辛州光電土地租賃：每英畝年租約 500 至 1,500 美元以上', country='US', city='威斯康辛州', operator_name='威斯康辛州地主（大學推廣部訪談）', operator_type='產業訪談',
   business_model='地主把農地長期租給光電開發商，由開發商投資、維運與售電', asset_type='地面型光電用地', reporting_period='2026-12-19 查閱，訪談日期未標示', original_currency='USD',
   source_type='大學推廣部說明', evidence_type='D', source='a10-wisc-solar-faq', metrics=[],
   calculation_method='直接引用訪談得到的租金範圍；同頁列出該州農地平均租金 2025 年每英畝 183 美元作對照，不計算平均倍數。',
   case_limitations='租金範圍來自推廣專員與地主的談話，不是隨機抽樣；開發與許可階段給付較低，案子也可能無法動工。租期通常 25~35 年。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣農地設置地面型光電受農業用地使用與變更規定限制；屋頂出租的面積、費率與租金算法也不同，不能換算套用。'),
 C(case_id='a10-jp-fit-2026', entry_id='rooftop-solar-fit', case_name='日本 2026 年度屋頂光電：前高後低的兩段式收購價', country='JP', operator_name='日本經濟產業省', operator_type='政府機關',
   business_model='屋主自建屋頂光電，多餘或全部電力依國家公告價格售出，前幾年價格較高以加速回收', asset_type='屋頂太陽光電', reporting_period='2026 年度', original_currency='JPY',
   source_type='政府公告', evidence_type='J', source='a10-meti-fit-2026', metrics=[],
   calculation_method='直接引用公告單價：住宅用前 4 年每度 24 日圓、第 5~10 年 8.3 日圓；10kW 以上屋頂型前 5 年 19 日圓、第 6~20 年 8.3 日圓。',
   case_limitations='這是收購單價，不是報酬率；該頁未提供單一屋主的造價、發電量與自用比例，無法算回本。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='台灣屋頂型採 20 年躉購契約，115 年 1 瓩以上不及 10 瓩為每度 5.6279 元；日本前高後低的設計不同，不能直接比單價。'),
 C(case_id='a10-cn-nio-poly', entry_id='battery-swap-site-lease', case_name='蔚來能源與保利物業：物業公司提供換電站場地', country='CN', operator_name='蔚來能源、保利物業', operator_type='企業合作',
   business_model='物業公司以旗下住宅、商場、辦公樓與園區提供場地，換電業者設站', asset_type='電動汽車換電站場地', reporting_period='2026-11-11 簽約公告', original_currency='CNY',
   source_type='產業媒體報導企業公告', evidence_type='H', source='a10-cnev-nio-poly', metrics=[], outcome='簽約合作・成效未揭露',
   calculation_method='只引用合作範圍；公告沒有站數、投資額、租金或分潤，全部列為未揭露。',
   case_limitations='合作雙方都是大型企業，且為電動汽車換電，不是機車電池櫃；簽約不等於已經設站或產生收入。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣以機車換電為主，所需空間較小；同樣的啟示是業者偏好一次取得多個點位的大型物業或通路，單一小地主議價力有限。'),
]

_FARM_TW = '農業部 農地租賃 平均租金 每公頃 農地銀行 出租 統計 小地主大專業農 2026 承租面積'
_FARM_INT = 'Farm rents in England 2025 average rent per hectare FBT AHA Defra statistics; USDA cash rent cropland 2026 average per acre'
_FIT_TW = '116年度 再生能源 躉購費率 公告 草案 屋頂型 太陽光電 1瓩以上不及10瓩 元/度 能源署 2027'
SEARCH_LOG = {
 'farmland-lease': dict(markets=['TW', 'GB', 'US'], queries=[_FARM_TW, _FARM_INT], date=D, found=True, note='沒有查到台灣全國平均農地租金與農地銀行成交統計；查到的台灣新聞談的是稻作轉作，未採用。'),
 'parking-space': dict(markets=['TW', 'JP'], queries=['財政部 國稅局 個人 出租 停車位 租賃所得 必要費用 43% 車位 停車場 營業登記 營業稅 地價稅', 'akippa 駐車場 オーナー 収益 手数料 50% 月額 平均 実例 空き駐車場 貸す 登録 拠点数'], date=D, found=True, note='沒有查到國稅局對單獨出租車位費用率的明文說明；日本沒有查到車位主收入的中位數。'),
 'rooftop-telecom-site': dict(markets=['TW', 'GB', 'US'], queries=['基地台 屋頂 租金 行情 每月 公寓大廈管理條例 頂層 區分所有權人同意 電信管理法 中華電信 台灣大 管委會 2025 2026', 'rooftop cell tower lease average monthly rent landlord 2025 2026 rates rent reduction buyout; UK telecoms code rooftop rent tribunal'], date=D, found=True, note='美國與英國合併查詢，結果全是英國資料，沒有取得可用的美國屋頂租金統計。'),
 'solar-site-lease': dict(markets=['TW', 'US'], queries=[_FIT_TW, 'solar farm land lease rates per acre 2025 2026 landowner university extension average payment escalator'], date=D, found=True, note='台灣本輪查的是費率草案，場租沿用既有來源；沒有查到民間屋頂回饋比例的官方統計。'),
 'rooftop-solar-fit': dict(markets=['TW', 'JP'], queries=[_FIT_TW, '2026年度 FIT 住宅用 屋根設置 太陽光 買取価格 初期投資支援スキーム 24円 8.3円 資源エネルギー庁'], date=D, found=True, note='截至查證日只查到 116 年度草案報導，沒有查到正式公告。'),
 'battery-swap-site-lease': dict(markets=['TW', 'CN'], queries=['Gogoro 換電站 場地合作 招募 條件 租金 電費 坪數 站點數 2026', 'battery swapping station site host landlord rent per month parking space NIO OR Gachaco OR Sun Mobility partner revenue'], date=D, found=True, note='兩地都沒有查到場地租金或分潤；查詢雖含日本 Gachaco 與印度 Sun Mobility，結果只有中國蔚來資料。'),
}
