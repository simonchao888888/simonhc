// loyalty_programs / loyalty_benefits / jurisdictions / articles / myths / correction_logs / memberships
import type { ArtKey } from '../components/art';

export type Check = '已查核' | '來源分歧' | '待查核';
export interface LoyaltyField { label: string; value: string; check: Check; source?: string }
export interface LoyaltyProgram {
  bucket?: '美國' | '澳門' | '新加坡' | '歐洲' | '日本' | '國際郵輪' | '一般酒店' | '航空及信用卡';
  /** V4.1：一個真實消費情境（不含未查核的具體福利數字） */
  scenario?: string;
  id: string; name: string; operator: string; type: '賭場度假村' | '郵輪娛樂場' | '酒店' | '航空' | '信用卡';
  region: string; art: ArtKey; intro: string; fields: LoyaltyField[]; sources: string[]; checked: string; gaming: boolean;
}

const pending = (label: string): LoyaltyField => ({ label, value: '尚未逐項核對官方條款原文', check: '待查核' });

export const LOYALTY: LoyaltyProgram[] = [
  { bucket: '美國', id: 'mgm-rewards', scenario: '情境：你在拉斯維加斯住三晚並使用會員卡。住宿、餐飲與博弈消費都可能累積回饋；其中博弈部分的回饋，來自你的理論損失。', name: 'MGM Rewards', operator: 'MGM Resorts International', type: '賭場度假村', region: '美國（另與郵輪會員有合作）', art: 'hotel', gaming: true,
    intro: '美國大型綜合度假村集團的會員計畫，涵蓋住宿、餐飲、娛樂與博弈消費。', checked: '2026-12-09', sources: ['mgm', 'rc-clubroyale'],
    fields: [pending('會員資格'), pending('回饋種類'), pending('點數有效期限'), { label: '與郵輪會員合作', value: '新聞報導指出 Club Royale、Blue Chip Club 與 MGM Rewards 有合作關係，細節待核對官方條款', check: '待查核' }] },
  { bucket: '美國', id: 'caesars-rewards', scenario: '情境：你到美國出差順便在度假村消費。會員回饋看起來是「送的」，但要先算清楚你為此多花了多少錢。', name: 'Caesars Rewards', operator: 'Caesars Entertainment', type: '賭場度假村', region: '美國', art: 'hotel', gaming: true,
    intro: '美國賭場度假村集團的會員計畫。', checked: '2026-12-09', sources: ['caesars'], fields: [pending('會員資格'), pending('回饋種類'), pending('點數有效期限'), pending('個人化優惠限制')] },
  { bucket: '澳門', id: 'sands-rewards-macao', scenario: '情境：你到澳門旅遊，在度假村購物、用餐並辦了會員卡。購物與用餐的回饋，和博弈回饋要分開看。', name: 'Sands Rewards（澳門）', operator: 'Venetian Macau Limited', type: '賭場度假村', region: '澳門', art: 'hotel', gaming: true,
    intro: '澳門金沙度假區的會員計畫，條款由 Venetian Macau Limited 發布。', checked: '2026-12-09', sources: ['sands-macao-tnc'],
    fields: [{ label: '官方條款', value: '已取得會員條款 PDF', check: '已查核', source: 'sands-macao-tnc' }, pending('回饋種類'), pending('點數有效期限')] },
  { bucket: '澳門', id: 'galaxy-rewards', scenario: '情境：你在澳門用度假村 App 訂餐廳與住宿。先確認哪些回饋需要博弈消費才拿得到。', name: 'Galaxy Rewards', operator: '銀河娛樂（Galaxy Macau）', type: '賭場度假村', region: '澳門', art: 'hotel', gaming: true,
    intro: '提示中寫作「Galaxy Privilege」，查證後官方新聞稿使用的名稱為「Galaxy Rewards」，並定位為生活風格會員計畫。', checked: '2026-12-09', sources: ['galaxy-pr'],
    fields: [{ label: '計畫名稱', value: 'Galaxy Rewards（2026-09 新聞稿）', check: '已查核', source: 'galaxy-pr' }, { label: '入會優惠', value: '經官方平台訂房並於入住時入會者獲 50 Resort Points（新聞稿所載，屬限時條件）', check: '已查核', source: 'galaxy-pr' }, pending('點數有效期限')] },
  { bucket: '新加坡', id: 'sands-lifestyle-mbs', scenario: '情境：你到新加坡旅遊，只逛街吃飯也能加入會員；注意新加坡對本國居民進入賭場另有規定。', name: 'Sands LifeStyle（濱海灣金沙）', operator: 'Marina Bay Sands Pte Ltd', type: '賭場度假村', region: '新加坡', art: 'hotel', gaming: true,
    intro: '新加坡濱海灣金沙的會員計畫，以 Resort Dollars 在度假村內消費。', checked: '2026-12-09', sources: ['mbs-tnc', 'mbs-faq'],
    fields: [{ label: '會員資格', value: '年滿 18 歲、非濱海灣金沙員工', check: '已查核', source: 'mbs-faq' }, { label: '回饋種類', value: 'Resort Dollars，可用於度假村內參與的商店、餐廳、娛樂、酒店與水療', check: '已查核', source: 'mbs-faq' }, { label: '等級', value: 'LifeStyle、Prestige、Elite、Paiza（官方權益頁所列）', check: '已查核', source: 'mbs-faq' }, pending('點數有效期限')] },
  { bucket: '國際郵輪', id: 'club-royale', scenario: '情境：你收到「免費郵輪」邀請。船票之外，通常還有稅費、服務費與港口費要自付。', name: 'Club Royale', operator: 'Royal Caribbean International', type: '郵輪娛樂場', region: '國際航線', art: 'cruise', gaming: true,
    intro: '皇家加勒比郵輪 Casino Royale 的會員計畫，以 SeaPass 卡累積 Reward Points 與 Tier Credits。', checked: '2026-12-09', sources: ['rc-clubroyale'],
    fields: [{ label: '與 Blue Chip Club 互惠', value: '官方 FAQ：目前不提供互惠權益或等級', check: '已查核', source: 'rc-clubroyale' }, pending('等級門檻'), pending('免費船艙條件（稅金、港務費、服務費）')] },
  { bucket: '國際郵輪', id: 'blue-chip-club', scenario: '情境：郵輪上的賭場會員點數，和你的郵輪行程消費是兩套制度，要分開計算價值。', name: 'Blue Chip Club', operator: 'Celebrity Cruises', type: '郵輪娛樂場', region: '國際航線', art: 'cruise', gaming: true,
    intro: '名人郵輪船上娛樂場的會員計畫。', checked: '2026-12-09', sources: ['celebrity-bcc', 'celebrity-faq'],
    fields: [{ label: '會員等級', value: '六個等級', check: '已查核', source: 'celebrity-bcc' }, { label: 'Reward Points 效期', value: '於每次航程結束時到期，未兌換不累計', check: '已查核', source: 'celebrity-bcc' }, { label: '等級計算期間', value: '每年 8 月 1 日至 7 月 31 日', check: '已查核', source: 'celebrity-faq' }, { label: '入會年齡', value: '18 歲以上（阿拉斯加 21 歲）', check: '已查核', source: 'celebrity-bcc' }] },
  { bucket: '一般酒店', id: 'marriott-bonvoy', scenario: '情境：你出差住了幾晚累積點數，之後 24 個月都沒有任何符合資格的活動，點數會被全部沒收；把點數轉送給別人也不算活動。', name: 'Marriott Bonvoy', operator: 'Marriott International', type: '酒店', region: '全球', art: 'hotel', gaming: false,
    intro: '全球連鎖酒店會員計畫（非博弈）。', checked: '2026-12-10', sources: ['marriott-terms', 'marriott'],
    fields: [{ label: '點數有效期限', value: '連續 24 個月沒有「Qualifying Activity」（賺取或兌換點數／哩程、購買點數、合格住宿、指定夥伴轉換）即沒收全部點數；贈送、轉讓或收到點數不算活動（官方條款 Section 1.4，2026 年 10 月版）', check: '已查核', source: 'marriott-terms' }, pending('兌換限制'), pending('稅金及服務費')] },
  { bucket: '一般酒店', id: 'hilton-honors', scenario: '情境：你兩年前住宿累積了點數，之後連續 24 個月沒有入住、購買或其他符合資格的活動，點數會全部被沒收。', name: 'Hilton Honors', operator: 'Hilton', type: '酒店', region: '全球', art: 'hotel', gaming: false,
    intro: '全球連鎖酒店會員計畫（非博弈）。', checked: '2026-12-10', sources: ['hilton-terms', 'hilton-faq'],
    fields: [{ label: '點數有效期限', value: '任何連續 24 個月內沒有符合資格的活動（入住參與酒店、透過 Hilton 或第三方賺取點數、購買點數、透過 Giving Back 捐贈點數），即沒收全部累積點數（官方條款 General 第 17 條，2026-07-15 生效；官方 FAQ 說法一致）', check: '已查核', source: 'hilton-terms' }, { label: '帳戶保留', value: '無活動後仍可能保留會籍，5 年後由 Hilton 決定是否移除（同條款）', check: '已查核', source: 'hilton-terms' }, pending('兌換限制')] },
  { bucket: '一般酒店', id: 'world-of-hyatt', scenario: '情境：你很少住 Hyatt，點數放著不用。官方說明的一般政策是 24 個月無活動沒收，但現行條款原文仍待核對。', name: 'World of Hyatt', operator: 'Hyatt', type: '酒店', region: '全球', art: 'hotel', gaming: false,
    intro: '全球連鎖酒店會員計畫（非博弈）。', checked: '2026-12-10', sources: ['hyatt-pr', 'hyatt', 'tpg-expire'],
    fields: [{ label: '點數有效期限', value: '官方新聞稿（2020）說明一般政策為「帳戶 24 個月無活動即沒收點數」；現行條款原文網址已轉址至 FAQ，2026-12-10 未能讀取，仍待人工核對現行版本', check: '待查核', source: 'hyatt-pr' }, pending('兌換限制')] },
  { bucket: '航空及信用卡', id: 'airline-miles', scenario: '情境：你用哩程兌換機票，還要另付燃油附加費與稅金；先算「每哩價值」，再決定值不值得換。', name: '航空哩程計畫（研究框架）', operator: '各航空公司', type: '航空', region: '全球', art: 'airline', gaming: false,
    intro: '各航空公司哩程規則差異大。本站先建立比較框架：累積方式、效期類型（固定期限或無活動到期）、兌換稅費與燃油附加費。', checked: '2026-12-09', sources: [],
    fields: [pending('各航空公司效期'), pending('燃油附加費政策')] },
  { bucket: '航空及信用卡', id: 'credit-card-points', scenario: '情境：你為了 2% 回饋多辦一張卡。先扣掉年費，並避免循環利息，回饋才有意義。', name: '一般信用卡消費回饋（研究框架）', operator: '各發卡銀行', type: '信用卡', region: '台灣與各地', art: 'airline', gaming: false,
    intro: '不涉及博弈的日常消費回饋。重點是回饋上限、指定通路、年費與兌換比例，而不是表面回饋率。', checked: '2026-12-09', sources: [],
    fields: [pending('各卡回饋規則')] },
];

export interface Region {
  id: string; zh: string; en: string; art: ArtKey; geo: string; history: string; legal: string;
  regulators: { name: string; note: string; source?: string }[]; games: string; model: string; protection: string; check: Check; checked: string; sources: string[];
}
export const REGIONS: Region[] = [
  { id: 'usa', zh: '美國', en: 'United States', art: 'region-usa', geo: '博弈監管以州為單位，內華達、紐澤西、麻薩諸塞等州各有監管機關與規則。', history: '內華達州於 1931 年將賭場合法化，拉斯維加斯成為現代賭場產業與遊戲數學研究的發源地之一。', legal: '州法主導；聯邦法規範跨州與線上活動的部分面向。', regulators: [{ name: 'Massachusetts Gaming Commission', note: '公開核准遊戲規則全文（205 CMR 147）', source: 'ma-rules-index' }, { name: 'Nevada Gaming Control Board', note: '公開遊戲 Rules of Play 文件', source: 'nv-ez' }], games: '百家樂、21 點、輪盤、Craps、撲克、電子遊戲', model: '綜合度假村：住宿、餐飲、會展、娛樂與博弈收入並存。', protection: '各州有自我排除計畫與責任博彩規範。', check: '已查核', checked: '2026-12-09', sources: ['ma-rules-index', 'ma-205cmr147', 'nv-ez'] },
  { id: 'uk', zh: '英國', en: 'United Kingdom', art: 'region-europe', geo: '英國賭場與線上博弈由單一國家級機關監管。', history: '以 Gambling Act 2005 為主要框架。', legal: '國家級法律（詳細條文待核對最新官方版本）。', regulators: [{ name: 'UK Gambling Commission', note: '本站資訊揭露標準的對標對象', source: 'ukgc' }], games: '百家樂（部分場館和局 9:1，尚未取得官方文件）、輪盤、撲克', model: '賭場、博彩公司與線上營運商並存。', protection: '自我排除、廣告與身分驗證規範（細節待核對）。', check: '待查核', checked: '2026-12-09', sources: ['ukgc'] },
  { id: 'europe', zh: '歐洲大陸', en: 'Continental Europe', art: 'region-europe', geo: '法國、摩納哥等地以單零輪盤與法式規則聞名。', history: '單零輪盤在 19 世紀的德國溫泉城與摩納哥推廣。', legal: '各國立法；法國線上博弈監管機關為 ANJ（待核對官方資料）。', regulators: [{ name: '各國監管機關', note: '逐國查核中' }], games: '輪盤（La Partage、En Prison）、百家樂、撲克', model: '歷史賭場、國營或特許經營並存。', protection: '待逐國查核。', check: '待查核', checked: '2026-12-09', sources: [] },
  { id: 'macau', zh: '澳門', en: 'Macau', art: 'region-asia', geo: '中國特別行政區，全球最大的百家樂市場之一。', history: '2002 年開放賭權後，美資與本地集團的綜合度假村快速發展。', legal: '特區法律；監管細節待核對最新官方版本。', regulators: [{ name: '博彩監察協調局（DICJ）', note: '官方資料待逐項核對' }], games: '百家樂為主，骰寶、輪盤、撲克', model: '綜合度假村＋會員計畫（Sands Rewards、Galaxy Rewards 等）。', protection: '待核對官方資料。', check: '待查核', checked: '2026-12-09', sources: ['sands-macao-tnc', 'galaxy-pr'] },
  { id: 'singapore', zh: '新加坡', en: 'Singapore', art: 'region-asia', geo: '兩座綜合度假村：濱海灣金沙與聖淘沙名勝世界。', history: '2006 年通過 Casino Control Act；2022 年 8 月 1 日 CRA 改組為 GRA，成為所有博弈形式的單一監管機關。', legal: 'Casino Control Act 2006、Gambling Control Act 2022、GRA Act 2022。', regulators: [{ name: 'Gambling Regulatory Authority (GRA)', note: '2022-08-01 由 Casino Regulatory Authority 改組成立', source: 'gra-sg' }], games: '百家樂、輪盤、骰寶、電子遊戲', model: '綜合度假村；會員計畫如 Sands LifeStyle。', protection: '單一監管機關負責降低博弈危害。', check: '已查核', checked: '2026-12-09', sources: ['gra-sg', 'mha-sg', 'mbs-tnc'] },
  { id: 'japan', zh: '日本', en: 'Japan', art: 'region-asia', geo: '遊技機（柏青哥等）、公營競技與未來 IR 賭場分屬不同制度。', history: '2018 年通過 IR 相關法律；大阪 IR 於 2023 年簽署協定，目標 2030 年秋季開業。', legal: 'IR 全國上限 3 處、賭場面積不得超過 IR 總樓地板面積 3%（新聞來源，待核對官方條文）。', regulators: [{ name: 'カジノ管理委員会（Japan Casino Regulatory Commission）', note: '2020-01-07 設立（新聞來源）', source: 'focus-jp' }], games: '柏青哥、柏青嫂、賽馬、競輪、競艇、未來 IR 賭場', model: '大阪 IR 由 MGM 等組成的營運公司開發。', protection: 'IR 制度包含入場限制等規定（細節待核對）。', check: '待查核', checked: '2026-12-09', sources: ['jt-osaka', 'focus-jp'] },
  { id: 'korea-ph', zh: '韓國與菲律賓', en: 'Korea & Philippines', art: 'region-asia', geo: '韓國多數賭場僅限外國人；菲律賓有國營機構兼營運與監管角色。', history: '待建立。', legal: '待核對官方資料。', regulators: [{ name: 'PAGCOR（菲律賓）', note: '待核對官方資料' }], games: '百家樂、撲克等', model: '待研究。', protection: '待研究。', check: '待查核', checked: '2026-12-09', sources: [] },
  { id: 'taiwan', zh: '台灣', en: 'Taiwan', art: 'region-taiwan', geo: '本島未設立合法賭場；合法形式以公益彩券、運動彩券為主。', history: '《離島建設條例》設有離島觀光賭場的公投機制；相關管理法律尚未完成立法（待核對最新官方版本）。', legal: '刑法賭博罪章、公益彩券發行條例、運動彩券發行條例、離島建設條例（逐條核對中）。', regulators: [{ name: '財政部（公益彩券主管機關）', note: '待核對官方資料' }], games: '公益彩券、運動彩券', model: '彩券盈餘依法用於公益用途。', protection: '衛福部安心專線 1925（24 小時免付費）。', check: '待查核', checked: '2026-12-09', sources: ['moj-law', 'mohw-1925'] },
  { id: 'cruise', zh: '國際郵輪', en: 'International Cruises', art: 'cruise', geo: '船上娛樂場通常只在公海營業，靠港時依當地法規關閉（各航線規則不同）。', history: '郵輪公司以船上娛樂會員計畫連結船艙優惠。', legal: '船籍國與航行水域法律共同適用（待研究）。', regulators: [{ name: '依船籍國與航線而定', note: '待研究' }], games: '老虎機、21 點、輪盤、Craps', model: 'Club Royale、Blue Chip Club 等會員計畫；船艙優惠通常不含稅金、港務費與服務費（待逐項核對）。', protection: '入場年齡 18 歲以上（阿拉斯加 21 歲，依 Celebrity 官方頁面）。', check: '待查核', checked: '2026-12-09', sources: ['celebrity-bcc', 'rc-clubroyale'] },
];

export interface Article { slug: string; title: string; dek: string; column: string; date: string; status: '已發布' | '研究中'; author: string; art: ArtKey; body: string[]; sources: string[]; premium?: boolean }
export const ARTICLES: Article[] = [
  { slug: 'win-90-still-lose', column: '勝算迷思破解', title: '勝率 90%，為什麼最後還是會虧？', dek: '勝率不是獲利率：用一本 100 次的理論帳本，看懂勝率與期望值的差別。', date: '2026-12-11', status: '已發布', author: '勝算研究室編輯部', art: 'audit',
    body: ['勝率回答的是「多常贏」，期望值回答的是「平均每次賺或賠多少」。兩個問題的答案可以完全相反。', '本文案例為虛構的教學數字，目的是讓沒有數學背景的讀者，也能從帳本看懂期望值。'], sources: [] },
  { slug: 'banker-45-percent', column: '勝算迷思破解', title: '勝率 45.86% 的莊注，為什麼長期仍會虧？', dek: '百家樂最常被誤解的一個數字，以及 5% 佣金如何把最高勝率變成負期望值。', date: '2026-12-09', status: '已發布', author: '勝算研究室編輯部', art: 'baccarat',
    body: ['在 8 副牌百家樂中，莊家獲勝的機率約為 {{win:baccarat-8d-banker}}，是莊、閒、和三種結果中最高的。很多人因此得出「長期下莊就能贏」的結論。', '但莊注勝出時要抽 5% 佣金，淨派彩只有 0.95。把三種結果代入期望值公式：0.95 × {{win:baccarat-8d-banker}} − 1 × {{loss:baccarat-8d-banker}}（閒勝）+ 0 × {{push:baccarat-8d-banker}} ≈ −{{he:baccarat-8d-banker}}。', '這個例子說明了勝算研究室最核心的一句話：看懂勝算，更要看懂風險。勝率回答「多常贏」，期望值回答「長期平均贏多少或輸多少」——兩個問題的答案可以完全相反。', '本文所有數字皆由本站引擎以精確組合枚舉即時計算，並依麻州官方規則核對補牌表。'], sources: ['ma-baccarat'] },
  { slug: 'rtp-96', column: '勝算每日一數', title: 'RTP 96%：不是你會拿回 96%', dek: '理論返還率是極長期的平均；命中率與波動決定你的短期體驗。', date: '2026-12-08', status: '已發布', author: '勝算研究室編輯部', art: 'electronic',
    body: ['RTP（Return to Player）是所有投注長期平均下來的返還比例。它不是單次勝率，也不是每位玩家的保證。', '兩台 RTP 都是 95% 的虛擬機台，一台命中率 30%、一台 5%，平均相同，但後者大部分玩家短期內會拿回遠少於 95%。', '在勝算實驗室的「RTP 理論返還率工具」中，你可以自行調整派彩表，觀察 RTP 與命中率如何分離。'], sources: [] },
  { slug: 'free-room', column: '勝算旅遊研究', title: '免費房間的真實價格', dek: '只有「你原本就會買」的服務，才算真正省下的錢。', date: '2026-12-07', status: '已發布', author: '勝算研究室編輯部', art: 'hotel',
    body: ['「招待住宿」的面額常被當成省下的錢，但如果那是一間你原本不會訂的套房，它的有效價值並不是房價牌價。', '真實成本 = 原本預算 − 有效優惠價值 + 稅金 + 服務費 + 額外支出 + 已發生的博弈淨損。只要最後一項大於有效優惠，這趟旅行就比一般付費旅遊更貴。', '本站的旅遊成本核算器不會反推「需要多少博弈支出才能拿到優惠」，因為那不是消費者教育，而是導流。'], sources: [] },
  { slug: 'en-prison', column: '勝算全球觀察', title: 'En Prison 都是 1.35%？規則細節差了 0.04 個百分點', dek: '同一個名稱，不同的入獄規則，就是不同的數學。', date: '2026-12-06', status: '已發布', author: '勝算研究室編輯部', art: 'roulette',
    body: ['常見文章把 La Partage 與 En Prison 都寫成 1.35%（1/74）。La Partage 遇零退回一半，確實是 1/74。', '但如果 En Prison 採「單次入獄、入獄期間再開出 0 即輸」，莊家優勢是 (1/37) × (19/37) = 19/1369 ≈ 1.388%。', '這就是本站審核制度中的「版本不同，均可能成立」：兩個數字都可能正確，前提是寫清楚規則版本。'], sources: [] },
  { slug: 'three-ai', column: '勝算研究週報', title: '三份 AI 答案都一樣，就是對的嗎？', dek: '勝算研究室為什麼不使用多數決驗證事實。', date: '2026-12-05', status: '已發布', author: '勝算研究室編輯部', art: 'audit',
    body: ['多個 AI 模型可能共享相同的錯誤來源；三份答案一致，只代表它們引用了相同的說法。', '本站的審核流程把每一份提交與「獨立數學核算」比對，並檢查規則版本與來源。三份都錯的情況，判定仍是錯。', '目前審核中心為本地 Demo：尚未串接任何 AI API，示範輸入為人工撰寫的測試資料。'], sources: [] },
  { slug: 'powerlotto', column: '勝算每日一數', title: '1 / 22,085,448 有多小？', dek: '威力彩頭獎機率的組合數學，以及固定獎項的期望值。', date: '2026-12-04', status: '已發布', author: '勝算研究室編輯部', art: 'lottery',
    body: ['威力彩第一區 38 選 6 有 2,760,681 種組合，第二區 8 選 1，合計 22,085,448 種，頭獎機率就是其倒數。', '累積獎金越高，買的人越多，但每一注中頭獎的機率完全不變。', '本站已計算各獎項的精確機率；固定獎金金額取自新聞報導，尚未核對官方規則全文，因此含頭獎的總返還率標示為「仍未確認」。'], sources: ['ltn-powerlotto'] },
  { slug: 'annual-2026', column: '勝算年度研究報告', title: '2026 年度研究報告：全球遊戲數學資料庫第一階段', dek: '研究方法、完成項目與未確認清單（會員內容）。', date: '2026-12-09', status: '研究中', author: '勝算研究室編輯部', art: 'audit', premium: true,
    body: ['年度報告將彙整第一階段資料庫的所有研究結果、證據評級分布與公開修正紀錄。', '本報告仍在撰寫中，發布前會在修正紀錄中公告。'], sources: [] },
];

export interface Myth { id: string; myth: string; truth: string; lab: string; detail: string }
export const MYTHS: Myth[] = [
  { id: 'winrate', myth: '高勝率 = 正期望值', truth: '勝率只回答「多常贏」。期望值同時考慮贏多少與輸多少。', lab: 'winrate-vs-ev', detail: '勝率 90%、贏 +1、輸 −10 的玩法，期望值 −0.1。' },
  { id: 'rtp', myth: 'RTP = 單次勝率', truth: 'RTP 是長期平均返還比例，與命中率是兩個不同的數字。', lab: 'rtp', detail: 'RTP 95% 的機台，命中率可能只有 5%。' },
  { id: 'arb', myth: '正期望值 = 無風險套利', truth: '正期望值仍有波動與破產風險；嚴格套利必須在所有結果下都不虧損。', lab: 'ruin', detail: '即使每局 EV 為正，有限資金下仍可能先輸光。' },
  { id: 'free', myth: '免費住宿 = 免費旅遊', truth: '稅金、服務費、額外支出與博弈淨損都是成本；只有原本會買的服務才算節省。', lab: 'travel-cost', detail: '面額 NT$12,000 的招待房，有效價值可能是 0。' },
  { id: 'short', myth: '短期獲利 = 長期優勢', truth: '有限樣本下，結果主要由波動決定；判斷優勢需要大樣本與信賴區間。', lab: 'confidence', detail: '單零紅黑注 100 局後，約 35.5% 的機率仍處於淨贏；10,000 局後降到約 0.33%。' },
  { id: 'streak', myth: '連輸很多次，下一局比較會贏', truth: '獨立事件沒有記憶；長連敗比直覺更常發生。', lab: 'streak', detail: '1,000 局單零紅黑注中，出現 10 連敗以上的機率約 46%，8 連敗以上約 91%。' },
];

export interface Correction { date: string; version: string; scope: string; before: string; after: string; reason: string; sources: string[]; severity: '重大' | '一般' }
export const CHANGELOG: Correction[] = [
  { date: '2026-12-11', version: 'V4.2', scope: '新增優勢玩家經典案例', before: 'AP 理論研究頁只有 Thorp 一段歷史', after: '12 個案例時間軸與詳頁（Thorp、Thorp 與 Shannon、Eudaemons、MIT 團隊、Uston 判決、Benter、Mandel、Srivastava、Selbee、Don Johnson、Ivey 判決、Libratus／Pluribus），每案附「後來怎麼了」與來源', reason: '同時收錄失敗、被判作弊與主動通報的案例，避免只呈現成功故事（倖存者偏差）；不提供任何可重複操作的步驟。', sources: [], severity: '一般' },
  { date: '2026-12-11', version: 'V4.2', scope: '新增德州牌局復刻', before: '德州撲克頁只有起手牌組合數', after: '5 手世界大賽名局逐街精確勝率、轉牌補牌、先猜再看答案，以及可自己排牌的精確勝率工具；新增 5 個辭典詞條', reason: '勝率以完整枚舉計算，網站引擎、C 求解器與 Python 三套寫法逐數相同；不提供即時牌局建議。', sources: [], severity: '一般' },
  { date: '2026-12-11', version: 'V4.1', scope: '全站閱讀方式', before: '研究頁只有「初學者／研究模式」兩種，首頁一開始就是大量統計數字', after: '每個研究頁改為「30 秒看懂／3 分鐘理解／專業研究」三種深度並記住偏好；首頁改為問題式入口，專業儀表板移到下方', reason: '讓沒有數學背景的讀者也能理解，研究深度不降低。三種深度共用同一份研究資料庫的數字。', sources: [], severity: '一般' },
  { date: '2026-12-11', version: 'V4.1', scope: '新增勝算問答與博弈數學辭典', before: '無', after: '20 題完整問答（第一階段目錄 100 題）、52 個辭典詞條、全站術語點擊說明', reason: '以一般人的問題為入口；問答為預先撰寫的研究內容，不是即時 AI 回答。', sources: [], severity: '一般' },
  { date: '2026-12-11', version: 'V4.1', scope: '用語與文章結構', before: '文章以研究摘要為主；部分文字寫死百分比', after: '已發布文章改為「問題→故事→例子→圖表→實驗→結論→迷思→測驗→公式→來源」結構；白話內容的研究數字一律由研究資料庫填入', reason: '避免白話版與專業版各自寫出不同數字。', sources: [], severity: '一般' },
  { date: '2026-12-10', version: 'V3.1', scope: 'Hilton Honors 點數效期', before: '仍未確認（第三方來源分歧：24 個月 vs 15 個月）', after: '任何連續 24 個月無符合資格活動即沒收全部點數（已查核）', reason: '核對 Hilton 官方條款原文 General 第 17 條（2026-07-15 生效）與官方 FAQ；改以官方條款為唯一依據，第三方文章不再作為來源。', sources: ['hilton-terms', 'hilton-faq'], severity: '重大' },
  { date: '2026-12-10', version: 'V3.1', scope: 'Marriott Bonvoy 點數效期', before: '24 個月（第三方來源，官方原文待核對）', after: '24 個月無 Qualifying Activity 即沒收（官方條款 Section 1.4，已查核）', reason: '以官方條款取代第三方文章；並補上「贈送、轉讓點數不算活動」的條件。', sources: ['marriott-terms'], severity: '一般' },
  { date: '2026-12-10', version: 'V3.1', scope: '21 點', before: '仍未確認', after: '無限副牌最佳策略：S17 莊家優勢 0.5704%、H17 0.7892%（A 級，條件式成立）', reason: '完成 TypeScript／Python 雙實作精確模型，S17 版本與公開文獻表格三列一致；6／8 副牌仍未確認。', sources: ['bodhi-bj'], severity: '重大' },
  { date: '2026-12-10', version: 'V3.1', scope: '三張撲克 Ante/Play', before: '仍未確認', after: '表 A 3.3730%、表 B 3.6083%、表 C 3.8255%（以 Ante 計，S 級）', reason: '依馬里蘭州官方規則完成 407,170,400 種組合的 C／Python 雙實作精確枚舉，最佳跟注門檻為 Q-6-4。', sources: ['md-tcp', 'woo-tcp'], severity: '重大' },
  { date: '2026-12-10', version: 'V3.1', scope: '電子撲克 Jacks or Better', before: '只有返還率（浮點數），淨贏／淨輸／打平與標準差未計算', after: '返還率改以精確分數保存，並補齊最終牌型分布、淨贏／淨輸／打平與標準差', reason: '求解器改用 128 位元整數累加，並以精確比較選擇最佳保留。', sources: ['datagenetics-vp'], severity: '一般' },
  { date: '2026-12-10', version: 'V3.1', scope: '全站統計與版本標示', before: '首頁出現 31、33、44 等不同口徑；頁尾寫死舊版號，並寫著整站不開放索引', after: '全站改用同一套研究統計模型；頁尾自動顯示目前版本、建置時間與原始碼 commit，並依每頁實際 robots 設定顯示', reason: '外部審核發現數字口徑不一，頁尾文字與實際索引設定矛盾。', sources: [], severity: '重大' },
  { date: '2026-12-10', version: 'V3.1', scope: '用語精確化', before: '「長期一定虧」「莊注勝率最高」', after: '「長期期望值為負」「在莊、閒、和三個主注中，莊注的勝率最高」', reason: '避免過度絕對的敘述，比較性敘述須標明比較範圍。', sources: [], severity: '一般' },
  { date: '2026-12-09', version: 'V3.0', scope: '電子撲克 Jacks or Better', before: '9/6 返還率 99.54%（第三方 C 級，本站未計算）', after: '本站 C 語言求解器：9/6 = 99.5439044%、8/5 = 97.2984338%（A 級）', reason: '完成 2,598,960 手 × 32 種保留的精確求解，與 DataGenetics 公布值一致。', sources: ['datagenetics-vp'], severity: '重大' },
  { date: '2026-12-09', version: 'V3.0', scope: '大六輪（新增）', before: '—', after: '科羅拉多 54 格（23/15/8/4/2/1/1）S 級；24 格 $1 版本另列', reason: '查核發現第三方常見的 24 格版本與科羅拉多、馬里蘭、賓州官方規則不同。', sources: ['co-rule27', 'md-bigsix', 'pa-bigsix'], severity: '一般' },
  { date: '2026-12-09', version: 'V3.0', scope: '獨立核算覆蓋率', before: 'Python 交叉核算 15／24 項', after: 'Python 交叉核算 31／31 項（全部已發布結果）', reason: '補齊三張撲克、Craps、骰寶、大六輪等項目的第二實作。', sources: [], severity: '一般' },
  { date: '2026-12-09', version: 'V3.0', scope: '網站架構', before: 'hash 路由，原始 HTML 只有讀取提示文字、沒有研究內容，深層網址回傳 404', after: '真實路徑＋每頁預渲染 HTML、canonical、sitemap、結構化資料', reason: '外部查核與搜尋引擎無法讀取內容。', sources: [], severity: '重大' },
  { date: '2026-12-09', version: 'V2.0', scope: '品牌', before: 'AP04', after: '勝算研究室 ODDS INSIGHT V2.0', reason: '品牌重塑；資料模型、數學引擎與規則資料庫全面改版。', sources: [], severity: '一般' },
  { date: '2026-12-09', version: 'V2.0', scope: '百家樂 8 副牌', before: 'Demo 基準值（待驗證）', after: 'S 級：麻州官方規則＋TypeScript／Python 雙實作精確枚舉', reason: '核對 MGC 2024-04-11 規則全文的補牌表與派彩後，兩套獨立實作結果逐位相同。', sources: ['ma-baccarat'], severity: '重大' },
  { date: '2026-12-09', version: 'V2.0', scope: '輪盤 En Prison', before: '與 La Partage 共用 1.35%', after: '單次入獄版本 19/1369 ≈ 1.388%；1/74 版本另列', reason: '規則版本不同導致數值不同。', sources: [], severity: '一般' },
  { date: '2026-12-09', version: 'V2.0', scope: 'Hilton Honors 點數效期', before: '—', after: '仍未確認（來源分歧：24 個月 vs 15 個月）→ V3.1 已依官方條款更正', reason: '兩個第三方來源不一致，官方條款原文尚未核對。', sources: ['tpg-expire', 'nw-expire'], severity: '一般' },
  { date: '2026-12-09', version: 'V2.0', scope: '銀河澳門會員計畫名稱', before: 'Galaxy Privilege（需求文件）', after: 'Galaxy Rewards', reason: '2026-09 官方新聞稿使用 Galaxy Rewards。', sources: ['galaxy-pr'], severity: '一般' },
  { date: '2026-12-09', version: 'V2.0', scope: '21 點', before: '通用勝率欄位', after: '仍未確認', reason: '依決策與規則而定，完成策略模型前不發布。', sources: [], severity: '重大' },
  { date: '2026-12-09', version: 'V2.0', scope: '麻州百家樂規則 Panda 8 條文', before: '—', after: '列入人工審稿', reason: 'Sec. 8(a)(2) 對 Panda 8 時閒注結算的文字與其他段落不一致；不影響 Panda 8 旁注本身。', sources: ['ma-baccarat'], severity: '一般' },
];

export interface Plan { id: 'free' | 'plus' | 'pro'; name: string; price: string; tagline: string; features: string[] }
export const PLANS: Plan[] = [
  { id: 'free', name: '免費會員', price: 'NT$0', tagline: '研究數據、證據、來源、風險揭露與修正紀錄永久免費。', features: ['全部研究數據與研究證據中心（含 JSON／CSV 與研究程式下載）', '原始來源與原文核對紀錄', '風險揭露與全部公開修正紀錄', '全部互動數學工具', '已發布的免費課程與勝算週報'] },
  { id: 'plus', name: 'Insight Plus 研究會員', price: 'NT$299／月（測試價格）', tagline: '付費的是「整理與深度」，不是數據本身。', features: ['每月原創專題研究（研究程式與資料仍公開）', '可下載的數學教材：講義、習題與解答', '規則版本比較報告：同一遊戲跨地區、跨版本的差異整理', '研究收藏與學習紀錄'] },
  { id: 'pro', name: 'Insight Pro 專業會員', price: 'NT$599／月（測試價格）', tagline: '給研究者、教育者與媒體的方法課程與版本比較。', features: ['統計及研究方法課程：抽樣、信賴區間、模擬、可重現研究', '資料版本比較：各次發布的研究資料差異與修正前後對照', 'Plus 全部內容', '年度研究報告'] },
];
