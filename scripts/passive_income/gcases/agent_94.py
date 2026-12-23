"""研究代理人 94：日本飛機小口商品第一期決算、台灣測試機租約、上海店家擺共享充電寶的收入、鏈上流動性提供者盈虧。2026-12-23 查證。來源內容與 patches/p_94.py 相同。"""
from global_cases import C, M
D = '2026-12-23'

SOURCES = {
 'a94-fbit1-report': dict(t='F.bit 航空機小口化商品第 1 號：有價證券報告書第 1 期（2026/08/27，EDINET）', u='https://disclosure2dl.edinet-fsa.go.jp/searchdocument/pdf/S100YYZQ.pdf', g='A',
     note='租金收入 149,205 千日圓、折舊 387,008 千日圓、淨損 279,375 千日圓；每口退還本金 58,000 日圓；飛機取得價 2,103,309 千日圓'),
 'a94-fbit1-page': dict(t='FPG 證券：航空機小口化商品第 1 號商品頁', u='https://www.fpgsec.jp/service/01/', g='A', note='每口 100 萬日圓、2,266 口、已售完；只賣給日本居住的個人；第一年預估分配率 6%'),
 'a94-thailin-2008': dict(t='泰林與南茂測試機租賃契約（2008/04/02，Law Insider 收錄）', u='https://lawinsider.com/contracts/dVguot0BYtT', g='B', note='2 台 T5375 測試機加 4 台分類機，月租 2,493,005 元未稅，租期一年；還機或續租要 10 天前通知，提前還機按實際天數計租'),
 'a94-thailin-2002': dict(t='美國證交會：泰林與南茂測試機租賃契約（2002/12/03）', u='https://www.sec.gov/Archives/edgar/data/1133478/000102140803009268/dex427.htm', g='A', note='3 套 T5581H，每套月租 885,000 元未稅，計租 6 個月'),
 'a94-sixthtone-hosts': dict(t='Sixth Tone：上海小店擺共享充電寶的收入（2023/12）', u='https://www.sixthtone.com/news/1014308', g='B', note='店主自述每月 100～1,000 多元人民幣；一家輪胎行談成固定 4,000 元'),
 'a94-arxiv-clmm-base': dict(t='arXiv 2604.22069：集中流動性做市的交易資料研究（2026/04/23）', u='https://arxiv.org/pdf/2604.22069', g='B', note='32,816 位提供者中 5,155 位（15.7%）已平倉結果為正；未計 Gas'),
}

CASES = [
 C(case_id='a94-jp-fbit1-first-year', entry_id='aircraft-leasing', case_name='日本飛機小口商品第一期決算：每口發還 5.8 萬日圓，其實是退還本金', country='JP', operator_name='FPG 信託（F.bit 第 1 號）', operator_type='信託／證券化商品',
   business_model='一架 A320 放進信託，切成每口 100 萬日圓賣給日本個人，收租金後分期發還，最後賣飛機', asset_type='空中巴士 A320-200 客機', asset_count='1 架、2,266 口', reporting_period='2025/7/24～2026/5/31', original_currency='JPY', accessed_at=D,
   acquisition_cost=2103309000, rental_revenue=149205000, depreciation=387008000, net_profit=-279375000,
   source_date='2026-08-27', source_type='有價證券報告書', evidence_type='B', source='a94-fbit1-report', src2='a94-fbit1-page', metrics=[], outcome='營運中，第一期帳面虧損',
   calculation_method='租金收入 1.49205 億日圓 ÷ 2,266 口＝每口約 65,845 日圓；每口發還 58,000 日圓，報告列為本金減少。每口淨損 123,289 日圓，主因是折舊 3.87 億日圓。',
   case_limitations='只有約 10 個月；飛機還沒賣，最後盈虧未定。依鑑定價試算的每口價值 1,479,963 日圓高於帳面 876,710 日圓，但鑑定價不是成交價。',
   taiwan_applicability='目前不具充分可行性', taiwan_notes='發行公司寫明只賣給日本居住的個人。看任何「配發 6%」的商品時，先問發的是獲利還是本金。'),
 C(case_id='a94-tw-thailin-tester-lease', entry_id='semiconductor-tool-leasing', case_name='泰林出租測試機：2 台測試機加 4 台分類機，月租 249 萬元', country='TW', operator_name='泰林科技（出租）、南茂科技（承租）', operator_type='半導體測試廠',
   business_model='測試廠把暫時用不到的測試機租給關係企業，按月收租', asset_type='記憶體測試機與分類機', asset_count='測試機 2 台、分類機 4 台', reporting_period='2008/4/2～2009/4/1', original_currency='TWD', accessed_at=D,
   source_date='2008-04-02', source_type='租賃契約', evidence_type='J', source='a94-thailin-2008', src2='a94-thailin-2002', metrics=[], outcome='契約已到期',
   calculation_method='2,493,005 元 × 12 個月＝29,916,060 元，是租滿一年的未稅租金。對照 2002 年契約：另一型測試機每套月租 885,000 元。',
   case_limitations='兩家是關係企業，租金不一定是市場價；契約沒有寫機台買價，也看不出實際租了幾個月、賺多少。年代久遠。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='提前還機只按實際使用天數計租，還機通知期只有 10 天；出租人也能在 1 個月前通知收回。看到「一年租約」時，先找提前終止條款。'),
 C(case_id='a94-cn-shanghai-powerbank-hosts', entry_id='power-bank-kiosk-host', case_name='上海小店擺共享充電寶：多數每月 100～500 元人民幣，一家談成 4,000 元', country='CN', city='上海', operator_name='武康路、安福路與烏魯木齊中路的小店', operator_type='個人經營者',
   business_model='店家讓平台放機櫃，按月收分成或固定費', asset_type='共享行動電源機櫃', reporting_period='2023 年', original_currency='CNY', accessed_at=D,
   source_date='2023-12-20', source_type='媒體採訪店主', evidence_type='H', source='a94-sixthtone-hosts', metrics=[],
   calculation_method='採店主自述：理髮店每月最多 100 元、修鞋店 200～300 元、修車行 300～400 元、啤酒店兩台機器逾 1,000 元、輪胎行固定 4,000 元。沒有另外換算。',
   case_limitations='都是口述金額，沒有帳目；熱門觀光街區，不代表一般地點；沒有扣電費與占用空間。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣最大平台說八成以上是用廣告交換，不付現金。店面位置好時，可以學輪胎行談固定費，不要只談分潤。'),
 C(case_id='a94-global-base-lp-pnl', entry_id='defi-yield', case_name='鏈上資料：32,816 位流動性提供者，只有 15.7% 平倉後為正', country='GLOBAL', operator_name='學術研究（四位作者）', operator_type='學術研究',
   business_model='把以太幣與美元穩定幣放進換幣池賺手續費', asset_type='Base 鏈 WETH／美元流動性池', asset_count='32,816 位提供者', reporting_period='2024 年 9 月～2025 年 7 月', original_currency='USD', accessed_at=D,
   source_date='2026-04-23', source_type='學術論文（預印本）', evidence_type='D', source='a94-arxiv-clmm-base', metrics=[], outcome='多數提供者虧損',
   calculation_method='5,155 ÷ 32,816＝15.7%。每筆部位比較存入與取回時的美元價值，取回金額含累積手續費。',
   case_limitations='只看一條鏈的一組幣，沒有扣 Gas，也排除還沒平倉的部位；虧損可能來自幣價下跌，不全是做池子造成。論文是預印本。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣人也能操作同樣的池子，結果由市場決定，沒有地區優勢。先用能全部賠掉的金額試。'),
]


def S(q, note='', markets=('TW', 'US')):
    d = dict(markets=list(markets), queries=q.split('；'), date=D, found=True)
    if note: d['note'] = note
    return d


SEARCH_LOG = {
 'crypto-staking': S('MAX 鎖倉 最低數量；幣託 質押 年化；HOYA BIT 日日生幣 最低；XREX 質押；Lido minimum stake', '官方只寫看 App；部落格寫約 800 元。', ('TW', 'GLOBAL')),
 'defi-yield': S('Uniswap v3 LP net returns study；ETH/USDC pool APR；MAX 提幣費', '', ('TW', 'GLOBAL')),
 'aircraft-leasing': S('航空機 小口 1口100万円；輕航機 共有 價格；Cessna 172 leaseback numbers；超輕型載具 出租 營利', '台灣小飛機出租收入仍查無。', ('TW', 'JP', 'US')),
 'semiconductor-tool-leasing': S('測試機 租賃 月租 判決；ChipMOS ThaiLin tester lease；semiconductor tester rental price', '近年台灣租金仍查無。', ('TW', 'US')),
 'power-bank-kiosk-host': S('共享行動電源 店家 分潤；蜂電綠能 店家合作；行動電源租借 場地 標租；共享充電寶 商戶 分成；power bank host revenue share', '台灣分潤比例仍未公開。', ('TW', 'CN', 'GB')),
}
