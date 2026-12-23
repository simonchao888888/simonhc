"""研究代理人 92：台灣可轉債賣回、錯過賣回、媒體受訪自述，以及海外公司債小額平台。2026-12-23 查證。來源沿用 patches/p_92.py。"""
from global_cases import C, M
from patches.p_92 import SOURCES as P
D = '2026-12-23'
_k = {'a92-cnyes-9958': 'p92-cnyes-9958', 'a92-sj7-put': 'p92-cnyes-sj7-put', 'a92-4123-put': 'p92-cnyes-4123-put', 'a92-4123-price': 'p92-cnyes-4123', 'a92-smart-cb': 'p92-smart-cb-2025', 'a92-bw-esun': 'p92-bw-esun'}
SOURCES = {a: dict(P[b]) for a, b in _k.items()}

CASES = [
 C(case_id='a92-tw-century-cb7-put', entry_id='convertible-bond', case_name='世紀鋼七歷史回算：97.75 元買、100.50 元賣回，148 天約 2.6%（非預期報酬）', country='TW', operator_name='世紀鋼鐵結構（發行公司）', operator_type='上櫃債券發行公司',
   business_model='用低於賣回價的市價買可轉債，等滿兩年向公司要求買回', asset_type='無擔保可轉換公司債', asset_count='以 1 張回算', reporting_period='2026/6/9～2026/11/4', original_currency='TWD', accessed_at=D,
   acquisition_cost=97889, source_date='2026-09-07', source_type='公司公告與市場成交價', evidence_type='B', source='a92-sj7-put', src2='a92-cnyes-9958', outcome='賣回後餘額低於一成，公司贖回剩餘債券',
   metrics=[M('total_return', 2.6, '賣回款扣稅後減買進成本', '買進成本 97,889 元', '148 天', pre_tax=False, note='本站回算，未年化')],
   calculation_method='100,500－補償金扣稅 50－買價 97,750－手續費 139＝2,561 元；2,561÷97,889＝2.6%。',
   case_limitations='用公開價格回算，不是某位投資人的對帳單；公司實際付款紀錄沒有直接查到。永冠四同樣有賣回權，2026 年 2 月卻付不出錢。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='要在期限內向券商申請賣回；買進前先查公司現金與短期債務。'),
 C(case_id='a92-tw-center-cb7-missed-put', entry_id='convertible-bond', case_name='晟德七：錯過 103.03 元賣回，六週後市價 99.75 元', country='TW', operator_name='晟德大藥廠（發行公司）', operator_type='上櫃公司',
   business_model='可轉債滿三年，持有人可在期限內把債賣回給公司', asset_type='無擔保可轉換公司債', reporting_period='2026/4/27～2026/6/9', original_currency='TWD', accessed_at=D,
   source_date='2026-04-27', source_type='公司公告與市場成交價', evidence_type='B', source='a92-4123-put', src2='a92-4123-price', metrics=[],
   calculation_method='每張 10 萬元面額：103,030－99,750＝3,280 元，是沒申請賣回、改在 6/9 賣出的差額，未含稅與手續費。',
   case_limitations='債券仍在流通，之後價格可能變；沒有查到多少人錯過。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='買進當天就把賣回申請期間記進行事曆，券商截止日常比公告早一天。'),
 C(case_id='a92-tw-smart-hota-cb4', entry_id='convertible-bond', case_name='雜誌受訪者自述：和大四 108～112 元買，120～130 元賣', country='TW', operator_name='鄧哥（雜誌受訪者，文中只寫稱呼）', operator_type='個人投資人',
   business_model='股價突破轉換價前買進可轉債，上漲後在市場分批賣出', asset_type='可轉換公司債', reporting_period='2024 年第四季～2025 年 2 月', original_currency='TWD', accessed_at=D,
   source_date='2025-04-01', source_type='雜誌專訪', evidence_type='H', source='a92-smart-cb', metrics=[], outcome='已出場',
   calculation_method='採受訪者說法：現券獲利約 10%。',
   case_limitations='自述，沒有對帳單、部位大小與虧損交易；挑成功例子，不能當平均報酬。文中另有槓桿操作，本站不列入。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='這是價差交易，要天天看盤，和領利息的被動收入不同。'),
 C(case_id='a92-tw-esun-small-bond', entry_id='corporate-bond', case_name='玉山證券小額債券：1,000 美元起買海外公司債', country='TW', operator_name='玉山證券', operator_type='證券商',
   business_model='券商把海外公司債拆成小額，讓一般投資人透過複委託買進領息', asset_type='海外投資等級公司債', asset_count='約 50 檔', reporting_period='2026 年 2 月', original_currency='USD', accessed_at=D,
   source_date='2026-02-06', source_type='業者付費內容', evidence_type='F', source='a92-bw-esun', src2='p72-esun-smallbond', metrics=[],
   calculation_method='最低 1,000 美元 × 33.008＝約 33,008 元（央行 2026/12/10 匯率）。',
   case_limitations='資料來自業者宣傳，沒有寫手續費與買賣價差；沒有投資人實際損益。',
   taiwan_applicability='台灣已有成熟市場', taiwan_notes='下單前問清楚手續費、買賣報價差與能不能小額賣回。'),
]


def S(q, note):
    return dict(markets=['TW'], queries=q.split('；'), date=D, found=True, note=note)


SEARCH_LOG = {
 'corporate-bond': S('債券小額交易 1 萬元 公司債；海外公司債 最低 1000 美元 券商；散戶 買 公司債 台幣 PTT；普通公司債 一般投資人 面額 10 萬；台幣公司債 自然人 券商 報價；小額債 元大 凱基 富邦', '海外債門檻已查到；台幣公司債散戶報價仍未查到。以台灣為主，國際案例前次已建。'),
 'convertible-bond': S('可轉債 賣回價 2026 公告；可轉債 違約 統計 論文；可轉債 指數 報酬；可轉債 對帳 賣回 部落格；世紀鋼七 賣回；可轉債 到期還本 2026', '近年違約率與指數報酬仍未查到。以台灣為主，國際案例前次已建。'),
 'settlement-lending': S('交割借券 成交 統計；交割借券 心得 入帳 PTT Dcard；交割需求借券 年報；TWSE settlement borrowing annual volume；交割借券 券商 手續費；標借 彙總表 得標單價', '只查到制度與相近的標借成交價，沒有交割借券成交統計或個人自述，因此不建案例。'),
}
