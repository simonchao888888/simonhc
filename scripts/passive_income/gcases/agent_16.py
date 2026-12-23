"""研究代理人 16：選擇權收益型 ETF、私募股權、加密資產質押、加密資產借貸、DeFi 流動性挖礦、驗證節點。2026-12-19 查證。"""
from global_cases import C, M
D = '2026-12-19'

SOURCES = {
 'a16-bt-cc-3m': dict(t='今周刊：三檔掩護性買權 ETF 近三個月績效（2026/12/09）', u='https://www.businesstoday.com.tw/article/category/183013/post/202612090005/', g='B',
     note='2025/12 開放發行、2026/4 起三檔掛牌；截至 2026/12/2 近三個月 00401A 與 00404A 約跌 14%、00406A 跌逾 25%、00981A（無選擇權）跌逾 22%、大盤跌逾 11%；00406A 配息率較高但含息總報酬跌幅更大；頁面沒有配息組成、規模與費率'),
 'a16-trr-jepi-qyld': dict(t='Total Real Returns：JEPI、SPY、QYLD 含息總報酬比較', u='https://totalrealreturns.com/n/JEPI,SPY,QYLD', g='C',
     note='2020/5/21~2026/12/17，股利再投入、未調整通膨：JEPI 累計 94.49%、年化 10.65%、最大回落 13.71%；SPY 166.65%、16.09%、24.50%；QYLD 81.64%、9.50%、24.61%'),
 'a16-ca-uspe-2026q2': dict(t='Cambridge Associates：US Private Equity Benchmark Book 2026 Q2', u='https://www.cambridgeassociates.com/wp-content/uploads/2026/11/WEB-2026-Q2-USPE-Benchmark-Book.pdf', g='A',
     note='截至 2026/6/30，美國私募股權指數扣費後年化：1 年 6.60%、3 年 7.48%、5 年 7.16%、10 年 15.01%、15 年 14.35%、20 年 12.88%、25 年 12.77%；同現金流投入 Russell 3000 為 22.71%、20.31%、12.95%、15.38%、14.12%、11.42%、10.48%；涵蓋 1983~2026 年成立的 1,838 檔基金'),
 'a16-celsius-third': dict(t='crypto.news：Celsius 第三次破產分配 2.206 億美元（2025/08/20）', u='https://crypto.news/celsius-220m-distribution-third-payout-round-2025/', g='B',
     note='第三次分配 2.206 億美元後累計清償債權 64.9%；2024 年初分配 25.3 億美元給逾 25.1 萬名債權人，2024/11 分配 1.27 億美元；2022/7 聲請破產、缺口 12 億美元；高峰期承諾最高 18%；預估最終清償 67%~85%'),
 'a16-arxiv-univ3-il': dict(t='arXiv 2111.09192：Impermanent Loss in Uniswap v3（2021/11/17）', u='https://arxiv.org/abs/2111.09192v1', g='B',
     note='Loesch 等四人；17 個池、占總鎖倉 43%；自開始到截止日手續費 1.993 億美元、無常損失 2.601 億美元，流動性提供者若單純持有會多 6,080 萬美元'),
 'a16-eth-solo': dict(t='ethereum.org：Solo stake your ETH', u='https://ethereum.org/staking/solo/', g='A',
     note='啟用需 32 ETH；複利型（0x02）有效餘額最高 2,048 ETH、一般型 32 ETH；參考硬體 4 TB NVMe、64 GB 記憶體、下載約 50 Mbps、上傳約 25 Mbps；離線每 6.4 分鐘週期小額扣款，略低於應得獎勵；罰沒主因是同金鑰在兩台機器重複投票；逾三分之一離線時加速扣款至 16 ETH'),
}

CASES = [
 C(case_id='a16-us-qyld-jepi-total-return', entry_id='option-income-etf', case_name='QYLD 與 JEPI：六年半含息總報酬都落後 SPY', country='US', operator_name='Global X QYLD、JPMorgan JEPI', operator_type='交易所掛牌基金',
   business_model='持有股票並以選擇權策略收權利金，按月配息', asset_type='選擇權收益型 ETF', asset_count='2 檔，另以 SPY 對照', reporting_period='2020/5/21~2026/12/17', original_currency='USD', accessed_at=D,
   source_type='第三方總報酬計算網站', evidence_type='B', source='a16-trr-jepi-qyld',
   metrics=[M('annualized_return', 9.50, 'QYLD 期末價值（股利再投入）', '期初價值', '2020/5/21~2026/12/17', note='累計 81.64%；最大回落 24.61%；名目、未扣投資人稅負'),
            M('annualized_return', 10.65, 'JEPI 期末價值（股利再投入）', '期初價值', '2020/5/21~2026/12/17', note='累計 94.49%；最大回落 13.71%；名目、未扣投資人稅負'),
            M('annualized_return', 16.09, 'SPY 期末價值（股利再投入）', '期初價值', '2020/5/21~2026/12/17', note='對照組，不是選擇權 ETF；累計 166.65%；最大回落 24.50%')],
   calculation_method='直接採用網站列出的累計與年化報酬，並以累計報酬與期間反算年化確認一致。',
   case_limitations='起點是 2020 年 5 月疫情後反彈初期，期間多為多頭，對賣買權策略不利；QYLD 追蹤科技股，與 SPY 標的不同；未扣股利預扣稅。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='台灣三檔 2026 年 4 月起才掛牌，標的是台股。美國報酬不能套用，只能說明配息率與總報酬是兩回事。'),
 C(case_id='a16-tw-00406a-3m-2026', entry_id='option-income-etf', case_name='00406A：配息率最高，近三個月跌幅也最大', country='TW', operator_name='主動中信台灣收益（00406A）', operator_type='交易所掛牌基金',
   business_model='持有台股並賣出買權，按月配息', asset_type='主動式掩護性買權 ETF', reporting_period='截至 2026/12/2 的近三個月', original_currency='TWD', accessed_at=D,
   source_type='財經雜誌報導', evidence_type='B', source='a16-bt-cc-3m',
   calculation_method='來源只寫近三個月「逾 25%」，沒有確切數字也未說明是否含息，所以不填報酬率欄位。',
   case_limitations='三個月且逢台股重挫，不能代表長期；報導沒有確切含息報酬與配息組成，其附表未能讀取。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='同期 00401A、00404A 約跌 14%，大盤跌逾 11%。掛牌不到一年，尚無完整景氣循環紀錄。'),
 C(case_id='a16-us-ca-pe-index-2026q2', entry_id='private-equity', case_name='Cambridge Associates 美國私募股權指數：25 年贏，近 5 年輸', country='US', operator_name='Cambridge Associates（指數編製）', operator_type='產業統計',
   business_model='彙整私募股權基金扣除管理費與績效費後的現金流與淨值', asset_type='私募股權基金', asset_count='1,838 檔基金（1983~2026 年成立）', reporting_period='截至 2026/6/30', original_currency='USD', accessed_at=D,
   source_type='機構基準報告', evidence_type='D', source='a16-ca-uspe-2026q2',
   metrics=[M('IRR', 7.16, '基金現金流與期末淨值（扣費後）', '期初淨值與投入', '近 5 年', note='同現金流投入 Russell 3000 為 12.95%'),
            M('IRR', 15.01, '基金現金流與期末淨值（扣費後）', '期初淨值與投入', '近 10 年', note='同現金流投入 Russell 3000 為 15.38%'),
            M('IRR', 12.77, '基金現金流與期末淨值（扣費後）', '期初淨值與投入', '近 25 年', note='同現金流投入 Russell 3000 為 10.48%')],
   calculation_method='採報告的期間合併報酬（horizon pooled return），未換算或加權。',
   case_limitations='整體合併數字，沒有顯示單一基金好壞差距；期末含估值，不全是現金；樣本以機構投資人的基金為主，個人能買到的管道費用可能更高。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣私募股權基金只開放給符合資格者，2026 年 11 月起才可逐檔申請突破 99 人；沒有可比的台灣報酬統計。'),
 C(case_id='a16-global-eth-staking-2026q3', entry_id='crypto-staking', case_name='以太坊 2026 年第三季：質押越多，毛收益率降到 2.63%', country='GLOBAL', operator_name='以太坊網路（Bitwise 報告，動區轉述）', operator_type='區塊鏈網路統計',
   business_model='持幣者鎖定 ETH 參與共識，分配新發行代幣與手續費', asset_type='質押的以太幣', asset_count='約 4,380 萬 ETH、占供應量 35.9%', reporting_period='2026 年第三季', original_currency='NA', accessed_at=D,
   source_type='資產管理公司報告之媒體轉述', evidence_type='D', source='blocktempo-eth-staking',
   metrics=[M('gross_yield', 2.63, '一年質押獎勵（以 ETH 計）', '質押的 ETH', '2026 年第三季', note='未扣平台抽成，也不含幣價漲跌；前一季 2.81%')],
   calculation_method='採報導數字，沒有換成美元或台幣報酬。',
   case_limitations='以幣計價的收益率，不是法幣報酬；未扣平台抽成、離線與罰沒損失。',
   taiwan_applicability='台灣已有市場但規模有限', taiwan_notes='協議獎勵全球相同，但國內平台抽成、可否提供服務與課稅方式須另外確認；母法條文沒有提到質押。'),
 C(case_id='a16-us-celsius-recovery', entry_id='crypto-lending', case_name='Celsius：承諾最高 18%，破產三年後累計清償 64.9%', country='US', operator_name='Celsius Network', operator_type='加密借貸平台（已破產）',
   business_model='收取用戶的幣並承諾付息，再出借或投資', asset_type='用戶加密資產債權', asset_count='2024 年初分配給逾 25.1 萬名債權人', reporting_period='2022/7 聲請破產至 2025/8 第三次分配', original_currency='USD', accessed_at=D,
   source_type='破產分配報導', evidence_type='B', source='a16-celsius-third', outcome='2022 年破產',
   calculation_method='採報導的累計清償率 64.9%，反推未清償 35.1%；三次分配金額相加約 28.8 億美元（25.3＋1.27＋2.206）。沒有放進報酬率欄位，因為這是清償比例，不是投資報酬。',
   case_limitations='清償率是對破產債權的比例，報導頁沒有說明計價日；債權人類別不同，個別拿回比例會不同；本筆算到 2025 年 8 月；2026 年第四次分配後，第三方整理的累計清償率約 72.1%。',
   taiwan_applicability='存在重大法規限制', taiwan_notes='台灣草案要求借貸商資本額 2 億元且不得單獨申請，預計 2027 年第一季施行；施行前仍應假設平台倒閉時難以全數取回。'),
 C(case_id='a16-global-uniswap-v3-il', entry_id='defi-yield', case_name='Uniswap v3 的 17 個池：手續費抵不過無常損失', country='GLOBAL', operator_name='Uniswap v3 流動性提供者（論文統計）', operator_type='鏈上數據研究',
   business_model='提供兩種幣組成資金池，賺取換幣手續費', asset_type='流動性部位', asset_count='17 個資金池、占總鎖倉 43%', reporting_period='自協議開始至論文截止日（2021/11/17 提交）', original_currency='USD', accessed_at=D,
   gross_revenue=199_300_000, source_type='學術預印本', evidence_type='D', source='a16-arxiv-univ3-il',
   calculation_method='手續費 1.993 億美元與無常損失 2.601 億美元取自摘要；兩者相減為 6,080 萬美元，與論文所列一致。毛收入欄只記手續費，不是獲利。',
   case_limitations='2021 年資料，且為整體加總；摘要沒有列本金，無法換算報酬率；尚未確認是否經同儕審查。部分作者與同業協議有關屬既有知識，摘要頁未載明，待人工複核。',
   taiwan_applicability='資料不足', taiwan_notes='協議全球皆可連線，但台灣沒有參與人數、損益與課稅時點的公開資料，也沒有受監理業者可申訴。'),
 C(case_id='a16-global-eth-solo-rules', entry_id='validator-node', case_name='以太坊自行質押：32 ETH 起，離線與罰沒是兩回事', country='GLOBAL', operator_name='以太坊網路（ethereum.org 說明）', operator_type='區塊鏈協議',
   business_model='自備機器與 ETH 擔任驗證者，獎勵全歸自己', asset_type='單一驗證者', asset_count='32 ETH；複利型最高 2,048 ETH', reporting_period='2026/12/19 查閱', original_currency='NA', accessed_at=D,
   source_type='協議官方說明', evidence_type='J', source='a16-eth-solo', src2='kucoin-eth-2026',
   calculation_method='摘錄協議規則，不列報酬率；32 ETH × 基礎年化 2.78%＝約 0.89 ETH 為本站粗算，2.78% 來自 KuCoin 2026 年 5 月文章。',
   case_limitations='沒有真實節點經營者的損益、在線率、電費與工時；KuCoin 屬交易所行銷內容，收益數字已高於第三季的 2.63%。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='協議規則全球一致；台灣的電費、網路、硬體價格與獎勵課稅方式需自行確認，沒有查到本地節點統計。'),
]

_TWLAW = '金管會 虛擬資產服務法 子法 草案 預告 2026年12月 質押 借貸 施行日 VASP 許可 最低實收資本額'
_TWSTK = '台灣 交易所 質押 Staking 服務 借幣理財 年化 MAX BitoPro 2026 虛擬資產服務法 借貸商 交易平台商 質押 規範 金管會'
_TWTAX = '虛擬資產 個人 所得稅 財產交易所得 財政部 2026 加密貨幣 質押 借貸 利息 課稅 國稅局'
_SOLO = 'ethereum.org solo staking validator 32 ETH offline inactivity penalties slashing correlation penalty number of validators slashed 2025 2026 MaxEB 2048 hardware requirements'
SEARCH_LOG = {
 'option-income-etf': dict(markets=['TW', 'US'], queries=['主動式ETF 掩護性買權 00401A 00406A 00408A 總報酬 配息組成 權利金占比 2026年12月 規模 經理費', 'JEPI QYLD annualized total return vs S&P 500 Nasdaq-100 distribution yield return of capital 2026 since inception'], date=D, found=True, note='沒有取得台灣三檔的權利金占比、規模與經理費，也沒有取得 JEPI／QYLD 的本金返還比例。'),
 'private-equity': dict(markets=['TW', 'US'], queries=['金管會 私募股權基金 放寬99人 高資產客戶 專業投資人 資格 3000萬 總資產 證券商 銀行 合作銷售 最低投資金額 2026年11月', 'Cambridge Associates US private equity index pooled horizon return net 10-year 25-year 2026 vs S&P 500 public market equivalent'], date=D, found=True, note='台灣投資人資產門檻沒有讀到可引用原文；AIC 報告未搜尋；沒有單一基金四分位資料。'),
 'crypto-staking': dict(markets=['TW', 'GLOBAL'], queries=[_TWLAW, _TWSTK, _TWTAX, _SOLO], date=D, found=True, note='國際收益率沿用既有來源（Bitwise 報告轉述）；沒有查到國內平台質押費率與獎勵課稅說明。'),
 'crypto-lending': dict(markets=['TW', 'US'], queries=[_TWLAW, _TWSTK, 'Celsius Network bankruptcy creditors recovery percentage third distribution 2025 2026 total 64.9% BlockFi Genesis final distribution 100% petition date value'], date=D, found=True, note='同一次搜尋包含 BlockFi，但結果沒有其清償率，所以不填；2025 年 8 月後的 Celsius 分配未查到。'),
 'defi-yield': dict(markets=['GLOBAL'], queries=['Uniswap v3 liquidity providers impermanent loss study percent of LPs lose money versus HODL fees earned Bancor Topaze Blue BIS working paper liquidity provision concentration'], date=D, found=True, note='協議跨國運作，沒有單一國家市場；台灣只查虛擬資產共通法規與課稅，沒有另外搜尋 DeFi 損益統計，待補搜。'),
 'validator-node': dict(markets=['GLOBAL'], queries=[_SOLO], date=D, found=True, note='協議規則全球一致，所以只查官方說明；沒有取得歷年被罰沒的驗證者數量，也沒有另外搜尋台灣節點成本，待補搜。'),
}
