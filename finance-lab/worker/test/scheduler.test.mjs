// 排程表與 GitHub 觸發：時間對應正確、沒有金鑰時只略過不報錯、失敗訊息不含金鑰
import test from 'node:test';
import assert from 'node:assert/strict';
import { pipelinePlan, dispatchPipeline } from '../src/scheduler.js';

const at = (iso) => new Date(iso);   // 以 UTC 表示；台北 = UTC+8

test('台北 05:00 全部擷取、06:00 產生電子報（07:30 寄送前）', () => {
  assert.deepEqual(pipelinePlan(at('2026-12-08T21:00:00Z')), ['all']);      // 12/9 05:00 台北
  assert.deepEqual(pipelinePlan(at('2026-12-08T22:00:00Z')), ['daily']);    // 12/9（週三）06:00
  assert.deepEqual(pipelinePlan(at('2026-12-09T04:00:00Z')), ['daily']);    // 12:00
  assert.deepEqual(pipelinePlan(at('2026-12-09T02:00:00Z')), ['events']);   // 10:00
  assert.deepEqual(pipelinePlan(at('2026-12-09T18:00:00Z')), []);           // 02:00 深夜不跑
});

test('週一加週報、每月 1 日加月報', () => {
  assert.deepEqual(pipelinePlan(at('2026-12-13T22:00:00Z')), ['daily', 'weekly']);   // 12/14 週一 06:00
  assert.deepEqual(pipelinePlan(at('2026-12-31T22:00:00Z')), ['daily', 'monthly']);  // 2027/1/1 06:00
});

test('沒有 GH_DISPATCH_TOKEN 時略過', async () => {
  const r = await dispatchPipeline({}, 'daily');
  assert.equal(r.ok, false); assert.equal(r.skipped, true);
});

test('觸發成功與失敗；失敗訊息不含金鑰', async () => {
  const orig = globalThis.fetch;
  try {
    let seen;
    globalThis.fetch = async (url, init) => { seen = { url, init }; return { status: 204, text: async () => '' }; };
    const ok = await dispatchPipeline({ GH_DISPATCH_TOKEN: 'secret-token-123' }, 'daily');
    assert.equal(ok.ok, true);
    assert.match(seen.url, /actions\/workflows\/finance-pipeline\.yml\/dispatches$/);
    assert.deepEqual(JSON.parse(seen.init.body), { ref: 'main', inputs: { stage: 'daily' } });
    globalThis.fetch = async () => ({ status: 401, text: async () => 'Bad credentials' });
    const bad = await dispatchPipeline({ GH_DISPATCH_TOKEN: 'secret-token-123' }, 'daily');
    assert.equal(bad.ok, false);
    assert.ok(!bad.message.includes('secret-token-123'));
  } finally { globalThis.fetch = orig; }
});
