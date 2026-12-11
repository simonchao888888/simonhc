// 優勢玩家經典案例：只寫公開報導、法院判決或當事人著作中查得到的事實。
// 每個案例都同時寫「後來怎麼了」：規則被改、遊戲被停、法院判定作弊，或研究者主動通報。
// 本頁是歷史與數學教育，不描述任何可在現場重複操作的步驟，也不提供投注、積分或資金配置建議。

export type CaseKind = '合法的數學優勢' | '規則或促銷漏洞' | '法院判定作弊' | '設備（現已立法禁止）' | '主動通報' | '撲克與 AI';
export interface CaseFact { label: string; value: string; source: string }
export interface ApCase {
  slug: string;
  year: string;
  sortYear: number;
  name: string;
  place: string;
  game: string;
  kind: CaseKind;
  title: string;
  one: string;
  story: string;
  math: string;
  ending: string;
  lesson: string;
  facts: CaseFact[];
  terms: string[];
  sources: string[];
}

export const CASE_KINDS: CaseKind[] = ['合法的數學優勢', '規則或促銷漏洞', '設備（現已立法禁止）', '法院判定作弊', '主動通報', '撲克與 AI'];

export const AP_CASES: ApCase[] = [
  {
    slug: 'thorp-1962', year: '1961–1962', sortYear: 1961, name: 'Edward O. Thorp', place: '美國・內華達州', game: '21 點', kind: '合法的數學優勢',
    title: '一位數學教授，用電腦證明 21 點可以被打敗',
    one: 'Thorp 用 IBM 704 計算發現：21 點沒有重新洗牌時，剩下的牌會改變下一手的[[ev|期望值]]。',
    story: 'Thorp 在麻省理工學院任教時寫出 21 點計算程式，1961 年發表研究，1962 年出版《Beat the Dealer》。這本書讓「玩家也可能有優勢」第一次有了數學證明，也讓全世界的賭場開始改規則。',
    math: '輪盤每一次轉動彼此獨立，但 21 點的牌發出去就不會回來。剩下的牌組成改變，下一手的機率也跟著改變，這是[[conditional|條件機率]]最著名的應用。',
    ending: '賭場的回應是增加牌副數、提早洗牌、調整派彩。規則一改，原本的計算就不再成立。',
    lesson: '規則決定數學。同一個遊戲名稱，換了規則就是另一道數學題。',
    facts: [{ label: '研究發表', value: '1961 年（PNAS）；1962 年出書', source: 'uci-thorp' }],
    terms: ['ev', 'conditional', 'house-edge'], sources: ['uci-thorp', 'thorp-kelly'],
  },
  {
    slug: 'thorp-shannon-1961', year: '1961', sortYear: 1961.5, name: 'Edward O. Thorp 與 Claude Shannon', place: '美國・麻省／拉斯維加斯', game: '輪盤', kind: '設備（現已立法禁止）',
    title: '資訊理論之父與數學家，做出世界第一台穿戴式電腦',
    one: '兩人做了一台香菸盒大小的電腦，量測球和輪盤的速度，預測球大概落在哪一區。',
    story: 'Thorp 和「資訊理論之父」Shannon 在 Shannon 家的地下室研究了好幾個月。1961 年 6 月，裝置在實驗室裡可以運作；同年 8 月，兩對夫婦帶著它到拉斯維加斯實測。根據加州大學爾灣分校圖書館的展覽說明，真正的困難不在數學，而在如何把預測結果傳給下注的人。',
    math: '輪盤的結果看起來隨機，其實是物理運動。如果能在下注截止前量到球和輪盤的速度，就能把「38 格平均分配」改成「某一區比較可能」。Thorp 的論文寫道，實驗室中押最有利的八分之一區域，預期報酬約 +44%。',
    ending: '內華達州在 1985 年立法，禁止在賭局中使用任何預測或分析裝置。今天在賭場使用這類裝置是違法的。',
    lesson: '「看起來隨機」不等於「沒有規律」，但即使數學可行，法律可以讓它變成不可行。',
    facts: [
      { label: '實驗室預期報酬', value: '押最有利的八分之一區域約 +44%（Thorp 論文）', source: 'thorp-iswc' },
      { label: '內華達州禁止裝置', value: '1985 年（Senate Bill 467）', source: 'uci-thorp-spin' },
    ],
    terms: ['independent', 'ev'], sources: ['thorp-iswc', 'uci-thorp-spin'],
  },
  {
    slug: 'eudaemons-1978', year: '1970 年代末', sortYear: 1978, name: 'Eudaemons（Doyne Farmer、Norman Packard 等人）', place: '美國・加州大學聖塔克魯茲分校／內華達州', game: '輪盤', kind: '設備（現已立法禁止）',
    title: '物理研究生把電腦藏進鞋子，結果被技術問題打敗',
    one: '一群物理研究生想用鞋中電腦預測輪盤，卻遇上短路、電擊、輪盤傾斜角度不同等各種問題。',
    story: '他們用和早期蘋果電腦相同的處理器，把電腦藏進鞋底，用腳趾敲開關輸入資料。書中記錄的是一連串失敗：零件短路、隊員被裝置燙傷、不同輪盤的傾斜角度讓模型失準。1980 年最後一次帶著完整設備到內華達，幾個小時後就放棄了。',
    math: '模型本身並沒有錯，但「實驗室可行」和「現場可行」中間隔著量測誤差、設備穩定性與人為壓力。任何一環的誤差，都會吃掉原本就很薄的優勢。',
    ending: '他們沒有靠輪盤致富，主要成員後來轉往金融業做預測模型（見續集《The Predictors》）。內華達州 1985 年立法禁止此類裝置。',
    lesson: '這是少數被完整寫下來的「失敗案例」。我們聽到的通常是成功故事，失敗的嘗試很少被記錄，這叫[[survivorship|倖存者偏差]]。',
    facts: [{ label: '最後一次完整出擊', value: '1980 年，數小時後放棄', source: 'cabinet-eudaemons' }],
    terms: ['survivorship', 'variance'], sources: ['conv-eudaemons', 'cabinet-eudaemons'],
  },
  {
    slug: 'mit-team-1979', year: '1979–1993', sortYear: 1979, name: 'MIT 21 點團隊', place: '美國・大西洋城、拉斯維加斯等地', game: '21 點', kind: '合法的數學優勢',
    title: '一堂寒假課程，變成運作十多年的「投資團隊」',
    one: '1979 年 MIT 一堂名為「如果一定要賭該怎麼做」的短期課程，後來發展成有投資人、有帳目的團隊。',
    story: '團隊從 1979 年底到 1989 年至少組成 22 個合夥期，前後約 70 人參與；1992 年另成立 Strategic Investments 合夥，以 100 萬美元資本運作到 1993 年底解散。它最出名的不是哪一晚贏多少，而是把 21 點當成需要資本、紀錄與風險控管的長期計畫。',
    math: '優勢很小，波動很大。團隊把多人的資金與牌局合在一起，讓總樣本變大，降低[[risk-of-ruin|資金耗盡風險]]。這和保險公司「靠大量保單分散風險」是同一個數學原理。',
    ending: '主要成員逐漸被賭場認出並拒絕入場，合夥期結束後解散。小說與電影《決勝21點》大幅戲劇化了真實情況。',
    lesson: '即使有正期望值，也需要大量資本與很長時間才看得到結果；個人玩家很難複製。',
    facts: [
      { label: '合夥期數', value: '1979–1989 年至少 22 個，皆有獲利（Wikipedia 引述團隊資料）', source: 'wiki-mit' },
      { label: 'Strategic Investments', value: '1992–1993 年，資本 100 萬美元', source: 'wiki-mit' },
    ],
    terms: ['risk-of-ruin', 'variance', 'lln'], sources: ['wiki-mit', 'lcb-mit'],
  },
  {
    slug: 'uston-1982', year: '1979–1982', sortYear: 1982, name: 'Ken Uston', place: '美國・紐澤西州大西洋城', game: '21 點', kind: '合法的數學優勢',
    title: '被賭場趕出來，一路告到州最高法院',
    one: 'Uston 因為算牌被賭場禁止玩 21 點，他提告後，紐澤西州最高法院判他勝訴。',
    story: 'Resorts International 賭場在 1979 年把 Uston 擋在 21 點牌桌外，州賭博管理委員會一度支持賭場。案件上訴到紐澤西州最高法院，1982 年 5 月判決：遊戲規則由主管機關決定，賭場不能自己決定把算牌的人排除在外。',
    math: '算牌沒有改變任何一張牌，只是在腦中記住已經出現的牌。法院也指出，主管機關可以用規則（例如洗牌頻率）來消除算牌的優勢——規則才是真正的關鍵。',
    ending: '判決確立：在紐澤西，除非主管機關另訂規則，賭場不能只因為算牌就排除玩家。其他州的法律規定不同，不能直接套用。',
    lesson: '「合不合法」與「賭場歡不歡迎」是兩件事，而且答案因地而異。',
    facts: [{ label: '判決', value: 'Uston v. Resorts International Hotel, 89 N.J. 163（1982 年 5 月 5 日）', source: 'justia-uston' }],
    terms: ['conditional'], sources: ['justia-uston'],
  },
  {
    slug: 'benter-1984', year: '1984 起', sortYear: 1984, name: 'Bill Benter', place: '香港', game: '賽馬', kind: '合法的數學優勢',
    title: '從 21 點到香港賽馬：用統計模型和整個市場比賽',
    one: 'Benter 被拉斯維加斯拒絕入場後，帶著統計模型來到香港，後來被報導累計獲利接近 10 億美元。',
    story: 'Benter 讀了 Thorp 的書開始算牌，後來被拉斯維加斯列為拒絕往來。1984 年他和夥伴 Alan Woods 帶著約 15 萬美元搬到香港。他以一篇學術論文的方法為基礎，把馬匹、騎師、過往成績等變數放進模型，估計每匹馬的勝率。',
    math: '香港賽馬是[[parimutuel|彩池制]]：主辦單位先扣一定比例，剩下的錢分給押中的人。賠率是所有下注者共同決定的，所以要贏，必須比整個市場估得更準，還要多到足以抵過主辦單位的抽成。',
    ending: 'Bloomberg 在 2018 年的專訪中報導他累計獲利接近 10 億美元。這需要多年資料蒐集、團隊與大量運算，不是個人可以複製的方法。',
    lesson: '在玩家對玩家的市場裡，對手是「其他所有人的平均判斷」，抽成則是所有人共同付出的成本。',
    facts: [
      { label: '起始資金', value: '約 15 萬美元（與 Alan Woods，1984 年）', source: 'wiki-benter' },
      { label: '累計獲利（報導）', value: '接近 10 億美元', source: 'bloomberg-benter' },
    ],
    terms: ['parimutuel', 'ev', 'rake'], sources: ['bloomberg-benter', 'wiki-benter'],
  },
  {
    slug: 'mandel-1992', year: '1992', sortYear: 1992, name: 'Stefan Mandel 與國際樂透基金', place: '美國・維吉尼亞州', game: '樂透', kind: '規則或促銷漏洞',
    title: '想買下樂透的每一種號碼組合',
    one: '當時維吉尼亞州樂透只有約 710 萬種組合，頭獎累積到 2,700 萬美元，一個投資人基金決定「全部買下」。',
    story: 'Mandel 在羅馬尼亞與澳洲就研究過「買下所有組合」的做法。1992 年 2 月，他相關的基金從約 2,500 位投資人募資，在三天內用印表機填單、派人到商店購買，最後中了 2,700 萬美元頭獎。但他們其實只買到約 560 萬張，沒有買齊。',
    math: '如果頭獎金額大於「買下所有組合的成本」，而且沒有其他人同時中獎平分，期望值才可能為正。這是[[jackpot|累積獎金]]理論上可能出現 EV > 0 的經典例子，但同時面臨：買不齊、多人平分、獎金分 20 年領取等風險。',
    ending: '事件引發當地調查。之後各地樂透陸續增加號碼範圍，組合數大幅增加；Mandel 受訪時也說，這種做法今天已無法重現。',
    lesson: '即使是「數學上保證」的計畫，執行時也可能只做到 79%，剩下的仍然靠運氣。',
    facts: [
      { label: '號碼組合', value: '約 710 萬種', source: 'npr-mandel' },
      { label: '實際購得', value: '至少約 560 萬張', source: 'roanoke-mandel' },
      { label: '頭獎', value: '2,700 萬美元（分 20 期給付）', source: 'roanoke-mandel' },
    ],
    terms: ['jackpot', 'ev', 'combination'], sources: ['npr-mandel', 'roanoke-mandel'],
  },
  {
    slug: 'srivastava-2003', year: '2003', sortYear: 2003, name: 'Mohan Srivastava', place: '加拿大・安大略省', game: '刮刮樂', kind: '主動通報',
    title: '統計學家發現刮刮樂漏洞，選擇打電話通知彩券公司',
    one: '一位地質統計學家只看刮刮樂表面露出的數字，就能高比例分辨哪些是中獎票，但他沒有拿來賺錢。',
    story: '2003 年，Srivastava 收到朋友送的刮刮樂，中了 3 加幣。他在走路去兌獎的路上開始想：印刷廠要控制中獎張數，又要讓每張看起來隨機，這是怎麼做到的？他後來發現票面上露出的資訊會洩漏結果。他算過，靠這個賺的錢比不上他做顧問的時薪，於是通知了安大略彩券博彩公司。',
    math: '「控制中獎數量」和「看起來完全隨機」本來就互相衝突。只要設計留下任何可觀察的痕跡，就可以用統計方法把結果和痕跡連起來，這和他在礦業中從樣本推估含金量是同一種思路。',
    ending: '該款遊戲下架。這個案例在 2011 年經《Wired》雜誌報導後廣為人知。',
    lesson: '發現漏洞不等於應該利用漏洞。他的計算同時包含了成本、時間與道德。',
    facts: [{ label: '辨識準確率（報導）', value: '約 90%', source: 'flowingdata-srivastava' }],
    terms: ['probability', 'sample'], sources: ['npr-srivastava', 'flowingdata-srivastava'],
  },
  {
    slug: 'selbee-2003', year: '2003–2012', sortYear: 2003.5, name: 'Jerry 與 Marge Selbee', place: '美國・密西根州、麻薩諸塞州', game: '樂透（Winfall）', kind: '規則或促銷漏洞',
    title: '退休夫婦算出樂透「獎金下滾」的那一週',
    one: '頭獎累積到上限仍沒人中時，獎金會「下滾」給中 3–5 個號碼的人；Jerry 發現那一週的期望值可能為正。',
    story: '2003 年，開過便利商店的 Jerry 在店裡看到新樂透 Winfall 的說明，幾分鐘內就算出獎金下滾週的特殊之處。夫婦成立公司，邀親友入股，在下滾週大量購買。密西根州 2005 年停辦後，他們改到麻州玩同類遊戲；2011 年《波士頓環球報》追查異常銷量，麻州在 2012 年停辦。',
    math: '平常樂透的期望值為負，但當頭獎累積到上限、獎金必須分給小獎時，小獎的獎金暴增。若當期沒人中頭獎，大量購買的期望值可能轉正；只要有人中頭獎，獎金就不下滾。',
    ending: '報導指出他們 9 年間總收入超過 2,600 萬美元，稅前淨利約 775 萬美元。兩州的遊戲都已停辦。',
    lesson: '「總收入」和「淨利」差很多：2,600 萬是買回來的獎金總額，扣掉購買成本後才是真正的獲利。看到大數字時，先問分母是什麼。',
    facts: [
      { label: '總收入（報導）', value: '9 年超過 2,600 萬美元', source: 'cbs-selbee' },
      { label: '稅前淨利（報導）', value: '約 775 萬美元', source: 'newser-selbee' },
    ],
    terms: ['ev', 'jackpot'], sources: ['cbs-selbee', 'newser-selbee'],
  },
  {
    slug: 'johnson-2011', year: '2010–2011', sortYear: 2011, name: 'Don Johnson', place: '美國・大西洋城', game: '21 點', kind: '規則或促銷漏洞',
    title: '沒有算牌，靠「談條件」從三家賭場贏走約 1,500 萬美元',
    one: 'Johnson 的優勢不是來自牌桌，而是先和賭場談好規則與「輸錢退還」比例。',
    story: '2010 年 12 月到 2011 年 4 月，Johnson 在大西洋城三家賭場合計贏得約 1,500 萬美元，其中一晚在 Tropicana 贏走約 580 萬美元。報導指出，當時賭場為了爭取高額玩家，同意了很優惠的規則，以及按輸掉金額退還一定比例的「輸錢退還」（loss rebate）。',
    math: '基本策略下的 21 點，莊家優勢可以壓到很低；如果再加上「輸了退 20%」，等於把壞結果砍掉一部分，[[ev|期望值]]就可能轉正。這是賭場行銷方案沒有算清楚波動與退還互動的結果。',
    ending: '之後這些賭場停止提供同樣條件，其中一家集團不再接受他下注。Eliot Jacobson 等研究者以此說明「輸錢退還」在數學上的風險。',
    lesson: '規則、促銷與退還方案都屬於「遊戲的一部分」。同一張牌桌，條件不同就是不同的期望值。',
    facts: [
      { label: '合計贏得（報導）', value: '約 1,500 萬美元（Tropicana 約 580 萬、Borgata 約 500 萬、Caesars 約 420 萬）', source: 'abc-johnson' },
      { label: '條件（報導）', value: '莊家優勢約 0.25% 加上 20% 輸錢退還', source: 'lva-johnson' },
    ],
    terms: ['ev', 'house-edge', 'variance'], sources: ['abc-johnson', 'lva-johnson', 'chance-johnson'],
  },
  {
    slug: 'ivey-2012', year: '2012–2017', sortYear: 2012, name: 'Phil Ivey', place: '英國・倫敦；美國・大西洋城', game: '百家樂（Punto Banco）', kind: '法院判定作弊',
    title: '贏了 770 萬英鎊，最後被最高法院判定是作弊',
    one: 'Ivey 利用撲克牌背面印刷的極小差異贏錢；英國最高法院認定這屬於作弊，賭場不必付款。',
    story: '2012 年 8 月，Ivey 在倫敦 Crockfords 賭場兩天內贏得約 770 萬英鎊。賭場調閱監視影像後拒絕付款，認為他利用牌背圖案的細微不對稱，並請不知情的荷官以特定方向擺牌。Ivey 提告，高等法院、上訴法院與 2017 年英國最高法院都判他敗訴。美國紐澤西的聯邦法院也命令他把在 Borgata 贏得的約 1,010 萬美元還給賭場。',
    math: '百家樂原本是純機率遊戲。如果能事先得知下一張牌的部分資訊，機率就被改變了。但法院的重點不是數學，而是「是否主動安排條件、影響遊戲本身」。',
    ending: '英國最高法院以五位大法官一致意見判定作弊成立，同時改寫了英國法律中「不誠實」的判斷標準。',
    lesson: '「利用資訊」和「操縱遊戲條件」之間有一條法律界線。越過界線時，再精彩的數學也不會被承認。',
    facts: [
      { label: '倫敦金額', value: '約 770 萬英鎊（未獲支付）', source: 'uksc-ivey' },
      { label: '美國判決', value: '命令返還 Borgata 約 1,010 萬美元', source: 'pn-ivey' },
    ],
    terms: ['probability', 'conditional'], sources: ['uksc-ivey', 'pn-ivey'],
  },
  {
    slug: 'libratus-2017', year: '2017・2019', sortYear: 2017, name: 'Libratus 與 Pluribus（卡內基美隆大學）', place: '美國・匹茲堡', game: '德州撲克', kind: '撲克與 AI',
    title: 'AI 在德州撲克打敗頂尖職業玩家',
    one: '2017 年 Libratus 在 12 萬手單挑無限注德州撲克中贏過四位職業玩家；2019 年 Pluribus 在六人桌也勝出。',
    story: '撲克和圍棋不同：你看不到對手的牌。卡內基美隆大學的 Libratus 在 20 天、12 萬手的比賽中，以 1,766,250 籌碼領先四位專精單挑的職業玩家，研究團隊表示這個差距在統計上顯著，不只是運氣。2019 年與 Facebook AI 合作的 Pluribus 進一步在六人桌擊敗職業玩家。',
    math: '這裡的「優勢」來自[[game-theory|賽局理論]]：在資訊不完整的遊戲中，找出不容易被對手利用的混合策略。12 萬手的大樣本，是為了讓結果的[[confidence-interval|信賴區間]]足夠窄，排除運氣。',
    ending: '研究以論文發表在《Science》。比賽用籌碼計分，不是賭場對玩家的遊戲；撲克的長期成本仍是場館的[[rake|抽水]]。',
    lesson: '要證明「真的有優勢」，需要很大的樣本與統計檢定。幾晚、幾百手的戰績，什麼都證明不了。',
    facts: [
      { label: 'Libratus 對戰手數', value: '120,000 手（2017 年 1 月，20 天）', source: 'cmu-libratus' },
      { label: 'Libratus 領先', value: '1,766,250 籌碼', source: 'cmu-libratus' },
      { label: 'Pluribus', value: '六人無限注德州撲克擊敗職業玩家（2019）', source: 'cmu-pluribus' },
    ],
    terms: ['game-theory', 'confidence-interval', 'rake', 'sample'], sources: ['cmu-libratus', 'cmu-pluribus'],
  },
];

export const caseBySlug = (s: string) => AP_CASES.find((c) => c.slug === s);
