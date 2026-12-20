"""研究代理人 49：屋頂基地台、廣告牆面、光電場地、漁電共生、再生能源憑證、小水力。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a49-sldv-tower-1267': dict(t='士林地院 114 年度訴字第 1267 號判決（2026/02/04）：頂樓基地台占用', u='https://judgment.judicial.gov.tw/FILES/SLDV/114%2c%e8%a8%b4%2c1267%2c20260204%2c1.pdf', g='A',
     note='苗栗市兩棟相連透天建物頂樓。隔壁棟屋主出租頂樓給電信業者，原年租 276,000 元，2017/12/1 起改為每月 21,000 元；本棟屋主另租給別家業者，2021/12/1~2026/11/30 月租約 21,200 元（判決文字斷行，依上下文判讀）。業者設備越界占用本棟不到 1 坪，法院酌定每月 9,000 元，判賠 2021/4/19~2025/2/6 共 410,700 元；更早期間因無法證明而駁回。一審判決，可上訴'),
 'a49-sldv-sign-1396': dict(t='士林地院 114 年度訴字第 1396 號判決（2026/07/16）：店面外牆招牌拆除', u='https://judgment.judicial.gov.tw/FILES/SLDV/114%2c%e8%a8%b4%2c1396%2c20260716%2c1.pdf', g='A',
     note='新北市四戶建物，一樓租給連鎖超商並掛三面招牌，未經全體區分所有權人同意。估價師鑑定三面招牌每月 6,900、6,700、6,700 元，尺寸約 105×1590、141×1590、150×130 公分；四台室外機每月合計 641 元。法院判拆除，並按原告應有部分 1/4 判賠 309,090 元，另自 2025/4/1 起每月 3,560 元至返還為止。法院認為沒有開過區分所有權人會議，不能用公寓大廈管理條例第 33 條抗辯'),
 'a49-tainan-sports-pv': dict(t='臺南市體育局：115 年所轄體育場館設置太陽光電標租案決標公告', u='https://sports.tainan.gov.tw/app_tnsport/views/web/upload_file/MES-1787903656650.pdf', g='A',
     note='2026/5/13 開標、8/13 決標、8/18 公告；7 家投標；決標容量 806 瓩；售電回饋百分比 34.68%；底價 0 元；租期自併聯日起 9 年 11 個月，續約須在期滿前至少 3 個月申請。公告沒有列面積、防水與拆除責任'),
 'a49-udn-houli-hydro': dict(t='聯合新聞網：后里圳小水力啟用', u='https://udn.com/news/story/7238/9039082', g='B',
     note='農田水利署臺中管理處建置，4 部 15 瓩水下型一體式水輪發電機，共 60 瓩，預估年發電約 42 萬度；文中沒有投資金額。讀到的頁面只寫「30 日啟用」，未標年月'),
}

CASES = [
 C(case_id='a49-tw-miaoli-rooftop-tower', entry_id='rooftop-telecom-site', case_name='苗栗市透天頂樓：電信業者月租約 2.1 萬元，越界占用另判每月 9,000 元', country='TW', city='苗栗市', operator_name='法院判決中的屋主（不具名）', operator_type='個人屋主',
   business_model='把透天建物頂樓租給電信業者設基地台', asset_type='透天建物頂樓平臺', asset_count='相連兩棟', reporting_period='2017/12 起的租約與 2021/4~2025/2 的占用期間', original_currency='TWD', accessed_at=D,
   source_date='2026-02-04', source_type='民事判決', evidence_type='B', source='a49-sldv-tower-1267', metrics=[], outcome='一審判決，可上訴',
   calculation_method='年租 276,000 元等於每月 23,000 元，改為 21,000 元後少 8.7%。占用賠償＝9,000×45 個月＋300×19 天＝410,700 元。',
   case_limitations='只有一個地點，租金是訴訟資料，不是市場統計。沒有揭露稅、補強與維修支出，所以不能算淨利。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='透天自有屋頂可直接參考，公寓大廈還要先處理住戶同意。能不能出租仍看業者有沒有設點需求。'),
 C(case_id='a49-tw-newtaipei-sign', entry_id='billboard-wall', case_name='新北店面外牆三面招牌：鑑定每月約 6,700~6,900 元，未經同意判拆', country='TW', city='新北市', operator_name='法院判決中的區分所有權人（不具名）', operator_type='共有人',
   business_model='一樓承租店家在共用外牆掛自家招牌，其他住戶請求拆除與返還利益', asset_type='公寓外牆', asset_count='三面招牌', reporting_period='2020/4/1~2025/3/31', original_currency='TWD', accessed_at=D,
   source_date='2026-07-16', source_type='民事判決', evidence_type='B', source='a49-sldv-sign-1396', metrics=[], outcome='判決拆除並返還不當得利',
   calculation_method='（20,300×57＋13,600×3＋641×60）÷4＝309,090 元；最後一期每月（6,900＋6,700＋641）÷4＝約 3,560 元。',
   case_limitations='金額是訴訟中的估價，不是成交租金。招牌是店家自用，不是對外賣版面的大型看板。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='可直接參考共用外牆的授權風險。租金會隨路段與可視性改變，不能套用到其他外牆。'),
 C(case_id='a49-tw-tainan-sports-pv', entry_id='solar-site-lease', case_name='臺南體育場館光電標租：7 家競標，售電回饋 34.68%', country='TW', city='臺南市', operator_name='臺南市政府體育局', operator_type='政府機關',
   business_model='提供場館空間，廠商出資設光電，依售電收入比例付回饋金', asset_type='公有體育場館', reporting_period='2026/8/13 決標，租期 9 年 11 個月', original_currency='TWD', accessed_at=D,
   source_date='2026-08-18', source_type='官方決標公告', evidence_type='J', source='a49-tainan-sports-pv', metrics=[], outcome='已決標，未見實際回饋金',
   calculation_method='本站假設每瓩年發 1,000 度、每度 3.6236 元：806×1,000×3.6236＝約 292 萬元，乘 34.68%＝約 101 萬元，平均每瓩約 1,257 元。',
   case_limitations='公告只有容量、比例與租期，沒有實際發電量與費率，年回饋是本站試算。多場館合併競標，個人小屋頂不一定拿得到相同比例。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='可當成議價參考。個人屋主應以相同發電量與費率，比較各家業者的書面報價。'),
 C(case_id='a49-tw-houli-hydro-60kw', entry_id='small-hydro', case_name='臺中后里圳小水力：60 瓩，預估一年發電 42 萬度', country='TW', city='臺中市', operator_name='農田水利署臺中管理處', operator_type='政府機關',
   business_model='在既有灌溉圳路放置水下型機組發電', asset_type='圳路型小水力', asset_count='4 部 15 瓩機組', reporting_period='預估全年發電量', original_currency='TWD', accessed_at=D,
   source_date='2026-12-20', source_type='新聞報導（原頁未標年月，此為查閱日）', evidence_type='B', source='a49-udn-houli-hydro', metrics=[], outcome='已啟用，未見實際發電紀錄',
   calculation_method='42 萬度÷（60×8,760）＝79.9%，這是預估的滿載比例。假設適用 115 年度每度 4.9548 元，年售電約 208 萬元。',
   case_limitations='發電量是預估，不是實績。報導沒有寫造價、維運費與電力賣給誰。由政府機關自建，不能當成個人案例。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='圳路由農田水利署管理，個人不能自行放機組。可參考的是穩定水流能讓滿載比例明顯較高。'),
]

_NO = '本次沒有另搜國際市場，沿用站內既有案例。'
SEARCH_LOG = {
 'rooftop-telecom-site': dict(markets=['TW'], queries=['市有房地 屋頂 基地台 標租 底價 年租金 決標 2026 行動通信 機關學校 場地租金', '判決 基地台 屋頂 租約 每年租金 元 電信 遠傳 台灣大哥大 頂樓 租金 不當得利 115年度 2026'], date=D, found=True, note='找到苗栗透天頂樓月租的判決。' + _NO),
 'billboard-wall': dict(markets=['TW'], queries=['外牆廣告 標租 公開標租 底價 年租金 市有 建物 廣告牆面 決標 2025 2026', '大樓外牆廣告 租金 管委會 每月 萬元 判決 返還 共用部分 廣告看板 出租 2025 2026'], date=D, found=True, note='找到兩件外牆招牌判決，沒有查到大型看板的成交租金或公開標租底價。' + _NO),
 'solar-site-lease': dict(markets=['TW'], queries=['屋頂 太陽光電 公開標租 開標結果 售電回饋百分比 最低 決標 得標 學校 2026 市有公用房地 回饋金', '116年度再生能源電能躉購費率 公告 太陽光電 小水力 費率 能源署 審定會 2026年12月'], date=D, found=True, note='找到臺南體育場館決標比例；116 年度費率沒有查到正式公告。' + _NO),
 'aquavoltaics': dict(markets=['TW'], queries=['漁電共生 2026 下半年 農業部 新規定 養殖 查核 租金 地主 室內型 修正 審查辦法'], date=D, found=True, note='找到能源署對查核不合規的處理說明，沒有查到 2026 年下半年的新規定。' + _NO),
 'renewable-energy-certificates': dict(markets=['TW'], queries=['再生能源憑證實施辦法 修正 115年11月30日 修正重點 標準檢驗局 憑證 收費 轉讓'], date=D, found=True, note='讀到現行辦法；條文沒有收費金額。' + _NO),
 'small-hydro': dict(markets=['TW'], queries=['小水力發電 案場 2026 完工 瓩 年發電量 萬度 投資 建置成本 農田水利署 圳路 標租'], date=D, found=True, note='找到后里圳容量與預估發電量，沒有造價。' + _NO),
}
