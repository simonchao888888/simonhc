/* 雲端內容分析：6 秒內有結果就直接用；超過 6 秒先用規則做出成片，晚到的標題只變成可以點的選項，不自動改成片、不重新匯出 */
const { open, ok, main, speechVideo } = require('./lib.cjs');
main(async () => {
  const file = speechVideo('house60'), AI = { ok: true, titles: ['高鐵特區值得買嗎？', '管理費一坪80元', '竹北三房總價1580萬'], keys: [[0, '1580萬']], hook: 0, turn: [], num: [0], end: 5, template: 'house', mood: '時尚' };
  const run = async (delay, body, f) => {
    const { b, ctx, p, errs } = await open({ auto: true, fix: 'house60' }); let n = 0;
    await ctx.route('**/api/analyze', async (r) => { n++; await new Promise((x) => setTimeout(x, delay)); await r.fulfill({ status: body ? 200 : 502, contentType: 'application/json', body: JSON.stringify(body || { ok: false }) }).catch(() => {}); });
    await p.setInputFiles('#file', file); await p.waitForFunction(() => HLApp.S.auto?.done && !HLApp.asrBusy, null, { timeout: 40000 });
    const look = () => p.evaluate(() => ({ src: HLApp.S.auto.src, notes: HLApp.S.auto.notes.join('；'), title: HLApp.S.title.text.replace(/\*/g, ''), chips: [...document.querySelectorAll('#auTitles .chip, #auTitles button')].map((x) => x.textContent), sig: HLApp.exportSig(), job: HLApp.job?.id, ms: HLAuto.data?.plan })); await f(p, look, () => n); ok(!errs.length, '沒有程式錯誤 ' + errs.join('｜')); await b.close();
  };
  await run(300, AI, async (p, look, n) => { await p.waitForTimeout(300); const a = await look(); ok(a.src === 'ai' && a.title === AI.titles[0] && !/分析/.test(a.notes) && n() === 1, `很快就有結果：直接用雲端的標題「${a.title}」`); });
  await run(9000, AI, async (p, look) => {
    await p.waitForTimeout(200); const a = await look(); ok(a.src === 'rule' && /超過 6 秒/.test(a.notes) && a.title && a.ms > 5800 && a.ms < 7500, `9 秒才回來：等到 ${(a.ms / 1000).toFixed(1)} 秒就先用規則的標題「${a.title}」並說明`);
    await p.waitForFunction(() => HLApp.job?.state, null, { timeout: 10000 }); const j = await look(); await p.waitForFunction((t) => HLApp.S.auto.titles.includes(t), AI.titles[1], { timeout: 12000 }); await p.waitForTimeout(300); const c = await look();
    ok(c.title === a.title && c.sig === j.sig && c.job === j.job, '晚到的結果不改動成片，也沒有重新匯出'); ok(AI.titles.slice(0, 2).every((t) => c.chips.includes(t)) && a.chips.every((t) => c.chips.includes(t)) && new Set(c.chips).size === c.chips.length, '晚到的標題變成選項：' + c.chips.join('、')); ok(!/超過 6 秒/.test(c.notes) && /晚了幾秒/.test(c.notes), '說明換成：' + c.notes);
    await p.click(`#auTitles >> text=${AI.titles[0]}`); await p.waitForTimeout(200); ok((await look()).title === AI.titles[0], '點一下就換成那個標題');
  });
  await run(200, null, async (p, look) => { const a = await look(); ok(a.src === 'rule' && /沒有成功/.test(a.notes) && a.title, `分析失敗：改用規則「${a.title}」並說明`); });
});
