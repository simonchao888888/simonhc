// Email Provider Adapter：resend | brevo | log（僅限非正式環境，信件寫入 dev_outbox 不寄出）
// 切換供應商只要改 EMAIL_PROVIDER 與對應金鑰，業務邏輯不變。
import { hmacB64, nowIso, safeEqual, sha256, hintEmail } from './lib.js';

export function providerName(env) {
  const p = env.EMAIL_PROVIDER || 'log';
  if (p === 'log' && env.ENVIRONMENT === 'production') return 'none'; // 正式環境不得假裝寄出
  return p;
}
export function configured(env) {
  const p = providerName(env);
  return (p === 'resend' && !!env.RESEND_API_KEY) || (p === 'brevo' && !!env.BREVO_API_KEY) || p === 'log';
}

function fromAddr(env) { return env.EMAIL_FROM || 'Simon 金融早報 <daily@simonhc.com>'; }

// 每封信都帶 List-Unsubscribe 與 RFC 8058 一鍵退訂標頭
export function listHeaders(unsubUrl, mailto) {
  const h = { 'List-Unsubscribe': `<${unsubUrl}>${mailto ? `, <mailto:${mailto}?subject=unsubscribe>` : ''}` };
  h['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  return h;
}

async function resendBatch(env, msgs) {
  const r = await fetch('https://api.resend.com/emails/batch', {
    method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(msgs.map((m) => ({ from: m.from || fromAddr(env), to: [m.to], subject: m.subject, html: m.html, text: m.text, headers: m.headers, reply_to: env.EMAIL_REPLY_TO || undefined }))),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return msgs.map(() => ({ ok: false, error: `resend ${r.status}: ${JSON.stringify(j).slice(0, 200)}` }));
  return (j.data || []).map((d) => ({ ok: true, id: d.id }));
}

async function brevoOne(env, m) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { email: ((m.from || fromAddr(env)).match(/<(.+)>/) || [, m.from || fromAddr(env)])[1], name: ((m.from || '').match(/^(.+?)\s*</) || [, 'Simon 金融早報'])[1] }, to: [{ email: m.to }], subject: m.subject, htmlContent: m.html, textContent: m.text, headers: m.headers }),
  });
  const j = await r.json().catch(() => ({}));
  return r.ok ? { ok: true, id: j.messageId } : { ok: false, error: `brevo ${r.status}: ${JSON.stringify(j).slice(0, 200)}` };
}

async function logBatch(env, msgs) {
  const out = [];
  for (const m of msgs) {
    await env.DB.prepare('INSERT INTO dev_outbox (to_hash, to_hint, subject, text, headers, at) VALUES (?,?,?,?,?,?)')
      .bind(await sha256(m.to), hintEmail(m.to), m.subject, m.text, JSON.stringify(m.headers || {}), nowIso()).run();
    out.push({ ok: true, id: `log-${crypto.randomUUID()}` });
  }
  return out;
}

/** 寄送一批（≤100）信件，回傳與輸入同序的結果 */
export async function sendBatch(env, msgs) {
  const p = providerName(env);
  if (p === 'resend') return resendBatch(env, msgs);
  if (p === 'brevo') return Promise.all(msgs.map((m) => brevoOne(env, m)));
  if (p === 'log') return logBatch(env, msgs);
  return msgs.map(() => ({ ok: false, error: '郵件服務尚未設定' }));
}
export const sendOne = async (env, m) => (await sendBatch(env, [m]))[0];

// ---------- 交易型信件 ----------
const FOOT = (env) => `\n\n——\nSimon 金融知識研究所｜${env.SITE_URL}\n營運主體：${env.OPERATOR_NAME || '待設定'}｜聯絡：${env.CONTACT_EMAIL || ''}\n本信件為訂閱流程通知。`;
const wrap = (title, body) => `<!DOCTYPE html><html lang="zh-Hant-TW"><body style="margin:0;background:#F4F6F9;font-family:'Noto Sans TC','PingFang TC',Arial,sans-serif;color:#1B2533;line-height:1.7"><table role="presentation" width="100%"><tr><td align="center" style="padding:16px"><table role="presentation" width="100%" style="max-width:560px;background:#fff;border-radius:10px"><tr><td style="background:#10243A;color:#fff;padding:18px 22px;border-bottom:3px solid #B89B62;font-weight:700">Simon 金融早報｜${title}</td></tr><tr><td style="padding:22px">${body}</td></tr></table></td></tr></table></body></html>`;

export function sendConfirmationEmail(env, to, confirmUrl) {
  return sendOne(env, {
    to, subject: '請確認訂閱 Simon 金融早報',
    html: wrap('確認訂閱', `<p>你好，我們收到用這個 Email 訂閱「Simon 金融早報」的申請。</p><p>請在 48 小時內點下方按鈕完成確認；確認後才會開始收到電子報。</p><p><a href="${confirmUrl}" style="display:inline-block;background:#2457A6;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:700">確認訂閱</a></p><p style="font-size:13px;color:#5A6675">如果不是你本人申請，請忽略這封信，我們不會再寄信給你。<br>按鈕無法點擊時，請複製此網址：${confirmUrl}</p>`),
    text: `你好，我們收到用這個 Email 訂閱「Simon 金融早報」的申請。\n請在 48 小時內開啟以下連結完成確認：\n${confirmUrl}\n\n如果不是你本人申請，請忽略這封信。${FOOT(env)}`,
  });
}
export function sendWelcomeEmail(env, to, prefsUrl, unsubUrl, oneClickUrl) {
  return sendOne(env, {
    to, subject: '歡迎訂閱 Simon 金融早報', headers: listHeaders(oneClickUrl || unsubUrl, env.UNSUB_MAILTO),
    html: wrap('訂閱完成', `<p>訂閱完成，謝謝你。</p><p>每天台灣時間 07:30，你會收到 3–5 分鐘讀完的金融早報：全球與台灣金融政策、核心數據、一則融資知識。內容只做金融教育，不推薦個股、不銷售金融商品。</p><p>你可以<a href="${prefsUrl}">設定想看的主題</a>，或隨時<a href="${unsubUrl}">一鍵取消訂閱</a>。</p><p>先從這裡開始：<a href="${env.SITE_URL}/learn/">融資學習中心</a>｜<a href="${env.SITE_URL}/tools/">免費金融工具</a></p>`),
    text: `訂閱完成，謝謝你。\n每天台灣時間 07:30 寄出金融早報。\n主題設定：${prefsUrl}\n取消訂閱：${unsubUrl}${FOOT(env)}`,
  });
}
export function sendTestEmail(env, to, issue) {
  return sendOne(env, { to, subject: `[測試] ${issue.subject}`, html: issue.html, text: issue.text, headers: issue.headers });
}
export function sendLinkEmail(env, to, subject, line, url) {
  return sendOne(env, { to, subject, html: wrap(subject, `<p>${line}</p><p><a href="${url}">${url}</a></p><p style="font-size:13px;color:#5A6675">連結 48 小時內有效；若非本人操作請忽略。</p>`), text: `${line}\n${url}\n連結 48 小時內有效；若非本人操作請忽略。${FOOT(env)}` });
}

// ---------- Webhook 驗證 ----------
/** Resend 使用 Svix 簽章：HMAC-SHA256(secret, `${id}.${timestamp}.${body}`)，5 分鐘內有效 */
export async function verifyResendWebhook(env, req, body) {
  const id = req.headers.get('svix-id'), ts = req.headers.get('svix-timestamp'), sigs = req.headers.get('svix-signature') || '';
  if (!env.RESEND_WEBHOOK_SECRET || !id || !ts) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const secret = Uint8Array.from(atob(env.RESEND_WEBHOOK_SECRET.replace(/^whsec_/, '')), (c) => c.charCodeAt(0));
  const expected = await hmacB64(secret, `${id}.${ts}.${body}`);
  return sigs.split(' ').some((s) => safeEqual(s.split(',')[1], expected));
}
/** Brevo 不提供 HMAC 簽章：以設定在 webhook 網址上的長隨機 token 驗證，並限制來源事件格式 */
export function verifyBrevoWebhook(env, url) {
  return !!env.BREVO_WEBHOOK_TOKEN && safeEqual(url.searchParams.get('token'), env.BREVO_WEBHOOK_TOKEN);
}
/** 把供應商事件標準化為 delivered | bounced | complained | opened | clicked */
export function normalizeEvent(provider, p) {
  if (provider === 'resend') {
    const t = { 'email.delivered': 'delivered', 'email.bounced': 'bounced', 'email.complained': 'complained', 'email.opened': 'opened', 'email.clicked': 'clicked' }[p.type];
    return t && { type: t, messageId: p.data?.email_id, email: (p.data?.to || [])[0], hard: p.data?.bounce?.type !== 'Transient' };
  }
  if (provider === 'brevo') {
    const t = { delivered: 'delivered', hard_bounce: 'bounced', soft_bounce: 'soft_bounce', spam: 'complained', complaint: 'complained', opened: 'opened', unique_opened: 'opened', click: 'clicked' }[p.event];
    return t && { type: t === 'soft_bounce' ? 'bounced' : t, messageId: p['message-id'], email: p.email, hard: t !== 'soft_bounce' };
  }
  return null;
}
