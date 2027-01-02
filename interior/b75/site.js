// 服務入口設定：由網站管理者修改。沒有填的管道不會顯示；不要填未經確認的電話或社群帳號。
export const SERVICE = {
  email: 'simon.chao888@gmail.com', // 與 simonhc.com 頁尾公開的信箱相同
  phone: '', // 例：'03-0000000'，空白＝不顯示
  line: '', // LINE 官方帳號完整網址，空白＝不顯示
  oldHouse: '/old-house/', // 老屋再生研究所（站內）
  // 以下由 Simon 確認後才填，空白時表單會照實寫「尚未公布」
  area: '', // 服務地區
  reply: '', // 回覆時間
};
/** [代碼, 名稱, 適合誰, 會談什麼] */
export const SERVICES = [
  ['buy', '我要買房前評估', '看中一間中古屋，還沒下訂', '格局能不能改、翻修大概要多少、下訂前要先查什麼'],
  ['live', '我要翻修自住', '房子已經有了，準備自己住', '屋況與工項順序、格局與風格、預算怎麼分配'],
  ['earn', '我要整修出租或轉售', '準備出租、轉售或活化老屋', '花多少整修才划算、哪些項目先做、耐用好維修的配置'],
];
/** 頁尾連結：說明頁與 Simon HC 其他網站（每處只放一個） */
export const GUIDE_LINKS = [['plan-to-3d', '平面圖轉 3D'], ['25-ping-3-bedroom-budget', '25 坪三房裝修預算'], ['old-apartment-renovation-budget', '老公寓翻新預算'], ['small-2-bedroom-layout', '小坪數兩房配置'], ['rental-renovation', '出租裝修'], ['before-buying-layout-check', '買中古屋前的格局檢查']];
export const SITE_LINKS = [['/', '新竹房產情報站'], ['/old-house/', '台灣老屋再生研究所'], ['/renovation/', '老屋價值再造：資產健檢與委託'], ['/passive-income/', 'Simon 被動收入研究所'], ['/brands/', 'SIMON HC 品牌中心']];
