"""研究代理人 36：共享工作室、自助寄物櫃、自動咖啡機、共享行動電源場域、換電站場地、燈光設備出租。2026-12-20 查證。"""
from global_cases import C, M
D = '2026-12-20'

SOURCES = {
 'a36-spacemarket-menkashi': dict(t='Space Market：自由美髮師座位分租（面貸し）指南（2026/03/10）', u='https://www.spacemarket.com/magazine/?p=19813', g='C',
     note='時間制每小時約 1,500~2,000 日圓；抽成制付給店家營業額 30%~50%；包月約 5 萬~15 萬日圓，依地點而異；提醒確認該處是否已向保健所登記為美容所；場地平台自己整理的行情，沒有統計方法與出租率'),
 'a36-gcr-robot-barista': dict(t='Global Coffee Report：Rise of the robot barista（2025/08/13）', u='https://www.gcrmag.com/rise-of-the-robot-barista', g='B',
     note='新加坡 Crown Digital 的機器人咖啡亭 Ella：一台約 10 萬美元，早期約 20 萬美元；創辦人估每天 400~500 杯、6~8 個月回本；一處醫院據點凌晨 12 點到早上 9 點約 300 杯；沒有寫台數、單價、營收與淨利'),
 'a36-hygglo-600d': dict(t='Hygglo（英國）：個人出租 Aputure 600d 刊登頁', u='https://hygglo.com/uk/i/a67-aputure-600d', g='C',
     note='新堡的個人器材主開價每天 145 英鎊；平台稱影視攝影器材有保險、損壞免自負額；7 天前免費取消，之後到 3 天前退一半；該品項 1 則評價；沒有列器材重置價、平台費與出租次數'),
}

CASES = [
 C(case_id='a36-jp-menkashi-rates', entry_id='shared-studio', case_name='日本美髮座位分租：每小時 1,500~2,000 日圓，或包月 5 萬~15 萬日圓', country='JP', operator_name='Space Market（場地平台整理）', operator_type='場地媒合平台',
   business_model='美髮店或共享沙龍把座位按小時、包月或抽營業額的方式租給自由美髮師', asset_type='美髮座位與共享沙龍', reporting_period='2026-03-10 文章', original_currency='JPY', source_date='2026-03-10',
   source_type='平台整理的行情', evidence_type='G', source='a36-spacemarket-menkashi', metrics=[], accessed_at=D,
   calculation_method='直接採用文章列出的價格區間。包月 5 萬日圓除以時租 1,500~2,000 日圓，約等於 25~33 小時（本站換算）。',
   case_limitations='是行情區間，沒有統計方法，也沒有出租率、房租、裝修成本與淨利，無法計算報酬率。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='三種收費方式可以參考，日圓價格不能直接套用。日本要確認美容所登記，台灣要另查建物用途與地方衛生規定。'),
 C(case_id='a36-sg-ella-robot-barista', entry_id='automated-coffee-kiosk', case_name='新加坡 Ella 機器人咖啡亭：一台約 10 萬美元，業者估 6~8 個月回本', country='SG', operator_name='Crown Digital', operator_type='設備商兼營運商',
   business_model='以機器手臂與自動咖啡機組成無人咖啡亭，設在人流多的據點賣現煮咖啡', asset_type='機器人咖啡亭', reporting_period='2025-08-13 報導', original_currency='USD', source_date='2025-08-13',
   acquisition_cost=100_000, source_type='產業媒體訪談', evidence_type='F', source='a36-gcr-robot-barista', metrics=[], accessed_at=D,
   calculation_method='造價、杯數與回本期都是創辦人說法，不換算成報酬率。反推：10 萬美元要在 8 個月、每天 400 杯回本，每杯須淨賺約 1.04 美元（每月以 30 天計，本站計算）。',
   case_limitations='每天 400~500 杯是估計值。報導只提到一處醫院據點凌晨 12 點到早上 9 點約 300 杯，沒有營收、場地費、維修費與淨利，也沒有揭露台數。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='台灣報導的咖啡販賣機加盟價為 42 萬元，與機器人咖啡亭是不同等級的設備。台灣超商咖啡密集，不能假設有同樣杯數。'),
 C(case_id='a36-gb-hygglo-600d', entry_id='lighting-rental', case_name='英國 Hygglo：個人出租一盞 600d 攝影燈，每天開價 145 英鎊', country='GB', city='新堡', operator_name='Hygglo 平台上的個人器材主', operator_type='個人', asset_count='單一品項',
   business_model='個人把攝影燈放上出租平台，由平台處理預訂並提供損壞保障', asset_type='Aputure 600d LED 攝影燈', reporting_period='2026-12 查閱頁面', original_currency='GBP',
   source_type='公開租賃開價', evidence_type='G', source='a36-hygglo-600d', metrics=[], accessed_at=D,
   calculation_method='直接採用刊登頁的每日開價，沒有推算月收入。',
   case_limitations='只有開價與 1 則評價，沒有出租次數、平台費、器材購入價與淨利，不能當作收入證明。',
   taiwan_applicability='可研究移植，仍需驗證', taiwan_notes='英國平台提供損壞保障。目前沒有查到台灣同類平台的公開保障條款，個人出租要自己約定押金與賠償。'),
]

_P = '沿用站內既有紀錄：'
SEARCH_LOG = {
 'shared-studio': dict(markets=['JP', 'TW', 'US'], queries=['美業共享空間 共享沙龍 台灣 美髮 美甲 座位出租 抽成 月租 設計師 進駐 報導 2026', 'シェアサロン 市場 店舗数 面貸し 美容師 フリーランス 利用料 稼働率 2026 GO TODAY SHAiRE SALON OR サロウィン'], date=D, found=True, note='本次讀到日本的分租行情與連鎖店數、台北萬華一則廣告。WWD Japan 與 KEPPLE 兩頁未獲授權開啟，沒有讀取。出租率與開店投資未查到。' + _P + '美國 Sola Salons。'),
 'self-service-lockers': dict(markets=['JP', 'TW'], queries=['コインロッカー 市場 設置台数 アルファロッカー OR グローリー OR フジコインロッカー 売上 設置場所 手数料 スマートロッカー 鉄道 2026', '智慧置物櫃 車站 行李寄物 業者 收多易 OR 遠通 OR 愛寄物 台鐵 捷運 置物櫃 數量 收費 2026 新聞'], date=D, found=True, note='日本讀到岡村設備型錄，沒有價格；產業規模只出現付費市調報告標題，未採用。台灣讀到各站價格的第三方整理，沒有業者營收、家數與專門法規。日本栃木市契約案例為既有紀錄。'),
 'automated-coffee-kiosk': dict(markets=['SG', 'TW'], queries=['robotic OR automated coffee kiosk machines company annual results number of machines cups per day revenue per machine 2025 Ratio OR Crown Digital OR Jura OR "Costa Express" OR Briggo OR Monty Cafe'], date=D, found=True, note='本次讀到新加坡 Ella 的業者說法。英國自動咖啡報告頁沒有公開數字，未列入市場。' + _P + '台灣加盟價報導。'),
 'power-bank-kiosk-host': dict(markets=['JP', 'TW', 'CN'], queries=['INFORICH ChargeSPOT 2026年12月期 第3四半期 決算 設置台数 台湾 レンタル回数 設置パートナー 店舗 手数料'], date=D, found=True, note='本次讀到日本 2025 年第二季說明會紀錄與 2026 年 11 月發表會報導，含台灣調價資訊；兩者都沒有店家分潤。公司 2026 年 6 月下市。' + _P + '中國怪獸充電與台灣合作模式報導。'),
 'battery-swap-site-lease': dict(markets=['TW', 'CN'], queries=['Gogoro 2026 third quarter results energy service revenue battery swapping stations GoStation number subscribers', 'battery swapping station partner host rent per month space India Battery Smart OR "Sun Mobility" OR Indofast swap station partner earnings commission 2026'], date=D, found=True, note='本次讀到 Gogoro 第三季財報，以及印度 Indofast 加盟計畫（站內市場代碼沒有印度，所以只寫在研究頁事實）。場地租金仍未揭露。' + _P + '中國蔚來與保利物業。'),
 'lighting-rental': dict(markets=['GB', 'TW', 'US', 'CA'], queries=['撮影 照明機材 レンタル 料金表 Aputure 600d 1日 補償 破損 免責 長期割引 レンタル会社'], date=D, found=True, note='以日文查詢，日本結果沒有讀到本文，未列入；本次讀到英國 Hygglo 刊登頁。' + _P + '台灣、美國、加拿大。'),
}
