/* 濾鏡的顯示卡版本：Safari 的畫布沒有 filter 功能，原本要逐點計算（1080p 一格約 30 毫秒以上），改用 WebGL 計算
   算法和逐點版本（app.js 的 pixelColor）一致：亮度 → 對比 → 飽和度 → 復古色 */
'use strict';
(() => {
let cv = null, gl = null, prog = null, loc = null, tex = null, buf = null, dead = false;
const VS = 'attribute vec2 p;attribute vec2 q;varying vec2 v;void main(){v=q;gl_Position=vec4(p,0.,1.);}';
const FS = 'precision highp float;varying vec2 v;uniform sampler2D t;uniform vec4 k;void main(){vec3 x=texture2D(t,v).rgb;x=clamp((x*k.x-.5)*k.y+.5,0.,1.);float l=dot(x,vec3(.299,.587,.114));x=l+(x-l)*k.z;if(k.w>0.){vec3 y=vec3(dot(x,vec3(.393,.769,.189)),dot(x,vec3(.349,.686,.168)),dot(x,vec3(.272,.534,.131)));x+=(y-x)*k.w;}gl_FragColor=vec4(clamp(x,0.,1.),1.);}';
function init() {
  if (gl || dead) return !!gl;
  try {
    cv = document.createElement('canvas'); gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); if (!gl) throw new Error('沒有 WebGL');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
    gl.useProgram(prog); loc = { p: gl.getAttribLocation(prog, 'p'), q: gl.getAttribLocation(prog, 'q'), k: gl.getUniformLocation(prog, 'k') };
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(loc.p); gl.enableVertexAttribArray(loc.q); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, 16, 0); gl.vertexAttribPointer(loc.q, 2, gl.FLOAT, false, 16, 8);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    cv.addEventListener('webglcontextlost', () => { gl = null; dead = true; });
    return true;
  } catch (e) { console.warn('WebGL 濾鏡不可用', e); gl = null; dead = true; return false; }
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
window.HLGL = { ok: init, draw };
})();
