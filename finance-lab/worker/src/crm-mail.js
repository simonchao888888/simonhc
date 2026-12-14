// SIMON HC 中央名單服務：信件範本（確認信、歡迎信 7 封、週報包裝）。
// 規則：只寄給已雙重確認且未退訂者；每封都有一鍵退訂與偏好設定；不寫保證收益、虛假稀缺或誇大報酬。
export const PI = 'https://simonhc.com/passive-income/';
export const FROM_DEFAULT = 'Simon 被動收入研究所 <research@simonhc.com>';
const utm = (path, c) => `${PI}${path}${path.includes('?') ? '&' : '?'}utm_source=newsletter&utm_medium=email&utm_campaign=${c}`;

const shell = (title, body, foot) => `<!DOCTYPE html><html lang="zh-Hant-TW"><body style="margin:0;background:#F6F3EC;font-family:'Noto Sans TC','PingFang TC',Arial,sans-serif;color:#14233C;line-height:1.75"><table role="presentation" width="100%"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" style="max-width:580px;background:#fff;border-radius:12px;border:1px solid #E6DFCF"><tr><td style="background:#0F2340;color:#fff;padding:18px 24px;border-bottom:3px solid #B8955A;font-weight:700">Simon 被動收入研究所｜${title}</td></tr><tr><td style="padding:24px">${body}</td></tr><tr><td style="padding:14px 24px 22px;font-size:12.5px;color:#6B7785;border-top:1px solid #EEE8DA">${foot}</td></tr></table></td></tr></table></body></html>`;
const btn = (href, t) => `<p><a href="${href}" style="display:inline-block;background:#0F2340;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:700">${t}</a></p>`;
export const footHtml = (env, l) => `本信件寄給已確認訂閱「Simon 全球現金流研究週報」的讀者。內容為一般研究與教育資訊，不是投資建議，也不推薦特定金融商品。<br>營運：${env.OPERATOR_NAME || 'Simon HC（營運主體資訊待設定）'}｜聯絡：${env.CONTACT_EMAIL || ''}<br><a href="${l.prefs}">修改興趣與訂閱偏好</a>｜<a href="${l.unsubPage}">取消訂閱</a>｜<a href="${PI}privacy/">隱私權政策</a>`;
const footText = (env, l) => `\n\n——\n本信件寄給已確認訂閱「Simon 全球現金流研究週報」的讀者；內容為一般研究與教育資訊，不是投資建議。\n營運：${env.OPERATOR_NAME || 'Simon HC（營運主體資訊待設定）'}｜聯絡：${env.CONTACT_EMAIL || ''}\n修改偏好：${l.prefs}\n取消訂閱：${l.unsubPage}`;

export function confirmMail(confirmUrl) {
  const body = `<p>你好，我們收到用這個 Email 訂閱「Simon 全球現金流研究週報」的申請。</p><p>請在 48 小時內點下方按鈕完成確認；<b>確認後才會開始寄送</b>。如果你只是下載研究手冊、沒有要訂閱，請忽略這封信。</p>${btn(confirmUrl, '確認訂閱')}<p style="font-size:13px;color:#6B7785">按鈕無法點擊時，請複製這個網址：${confirmUrl}</p>`;
  return {
    subject: '請確認訂閱 Simon 全球現金流研究週報',
    html: shell('確認訂閱', body, '這是訂閱流程的通知信，沒有行銷內容。若非本人申請，請忽略，我們不會再寄信給你。'),
    text: `你好，我們收到用這個 Email 訂閱「Simon 全球現金流研究週報」的申請。\n請在 48 小時內開啟以下連結完成確認，確認後才會開始寄送：\n${confirmUrl}\n\n若非本人申請，請忽略這封信。`,
  };
}

// 歡迎信：第 0、2、4、7、10、14、21 天
export const WELCOME_DAYS = [0, 2, 4, 7, 10, 14, 21];
const TOPIC = {
  'real-estate': ['房地產出租', 'library/?cat=residential'], 'activation': ['老屋與閒置資產活化', 'activation/'], 'stocks-etf': ['股票與 ETF', 'library/?cat=equities'],
  'bonds': ['債券與金融知識', 'library/?cat=fixed-income'], 'fcn': ['FCN 與結構型商品', 'fcn/'], 'retirement': ['退休與財務自由', 'fire/'],
  'equipment': ['設備出租與自動化事業', 'library/?cat=self-service'], 'digital': ['數位產品與知識變現', 'library/?cat=knowledge'], 'business-ai': ['企業經營與 AI 應用', 'library/?cat=software'],
};
export function welcomeMail(step, interests = []) {
  const c = `welcome-d${WELCOME_DAYS[step]}`;
  const T = [
    ['訂閱完成：先從研究手冊開始', `<p>謝謝你確認訂閱。這份週報每週整理一次被動收入與資產現金流研究：哪些模式真的有現金流、要扣掉哪些成本、本金風險在哪裡。</p><p>先送上《Simon 被動收入資產研究手冊》，八大資產領域、資金門檻、成本與風險一次看完：</p>${btn(utm('guide/', c), '閱讀研究手冊')}<p>接下來三週，你會收到 6 封短信，每封只講一個觀念。不想收了，隨時可以按下方退訂。</p>`],
    ['被動收入最容易被忽略的兩件事：成本與本金', `<p>很多「月入幾萬」的說法只算了營業收入。真正的被動收入要再扣掉：固定成本、變動成本、稅、管理時間，以及<b>本金回收</b>（設備會壞、會折舊，拿回自己的錢不算收入）。</p><p>另外，借款與質押拿到的錢是負債，不是收入。</p>${btn(utm('methodology/', c), '看本站怎麼拆解淨現金流')}`],
    ['每 100 萬本金，能換到多少現金流？', `<p>同樣 100 萬，放定存、買高股息 ETF、買車位出租、開自助洗衣店，得到的現金流、要花的時間、承擔的本金風險完全不同。</p><p>本站用同一套公式並排比較，數字附來源；查不到的會寫「待查證」，不硬給。</p>${btn(utm('million/', c), '看每百萬元現金流比較')}`],
    ['全球真實案例：別人怎麼經營，賺不賺錢', `<p>我們整理了日本、美國、英國、香港、新加坡等地的公開財報、官方統計與平台資料，對照台灣的可行性。</p><p>要提醒：企業財報不等於個人報酬，海外報酬也不能直接套用在台灣。</p>${btn(utm('global/', c), '看全球實證資料')}`],
    ['你手上的資產，可以怎麼活化？', `<p>先盤點現有資產（房子、車位、設備、技能、股票），再看能不能轉成穩定現金流，通常比從零開始風險更低。</p><p>老屋出租、閒置店面、車位、屋頂，都有不同的成本與法規要先算。</p>${btn(utm('asset-map/', c), '用資產地圖找方向')}`],
    ['依你的興趣：本週研究專題', null],
    ['接下來，你想看哪些研究？', `<p>三週的歡迎信到這裡結束，之後每週一封研究週報。</p><p>你可以隨時修改想看的主題；如果有想深入的問題（例如自己的資產活化方向），也可以主動提出，我們會評估是否適合做成研究或提供諮詢。本站不銷售金融商品，也不提供個別金融商品的買賣建議。</p>${btn(utm('newsletter/?pref=1', c), '選擇我想看的研究')}<p><a href="${utm('contact/', c)}">主動提出問題或諮詢需求</a></p>`],
  ];
  let [subject, html] = T[step];
  if (step === 5) {
    const picks = interests.filter((t) => TOPIC[t]).slice(0, 3);
    const list = (picks.length ? picks : ['real-estate', 'stocks-etf', 'retirement']).map((t) => `<li><a href="${utm(TOPIC[t][1], c)}">${TOPIC[t][0]}</a></li>`).join('');
    html = `<p>${picks.length ? '依你選擇的興趣' : '你還沒有選擇興趣，先給你三個最多人看的主題'}，這些是可以先讀的研究：</p><ul>${list}</ul><p>想換主題，可以在信件下方修改偏好。</p>`;
  }
  return { subject, html, text: html.replace(/<li>/g, '\n・').replace(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g, '$2（$1）').replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n'), campaign: c };
}
export const wrapMarketing = (env, l, title, m) => ({ ...m, html: shell(title, m.html, footHtml(env, l)), text: m.text + footText(env, l) });
