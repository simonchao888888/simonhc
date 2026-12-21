// 綠界 ECPay 全方位金流（AIO）：產生結帳表單、驗證回傳的 CheckMacValue
// 文件：https://developers.ecpay.com.tw/?p=2856 （CheckMacValue：參數依名稱排序 → 前後加 HashKey/HashIV → 綠界版 URL encode → 轉小寫 → SHA256 → 轉大寫）

// 綠界公開的測試商店（測試環境專用，不會真的扣款）
export const STAGE = { MerchantID: '3002607', HashKey: 'pwFHCqoQZGmho4w6', HashIV: 'EkRm7iFT261dpevs' };
export const ENDPOINT = {
  stage: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
  prod: 'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5',
};

export function creds(env) {
  if (env.ECPAY_MODE === 'off') return null; // 付費方案未開放：不建立訂單，也不接受任何付款通知
  if (env.ECPAY_MODE === 'prod') {
    if (!env.ECPAY_MERCHANT_ID || !env.ECPAY_HASH_KEY || !env.ECPAY_HASH_IV) return null;
    return { MerchantID: env.ECPAY_MERCHANT_ID, HashKey: env.ECPAY_HASH_KEY, HashIV: env.ECPAY_HASH_IV, mode: 'prod' };
  }
  return { ...STAGE, mode: 'stage' };
}

// 綠界（.NET HttpUtility.UrlEncode）規則：空白 → +，保留 - _ . ! * ( )，其餘百分比編碼後轉小寫
function ecEncode(s) {
  return encodeURIComponent(s).replace(/%20/g, '+').replace(/'/g, '%27').replace(/~/g, '%7E').toLowerCase()
    .replace(/%2d/g, '-').replace(/%5f/g, '_').replace(/%2e/g, '.').replace(/%21/g, '!').replace(/%2a/g, '*').replace(/%28/g, '(').replace(/%29/g, ')');
}

export async function checkMac(params, key, iv) {
  const keys = Object.keys(params).filter((k) => k !== 'CheckMacValue').sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const raw = `HashKey=${key}&` + keys.map((k) => `${k}=${params[k]}`).join('&') + `&HashIV=${iv}`;
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ecEncode(raw)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export async function verify(params, c) {
  if (!params.CheckMacValue) return false;
  const mac = await checkMac(params, c.HashKey, c.HashIV);
  // 固定時間比較
  const a = mac, b = String(params.CheckMacValue).toUpperCase();
  if (a.length !== b.length) return false;
  let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const pad = (n) => String(n).padStart(2, '0');
export function tradeDate(d = new Date()) {
  const t = new Date(d.getTime() + 8 * 3600e3); // 台北時間
  return `${t.getUTCFullYear()}/${pad(t.getUTCMonth() + 1)}/${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}`;
}

export async function checkoutParams({ c, tradeNo, amount, site, userId, itemName }) {
  const p = {
    MerchantID: c.MerchantID,
    MerchantTradeNo: tradeNo,
    MerchantTradeDate: tradeDate(),
    PaymentType: 'aio',
    TotalAmount: String(amount),
    TradeDesc: 'Houlala annual membership',
    ItemName: itemName,
    ReturnURL: `${site}/api/pay/notify`,
    OrderResultURL: `${site}/api/pay/return`,
    ClientBackURL: `${site}/account/`,
    ChoosePayment: 'ALL',
    EncryptType: '1',
    CustomField1: String(userId),
  };
  p.CheckMacValue = await checkMac(p, c.HashKey, c.HashIV);
  return p;
}
