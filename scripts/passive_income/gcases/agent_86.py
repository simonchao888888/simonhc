"""研究代理人 86：台灣（TW）補案例——智能櫃停業、共享美髮座位、幣託債權商品。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a86-bnext-palmbox-close': dict(t='數位時代：智慧物流新創「掌櫃」停業，全台 1,371 處據點收攤（2020/06）', u='https://www.bnext.com.tw/article/58034/palmbox-endofservice-logistics', g='B',
     note='2020/6/9 宣布終止服務、6/20 起暫停營運；1,371 處據點；公司表示無法達成損益兩平；報導也提到疫情、超商店到店與郵局 i 郵箱的競爭；沒有寫虧損金額'),
 'a86-bnext-palmbox-cost': dict(t='數位時代：智能櫃新玩家「掌櫃」登場（2017/02/09）', u='https://www.bnext.com.tw/article/43094/last-mile-of-ec-deliver-market-new-player-palmbox', g='B',
     note='占地約 0.27 坪的智能櫃一台成本約 20 萬元，有冷藏功能的超過 50 萬元；當時 641 個櫃點，目標年底 6,000 個'),
 'a86-mm-walker-salon': dict(t='鏡週刊：行者髮廊的共享座位模式（2025/11/05）', u='https://www.mirrormedia.mg/story/amp/20251105bus001', g='B',
     note='台北安東街，店內 6 個座位、約 69～70 名兼職設計師輪流使用；店家抽約 2 成，設計師自行收費與招攬客人，店家提供場地與耗材；一般駐點店常抽 5 到 6 成；沒有寫開店投資與房租'),
 'a86-uptogo-bitodebt': dict(t='uptogo：幣託債權 BitoDebt 是什麼（2026/01/17）', u='https://uptogo.com.tw/?p=512170', g='C',
     note='每支 100 USDT 或 100 USDC；當時年化約：USDT 7 天 4.5%、36 天 6.0%、90 天 9.0%；手續費約利息 20%；到期前不能取消或轉讓；是債權不是存款。部落格整理，官方公告沒有讀到'),
}

CASES = [
 C(case_id='a86-tw-palmbox-shutdown', entry_id='self-service-lockers', case_name='智能櫃「掌櫃」：鋪了 1,371 個據點，仍因無法損益兩平停業', country='TW', operator_name='掌櫃智慧生活', operator_type='智能櫃業者',
   business_model='在社區與商店設置智能櫃，讓民眾收寄包裹', asset_type='包裹智能櫃', asset_count='停業時 1,371 處據點', reporting_period='2017 年 2 月上線至 2020 年 6 月停業', original_currency='TWD', accessed_at=D,
   source_date='2020-06-09', source_type='媒體報導', evidence_type='H', source='a86-bnext-palmbox-close', src2='a86-bnext-palmbox-cost', metrics=[], outcome='2020/6/20 起暫停營運',
   calculation_method='只記錄據點數與停業原因。2017 年報導一台櫃體約 20 萬元；沒有拿據點數相乘去推算總投資，因為各年櫃型與實際採購價沒有公布。',
   case_limitations='這是收包裹的櫃子，不是寄行李的櫃子；沒有公布營收、虧損金額與場地費。停業也受疫情與超商競爭影響，不能只歸因於設備。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣超商密度高，寄放與取貨都有便宜的替代。做寄物櫃要先證明那個點位每天真的有人用，再談擴點。'),
 C(case_id='a86-tw-shared-hair-seats', entry_id='shared-studio', case_name='台北行者髮廊：6 個座位給約 70 位兼職設計師輪用，店家抽 2 成', country='TW', operator_name='行者髮廊', operator_type='美髮店', city='臺北市',
   business_model='店家提供座位與耗材，兼職設計師自己找客人、自己收費，再付一部分給店家', asset_type='共享美髮座位', asset_count='6 個座位', reporting_period='2025 年 11 月報導', original_currency='TWD', accessed_at=D,
   source_date='2025-11-05', source_type='媒體專訪', evidence_type='H', source='a86-mm-walker-salon',
   metrics=[M('revenue_share', 20, '付給店家的費用', '設計師收費', '2025 年報導', note='店家約抽 2 成；報導說一般駐點店常抽 5 到 6 成')],
   calculation_method='採報導的約 2 成。沒有設計師總營業額，所以不推算店家一個月收多少。',
   case_limitations='沒有揭露房租、裝修、出租時段與店家淨利；店主自己也接熟客，並不是只靠抽成生活。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='抽成制讓淡季壓力由雙方分擔，但店家收入會跟著客人數上下，房租不會。要先確認使用人是否符合當地美髮衛生與稅籍規定。'),
 C(case_id='a86-tw-bitodebt-terms', entry_id='crypto-lending', case_name='幣託債權：100 USDT 起，利息約 4.5%～9%，到期前不能退', country='TW', operator_name='幣託（BitoPro）', operator_type='虛擬資產交易所',
   business_model='平台把放款債權切成小份賣給用戶，到期還本付息，平台從利息收手續費', asset_type='以 USDT、USDC 計價的債權', asset_count='每支 100 USDT', reporting_period='2026 年 1 月整理', original_currency='NA', accessed_at=D,
   source_date='2026-01-17', source_type='第三方整理的商品條款', evidence_type='F', source='a86-uptogo-bitodebt', metrics=[], outcome='各檔期條件不同，現行內容以平台頁面為準',
   calculation_method='只記錄條款：USDT 7 天約 4.5%、36 天約 6%、90 天約 9%（年化），手續費約利息 20%。年化利率不是預期報酬，也沒有算入倒閉或脫鉤的損失。',
   case_limitations='資料來自部落格整理，沒有讀到官方公告；沒有借款人身分、擔保品、違約率與用戶實際損益。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='它是債權，不是存款，沒有存款保險。虛擬資產服務法施行後，這類業務要不要借貸商許可，以主管機關公告為準。'),
]

SEARCH_LOG = {
 'mini-storage': dict(markets=['TW'], queries=['迷你倉 加盟 開店 投資金額 萬元 自助倉儲 創業 成本 坪', '迷你倉 創業 投資 裝潢 隔間 每坪 回本', '自助倉儲 迷你倉 判決 租金 裝潢 投資 合夥 法院'], date=D, found=False,
     note='只查台灣（補缺任務）：只找到 2014 年週刊專欄的假設試算（60 坪、裝修 60 萬元），不是實際案例，所以不建案例。'),
 'validator-node': dict(markets=['TW'], queries=['台灣 自架 以太坊 驗證節點 32 ETH 電費 主機 成本 心得'], date=D, found=False, note='只查台灣（補缺任務）：沒有找到台灣家用節點的公開成本或收益。'),
}
