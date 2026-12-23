// 在 iPhone 模擬器的 Safari 跑一次「選好影片 → 成片可以下載」，找 iOS 才會出現的錯誤。
// 注意：模擬器用的是電腦的處理器與記憶體，速度和記憶體都不能代表真的 iPhone，不可當成真機測試結果。
// 用法：node ios.mjs <影片> [q720]；NOSIM=1 只開伺服器（可用一般瀏覽器開 http://localhost:8790/app/?perf=1 試）
// 做法：本機伺服器提供 houlala/public，在剪輯頁多放一支測試程式自動選檔並回報；/api/* 轉給正式站（雲端辨識是真的）
import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { execFileSync, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const [, , FILE, MODE = ''] = process.argv, ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public'), PORT = +process.env.PORT || 8790, API = 'https://edit.houlala.win', OUT = process.env.OUT || '.';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', m4a: 'audio/mp4', mp3: 'audio/mpeg', wasm: 'application/wasm' };
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1) + 's'; let finish; const done = new Promise((r) => { finish = r; });
const PAGE = `(async()=>{const q=[];let busy=0;const log=(o)=>{q.push(JSON.stringify(o));go()},go=async()=>{if(busy)return;busy=1;while(q.length)await fetch('/__r',{method:'POST',body:q.shift()}).catch(()=>{});busy=0};
addEventListener('error',(e)=>log({錯誤:e.message,位置:(e.filename||'').split('/').pop()+':'+e.lineno}));addEventListener('unhandledrejection',(e)=>log({未處理:String(e.reason&&(e.reason.stack||e.reason.message)||e.reason).slice(0,300)}));
const ce=console.error;console.error=(...a)=>{log({console:a.map(String).join(' ').slice(0,300)});ce.apply(console,a)};
const w=(ms)=>new Promise((r)=>setTimeout(r,ms));for(let i=0;i<240&&!(window.HLAuto&&window.HL&&HL.cfg);i++)await w(250);const A=window.HLApp;if(!A)return log({結束:'剪輯器沒有載入'});
const sup=async()=>{const o={};for(const h of ['prefer-hardware','no-preference'])for(const [n,W,H] of [['1080',1080,1920],['720',720,1280]])try{o[n+' '+h]=(await VideoEncoder.isConfigSupported({codec:'avc1.640028',width:W,height:H,bitrate:8e6,framerate:30,hardwareAcceleration:h})).supported}catch(e){o[n+' '+h]=String(e.message||e)}try{o.aac=(await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:128000})).supported}catch(e){o.aac=String(e.message||e)}return o};
log({ua:navigator.userAgent,寬高:innerWidth+'x'+innerHeight,核心:navigator.hardwareConcurrency,濾鏡:'filter' in CanvasRenderingContext2D.prototype,OffscreenCanvas:typeof OffscreenCanvas,VideoDecoder:typeof VideoDecoder,VideoEncoder:typeof VideoEncoder,AudioEncoder:typeof AudioEncoder,支援:await sup(),opfs:!!(navigator.storage&&navigator.storage.getDirectory),安全環境:isSecureContext,模式:document.body.className});
${/q720/.test(MODE) ? 'A.S.q=720;A.S.qPicked=true;A.syncUI();' : ''}const b=await(await fetch('/__v')).blob(),f=new File([b],'${path.basename(FILE)}',{type:'${/mov$/i.test(FILE) ? 'video/quicktime' : 'video/mp4'}'});log({影片:b.size});
const T=performance.now(),dt=new DataTransfer();dt.items.add(f);const inp=document.querySelector('#file');inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));let last='',seen=0,shot=0;const S=(x)=>document.querySelector(x);
for(;;){await w(500);const j=A.job,o={進度:S('#auProg').hidden?'':(S('#auStep')||{}).textContent,完成:!S('#auDone').hidden,說明:S('#auIdleNote').textContent,提示:S('#auTip').hidden?'':S('#auTipTxt').textContent,匯出:j&&j.state+(j.why?' '+j.why:''),字幕:A.S.subs.length},k=JSON.stringify(o);if(k!==last){last=k;log({秒:+((performance.now()-T)/1000).toFixed(1),...o})}
if(o.完成&&!shot){shot=1;await w(1500);await fetch('/__shot?done',{method:'POST'})}if(o.進度||o.完成)seen=1;if(A.jobFresh()||(seen&&!o.進度&&!o.完成&&o.說明)||performance.now()-T>1500e3)break}
const j=A.job;log({秒數:HLAuto.data,可下載:!!A.jobFresh(),尺寸:j&&j.W+'x'+j.H,每秒格數:j&&Math.round(j.fps||0),大小:j&&j.blob&&j.blob.size,格式:j&&j.label,原片:A.clips[0]&&A.clips[0].dur,成片:A.total/A.S.speed,切點:A.clips.map((c)=>c.cuts.filter((x)=>!x.off).map((x)=>[x.k,x.s,x.e])),標題長度:(A.S.title.text||'').length});
if(j&&j.blob)await fetch('/__f',{method:'POST',body:j.blob});await fetch('/__shot?end',{method:'POST'});while(q.length)await w(100);await w(300);log({結束:'ok'})})()`;
const shot = (n) => { if (!process.env.NOSIM) spawnSync('xcrun', ['simctl', 'io', 'booted', 'screenshot', path.join(OUT, `ios-${n}.png`)], { stdio: 'ignore' }); };
http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'); try {
    if (u.pathname === '/__t.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(PAGE); }
    if (u.pathname === '/__v') { r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': fs.statSync(FILE).size }); return fs.createReadStream(FILE).pipe(r); }
    if (u.pathname === '/__shot') { shot(u.search.slice(1)); r.writeHead(204); return r.end(); }
    if (u.pathname === '/__f') { const w = fs.createWriteStream(path.join(OUT, 'out-ios.mp4')); q.pipe(w); w.on('finish', () => { console.log(at(), '存檔', fs.statSync(path.join(OUT, 'out-ios.mp4')).size); r.writeHead(204); r.end(); }); return; }
    const body = async () => { const a = []; for await (const c of q) a.push(c); return Buffer.concat(a); };
    if (u.pathname === '/__r') { const s = String(await body()); console.log(at(), s); r.writeHead(204); r.end(); if (s.includes('"結束"')) finish(); return; }
    if (u.pathname.startsWith('/api/')) { const h = { origin: API, 'user-agent': 'houlala-ios-test' }; for (const k of ['content-type', 'x-job', 'x-sec', 'x-idx']) if (q.headers[k]) h[k] = q.headers[k]; for (const k in q.headers) if (/^x-/.test(k)) h[k] = q.headers[k]; const b = q.method === 'GET' ? undefined : await body(), t = Date.now(), a = await fetch(API + q.url, { method: q.method, headers: h, body: b }), d = Buffer.from(await a.arrayBuffer()); if (/asr$|analyze$/.test(u.pathname)) console.log(at(), u.pathname, a.status, (b ? (b.length / 1024 | 0) + 'KB ' : '') + (Date.now() - t) + 'ms'); r.writeHead(a.status, { 'content-type': a.headers.get('content-type') || 'application/json' }); return r.end(d); }
    let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    let d = fs.readFileSync(f); const ext = f.split('.').pop(), h = { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' }; if (u.pathname === '/app/') d = Buffer.from(String(d).replace('</body>', '<script src="/__t.js"></script></body>'));
    const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''); if (m) { const a = +m[1], b = m[2] ? Math.min(+m[2], d.length - 1) : d.length - 1; r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${d.length}`, 'content-length': b - a + 1 }); return r.end(d.subarray(a, b + 1)); }
    r.writeHead(200, { ...h, 'content-length': d.length }); r.end(d);
  } catch (e) { console.log(at(), '伺服器錯誤', u.pathname, e.message); r.writeHead(502); r.end(); }
}).listen(PORT);
const LINK = `http://localhost:${PORT}/app/?perf=1`;
if (!process.env.NOSIM) {
  const sc = (...a) => execFileSync('xcrun', ['simctl', ...a], { encoding: 'utf8' }), all = JSON.parse(sc('list', 'devices', 'available', '-j')).devices, list = Object.entries(all).filter(([k]) => /iOS/.test(k)).flatMap(([k, v]) => v.filter((d) => /^iPhone/.test(d.name)).map((d) => ({ ...d, os: k.replace(/^.*iOS-/, '').replace(/-/g, '.') }))).sort((a, b) => parseFloat(b.os) - parseFloat(a.os));
  console.log('可用的 iOS：', [...new Set(list.map((d) => d.os))].join('、')); const want = process.env.IOS, d = list.find((x) => (!want || x.os.startsWith(want)) && !/e$|SE|mini/.test(x.name)) || list[0]; console.log('使用', d.name, 'iOS', d.os);
  sc('boot', d.udid); spawnSync('xcrun', ['simctl', 'bootstatus', d.udid], { stdio: 'ignore', timeout: 600e3 }); console.log(at(), '模擬器開好'); for (let i = 0; i < 6; i++) { const r = spawnSync('xcrun', ['simctl', 'openurl', d.udid, LINK], { encoding: 'utf8' }); if (!r.status) break; console.log(at(), '開網址失敗，重試', (r.stderr || '').slice(0, 200)); await new Promise((x) => setTimeout(x, 15e3)); }
}
const lim = setTimeout(() => { shot('timeout'); console.log(at(), '逾時'); finish(); }, (+process.env.LIMIT || 1700) * 1e3); await done; clearTimeout(lim); shot('last'); process.exit(0);
