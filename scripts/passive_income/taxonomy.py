"""V4：20 大收入分類、收入本質、研究狀態、同義詞與候選研究模式。

候選模式是「研究種子清單」，不是已查證研究。欄位代碼：
  nature  收入本質：inv 投資收益｜rent 租賃/使用權收入｜op 營運利潤｜fin 融資現金流｜sale 資產出售/提領｜prin 本金返還｜inst 退休及制度給付
  tw      台灣可行性（初判，需逐項查證）：Y 一般自然人可參與｜C 通常需公司、特許或專業資格｜L 法規受限或尚無明確合法途徑｜? 待查證
  lic     是否需要執照／登記：0 一般不需要｜1 需要（營業登記、特許或證照）｜? 待查證
初判只用於篩選與排序研究優先度，正式研究頁會逐項附來源；無把握者一律標 ?。
"""

GROUPS = {
    'A': ('金融資產', 'Financial assets'),
    'B': ('不動產及空間', 'Real estate & space'),
    'C': ('動產及設備租賃', 'Movable assets & equipment'),
    'D': ('實體營運及能源', 'Operations & energy'),
    'E': ('數位與商業權利', 'Digital & rights'),
}

NATURES = {
    'inv': ('投資收益', '利息、股利、配息等資產本身產生的收益'),
    'rent': ('租賃/使用權收入', '把資產或權利的使用權交給他人而收取的租金、權利金、借券費'),
    'op': ('營運利潤', '需要經營、獲客、維護才能產生的事業利潤'),
    'fin': ('融資現金流', '借來的錢。會增加負債與利息，不是收入'),
    'sale': ('資產出售/提領', '賣掉部分資產換現金，例如 4% 提領'),
    'prin': ('本金返還', '拿回自己投入的本金，不是獲利'),
    'inst': ('退休及制度給付', '勞保、勞退、年金等制度性給付'),
}
RANKED_NATURES = ['inv', 'rent', 'op']  # 只有這三類可進正式排行，且分開排

STATUSES = ['待研究', '研究中', '資料不足', '待法規確認', '待人工審核', '已查證', '已公開', '已過期']

TW = {'Y': '一般自然人可參與', 'C': '通常需公司或特許', 'L': '法規受限', '?': '待查證'}
LIC = {'0': '一般不需執照', '1': '需登記／執照／許可', '?': '待查證'}

# (id, group, 中文, 英文, 說明, 封面主色)
CATS20 = [
    ('deposits', 'A', '銀行存款與貨幣市場', 'Deposits & money market', '本金波動最小的現金停泊處，收益幾乎等於利率。', '#2C6E9B'),
    ('equities', 'A', '股票與基金', 'Stocks & funds', '靠企業獲利分配股利；配息不等於總報酬。', '#1F5A7A'),
    ('fixed-income', 'A', '債券與固定收益', 'Bonds & fixed income', '收票息，但利率變動會讓價格上下波動。', '#3B6F8F'),
    ('lending', 'A', '金融資產使用權與信用收入', 'Securities lending & credit', '出借股票或資金收取費用與利息，承擔對手違約風險。', '#24506B'),
    ('residential', 'B', '住宅租賃', 'Residential rental', '最常見的收租模式；新竹多數地段租金淨收益低於定存。', '#2F7A5B'),
    ('commercial', 'B', '商業及工業不動產', 'Commercial & industrial', '店面、商辦、廠房：租金較高但空置期長、門檻高。', '#3C6E4F'),
    ('land-space', 'B', '土地與特殊空間', 'Land & special space', '車位、空地、屋頂基地台、廣告牆等「不是房子」的空間。', '#4F7A3A'),
    ('space-ops', 'B', '空間營運及不動產證券化', 'Space operations & REITs', '包租、迷你倉、REITs：不必擁有整棟也能參與不動產現金流。', '#2E6B62'),
    ('vehicles', 'C', '交通工具', 'Vehicles & vessels', '汽機車、露營車、遊艇、貨櫃：多數需要特許與高額保險。', '#8A5A2B'),
    ('industrial', 'C', '工業與工程設備', 'Industrial equipment', '挖土機、堆高機、發電機：利用率決定一切。', '#7A4E2A'),
    ('pro-gear', 'C', '專業設備', 'Professional gear', '相機、無人機、GPU 伺服器：折舊快、需求集中在專業客群。', '#946A3A'),
    ('consumer-rental', 'C', '生活及娛樂用品', 'Consumer goods rental', '露營用品、嬰兒用品、禮服：單價低、管理與清潔成本高。', '#A0703F'),
    ('self-service', 'D', '自助式商業', 'Self-service business', '洗衣、販賣機、夾娃娃機：場租與設備汰換是主要成本。', '#B0552F'),
    ('energy', 'D', '能源與基礎設施', 'Energy & infrastructure', '光電、儲能、充電站：躉購費率與設備壽命決定回本。', '#C27A2C'),
    ('agri', 'D', '農業與生產資產', 'Agricultural assets', '農機、溫室、冷藏設備：受天候與法規影響大，資料最少。', '#6F7A2E'),
    ('knowledge', 'E', '知識及數位產品', 'Knowledge & digital products', '課程、電子書、模板：建置時間長，獲客成本常被低估。', '#6A4FA0'),
    ('software', 'E', 'AI與軟體', 'AI & software', 'SaaS、API、外掛：可複製性最高，但維護與客服不會消失。', '#5A4A9A'),
    ('ip', 'E', '智慧財產權', 'Intellectual property', '專利、版稅、素材授權：作品一次產出，權利金長期分潤。', '#7B4E8E'),
    ('traffic', 'E', '流量與商業權利', 'Traffic & business rights', 'YouTube、聯盟行銷、加盟權利金：流量來源與平台規則是風險。', '#8A4F7A'),
    ('special', 'E', '特殊金融及制度型現金流', 'Special & institutional', '選擇權收權利金、加密資產質押、勞保年金：規則複雜，需特別小心。', '#4A5568'),
]

# 候選模式：cat -> [(中文, 英文, nature, tw, lic, 連結研究 id 或 None)]
SEEDS = {
 'deposits': [('台幣定存', 'TWD time deposit', 'inv', 'Y', '0', 'twd-deposit'), ('外幣定存', 'Foreign-currency deposit', 'inv', 'Y', '0', 'usd-deposit'),
   ('高利活儲（數位帳戶）', 'High-yield savings', 'inv', 'Y', '0', 'digital-savings'), ('貨幣市場基金', 'Money market fund', 'inv', 'Y', '0', None),
   ('短期票券', 'Commercial paper', 'inv', '?', '?', None), ('可轉讓定存單', 'Negotiable CD', 'inv', '?', '?', None), ('附買回交易（RP）', 'Repurchase agreement', 'inv', '?', '?', None),
   ('郵局定期儲金', 'Post office time savings', 'inv', 'Y', '0', None)],
 'equities': [('台股個股配息', 'Taiwan stock dividends', 'inv', 'Y', '0', None), ('美股個股配息', 'US stock dividends', 'inv', 'Y', '0', None),
   ('高股息ETF', 'High-dividend ETF', 'inv', 'Y', '0', 'high-dividend-etf'), ('市值型ETF', 'Market-cap ETF', 'inv', 'Y', '0', None), ('海外ETF', 'Overseas ETF', 'inv', 'Y', '0', None),
   ('特別股', 'Preferred stock', 'inv', 'Y', '0', None), ('月配息基金', 'Monthly-distribution fund', 'inv', 'Y', '0', None), ('多重資產基金', 'Multi-asset fund', 'inv', 'Y', '0', None),
   ('基礎建設基金', 'Infrastructure fund', 'inv', '?', '0', None), ('BDC 商業發展公司', 'Business development company', 'inv', '?', '0', None)],
 'fixed-income': [('政府公債', 'Government bond', 'inv', 'Y', '0', None), ('美國公債', 'US Treasury', 'inv', 'Y', '0', None), ('公司債', 'Corporate bond', 'inv', 'Y', '0', None),
   ('金融債', 'Bank bond', 'inv', 'Y', '0', None), ('投資等級債', 'Investment-grade bond', 'inv', 'Y', '0', 'ig-bond-etf'), ('非投資等級債', 'High-yield bond', 'inv', 'Y', '0', None),
   ('債券ETF', 'Bond ETF', 'inv', 'Y', '0', None), ('新興市場債', 'Emerging-market debt', 'inv', 'Y', '0', None), ('可轉債', 'Convertible bond', 'inv', 'Y', '0', None), ('MBS 房貸抵押證券', 'Mortgage-backed securities', 'inv', 'Y', '0', None)],
 'lending': [('股票出借（借券）', 'Stock lending', 'rent', 'Y', '0', 'stock-lending'), ('設備融資租賃', 'Equipment finance lease', 'op', 'C', '1', None), ('交割借券', 'Settlement lending', 'rent', '?', '?', None), ('券差出借', 'Short-cover lending', 'rent', '?', '?', None),
   ('ETF出借', 'ETF lending', 'rent', 'Y', '0', None), ('債券出借', 'Bond lending', 'rent', '?', '?', None), ('合法民間借貸', 'Private lending', 'inv', 'Y', '0', None),
   ('P2P借貸', 'P2P lending', 'inv', '?', '0', 'p2p-lending'), ('私募信貸', 'Private credit', 'inv', 'C', '1', None), ('應收帳款融資', 'Receivables financing', 'inv', 'C', '1', None), ('抵押債權（設定抵押放款）', 'Mortgage note', 'inv', '?', '?', None)],
 'residential': [('整層住宅出租', 'Whole-unit rental', 'rent', 'Y', '0', 'whole-unit-rental'), ('套房出租', 'Studio rental', 'rent', 'Y', '0', 'suite-subletting'), ('雅房出租', 'Room rental', 'rent', 'Y', '0', None),
   ('學生宿舍', 'Student housing', 'rent', 'Y', '?', None), ('企業宿舍', 'Corporate dormitory', 'rent', 'Y', '0', None), ('共居住宅', 'Co-living', 'op', '?', '?', None),
   ('社宅包租代管（房東端）', 'Social housing lease', 'rent', 'Y', '0', 'social-housing-lease'), ('合法旅宿（民宿、旅館）', 'Licensed short-term stay', 'op', 'Y', '1', 'short-term-rental'),
   ('公益出租人', 'Public-interest landlord', 'rent', 'Y', '0', 'public-interest-landlord'), ('整棟透天分層出租', 'Townhouse split rental', 'rent', 'Y', '?', None)],
 'commercial': [('店面出租', 'Shop rental', 'rent', 'Y', '0', 'shop-rental'), ('商辦出租', 'Office rental', 'rent', 'Y', '0', None), ('廠房出租', 'Factory rental', 'rent', 'Y', '0', None),
   ('物流倉庫出租', 'Logistics warehouse', 'rent', 'Y', '0', None), ('冷鏈倉儲', 'Cold-chain storage', 'op', 'C', '1', None), ('共享辦公室', 'Coworking space', 'op', 'Y', '1', None),
   ('商務中心', 'Business center', 'op', 'Y', '1', None), ('攝影棚出租', 'Photo studio rental', 'op', 'Y', '?', None), ('會議室時租', 'Meeting room by the hour', 'op', 'Y', '?', None),
   ('教室時租', 'Classroom rental', 'op', 'Y', '?', None), ('雲端廚房', 'Cloud kitchen', 'op', 'Y', '1', None), ('廠辦出租', 'Office-factory rental', 'rent', 'Y', '0', None)],
 'land-space': [('農地出租', 'Farmland lease', 'rent', '?', '?', None), ('建地出租', 'Building land lease', 'rent', 'Y', '0', None), ('工業地出租', 'Industrial land lease', 'rent', 'Y', '?', None),
   ('地上權設定', 'Surface rights', 'rent', '?', '?', None), ('汽機車位出租', 'Parking space', 'rent', 'Y', '0', 'parking-space'), ('屋頂基地台', 'Rooftop telecom site', 'rent', 'Y', '0', 'telecom-tower'),
   ('廣告牆面出租', 'Billboard wall', 'rent', 'Y', '1', None), ('光電場地出租（屋頂/土地租給業者）', 'Solar site lease', 'rent', 'Y', '0', None), ('空地出租（停車、資材場）', 'Vacant land lease', 'rent', 'Y', '0', 'land-lease')],
 'space-ops': [('包租轉租（二房東）', 'Master lease sublet', 'op', 'Y', '1', 'sublease-master'), ('代管服務', 'Rental management service', 'op', 'C', '1', None), ('迷你倉', 'Mini storage', 'op', 'Y', '1', 'mini-storage'),
   ('自助寄物櫃', 'Self-service lockers', 'op', 'Y', '?', None), ('共享工作室', 'Shared studio', 'op', 'Y', '?', None), ('台灣REITs', 'Taiwan REITs', 'inv', 'Y', '0', 'reits'),
   ('海外REITs', 'Overseas REITs', 'inv', 'Y', '0', None), ('不動產基金', 'Real estate fund', 'inv', '?', '?', None)],
 'vehicles': [('汽車出租', 'Car rental', 'rent', 'C', '1', None), ('豪華車出租', 'Luxury car rental', 'rent', 'C', '1', None), ('機車出租', 'Scooter rental', 'rent', 'C', '1', None),
   ('露營車出租', 'Campervan rental', 'rent', '?', '1', None), ('電動自行車出租', 'E-bike rental', 'rent', '?', '?', None), ('貨車出租', 'Truck rental', 'rent', 'C', '1', None),
   ('遊艇出租（包船）', 'Yacht charter', 'rent', 'C', '1', 'yacht-charter'), ('船舶出租', 'Vessel leasing', 'rent', 'C', '1', None), ('貨櫃出租', 'Container leasing', 'rent', '?', '?', None), ('航空器出租', 'Aircraft leasing', 'rent', 'C', '1', None)],
 'industrial': [('挖土機出租', 'Excavator rental', 'rent', '?', '?', 'excavator-rental'), ('堆高機出租', 'Forklift rental', 'rent', '?', '?', None), ('吊車出租', 'Crane rental', 'rent', 'C', '1', None),
   ('高空作業車出租', 'Aerial work platform', 'rent', '?', '?', None), ('發電機出租', 'Generator rental', 'rent', 'Y', '?', None), ('空壓機出租', 'Air compressor rental', 'rent', 'Y', '?', None),
   ('CNC 工具機出租', 'CNC machine leasing', 'rent', '?', '?', None), ('半導體設備租賃', 'Semiconductor tool leasing', 'rent', 'C', '1', None), ('測量儀器出租', 'Survey instrument rental', 'rent', 'Y', '?', None), ('鷹架出租', 'Scaffolding rental', 'rent', '?', '?', None)],
 'pro-gear': [('相機出租', 'Camera rental', 'rent', 'Y', '?', 'camera-rental'), ('鏡頭出租', 'Lens rental', 'rent', 'Y', '?', None), ('無人機出租', 'Drone rental', 'rent', '?', '?', None),
   ('音響出租', 'PA system rental', 'rent', 'Y', '?', None), ('燈光設備出租', 'Lighting rental', 'rent', 'Y', '?', None), ('電腦出租', 'Computer rental', 'rent', 'Y', '?', None),
   ('GPU 算力出租', 'GPU compute rental', 'rent', '?', '?', None), ('伺服器出租', 'Server rental', 'rent', '?', '?', None), ('醫療設備租賃', 'Medical equipment leasing', 'rent', 'C', '1', None),
   ('復健輔具出租', 'Rehab aid rental', 'rent', '?', '?', None), ('器材託租（交給租賃店代租）', 'Consignment gear rental', 'rent', 'Y', '0', None)],
 'consumer-rental': [('露營用品出租', 'Camping gear rental', 'rent', 'Y', '?', None), ('運動器材出租', 'Sports gear rental', 'rent', 'Y', '?', None), ('高爾夫球具出租', 'Golf club rental', 'rent', 'Y', '?', None),
   ('嬰兒用品出租', 'Baby gear rental', 'rent', 'Y', '?', None), ('家電出租', 'Appliance rental', 'rent', 'Y', '?', None), ('家具出租', 'Furniture rental', 'rent', 'Y', '?', None),
   ('樂器出租', 'Instrument rental', 'rent', 'Y', '?', None), ('電玩主機出租', 'Game console rental', 'rent', 'Y', '?', None), ('精品包出租', 'Luxury bag rental', 'rent', 'Y', '?', None),
   ('婚紗禮服出租', 'Wedding dress rental', 'op', 'Y', '1', None), ('活動設備出租', 'Event equipment rental', 'rent', 'Y', '?', None), ('DIY 工具出租', 'DIY tool rental', 'rent', 'Y', '?', None)],
 'self-service': [('自助洗衣', 'Self-service laundry', 'op', 'Y', '1', 'self-laundry'), ('自助洗車', 'Self-service car wash', 'op', 'Y', '1', None), ('自動販賣機', 'Vending machine', 'op', 'Y', '?', 'vending-machine'),
   ('夾娃娃機（選物販賣機）', 'Claw machine', 'op', '?', '1', 'claw-machine'), ('自動咖啡機', 'Automated coffee kiosk', 'op', 'Y', '?', None), ('飲水站', 'Water refill station', 'op', '?', '?', None),
   ('製冰機', 'Ice vending', 'op', '?', '?', None), ('無人商店', 'Unmanned store', 'op', 'Y', '1', None), ('自助寵物洗澡', 'Self-service pet wash', 'op', 'Y', '1', None), ('自助停車場', 'Self-service parking lot', 'op', 'Y', '1', None),
   ('共享充電寶場域', 'Power-bank kiosk host', 'rent', 'Y', '0', None)],
 'energy': [('屋頂光電（自建躉售）', 'Rooftop solar FIT', 'op', 'Y', '1', 'rooftop-solar'), ('地面光電', 'Ground-mounted solar', 'op', 'C', '1', None), ('合規漁電共生', 'Aquavoltaics', 'op', 'C', '1', None),
   ('儲能', 'Energy storage', 'op', 'C', '1', None), ('充電站', 'EV charging', 'op', 'Y', '?', 'ev-charging'), ('換電站場地出租', 'Battery swap site lease', 'rent', 'Y', '0', None),
   ('小型水力', 'Small hydro', 'op', 'C', '1', None), ('風力專案', 'Wind project', 'op', 'C', '1', None), ('節能績效合約（ESCO）', 'Energy performance contract', 'op', 'C', '1', None), ('再生能源憑證', 'Renewable energy certificates', 'op', '?', '?', None)],
 'agri': [('農機出租', 'Farm machinery rental', 'rent', '?', '?', None), ('溫室出租', 'Greenhouse lease', 'rent', '?', '?', None), ('智慧農業設備', 'Smart-farm equipment', 'op', '?', '?', None),
   ('冷藏設備出租', 'Cold storage rental', 'rent', '?', '?', None), ('果園經營權', 'Orchard rights', 'rent', '?', '?', None), ('養殖設施', 'Aquaculture facility', 'op', '?', '1', None),
   ('農產加工設備', 'Agri processing equipment', 'op', '?', '1', None), ('灌溉設備', 'Irrigation equipment', 'rent', '?', '?', None), ('乾燥設備', 'Drying equipment', 'rent', '?', '?', None), ('農業企業股權', 'Agribusiness equity', 'inv', '?', '?', None)],
 'knowledge': [('線上課程', 'Online course', 'op', 'Y', '0', 'online-course'), ('電子書', 'E-book', 'op', 'Y', '0', None), ('Excel 模板', 'Spreadsheet templates', 'op', 'Y', '0', 'digital-products'),
   ('Notion 模板', 'Notion templates', 'op', 'Y', '0', None), ('簡報模板', 'Slide templates', 'op', 'Y', '0', None), ('設計素材', 'Design assets', 'op', 'Y', '0', None),
   ('AI 提示詞包', 'AI prompt packs', 'op', 'Y', '0', None), ('研究報告', 'Research reports', 'op', 'Y', '0', None), ('付費電子報', 'Paid newsletter', 'op', 'Y', '0', None), ('會員知識庫', 'Membership knowledge base', 'op', 'Y', '0', None)],
 'software': [('SaaS 訂閱', 'SaaS', 'op', 'Y', '0', None), ('AI Agent 服務', 'AI agent', 'op', 'Y', '0', None), ('API 收費', 'Paid API', 'op', 'Y', '0', None), ('WordPress 外掛', 'WordPress plugin', 'op', 'Y', '0', None),
   ('APP', 'Mobile app', 'op', 'Y', '0', None), ('瀏覽器擴充功能', 'Browser extension', 'op', 'Y', '0', None), ('網站模板', 'Website templates', 'op', 'Y', '0', None),
   ('資料庫授權', 'Data licensing', 'rent', 'Y', '?', None), ('白牌軟體', 'White-label software', 'op', 'Y', '0', None), ('工作流程授權', 'Workflow licensing', 'rent', 'Y', '0', None)],
 'ip': [('專利授權', 'Patent licensing', 'rent', 'Y', '1', None), ('商標授權', 'Trademark licensing', 'rent', 'Y', '1', None), ('音樂版稅', 'Music royalties', 'rent', 'Y', '0', None),
   ('書籍版稅', 'Book royalties', 'rent', 'Y', '0', None), ('圖庫攝影', 'Stock photography', 'op', 'Y', '0', 'stock-photo'), ('影片素材授權', 'Stock footage', 'op', 'Y', '0', None),
   ('字型授權', 'Font licensing', 'rent', 'Y', '0', None), ('角色 IP 授權', 'Character IP licensing', 'rent', 'Y', '1', None), ('工業設計授權', 'Industrial design licensing', 'rent', 'Y', '1', None),
   ('技術移轉', 'Technology transfer', 'rent', '?', '?', None), ('LINE 貼圖', 'LINE stickers', 'op', 'Y', '0', None)],
 'traffic': [('YouTube 頻道', 'YouTube channel', 'op', 'Y', '0', 'youtube-channel'), ('網站廣告', 'Website ads', 'op', 'Y', '0', None), ('聯盟行銷', 'Affiliate marketing', 'op', 'Y', '0', 'blog-affiliate'),
   ('Podcast', 'Podcast', 'op', 'Y', '0', None), ('網域出租', 'Domain leasing', 'rent', 'Y', '0', None), ('電商分潤', 'E-commerce revenue share', 'op', 'Y', '0', None),
   ('企業股權（被動持股）', 'Private company equity', 'inv', 'Y', '0', None), ('私募股權', 'Private equity', 'inv', 'C', '1', None), ('加盟權利金', 'Franchise royalties', 'op', 'C', '1', None), ('經營權授權', 'Operating rights licensing', 'rent', '?', '?', None)],
 'special': [('加密資產質押（Staking）', 'Crypto staking', 'inv', '?', '?', None), ('加密資產借貸', 'Crypto lending', 'inv', 'L', '?', None), ('DeFi 流動性挖礦', 'DeFi yield', 'inv', 'L', '?', None),
   ('驗證節點', 'Validator node', 'op', '?', '?', None), ('備兌買權（Covered call）', 'Covered call', 'inv', 'Y', '0', None), ('現金擔保賣權', 'Cash-secured put', 'inv', 'Y', '0', None),
   ('選擇權收益型ETF', 'Option-income ETF', 'inv', 'Y', '0', None), ('商業年金保險', 'Commercial annuity', 'inst', 'Y', '0', None), ('勞退月退休金', 'Labor pension (monthly)', 'inst', 'Y', '0', None), ('勞保老年年金', 'Labor insurance old-age pension', 'inst', 'Y', '0', None),
   ('國民年金', 'National pension', 'inst', 'Y', '0', None),
   ('FCN 固定配息結構型商品', 'Fixed coupon note', 'inv', 'C', '0', None), ('股權連結票據（ELN／RCN）', 'Equity-linked note', 'inv', 'C', '0', None),
   ('自動提前贖回商品（Autocallable）', 'Autocallable note', 'inv', 'C', '0', None), ('保本型結構型商品', 'Principal-protected note', 'inv', 'Y', '0', None),
   ('雙元貨幣投資', 'Dual currency investment', 'inv', 'Y', '0', None)],
}

# 搜尋同義詞：左邊任一詞出現時，一併搜尋右邊的詞
SYNONYMS = [
    (['股票收租', '借券', '出借股票', '股票出借'], ['股票出借', '借券', 'ETF出借']),
    (['房子收租', '收租', '當房東', '包租公'], ['住宅', '出租', '套房', '整層']),
    (['遊艇租賃', '遊艇出租', '租遊艇'], ['遊艇']),
    (['自動賺錢', '自動化', '躺著賺', '無人'], ['自助', '自動', '無人', '販賣機']),
    (['股票質借', '股票質押', '不限用途'], ['股票質押', '不限用途']),
    (['存股', '領股息', '配息'], ['高股息', 'ETF', '配息', '股利']),
    (['定存', '存錢', '利息'], ['定存', '活儲', '存款']),
    (['怪手', '挖土機'], ['挖土機']), (['光電', '太陽能'], ['光電']),
    (['二房東', '包租'], ['包租', '轉租']), (['FCN', '固定配息', '結構型', '結構債', '連動債'], ['結構型商品', 'FCN', '雙元貨幣', '保本型', '股權連結', 'Autocallable']),
    (['Sell Put', 'sell put', '賣權', '賣出賣權'], ['賣權']), (['Covered Call', '備兌'], ['備兌買權']), (['GPU出租', 'GPU', '算力'], ['GPU', '算力']),
    (['ELN', 'RCN', '反向可轉換'], ['股權連結']), (['雙幣', 'DCI', '雙元貨幣'], ['雙元貨幣']), (['Autocall', '雪球', '自動贖回'], ['自動提前贖回']), (['退休', '提領', '4%'], ['提領', '年金', '退休']),
    (['以房養老', '逆向抵押'], ['以房養老']), (['被動收入', 'passive income'], ['']),
]
