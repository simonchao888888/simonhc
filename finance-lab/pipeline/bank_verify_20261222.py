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

# code -> (source, {field: (value, tier, limit)}, summary)
DATA = {
  "012": (FUBON, {
    "qualify": ("穩富會員 300 萬（含）～1,000 萬；智富會員 1,000 萬～3,000 萬；恆富會員 3,000 萬（含）以上", "穩富／智富／恆富", None),
    "avg_period": ("每月底檢核：最近連續 6 週「個人往來資產總額」每日餘額皆達門檻，次月起成為會員", None, None),
    "maintain": ("每年依前一年度日平均餘額複核，達標者可續享該級一年", None, None),
    "asset_recognition": ("臺外幣存款、國內外基金、結構型／組合式商品、債券附買回、海外股票／ETF、海外債、個人金錢信託、本行銷售且本人為要保人之保險、黃金存摺、奈米投等；投資以投入本金計", None, None),
    "family": ("申請人須已是理財會員；家庭往來資產合計 穩富家庭 600 萬／智富家庭 2,000 萬／恆富家庭 6,000 萬，以連續 6 週每日最低餘額計，至少 2 人", "穩富家庭／智富家庭／恆富家庭", None),
  }, "官方公告 2026/7/7，2026/8/21 生效：門檻、6 週計算、資產認列、家庭會員已核對；個別手續費優惠次數公告未列"),
  "013": (CATHAY, {
    "qualify": ("黃金 VIP 300 萬～未滿 1,000 萬；白金 VIP 1,000 萬～未滿 3,000 萬；鑽石 VIP 3,000 萬以上", "黃金／白金／鑽石", None),
    "avg_period": ("以近三個月平均往來資產認定；等級有效一年，自次月 6 日起算；每月優惠次數於 6 日重置、不可遞延", None, None),
    "maintain": ("到期前三個月平均資產仍達該級門檻者續等", None, None),
    "asset_recognition": ("存款、基金、債券、ETF、結構型商品、個人信託、其他投資及透過本行投保之保險；基金債券等以原始本金計；新臺幣債券自營買賣不計", None, None),
  }, "官方 VIP 頁：門檻、三個月平均、資產認列已核對；手續費次數在權益手冊，尚未逐項核對"),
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
  }, "官方 VIP 頁：門檻與連續 2 個月計算已核對；各級手續費數字頁面未列"),
  "810": (DBS, {
    "qualify": ("月均額總資產達新臺幣 300 萬元（含）或等值外幣以上；未達者每月收帳戶管理費 500 元", "豐盛理財", None),
    "asset_recognition": ("存款餘額＋投資現值（無參考價以名目本金）＋星展台灣有效保單累計已繳保費", None, None),
    "interbank_atm": ("持豐盛金融卡跨行提款每月不限次數免手續費", "豐盛理財", "不限次數"),
    "interbank_transfer": ("國內跨行轉帳各自動化通路合計每月 30 次免手續費", "豐盛理財", "30 次／月"),
    "airport_transfer": ("前 6 個月月底平均資產 600 萬每年 1 次、1,200 萬每年 2 次，最多 4 次，限本人", "豐盛理財", "每年最多 4 次"),
    "fx_spread": ("生日當月換匯最高減 7 分（前月資產須達 300 萬）", "豐盛理財", None),
  }, "官方權益頁：門檻、資產定義、跨提跨轉、機場接送已核對；權益期間 2026/1/1–12/31"),
  "812": (TAISHIN, {
    "qualify": ("富裕會員：往來資產總額連續三個月月平均皆達 100 萬元（含）以上，次月第二個工作日自動升級", "富裕會員", None),
    "asset_recognition": ("臺外幣存款、Richart 數位存款、基金、結構型商品、信託及保險費總額；按當月日曆天數計月平均", None, None),
    "maintain": ("連續六個月（不含生效當月）未達標，會員禮遇資格消失", None, None),
    "interbank_atm": ("跨行提款每月 15 次免手續費（不適用 Richart 帳戶）", "富裕會員", "15 次／月"),
    "interbank_transfer": ("跨行轉帳／存款／繳款合計每月 3 次免手續費", "富裕會員", "3 次／月"),
    "remittance": ("臨櫃現金／轉帳跨行匯款每月 3 次免手續費，限 200 萬元內", "富裕會員", "3 次／月"),
    "fx_spread": ("網銀／行銀牌告優惠：美元即期 ±0.02～成本價、美元現鈔 ±0.06；雜幣（牌告－中價）×40%", "富裕會員", None),
    "safe_box": ("保管箱年租金減免上限 1,000 元，以一箱為限", "富裕會員", "1,000 元／年"),
  }, "官方富裕會員頁：門檻、資產定義、手續費次數、匯率與保管箱已核對；禮遇期間 2026/1/1–12/31；其他級別尚未查得"),
  "822": (CTBC, {
    "qualify": ("創富家 50 萬～未滿 300 萬；首富家 300 萬～未滿 1,500 萬；鼎富家 1,500 萬～未滿 3,000 萬；傳富家 3,000 萬以上；臻富家 1.5 億以上且經本行邀約", "創富／首富／鼎富／傳富／臻富", None),
    "avg_period": ("以最近 6 週每日最低餘額計算往來總額", None, None),
    "asset_recognition": ("入會前只計往來資產；成為會員後，往來總額＝往來資產＋（房貸餘額＋信貸餘額）×40%", None, None),
    "family": ("須為本行關係戶並經理專申請：首富家家庭 600 萬、鼎富家家庭 3,000 萬、傳富家家庭 6,000 萬、臻富家家庭 1.5 億（須含一位臻富家個人會員）", None, None),
    "invite_private": ("臻富家須經本行邀約成功；邀約方式頁面未說明", "臻富家", None),
  }, "官方常見問題：五級門檻、6 週最低餘額、貸款 40% 加計、家庭會員已核對；費用權益頁面未列"),
  "081": (HSBC, {
    "qualify": ("卓越理財：月最低平均餘額 300 萬元以上，未達每月收 1,000 元；卓越尊尚：已為卓越理財客戶且往來資產達 3,000 萬元", "卓越理財／卓越尊尚", None),
    "asset_recognition": ("本行存款＋投資現值＋透過本行投保之壽險已繳保費", None, None),
    "priority_counter": ("電話銀行與臨櫃交易不限次數免手續費，家人共享", "卓越尊尚", None),
    "airport_transfer": ("尊尚每年 2 次海外前十大機場接送；卓越理財信用卡國內機場接送最多 36 次", "卓越尊尚", None),
    "card_fee": ("各卡別年費全免", "卓越尊尚", None),
    "mortgage": ("房貸開辦費減免", "卓越尊尚", None),
  }, "官方卓越尊尚頁：門檻、資產定義、臨櫃與機場接送已核對；ATM 次數頁面未列"),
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
    by = {b["code"]: b for b in d["banks"]}
    total = 0
    for code, (src, fields, summary) in DATA.items():
        b = by[code]
        for k, (value, tier, limit) in fields.items():
            assert k in b["fields"], (code, k)
            b["fields"][k] = {"value": value, "tier": tier, "limit": limit, "source": src, "checked": DAY, "verified": True}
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
    d["checked"] = DAY
    P.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
    print("寫入欄位", total, "家數", len(DATA))

if __name__ == "__main__":
    main()
