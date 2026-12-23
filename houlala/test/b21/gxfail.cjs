/* 顯示卡合成出問題時要自動退回原本的畫法，照樣做出成片：畫面全黑、中途失去顯示卡、完全不能用 */
const { open, ok, main, flat } = require('./lib.cjs');
main(async () => {
  for (const kind of ['正常', '畫面不對', '中途失去顯示卡', '沒有 WebGL']) {
    const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(8)); await p.waitForFunction(() => HLApp.vtotal > 7);
    const r = await p.evaluate(async (kind) => {
      const S = HLApp.S; HLApp.applyTemplate('house', true); S.title.text = '竹北三房'; S.outro.on = false; HLApp.rebuild(); await HLApp.loadMedia(); localStorage['hl:path'] = 'g'; localStorage.removeItem('hl:gx');
      const mix = HLGL.mix; let n = 0; if (kind === '沒有 WebGL') HLGL.mix = () => null; else { const g = mix(), v = g.video; g.video = function (...a) { n++; if (kind === '畫面不對') return; if (kind === '中途失去顯示卡' && n === 60) g.gl.getExtension('WEBGL_lose_context').loseContext(); return v.apply(this, a); }; }
      const j = await HLApp.exportJob(360, {}), first = [localStorage['hl:path'], localStorage['hl:gx'] || '']; if (kind === '中途失去顯示卡') { const g = mix(), v = g.video; let k = 0; g.video = function (...a) { if (++k === 60) g.gl.getExtension('WEBGL_lose_context').loseContext(); return v.apply(this, a); }; S.label = '第二次'; HLApp.rebuild(); await HLApp.exportJob(360, {}); } const u = URL.createObjectURL(j.blob || new Blob()), e = document.createElement('video'); e.muted = true; e.src = u; await new Promise((r) => { e.onloadeddata = e.onerror = r; setTimeout(r, 8000); }); e.currentTime = 4; await new Promise((r) => { e.onseeked = r; setTimeout(r, 3000); });
      const c = document.createElement('canvas'); c.width = 36; c.height = 64; const x = c.getContext('2d'); x.drawImage(e, 0, 0, 36, 64); const d = x.getImageData(0, 40, 36, 10).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; const g2 = kind === '中途失去顯示卡' ? !!mix() : true;
      return { st: j.state, why: j.why, dur: e.duration, lum: Math.round(s / (d.length / 4)), path: localStorage['hl:path'], gx: localStorage['hl:gx'] || '', used: !!j.gx, n, g2, first, again: (() => { const k = HLApp.startJob(360, { bench: 1 }); k.cancel(); return k.path; })() };
    }, kind);
    const back = kind === '畫面不對' || kind === '中途失去顯示卡', dev = kind === '中途失去顯示卡'; ok(r.st === 'done' && Math.abs(r.dur - 8) < .2 && r.lum > 90, `${kind}：照樣做出 ${r.dur?.toFixed(2)} 秒的成片，畫面正常（亮度 ${r.lum}） ${r.why || ''}`); if (kind === '中途失去顯示卡') ok(r.first[0] === 'g' && !r.first[1], '中途失去顯示卡：只發生一次時，下次匯出還是先試顯示卡'); ok(back ? !r.used && (dev ? r.path === 'd' && r.gx === 'no' : r.path === 'g' && !r.gx && r.again === 'd') : r.path === 'g' && !r.gx, `${kind}：${dev ? '自動改用原本的畫法，之後也不再試' : back ? '這支影片改用原本的畫法，下一支還是可以用顯示卡' : kind === '正常' ? '用顯示卡合成' : '直接用原本的畫法'}（畫了 ${r.n} 格）`);
    const e2 = errs.filter((x) => !/匯出失敗|顯示卡|WebGL|CONTEXT_LOST/i.test(x)); ok(!e2.length, `${kind}：沒有其他程式錯誤 ${e2.join('｜').slice(0, 300)}`); await b.close();
  }
  { // 顯示卡加速的一般畫布全都讀不到（Safari 虛擬機的情況，記憶體很滿時也會）：試跑、核對、匯出都要能只靠顯示卡做完
    const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(8)); await p.waitForFunction(() => HLApp.vtotal > 7);
    const r = await p.evaluate(async () => {
      const S = HLApp.S; HLApp.applyTemplate('house', true); S.title.text = '竹北三房'; S.outro.on = false; HLApp.rebuild(); await HLApp.loadMedia(); for (const k of ['path', 'gx', 'gxok']) localStorage.removeItem('hl:' + k);
      const cpu = new WeakSet(), C = [OffscreenCanvas.prototype, HTMLCanvasElement.prototype]; for (const P of C) { const o = P.getContext; P.getContext = function (t, a) { const g = o.call(this, t, a); if (t !== '2d' || a?.willReadFrequently) cpu.add(this); return g; }; }
      const V = window.VideoFrame, bad = (c) => c?.getContext && !cpu.has(c); window.VideoFrame = new Proxy(V, { construct(T, [src, o]) { if (bad(src)) throw new DOMException('Canvas has no frame', 'InvalidStateError'); return new T(src, o); } });
      for (const X of [OffscreenCanvasRenderingContext2D, CanvasRenderingContext2D]) { const g = X.prototype.getImageData; X.prototype.getImageData = function (...a) { if (bad(this.canvas)) throw new DOMException('讀不到', 'InvalidStateError'); return g.apply(this, a); }; }
      await HLApp.benchExport(360); const j = await HLApp.exportJob(360, {}); return { paths: HLApp.paths, path: localStorage['hl:path'], ok: localStorage['hl:gxok'], st: j.state, why: j.why, used: j.path, unsure: HLGL.mix()?.unsure };
    });
    ok(r.st === 'done' && r.used === 'g' && r.path === 'g' && r.ok === '1', `一般畫布都讀不到：照樣用顯示卡做出成片（試跑每秒格數 一般 ${r.paths?.w?.toFixed(0)}、直接 ${r.paths?.d?.toFixed(0)}、顯示卡 ${r.paths?.g?.toFixed(0)}；${r.unsure} 格沒辦法比對） ${r.why || ''}`);
    const e2 = errs.filter((x) => !/匯出失敗|顯示卡|WebGL|讀不到/i.test(x)); ok(!e2.length, `一般畫布都讀不到：沒有其他程式錯誤 ${e2.join('｜').slice(0, 300)}`); await b.close();
  }
  { // 試跑時顯示卡剛好不能用（重來中），所以記成一般畫布；正式匯出時一般畫布讀不到 → 依序改試，最後用顯示卡做完並記住
    const { b, p, errs } = await open(); await p.setInputFiles('#file', flat(8)); await p.waitForFunction(() => HLApp.vtotal > 7);
    const r = await p.evaluate(async () => {
      const S = HLApp.S; HLApp.applyTemplate('house', true); S.outro.on = false; HLApp.rebuild(); await HLApp.loadMedia(); for (const k of ['gx', 'gxok']) localStorage.removeItem('hl:' + k); localStorage['hl:path'] = 'w';
      const V = window.VideoFrame, G = HLGL.mix().canvas; let on = 0; window.VideoFrame = new Proxy(V, { construct(T, [src, o]) { if (src?.getContext && src !== G && on) throw new DOMException('Canvas has no frame', 'InvalidStateError'); return new T(src, o); } });
      const pf = HLApp.gxProof; await pf(360); on = 1; const j = await HLApp.exportJob(360, {}); return { st: j.state, why: j.why, path: j.path, ls: localStorage['hl:path'] };
    }); ok(r.st === 'done' && r.path === 'g' && r.ls === 'g', `一般畫布突然讀不到：自動改用顯示卡做完，之後也用它（${r.path}／${r.ls}） ${r.why || ''}`); await b.close();
  }
  { // 一般畫布讀不到，顯示卡畫出來又不對：沒有能用的畫法了，要說清楚並改提供即時錄製，不是只叫人「再試一次」
    const { b, p } = await open(); await p.setInputFiles('#file', flat(8, 'none')); await p.waitForFunction(() => HLApp.vtotal > 7);
    const r = await p.evaluate(async () => { const S = HLApp.S; HLApp.applyTemplate('house', true); S.outro.on = false; HLApp.rebuild(); await HLApp.loadMedia(); localStorage['hl:path'] = 'd'; await HLApp.gxProof(360); const g = HLGL.mix(), G = g.canvas, V = window.VideoFrame; g.video = () => {}; window.VideoFrame = new Proxy(V, { construct(T, [src, o]) { if (src?.getContext && src !== G) throw new DOMException('Canvas has no frame', 'InvalidStateError'); return new T(src, o); } }); const j = await HLApp.exportJob(360, {}); return [j.state, j.why, !!j.error?.unsupported]; });
    ok(r[0] === 'fail' && r[2] && /讀不到畫面內容/.test(r[1]), `所有畫法都不能用：${r[1]}（提供即時錄製 ${r[2]}）`); await b.close();
  }
  { // 顯示卡整個重來一次之後，濾鏡和合成都要能再建立
    const { b, p } = await open(); const r = await p.evaluate(async () => { const c = new OffscreenCanvas(64, 64); c.getContext('2d').fillRect(0, 0, 64, 64); const k = { b: 1.1, c: 1, s: 1, sep: 0 }, a = !!HLGL.draw(c, 64, 64, k), g = HLGL.mix(); HLGL.draw(c, 64, 64, k).getContext('webgl').getExtension('WEBGL_lose_context').loseContext(); g.gl.getExtension('WEBGL_lose_context').loseContext(); await new Promise((r) => setTimeout(r, 1300)); return [a, !!HLGL.draw(c, 64, 64, k), !!HLGL.mix(), HLGL.mix() !== g]; });
    ok(r.every(Boolean), '顯示卡重來之後：濾鏡和合成都重新建立成功 ' + r.join('／')); await b.close();
  }
  // 編碼再解碼的核對：正常要過；編碼器拿到的畫面上下顛倒、慢一格、顏色跑掉都要抓得出來
  const { b, p } = await open(); await p.setInputFiles('#file', flat(8)); await p.waitForFunction(() => HLApp.vtotal > 7); await p.evaluate(() => { HLApp.applyTemplate('house', true); });
  for (const [k, good] of [['正常', 1], ['上下顛倒', 0], ['慢一格', 0], ['顏色跑掉', 0]]) {
    const r = await p.evaluate(async (k) => {
      await HLApp.loadMedia(); localStorage.removeItem('hl:gxok'); const V = window.VideoFrame, G = HLGL.mix().canvas; let last = null;
      if (k !== '正常') window.VideoFrame = new Proxy(V, { construct(t, [src, o]) { if (src !== G) return new t(src, o); const c = new OffscreenCanvas(G.width, G.height), x = c.getContext('2d'); if (k === '上下顛倒') { x.translate(0, c.height); x.scale(1, -1); } if (k === '顏色跑掉') x.filter = 'hue-rotate(25deg)'; x.drawImage(src, 0, 0); if (k === '慢一格') { const l = last || c; last = c; return new t(l, o); } return new t(c, o); } });
      const t = performance.now(), ok = await HLApp.gxProof(720); window.VideoFrame = V; return [ok, HLApp.gxDiff, Math.round(performance.now() - t), localStorage['hl:gxok'] || ''];
    }, k); ok(r[0] === !!good && !!r[3] === !!good, `編碼再解碼核對（${k}）：${r[0] ? '一致' : '抓到不一致'}，最大差 ${r[1]}，花 ${r[2]} 毫秒`);
  }
  await b.close();
});
