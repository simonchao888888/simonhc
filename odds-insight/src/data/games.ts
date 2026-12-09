// games / game_categories / game_variants / probability_results meta
import type { ArtKey } from '../components/art';

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';
export type VerifyStatus = '官方規則＋獨立精確計算' | '條件式成立' | '第三方資料・待獨立驗證' | '仍未確認';

export const GRADE_INFO: Record<Grade, { name: string; desc: string }> = {
  S: { name: 'S 級', desc: '官方規則＋獨立精確計算' },
  A: { name: 'A 級', desc: '可信來源＋可重現公式，附完整條件' },
  B: { name: 'B 級', desc: '可重現模擬＋信賴區間' },
  C: { name: 'C 級', desc: '第三方資料，尚待獨立驗證' },
  D: { name: 'D 級', desc: '來源不足或未查證' },
};

/** Evidence meta for each computed result in engine/registry.ts */
export const RESULT_META: Record<string, { grade: Grade; status: VerifyStatus; sources: string[]; audited: string; note?: string }> = {
  'baccarat-8d-banker': { grade: 'S', status: '官方規則＋獨立精確計算', sources: ['ma-baccarat', 'ma-205cmr147', 'woo'], audited: '2026-12-09' },
  'baccarat-8d-player': { grade: 'S', status: '官方規則＋獨立精確計算', sources: ['ma-baccarat', 'woo'], audited: '2026-12-09' },
  'baccarat-8d-tie8': { grade: 'S', status: '官方規則＋獨立精確計算', sources: ['ma-baccarat'], audited: '2026-12-09', note: '麻州規則為「至少 8:1」；8:1 為最低派彩版本。' },
  'baccarat-8d-tie9': { grade: 'A', status: '條件式成立', sources: ['wiki-baccarat'], audited: '2026-12-09', note: '9:1 版本未取得特定司法管轄區官方文件。' },
  'baccarat-8d-ezBanker': { grade: 'S', status: '官方規則＋獨立精確計算', sources: ['ma-baccarat', 'nv-ez'], audited: '2026-12-09' },
  'baccarat-8d-dragon7': { grade: 'S', status: '官方規則＋獨立精確計算', sources: ['ma-baccarat', 'nv-ez'], audited: '2026-12-09' },
  'baccarat-8d-panda8': { grade: 'S', status: '官方規則＋獨立精確計算', sources: ['ma-baccarat', 'nv-ez', 'lva-ez'], audited: '2026-12-09', note: '麻州規則 Sec. 8(a)(2) 對 Panda 8 時閒注結算的文字有內部不一致，已列入人工審稿。本站以「閒注照常 1:1」建模，不影響 Panda 8 旁注本身。' },
  'baccarat-8d-playerPair': { grade: 'A', status: '條件式成立', sources: ['woo'], audited: '2026-12-09', note: '11:1 為常見派彩，未取得官方文件。' },
  'roulette-eu-even': { grade: 'A', status: '條件式成立', sources: ['ma-rules-index'], audited: '2026-12-09' },
  'roulette-eu-straight': { grade: 'A', status: '條件式成立', sources: ['ma-rules-index'], audited: '2026-12-09' },
  'roulette-fr-partage': { grade: 'A', status: '條件式成立', sources: ['woo'], audited: '2026-12-09' },
  'roulette-fr-prison': { grade: 'A', status: '條件式成立', sources: ['woo'], audited: '2026-12-09', note: '常見引用的 1.35%（1/74）對應 La Partage 或「多次入獄」規則；單次入獄且再遇零即輸時為 19/1369 ≈ 1.388%。' },
  'roulette-us-even': { grade: 'A', status: '條件式成立', sources: ['ma-rules-index'], audited: '2026-12-09' },
  'roulette-us-topline': { grade: 'A', status: '條件式成立', sources: ['ma-rules-index'], audited: '2026-12-09' },
  'roulette-3z-even': { grade: 'A', status: '條件式成立', sources: [], audited: '2026-12-09', note: '三零輪盤的實際派彩未取得官方文件，以標準派彩建模。' },
  'sicbo-small': { grade: 'A', status: '條件式成立', sources: [], audited: '2026-12-09' },
  'sicbo-single': { grade: 'A', status: '條件式成立', sources: [], audited: '2026-12-09' },
  'sicbo-anytriple30': { grade: 'A', status: '條件式成立', sources: [], audited: '2026-12-09', note: '派彩表因場館而異（常見 24:1 或 30:1），此處為假設版本。' },
  'craps-pass': { grade: 'A', status: '條件式成立', sources: ['ma-rules-index'], audited: '2026-12-09' },
  'craps-dontpass': { grade: 'A', status: '條件式成立', sources: ['ma-rules-index'], audited: '2026-12-09' },
  'craps-any7': { grade: 'A', status: '條件式成立', sources: ['ma-rules-index'], audited: '2026-12-09' },
  'tcp-pairplus-40-30-6-4-1': { grade: 'A', status: '條件式成立', sources: [], audited: '2026-12-09' },
  'tcp-pairplus-40-30-6-3-1': { grade: 'A', status: '條件式成立', sources: [], audited: '2026-12-09' },
  'fish-prawn-crab': { grade: 'A', status: '條件式成立', sources: [], audited: '2026-12-09' },
};

export interface Topic { name: string; slug?: string; status: '研究完成' | '部分完成' | '研究中' | '目錄' }
export interface Category { slug: string; zh: string; en: string; art: ArtKey; blurb: string; topics: Topic[] }

export const CATEGORIES: Category[] = [
  { slug: 'baccarat', zh: '百家樂', en: 'Baccarat', art: 'baccarat', blurb: '固定補牌規則下的有限牌組組合數學，最適合入門「勝率 ≠ 期望值」。', topics: [
    { name: '標準百家樂（8 副牌）', slug: 'baccarat', status: '研究完成' }, { name: '六副牌版本', slug: 'baccarat', status: '研究完成' }, { name: 'EZ Baccarat 免佣', slug: 'baccarat', status: '研究完成' }, { name: 'Dragon 7 / Panda 8 旁注', slug: 'baccarat', status: '研究完成' }, { name: 'Super 6 免佣', status: '部分完成' }, { name: '迷你百家樂', status: '目錄' }, { name: '龍虎', status: '研究中' }, { name: '對子旁注', slug: 'baccarat', status: '部分完成' } ] },
  { slug: 'blackjack', zh: '21 點', en: 'Blackjack', art: 'blackjack', blurb: '玩家決策會改變期望值，必須以完整策略模型計算，不能套用固定勝率。', topics: [
    { name: '莊家最終點數分布', slug: 'blackjack', status: '部分完成' }, { name: '天生 21 點機率', slug: 'blackjack', status: '研究完成' }, { name: '基本策略莊家優勢', status: '研究中' }, { name: 'Spanish 21', status: '目錄' }, { name: 'Pontoon', status: '目錄' }, { name: 'S17 / H17 規則差異', slug: 'blackjack', status: '部分完成' } ] },
  { slug: 'roulette', zh: '輪盤', en: 'Roulette', art: 'roulette', blurb: '單零、雙零、三零與法式規則，用最簡單的分數看懂莊家優勢從哪來。', topics: [
    { name: '歐式單零', slug: 'roulette', status: '研究完成' }, { name: '美式雙零', slug: 'roulette', status: '研究完成' }, { name: '三零輪盤', slug: 'roulette', status: '研究完成' }, { name: 'La Partage', slug: 'roulette', status: '研究完成' }, { name: 'En Prison', slug: 'roulette', status: '研究完成' } ] },
  { slug: 'dice', zh: '骰子遊戲', en: 'Dice Games', art: 'dice', blurb: '216 種三骰結果與 36 種雙骰結果，可以完整枚舉、逐一驗證。', topics: [
    { name: '骰寶（大小、單骰、圍骰）', slug: 'sic-bo', status: '研究完成' }, { name: 'Craps', slug: 'craps', status: '研究完成' }, { name: 'Bac Bo', status: '研究中' }, { name: '魚蝦蟹', slug: 'fish-prawn-crab', status: '研究完成' } ] },
  { slug: 'poker', zh: '撲克', en: 'Poker', art: 'poker', blurb: '對莊遊戲可算莊家優勢；玩家對玩家的撲克則看抽水與賽局理論。', topics: [
    { name: '三張撲克 Pair Plus', slug: 'three-card-poker', status: '研究完成' }, { name: '三張撲克 Ante/Play', status: '研究中' }, { name: '德州撲克起手牌機率', slug: 'texas-holdem', status: '研究完成' }, { name: '奧馬哈', status: '目錄' }, { name: '加勒比撲克', status: '目錄' }, { name: '牌九撲克', status: '目錄' } ] },
  { slug: 'electronic', zh: '電子遊戲', en: 'Electronic Games', art: 'electronic', blurb: 'RTP 是長期理論值；電子撲克依賴最佳策略，老虎機則取決於未公開的派彩設定。', topics: [
    { name: 'Jacks or Better 9/6', slug: 'video-poker', status: '部分完成' }, { name: '五張牌型發牌機率', slug: 'video-poker', status: '研究完成' }, { name: 'Deuces Wild', status: '目錄' }, { name: 'Bonus Poker', status: '目錄' }, { name: '老虎機 RTP 與波動', slug: 'slots', status: '部分完成' }, { name: '累積獎池', status: '研究中' } ] },
  { slug: 'japan', zh: '日本遊技機', en: 'Pachinko & Pachislot', art: 'pachinko', blurb: '柏青哥、柏青嫂與公營競技屬不同法律框架，本站先建立制度研究，不發布未經查證的出玉率。', topics: [
    { name: '柏青哥制度與分類', slug: 'pachinko', status: '部分完成' }, { name: '柏青嫂', status: '目錄' }, { name: '日本公營競技', status: '研究中' }, { name: '日本 IR 制度', slug: 'pachinko', status: '部分完成' } ] },
  { slug: 'lottery', zh: '彩券', en: 'Lottery', art: 'lottery', blurb: '中獎機率可以精確計算；總返還率則取決於獎金分配規則與累積獎金。', topics: [
    { name: '威力彩', slug: 'lottery-tw', status: '部分完成' }, { name: '大樂透', slug: 'lottery-tw', status: '部分完成' }, { name: '今彩539', slug: 'lottery-tw', status: '部分完成' }, { name: 'Powerball', slug: 'lottery-tw', status: '部分完成' }, { name: 'EuroMillions', slug: 'lottery-tw', status: '部分完成' }, { name: '刮刮樂', status: '目錄' }, { name: 'Keno', status: '目錄' } ] },
  { slug: 'sports', zh: '競技與浮動派彩', en: 'Sports & Pari-mutuel', art: 'sports', blurb: '賠率內含抽成（overround）；共同獎池則由主辦方先抽取固定比例。', topics: [
    { name: '賠率與隱含機率', slug: 'sports-odds', status: '部分完成' }, { name: '共同獎池（Pari-mutuel）', slug: 'sports-odds', status: '部分完成' }, { name: '賽馬', status: '目錄' }, { name: '競輪', status: '目錄' }, { name: '競艇', status: '目錄' }, { name: '預測模型與統計誤差', status: '研究中' } ] },
  { slug: 'asian', zh: '亞洲傳統遊戲', en: 'Asian Traditional Games', art: 'asian', blurb: '許多傳統遊戲有地區規則差異；結構相同者（如魚蝦蟹與骰寶單骰）可直接共用數學模型。', topics: [
    { name: '魚蝦蟹', slug: 'fish-prawn-crab', status: '研究完成' }, { name: '牌九（骨牌）', status: '目錄' }, { name: '麻將組合數學', status: '研究中' }, { name: '番攤', status: '目錄' } ] },
];

export interface GameRecord {
  slug: string; zh: string; en: string; category: string; art: ArtKey;
  summary: string; origin: string; history: string; culture: string;
  rules: string[]; variants: { name: string; region: string; diff: string }[];
  settlement: string; resultIds: string[];
  denominator: string; formulas: { title: string; tex: string; note?: string }[];
  method: string; mistakes: string[]; limitations: string[];
  sources: string[]; officialRule: string; audited: string; grade: Grade;
  corrections: { date: string; text: string }[];
  lessons: string[];
  unconfirmed: { item: string; missing: string }[];
  depth: 'full' | 'partial';
}

export const GAMES: GameRecord[] = [
  {
    slug: 'baccarat', zh: '百家樂', en: 'Baccarat (Punto Banco)', category: 'baccarat', art: 'baccarat', depth: 'full',
    summary: '比較「莊」「閒」兩手牌的點數個位數，誰接近 9 誰勝。補牌規則完全固定，玩家唯一的決定是下注在哪裡。',
    origin: '常見說法認為源自 15 世紀前後的義大利與法國紙牌遊戲，後在法國發展出 Chemin de fer 與 Baccarat Banque。',
    history: '現代賭場常見的 Punto Banco 版本由莊家依規則代為補牌，20 世紀後在美洲與亞洲普及，並成為亞洲綜合度假村最重要的桌上遊戲之一。',
    culture: '在亞洲市場，百家樂與「路單」文化緊密相連。數學上每一局在洗牌後幾乎獨立，路單無法改變下一局的機率結構（有限牌組的微小條件機率效果除外）。',
    rules: ['牌面點數：A＝1、2–9 依面值、10/J/Q/K＝0；合計只取個位數。', '首兩張任一方為 8 或 9（天生牌）時，雙方都不補牌。', '閒家 0–5 點補第三張，6–7 點停牌。', '閒家停牌時，莊家 0–5 點補牌、6–7 點停牌。', '閒家補牌時，莊家依「莊家點數 × 閒家第三張」補牌表決定（見研究模式）。', '莊注勝出時通常抽取 5% 佣金；和局時莊、閒注退回。'],
    variants: [
      { name: '標準 8 副牌（抽佣 5%）', region: '美國麻州規則、亞洲常見', diff: '本頁基準版本' },
      { name: '6 副牌', region: '各地', diff: '莊家優勢差異在 0.01 個百分點以內' },
      { name: 'EZ Baccarat 免佣', region: '美國、亞洲', diff: '莊三張 7 點勝出時莊注平手退回' },
      { name: 'Super 6 免佣', region: '亞洲', diff: '莊 6 點勝出只付 1:2' },
      { name: '和局 9:1', region: '部分歐洲場館（未取得官方文件）', diff: '和注莊家優勢由 14.36% 降至 4.84%' },
    ],
    settlement: '每一局為一個完整結算單位。莊注、閒注在和局時退回（淨損益 0），因此這兩種注有三種結果：淨贏、淨輸、打平。',
    resultIds: ['baccarat-8d-banker', 'baccarat-8d-player', 'baccarat-8d-tie8', 'baccarat-8d-tie9', 'baccarat-8d-ezBanker', 'baccarat-8d-dragon7', 'baccarat-8d-panda8', 'baccarat-8d-playerPair'],
    denominator: '416 × 415 × 414 × 413 × 412 × 411 = 4,998,398,275,503,360 種 6 張牌排列（未用到的牌位以剩餘牌數延伸，統一分母）',
    formulas: [
      { title: '莊注期望值', tex: 'EV = 0.95·P(莊勝) − 1·P(閒勝) + 0·P(和)', note: '和局淨損益為 0，不可以「排除和局」後再當成分母，否則會得到不同口徑的 1.17%。' },
      { title: '莊家優勢', tex: 'HE = −EV ÷ 1（初始下注）' },
      { title: '和注 8:1', tex: 'EV = 8·P(和) − 1·(1 − P(和))' },
      { title: '組合權重', tex: 'w = Π 剩餘牌數ᵢ ；P = w ÷ 4,998,398,275,503,360' },
    ],
    method: '精確枚舉：依序列舉閒 1、閒 2、莊 1、莊 2 與可能的第三張牌，所有權重以 BigInt 整數計算、以分數保存，最後才轉成小數。另以 Python Fraction 機率樹獨立重算，兩者分數逐位相同。',
    mistakes: ['「莊勝率 45.86%，所以只要下莊就有優勢」——勝率不等於期望值，5% 佣金把莊注變成負期望值。', '「看路單可以預測下一局」——洗牌後每局近乎獨立，路單只是歷史紀錄。', '「和局機率約 1/10，派 8 倍很划算」——9.5156% × 9 ≈ 0.856，每下 1 元長期約只回收 0.856 元。'],
    limitations: ['只計算整副牌從頭發起的「平均」機率；未計算牌靴進行中的條件機率。', '佣金四捨五入規則（例如進位到 0.25 美元）未納入。', '旁注派彩以列出的官方或常見版本為準，其他場館可能不同。'],
    sources: ['ma-baccarat', 'nv-ez', 'ma-205cmr147', 'woo', 'lva-ez', 'wiki-baccarat'],
    officialRule: 'Massachusetts Gaming Commission《Rules of the Game: Baccarat》2024-04-11 版（6–8 副牌、和局至少 8:1）', audited: '2026-12-09', grade: 'S',
    corrections: [{ date: '2026-12-09', text: '原 AP04 版本將 Demo 基準值列為「已驗證」；V2.0 改為以官方規則＋雙語言精確枚舉取得 S 級後才發布。' }],
    lessons: ['probability-basics', 'win-rate-vs-ev', 'house-edge', 'baccarat-combinatorics'],
    unconfirmed: [{ item: '龍虎（Dragon Tiger）', missing: '和局處理方式（退一半或全輸）與牌副數因場館而異，尚未取得官方規則文件。' }],
  },
  {
    slug: 'roulette', zh: '輪盤', en: 'Roulette', category: 'roulette', art: 'roulette', depth: 'full',
    summary: '球落入 37、38 或 39 個號碼格之一。所有注型都用「36 格計算的派彩」，多出來的零格就是莊家優勢的來源。',
    origin: '現代輪盤在 18 世紀法國成形；單零輪盤在 19 世紀的德國與摩納哥推廣。',
    history: '美式雙零輪盤保留了較早期的設計；部分場館近年推出三零輪盤，在相同派彩下莊家優勢更高。',
    culture: '歐洲賭場常見 La Partage（遇零退一半）或 En Prison（遇零入獄）規則，只適用於 1:1 的外圍注。',
    rules: ['號碼 1–36 加上 0（單零）、0 與 00（雙零）、或 0/00/000（三零）。', '單號付 35:1、雙號 17:1、街注 11:1、角注 8:1、六號線 5:1、打 2:1、紅黑等 1:1。', '外圍注開出零時預設全輸；法式規則可能退一半或入獄。'],
    variants: [
      { name: '歐式單零', region: '歐洲、亞洲', diff: '所有注型優勢 1/37 ≈ 2.70%' },
      { name: '美式雙零', region: '美國', diff: '1/19 ≈ 5.26%；五號線 7.89%' },
      { name: '三零', region: '部分美國場館', diff: '3/39 ≈ 7.69%' },
      { name: '法式 La Partage', region: '法國等', diff: '外圍注 1/74 ≈ 1.35%' },
      { name: '法式 En Prison（單次入獄）', region: '法國等', diff: '19/1369 ≈ 1.39%' },
    ],
    settlement: '每轉一次為一個結算單位；En Prison 的入獄注可能跨兩轉才結算，分母仍為「初始下注 1 單位」。',
    resultIds: ['roulette-eu-even', 'roulette-eu-straight', 'roulette-us-even', 'roulette-us-topline', 'roulette-3z-even', 'roulette-fr-partage', 'roulette-fr-prison'],
    denominator: '單零 37、雙零 38、三零 39 個等機率號碼格',
    formulas: [
      { title: '任一注型（覆蓋 k 格、淨派彩 b:1）', tex: 'EV = (k·(b+1) − N) ÷ N', note: '標準派彩下 k·(b+1) = 36，因此 EV = −(N−36)/N。' },
      { title: 'La Partage', tex: 'EV = 18/37 − 18/37 − ½·1/37 = −1/74' },
      { title: 'En Prison（單次）', tex: 'EV = −(1/37)·(19/37) = −19/1369' },
    ],
    method: '封閉公式＋精確分數；自動化測試同時驗證 P(淨贏)＋P(淨輸)＋P(打平)＝1。',
    mistakes: ['「紅色連開 10 次，下一次黑色機率更高」——賭徒謬誤，每轉獨立。', '「押越多號碼越安全」——覆蓋更多號碼提高勝率，但期望值不變。', '「En Prison 都是 1.35%」——取決於入獄次數與再遇零的處理。'],
    limitations: ['假設輪盤公平且各格機率相等；實體設備偏差不在研究範圍內。'],
    sources: ['ma-rules-index', 'woo'], officialRule: '各司法管轄區規則不同；本頁以標準派彩建模，法式規則版本分別列出', audited: '2026-12-09', grade: 'A',
    corrections: [{ date: '2026-12-09', text: 'En Prison 拆分為「單次入獄」與「1/74 版本」兩個規則版本，不再共用 1.35%。' }],
    lessons: ['probability-basics', 'house-edge', 'roulette-probability'],
    unconfirmed: [],
  },
  {
    slug: 'sic-bo', zh: '骰寶', en: 'Sic Bo', category: 'dice', art: 'dice', depth: 'full',
    summary: '三顆骰子共 6³ = 216 種等機率結果，每一種注型都能完整枚舉。',
    origin: '源自中國的傳統骰子遊戲，在澳門與東南亞賭場普及。',
    history: '各地派彩表差異很大，尤其是點數注與圍骰注，因此骰寶最能說明「同名遊戲 ≠ 同一數學」。',
    culture: '「大小」是最常見的注型；圍骰（三顆相同）時大小通殺是莊家優勢的主要來源。',
    rules: ['小：總和 4–10 且非圍骰，付 1:1；大：11–17 且非圍骰，付 1:1。', '單骰號碼：出現 1 顆付 1:1、2 顆付 2:1、3 顆付 3:1。', '全圍、指定圍骰、點數注的派彩依場館派彩表而定。'],
    variants: [{ name: '示例派彩表（本站假設）', region: '非特定場館', diff: '全圍 30:1、指定圍骰 180:1、點數 4 付 60:1' }, { name: '其他常見派彩', region: '各地', diff: '全圍 24:1、指定圍骰 150:1 等，優勢大幅不同' }],
    settlement: '每局為一個結算單位，無平手結果。',
    resultIds: ['sicbo-small', 'sicbo-single', 'sicbo-anytriple30'],
    denominator: '216 種三骰排列',
    formulas: [{ title: '大小', tex: 'P(小) = 105/216；EV = 105/216 − 111/216 = −6/216' }, { title: '單骰', tex: 'EV = [75·1 + 15·2 + 1·3 − 125] ÷ 216 = −17/216' }],
    method: '列舉 216 種結果並逐一結算；結果以精確分數保存。',
    mistakes: ['「單骰有 3 顆骰子，命中機率是 1/2」——實際至少出現 1 顆的機率為 91/216 ≈ 42.1%。'],
    limitations: ['派彩表為假設版本，使用者應以場館公告為準。'],
    sources: [], officialRule: '尚未取得特定司法管轄區派彩表官方文件', audited: '2026-12-09', grade: 'A',
    corrections: [], lessons: ['probability-basics', 'house-edge'],
    unconfirmed: [{ item: '各地點數注與指定雙骰派彩', missing: '需要每個場館的官方派彩表。' }],
  },
  {
    slug: 'craps', zh: '花旗骰', en: 'Craps', category: 'dice', art: 'dice', depth: 'full',
    summary: '兩顆骰子 36 種結果；Pass Line 是多階段結算遊戲，必須先處理「建立點數」後的條件機率。',
    origin: '由英國的 Hazard 演變而來，19 世紀於美國發展成現代 Craps。',
    history: '20 世紀賭場加入 Don\'t Pass 的「Bar 12」規則，讓反向注也保有莊家優勢。',
    culture: '美國賭場中最具社交氣氛的桌上遊戲之一。',
    rules: ['出場擲（come-out）擲出 7 或 11：Pass 贏；2、3、12：Pass 輸。', '擲出 4、5、6、8、9、10 成為「點數」，之後先擲出點數則 Pass 贏，先擲出 7 則輸。', "Don't Pass 大致相反，但出場擲 12 為平手（Bar 12）。"],
    variants: [{ name: 'Field 12 點付 2:1', region: '各地', diff: '優勢 5.56%' }, { name: 'Field 12 點付 3:1', region: '各地', diff: '優勢 2.78%' }],
    settlement: 'Pass Line 一筆注可能跨越多次擲骰，但分母仍是「一筆完整結算的初始下注」。',
    resultIds: ['craps-pass', 'craps-dontpass', 'craps-any7'],
    denominator: '36 種雙骰結果＋點數階段的條件機率',
    formulas: [{ title: 'Pass Line 勝率', tex: 'P = 8/36 + Σ P(點數ₖ)·wₖ/(wₖ+6) = 244/495' }, { title: '莊家優勢', tex: 'HE = 1 − 2·244/495 = 7/495 ≈ 1.414%' }],
    method: '封閉公式＋精確分數。',
    mistakes: ['把 Pass Line 的單次擲骰勝率當成整筆注的勝率。'],
    limitations: ['未計算 Odds 加注（無莊家優勢但會改變總投入與波動）。'],
    sources: ['ma-rules-index'], officialRule: '以標準 Craps 規則建模；Field 派彩依場館', audited: '2026-12-09', grade: 'A',
    corrections: [], lessons: ['probability-basics', 'win-rate-vs-ev'], unconfirmed: [],
  },
  {
    slug: 'three-card-poker', zh: '三張撲克', en: 'Three Card Poker', category: 'poker', art: 'poker', depth: 'full',
    summary: 'Pair Plus 注只看自己的三張牌，C(52,3) = 22,100 種組合可完整枚舉。',
    origin: '1990 年代由 Derek Webb 設計並推廣的對莊撲克遊戲。',
    history: '派彩表在不同場館有多種版本，同花派彩 4 或 3 就讓莊家優勢相差約 5 個百分點。',
    culture: '在美國與英國賭場普及；亞洲部分場館也有提供。',
    rules: ['Pair Plus：對子以上即依派彩表付款，與莊家牌無關。', '三張牌排序：同花順 > 三條 > 順子 > 同花 > 對子 > 高牌（三張牌時順子比同花稀有）。'],
    variants: [{ name: '40-30-6-4-1', region: '常見', diff: '優勢 2.32%' }, { name: '40-30-6-3-1', region: '常見', diff: '優勢 7.28%' }],
    settlement: '每局為一個結算單位。', resultIds: ['tcp-pairplus-40-30-6-4-1', 'tcp-pairplus-40-30-6-3-1'],
    denominator: 'C(52,3) = 22,100 種組合',
    formulas: [{ title: 'Pair Plus EV', tex: 'EV = Σ 派彩ₖ·Nₖ/22100 − 16440/22100' }],
    method: '程式完整列舉 22,100 手牌並分類，測試確認每類數量。',
    mistakes: ['以五張撲克的牌型排名套用到三張撲克。'],
    limitations: ['Ante/Play 需要莊家資格與玩家策略的完整枚舉（約 4 億種組合），尚未完成。'],
    sources: [], officialRule: '派彩表依場館', audited: '2026-12-09', grade: 'A', corrections: [], lessons: ['house-edge'],
    unconfirmed: [{ item: 'Ante/Play 莊家優勢', missing: '需完整枚舉玩家 22,100 × 莊家 18,424 種組合並納入 Q-6-4 策略；尚未實作。' }],
  },
  {
    slug: 'blackjack', zh: '21 點', en: 'Blackjack', category: 'blackjack', art: 'blackjack', depth: 'partial',
    summary: '玩家每一步的決策都會改變期望值。在完成完整策略模型以前，本站不發布任何「21 點勝率」或莊家優勢數字。',
    origin: '與法國的 Vingt-et-un 有關，20 世紀在美國賭場定型。',
    history: '1962 年 Edward O. Thorp 出版《Beat the Dealer》，以電腦計算證明有限牌組的條件機率會讓期望值隨牌靴變動，促使賭場增加牌副數與調整規則。',
    culture: '是「規則差異會實質改變數學」的經典例子：S17/H17、3:2/6:5 派彩、可否加倍與分牌都會影響結果。',
    rules: ['目標是點數比莊家接近 21 且不爆牌。', '天生 21 點（A＋10 點牌）通常付 3:2，部分桌付 6:5。', '莊家在 17 點的處理分為 S17（停）與 H17（軟 17 補牌）。'],
    variants: [{ name: 'S17 / H17', region: '各地', diff: '莊家爆牌率與最終分布不同（見下表）' }, { name: '3:2 / 6:5 天生 21', region: '各地', diff: '對玩家期望值影響顯著（尚未量化發布）' }, { name: 'Spanish 21、Pontoon', region: '各地', diff: '牌組與規則不同，需獨立建模' }],
    settlement: '一手牌可能因分牌、加倍產生多筆追加投入，必須以「初始下注」與「總投入」分別建模，不可混用。',
    resultIds: [], denominator: '依策略模型而定（尚未完成）',
    formulas: [{ title: '天生 21 點（d 副牌）', tex: 'P = 2 · (4d/52d) · (16d/(52d−1))' }, { title: '莊家分布（無限副牌近似）', tex: 'f(總點, 軟/硬) 遞迴至 ≥17 或爆牌' }],
    method: '已完成：天生 21 點精確機率、無限副牌莊家最終點數分布（遞迴）。未完成：玩家完整策略期望值。',
    mistakes: ['「21 點勝率約 42%」——這種數字缺少規則、策略、分母與平手處理，無法驗證。', '把分牌後的兩手輸贏當成一筆初始下注的結果。'],
    limitations: ['莊家分布採無限副牌近似，與 6–8 副牌結果有微小差異。'],
    sources: ['uci-thorp'], officialRule: '尚未選定基準規則版本', audited: '2026-12-09', grade: 'D', corrections: [{ date: '2026-12-09', text: '移除舊版通用「21 點勝率」欄位，改為仍未確認。' }],
    lessons: ['ap-history', 'blackjack-decision'],
    unconfirmed: [{ item: '基本策略莊家優勢', missing: '需選定規則版本（牌副數、S17/H17、DAS、投降、再分牌）並完成組合相依策略枚舉。' }, { item: '「勝率」', missing: '需定義是否含平手、是否以初始下注或每手為分母。' }],
  },
  {
    slug: 'video-poker', zh: '電子撲克', en: 'Video Poker (Jacks or Better)', category: 'electronic', art: 'electronic', depth: 'partial',
    summary: '發牌機率可以精確計算；返還率取決於派彩表與「每一手都採最佳保留策略」。',
    origin: '1970 年代後期隨電子遊戲機技術出現，1980 年代普及。',
    history: '因為牌組與派彩表公開，電子撲克是少數可以完整求出最佳策略的機台遊戲。',
    culture: '「9/6」指葫蘆付 9、同花付 6；派彩表每降一級返還率就下降約 1 個百分點。',
    rules: ['發 5 張牌，可保留任意張數後補牌一次（共 32 種保留方式）。', '依最終牌型對照派彩表。'],
    variants: [{ name: '9/6 Jacks or Better', region: '各地', diff: '第三方資料：最佳策略 99.54%' }, { name: '8/5 Jacks or Better', region: '各地', diff: '第三方資料：約 97.3%' }],
    settlement: '每手為一個結算單位，返還率以「每投入 1 單位」計。', resultIds: [],
    denominator: '起手牌 C(52,5) = 2,598,960；每手 32 種保留方式 × 補牌組合',
    formulas: [{ title: '發牌即皇家同花順', tex: 'P = 4 / 2,598,960 ≈ 1 / 649,740' }, { title: '最佳策略返還率', tex: 'RTP = (1/2,598,960) Σ max_hold E[派彩 | 保留]' }],
    method: '已完成：五張牌型的精確發牌機率。未完成：最佳策略返還率的獨立計算（目前僅列第三方數值，C 級）。',
    mistakes: ['把 99.54% 當成任何人都能拿到的返還率——那是每一手都採最佳策略、最大投注的理論值。'],
    limitations: ['本站尚未獨立重算 99.54%。'], sources: ['datagenetics-vp', 'arxiv-vp'], officialRule: '派彩表依機台', audited: '2026-12-09', grade: 'C', corrections: [], lessons: ['rtp'],
    unconfirmed: [{ item: '9/6 JoB 返還率 99.54%', missing: '本站獨立最佳策略求解器尚未完成，目前為第三方資料。' }],
  },
  {
    slug: 'lottery-tw', zh: '彩券（威力彩・大樂透・今彩539）', en: 'Lottery', category: 'lottery', art: 'lottery', depth: 'partial',
    summary: '頭獎機率是純組合數學，可以精確計算；但含累積獎金的總返還率取決於獎金分配規則與銷售額。',
    origin: '台灣公益彩券依《公益彩券發行條例》發行；國際上的 Powerball、EuroMillions 屬跨州／跨國樂透。',
    history: '威力彩採兩區選號（38 選 6、8 選 1）；頭獎與貳獎為浮動獎金，其餘多為固定獎金。',
    culture: '頭獎累積時銷售量大增，但每注中頭獎的機率完全不變。',
    rules: ['威力彩：第一區 1–38 選 6 個、第二區 1–8 選 1 個。', '大樂透：1–49 選 6 個。', '今彩539：1–39 選 5 個。'],
    variants: [{ name: 'Powerball', region: '美國', diff: '69 選 5 × 26 選 1' }, { name: 'EuroMillions', region: '歐洲', diff: '50 選 5 × 12 選 2' }],
    settlement: '每注為一個結算單位。', resultIds: [],
    denominator: 'C(38,6) × 8 = 22,085,448（威力彩）',
    formulas: [{ title: '對中 k 個（第一區）', tex: 'P(k) = C(6,k)·C(32,6−k) / C(38,6)' }],
    method: '組合數學精確計算（BigInt）。',
    mistakes: ['「冷門號碼比較容易開出」——每期獨立開獎。', '「包牌就能提高期望值」——包牌提高中獎機率，也等比例提高成本。'],
    limitations: ['固定獎金金額取自新聞報導（C 級），尚未核對台灣彩券官方規則全文；含頭獎的總返還率仍未確認。'],
    sources: ['ltn-powerlotto', 'moj-law'], officialRule: '台灣彩券官方遊戲規則（尚未逐條核對）', audited: '2026-12-09', grade: 'A', corrections: [], lessons: ['probability-basics'],
    unconfirmed: [{ item: '威力彩含頭獎總返還率', missing: '需要官方獎金分配比例、當期銷售額與累積獎金。' }],
  },
  {
    slug: 'texas-holdem', zh: '德州撲克', en: "Texas Hold'em", category: 'poker', art: 'poker', depth: 'partial',
    summary: '玩家之間對戰，賭場不參與輸贏而收取抽水（rake）。「莊家優勢」不適用；長期結果取決於技術差距與抽水。',
    origin: '20 世紀初起源於美國德州，2000 年代因電視轉播與線上撲克快速普及。',
    history: '賽局理論（GTO）研究讓撲克成為人工智慧與決策科學的重要研究對象。',
    culture: '在台灣以「德州撲克」競技活動形式出現；法律適用依活動形式而定，請見法律頁。',
    rules: ['每人 2 張底牌，公共牌 5 張，以最佳 5 張組合比大小。'],
    variants: [{ name: '奧馬哈', region: '各地', diff: '每人 4 張底牌，必須用 2 張' }],
    settlement: '每手牌為一個結算單位；抽水從底池扣除。', resultIds: [],
    denominator: 'C(52,2) = 1,326 種起手牌',
    formulas: [{ title: '口袋對子', tex: 'P = 13·C(4,2)/1326 = 1/17' }, { title: '翻牌中三條（持口袋對）', tex: 'P = 1 − C(48,3)/C(50,3) ≈ 11.76%' }],
    method: '組合數學精確計算。', mistakes: ['把短期贏錢當成技術優勢的證據——需要大量樣本與信賴區間。'], limitations: ['不提供即時牌局決策建議。'],
    sources: [], officialRule: '—', audited: '2026-12-09', grade: 'A', corrections: [], lessons: ['monte-carlo'], unconfirmed: [],
  },
  {
    slug: 'fish-prawn-crab', zh: '魚蝦蟹', en: 'Hoo Hey How', category: 'asian', art: 'asian', depth: 'partial',
    summary: '三顆骰子、六種圖案，出現 k 個付 k:1。數學結構與骰寶的「單骰號碼」完全相同。',
    origin: '流行於華人與東南亞地區的傳統骰子遊戲，常見於農曆新年。',
    history: '各地圖案略有不同（魚、蝦、蟹、雞、葫蘆、錢幣等），但數學結構一致。',
    culture: '家庭場合的「莊家」若採 k:1 派彩，長期平均每注約獲得 7.87% 的優勢。',
    rules: ['押一個圖案；三顆骰子中出現 1、2、3 個時分別付 1:1、2:1、3:1，沒有出現則輸。'],
    variants: [], settlement: '每局為一個結算單位。', resultIds: ['fish-prawn-crab'],
    denominator: '216 種三骰結果',
    formulas: [{ title: '期望值', tex: 'EV = (75·1 + 15·2 + 1·3 − 125)/216 = −17/216' }],
    method: '與骰寶單骰共用列舉模組。', mistakes: ['「三顆骰子，所以中的機率是一半」。'], limitations: ['未納入地方性派彩變體。'],
    sources: [], officialRule: '民間遊戲，無統一官方規則', audited: '2026-12-09', grade: 'A', corrections: [], lessons: ['probability-basics'], unconfirmed: [],
  },
  {
    slug: 'pachinko', zh: '柏青哥與日本遊技機', en: 'Pachinko', category: 'japan', art: 'pachinko', depth: 'partial',
    summary: '日本的遊技機受風俗營業相關法規管理，與賭場屬不同法律框架。機台參數多數未公開，本站不發布出玉率或勝率數字。',
    origin: '20 世紀上半葉在日本發展，戰後普及。',
    history: '日本 2018 年通過 IR 整備法，賭場只允許設於綜合度假村內；大阪 IR 目標於 2030 年秋季開業。',
    culture: '柏青哥店以獎品交換形式運作，相關制度常被稱為「三店方式」；本站以制度研究呈現，不提供任何機台攻略。',
    rules: ['機台規格與機率設定受型式檢定制度管理（細節待核對官方資料）。'],
    variants: [], settlement: '—', resultIds: [], denominator: '機台參數未公開',
    formulas: [], method: '制度與歷史研究。', mistakes: ['網路流傳的「必勝機台」「熱門時段」缺乏可驗證資料。'], limitations: ['出玉率、機率設定均未取得官方公開資料。'],
    sources: ['focus-jp', 'jt-osaka'], officialRule: '待核對日本官方法令', audited: '2026-12-09', grade: 'D', corrections: [], lessons: [],
    unconfirmed: [{ item: '出玉率與大當機率', missing: '需官方型式檢定資料；本站不使用非官方攻略站數字。' }],
  },
  {
    slug: 'slots', zh: '老虎機', en: 'Slot Machines', category: 'electronic', art: 'electronic', depth: 'partial',
    summary: 'RTP 是製造商依派彩設定計算出的長期理論值；單一玩家在有限次數內的結果分布極度偏斜。',
    origin: '19 世紀末的機械式機台，演變為今日的電子隨機數機台。',
    history: '電子化後，機台可在相同外觀下設定不同 RTP 版本；監管機關通常規定最低返還率，但數值依地區而定。',
    culture: '「Losses disguised as wins（假性獲勝）」：派彩少於投注卻伴隨贏錢音效，會讓人高估自己的勝率。',
    rules: ['每次旋轉依隨機數產生器決定結果。'], variants: [], settlement: '每轉為一個結算單位。', resultIds: [],
    denominator: '機台內部派彩表（通常未公開）', formulas: [{ title: 'RTP', tex: 'RTP = Σ P(結果ᵢ)·總派彩ᵢ ÷ 投注' }],
    method: '本站以虛擬機台（自行定義、公開派彩表）教學 RTP 與波動；不分析任何真實機台。', mistakes: ['「RTP 96%，代表我會拿回 96%」——那是極長期的平均。'], limitations: ['不提供任何真實機台的 RTP 推估。'],
    sources: [], officialRule: '依各地監管規定', audited: '2026-12-09', grade: 'D', corrections: [], lessons: ['rtp', 'volatility'],
    unconfirmed: [{ item: '真實機台 RTP', missing: '需要製造商或監管機關公開的派彩表。' }],
  },
  {
    slug: 'sports-odds', zh: '運動彩券與浮動派彩', en: 'Sports Odds & Pari-mutuel', category: 'sports', art: 'sports', depth: 'partial',
    summary: '固定賠率中，各結果隱含機率總和大於 100% 的部分就是莊家抽成；共同獎池則先抽取固定比例再分配。',
    origin: '共同獎池制度源自 19 世紀法國賽馬。',
    history: '各地運動彩券與公營競技的抽成比例由法規或主辦單位訂定，需逐一核對。',
    culture: '「預測模型」的歷史準確率需要樣本外驗證；回測表現好不代表未來有優勢（過度擬合）。',
    rules: ['十進位賠率 o 的隱含機率 = 1/o。', '各結果隱含機率總和 − 1 = overround。'],
    variants: [], settlement: '每注為一個結算單位。', resultIds: [], denominator: '依賠率',
    formulas: [{ title: '公平化機率（比例法）', tex: 'pᵢ = (1/oᵢ) ÷ Σⱼ(1/oⱼ)' }, { title: '雙邊 1.909（−110）賠率', tex: 'overround = 2/1.909 − 1 ≈ 4.76%；對每注的莊家優勢 ≈ 4.55%' }],
    method: '公式教學。', mistakes: ['把單季回測勝率當成模型優勢的證據。'], limitations: ['不提供任何賽事預測或投注建議；各地抽成比例尚未逐一查核。'],
    sources: [], officialRule: '依各地主辦單位', audited: '2026-12-09', grade: 'A', corrections: [], lessons: ['overfitting'],
    unconfirmed: [{ item: '台灣運動彩券、日本公營競技抽成比例', missing: '需核對官方發行辦法。' }],
  },
];

export const gameBySlug = (s: string) => GAMES.find((g) => g.slug === s);
