// B7.0 獨立審查找到的問題，固定成測試：node ui70.cjs cmp|cmpm|note|flip|dimm|pdf（public/ 開 8766；dimm 需 IMG=有標註線的測試圖）
const { chromium } = require('playwright'), fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8766/interior/index.html', M = process.argv[2], MOB = M.endsWith('m');
let bad = 0; const ok = (c, n, x = '') => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} [${M}] ${n}${x !== '' ? ' — ' + x : ''}`); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: MOB ? { width: 375, height: 760 } : { width: 1280, height: 800 }, isMobile: MOB, hasTouch: MOB })).newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); const st = (f, a) => p.evaluate(f, a), until = (f, t = 90000) => p.waitForFunction(f, null, { timeout: t }).then(() => true, () => false);
  await p.goto(BASE); await until(() => window.__app);
  if (M.startsWith('cmp')) {
    await st(() => __app.act.reno()); const sel = () => st(() => [...document.querySelectorAll('#stage select')].map((q) => q.value).join('|')), on = () => { const e = document.getElementById('split'); return window.__app && e && !e.hidden; };
    ok(await until(on), '前後比較出現'); const a = await sel(); await p.reload(); ok(await until(on), '重新整理後比較線還在'); await p.waitForTimeout(500); ok((await sel()) === a && a === 'reno:A|cur', '左右狀態不變', await sel());
    await st(() => __app.act.view('2')); await p.waitForTimeout(500); await st(() => __app.act.view('3')); ok(await until(on), '離開再回來仍可比較'); const s2 = (await sel()).split('|'); ok(s2[0] !== s2[1], '左右不會是同一個狀態', s2.join('|'));
    await st(() => __app.act.tool('7')); await p.waitForTimeout(400); const t = await st(() => document.querySelector('#panel').innerText); ok(/用老屋單價計算，含廚具、衛浴/.test(t) && /不含廚具、衛浴整間、室內門/.test(t), '老屋起點用老屋單價，並說明和預算頁的差別');
  }
  if (M === 'note') {
    const card = await st(() => document.querySelector('[data-scope="hsinchu"]').textContent); ok(/廚具、衛浴整間、室內門/.test(card), '新成屋案例卡列出全部不含項目', card);
    await st(() => __app.go('budget')); await p.waitForTimeout(800); for (const k of ['used']) await st((q) => __app.act.cond(q), k); await p.waitForTimeout(400); const t = await st(() => document.querySelector('#page').innerText); ok(/「老屋翻新」參考行情/.test(t) && !/公開的「屋況良好的中古屋」/.test(t), '中古屋行情照來源原意標示');
    await st(() => __app.openHouse('hsinchu', 2)); await st(() => __app.act.tool('5')); await p.waitForTimeout(600); await p.locator('#panel .iss button', { hasText: '臥室1偏小' }).last().click(); await p.waitForTimeout(400); const h = await st(() => document.querySelector('#panel').textContent); ok(/已經放單人床/.test(h) && !/改放單人床或/.test(h), '已放單人床就不再建議改單人床'); const m = h.match(/合計 ([\d.]+) m，這個坪數要 ([\d.]+) m 才滿分，差 ([\d.]+) m/); ok(m && Math.abs(m[2] - m[1] - m[3]) < .001, '收納差額算式正確', m?.slice(1).join(' '));
    await p.setViewportSize({ width: 375, height: 760 }); await st(() => __app.go('budget')); await p.waitForTimeout(900); ok(await st(() => { const e = document.querySelector('.wf').getBoundingClientRect(); return e.right <= innerWidth && e.left >= 0; }), '手機費用累加圖完整顯示'); ok(await st(() => document.documentElement.scrollWidth <= innerWidth), '沒有橫向溢出');
  }
  if (M === 'dimm') { await p.setInputFiles('input[type=file]', process.env.IMG); await until(() => /圖上讀到/.test(document.querySelector('#panel')?.innerText || '')); await p.waitForTimeout(500); const r = await st(() => { const d = __app.D2, t = d.t, k = d.mk; const c = d.c.getBoundingClientRect(), y = c.top + t.oy + Math.min(k.a[1], k.b[1]) * t.k - 24, q = [...document.querySelectorAll('#stage > *, #stage .glass, #stage .tag')].filter((e) => !e.contains(d.c) && e.getClientRects().length).map((e) => e.getBoundingClientRect()).filter((z) => z.height < 80 && z.top < c.top + 80); return [y, Math.max(...q.map((z) => z.bottom), 0)]; }); ok(r[0] >= r[1] - 1, '要核對的尺寸沒有被標籤蓋住', r.map(Math.round).join(' ≥ ')); }
  if (M === 'flip') {
    await st(() => __app.openHouse('hsinchu', 2)); await p.waitForTimeout(600); await st(() => __app.go('purpose')); await until(() => document.querySelector('.choice65')); const cards = await st(() => [...document.querySelectorAll('.choice65')].map((e) => e.textContent.replace(/\s+/g, ' ')));
    ok(cards.every((t) => /屋況：/.test(t) && /不含 /.test(t)), '每張方案卡都有屋況與不含項目'); const f = cards.find((t) => /轉售/.test(t)); ok(/屋況良好的中古屋（這個用途/.test(f) && !/不含 [^。]*衛浴整間/.test(f), '轉售方案用中古屋單價，含廚衛', f.slice(0, 90));
    const cond = () => st(() => __app.P.budget.cond + '/' + (__app.P.budget.cond0 || '')); await st(() => __app.act.purpose('flip')); await p.waitForTimeout(500); ok((await cond()) === 'used/new', '套用後預算改用中古屋屋況', await cond()); await st(() => __app.act.purpose('live')); await p.waitForTimeout(500); ok((await cond()) === 'new/', '換回自住會還原新成屋', await cond());
    await st(() => __app.act.purpose('flip')); await p.waitForTimeout(300); await st(() => __app.act.undo()); await p.waitForTimeout(500); ok((await cond()) === 'new/', '復原會還原屋況', await cond()); await st(() => __app.act.purpose('revive')); await p.waitForTimeout(400); await p.reload(); await until(() => window.__app?.P); ok((await cond()) === 'old/new', '老屋活化用老屋單價，重新整理後保留', await cond());
    await st(() => __app.openHouse('hsinchu', 2)); await st(() => __app.act.tool('5')); await p.waitForTimeout(700); const [h, a] = await st(() => [document.querySelector('#panel').textContent, __app.D2.areas]); const v = h.match(/臥室1偏小淨面積 ([\d.]+)/)?.[1], r = await st(() => __app.D2.plan.rooms.filter((q) => q.type === 'bedroom').map((q) => __app.D2.areas[q.id].toFixed(1))); ok(r.includes(v), '健檢面積和平面圖相同', v + ' / ' + r.join('、'));
    await st(() => __app.go('home')); await p.waitForTimeout(400); await p.goto(BASE + '#/studio/house-hsinchu/compare'); await p.reload(); await until(() => window.__app); ok(/設計工作室/.test(await p.title()), '還原時分頁標題立刻正確', await p.title());
  }
  if (M === 'pdf') {
    await st(() => __app.openHouse('hsinchu', 2)); await st(() => __app.go('report')); await p.waitForSelector('#rp.done', { timeout: 160000 }); const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#pdfb').click()]), f = await d.path(), raw = fs.readFileSync(f).toString('latin1'), un = (s) => [...raw.matchAll(/<([0-9a-f]{8,})> Tj/g)].map((m) => m[1].match(/.{4}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join('')).join('\n'), t = un();
    ok(/專案基本資料/.test(t) && /下一步與聯絡方式/.test(t), 'PDF 文字可以搜尋', t.length + ' 字'); ok(/標準型，約 [\d,]+–[\d,]+ 萬元/.test(t), '第 2 頁金額是區間', t.match(/標準型，約 .*/)?.[0]); ok(/URI\(mailto:/.test(raw) && /URI\(https:\/\/simonhc\.com\/interior\/#\/consult\)/.test(raw), 'Email 與表單連結可以點');
  }
  ok(!errs.length, '沒有程式錯誤', errs.join(' / ')); console.log('RESULT', bad ? 'FAIL ' + bad : 'PASS'); await b.close(); process.exit(bad ? 1 : 0);
})();
