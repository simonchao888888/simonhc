// Exact rational arithmetic on BigInt. Used wherever a result is claimed to be
// "精確枚舉" so that no floating-point rounding enters the published figure.

const gcd = (a: bigint, b: bigint): bigint => {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};

export class Q {
  readonly n: bigint;
  readonly d: bigint;
  constructor(n: bigint | number, d: bigint | number = 1n) {
    let N = BigInt(n);
    let D = BigInt(d);
    if (D === 0n) throw new Error('分母不可為 0');
    if (D < 0n) { N = -N; D = -D; }
    const g = gcd(N, D) || 1n;
    this.n = N / g;
    this.d = D / g;
  }
  static of(n: bigint | number, d: bigint | number = 1n) { return new Q(n, d); }
  static zero = new Q(0n);
  static one = new Q(1n);
  add(o: Q) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o: Q) { return new Q(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o: Q) { return new Q(this.n * o.n, this.d * o.d); }
  div(o: Q) { return new Q(this.n * o.d, this.d * o.n); }
  neg() { return new Q(-this.n, this.d); }
  eq(o: Q) { return this.n === o.n && this.d === o.d; }
  /** Float conversion that keeps ~17 significant digits even for huge n, d. */
  toNumber(): number {
    const scale = 10n ** 18n;
    const neg = this.n < 0n;
    const absN = neg ? -this.n : this.n;
    const ip = absN / this.d;
    const fp = ((absN % this.d) * scale) / this.d;
    const v = Number(ip) + Number(fp) / 1e18;
    return neg ? -v : v;
  }
  toString() { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
}

export const qsum = (xs: Q[]) => xs.reduce((a, b) => a.add(b), Q.zero);
