// SIMON HC 研究週報寄送狀態：三個頁面（融資站 /newsletter/、/newsletter/archive/、simonhc.com/newsletter/）共用這一支，
// 狀態只讀中央名單服務 /api/crm/status，不在頁面寫死文字。元素：<p data-nl-status>（可放備用文字，讀不到狀態時保留）
(function () {
  var els = document.querySelectorAll('[data-nl-status]');
  if (!els.length || !window.fetch) return;
  var API = (document.currentScript && document.currentScript.dataset.api) || 'https://finance.simonhc.com/api';
  function text(j) {
    var last = j.last_weekly ? '上一期：' + j.last_weekly.issue + '。' : '';
    switch (j.weekly) {
      case 'scheduled': return '寄送中：' + (j.weekly_schedule || '每週六早上') + '自動寄出。' + last;
      case 'paused': return '本期暫停寄送（由 Simon 暫停）。' + last + '訂閱與確認信照常運作。';
      case 'awaiting_approval': return '寄信服務已就緒：訂閱後會立即寄確認信。週報正式寄出前由 Simon 確認內容，確認後於' + (j.weekly_schedule || '每週六早上') + '寄出。' + last;
      case 'no_email_service': return '寄信服務尚未設定：訂閱申請會先保存，設定完成後才寄確認信。';
      default: return '';
    }
  }
  fetch(API + '/crm/status', { headers: { accept: 'application/json' } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { var t = j && j.ok && text(j); if (t) els.forEach(function (e) { e.textContent = t; e.hidden = false; e.dataset.state = j.weekly; }); })
    .catch(function () { /* 讀不到就保留頁面上的備用文字 */ });
})();
