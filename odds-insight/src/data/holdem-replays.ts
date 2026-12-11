// 德州撲克經典牌局復刻：只收錄底牌與五張公共牌都能從公開報導逐張查到的牌局。
// 勝率不是抄來的：由 src/engine/holdem.ts 逐街完整枚舉計算，再由 python/holdem_solver.c（另一套演算法）與 python/holdem_check.py 重算比對。
// 下注金額只寫報導中出現過的數字；本站不評論「該不該跟注」，也不提供即時牌局建議。

export interface ReplayPlayer { name: string; cards: [string, string]; note: string }
export interface ReplayStreet { action: string; plain: string }
export interface Replay {
  slug: string;
  year: number;
  event: string;
  title: string;
  question: string;
  one: string;
  players: [ReplayPlayer, ReplayPlayer];
  board: [string, string, string, string, string];
  /** 這手牌實際有沒有攤牌；沒有攤牌時，河牌勝率只代表「如果攤牌」 */
  showdown: boolean;
  streets: { preflop: ReplayStreet; flop: ReplayStreet; turn: ReplayStreet; river: ReplayStreet };
  result: string;
  lesson: string;
  myth: string;
  cardsSource: string;
  sources: string[];
}

export const REPLAYS: Replay[] = [
  {
    slug: '1988-chan-seidel', year: 1988, event: '1988 WSOP 主賽事・最後一手',
    title: '陳強 vs. Erik Seidel：翻牌就成順子，對手卻以為自己領先',
    question: '翻牌後只剩極少數牌能救，對手為什麼還敢全下？',
    one: '翻牌前 Seidel 其實略占上風，但翻牌三張一開，他的勝率就從五成多掉到只剩約 3%。他看不到對手的牌，只看到自己有頂對。',
    players: [
      { name: '陳強（Johnny Chan）', cards: ['Jc', '9c'], note: '連續第二年衝擊世界冠軍' },
      { name: 'Erik Seidel', cards: ['Qc', '7h'], note: '第一次參加大型錦標賽' },
    ],
    board: ['Qs', 'Th', '8d', '2s', '6d'],
    showdown: true,
    streets: {
      preflop: { action: '陳強在按鈕位跟注大盲，Seidel 過牌。', plain: '兩手都是普通牌。Q 高的 Seidel 略占上風，但差距不大。' },
      flop: { action: 'Q♠ 10♥ 8♦。Seidel 過牌，陳強下注 40,000，Seidel 加注到 90,000，陳強只跟注。', plain: '陳強的 J-9 剛好接成 8-9-10-J-Q 順子，是這個牌面最大的牌。Seidel 拿到「頂對 Q」，自以為領先。' },
      turn: { action: '2♠。雙方過牌。', plain: '陳強故意不下注，讓對手繼續以為自己落後的是他。' },
      river: { action: '6♦。Seidel 全下，陳強立刻跟注。', plain: '到了轉牌，已經沒有任何一張河牌能讓 Seidel 贏，只是他不知道。' },
    },
    result: '陳強以順子贏下這手牌，連續兩年獲得 WSOP 主賽事冠軍；這手牌後來被電影《Rounders》重現。',
    lesson: '勝率是在「看得到所有牌」時算出來的。玩家在桌上看不到對手的牌，所以會在勝率接近 0% 時還投入全部籌碼。',
    myth: '「頂對很大，應該全下」——牌力是相對的；同一個 Q 在別的牌面是好牌，在 Q-10-8 這種連張牌面就可能已經落後。',
    cardsSource: '底牌、公共牌與花色依 VegasSlotsOnline 整理；行動與金額另見 Card Player 1988 年回顧與拉斯維加斯太陽報當年報導。',
    sources: ['vso-chan-seidel', 'cp-1988'],
  },
  {
    slug: '2000-ferguson-cloutier', year: 2000, event: '2000 WSOP 主賽事・最後一手',
    title: 'Chris Ferguson vs. T.J. Cloutier：被壓制的 A-9 在河牌追上',
    question: '翻牌前就全下，落後的一方到底還有多少機會？',
    one: '兩人都有 A，但 Cloutier 的 Q 比 Ferguson 的 9 大。翻牌前全下時 Ferguson 明顯落後，最後一張牌偏偏是 9。',
    players: [
      { name: 'Chris Ferguson', cards: ['As', '9c'], note: '當年同時拿下另一條金手鍊' },
      { name: 'T.J. Cloutier', cards: ['Ad', 'Qc'], note: '資深職業玩家，第四次進入主賽事決賽桌' },
    ],
    board: ['2h', 'Kc', '4h', 'Kh', '9h'],
    showdown: true,
    streets: {
      preflop: { action: 'Cloutier 全下，Ferguson 想了很久後跟注。', plain: '雙方都有 A，比的是第二張牌：Q 大於 9，這叫「被壓制」（dominated）。Ferguson 要贏，通常需要公共牌出現 9。' },
      flop: { action: '2♥ K♣ 4♥。', plain: '沒有人中牌，Cloutier 的 Q 仍然比較大，Ferguson 的機會變得更少。' },
      turn: { action: 'K♥。', plain: '公共牌出現一對 K，雙方都變成「K 一對、A 踢腳」，接著比第三張；Q 仍贏 9。' },
      river: { action: '9♥。', plain: '最後一張牌是 9，Ferguson 變成兩對（K 和 9），反敗為勝。' },
    },
    result: 'Ferguson 贏得 2000 年主賽事冠軍。這手牌常被拿來說明「機率小不等於不會發生」。',
    lesson: '翻牌前領先的一方，到了轉牌時勝率更高，但在河牌前都不是 100%。單一手牌的結果不能證明誰的決定比較好。',
    myth: '「他贏了，所以跟注是對的」——用結果評價決定是常見錯誤；要看的是當下的勝率與底池賠率，而不是最後發出哪張牌。',
    cardsSource: '底牌與點數依 Card Player 報導；翻牌、轉牌花色見公開題庫整理，河牌 9♥ 見 Card Player 2001 年主賽事報導中的回顧（C 級，尚未找到官方牌譜）。',
    sources: ['cp-2000', 'cp-2001-recall', 'wiki-wsop-2000'],
  },
  {
    slug: '2003-moneymaker-bluff', year: 2003, event: '2003 WSOP 主賽事・單挑',
    title: 'Moneymaker 的「世紀詐唬」：只有 K 高，卻讓對手棄牌',
    question: '牌比較差，為什麼還能贏下底池？',
    one: '到了河牌，Farha 的一對 9 其實 100% 領先。Moneymaker 只有 K 高，卻用一次全下讓對手自己放棄。',
    players: [
      { name: 'Chris Moneymaker', cards: ['Ks', '7h'], note: '業餘玩家，從線上衛星賽取得參賽資格' },
      { name: 'Sam Farha', cards: ['Qs', '9h'], note: '經驗豐富的職業玩家' },
    ],
    board: ['9s', '6s', '2d', '8s', '3h'],
    showdown: false,
    streets: {
      preflop: { action: 'Moneymaker 加注到 100,000，Farha 跟注。', plain: 'K 高對 Q 高，兩手牌差距不大。' },
      flop: { action: '9♠ 6♠ 2♦。雙方過牌。', plain: 'Farha 中了頂對 9，大幅領先。Moneymaker 只有後門同花與順子的可能。' },
      turn: { action: '8♠。Farha 下注 300,000，Moneymaker 加注到 800,000，Farha 跟注。', plain: '第三張黑桃出現：Moneymaker 有 K 高同花聽牌和順子聽牌，Farha 也有 Q 高同花聽牌。Farha 仍領先，但 Moneymaker 有不少牌能逆轉。' },
      river: { action: '3♥。Farha 過牌，Moneymaker 全下，Farha 思考很久後棄牌。', plain: '所有聽牌都落空，Farha 的一對 9 這時 100% 領先。可是他看不到 Moneymaker 的牌，最後選擇放棄。' },
    },
    result: '這手牌沒有攤牌，Moneymaker 拿下底池，取得大幅籌碼領先，並在之後贏得冠軍。他以線上衛星賽資格奪冠，帶動了後來的「Moneymaker 效應」撲克熱潮。',
    lesson: '撲克的勝負有兩條路：攤牌時牌比較大，或讓對手先放棄。勝率表只算得到第一條路；第二條路取決於下注與資訊，這正是撲克和輪盤、百家樂最大的不同。',
    myth: '「詐唬成功代表詐唬是好策略」——這只是一次結果。同樣的全下如果被跟注，Moneymaker 會輸掉一大半籌碼。',
    cardsSource: '底牌、公共牌與花色依 VegasSlotsOnline 與 Card Player 整理；行動金額依 PokerNews 與 VegasSlotsOnline。',
    sources: ['vso-moneymaker', 'cp-2003', 'pn-bluff'],
  },
  {
    slug: '2003-moneymaker-farha-final', year: 2003, event: '2003 WSOP 主賽事・最後一手',
    title: 'Moneymaker vs. Farha 最後一手：5-4 翻出兩對',
    question: '一般認為很弱的起手牌，為什麼最後拿下世界冠軍？',
    one: '翻牌前 J-10 明顯領先 5-4，但翻牌 J-5-4 讓 5-4 變成兩對，一口氣把勝率翻過來。',
    players: [
      { name: 'Chris Moneymaker', cards: ['5d', '4s'], note: '籌碼大幅領先' },
      { name: 'Sam Farha', cards: ['Jh', 'Td'], note: '前一手被詐唬後籌碼落後' },
    ],
    board: ['Js', '5s', '4c', '8d', '5h'],
    showdown: true,
    streets: {
      preflop: { action: 'Farha 加注到 100,000，Moneymaker 跟注。', plain: 'J-10 兩張都比 5-4 大，翻牌前 Farha 領先。' },
      flop: { action: 'J♠ 5♠ 4♣。Moneymaker 過牌，Farha 下注 175,000，Moneymaker 加注，Farha 全下，Moneymaker 跟注。', plain: 'Farha 中了頂對 J，Moneymaker 中了兩對 5 和 4。勝率瞬間翻轉。' },
      turn: { action: '8♦。', plain: 'Farha 還有幾張河牌可以逆轉，下方「補牌」列出每一張；其餘的牌都會讓 Moneymaker 獲勝。' },
      river: { action: '5♥。', plain: 'Moneymaker 變成葫蘆（三條 5 帶一對 4），贏得冠軍。' },
    },
    result: 'Moneymaker 從線上衛星賽取得參賽資格，最後贏得 2003 年主賽事冠軍，被稱為撲克熱潮的起點。',
    lesson: '翻牌前「好牌」與「爛牌」的差距，往往沒有一般人想像的大；真正的大落差常在翻牌後出現。',
    myth: '「5-4 是爛牌，永遠不該玩」——起手牌的平均勝率較低，但某些牌面會讓它一次變成大牌；這是「機率」而不是「好壞」。',
    cardsSource: '底牌與翻牌依 Card Player 與 SoMuchPoker；轉牌 8♦、河牌 5♥ 依 CNN 報導（CNN 原文把 Moneymaker 的 4 寫成梅花，與其他來源及翻牌 4♣ 衝突，本站採 4♠）。',
    sources: ['cp-2003', 'somuch-moneymaker', 'cnn-moneymaker'],
  },
  {
    slug: '2005-hachem-dannenmann', year: 2005, event: '2005 WSOP 主賽事・最後一手',
    title: 'Joe Hachem vs. Steve Dannenmann：7-3 翻出順子',
    question: '翻牌前被壓制的 7-3，翻牌後到底剩幾張牌能輸？',
    one: '翻牌前 A-3 比 7-3 好很多，但翻牌 6-5-4 讓 7-3 直接成順子。對手到河牌只剩極少數牌能平手。',
    players: [
      { name: 'Joe Hachem', cards: ['7c', '3s'], note: '澳洲前脊骨神經醫師' },
      { name: 'Steve Dannenmann', cards: ['Ad', '3c'], note: '同樣是第一次打進主賽事決賽桌的新面孔' },
    ],
    board: ['6h', '5d', '4d', 'As', '4c'],
    showdown: true,
    streets: {
      preflop: { action: 'Dannenmann 加注到 700,000，Hachem 跟注。', plain: '兩人都有 3，但 A 遠大於 7，翻牌前 Dannenmann 大幅領先。' },
      flop: { action: '6♥ 5♦ 4♦。Hachem 過牌，Dannenmann 下注 700,000，Hachem 加注到 1,700,000，Dannenmann 跟注。', plain: 'Hachem 的 7-3 接成 3-4-5-6-7 順子，局勢瞬間反轉。' },
      turn: { action: 'A♠。Hachem 下注 2,000,000，Dannenmann 加注到 5,000,000，Hachem 全下，Dannenmann 跟注。', plain: 'Dannenmann 中了頂對 A，又像是有順子聽牌，以為自己很強；下方「補牌」會列出他還剩哪幾張牌。' },
      river: { action: '4♣。', plain: 'Hachem 以 7 高順子贏下冠軍。' },
    },
    result: 'Hachem 擊敗 5,619 名參賽者，贏得 750 萬美元冠軍獎金。',
    lesson: '「被壓制」說的是翻牌前；翻牌後的五張公共牌才決定誰真正領先。看懂每條街勝率怎麼變，比記住起手牌排名更重要。',
    myth: '「A 大的牌一定比較好」——A-3 和 7-3 共用一張 3，這讓 7-3 的順子可能性反而更高。',
    cardsSource: '底牌、公共牌、花色與行動金額依 Card Player 2005 年主賽事即時報導。',
    sources: ['cp-2005-live', 'pn-2005'],
  },
];

export const replayBySlug = (s: string) => REPLAYS.find((r) => r.slug === s);
