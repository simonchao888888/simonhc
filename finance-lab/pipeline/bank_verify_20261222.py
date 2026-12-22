"""一次性：把 2026-12-22 逐項核對官方頁面的 VIP 欄位寫入 src/data/banks.json。
每個欄位只寫官方頁面上看得到的內容；頁面沒寫的不填。可重複執行（會覆蓋同欄位）。"""
import json
from pathlib import Path

DAY = "2026-12-22"
P = Path(__file__).resolve().parents[1] / "src/data/banks.json"

FUBON = "https://www.fubon.com/banking/news/wm/news20260707_1.htm"
CATHAY = "https://www.cathay-cube.com.tw/cathaybk/personal/product/wealth/vip"
MEGA = "https://www.megabank.com.tw/personal/wealth/financial-service/vip"
FEIB = "https://www.feib.com.tw/L2?focusid=type1&id=p32"
SINOPAC = "https://bank.sinopac.com/sinopacBT/webevents/wealth_vip/index.html"
DBS = "https://www.dbs.com.tw/treasures-zh/privileges.page"
TAISHIN = "https://www.taishinbank.com.tw/TSB/personal/wealth/personal/affluent-member/"
CTBC = "https://service.ctbcbank.com/FAQ/Page01?KM=&kmid=8389"
HSBC = "https://www.hsbc.com.tw/premier/premier-elite/"
SKB = "https://www.skbank.com.tw/WM-mbship_w1/"
SCSB = "https://fund.scsb.com.tw/CustomerFile/html/vip-client-rights.html"
ENTIE = "https://www.entiebank.com.tw/EntieWebMigrateFiles/wealth/VIP/index-page1.html"
KGI = "https://www.kgibank.com.tw/webpages/wealth-management/index.html"
TCB = "https://www.tcb-bank.com.tw/-/media/files/personal-banking/wealth/annoucement/manual1.pdf"
FUBON_T = "https://www.fubon.com/banking/personal/vip/Platinum.htm"
TAISHIN_D = "https://www.taishinbank.com.tw/TSB/personal/wealth/personal/diamond-member/"
TAISHIN_F = "https://www.taishinbank.com.tw/TSB/personal/wealth/other/family-member/"
ESUN_F = "https://wealth.esunbank.com/zh-tw/vvip/financial"
ESUN_ALL = "https://wealth.esunbank.com/zh-tw/vvip"
FIRST = "https://wealth.firstbank.com.tw/-/media/fcb/files/promotion/announcement/management-vip/2026vip.pdf"
CHB = "https://www.bankchb.com/frontend/mashup.jsp?funcId=776d384d15"
SUNNY = "https://www.sunnybank.com.tw/net/Prg/ActNewsView/1969"
BOT = "https://www.bot.com.tw/Images/File/GetFileId/b6f82c1e-ec0e-4667-be93-a8c331ed0fd7"
KTB_MERGE = "https://bank.sinopac.com/sinopacBT/merge/merge/FAQ/QA03.html"
OBANK = "https://www.o-bank.com/zh-TW/retail/debit/VIP-Card"

RAKUTEN = "https://www.rakuten-bank.com.tw/portal/product/happy-program"
TCBB = "https://www.tcbbank.com.tw/Wealth/I_17.html"
BOP = "https://www.bop.com.tw/api/ArticleFile/69a10ca5-a444-4e50-a413-5130657bed7d"
TSTAR = "https://www.taipeistarbank.com.tw/Wealth/VIPCustomerBenefits"

CATHAY_PDF = "https://www.cathaybk.com.tw/cathaybk/-/media/3a22a50e20e0478ab734626c02cc86a5.pdf"
SINOPAC_1 = "https://bank.sinopac.com/sinopacBT/webevents/wealth_vip/member-01.html"
HSBC_FEE = "https://www.hsbc.com.tw/content/dam/hsbc/tw/docs/help/tariffs-banking-services.pdf"
CTBC_FEE = "https://service.ctbcbank.com/FAQ/Page01?kmid=4703"

# 查過官方頁面但沒有公開數字的銀行：只更新說明，不標示已核對
NOTES = {
  "005": "2026-12-22 查官網貴賓專區：權益手冊為 2012 年掃描版、優惠項目連結已失效，未查得現行門檻",
  "008": "2026-12-22 查官網：未找到公開的財管貴賓門檻或權益頁",
  "016": "2026-12-22 查官網：財富管理頁導向問卷表單，未查得公開門檻",
  "050": "官方新聞稿：2026/6/18 獲准開辦高資產業務（財管2.0）；未公布級別門檻與數字權益",
  "803": "2026-12-22 查官網：客戶權益手冊連結無法開啟，未查得公開門檻",
  "806": "官方公告：2026/6/1 起取消原富樂理財、改為富樂會員2.0（每月依前月結果定級）；各級門檻未於公告列出",
  "823": "2026-12-22 查官網：未見分級貴賓制度；wmvip 頁為投資開戶活動（基金 0 手續費等）",
  "824": "2026-12-22 查官網：未見分級貴賓制度；首頁列有限時活動（每月最高 8 次跨提、50 次行動銀行跨轉免手續費，2026/12/17 公告）",
  "102": "2026-12-22 查官網：財富管理選單僅有基金／ETF 等商品頁，未見貴賓分級權益",
  "147": "2026-12-22 查官網：財富管理貴賓權益手冊為民國 100 年版，未查得現行門檻",
  "018": "2026-12-22 查官網：未見個人財富管理貴賓制度",
  "021": "2026-12-22 查官網：citibank.com.tw 已導向花旗集團全球網站，未見臺灣個人貴賓理財方案",
  "eximbank": "政策性銀行，不經營個人存款理財業務，無個人貴賓制度",
  "075": "2026-12-22 查官網：台北分行提供存匯、企業融資、信託等服務，未見個人貴賓分級",
  "023": "2026-12-22 查官網：以企業金融與外勞匯款為主，未見個人貴賓分級",
  "025": "2026-12-22 查官網：未見個人貴賓分級或財富管理會員制度",
  "329": "2026-12-22 查官網：以匯率與匯款服務為主，未見個人貴賓分級",
  "326": "2026-12-22 查官網：僅有開戶、存款、匯款等定型化契約，未見個人貴賓分級",
}


# code -> (source, {field: (value, tier, limit)}, summary)
DATA = {
  "012": (FUBON, {
    "qualify": ("穩富會員 300 萬（含）～1,000 萬；智富會員 1,000 萬～3,000 萬；恆富會員 3,000 萬（含）以上", "穩富／智富／恆富", None),
    "avg_period": ("每月底檢核：最近連續 6 週「個人往來資產總額」每日餘額皆達門檻，次月起成為會員", None, None),
    "maintain": ("每年依前一年度日平均餘額複核，達標者可續享該級一年", None, None),
    "asset_recognition": ("臺外幣存款、國內外基金、結構型／組合式商品、債券附買回、海外股票／ETF、海外債、個人金錢信託、本行銷售且本人為要保人之保險、黃金存摺、奈米投等；投資以投入本金計", None, None),
    "family": ("申請人須已是理財會員；家庭往來資產合計 穩富家庭 600 萬／智富家庭 2,000 萬／恆富家庭 6,000 萬，以連續 6 週每日最低餘額計，至少 2 人", "穩富家庭／智富家庭／恆富家庭", None),
    "interbank_atm": ("ATM 跨行提款每月免手續費：穩富 30／智富 50／恆富 100 次", "穩富／智富／恆富", "30／50／100 次／月", FUBON_T),
    "interbank_transfer": ("自動化通路跨行轉帳每月免手續費：穩富 10／智富 30／恆富 100 次", "穩富／智富／恆富", "10／30／100 次／月", FUBON_T),
    "priority_counter": ("七項國內作業交易每月合計免手續費：穩富 3／智富 5／恆富 10 次；分行優先叫號", "穩富／智富／恆富", None, FUBON_T),
    "overseas_remittance": ("外幣／國外作業交易每月合計免手續費：穩富 3／智富 5／恆富 10 次", "穩富／智富／恆富", None, FUBON_T),
  }, "官方公告（2026/8/21 生效）與三個級別頁：門檻、6 週計算、資產認列、家庭會員、跨提跨轉與臨櫃次數已核對"),
  "013": (CATHAY, {
    "qualify": ("黃金 VIP 300 萬～未滿 1,000 萬；白金 VIP 1,000 萬～未滿 3,000 萬；鑽石 VIP 3,000 萬以上", "黃金／白金／鑽石", None),
    "avg_period": ("以近三個月平均往來資產認定；等級有效一年，自次月 6 日起算；每月優惠次數於 6 日重置、不可遞延", None, None),
    "maintain": ("到期前三個月平均資產仍達該級門檻者續等", None, None),
    "asset_recognition": ("存款、基金、債券、ETF、結構型商品、個人信託、其他投資及透過本行投保之保險；基金債券等以原始本金計；新臺幣債券自營買賣不計", None, None),
    "interbank_atm": ("國內 ATM 跨行提款每月免手續費：黃金 20／白金 30／鑽石 50 次（當月 6 日至次月 5 日）", "黃金／白金／鑽石", "20／30／50 次／月", CATHAY_PDF),
    "interbank_transfer": ("國內自動化通路跨行轉帳每月免手續費：黃金 10／白金 15／鑽石 50 次", "黃金／白金／鑽石", "10／15／50 次／月", CATHAY_PDF),
    "overseas_remittance": ("國內外匯款手續費及郵電費優惠每月：黃金 3／白金 4／鑽石 5 次", "黃金／白金／鑽石", None, CATHAY_PDF),
    "priority_counter": ("臨櫃 11 項交易手續費優惠每月：黃金 3／白金 4／鑽石 5 次；分行與客服優先服務", "黃金／白金／鑽石", None, CATHAY_PDF),
    "safe_box": ("保管箱租金每年一箱：黃金 7 折／白金 5 折／鑽石 3 折，單次減免上限 1,500 元", "黃金／白金／鑽石", None, CATHAY_PDF),
  }, "官方 VIP 頁與貴賓權益手冊：門檻、三個月平均、資產認列、跨提跨轉、匯款、臨櫃與保管箱已核對"),
  "017": (MEGA, {
    "qualify": ("貴賓 300 萬～1,000 萬；白金 1,000 萬～3,000 萬；晶鑽 3,000 萬～1 億；非凡頂級 1 億以上", "貴賓／白金／晶鑽／非凡頂級", None),
    "asset_recognition": ("以月底理財資產計：基金、ETF／海外股票、債券、保險、結構型商品；不含存款", None, None),
    "avg_period": ("依月底餘額認定，次月適用；未達標系統可自動調整等級", None, None),
    "interbank_atm": ("跨行提款每月 66 次免手續費（各級相同）", "全級別", "66 次／月"),
    "interbank_transfer": ("自動化設備跨行轉帳每月免手續費：貴賓 5／白金 20／晶鑽 99／非凡頂級 99 次", "貴賓／白金／晶鑽／非凡頂級", "5／20／99／99 次／月"),
    "overseas_remittance": ("外匯匯入（電匯）每月免費 1／2／3／4 次；匯出（電匯）每年免費 1／2／3／4 次", "貴賓／白金／晶鑽／非凡頂級", None),
    "fund_fee": ("基金／海外股票網路下單手續費為牌告 3 折（各級相同）", "全級別", None),
    "fx_spread": ("換匯享網路銀行匯率（各級相同）", "全級別", None),
    "airport_transfer": ("尊榮機場接送每年 2／2／2／4 次；另有資產與信用卡條件", "貴賓／白金／晶鑽／非凡頂級", "每年 2–4 次"),
    "travel": ("高鐵商務艙升等每年 4／4／4／6 次；官網註明 2027/1/1 結束", "貴賓／白金／晶鑽／非凡頂級", None),
  }, "官方 VIP 頁：四級門檻與 9 項數字權益已核對；多數權益標示至 2026/12/31"),
  "805": (FEIB, {
    "qualify": ("個人往來金額：3 星 30 萬、4 星 100 萬、5 星 300 萬、6 星 1,000 萬、7 星 3,000 萬（含）以上", "3–7 星", None),
    "asset_recognition": ("存款、投資、保險、信用卡、房貸均加計往來金額", None, None),
    "avg_period": ("本月往來金額達門檻，次月生效（月升季降）", None, None),
    "family": ("家庭會員往來金額：5 星 600 萬、6 星 2,000 萬、7 星 6,000 萬（含）以上，全家同享", "5–7 星", None),
    "interbank_atm": ("ATM 跨行提款每月免費：3 星 5／4 星 5／5 星 15／6 星 30／7 星 98 次", "3–7 星", "5–98 次／月"),
    "interbank_transfer": ("自動化通路跨行轉帳每月免費：3 星 1／4 星 3／5 星 5／6 星 10／7 星 30 次", "3–7 星", "1–30 次／月"),
    "priority_counter": ("臨櫃指定交易每月免費：4 星 1／5 星 3／6 星 5／7 星 10 次；5 星以上分行業務優先辦理", "4–7 星", None),
  }, "官方星等權益頁：3–7 星門檻、家庭門檻與手續費次數已核對"),
  "807": (SINOPAC, {
    "qualify": ("永聚會員 300 萬以上；永富會員 1,000 萬以上；永傳會員 3,000 萬以上", "永聚／永富／永傳", None),
    "avg_period": ("往來資產規模於本行連續 2 個月達門檻", None, None),
    "interbank_atm": ("國內自動化通路跨行提款／轉帳合併每月免手續費：永聚 20／永富 50／永傳 100 次（當月 16 日至次月 15 日）", "永聚／永富／永傳", "20／50／100 次／月", SINOPAC_1),
    "interbank_transfer": ("跨行提款與轉帳合併計算：永聚 20／永富 50／永傳 100 次", "永聚／永富／永傳", "20／50／100 次／月", SINOPAC_1),
    "remittance": ("臨櫃國內匯款每月免手續費：永聚 3／永富 10／永傳 30 次", "永聚／永富／永傳", None, SINOPAC_1),
    "overseas_remittance": ("國外匯入無限次免手續費；國外匯出每年免手續費：永聚 3／永富 5／永傳 10 次", "永聚／永富／永傳", None, SINOPAC_1),
  }, "官方永聚／永富／永傳頁（2026 年權益）：門檻、2 個月計算與跨提跨轉、匯款次數已核對"),
  "810": (DBS, {
    "qualify": ("月均額總資產達新臺幣 300 萬元（含）或等值外幣以上；未達者每月收帳戶管理費 500 元", "豐盛理財", None),
    "asset_recognition": ("存款餘額＋投資現值（無參考價以名目本金）＋星展台灣有效保單累計已繳保費", None, None),
    "interbank_atm": ("持豐盛金融卡跨行提款每月不限次數免手續費", "豐盛理財", "不限次數"),
    "interbank_transfer": ("國內跨行轉帳各自動化通路合計每月 30 次免手續費", "豐盛理財", "30 次／月"),
    "airport_transfer": ("前 6 個月月底平均資產 600 萬每年 1 次、1,200 萬每年 2 次，最多 4 次，限本人", "豐盛理財", "每年最多 4 次"),
    "fx_spread": ("生日當月換匯最高減 7 分（前月資產須達 300 萬）", "豐盛理財", None),
  }, "官方權益頁：門檻、資產定義、跨提跨轉、機場接送已核對；權益期間 2026/1/1–12/31"),
  "812": (TAISHIN, {
    "qualify": ("往來資產總額連續三個月月平均：富裕 100 萬、尊爵 300 萬、千萬 1,000 萬、金鑽 3,000 萬元（含）以上，次月第二個工作日自動升級", "富裕／尊爵／千萬／金鑽", None),
    "asset_recognition": ("臺外幣存款、Richart 數位存款、基金、結構型商品、信託及保險費總額；按當月日曆天數計月平均", None, None),
    "maintain": ("連續六個月（不含生效當月）未達標，會員禮遇資格消失", None, None),
    "interbank_atm": ("跨行提款每月免手續費：富裕 15／尊爵 100／千萬 100／金鑽 100 次（不適用 Richart 帳戶）", "富裕／尊爵／千萬／金鑽", "15–100 次／月"),
    "interbank_transfer": ("跨行轉帳／存款／繳款合計每月免手續費：富裕 3／尊爵 5／千萬 30／金鑽 100 次", "富裕／尊爵／千萬／金鑽", "3–100 次／月"),
    "remittance": ("臨櫃現金／轉帳跨行匯款每月免手續費：富裕 3／尊爵 5／千萬 5 次／金鑽無限次，限 200 萬元內", "富裕／尊爵／千萬／金鑽", None),
    "fx_spread": ("網銀／行銀美元即期：富裕 ±0.02、尊爵 ±0.03、千萬與金鑽 ±0.04～成本價；雜幣（牌告－中價）×40%／50%", "富裕／尊爵／千萬／金鑽", None),
    "safe_box": ("保管箱年租金減免上限：富裕 1,000／尊爵 3,000／千萬 8,800／金鑽 16,800 元，以一箱為限", "富裕／尊爵／千萬／金鑽", None),
    "airport_transfer": ("金鑽年度禮二選一：國內機場接送 2 次或高鐵標準車廂票 2 張", "金鑽", "每年 2 次", TAISHIN_D),
    "family": ("家庭金鑽會員：主戶往來資產月均 1,000 萬元且整戶月均達 6,000 萬元（主戶與整戶皆須符合）", "家庭金鑽", None, TAISHIN_F),
  }, "官方富裕／尊爵／千萬／金鑽與家庭會員頁：四級門檻、手續費次數、匯率、保管箱與金鑽年度禮已核對；禮遇期間 2026/1/1–12/31"),
  "808": (ESUN_F, {
    "qualify": ("新富 300 萬、菁英 1,000 萬、登峰 3,000 萬元（含）以上月均往來資產，採邀請制；極致會員依其注意事項以 1 億元為降等界線", "新富／菁英／登峰／極致", None),
    "avg_period": ("月均＝當月每日往來資產餘額加總÷當月天數，須每月維持", None, None),
    "maintain": ("連續六個月未達門檻，次月起取消資格（依實際資產調整級別）", None, None),
    "asset_recognition": ("臺外幣存款、基金、海外 ETF／債券／股票、DCI、結構型商品、個人金錢信託、黃金存摺、附買回債券（以原始本金計）及要保人之有效保單已繳保費", None, None),
    "interbank_atm": ("跨行提款每月免費：新富 10／菁英 30／登峰 100／極致 100 次", "新富／菁英／登峰／極致", "10–100 次／月", ESUN_ALL),
    "interbank_transfer": ("跨行轉帳每月免費：新富 10／菁英 30／登峰 100／極致 100 次", "新富／菁英／登峰／極致", "10–100 次／月", ESUN_ALL),
    "overseas_remittance": ("匯出／匯入匯款等臨櫃優惠每月：新富 1／菁英 2／登峰 8／極致 13 筆", "新富／菁英／登峰／極致", None, ESUN_ALL),
    "family": ("極致會員之配偶或一親等直系親屬可加入極致家庭成員共享權益；菁英最多三個關係帳戶共享外匯與存款減免次數", None, None, ESUN_ALL),
  }, "官方新富／菁英／登峰／極致頁：門檻、月均計算、資產認列、跨提跨轉與匯款筆數已核對"),
  "007": (FIRST, {
    "qualify": ("往來期間 6 個月以上，且平均總往來資產、平均信託資產、近一年或近二年理財貢獻度符合其一；個人級別總往來資產門檻由第一理財戶 300 萬元起至璀璨理財戶 1 億元", "第一／菁英／尊榮／鑽石／璀璨", None),
    "asset_recognition": ("臺外幣活定存、投資組合、信託資產、附買回債券、黃金存摺及已簽個資同意書之保單餘額（已繳保費－已提領）", None, None),
    "family": ("家庭財管戶：精彩家庭 1,000 萬、樂活家庭 3,000 萬、逸品家庭 6,000 萬元總往來資產（或信託資產、理財貢獻度符合其一）", "精彩／樂活／逸品家庭", None),
    "interbank_atm": ("金融卡國內跨行提款每月免手續費 10～99 次，依級別而定（每一 ID 歸戶）", "依級別", "10–99 次／月"),
    "interbank_transfer": ("自動化設備跨行轉帳每月免手續費 10～99 次，依級別而定", "依級別", "10–99 次／月"),
    "airport_transfer": ("機場接送依級別每年 2～8 次（家庭戶為家庭共享）", "依級別", "每年 2–8 次"),
  }, "官方 2026 年財管貴賓權益一覽表（PDF）：門檻組合、資產定義、家庭戶門檻與次數區間已核對；PDF 表格欄位對應以區間呈現"),
  "009": (CHB, {
    "qualify": ("往來期間 6 個月以上，平均總往來資產或 RFM 評級：A1／A2 300 萬、VP 1,000 萬、SVP 3,000 萬元，並達理財業務參與度 100／1,500／3,500／6,000 點；HNW 為高資產客戶准入", "A1／A2／VP／SVP／HNW", None),
    "asset_recognition": ("臺外幣活存／定存、臺外幣金融商品投資組合（基金、外國債、境外 ETF、境外結構型、組合式商品、個人信託）及保險保單餘額", None, None),
    "interbank_atm": ("晶片金融卡國內跨行提款每月免手續費：A1 10／A2 30／VP 60／SVP 98 次，HNW 無限次", "A1／A2／VP／SVP／HNW", "10 次–無限次／月"),
    "interbank_transfer": ("自動化設備跨行轉帳每月免手續費：A1 10／A2 30／VP 60／SVP 98 次，HNW 無限次", "A1／A2／VP／SVP／HNW", "10 次–無限次／月"),
    "remittance": ("臺幣匯款（限存摺轉帳）每月免手續費：A1 2／A2 4／VP 10／SVP 20／HNW 30 次", "A1／A2／VP／SVP／HNW", None),
    "overseas_remittance": ("外匯匯出匯款：A2 每月 3 次每筆最高收 100 元；VP 4／SVP 5／HNW 10 次免手續費", "A2／VP／SVP／HNW", None),
  }, "官方 115 年財管貴賓專屬權益一覽表（適用 115/01/02–115/12/31）：五級門檻與手續費次數已核對"),
  "108": (SUNNY, {
    "qualify": ("每月往來資產總額：菁英 150 萬、尊爵 300 萬、黃金 500 萬、白金 1,000 萬、鑽石 3,000 萬、金鑽 5,000 萬元（含）以上", "菁英／尊爵／黃金／白金／鑽石／金鑽", None),
    "interbank_atm": ("跨行提款每月免手續費：菁英／尊爵／黃金 5 次，白金／鑽石 10 次，金鑽 20 次", "依級別", "5–20 次／月"),
    "interbank_transfer": ("轉帳每月免手續費：菁英／尊爵／黃金 5 次，白金／鑽石 10 次，金鑽 20 次", "依級別", "5–20 次／月"),
    "fx_spread": ("美元換匯讓分：菁英～黃金 3 分，白金～金鑽 3.5 分", "依級別", None),
    "fund_fee": ("生日當月臨櫃申購信託交易手續費 3 折（基金、海外債、國外股票與 ETF）", "全級別", None),
  }, "官方 2026 年度財富管理會員權益圖：六級門檻、跨提跨轉、換匯讓分已核對"),
  "004": (BOT, {
    "qualify": ("資產總額達財富管理貴賓客戶標準且留有手機或電子郵件者，於特定時點自動檢核，第三個營業日之次日起享優惠；手冊未列門檻金額", "財富管理貴賓客戶", None),
    "family": ("家庭理財戶須由理財專員經管貴賓客戶之主戶書面申請，經審核後自次日起生效", "家庭理財戶", None),
  }, "官方財富管理客戶權益手冊：資格檢核方式與家庭理財戶申請已核對；門檻金額與手續費次數手冊未列"),
  "054": (KTB_MERGE, {
    "maintain": ("2026/11/30 符合京城貴賓財富管理會員（月底資產 300 萬元以上）者，2027/1/1–4/15 享過渡權益；之後改依永豐尊榮理財會員制度", "原京城貴賓", None),
    "interbank_atm": ("過渡期國內 ATM 跨行提款＋轉帳合計 50 次免手續費（頁面同時寫每月與每週期，以官方說明為準）", "原京城貴賓", "50 次"),
  }, "官方合併 FAQ：京城貴賓過渡權益與 2027/4/15 後改用永豐制度已核對"),
  "826": (RAKUTEN, {
    "qualify": ("快樂會員方案五級：前月月底存款餘額 超級VIP 100 萬、VIP 50 萬、尊榮 5 萬、進階 1 千元（含）以上，或當月指定交易 30／10／5／1 次（擇優）；每月 1 號更新", "超級VIP／VIP／尊榮／進階／基礎", None),
    "interbank_transfer": ("網銀／APP 跨行轉出每月免費：超級VIP 20／VIP 15／尊榮 10／進階 5 次", "超級VIP／VIP／尊榮／進階", "5–20 次／月"),
    "interbank_atm": ("國內提款每月免費：超級VIP 20／VIP 10／尊榮 5／進階 5 次", "超級VIP／VIP／尊榮／進階", "5–20 次／月"),
    "overseas_remittance": ("日本 ATM 提款（單筆 2 萬日圓以上）每月免手續費：超級VIP 20／VIP 10／尊榮 10／進階 5 次", "超級VIP／VIP／尊榮／進階", None),
  }, "官方快樂會員方案頁：五級條件與每月免費次數已核對（純網銀，以存款餘額或交易次數定級）"),
  "053": (TCBB, {
    "interbank_atm": ("網銀／語音／ATM 跨行提款＋轉帳合併每月免手續費：仟萬尊爵 99／尊榮理財 20／貴賓理財 5 次", "仟萬尊爵／尊榮／貴賓", "5–99 次／月"),
    "interbank_transfer": ("跨行提款＋轉帳合併計算，每月 99／20／5 次免手續費（約定轉帳單筆 200 萬元內）", "仟萬尊爵／尊榮／貴賓", "5–99 次／月"),
    "fx_spread": ("美元結售／結購最高讓 3／2／1 分（臨櫃外幣現鈔每人限 2 萬美元）", "仟萬尊爵／尊榮／貴賓", None),
    "airport_transfer": ("仟萬尊爵：最近一年往來資產 1,000 萬元以上且貢獻度 20 萬元以上，接或送機每年 2 次", "仟萬尊爵", "每年 2 次"),
  }, "官方財富管理會員頁：三級跨提跨轉次數、美元讓分與機場接送條件已核對；各級資產門檻頁面未列"),
  "118": (BOP, {
    "qualify": ("往來總資產維持：鑽石理財 500 萬、尊榮理財 300 萬、貴賓理財 100 萬元（含）以上", "鑽石／尊榮／貴賓", None),
    "asset_recognition": ("臺外幣存款、信託資產、本行系統理財型保險保費總額", None, None),
    "interbank_transfer": ("國內跨行轉帳每月免手續費：貴賓 5／尊榮 10／鑽石 100 次（不含繳費稅）", "貴賓／尊榮／鑽石", "5–100 次／月"),
    "interbank_atm": ("國內跨行提款每月 30～100 次免手續費，依級別而定", "依級別", "30–100 次／月"),
  }, "官方財富管理客戶權益手冊：三級門檻、資產定義與跨行次數已核對"),
  "101": (TSTAR, {
    "qualify": ("往來資產：瑞享 30 萬、瑞豐 100 萬、瑞富 300 萬、瑞鑫 1,000 萬元以上", "瑞享／瑞豐／瑞富／瑞鑫", None),
    "interbank_atm": ("自動化跨提每人每月免手續費：瑞享 3／瑞豐 30／瑞富 50／瑞鑫 99 次", "瑞享／瑞豐／瑞富／瑞鑫", "3–99 次／月"),
    "interbank_transfer": ("自動化跨轉每人每月免手續費：瑞享 3／瑞豐 30／瑞富 50／瑞鑫 99 次", "瑞享／瑞豐／瑞富／瑞鑫", "3–99 次／月"),
    "overseas_remittance": ("國外匯款每人每月免手續費或匯出郵電費：瑞豐 1／瑞富 3／瑞鑫 5 次", "瑞豐／瑞富／瑞鑫", None),
  }, "官方 2026 VIP 客戶禮遇圖：四級門檻與跨提跨轉、匯款次數已核對"),
  "048": (OBANK, {
    "invite_private": ("財富無限卡限本行邀請之貴賓申辦，活動期間往來資產月平均 300 萬元以上經專屬理專申請", "財富無限卡", None),
    "card_fee": ("年費 5,000 元、首年免年費；前一年累積消費 40 萬元或扣年費前一月資產月均 200 萬元可免次年年費", "財富無限卡", None),
    "airport_transfer": ("機場接送最多 6 次（2026 年權益）", "財富無限卡", "最多 6 次"),
    "airport_lounge": ("全球機場貴賓室最多 4 次（2026 年權益）", "財富無限卡", "最多 4 次"),
  }, "官方財富無限卡頁：邀請資格、年費與機場權益已核對（屬卡片權益，非分級會員制度）"),
  "822": (CTBC, {
    "qualify": ("創富家 50 萬～未滿 300 萬；首富家 300 萬～未滿 1,500 萬；鼎富家 1,500 萬～未滿 3,000 萬；傳富家 3,000 萬以上；臻富家 1.5 億以上且經本行邀約", "創富／首富／鼎富／傳富／臻富", None),
    "avg_period": ("以最近 6 週每日最低餘額計算往來總額", None, None),
    "asset_recognition": ("入會前只計往來資產；成為會員後，往來總額＝往來資產＋（房貸餘額＋信貸餘額）×40%", None, None),
    "family": ("須為本行關係戶並經理專申請：首富家家庭 600 萬、鼎富家家庭 3,000 萬、傳富家家庭 6,000 萬、臻富家家庭 1.5 億（須含一位臻富家個人會員）", None, None),
    "invite_private": ("臻富家須經本行邀約成功；邀約方式頁面未說明", "臻富家", None),
    "interbank_atm": ("ATM 跨行提領每月免手續費：臻富／傳富／鼎富／首富 99 筆，創富 5 筆", "臻富／傳富／鼎富／首富／創富", "5–99 筆／月", CTBC_FEE),
    "interbank_transfer": ("櫃檯帳務服務（含自動化跨行轉帳）每月免手續費：臻富 99／傳富 66／鼎富 33／首富 22／創富 1 筆", "臻富／傳富／鼎富／首富／創富", "1–99 筆／月", CTBC_FEE),
    "overseas_remittance": ("首富家以上免收國外 ATM 提款手續費每筆 70 元（2024/1/20 起）；創富家無此減免", "首富家以上", None, CTBC_FEE),
  }, "官方常見問題：五級門檻、6 週最低餘額、貸款 40% 加計、家庭會員與手續費減免筆數已核對"),
  "081": (HSBC, {
    "qualify": ("卓越理財：月最低平均餘額 300 萬元以上，未達每月收 1,000 元；卓越尊尚：已為卓越理財客戶且往來資產達 3,000 萬元", "卓越理財／卓越尊尚", None),
    "asset_recognition": ("本行存款＋投資現值＋透過本行投保之壽險已繳保費", None, None),
    "priority_counter": ("電話銀行與臨櫃交易不限次數免手續費，家人共享", "卓越尊尚", None),
    "airport_transfer": ("尊尚每年 2 次海外前十大機場接送；卓越理財信用卡國內機場接送最多 36 次", "卓越尊尚", None),
    "card_fee": ("各卡別年費全免", "卓越尊尚", None),
    "mortgage": ("房貸開辦費減免", "卓越尊尚", None),
    "interbank_atm": ("卓越理財帳戶跨行提款／轉帳／他行 ATM 行內互轉合計每月 50 次內免手續費，第 51 次起收費", "卓越理財", "50 次／月", HSBC_FEE),
    "interbank_transfer": ("跨行提款與轉帳合併計算，每月 50 次內免手續費", "卓越理財", "50 次／月", HSBC_FEE),
  }, "官方卓越尊尚頁：門檻、資產定義、臨櫃、機場接送與收費標準之跨提跨轉次數已核對"),
  "103": (SKB, {
    "qualify": ("貴賓會員：近一個月往來總資產月平均餘額達 100 萬元以上", "貴賓會員", None),
    "asset_recognition": ("存款、理財投資及保險（依實繳保費），外幣依每日匯率換算新臺幣", None, None),
    "maintain": ("每月底檢視，連續 6 個月未達門檻次月初取消；重新達標次月第 5 個營業日生效", None, None),
    "interbank_atm": ("自動化設備跨轉＋跨提合計每月 10 次免手續費", "貴賓會員", "10 次／月"),
    "interbank_transfer": ("自動化設備跨轉＋跨提合計每月 10 次免手續費", "貴賓會員", "10 次／月"),
    "remittance": ("臨櫃臺幣跨行匯款每月 1 次免手續費（含匯費）", "貴賓會員", "1 次／月"),
    "fund_fee": ("生日當月國內外基金臨櫃單筆申購手續費 4 折", "貴賓會員", None),
  }, "官方貴賓會員頁：門檻、資產定義、維持條件與手續費次數已核對；更高級別門檻須洽理專"),
  "011": (SCSB, {
    "qualify": ("近三個月平均往來資產：優先理財 ≧100 萬、貴賓理財 ≧300 萬（近一年理財貢獻度＞0）；VVIP ≧3,000 萬且貢獻度 ≧30 萬", "優先／貴賓／VVIP", None),
    "asset_recognition": ("臺外幣近三個月活期平均餘額＋臺外幣定存＋信託本金＋黃金存摺本金＋保險＋組合式商品", None, None),
    "avg_period": ("月底符合資格，自次二個月 1 日起享一個月權益", None, None),
    "interbank_transfer": ("國內跨行轉帳匯款／自動化跨轉／跨提合計每月 5／10／20 次免手續費", "優先／貴賓／VVIP", "5／10／20 次／月"),
    "overseas_remittance": ("匯出電匯／票匯減免 100／200／300 元；匯入減免 100／100 元，VVIP 免手續費", "優先／貴賓／VVIP", None),
    "fx_spread": ("網銀／行銀換匯：美元 ±3.5 分、人民幣 ±0.6 分、日幣 ±0.08 分、港幣 ±0.6 分、歐元 ±4 分（各級相同）", "全級別", None),
    "safe_box": ("保管箱：優先依牌告、貴賓 9 折、VVIP 7 折（視分行設備）", "優先／貴賓／VVIP", None),
    "card_fee": ("指定信用卡 VVIP 免年費，其他級別依牌告", "VVIP", None),
  }, "官方貴賓權益頁三個分頁：門檻、資產定義、手續費與匯率已核對"),
  "816": (ENTIE, {
    "qualify": ("富級理財會員：總往來資產規模 10 萬（含）以上未滿 100 萬，次月起享權益；尊級與富貴傳家門檻頁面未列", "富級", None),
    "asset_recognition": ("近一個月月平均餘額加計保險費月底餘額，含存款、NCD 與指定投資商品", None, None),
    "interbank_atm": ("跨行提款每月：智富（AUM 50 萬以上）5 次、安富（AUM 10 萬以上）3 次", "智富／安富", None),
    "interbank_transfer": ("ATM／網銀／行銀跨行轉帳每月：智富 5 次、安富 3 次", "智富／安富", None),
  }, "官方富級頁：門檻與手續費表已核對；頁面表格以智富／安富標示，與富級名稱未對齊"),
  "809": (KGI, {
    "qualify": ("個人資產：菁英 100 萬、金采 300 萬、白金 1,000 萬、鑽石 3,000 萬、私人銀行 1 億以上", "菁英／金采／白金／鑽石／私人銀行", None),
  }, "官方財富管理頁：五級門檻已核對；資產計算方式與費用次數頁面未列"),
  "006": (TCB, {
    "qualify": ("白金貴賓戶 1,000 萬以上；貴賓戶 300 萬～未滿 1,000 萬；潛力貴賓戶未滿 300 萬但經評估具潛力", "白金貴賓／貴賓／潛力貴賓", None),
    "asset_recognition": ("臺外幣存款、信託資金、債票券、保險及其他指定商品", None, None),
  }, "官方權益手冊（113 年 2 月版）：門檻與資產範圍已核對；各級數字權益手冊未列"),
}

def main():
    d = json.loads(P.read_text())
    by = {(b["code"] or b["id"]): b for b in d["banks"]}
    total = 0
    for code, (src, fields, summary) in DATA.items():
        b = by[code]
        for k, spec in fields.items():
            value, tier, limit = spec[:3]
            assert k in b["fields"], (code, k)
            b["fields"][k] = {"value": value, "tier": tier, "limit": limit, "source": spec[3] if len(spec) > 3 else src, "checked": DAY, "verified": True}
        n = sum(1 for v in b["fields"].values() if v and v.get("verified"))
        total += len(fields)
        b["checked"] = DAY
        b["vip"]["source"] = src
        b["status_note"] = f"{n} 個欄位已逐項核對官方頁面；其餘欄位尚未查得"
        b["history"] = [h for h in b.get("history", []) if not (h.get("date") == DAY and h.get("change", "").startswith("逐項核對官方"))]
        b["history"].append({"date": DAY, "change": "逐項核對官方頁面：" + summary})
        for e in b.get("events", []):
            if code == "012" and e.get("type") == "effective":
                e["text"] = "官方公告：新版理財會員制度 2026/8/21 生效"
    # 已核對內容修正舊摘要
    by["805"]["vip"]["note"] = "2026-12-22 已核對官網星等權益；換匯、基金、房貸優惠幅度頁面未列"
    by["812"]["vip"]["program"] = "富裕會員 100 萬（其他級別尚未查得）"
    by["812"]["vip"]["note"] = "禮遇期間 2026/1/1–12/31；2027 年版尚未公告前以官網為準"
    by["017"]["vip"]["note"] = "多數權益標示至 2026/12/31；高鐵升等官網註明 2027/1/1 結束"
    by["810"]["vip"]["note"] = "權益期間 2026/1/1–12/31；較高級別（私人客戶）頁面未列"
    for b in d["banks"]:
        if b["group"] in ("外銀在臺分行", "陸銀在臺分行") and b["code"] not in NOTES and not any(v and v.get("verified") for v in b["fields"].values()):
            NOTES[b["code"] or b["id"]] = "外銀／陸銀在臺分行：官網為集團網站，未見臺灣個人貴賓分級方案；同集團個人理財請見其在臺子行（如星展、渣打、滙豐）"
    for code, note in NOTES.items():
        by[code]["vip"]["note"] = note
        by[code]["checked"] = DAY
        by[code]["history"] = [h for h in by[code].get("history", []) if not (h.get("date") == DAY and h.get("change", "").startswith("查核官方頁面"))]
        by[code]["history"].append({"date": DAY, "change": "查核官方頁面：" + note})
    by["807"]["fields"]["maintain"] = {"value": "各級權益效期 9 個月（不含生效當月）；以連續 2 個月平均資產定級", "tier": None, "limit": None, "source": KTB_MERGE, "checked": DAY, "verified": True}
    by["808"]["vip"]["program"] = "新富300／菁英1000／登峰3000萬／極致（邀請制）"
    by["812"]["vip"]["program"] = "富裕100／尊爵300／千萬1000／金鑽3000萬"
    by["812"]["vip"]["entry_wan"] = 100
    by["108"]["vip"]["program"] = "菁英150／尊爵300／黃金500／白金1000／鑽石3000／金鑽5000萬"
    by["108"]["vip"]["entry_wan"] = 150
    by["009"]["vip"]["program"] = "理財貴賓A1／A2 300萬、VP 1000萬、SVP 3000萬、高資產HNW"
    by["009"]["vip"]["entry_wan"] = 300
    PROGRAMS = {
        "006": ("白金貴賓戶1000萬／貴賓戶300萬／潛力貴賓戶", 300),
        "007": ("第一／菁英／尊榮／鑽石／璀璨理財戶（另有精彩／樂活／逸品家庭）", 300),
        "011": ("優先理財100萬／貴賓理財300萬／VVIP 3000萬", 100),
        "053": ("仟萬尊爵／尊榮理財／貴賓理財（各級資產門檻未公開）", None),
        "101": ("瑞享30萬／瑞豐100萬／瑞富300萬／瑞鑫1000萬", 30),
        "103": ("貴賓會員100萬（更高級別門檻須洽理專）", 100),
        "118": ("貴賓100萬／尊榮300萬／鑽石500萬", 100),
        "809": ("菁英100萬／金采300萬／白金1000萬／鑽石3000萬／私人銀行1億", 100),
        "816": ("富級10萬（尊級、富貴傳家門檻未公開）", 10),
        "826": ("快樂會員：基礎／進階／尊榮5萬／VIP 50萬／超級VIP 100萬", 5),
    }
    for code, (prog, entry) in PROGRAMS.items():
        by[code]["vip"]["program"] = prog
        if entry is not None:
            by[code]["vip"]["entry_wan"] = entry
    for b in d["banks"]:
        n = sum(1 for v in b["fields"].values() if v and v.get("verified"))
        if n:
            b["status_note"] = f"{n} 個欄位已逐項核對官方頁面；其餘欄位尚未查得"
    d["checked"] = DAY
    P.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
    print("寫入欄位", total, "家數", len(DATA))

if __name__ == "__main__":
    main()
