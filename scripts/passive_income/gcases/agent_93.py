"""研究代理人 93：私募信貸、私募股權、未上市公司股權補案例。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a93-pg-gv-202606': dict(t='Partners Group：Global Value SICAV 簡報（2026/06/30 資料）', u='https://www.partnersgroup.com/~/media/Files/P/Partnersgroup/PGGV-Sicav/literature-signpost/20260630%20Partners%20Group_Global%20Value%20SICAV_EN%20USD_Presentation.pdf', g='A', note='美元 I 級扣費後 2026 上半年 -5.0%、2025 年 6.8%；每季淨贖回上限 5%；在台灣限專業機構投資人'),
 'a93-citywire-pg': dict(t='Citywire Asia：Partners Group 重組旗艦常青基金（2026/10/02）', u='https://citywire.com/asia/news/partners-group-to-restructure-6-6bn-flagship-evergreen-fund/a2499314', g='B', note='第二季贖回申請約 9.8%，第三季又超過 5% 上限，按比例贖回'),
 'a93-csec': dict(t='IPO贏家：長生電力基本資料與歷年股利（2026/12/23）', u='https://www.unlistedstock.com.tw/company/info/%E9%95%B7%E7%94%9F%E9%9B%BB%E5%8A%9B', g='C', note='現金股利 2024 年 7.3 元、2025 年 7.592 元、2026 年 6.295 元；買盤 44 元、賣方議價。民間報價網站，有利害關係'),
 'a93-mirror-csec': dict(t='鏡週刊：民營電廠合約到期（2026/07/20）', u='https://www.mirrormedia.mg/story/20260720fin003', g='B', note='1 號機合約 2025 年 6 月到期、2 號機 2026 年 10 月到期；新合約不到兩年；持股 40% 的丸紅宣布出清'),
}

CASES = [
 C(case_id='a93-ch-partners-group-gate-2026', entry_id='private-equity', case_name='Partners Group 旗艦常青基金：上半年 -5.0%，贖回連兩季超過上限', country='CH', operator_name='Partners Group', operator_type='上市資產管理公司',
   business_model='開放型私募股權基金，按月計價，投資人可申請贖回，但每季有總量上限', asset_type='常青型私募股權基金', asset_count='1 檔，約 79 億美元', reporting_period='2026 年上半年至第三季', original_currency='USD', accessed_at=D,
   source_date='2026-10-02', source_type='基金簡報與產業媒體', evidence_type='E', source='a93-pg-gv-202606', src2='a93-citywire-pg',
   metrics=[M('total_return', -5.0, '美元 I 級扣費後淨值變動', '2025 年底淨值', '2026 年上半年', note='未年化；2025 全年為 6.8%')], outcome='贖回按比例分配，基金規劃拆成兩個投資組合',
   calculation_method='採基金公布的扣費後數字；第二季贖回申請約 9.8%，季上限 5%，所以只能滿足約一半（5 ÷ 9.8＝約 51%，本站粗算）。',
   case_limitations='I 級已停止申購，其他級別費用與報酬不同；約一半是粗算，實際比例報導沒有寫。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='基金文件寫明在台灣只能透過核准的中介賣給專業機構投資人。看到「每季可贖回」時，要先問整檔基金的上限。'),
 C(case_id='a93-tw-changsheng-dividend', entry_id='private-company-equity', case_name='長生電力：未上市配息 6.295 元，但舊購電合約陸續到期', country='TW', city='桃園', operator_name='長生電力股份有限公司', operator_type='未上市公司',
   business_model='燃氣電廠依合約賣電，賺的錢以現金股利分給股東', asset_type='未上市普通股', reporting_period='2024～2026 年配息', original_currency='TWD', accessed_at=D,
   source_date='2026-12-23', source_type='未上市報價網站與媒體報導', evidence_type='G', source='a93-csec', src2='a93-mirror-csec',
   metrics=[M('dividend_yield', 14.3, '2026 年每股現金股利 6.295 元', '買盤 44 元', '2026 年', note='賣方要議價，實際買價會更高，殖利率會更低')],
   calculation_method='6.295 ÷ 44＝約 14.3%。44 元是別人願意買的價格，不是你買得到的價格。',
   case_limitations='股利與報價來自民間報價網站，沒有用公司財報核對；新合約的電價沒有公開，不能拿過去股利推估未來。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='看到兩位數殖利率，先查收入合約還剩幾年，再查大股東是不是正在賣。'),
]


def S(q, note, markets=('TW',)):
    return dict(markets=list(markets), queries=q.split('；'), date=D, found=True, note=note)


SEARCH_LOG = {
 'private-credit': S('私募信貸 常青基金 台灣 最低申購 美元；高雄資產管理專區 私募基金 起投；歐洲私募信貸 第一銀行 高雄專區；BCRED performance total net return；私募信貸 PTT Mobile01 部落格', '台灣單檔最低金額與扣費後報酬仍未公開；BCRED 案例前次已建。', ('TW', 'US')),
 'private-equity': S('投信 私募股權基金 最低投資金額 承諾出資；Hamilton Lane 台灣 常青；K-PRIME minimum fee redemption；Partners Group Global Value 2026 redemption；私募股權 20萬美元 高資產', '台灣只有各類私募基金的門檻區間，沒有單檔費用。', ('TW', 'CH', 'US')),
 'private-company-equity': S('創櫃板 終止登錄 家數；創櫃板 目前登錄 累計；股權群募平台 案件 金額；未上市股票 歷年股利 報價；期交所 股票 處分 每股', '這次專補台灣缺口；離開創櫃板的原因沒有公開統計。'),
}
