// 在真的瀏覽器量「選好影片 → 成片可以下載」的秒數（只印秒數與長度，不印字幕內容）
// 用法：node run.mjs chrome|safari <影片> <次數> [網址]
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import os from 'node:os';
const [, , kind, FILE, N = '1', URL0 = 'https://edit.houlala.win/app/?perf=1'] = process.argv, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const READ = `const A=window.HLApp,j=A&&A.job; return JSON.stringify({d:window.HLAuto&&HLAuto.data,step:(document.querySelector('#auStep')||{}).textContent,prog:!document.querySelector('#auProg').hidden,done:!document.querySelector('#auDone').hidden,note:document.querySelector('#auIdleNote').textContent,tip:document.querySelector('#auTip').hidden?'':document.querySelector('#auTipTxt').textContent,job:j&&{st:j.state,W:j.W,H:j.H,fps:Math.round(j.fps||0),took:j.took,size:j.blob&&j.blob.size,label:j.label,why:j.why},fresh:!!(A&&A.jobFresh()),out:A?A.total/A.S.speed:0,src:A&&A.clips[0]?A.clips[0].dur:0,subs:A?A.S.subs.length:0,playing:A&&A.playing,errs:window.__errs||[]})`;
const CAPS = `return JSON.stringify({ua:navigator.userAgent,cores:navigator.hardwareConcurrency,gpu:(()=>{try{const g=document.createElement('canvas').getContext('webgl'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)}catch(e){return String(e)}})(),filter:'filter' in CanvasRenderingContext2D.prototype,aenc:typeof AudioEncoder,venc:typeof VideoEncoder,webgpu:!!navigator.gpu,opfs:!!(navigator.storage&&navigator.storage.getDirectory)})`;
async function chrome() {
  const { chromium } = await import('playwright-core'); const b = await chromium.launch({ channel: 'chrome', headless: false });
  return { async run(f) { const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }), p = await ctx.newPage(); await p.addInitScript(() => { window.__errs = []; addEventListener('error', (e) => __errs.push(e.message)); }); await p.goto(URL0); await p.evaluate(() => HL.ready); await f({ js: (s) => p.evaluate(`(()=>{${s}})()`), file: () => p.setInputFiles('#file', FILE), shot: (o) => p.screenshot({ path: o }), save: async (o) => { const [d] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(HLApp.job.blob); a.download = 'o.mp4'; a.click(); })]); await d.saveAs(o); } }); await ctx.close(); }, close: () => b.close() };
}
async function safari() {
  const PORT = 4567, dr = spawn('safaridriver', ['-p', String(PORT)], { stdio: 'inherit' }); await wait(1500);
  const W = async (m, u, b) => { const r = await fetch(`http://localhost:${PORT}${u}`, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }), j = await r.json(); if (j.value && j.value.error) throw new Error(j.value.error + '：' + j.value.message); return j.value; };
  return { async run(f) { const s = await W('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }), id = s.sessionId; const js = (x) => W('POST', `/session/${id}/execute/sync`, { script: x, args: [] });
    try { await W('POST', `/session/${id}/timeouts`, { script: 60000, pageLoad: 60000 }); await W('POST', `/session/${id}/window/rect`, { width: 1280, height: 860 }).catch(() => {}); await W('POST', `/session/${id}/url`, { url: URL0 }); await js(`window.__errs=[];addEventListener('error',(e)=>__errs.push(e.message));`); for (let i = 0; i < 20 && !(await js('return !!(window.HLAuto&&HL.cfg)')); i++) await wait(500);
      await f({ js, file: async () => { const e = await W('POST', `/session/${id}/element`, { using: 'css selector', value: '#file' }); await W('POST', `/session/${id}/element/${Object.values(e)[0]}/value`, { text: FILE }); }, shot: async (o) => fs.writeFileSync(o, Buffer.from(await W('GET', `/session/${id}/screenshot`), 'base64')),
        save: async (o) => { const n = +(await js('return HLApp.job.blob.size')); await js(`window.__b=null;HLApp.job.blob.arrayBuffer().then((b)=>{window.__b=new Uint8Array(b)})`); for (let i = 0; i < 40 && !(await js('return !!window.__b')); i++) await wait(250); const out = fs.openSync(o, 'w'); for (let a = 0; a < n; a += 3e6) { const t = await js(`let s='';const u=window.__b.subarray(${a},${Math.min(n, a + 3e6)});for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)`); fs.writeSync(out, Buffer.from(t, 'base64')); } fs.closeSync(out); } }); }
    finally { await W('DELETE', `/session/${id}`).catch(() => {}); } }, close: () => dr.kill() };
}
const drv = await (kind === 'safari' ? safari() : chrome()); console.log('主機', os.cpus()[0].model, os.cpus().length, '核心', Math.round(os.totalmem() / 2 ** 30), 'GB', os.release());
try {
  for (let k = 1; k <= +N; k++) await drv.run(async (d) => {
    if (k === 1) console.log('環境', await d.js(CAPS)); const t0 = Date.now(); await d.file(); let s, tip = '', shot = 0, seen = 0;
    for (;;) { await wait(400); s = JSON.parse(await d.js(READ)); if (s.tip && s.tip !== tip) { tip = s.tip; console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)}s 提示：${tip}`); } if (s.done && !shot) { shot = 1; await wait(1200); await d.shot(`shot-${kind}-${k}.png`); }
      if (s.prog || s.done) seen = 1; if (s.fresh || (seen && !s.prog && s.note) || Date.now() - t0 > 400e3) break; }
    const x = s.d || {}, v = (n) => (x[n] == null ? '-' : (x[n] / 1000).toFixed(1));
    console.log(`#${k} ${s.fresh ? '完成' : '沒有完成'} 總計 ${v('total')} 秒｜匯入 ${v('import')}・聲音 ${v('audio')}・辨識 ${v('asr')}・分析 ${v('plan')}・套用 ${v('style')}・看到成片 ${v('preview')}・匯出 ${v('export')}（每秒 ${s.job?.fps} 格）｜原片 ${s.src.toFixed(1)} → ${s.out.toFixed(1)} 秒・字幕 ${s.subs} 句｜${s.job ? `${s.job.W}×${s.job.H} ${(s.job.size / 1048576 || 0).toFixed(1)} MB ${s.job.label || s.job.why || ''}` : ''} ${s.note} ${s.errs.length ? '錯誤 ' + JSON.stringify(s.errs) : ''}`);
    if (k === 1 && s.fresh) { await d.save(`out-${kind}.mp4`); console.log('存檔', fs.statSync(`out-${kind}.mp4`).size); }
  });
} catch (e) { console.log('驅動程式錯誤', e.message); } finally { await drv.close(); }
process.exit(0);
