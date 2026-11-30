/**
 * Google 表單 → 有人報名就用 LINE 官方帳號傳訊息通知你
 * （AI 短影音幼幼班報名表用；其他表單也能直接套用）
 *
 * 安裝步驟（只要做一次）：
 * 1. 打開報名表的「編輯」畫面 → 右上角「⋮」→「Apps Script（指令碼編輯器）」
 * 2. 把預設內容全部刪掉，貼上這整個檔案 → 按「儲存」
 * 3. 左側齒輪「專案設定」→ 最下面「指令碼屬性」→ 新增兩個：
 *      LINE_TOKEN = LINE Developers 後台 Messaging API 分頁的 Channel access token (long-lived)
 *      LINE_TO    = Basic settings 分頁的 Your user ID（U 開頭）
 * 4. 上方函式選單選「testNotify」→ 按「執行」→ 依指示授權 → 手機 LINE 應該收到測試訊息
 * 5. 左側鬧鐘「觸發條件」→「新增觸發條件」→ 函式選 onFormSubmit、
 *    事件來源選「表單」、事件類型選「提交表單時」→ 儲存
 *
 * 注意：要先用手機 LINE 把你的官方帳號加為好友，才收得到。
 */
var CAPACITY = 20; // 名額

function onFormSubmit(e) {
  var form = FormApp.getActiveForm();
  var lines = ['📝 新報名！', form.getTitle(), ''];
  e.response.getItemResponses().forEach(function (r) {
    var a = r.getResponse();
    if (Array.isArray(a)) a = a.join('、');
    lines.push(r.getItem().getTitle() + '：' + a);
  });
  var email = e.response.getRespondentEmail();
  if (email) lines.push('Email：' + email);
  var n = form.getResponses().length;
  lines.push('', '目前報名：' + n + ' / ' + CAPACITY + ' 人' + (n >= CAPACITY ? '（⚠️ 已額滿）' : ''));
  pushLine_(lines.join('\n'));
}

function testNotify() {
  pushLine_('✅ 測試成功！之後有人填報名表，就會在這裡通知你。');
}

function pushLine_(text) {
  var p = PropertiesService.getScriptProperties();
  var token = p.getProperty('LINE_TOKEN'), to = p.getProperty('LINE_TO');
  if (!token || !to) throw new Error('請先在「專案設定 → 指令碼屬性」填入 LINE_TOKEN 和 LINE_TO');
  var res = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({ to: to, messages: [{ type: 'text', text: text.slice(0, 4900) }] }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) throw new Error('LINE 推播失敗：' + res.getResponseCode() + ' ' + res.getContentText());
}
