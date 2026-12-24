/* 變速不變調（WSOLA）：把聲音切成 40 毫秒的小段重新疊起來，每段在附近 10 毫秒內找波形最接得上的位置。
   一段一段往下要（gen），匯出每 10 秒一塊，塊與塊之間會接得剛剛好。 */
(() => {
  const W = 1920, H = 960, SK = 480, win = new Float32Array(W); for (let i = 0; i < W; i++) win[i] = .5 - .5 * Math.cos(2 * Math.PI * (i + .5) / W);
  class Stretch {
    // read(從第幾個取樣, 幾個) → [左, 右]；len：來源總長（取樣數）；rate：幾倍速
    constructor(read, len, rate) { Object.assign(this, { read, len: Math.max(0, Math.round(len)), rate, k: 0, p: 0, pos: 0, tail: [new Float32Array(H), new Float32Array(H)], left: [new Float32Array(0), new Float32Array(0)] }); }
    async gen(n) {
      const out = [new Float32Array(n), new Float32Array(n)]; let o = 0; const take = () => { const m = Math.min(n - o, this.left[0].length); for (const c of [0, 1]) { out[c].set(this.left[c].subarray(0, m), o); this.left[c] = this.left[c].subarray(m); } o += m; };
      take(); if (o >= n) { this.pos += n; return out; }
      const F = Math.ceil((n - o) / H), top = Math.max(0, this.len - W), nom = (k) => Math.min(top, Math.max(0, Math.round((k + 1) * H * this.rate) - H)), a = Math.max(0, Math.min(this.p, nom(this.k)) - SK - H), z = Math.max(nom(this.k + F) + SK, this.p + H) + W * 2, [L, R] = await this.read(a, z - a), N = L.length, mono = new Float32Array(N); for (let i = 0; i < N; i++) mono[i] = L[i] + R[i];
      const res = [new Float32Array(F * H), new Float32Array(F * H)];
      for (let f = 0; f < F; f++, this.k++) {
        let p = nom(this.k);
        if (this.k) { // 上一段自然接下去的波形，在 ±SK 裡找最像的
          const ref = this.p + H - a, lo = Math.max(0, p - SK), hi = Math.min(top, p + SK); let best = p, bs = -Infinity;
          const score = (q, st) => { let x = 0, e = 1e-6; const b = q - a; for (let i = 0; i < W; i += st) { const v = mono[b + i] || 0; x += v * (mono[ref + i] || 0); e += v * v; } return x / Math.sqrt(e); };
          for (let q = lo; q <= hi; q += 6) { const s = score(q, 6); if (s > bs) { bs = s; best = q; } }
          bs = -Infinity; p = best; for (let q = Math.max(lo, p - 5); q <= Math.min(hi, p + 5); q++) { const s = score(q, 2); if (s > bs) { bs = s; best = q; } } p = best;
        }
        for (const [c, S] of [[0, L], [1, R]]) { const t = this.tail[c], r = res[c], b = p - a; for (let i = 0; i < H; i++) { r[f * H + i] = t[i] + (S[b + i] || 0) * (this.k ? win[i] : 1); } for (let i = 0; i < H; i++) t[i] = (S[b + H + i] || 0) * win[H + i]; }
        this.p = p;
      }
      this.left = res; take(); this.pos += n; return out;
    }
  }
  (typeof window !== 'undefined' ? window : globalThis).HLStretch = Stretch;
})();
