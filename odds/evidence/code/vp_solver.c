/* ODDS INSIGHT — Jacks or Better 最佳策略返還率精確求解器
 * 對全部 2,598,960 種起手牌 × 32 種保留方式，以「包含排除原理」精確計算每種保留的期望派彩，
 * 取最大值後平均，得到每投注 1 單位（最大投注、皇家同花順付 800）的理論返還率。
 * 編譯：cc -O2 -o vp_solver vp_solver.c    執行：./vp_solver
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

static int64_t C[53][6];
enum { NOTHING, JACKS, TWOPAIR, TRIPS, STRAIGHT, FLUSH, FULL, QUADS, SF, ROYAL, NCAT };
static const char *NAMES[NCAT] = {"無牌型", "J 以上一對", "兩對", "三條", "順子", "同花", "葫蘆", "四條", "同花順", "皇家同花順"};

static int category(const int *c) {
  int r[5], s[5], cnt[13] = {0};
  for (int i = 0; i < 5; i++) { r[i] = c[i] % 13; s[i] = c[i] / 13; cnt[r[i]]++; }
  int flush = s[0] == s[1] && s[1] == s[2] && s[2] == s[3] && s[3] == s[4];
  int pairs = 0, trips = 0, quads = 0, hipair = 0, distinct = 0, lo = 13, hi = -1;
  for (int k = 0; k < 13; k++) {
    if (!cnt[k]) continue;
    distinct++; if (k < lo) lo = k; if (k > hi) hi = k;
    if (cnt[k] == 2) { pairs++; if (k >= 9) hipair = 1; } /* 9=J,10=Q,11=K,12=A */
    else if (cnt[k] == 3) trips++;
    else if (cnt[k] == 4) quads++;
  }
  int straight = 0, royal = 0;
  if (distinct == 5) {
    if (hi - lo == 4) { straight = 1; if (lo == 8) royal = 1; }
    else if (cnt[12] && cnt[0] && cnt[1] && cnt[2] && cnt[3]) straight = 1; /* A-2-3-4-5 */
  }
  if (straight && flush) return royal ? ROYAL : SF;
  if (quads) return QUADS;
  if (trips && pairs) return FULL;
  if (flush) return FLUSH;
  if (straight) return STRAIGHT;
  if (trips) return TRIPS;
  if (pairs == 2) return TWOPAIR;
  if (pairs == 1 && hipair) return JACKS;
  return NOTHING;
}

static char *i128(__int128 v, char *b) { char t[64]; int n = 0, neg = v < 0; if (neg) v = -v; do { t[n++] = (char)('0' + (int)(v % 10)); v /= 10; } while (v); int k = 0; if (neg) b[k++] = '-'; while (n) b[k++] = t[--n]; b[k] = 0; return b; }
static int64_t rank_of(const int *c, int k) { int64_t x = 0; for (int i = 0; i < k; i++) x += C[c[i]][i + 1]; return x; }

int main(void) {
  for (int n = 0; n <= 52; n++) for (int k = 0; k <= 5; k++) C[n][k] = (k == 0) ? 1 : (n < k ? 0 : (k == 1 ? n : C[n - 1][k - 1] + C[n - 1][k]));
  /* paytables per 1 coin (max-coin royal = 4000/5 = 800) */
  const int TABLES = 2;
  const char *TNAME[2] = {"9/6", "8/5"};
  const int PAY[2][NCAT] = {
    {0, 1, 2, 3, 4, 6, 9, 25, 50, 800},
    {0, 1, 2, 3, 4, 5, 8, 25, 50, 800},
  };
  int64_t *T[2][6];
  for (int t = 0; t < TABLES; t++) for (int k = 0; k <= 5; k++) T[t][k] = calloc(C[52][k], sizeof(int64_t));
  unsigned char *cat = malloc(C[52][5]);
  int64_t catCount[NCAT] = {0};
  int c[5];
  /* pass 1: payout of every final hand, accumulated into every subset */
  for (c[0] = 0; c[0] < 52; c[0]++) for (c[1] = c[0] + 1; c[1] < 52; c[1]++) for (c[2] = c[1] + 1; c[2] < 52; c[2]++)
  for (c[3] = c[2] + 1; c[3] < 52; c[3]++) for (c[4] = c[3] + 1; c[4] < 52; c[4]++) {
    int g = category(c); int64_t hr = rank_of(c, 5); cat[hr] = (unsigned char)g; catCount[g]++;
    for (int m = 0; m < 32; m++) {
      int sub[5], k = 0; for (int i = 0; i < 5; i++) if (m >> i & 1) sub[k++] = c[i];
      int64_t r = rank_of(sub, k);
      for (int t = 0; t < TABLES; t++) T[t][k][r] += PAY[t][g];
    }
  }
  /* pass 1b: 每個子集合的「最終牌型」次數（只用於最佳保留的牌型分布） */
  int32_t *G[6];
  for (int k = 0; k <= 5; k++) G[k] = calloc((size_t)C[52][k] * NCAT, sizeof(int32_t));
  for (c[0] = 0; c[0] < 52; c[0]++) for (c[1] = c[0] + 1; c[1] < 52; c[1]++) for (c[2] = c[1] + 1; c[2] < 52; c[2]++)
  for (c[3] = c[2] + 1; c[3] < 52; c[3]++) for (c[4] = c[3] + 1; c[4] < 52; c[4]++) {
    int g = cat[rank_of(c, 5)];
    for (int m = 0; m < 32; m++) {
      int sub[5], k = 0; for (int i = 0; i < 5; i++) if (m >> i & 1) sub[k++] = c[i];
      G[k][rank_of(sub, k) * NCAT + g]++;
    }
  }
  /* 共同分母 L = lcm(C(47,0..5))，所有累加以 __int128 精確整數進行 */
  __int128 L = 1; for (int k = 0; k <= 5; k++) { __int128 a = L, b = C[47][k]; while (b) { __int128 t2 = a % b; a = b; b = t2; } L = L / a * C[47][k]; }
  __int128 rtpNum[2] = {0, 0}, catNum[2][NCAT];
  memset(catNum, 0, sizeof catNum);
  int64_t holdHist[2][6] = {{0}}; int64_t ties[2] = {0, 0};
  for (c[0] = 0; c[0] < 52; c[0]++) for (c[1] = c[0] + 1; c[1] < 52; c[1]++) for (c[2] = c[1] + 1; c[2] < 52; c[2]++)
  for (c[3] = c[2] + 1; c[3] < 52; c[3]++) for (c[4] = c[3] + 1; c[4] < 52; c[4]++) {
    int64_t sv[2][32], rk[32]; int sz[32];
    for (int m = 0; m < 32; m++) {
      int sub[5], k = 0; for (int i = 0; i < 5; i++) if (m >> i & 1) sub[k++] = c[i];
      rk[m] = rank_of(sub, k); sz[m] = k;
      for (int t = 0; t < TABLES; t++) sv[t][m] = T[t][k][rk[m]];
    }
    for (int t = 0; t < TABLES; t++) {
      int64_t bestSum = 0; int bestH = -1, bestN = 1;
      for (int H = 0; H < 32; H++) {
        int D = 31 & ~H; int64_t sum = 0;
        for (int S = D;; S = (S - 1) & D) { int bits = __builtin_popcount(S); sum += (bits & 1 ? -1 : 1) * sv[t][H | S]; if (S == 0) break; }
        int n = (int)C[47][5 - sz[H]];
        /* 精確比較 sum/n 與 bestSum/bestN */
        __int128 lhs = (__int128)sum * bestN, rhs = (__int128)bestSum * n;
        if (bestH < 0 || lhs > rhs) { bestSum = sum; bestH = H; bestN = n; }
        else if (lhs == rhs) ties[t]++;
      }
      holdHist[t][sz[bestH]]++;
      rtpNum[t] += (__int128)bestSum * (L / bestN);
      int D = 31 & ~bestH;
      for (int g = 0; g < NCAT; g++) {
        int64_t cnt = 0;
        for (int S = D;; S = (S - 1) & D) { int bits = __builtin_popcount(S); int M = bestH | S; cnt += (bits & 1 ? -1 : 1) * (int64_t)G[sz[M]][rk[M] * NCAT + g]; if (S == 0) break; }
        catNum[t][g] += (__int128)cnt * (L / bestN);
      }
    }
  }
  char buf[64];
  printf("{\n  \"dealt_hands\": %lld,\n  \"common_den\": \"%s\",\n  \"dealt_categories\": {", (long long)C[52][5], i128(L * C[52][5], buf));
  for (int g = 0; g < NCAT; g++) printf("%s\"%s\": %lld", g ? ", " : "", NAMES[g], (long long)catCount[g]);
  printf("},\n");
  for (int t = 0; t < TABLES; t++) {
    printf("  \"%s\": {\"rtp\": %.9f, \"house_edge\": %.9f, \"rtp_num\": \"%s\", \"tie_decisions\": %lld, \"best_hold_size_counts\": [", TNAME[t], (double)rtpNum[t] / (double)(L * C[52][5]), 1 - (double)rtpNum[t] / (double)(L * C[52][5]), i128(rtpNum[t], buf), (long long)ties[t]);
    for (int k = 0; k <= 5; k++) printf("%s%lld", k ? ", " : "", (long long)holdHist[t][k]);
    printf("], \"final_category_num\": {");
    for (int g = 0; g < NCAT; g++) printf("%s\"%s\": \"%s\"", g ? ", " : "", NAMES[g], i128(catNum[t][g], buf));
    printf("}}%s\n", t + 1 < TABLES ? "," : "");
  }
  printf("}\n");
  return 0;
}
