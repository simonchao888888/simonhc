"""我的資產活化地圖：可解釋的規則引擎資料。
每種資產 → 可能的合法收入或活化方式，依本質分類：
inv 真正收益｜rent 租賃收入｜op 營運利潤｜fin 融資（借款）｜wd 本金提領／本金返還｜sell 資產出售
連結：e: 研究頁｜a: 資產活化專區｜c: 候選模式（中文名稱）
不是個人化投資建議，不保證收益。
"""
KINDS = {'inv': '真正收益', 'rent': '租賃收入', 'op': '營運利潤', 'fin': '融資（借款，不是收入）', 'wd': '本金提領／返還（不是獲利）', 'sell': '資產出售（一次性）'}
ASSETS = [
 ('house', '房屋', 'r-whole-unit-rental', [('整層出租', 'rent', 'e:whole-unit-rental'), ('套房分租', 'rent', 'e:suite-subletting'), ('公益出租人（租稅優惠）', 'rent', 'e:public-interest-landlord'), ('社宅包租代管', 'rent', 'e:social-housing-lease'),
   ('合法旅宿（需登記）', 'op', 'e:short-term-rental'), ('房屋增貸', 'fin', 'a:home-equity'), ('理財型房貸', 'fin', 'a:heloc'), ('以房養老', 'fin', 'a:reverse-mortgage'), ('售後回租', 'fin', 'a:sale-leaseback'), ('出售房屋', 'sell', None)]),
 ('shop', '店面', 'r-shop-rental', [('店面出租', 'rent', 'e:shop-rental'), ('廣告牆面出租', 'rent', 'c:廣告牆面出租'), ('自營自助事業', 'op', 'e:self-laundry'), ('房屋增貸', 'fin', 'a:home-equity'), ('售後回租', 'fin', 'a:sale-leaseback'), ('出售店面', 'sell', None)]),
 ('land', '土地', 'r-land-lease', [('空地出租', 'rent', 'e:land-lease'), ('停車位出租', 'rent', 'e:parking-space'), ('光電場地出租', 'rent', 'c:光電場地出租（屋頂/土地租給業者）'), ('地上權設定', 'rent', 'c:地上權設定'), ('出售土地', 'sell', None)]),
 ('roof', '屋頂', 'r-rooftop-solar', [('自建屋頂光電售電', 'op', 'e:rooftop-solar'), ('屋頂租給光電業者', 'rent', 'c:光電場地出租（屋頂/土地租給業者）'), ('屋頂基地台', 'rent', 'e:telecom-tower'), ('廣告看板', 'rent', 'c:廣告牆面出租')]),
 ('stock', '股票', 'c-equities', [('領取股利', 'inv', 'c:台股個股配息'), ('股票出借（借券）', 'rent', 'e:stock-lending'), ('備兌買權', 'inv', 'c:備兌買權（Covered call）'), ('股票質押', 'fin', 'a:stock-pledge'), ('定期賣股提領', 'wd', 'a:retirement-withdrawal'), ('出售股票', 'sell', None)]),
 ('etf', 'ETF', 'r-high-dividend-etf', [('ETF 配息', 'inv', 'e:high-dividend-etf'), ('ETF 出借', 'rent', 'c:ETF出借'), ('ETF 質押', 'fin', 'a:etf-pledge'), ('4% 提領', 'wd', 'e:withdraw-4pct'), ('出售 ETF', 'sell', None)]),
 ('bond', '債券', 'r-ig-bond-etf', [('領取票息', 'inv', 'e:ig-bond-etf'), ('債券出借', 'rent', 'c:債券出借'), ('債券質押', 'fin', 'a:bond-pledge'), ('到期還本', 'wd', None), ('出售債券', 'sell', None)]),
 ('fund', '基金', 'c-fixed-income', [('基金配息', 'inv', 'c:月配息基金'), ('基金質押', 'fin', 'a:fund-pledge'), ('定期贖回提領', 'wd', 'a:retirement-withdrawal'), ('贖回基金', 'sell', None)]),
 ('car', '汽車', 'c-vehicles', [('汽車出租（需特許）', 'rent', 'c:汽車出租'), ('設備（動產）抵押融資', 'fin', 'a:equipment-mortgage'), ('出售汽車', 'sell', None)]),
 ('yacht', '遊艇', 'r-yacht-charter', [('包船出租（需非自用遊艇登記）', 'rent', 'e:yacht-charter'), ('出售遊艇', 'sell', None)]),
 ('machine', '機械設備', 'r-excavator-rental', [('設備出租', 'rent', 'e:excavator-rental'), ('設備抵押融資', 'fin', 'a:equipment-mortgage'), ('售後回租', 'fin', 'a:sale-leaseback'), ('出售設備', 'sell', None)]),
 ('instrument', '專業儀器', 'r-camera-rental', [('器材出租', 'rent', 'e:camera-rental'), ('交給租賃店託租', 'rent', 'c:器材託租（交給租賃店代租）'), ('測量儀器出租', 'rent', 'c:測量儀器出租'), ('出售器材', 'sell', None)]),
 ('skill', '知識技能', 'r-online-course', [('線上課程', 'op', 'e:online-course'), ('電子書與模板', 'op', 'e:digital-products'), ('YouTube 頻道', 'op', 'e:youtube-channel'), ('付費電子報', 'op', 'c:付費電子報')]),
 ('software', '軟體', 'c-software', [('SaaS 訂閱', 'op', 'c:SaaS 訂閱'), ('API 收費', 'op', 'c:API 收費'), ('白牌授權', 'rent', 'c:白牌軟體'), ('出售軟體', 'sell', None)]),
 ('ip', '智慧財產權', 'c-ip', [('專利授權', 'rent', 'c:專利授權'), ('商標授權', 'rent', 'c:商標授權'), ('音樂或書籍版稅', 'rent', 'c:書籍版稅'), ('圖庫攝影', 'op', 'e:stock-photo'), ('出售權利', 'sell', None)]),
]
