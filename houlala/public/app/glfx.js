/* 濾鏡的顯示卡版本：Safari 的畫布沒有 filter 功能，原本要逐點計算（1080p 一格約 30 毫秒以上），改用 WebGL 計算
   算法和逐點版本（app.js 的 pixelColor）一致：亮度 → 對比 → 飽和度 → 復古色 */
'use strict';
(() => {
let cv = null, gl = null, prog = null, loc = null, tex = null, buf = null;
// 顯示卡偶爾會整個重來（Safari 的顯示卡程序當掉、手機記憶體不足），畫布會跟著失效：隔 1 秒可以再建立，連續三次才放棄
const lives = () => { let n = 0, at = -1e9; return { get no() { return n > 2 || performance.now() - at < 1000; }, hit() { n++; at = performance.now(); } }; }, L1 = lives(), L2 = lives();
const VS = 'attribute vec2 p;attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=vec4(p,0.,1.);}';
const FS = 'precision highp float;varying vec2 v;uniform sampler2D t;uniform vec4 k;void main(){vec3 x=texture2D(t,v).rgb;x=clamp((x*k.x-.5)*k.y+.5,0.,1.);float l=dot(x,vec3(.299,.587,.114));x=l+(x-l)*k.z;if(k.w>0.){vec3 y=vec3(dot(x,vec3(.393,.769,.189)),dot(x,vec3(.349,.686,.168)),dot(x,vec3(.272,.534,.131)));x+=(y-x)*k.w;}gl_FragColor=vec4(clamp(x,0.,1.),1.);}';
function init() {
  if (gl) return true; if (L1.no) return false;
  try {
    cv = document.createElement('canvas'); gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('沒有 WebGL');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog); loc = { p: gl.getAttribLocation(prog, 'p'), q: gl.getAttribLocation(prog, 'q'), k: gl.getUniformLocation(prog, 'k') };
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc.p); gl.enableVertexAttribArray(loc.q); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(loc.q, 2, gl.FLOAT, false, 16, 8);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    { const me = cv; me.addEventListener('webglcontextlost', () => { if (cv === me) { gl = null; L1.hit(); } }); }
    return true;
  } catch (e) { console.warn('WebGL 濾鏡不可用', e); gl = null; L1.hit(); return false; }
}
// 貼圖座標依旋轉角度轉正（iPhone 直式影片的原始資料是橫的）
const UV = { 0: [0, 1, 1, 1, 0, 0, 1, 0], 90: [1, 1, 1, 0, 0, 1, 0, 0], 180: [1, 0, 0, 0, 1, 1, 0, 1], 270: [0, 0, 0, 1, 1, 0, 1, 1] };
/* 回傳處理好的畫布（尺寸 w×h）；不能用時回傳 null */
function draw(src, w, h, k, rot = 0) {
  if (!init()) return null;
  try {
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); const u = UV[rot] || UV[0], P = [-1, -1, 1, -1, -1, 1, 1, 1], a = new Float32Array(16);
    for (let i = 0; i < 4; i++) { a[i * 4] = P[i * 2]; a[i * 4 + 1] = P[i * 2 + 1]; a[i * 4 + 2] = u[i * 2]; a[i * 4 + 3] = u[i * 2 + 1]; }
    gl.bufferData(gl.ARRAY_BUFFER, a, gl.STREAM_DRAW); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.uniform4f(loc.k, k.b, k.c, k.s, k.sep); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (gl.getError()) return null; return cv;
  } catch (e) { return null; }
}
/* ---------- 匯出用：整格都在顯示卡上合成 ----------
   影片、濾鏡、推近、暗角、顆粒一次算完，標題、字幕、圖案各自一張貼圖疊上去，成品就是這張 WebGL 畫布，直接交給編碼器。
   為什麼：Safari 把一般畫布轉成影格時，會把整張畫面搬回處理器再轉一次；WebGL 畫布只在顯示卡裡複製。貼圖內容沒變就不重傳 */
const V2 = 'attribute vec2 p;uniform vec4 r;uniform vec2 z;varying vec2 v;varying vec2 o;void main(){o=r.xy+p*r.zw;v=p;gl_Position=vec4(o.x/z.x*2.-1.,1.-o.y/z.y*2.,0.,1.);}';
const F_VID = 'precision highp float;varying vec2 v;varying vec2 o;uniform sampler2D t;uniform sampler2D n;uniform vec3 m0;uniform vec3 m1;uniform vec4 k;uniform vec4 w;uniform vec4 a;uniform vec4 b;uniform vec4 f;uniform vec4 g;uniform vec2 h;uniform vec2 d;'
  + 'vec3 tx(vec2 c){vec3 q=vec3(c,1.);return texture2D(t,vec2(dot(q,m0),dot(q,m1))).rgb;}' // 顯示位置 → 原始畫面的位置
  + 'float D(float x){return x<=.25?((16.*x-12.)*x+4.)*x:sqrt(x);}'
  + 'vec3 soft(vec3 c,vec4 s){vec3 d=vec3(D(c.r),D(c.g),D(c.b));return mix(c,mix(c-(1.-2.*s.rgb)*c*(1.-c),c+(2.*s.rgb-1.)*(d-c),step(.5,s.rgb)),s.a);}'
  + 'void main(){vec3 x=d.x>0.?(tx(v+d)+tx(v-d)+tx(v+vec2(d.x,-d.y))+tx(v+vec2(-d.x,d.y)))*.25:tx(v);' // 縮小時取四點平均，斜線和文字才不會有鋸齒
  + 'x=clamp((min(x*k.x,vec3(w.w))-.5)*k.y+.5,0.,1.);float l=dot(x,w.rgb);x=clamp(l+(x-l)*k.z,0.,1.);' // 亮度、對比、飽和度
  + 'if(k.w>0.){vec3 y=vec3(dot(x,vec3(.393,.769,.189)),dot(x,vec3(.349,.686,.168)),dot(x,vec3(.272,.534,.131)));x=clamp(x+(y-x)*k.w,0.,1.);}' // 復古
  + 'if(a.a>0.)x=soft(x,a);if(b.a>0.)x=soft(x,b);x=mix(x,vec3(1.),f.x);' // 色調、色溫、閃白
  + 'if(f.y>0.)x*=1.-f.y*clamp((distance(o,g.xy)-g.z)/(g.w-g.z),0.,1.);' // 暗角
  + 'if(f.z>0.){vec3 s=texture2D(n,(o-h)/256.).rgb;x=mix(x,mix(2.*x*s,1.-2.*(1.-x)*(1.-s),step(.5,x)),f.z);}' // 顆粒
  + 'gl_FragColor=vec4(x,1.);}';
const F_LAY = 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform float a;void main(){gl_FragColor=texture2D(t,v)*a;}';
const F_BOX = 'precision highp float;varying vec2 o;uniform vec4 c;uniform vec4 e;void main(){vec2 s=clamp(min(o+.5,e.zw)-max(o-.5,e.xy),0.,1.);float a=c.a*s.x*s.y;gl_FragColor=vec4(c.rgb*a,a);}';
// 影片轉正：顯示位置（左上角為 0,0）對應到原始畫面的位置
const ROT = { 0: [[1, 0, 0], [0, 1, 0]], 90: [[0, 1, 0], [-1, 0, 1]], 180: [[-1, 0, 1], [0, -1, 1]], 270: [[0, -1, 1], [1, 0, 0]] };
const cols = new Map();
function rgba(s) {
  let c = cols.get(s); if (c) return c; let m;
  if ((m = /^#([0-9a-f]{6})$/i.exec(s))) c = [0, 2, 4].map((i) => parseInt(m[1].substr(i, 2), 16) / 255).concat(1);
  else if ((m = /^#([0-9a-f]{3})$/i.exec(s))) c = [...m[1]].map((x) => parseInt(x + x, 16) / 255).concat(1);
  else if ((m = /^rgba?\(([^)]+)\)$/.exec(s))) { const n = m[1].split(',').map(Number); c = [n[0] / 255, n[1] / 255, n[2] / 255, n[3] ?? 1]; } else throw new Error('不認得的顏色 ' + s);
  cols.set(s, c); return c;
}
let mx = null; const cpu = !('filter' in CanvasRenderingContext2D.prototype); // Safari：貼圖用處理器畫的畫布，上傳時不用從顯示卡搬回來
function mk2d(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', cpu ? { willReadFrequently: true } : undefined); }
function build() {
  const cv = self.OffscreenCanvas && /Chrom(e|ium)\//.test(navigator.userAgent) ? new OffscreenCanvas(2, 2) : document.createElement('canvas');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('沒有 WebGL');
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader'); return o; };
  const pg = (fs, names) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, V2)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); const u = { r: 0, z: 0 }; for (const n of ['r', 'z', ...names]) u[n] = gl.getUniformLocation(p, n); return { p, u }; };
  const tx = (wrap = gl.CLAMP_TO_EDGE) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [a, b] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const V = pg(F_VID, ['t', 'n', 'm0', 'm1', 'k', 'w', 'a', 'b', 'f', 'g', 'h', 'd']), L = pg(F_LAY, ['t', 'a']), B = pg(F_BOX, ['c', 'e']); gl.useProgram(V.p); gl.uniform1i(V.u.t, 0); gl.uniform1i(V.u.n, 1); gl.useProgram(L.p); gl.uniform1i(L.u.t, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const vt = tx(), ft = tx(), lay = new Map(); let nt = null, cur = null, W = 0, H = 0, sc = null, up = 0;
  const use = (P) => { if (cur !== P) { gl.useProgram(P.p); cur = P; } return P.u; }, put = (P, x, y, w, h) => { gl.uniform4f(P.u.r, x, y, w, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const send = (t, src) => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); up++; } };
  const get = (n) => { let l = lay.get(n); if (!l) lay.set(n, l = { key: null, t: tx(), g: null, y: 0, h: 0, r: null }); return l; };
  const show = (l, x, y, w, h, a) => { send(l.t); gl.uniform1f(use(L).a, a); put(L, x, y, w, h); };
  const fit = (l, w, h) => { const c = (l.g ||= mk2d(w, h)).canvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else { l.g.setTransform(1, 0, 0, 1, 0, 0); l.g.clearRect(0, 0, w, h); } return l.g; };
  const me = {
    canvas: cv, gl, hit: false, diff: 0, unsure: 0, get uploads() { return up; },
    lost: () => gl.isContextLost(),
    // 開始一次匯出：設定尺寸、忘掉上一次的貼圖
    start(w, h) { W = w; H = h; cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); for (const P of [V, L, B]) { gl.useProgram(P.p); gl.uniform2f(P.u.z, w, h); } cur = null; lay.forEach((l) => { l.key = null; }); sc = null; up = 0; me.hit = false; me.diff = 0; me.unsure = 0; return me; },
    /* 影片。c：{ k: [亮度, 對比, 飽和度, 復古], css, a, b 色調與色溫 [r,g,b,a], flash, vig, u 短邊, grain 顆粒圖, gx, gy, sw, sh 原始畫面的寬高 } */
    video(src, rot, x, y, w, h, c) {
      const u = use(V), m = ROT[rot] || ROT[0], Z = [0, 0, 0, 0]; gl.disable(gl.BLEND); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); send(vt, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (c.grain) { gl.activeTexture(gl.TEXTURE1); if (!nt) { nt = tx(gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c.grain); } else gl.bindTexture(gl.TEXTURE_2D, nt); gl.activeTexture(gl.TEXTURE0); }
      gl.uniform3fv(u.m0, m[0]); gl.uniform3fv(u.m1, m[1]); gl.uniform4fv(u.k, c.k); gl.uniform4fv(u.w, c.css ? [.213, .715, .072, 1] : [.299, .587, .114, 99]); gl.uniform4fv(u.a, c.a || Z); gl.uniform4fv(u.b, c.b || Z);
      gl.uniform4f(u.f, c.flash || 0, c.vig ? .6 : 0, c.grain ? .13 : 0, 0); gl.uniform4f(u.g, W / 2, H / 2, c.u * .35, Math.hypot(W, H) / 2); gl.uniform2f(u.h, c.gx || 0, c.gy || 0); const sw = rot % 180 ? c.sh : c.sw, dn = sw > w * 1.2; gl.uniform2f(u.d, dn ? .25 / w : 0, dn ? .25 / h : 0); put(V, x, y, w, h); gl.enable(gl.BLEND);
    },
    // 固定範圍的圖層（y0～y1）：key 沒變就沿用上次的貼圖
    layer(name, key, y0, y1, draw, a = 1) {
      const l = get(name); y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(H, Math.ceil(y1)); if (y1 <= y0) return;
      if (l.key !== key || l.y !== y0 || l.h !== y1 - y0) { l.y = y0; l.h = y1 - y0; const g = fit(l, W, l.h); g.setTransform(1, 0, 0, 1, 0, -y0); draw(g); send(l.t, g.canvas); l.key = key; } show(l, 0, l.y, W, l.h, a);
    },
    // 文字圖層：先畫在草稿上，由回傳的範圍決定要多大的貼圖
    text(name, key, pad, draw) {
      const l = get(name);
      if (l.key !== key) {
        sc ||= mk2d(W, H); sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, W, H); const r = l.r = draw(sc); l.key = key; l.h = 0;
        if (r) { const y0 = Math.max(0, Math.floor(r.top - pad)), y1 = Math.min(H, Math.ceil((r.bot ?? r.top + r.h) + pad)); if (y1 - y0 >= 1) { l.y = y0; l.h = y1 - y0; const g = fit(l, W, l.h); g.drawImage(sc.canvas, 0, y0, W, l.h, 0, 0, W, l.h); send(l.t, g.canvas); } }
      }
      if (l.h) show(l, 0, l.y, W, l.h, 1); return l.r;
    },
    // 會移動的小圖案：貼圖只畫一次，每格只換位置、大小、透明度；(x, y) 是中心
    sprite(name, key, w, h, draw, x, y, a = 1, s = 1) { const l = get(name); if (l.key !== key) { const g = fit(l, w, h); g.translate(w / 2, h / 2); draw(g); send(l.t, g.canvas); l.key = key; } show(l, x - w / 2 * s, y - h / 2 * s, w * s, h * s, a); },
    box(x, y, w, h, col, a = 1) { if (w <= 0 || h <= 0 || a <= 0) return; const u = use(B), c = rgba(col), x0 = Math.floor(x), y0 = Math.floor(y); gl.uniform4f(u.c, c[0], c[1], c[2], c[3] * a); gl.uniform4f(u.e, x, y, x + w, y + h); put(B, x0, y0, Math.ceil(x + w) - x0, Math.ceil(y + h) - y0); },
    // 這一格是照原本的流程畫在一般畫布上的：整張貼上去，讓所有影格都從同一張畫布出去
    full(src) { gl.disable(gl.BLEND); send(ft, src); gl.uniform1f(use(L).a, 1); put(L, 0, 0, W, H); gl.enable(gl.BLEND); },
    // 讀回目前這一格的像素（由下往上排）；要在畫完的同一輪裡呼叫
    read() { const d = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; },
    // 做完了：把大張的貼圖縮掉，留著畫布下次用
    rest() { if (gl.isContextLost()) return; const px = new Uint8Array(4); for (const t of [vt, ft, ...[...lay.values()].map((l) => l.t)]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); } lay.forEach((l) => { l.key = null; if (l.g) l.g.canvas.width = l.g.canvas.height = 1; }); if (sc) sc.canvas.width = sc.canvas.height = 1; sc = null; cv.width = cv.height = 2; },
  };
  return me;
}
// 拿到合成器；這台裝置不能用就回傳 null
function mix() { if (mx && !mx.lost()) return mx; mx = null; if (L2.no) return null; try { return (mx = build()); } catch (e) { console.warn('顯示卡合成不可用', e); L2.hit(); return null; } }
window.HLGL = { ok: init, draw, mix, rgba };
})();
