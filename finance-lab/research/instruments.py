"""Funding Instrument Registry（台灣 60 種資金工具研究資料庫）產生器。
執行：python3 research/instruments.py  →  寫出 src/data/instruments.json 與 src/data/financing_categories.json

原則：
- 只寫有公開依據的制度性事實（法條原文已於 2026-12-10 在全國法規資料庫逐條核對）；個別業者利率、成數、核准率一律不寫。
- 沒有可靠公開資料的欄位填「尚未查證」，網站會照樣顯示，不補造。
- 高風險警示類（high-risk）只做辨識與求助教育，status＝warning，網站不得列為資金來源。
"""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UNV = "尚未查證"
VERIFIED = "2026-12-10"

LAW = lambda p, n=None: f"https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode={p}" if n is None else f"https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode={p}&flno={n}"
SRC = {
    "civil": ("民法（全國法規資料庫）", LAW("B0000001")),
    "civil205": ("民法第 205 條（約定利率上限）", LAW("B0000001", "205")),
    "civil709": ("民法第 709 條之 1 至之 9（合會）", LAW("B0000001")),
    "civil389": ("民法第 389、390 條（分期付價買賣）", LAW("B0000001", "389")),
    "criminal344": ("刑法第 344 條（重利罪）", LAW("C0000001", "344")),
    "pawn": ("當舖業法", LAW("D0080075")),
    "bank": ("銀行法", LAW("G0380001")),
    "fcpa": ("金融消費者保護法", LAW("G0380226")),
    "ins120": ("保險法第 120 條（保單借款）", LAW("G0390002", "120")),
    "chattel": ("動產擔保交易法", LAW("G0380024")),
    "sec": ("證券交易法", LAW("G0400001")),
    "card": ("信用卡業務機構管理辦法", LAW("G0380055")),
    "debt": ("消費者債務清理條例", LAW("B0010042")),
    "cbc_re": ("中央銀行選擇性信用管制（2026-12-17 理監事會決議，2026-12-18 起實施）", "https://www.cbc.gov.tw/tw/cp-1123-197349-329fb-1.html"),
    "jcic": ("財團法人金融聯合徵信中心", "https://www.jcic.org.tw/"),
    "foi": ("財團法人金融消費評議中心", "https://www.foi.org.tw/"),
    "smeg": ("中小企業信用保證基金", "https://smeg.org.tw/"),
    "startup": ("經濟部中小及新創企業署｜新創圓夢網", "https://startup.sme.gov.tw/"),
    "fsc_lease2": ("金管會公告：第二階段融資租賃業者納入金保法（2026-02-24）", "https://www.fsc.gov.tw/ch/home.jsp?id=97&parentpath=0,2&mcustomize=multimessage_view.jsp&dataserno=202602240002&aplistdn=ou=noticelaw,ou=chlaw,ou=ap_root,o=fsc,c=tw&dtable=NoticeLaw"),
    "fsc_lease1": ("金管會新聞稿：第一階段融資租賃公司納入金保法（2025-06-26）", "https://www.feb.gov.tw/ch/home.jsp?id=53&parentpath=0&mcustomize=news_view.jsp&dataserno=202506260004&dtable=News"),
    "165": ("內政部警政署 165 全民防騙網", "https://165.npa.gov.tw/"),
    "laf": ("財團法人法律扶助基金會", "https://www.laf.org.tw/"),
    "mops": ("公開資訊觀測站", "https://mops.twse.com.tw/"),
}

CATS = [
    ("realestate", "不動產融資", "Real Estate Financing", "以房屋或土地設定抵押權的借款：首購、增貸、轉貸、理財型房貸、二順位與土地建築融資。", "realestate"),
    ("bank-credit", "銀行信用融資", "Bank Unsecured Credit", "不需擔保品、以信用與收入為基礎的借款：信貸、信用卡預借現金、循環信用與分期。", "banking"),
    ("securities", "股票與證券融資", "Securities-backed Financing", "以股票為擔保的借款與信用交易：維持率、追繳與強制處分是核心風險。", "stocks"),
    ("fund-bond", "基金與債券融資", "Fund & Bond Pledge", "以基金、債券、定存或金融資產組合為擔保的授信。", "bonds"),
    ("insurance", "保單融資", "Insurance Policy Financing", "以保單價值準備金借款、保費融資與自動墊繳：利息累積可能讓保單停效。", "insurance"),
    ("vehicle", "汽機車融資", "Auto & Motorcycle Financing", "銀行車貸、車商分期與原車融資：分清楚借貸、分期付款買賣與附條件買賣。", "business"),
    ("leasing", "融資租賃公司", "Leasing & Installment Companies", "非銀行的融資租賃、分期付款買賣與應收帳款收買業務，以及金保法分階段納管。", "business"),
    ("pawn", "當舖與動產典當", "Pawnshops", "依當舖業法以動產質當借款：年利率上限 30%、倉棧費上限 5%、滿當與流當。", "global"),
    ("private", "民間借貸與傳統合會", "Private Lending & Hui", "親友借款、民間抵押與台灣傳統標會：民法規範、利率上限與倒會風險。", "global"),
    ("business", "企業與政策融資", "Business & Policy Financing", "青創、鳳凰貸款、信保、週轉金、應收帳款承購、票據與貿易融資。", "business"),
    ("digital", "數位與新型融資", "Digital & New Financing", "P2P、先買後付、手機分期與數位資產擔保借貸：新型態的契約與風險。", "tech"),
    ("high-risk", "高風險借貸與法律教育", "High-risk Lending Alerts", "高利貸、地下錢莊、假貸款與假交易融資的辨識與求助管道。不是資金來源。", "policy"),
]

# 分類共同欄位（個別工具可覆寫）
BASE = {
    "realestate": dict(contract_type="消費借貸＋不動產抵押權設定", legal_status="合法（金融機構授信）", provider_type="銀行、信用合作社、農漁會信用部", regulator="金融監督管理委員會；中央銀行（選擇性信用管制）",
                       legal_basis=["銀行法", "民法第 860 條以下（抵押權）", "中央銀行對金融機構辦理不動產抵押貸款業務規定"], collateral_type="不動產（設定抵押權）",
                       interest_calculation="多為機動利率：指標利率＋加碼，按月計息", repayment_structure="本息平均攤還或本金平均攤還，可能有寬限期", fees="開辦費、鑑價費、設定規費、代書費等，依各機構規定",
                       apr_method="依金融機構揭露之總費用年百分率", credit_reporting="金融機構授信資料報送聯徵中心", early_repayment="依契約，綁約期內可能有提前清償違約金",
                       default_consequences="遲延利息、違約金、信用紀錄受損", collateral_enforcement="抵押權人可聲請法院拍賣抵押物", consumer_protection="適用金融消費者保護法",
                       complaint_channel="先向金融機構申訴；未獲妥處可向金融消費評議中心申請評議", risk_dimensions=["利率風險", "房價下跌", "收入中斷", "寬限期後月付跳升"],
                       official=["bank", "fcpa", "cbc_re"], calcs=["mortgage", "grace", "rate-stress"]),
    "bank-credit": dict(contract_type="消費借貸（無擔保）", legal_status="合法（金融機構授信）", provider_type="銀行、信用卡業務機構", regulator="金融監督管理委員會",
                        legal_basis=["銀行法", "信用卡業務機構管理辦法"], collateral_type="無（信用）", interest_calculation="多為固定或分段式利率，按日或按月計息",
                        repayment_structure="本息平均攤還；循環信用依最低應繳金額", fees="開辦費、帳戶管理費、預借現金手續費等，依各機構規定", apr_method="依規定揭露總費用年百分率",
                        credit_reporting="報送聯徵中心", early_repayment="依契約，可能有提前清償違約金", default_consequences="遲延利息、違約金、催收、信用紀錄受損",
                        collateral_enforcement="無擔保品；債權人可經法院取得執行名義後強制執行", consumer_protection="適用金融消費者保護法",
                        complaint_channel="金融機構申訴管道；金融消費評議中心", risk_dimensions=["高利率", "以債養債", "收入中斷"], official=["bank", "fcpa", "card", "jcic"], calcs=["loan-cost", "multi-debt"]),
    "securities": dict(contract_type="以有價證券為擔保之借貸或信用交易", legal_status="合法（銀行或證券商依規定辦理）", provider_type="銀行、證券商、證券金融事業", regulator="金融監督管理委員會",
                       legal_basis=["證券交易法", "銀行法"], collateral_type="上市櫃股票等有價證券", interest_calculation="按日計息，利率依機構訂定", repayment_structure="到期還本或隨時償還",
                       fees="手續費、設質費用等，依各機構規定", apr_method=UNV, credit_reporting="銀行授信報送聯徵中心；證券商部分" + UNV, early_repayment="多可隨時償還",
                       default_consequences="維持率低於門檻時追繳，未補足可被處分擔保品", collateral_enforcement="出借機構可賣出擔保證券", consumer_protection="適用金融消費者保護法",
                       complaint_channel="機構申訴管道；金融消費評議中心", risk_dimensions=["股價下跌", "追繳與斷頭", "集中持股", "流動性"], official=["sec", "fcpa"], calcs=["pledge", "leverage"]),
    "fund-bond": dict(contract_type="以金融資產為擔保之授信", legal_status="合法（金融機構授信）", provider_type="銀行", regulator="金融監督管理委員會", legal_basis=["銀行法"],
                      collateral_type="基金、債券、定期存款等金融資產（設定質權）", interest_calculation="按日或按月計息，利率依機構訂定", repayment_structure="到期還本或隨時償還",
                      fees="依各機構規定", apr_method=UNV, credit_reporting="報送聯徵中心", early_repayment="多可隨時償還", default_consequences="擔保價值不足時須補足，否則可被處分擔保品",
                      collateral_enforcement="銀行可贖回或處分擔保資產", consumer_protection="適用金融消費者保護法", complaint_channel="金融機構申訴管道；金融消費評議中心",
                      risk_dimensions=["市值下跌", "利率風險", "匯率風險（外幣資產）"], official=["bank", "fcpa"], calcs=["bond-stress", "pledge"]),
    "insurance": dict(contract_type="以保險契約為質之借款或保費相關安排", legal_status="合法（保險法）", provider_type="人壽保險公司", regulator="金融監督管理委員會保險局",
                      legal_basis=["保險法第 120 條"], collateral_type="保單價值準備金", interest_calculation="依保險公司公告利率計息", repayment_structure="可隨時部分或全部清償",
                      fees="依保險契約", apr_method=UNV, credit_reporting=UNV, early_repayment="可隨時清償", default_consequences="借款本息超過保單價值準備金時，保險契約效力可能停止（保險法第 120 條）",
                      collateral_enforcement="以保單價值準備金抵銷", consumer_protection="適用金融消費者保護法", complaint_channel="保險公司申訴管道；金融消費評議中心",
                      risk_dimensions=["利息滾入本金", "保單停效", "保障中斷"], official=["ins120", "fcpa"], calcs=["policy-loan"]),
    "vehicle": dict(contract_type="消費借貸＋動產抵押，或分期付款買賣／附條件買賣（依契約）", legal_status="合法（依提供者與契約類型）", provider_type="銀行、融資租賃公司、車商",
                    regulator="銀行：金管會；融資租賃公司：公司法人，部分業務依金管會公告適用金融消費者保護法", legal_basis=["動產擔保交易法", "民法第 389、390 條（分期付價買賣）"],
                    collateral_type="汽機車（動產抵押或保留所有權）", interest_calculation="常見平息或本息攤還；平息的實際年利率高於標示利率", repayment_structure="分期攤還",
                    fees="手續費、設定費、保險等", apr_method="納管的融資租賃業者須以年利率及總費用年百分率揭露", credit_reporting="銀行報送聯徵中心；其他業者" + UNV,
                    early_repayment="依契約；納管融資租賃公司不得拒絕提前清償", default_consequences="違約金、車輛取回、信用受損", collateral_enforcement="依動產擔保交易法取回或拍賣",
                    consumer_protection="銀行與已納管的融資租賃業者適用金融消費者保護法", complaint_channel="業者申訴管道；金融消費評議中心（已納管業者）；地方消保官",
                    risk_dimensions=["平息誤導", "車輛折舊", "超額融資"], official=["chattel", "civil389", "fcpa", "fsc_lease1"], calcs=["car-flat", "loan-cost"]),
    "leasing": dict(contract_type="融資性租賃、分期付款買賣、應收帳款收買或類似融資性質契約", legal_status="合法（公司法人；自然人業務分階段納入金保法）", provider_type="融資租賃公司",
                    regulator="公司登記：經濟部；以自然人為對象之業務：金管會依金保法第 3 條公告納管（分三階段）", legal_basis=["民法", "動產擔保交易法", "金融消費者保護法（已公告納管業者）"],
                    collateral_type="租賃物、分期標的或應收帳款", interest_calculation="以租金、分期款或價差呈現；應換算年利率比較", repayment_structure="分期付款或租金",
                    fees="依契約", apr_method="已納管業者對自然人須以年利率及總費用年百分率揭露", credit_reporting=UNV,
                    early_repayment="已納管業者不得拒絕提前清償，違約金計算方式須於契約明定", default_consequences="違約金、標的物取回",
                    collateral_enforcement="依契約與動產擔保交易法", consumer_protection="已公告納管之業者就自然人業務適用金融消費者保護法", complaint_channel="業者申訴管道；金融消費評議中心（已納管業者）",
                    risk_dimensions=["成本揭露不足", "超額融資", "契約類型誤解"], official=["fcpa", "fsc_lease1", "fsc_lease2", "chattel"], calcs=["equipment-lease", "car-flat"]),
    "pawn": dict(contract_type="質當（動產質權）", legal_status="合法（須取得許可的當舖業）", provider_type="當舖業（公司或商號，名稱須有「當舖」二字）", regulator="中央：內政部；地方：直轄市、縣（市）政府",
                 legal_basis=["當舖業法第 11、19、20、21、22 條"], collateral_type="動產（黃金、珠寶、名錶、3C、汽機車等）",
                 interest_calculation="以年率為準，最高不得超過 30%；一個月內以一個月計，逾月後最初 5 日不計、超過 5 日以半個月計、超過 15 日以一個月計",
                 repayment_structure="取贖時清償本金、利息與倉棧費", fees="除利息及倉棧費外不得收取其他費用；倉棧費最高不得超過收當金額 5%；不得預扣利息及費用",
                 apr_method="揭示年利率（第 11 條）", credit_reporting=UNV, early_repayment="可隨時取贖，利息依第 19 條計算",
                 default_consequences="滿當期限不得少於 3 個月；滿期後 5 日內仍得取贖或付息順延；屆期未取贖，質當物所有權移轉於當舖業",
                 collateral_enforcement="流當物得拍賣或陳列出售（第 22 條）", consumer_protection="當舖業法；消費者保護法", complaint_channel="地方主管機關；消費者服務中心或消保官",
                 risk_dimensions=["短期年化成本高", "流當失去物品", "物品估價偏低"], official=["pawn"], calcs=["pawn"]),
    "private": dict(contract_type="消費借貸或合會契約（民法）", legal_status="合法（民事契約），但受民法利率與巧取利益限制", provider_type="自然人或法人（非金融機構）", regulator="無專責主管機關，爭議由法院處理",
                    legal_basis=["民法第 205、206 條", "民法第 709 條之 1 至之 9（合會）"], collateral_type="無或不動產抵押（依約定）",
                    interest_calculation="依約定；約定利率超過週年 16% 者，超過部分之約定無效（民法第 205 條）", repayment_structure="依約定",
                    fees="債權人除約定利息外，不得以折扣或其他方法巧取利益（民法第 206 條）", apr_method="無法定揭露方式，須自行換算", credit_reporting="一般不報送聯徵中心",
                    early_repayment="依約定", default_consequences="債權人可起訴取得執行名義後強制執行", collateral_enforcement="有抵押權者可聲請拍賣抵押物",
                    consumer_protection="無金融消費者保護法適用；可尋求法律扶助", complaint_channel="法院；法律扶助基金會；遇暴力或詐騙撥 110、165",
                    risk_dimensions=["關係風險", "舉證困難", "利率爭議", "倒會"], official=["civil205", "civil709", "laf"], calcs=["private-loan", "hui"]),
    "business": dict(contract_type="企業授信（借款、保證、票據或應收帳款相關）", legal_status="合法（金融機構授信或政策性貸款）", provider_type="銀行；政策性貸款由承貸金融機構辦理",
                     regulator="金融監督管理委員會；政策貸款主辦機關依各專案", legal_basis=["銀行法", "各政策性貸款要點"], collateral_type="依案件：不動產、設備、應收帳款、信用保證",
                     interest_calculation="依授信條件；政策貸款依專案規定", repayment_structure="依授信條件", fees="手續費、信保手續費等，依各專案與機構",
                     apr_method=UNV, credit_reporting="企業與負責人授信資料報送聯徵中心", early_repayment="依契約", default_consequences="違約、加速到期、保證人負責",
                     collateral_enforcement="依擔保方式", consumer_protection="企業戶是否屬金融消費者保護法所稱金融消費者，依該法規定個案判斷（" + UNV + "）",
                     complaint_channel="金融機構；主辦機關", risk_dimensions=["營收波動", "負責人連帶保證", "續約風險"], official=["bank", "smeg", "startup", "jcic"], calcs=["loan-cost", "debt-maturity", "equipment-lease"]),
    "digital": dict(contract_type="依平台與契約而異（借貸、分期付款買賣、債權讓與等）", legal_status="依業務型態而定", provider_type="平台業者、融資租賃公司、電商或支付相關業者",
                    regulator=UNV, legal_basis=["民法", "消費者保護法"], collateral_type="依產品", interest_calculation="依契約；常以手續費或分期費呈現", repayment_structure="分期",
                    fees="依契約", apr_method=UNV, credit_reporting=UNV, early_repayment=UNV, default_consequences="違約金、催收、信用受損", collateral_enforcement="依契約",
                    consumer_protection="視提供者是否為已納管業者而定", complaint_channel="業者；消保官；已納管業者可向金融消費評議中心申訴", risk_dimensions=["費用不透明", "衝動消費", "多頭借貸"],
                    official=["civil", "fcpa"], calcs=["loan-cost", "car-flat"]),
    "high-risk": dict(contract_type="非法放貸、詐騙或以合法外觀掩飾之融資", legal_status="違法或高度風險", provider_type="不可作為資金來源", regulator="警察機關；檢察機關",
                      legal_basis=["刑法第 344 條（重利罪）、第 344 條之 1", "民法第 205、206 條"], collateral_type="—", interest_calculation="常以日息、週息、月息或預扣方式包裝，實際年化成本極高",
                      repayment_structure="—", fees="常有預扣「手續費」「保證金」「代辦費」", apr_method="—", credit_reporting="—", early_repayment="—",
                      default_consequences="暴力或恐嚇討債、個資外洩、帳戶被用於犯罪", collateral_enforcement="—", consumer_protection="刑事告訴；法律扶助；債務清理",
                      complaint_channel="110（緊急、暴力討債）、165 反詐騙專線、法律扶助基金會、消費者債務清理（法院）", risk_dimensions=["人身安全", "財產損失", "刑事責任（人頭帳戶）"],
                      official=["criminal344", "civil205", "165", "laf", "debt"], calcs=["private-loan"]),
}

# (id, 中文, 英文, 分類, 摘要, 覆寫欄位, 相關文章)
I = []
def add(iid, zh, en, cat, summary, arts=(), **ov):
    I.append((iid, zh, en, cat, summary, list(arts), ov))

# 不動產融資 8
add("first-home-mortgage", "首購房貸", "First-home Mortgage", "realestate", "名下無房者購買自住房屋的房貸；政府另有青年安心成家等專案，條件依各專案公告。", ["mortgage-basics"], eligibility="名下無自有住宅者等，依銀行與專案規定")
add("general-mortgage", "一般房貸", "Standard Mortgage", "realestate", "以購買的房屋設定抵押權取得的購屋貸款；名下已有房屋者受央行選擇性信用管制（寬限期、第 3 戶以上與高價住宅成數上限）。", ["mortgage-basics"], eligibility="依銀行授信審核；2026-12-18 起第 2 戶取消央行成數上限但仍無寬限期，第 3 戶以上與高價住宅最高 4 成且無寬限期（現行規定以本站央行政策頁為準）")
add("home-equity-top-up", "房屋增貸", "Home Equity Top-up", "realestate", "以既有房屋的增值空間再借款。資金用途、還款能力與鑑價結果決定額度。", ["home-equity-top-up"])
add("mortgage-refinance", "房貸轉貸", "Mortgage Refinance", "realestate", "把房貸移到另一家銀行，以取得不同利率或條件；需計算違約金與新的設定費用。", ["mortgage-refinance"], early_repayment="原貸款綁約期內轉出可能有違約金")
add("revolving-mortgage", "理財型房貸", "Revolving Home Equity Line", "realestate", "以房屋設定抵押的循環額度，動用才計息；利率通常高於一般房貸。", ["revolving-mortgage"], repayment_structure="循環動用，依動用金額與天數計息")
add("second-lien", "二順位抵押借款", "Second-lien Mortgage", "realestate", "在第一順位抵押權之後再設定抵押權借款；拍賣時第二順位排在後面受償，成本與風險通常較高。", [], provider_type="銀行、融資公司或民間（依個案）", consumer_protection="銀行適用金融消費者保護法；民間借貸無適用")
add("land-loan", "土地融資", "Land Loan", "realestate", "以土地為擔保或購地用途的借款；購地貸款受央行選擇性信用管制（最高 5 成、保留 1 成動工款、須檢附興建計畫）。", [], eligibility="依銀行授信；購地貸款須檢附具體興建計畫")
add("construction-loan", "建築融資", "Construction Loan", "realestate", "建商興建房屋期間的融資，常依工程進度分批撥款；餘屋貸款最高 4 成（選擇性信用管制，2026-12-18 起）。", [], provider_type="銀行（以建商等企業為主）", consumer_protection="企業授信；是否適用金融消費者保護法依個案判斷（" + UNV + "）")
# 銀行信用融資 5
add("personal-loan", "一般信貸", "Personal Loan", "bank-credit", "不需擔保品的個人借款，以收入、職業與信用紀錄決定額度與利率。", ["personal-credit-loan"])
add("payroll-loan", "薪轉信貸", "Payroll-linked Loan", "bank-credit", "薪資轉帳戶或往來戶申辦的信貸，銀行可直接看到收入紀錄。", ["personal-credit-loan", "tech-income-recognition"])
add("cash-advance", "信用卡預借現金", "Credit Card Cash Advance", "bank-credit", "用信用卡額度直接借現金，通常有手續費並從動用日起計息。", ["total-cost-of-borrowing"], provider_type="信用卡業務機構")
add("revolving-credit", "信用卡循環信用", "Revolving Credit", "bank-credit", "只繳最低應繳金額時，未繳部分以循環利率計息；是成本最高的銀行借款之一。", ["total-cost-of-borrowing"], provider_type="信用卡業務機構", repayment_structure="每期至少繳最低應繳金額")
add("card-installment", "信用卡分期", "Card Installment", "bank-credit", "把消費款分期繳，常以「0 利率」或「手續費」呈現；要換算總費用年百分率比較。", ["total-cost-of-borrowing"], provider_type="信用卡業務機構")
# 證券融資 4
add("bank-stock-pledge", "銀行股票質借", "Bank Stock-secured Loan", "securities", "把股票質押給銀行借款，依股價與成數決定額度，維持率不足須補繳。", ["stock-pledge"], provider_type="銀行", credit_reporting="報送聯徵中心")
add("broker-unrestricted-loan", "券商不限用途款項借貸", "Broker Unrestricted-purpose Lending", "securities", "向證券商以股票等擔保借款，資金用途不限；維持率與追繳規則依證券商規定。", ["stock-pledge", "margin-call-risk"], provider_type="證券商")
add("margin-trading", "信用交易融資（融資買股）", "Margin Trading", "securities", "向證券商或證券金融公司借錢買股票，買進的股票即為擔保；維持率不足會被追繳或處分。", ["margin-call-risk"], provider_type="證券商、證券金融事業", contract_type="信用交易（融資融券）")
add("major-shareholder-pledge", "大股東持股質押", "Insider Share Pledge", "securities", "公司董監事或大股東以持股質押借款；上市櫃公司依規定公告，投資人可在公開資訊觀測站查詢。", ["stock-pledge"], official=["sec", "mops"])
# 基金與債券融資 4
add("fund-pledge", "基金質押", "Fund-secured Loan", "fund-bond", "以基金設定質權向銀行借款，質押期間不得贖回。", ["fund-pledge"])
add("bond-pledge", "債券質押", "Bond-secured Loan", "fund-bond", "以債券市值乘成數取得額度；利率上升使債券價格下跌時可能需要補擔保。", ["bond-pledge"])
add("deposit-pledge", "定存質借", "Deposit-secured Loan", "fund-bond", "以定期存款設定質權借款，不必解約定存；利率通常以定存利率加碼。", [], collateral_type="定期存款", risk_dimensions=["利差成本"])
add("portfolio-lending", "金融資產組合擔保授信", "Portfolio-backed Lending", "fund-bond", "以多種金融資產組合為擔保的授信額度，常見於財富管理往來客戶；條件依各銀行。", [], eligibility=UNV)
# 保險 3
add("policy-loan", "保單借款", "Policy Loan", "insurance", "保險費付足一年以上，要保人得以保險契約為質向保險人借款（保險法第 120 條）。", ["policy-loan"], eligibility="保險費付足一年以上（保險法第 120 條）")
add("premium-financing", "保費融資", "Premium Financing", "insurance", "借錢繳保費（例如以房貸或信貸資金購買保單）。借款成本與保單報酬是兩件事，可能形成雙重風險。", ["policy-loan"], contract_type="借款＋保險契約（兩個獨立契約）", provider_type="銀行或其他放款人＋保險公司", legal_status="合法，但金管會對以借款購買保險之招攬行為有規範（細節" + UNV + "）", risk_dimensions=["利差倒掛", "解約損失", "雙重負債"])
add("automatic-premium-loan", "保費自動墊繳", "Automatic Premium Loan", "insurance", "保費到期未繳時，以保單價值準備金自動墊繳並計息；本息超過價值準備金時保單可能停效。", ["policy-loan"], contract_type="保險契約條款", eligibility="依保險契約是否約定自動墊繳")
# 汽機車 5
add("bank-new-car-loan", "銀行新車貸款", "Bank New-car Loan", "vehicle", "向銀行借款購買新車，車輛通常辦理動產抵押。", ["auto-loan"], provider_type="銀行", consumer_protection="適用金融消費者保護法")
add("used-car-loan", "中古車貸款", "Used-car Loan", "vehicle", "購買中古車的貸款；車齡與鑑價影響額度，常見由融資租賃公司以分期付款買賣方式辦理。", ["auto-loan"])
add("dealer-installment", "車商分期", "Dealer Installment", "vehicle", "在車商簽約分期，實際債權人可能是融資租賃公司；先確認契約當事人與總費用年百分率。", ["auto-loan"])
add("car-title-loan", "原車融資", "Car Title Financing", "vehicle", "以自己的車輛向業者取得資金，車子可能先賣後租回或設定動產抵押；契約類型與費用差異大。", ["auto-loan"], contract_type="動產抵押借款或售後租回（依契約）", risk_dimensions=["高成本", "車輛取回", "超額融資"])
add("motorcycle-loan", "機車融資", "Motorcycle Financing", "vehicle", "購買機車的分期付款，或以機車向業者取得資金；常以月付金呈現，要換算年利率。", ["auto-loan"])
# 融資租賃 5
add("equipment-financing", "設備融資", "Equipment Financing", "leasing", "企業以租賃或分期方式取得生產設備，保留現金於營運。", [], consumer_protection="企業戶；是否適用金融消費者保護法依個案判斷（" + UNV + "）")
add("finance-lease", "融資性租賃", "Finance Lease", "leasing", "出租人依承租人選定購入設備出租，租期內承租人負擔維修與風險，期末可能以名目價承購。", ["sme-loan"])
add("sale-leaseback", "售後租回", "Sale and Leaseback", "leasing", "把自己的資產賣給租賃公司再租回使用，以取得資金；實質上接近以資產擔保借款。", [], contract_type="買賣契約＋租賃契約", risk_dimensions=["失去所有權", "隱含利率高", "違約取回"])
add("commercial-vehicle-financing", "商用車融資", "Commercial Vehicle Financing", "leasing", "貨車、營業用車等以租賃或分期付款方式取得。", ["auto-loan"])
add("installment-sale", "分期付款買賣", "Installment Sale", "leasing", "買受人分期支付價金；民法第 389 條：遲付價額未達全部價金五分之一，出賣人不得請求支付全部價金。", ["auto-loan"], contract_type="分期付價買賣（民法第 389、390 條）／附條件買賣（動產擔保交易法第 26 條）")
# 當舖 5
add("pawn-gold", "黃金典當", "Gold Pawn", "pawn", "以黃金飾品或金條質當；估價通常參考金價並扣除工錢與耗損。", ["private-lending-pawnshop", "pawnshop-law"])
add("pawn-jewelry", "珠寶典當", "Jewelry Pawn", "pawn", "鑽石與寶石的估價差異大，鑑定證書會影響收當金額。", ["pawnshop-law"])
add("pawn-watch", "名錶典當", "Luxury Watch Pawn", "pawn", "名錶依品牌、型號、配件與保卡估價。", ["pawnshop-law"])
add("pawn-vehicle", "汽機車典當", "Vehicle Pawn", "pawn", "以汽機車質當，可能留車或不留車（依業者與契約）；需確認是否為合法當舖與契約內容。", ["pawnshop-law"], collateral_type="汽機車")
add("pawn-other", "其他動產典當", "Other Movable Pawn", "pawn", "3C、名牌包等動產；當舖業應登記持當人與收當物品資料，以防贓物（第 22 條）。", ["pawnshop-law"])
# 民間 5
add("family-loan", "親友借款", "Family & Friends Loan", "private", "最常見的民間借貸；建議書面約定金額、利率、還款期限，保留匯款紀錄。", ["private-lending-pawnshop"], collateral_type="通常無")
add("private-mortgage", "民間不動產抵押借款", "Private Real-estate Mortgage", "private", "向個人或民間業者以房屋設定抵押借款，常見高利率、預扣費用與短期還款；利率仍受民法第 205 條限制。", ["private-lending-pawnshop", "usury-and-illegal-lending"], collateral_type="不動產（設定抵押權）", risk_dimensions=["高成本", "預扣費用", "房屋被拍賣"])
add("private-unsecured", "民間無擔保借款", "Private Unsecured Loan", "private", "無擔保的民間借款；要特別留意是否為地下錢莊或詐騙。", ["usury-and-illegal-lending"])
add("hui-inner", "內標會", "Rotating Savings (Inner Bid)", "private", "未得標的活會會員每期繳「會款－標息」，已得標的死會會員繳全額會款（依會單約定）。", ["rotating-savings-hui"], contract_type="合會（民法第 709 條之 1）", calcs=["hui"])
add("hui-outer", "外標會", "Rotating Savings (Outer Bid)", "private", "活會會員繳全額會款，已得標的死會會員之後每期繳「會款＋標息」（依會單約定）。", ["rotating-savings-hui"], contract_type="合會（民法第 709 條之 1）", calcs=["hui"])
# 企業與政策 8
add("youth-startup-loan", "青年創業貸款", "Youth Startup Loan", "business", "經濟部中小及新創企業署主辦的政策性貸款，由承貸銀行審核。", ["youth-startup-loan", "career-to-startup-credit"], provider_type="承貸金融機構（政策貸款）")
add("phoenix-loan", "微型創業鳳凰貸款", "Phoenix Micro-startup Loan", "business", "勞動部推動的微型創業貸款，對象與條件依勞動部公告。", ["youth-startup-loan"], regulator="勞動部（主辦）；承貸金融機構", eligibility=UNV, official=["startup"])
add("credit-guarantee", "信保授信", "Credit-guaranteed Loan", "business", "銀行向中小企業信用保證基金申請保證，分擔授信風險；仍需銀行審核。", ["credit-guarantee-fund", "sme-loan"])
add("working-capital", "企業週轉金", "Working Capital Loan", "business", "支應日常營運資金缺口的短期授信，通常每年續約審查。", ["sme-loan"])
add("factoring", "應收帳款承購", "Factoring", "business", "把應收帳款賣給銀行或業者提前取得資金，分為有追索權與無追索權。", ["sme-loan"], contract_type="應收帳款讓與／承購")
add("bill-discounting", "票據貼現", "Bill Discounting", "business", "以未到期票據向金融機構提前兌現，扣除貼現息。", ["sme-loan"])
add("order-financing", "訂單融資", "Purchase-order Financing", "business", "以客戶訂單作為還款來源評估的授信，常見於履約前的備料資金。", ["sme-loan"], eligibility=UNV)
add("trade-finance", "貿易融資", "Trade Finance", "business", "信用狀、進出口押匯等支應國際貿易資金的授信。", ["sme-loan"])
# 新型 4
add("p2p-lending", "P2P 借貸", "Peer-to-peer Lending", "digital", "透過平台媒合出借人與借款人；平台不是銀行，出借人沒有存款保險。", [], legal_status="台灣無 P2P 專法（" + UNV + "）", risk_dimensions=["平台倒閉", "違約率", "資訊不對稱"])
add("bnpl", "先買後付", "Buy Now Pay Later", "digital", "消費時先取得商品、之後分期或延後付款；常由融資租賃公司以分期付款買賣辦理，部分業者已依公告適用金保法。", [], official=["fcpa", "fsc_lease2"])
add("phone-installment", "手機分期", "Phone Installment", "digital", "以分期付款買賣方式購買手機；要注意是否被包裝成借錢（拿手機換現金）。", [], risk_dimensions=["假交易融資", "高成本"])
add("crypto-backed-loan", "數位資產擔保借貸", "Crypto-backed Loan", "digital", "以加密資產為擔保借款；價格波動劇烈、平台風險高，且非台灣金融機構業務（" + UNV + "）。", [], collateral_type="虛擬資產", risk_dimensions=["價格劇烈波動", "強制清算", "平台風險"])
# 高風險警示 4
add("loan-shark", "高利貸", "Usurious Lending", "high-risk", "約定利率超過民法上限只是民事無效；乘人急迫取得顯不相當的重利，才可能構成刑法重利罪。不得以單一利率數字直接判定犯罪。", ["usury-and-illegal-lending"])
add("underground-lender", "地下錢莊", "Illegal Lenders", "high-risk", "未經許可、以高利與暴力或恐嚇討債的放貸者。遇到暴力討債請撥 110。", ["usury-and-illegal-lending"])
add("fake-loan", "假貸款（貸款詐騙）", "Loan Scams", "high-risk", "以「免審核」「保證過件」為餌，要求先付保證金、代辦費，或騙取帳戶與證件。合法金融機構不會要求先匯款。", ["fraud-detection", "usury-and-illegal-lending"])
add("fake-transaction-financing", "假交易融資", "Fake-transaction Financing", "high-risk", "要你分期買手機或商品再低價賣回換現金，實際承擔高額分期債務；也可能涉及詐欺。", ["usury-and-illegal-lending"])


def build():
    cats = {c[0]: c for c in CATS}
    out = []
    for iid, zh, en, cat, summary, arts, ov in I:
        b = {k: v for k, v in BASE[cat].items() if k not in ("official", "calcs")}
        rec = {"instrument_id": iid, "name_zh_tw": zh, "name_en": en, "category": cat, "summary": summary, **b,
               "eligibility": "依各機構授信規定（" + UNV + "）"}
        off = ov.pop("official", BASE[cat]["official"])
        calcs = ov.pop("calcs", BASE[cat]["calcs"])
        rec.update(ov)
        rec["example_cashflows"] = f"請用相關試算器輸入你的條件：{', '.join(calcs)}"
        rec["related_articles"] = arts
        rec["related_calculators"] = calcs
        rec["official_source_urls"] = [{"name": SRC[k][0], "url": SRC[k][1]} for k in off]
        rec["verified_at"] = VERIFIED
        rec["review_status"] = "warning-only" if cat == "high-risk" else "draft-verified"   # 制度事實已核對法源，尚待真人專業審閱
        rec["revision_history"] = [{"date": VERIFIED, "note": "V6.0 建立；法條原文於全國法規資料庫逐條核對"}]
        rec["is_funding_source"] = cat != "high-risk"
        out.append(rec)
    assert len(out) == 60, len(out)
    ids = [r["instrument_id"] for r in out]
    assert len(set(ids)) == 60
    counts = {c[0]: sum(1 for r in out if r["category"] == c[0]) for c in CATS}
    (ROOT / "src/data/instruments.json").write_text(json.dumps({"verified_at": VERIFIED, "unverified_label": UNV, "items": out}, ensure_ascii=False, indent=1), "utf-8")
    (ROOT / "src/data/financing_categories.json").write_text(json.dumps([{"id": c[0], "name": c[1], "en": c[2], "desc": c[3], "theme": c[4], "count": counts[c[0]]} for c in CATS], ensure_ascii=False, indent=1), "utf-8")
    return counts


if __name__ == "__main__":
    print(build())
