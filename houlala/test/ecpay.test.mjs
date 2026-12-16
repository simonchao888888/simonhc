import test from 'node:test';
import assert from 'node:assert/strict';
import { checkMac, verify, STAGE, tradeDate } from '../src/ecpay.js';

// 綠界文件的範例（測試商店 3002607）
test('CheckMacValue 與綠界文件範例一致', async () => {
  const p = { ChoosePayment: 'ALL', EncryptType: '1', ItemName: 'Apple iphone 15', MerchantID: '3002607', MerchantTradeDate: '2023/03/12 15:30:23', MerchantTradeNo: 'ecpay20230312153023', PaymentType: 'aio', ReturnURL: 'https://www.ecpay.com.tw/receive.php', TotalAmount: '30000', TradeDesc: '促銷方案' };
  assert.equal(await checkMac(p, STAGE.HashKey, STAGE.HashIV), '6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840');
});
test('verify 拒絕被竄改的參數', async () => {
  const p = { MerchantID: '3002607', MerchantTradeNo: 'HL1', RtnCode: '1', TradeAmt: '500' };
  p.CheckMacValue = await checkMac(p, STAGE.HashKey, STAGE.HashIV);
  assert.equal(await verify(p, STAGE), true);
  assert.equal(await verify({ ...p, TradeAmt: '5' }, STAGE), false);
});
test('交易時間格式', () => { assert.match(tradeDate(new Date('2026-01-01T00:00:00Z')), /^2026\/01\/01 08:00:00$/); });
