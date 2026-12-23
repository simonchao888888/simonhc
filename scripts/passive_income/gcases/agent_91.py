"""研究代理人 91：補缺案例——個人造字募資（台灣、香港）、民間委託經營判決、設備融資租賃租約、小額私人借貸。2026-12-23 查證。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a91-zec-blowup': dict(t='嘖嘖：爆北魏體募資頁（2021/12/03～2022/02/05）', u='https://www.zeczec.com/projects/blowupfont', g='B', note='目標 100 萬元，募得 2,102,700 元、712 人次；8,000 字以上；提案人計畫全職投入 1.5～2 年；沒有成本明細'),
 'a91-zec-nuan': dict(t='嘖嘖：暖暖體募資頁（2022/05/26～08/26）', u='https://www.zeczec.com/projects/nuan-nuan-ti', g='B', note='目標 100 萬元，募得 429,380 元（42%）、155 人次；3,000 字、手寫一年半'),
 'a91-ggf-leehon': dict(t='GoGetFunding：李漢港楷字體眾籌計劃（2020）', u='https://gogetfunding.com/%E6%9D%8E%E6%BC%A2%E6%B8%AF%E6%A5%B7%E5%AD%97%E9%AB%94%E7%9C%BE%E7%B1%8C%E8%A8%88%E5%8A%83/', g='C', note='募得 1,344,500 港元、1,698 人；提案人說兩套字型前後約四五年、製作費 70 萬港元'),
 'a91-varsity': dict(t='香港中文大學 Varsity：香港字型設計師訪問', u='https://varsity.com.cuhk.edu.hk/?p=19957', g='B', note='硬黑體花四年做 5,000 字，2002 年開賣每套 300 元（推定港元），只賣 40 套'),
 'a91-hlhv-112-45': dict(t='臺灣高等法院花蓮分院 112 年度上字第 45 號判決：臺東民宿（113/11/15）', u='https://judgment.judicial.gov.tw/FILES/HLHV/112,上,45,20241115,1.pdf', g='A', note='房東分淨利 25%；17 筆匯款本站加總 748,768 元；後來改租學生每月 34,000 元；經營者請求駁回；房屋始終沒有取得民宿業登記'),
 'a91-tpdv-112-440': dict(t='臺北地方法院 112 年度重訴字第 440 號判決：花蓮東旭觀海酒店委託營運（112/10/06）', u='https://judgment.judicial.gov.tw/FILES/TPDV/112%2c%e9%87%8d%e8%a8%b4%2c440%2c20231006%2c1.pdf', g='A', note='168 間客房；權利金第一年 1,200 萬、第二年 1,500 萬、第三期 13 個月 1,950 萬元；營運方被判付 3,598,790 元；一審可上訴'),
 'a91-tchv-113-549': dict(t='臺中高分院 113 年度上易字第 549 號判決：米酒工廠委託管理（115/06/03）', u='https://judgment.judicial.gov.tw/FILES/TCHV/113%2c%e4%b8%8a%e6%98%93%2c549%2c20260603%2c1.pdf', g='A', note='獲利各半；7 個月淨利 1,138,855 元；業主被判再付 525,248 元'),
 'a91-tpev-copier': dict(t='臺北簡易庭 112 年度北小字第 5194 號判決：影印機融資租賃（113/02/02）', u='https://judgment.judicial.gov.tw/FILES/TPEV/112%2c%e5%8c%97%e5%b0%8f%2c5194%2c20240202%2c1.pdf', g='A', note='每月 2,100 元、62 期；繳 23 期後停付；判付 81,900 元與年息 14.6% 遲延利息'),
 'a91-tnev-115-327': dict(t='臺南簡易庭 115 年度南小字第 327 號判決：私人借貸（115/05/15）', u='https://judgment.judicial.gov.tw/FILES/TNEV/115%2c%e5%8d%97%e5%b0%8f%2c327%2c20260515%2c1.pdf', g='A', note='借 5 萬元、年息 3%；只還 2 萬元，判再付 3 萬元；訴訟費用 1,500 元'),
}

T = dict(country='TW', original_currency='TWD', accessed_at=D)
J = dict(source_type='法院判決', evidence_type='B', metrics=[])
CASES = [
 C(case_id='a91-tw-font-blowup', entry_id='font-licensing', case_name='爆北魏體：712 人次預購 210 萬元，計畫全職做 1.5～2 年', operator_name='爆北魏體提案人', operator_type='個人創作者',
   business_model='先募資預購永久商用授權，再把字做完', asset_type='繁體中文標題字型', asset_count='8,000 字以上', reporting_period='募資期 2021/12/03～2022/02/05', source_date='2022-02-05', source_type='募資平台頁面', evidence_type='H', source='a91-zec-blowup', metrics=[], outcome='募資達標，據報導 2022 年完成開發', **T,
   calculation_method='2,102,700 元扣除平台抽成 8%（第三方整理），約剩 193.4 萬元；若做 24 個月，平均每月約 8 萬元。',
   case_limitations='募資額是預購收入，不是利潤；頁面沒有成本明細，也沒有募資後的銷售數字。這是成功的例子，失敗的常被忽略。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='募資價 2,700～3,300 元，要有幾百位願意預購的人，才撐得起一年以上的製作。'),
 C(case_id='a91-tw-font-nuan', entry_id='font-licensing', case_name='暖暖體：手寫一年半，募資只達四成', operator_name='女子漢設計', operator_type='設計工作室',
   business_model='募資預購手寫字型的永久授權', asset_type='手寫中文字型', asset_count='3,000 字', reporting_period='募資期 2022/05/26～08/26', source_date='2022-08-26', source_type='募資平台頁面', evidence_type='H', source='a91-zec-nuan', metrics=[], outcome='募資未達標', **T,
   calculation_method='429,380 ÷ 1,000,000＝約 43%（平台頁面顯示 42%）；155 人次。',
   case_limitations='頁面沒有說明未達標後的處理、製作成本，以及字型後來有沒有用其他方式販售。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='先投入一年半才測市場，風險很高；可以先用幾百字試賣。'),
 C(case_id='a91-hk-font-leehon', entry_id='font-licensing', case_name='李漢港楷：兩套字型製作費約 70 萬港元，募得 134 萬港元', country='HK', city='香港', operator_name='李漢港楷作者', operator_type='個人創作者',
   business_model='把長輩留下的招牌書法數位化，以眾籌賣永久授權', asset_type='繁體中文楷書字型', asset_count='7,000 多個漢字', reporting_period='眾籌 2020/06～09', original_currency='HKD', accessed_at=D, source_date='2020-09', source_type='眾籌頁面自述', evidence_type='H', source='a91-ggf-leehon', metrics=[], outcome='募資達標',
   calculation_method='1,344,500 ÷ 700,000＝達成 192%；1,698 人，平均每人約 792 港元。',
   case_limitations='70 萬港元是提案人估計的製作費，涵蓋兩套字型、前後四五年，沒有明細；沒有扣平台費與稅。', taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='約兩成支持者來自台灣、英國、美國等地（報導者）；使用長輩或他人的字帖，要先確認著作權。'),
 C(case_id='a91-hk-font-hardgothic', entry_id='font-licensing', case_name='硬黑體：花四年做 5,000 字，只賣出 40 套', country='HK', city='香港', operator_name='硬黑體設計師', operator_type='個人創作者',
   business_model='自己做完整套字型後，以每套固定價格販售', asset_type='繁體中文黑體字型', asset_count='約 5,000 字', reporting_period='2002～約 2005 年', original_currency='HKD', accessed_at=D, source_date='頁面未載', source_type='大學刊物訪問', evidence_type='H', source='a91-varsity', metrics=[], outcome='停售，2018 年改版',
   calculation_method='40 套 × 300 元＝最多 12,000 元；文中說設計師最後只賺到幾千元。',
   case_limitations='二十多年前的案例，現在的網路銷售與募資環境不同；幣別依香港刊物推定為港元。', taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='做完再找買家的風險，在台灣也一樣。'),
 C(case_id='a91-tw-taitung-bnb', entry_id='operating-rights-licensing', case_name='臺東民宿：房東分淨利 25%，每月平均 1.7 萬元，後來直接出租 3.4 萬元', city='臺東', operator_name='民宿房東（判決當事人）', operator_type='個人屋主', business_model='房屋交給別人經營民宿，扣除必要支出後分淨利 25%', asset_type='民宿房屋', asset_count='1 處', reporting_period='2013/03～2016/11', source_date='2024-11-15', source='a91-hlhv-112-45', outcome='2016 年底合意終止，經營者求償敗訴', **T, **J,
   calculation_method='17 筆匯款由本站加總 748,768 元 ÷ 45 個月＝每月約 16,639 元；2018 年 6 月起租給學生，每月 34,000 元。',
   case_limitations='判決寫明房屋始終沒有取得民宿業登記，縣府 2013 年函覆集合住宅不得申請設立民宿，不能當成合法經營的範例。房東另外交給經營者 50 萬元（稱是裝修費），沒有算進來。兩段期間不同，出租時的修繕與管理成本不明；匯款不一定每月都有，也沒有房東自己的稅費。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='先確認房屋能合法登記民宿；分淨利前先比較直接出租的租金，並寫清楚哪些費用可以扣。'),
 C(case_id='a91-tw-hualien-hotel', entry_id='operating-rights-licensing', case_name='花蓮 168 間房酒店：固定權利金第一年 1,200 萬元，營運方後來欠繳', city='花蓮', operator_name='東旭資產管理（業主）', operator_type='公司業主', business_model='業主委託管理顧問公司經營酒店，按月收固定營運權利金', asset_type='觀光旅館', asset_count='168 間客房', reporting_period='契約 2021/08～2024/08', source_date='2023-10-06', source='a91-tpdv-112-440', outcome='營運方欠繳，一審判付 3,598,790 元', **T, **J,
   calculation_method='1,200 萬 ÷ 168 間 ÷ 12 個月＝每房每月約 5,950 元；第二年約 7,440 元。',
   case_limitations='一審判決，後續是否上訴不明；沒有業主買下或興建酒店的成本，不能算報酬率；第二年曾有疫情減半的爭執。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='固定權利金逐年調高，營運方撐不住就會欠繳；保證金與終止條件要先談好。'),
 C(case_id='a91-tw-miaoli-winery', entry_id='operating-rights-licensing', case_name='苗栗米酒工廠：獲利各半，業主沒付足被判補 52.5 萬元', city='苗栗', operator_name='金高生物科技（業主）', operator_type='公司業主', business_model='業主把接單、記帳與稅務等事項交給管理公司，扣除開銷後各分一半', asset_type='米酒工廠', asset_count='1 座', reporting_period='2021/08～2023/08 之間的 7 個月', source_date='2026-06-03', source='a91-tchv-113-549', outcome='業主敗訴，不得上訴', **T, **J,
   calculation_method='7 個月淨利合計 1,138,855 元，一半約 569,428 元，已付 44,180 元，尚欠 525,248 元。',
   case_limitations='只涵蓋有爭議的 7 個月，不是全年獲利；判決遮蔽了工廠地址，「苗栗」是依一審為苗栗地方法院推定；沒有工廠設備成本。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='「獲利」要扣哪些費用，要在契約裡一項一項列出。'),
 C(case_id='a91-tw-copier-lease', entry_id='equipment-finance-lease', case_name='影印機融資租賃：每月 2,100 元、62 期，繳 23 期就停付', city='台北', operator_name='台灣歐力士', operator_type='融資租賃公司', business_model='出資買影印機給企業使用，分 62 期收回', asset_type='影印機', asset_count='1 台', reporting_period='62 期租約，2023 年請求', source_date='2024-02-02', source='a91-tpev-copier', outcome='出租人勝訴，能否收回不明', **T, **J,
   calculation_method='2,100 × 62＝130,200 元；已收 23 期 48,300 元，未收 39 期 81,900 元，約占 63%。',
   case_limitations='判決沒有寫影印機買價，不能算利差；勝訴不等於收得到錢。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='金額這麼小也要走訴訟，小公司要先想好催收成本。'),
 C(case_id='a91-tw-small-loan', entry_id='private-lending', case_name='私人借 5 萬元、年息 3%：只還 2 萬元，靠契約與匯款紀錄勝訴', city='臺南', operator_name='私人出借人（判決當事人）', operator_type='個人', business_model='私人匯款借錢給另一個人，約定領薪水時還款', asset_type='無擔保借款', asset_count='1 筆', reporting_period='2024/11～2026/05', source_date='2026-05-15', source='a91-tnev-115-327', outcome='出借人勝訴，能否收回不明', **T, **J,
   calculation_method='5 萬元 × 3%＝一年利息 1,500 元，剛好等於第一審訴訟費用 1,500 元（判由借款人負擔）。',
   case_limitations='借款人沒有到庭，法院依法視為承認；判決後有沒有拿到錢不明。', taiwan_applicability='台灣已有成熟市場', taiwan_notes='小額借款的利息很少，契約與匯款紀錄的用處是保住本金。'),
]


def S(q, note, markets=('TW',)):
    return dict(markets=list(markets), queries=q.split('；'), date=D, found=True, note=note)


SEARCH_LOG = {
 'font-licensing': S('個人造字 群眾募資 製作成本；嘖嘖 字型 募資 個人設計師；一個人造字 每天幾個字 收入；香港 造字 眾籌；個人フォント制作 売上；independent type designer income', '募資金額、字數、時間都查得到；台灣個人造字的完整成本仍沒有人公開。', ('TW', 'HK', 'JP', 'GLOBAL')),
 'operating-rights-licensing': S('律師 委託經營契約 撰擬 收費；契約公證費用標準；旅館 民宿 委託經營 判決 分配；不動產估價師 收費；飯店 委託經營 年報 管理費', '民間委託經營只查到個別判決，沒有整體行情；洛碁飯店年報無法開啟。'),
 'equipment-finance-lease': S('融資租賃公司 最低資本額；租賃公會 入會 資本額；租賃公司 資本總額 登記；融資公司法草案 最低資本；影印機 融資租賃 判決', '公會入會條件沒有找到；經濟部登記資料改用第三方整理頁。'),
 'private-lending': S('民間二胎 最低承作金額；民間二胎 30萬起；抵押權設定 代書費 規費；本票裁定 聲請費用 114 年；私人借貸 5 萬元 判決 115 年；不動產債權 平台 最低投資', '民間二胎業者沒有公開最低承作金額。'),
}
