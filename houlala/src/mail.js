// 會員通知信：透過 Resend 寄出（寄件網域 houlala.win）。
// 需要 Cloudflare 機密 RESEND_API_KEY；沒有設定時不寄信，只記錄在 settings.mail_last_error，管理後台看得到。
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function setSetting(env, k, v) {
  await env.DB.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(k, String(v)).run();
}

export async function sendMail(env, { to, subject, title, lines, button, footer }) {
  const site = env.SITE_URL || '';
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;padding:24px 12px;font-family:'Noto Sans TC','PingFang TC',system-ui,sans-serif;color:#18181b">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px 24px">
<div style="font-weight:900;font-size:18px;margin-bottom:18px"><span style="display:inline-block;background:#FFC93C;color:#1a1300;border-radius:8px;width:28px;height:28px;text-align:center;line-height:28px;margin-right:8px">H</span>Houlala 網感剪輯</div>
<h1 style="font-size:20px;margin:0 0 12px">${esc(title)}</h1>
${lines.map((l) => `<p style="margin:0 0 12px;line-height:1.7;font-size:15px">${esc(l)}</p>`).join('')}
${button ? `<p style="margin:22px 0"><a href="${esc(button.url)}" style="display:inline-block;background:#FFC93C;color:#1a1300;font-weight:800;text-decoration:none;padding:12px 22px;border-radius:999px">${esc(button.text)}</a></p><p style="font-size:12px;color:#71717a;word-break:break-all">如果按鈕無法點選，請複製這個網址到瀏覽器：<br>${esc(button.url)}</p>` : ''}
<p style="margin-top:24px;font-size:12px;color:#71717a;line-height:1.6">${esc(footer || '這是系統自動寄出的信件。如果你沒有註冊 Houlala 網感剪輯，請忽略這封信。')}<br><a href="${esc(site)}" style="color:#71717a">${esc(site.replace(/^https?:\/\//, ''))}</a></p>
</div></body></html>`;
  const text = [title, '', ...lines, button ? `\n${button.text}：${button.url}` : '', '', footer || ''].join('\n');
  if (!env.RESEND_API_KEY) {
    await setSetting(env, 'mail_last_error', `${new Date().toISOString()} 尚未設定 RESEND_API_KEY，未寄出：${subject}`);
    if (env.DEV_MAIL_LOG === '1') await setSetting(env, 'dev_last_mail', JSON.stringify({ to, subject, text, button }));
    return { ok: false, skipped: true };
  }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM || 'Houlala 網感剪輯 <noreply@houlala.win>', to: Array.isArray(to) ? to : [to], subject, html, text, reply_to: env.CONTACT_EMAIL || undefined }),
    });
    if (!r.ok) { const t = (await r.text()).slice(0, 200); await setSetting(env, 'mail_last_error', `${new Date().toISOString()} Resend ${r.status}：${t}`); return { ok: false }; }
    await setSetting(env, 'mail_last_ok', new Date().toISOString());
    return { ok: true };
  } catch (e) {
    await setSetting(env, 'mail_last_error', `${new Date().toISOString()} ${String(e.message || e).slice(0, 200)}`);
    return { ok: false };
  }
}

// ---- 各種通知信 ----
export const mailVerify = (env, to, url) => sendMail(env, {
  to, subject: '請確認你的 Email｜Houlala 網感剪輯', title: '確認你的 Email',
  lines: ['感謝註冊 Houlala 網感剪輯！請按下方按鈕確認這是你的 Email。', '連結 3 天內有效。'],
  button: { text: '確認 Email', url },
});
export const mailAdminNew = (env, to, who, approvalOn) => sendMail(env, {
  to, subject: `新會員${approvalOn ? '待審核' : '加入'}：${who.email}`, title: approvalOn ? '有新會員等待審核' : '有新會員加入',
  lines: [`Email：${who.email}`, `註冊方式：${who.google ? 'Google' : 'Email＋密碼'}`, approvalOn ? '請到管理後台同意或拒絕。' : '（目前不需審核，已自動開通）'],
  button: { text: '打開管理後台', url: `${env.SITE_URL}/admin/` }, footer: '這是寄給管理員的通知。',
});
export const mailApproved = (env, to) => sendMail(env, {
  to, subject: '你的帳號已開通｜Houlala 網感剪輯', title: '帳號審核通過，歡迎加入！',
  lines: ['你的 Houlala 網感剪輯會員已經開通，現在可以匯出影片、使用自動字幕。', '影片都在你的手機瀏覽器裡處理，不會上傳。'],
  button: { text: '開始剪輯', url: `${env.SITE_URL}/app/` }, footer: '有任何問題，直接回覆這封信即可。',
});
export const mailRejected = (env, to) => sendMail(env, {
  to, subject: '會員申請結果｜Houlala 網感剪輯', title: '會員申請結果',
  lines: ['很抱歉，你的會員申請這次沒有通過。', '如有疑問，直接回覆這封信與我們聯絡。'],
  footer: '這是系統自動寄出的信件。',
});
