/* 德州撲克逐街精確勝率：獨立交叉驗證用 C 求解器。
 * 演算法刻意與網站 TypeScript 引擎不同：這裡把 7 張牌拆成 C(7,5)=21 組 5 張，
 * 各自用「排序後比對」的 5 張牌型評估，取最大值；TypeScript 則是直接用點數／花色位元遮罩評估 7 張。
 * 另外先驗證 5 張牌型的組合數（2,598,960 手）是否等於公認數字。
 * 用法：cc -O2 -o holdem holdem_solver.c && ./holdem < python/holdem-hands.txt
 * 輸入每行：id 玩家1牌 玩家1牌 玩家2牌 玩家2牌 公共牌×5（例如 1988-chan-seidel Jc 9c Qc 7h Qs Th 8d 2s 6d）
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const char *RK = "23456789TJQKA", *SU = "shdc";
static int parse(const char *s) {
  const char *r = strchr(RK, s[0]), *u = strchr(SU, s[1]);
  if (!r || !u || s[2]) { fprintf(stderr, "bad card %s\n", s); exit(2); }
  return (int)(r - RK) * 4 + (int)(u - SU);
}

/* 5 張牌評估：排序 → 判斷類別 → 依「張數多者優先、同張數大者優先」排列點數。 */
static long rank5(const int *c) {
  int r[5], s[5], i, j;
  for (i = 0; i < 5; i++) { r[i] = c[i] / 4; s[i] = c[i] % 4; }
  for (i = 0; i < 5; i++) for (j = i + 1; j < 5; j++) if (r[j] > r[i]) { int t = r[i]; r[i] = r[j]; r[j] = t; }
  int flush = s[0] == s[1] && s[1] == s[2] && s[2] == s[3] && s[3] == s[4];
  int uniq = 1; for (i = 1; i < 5; i++) if (r[i] == r[i - 1]) uniq = 0;
  int straight = 0, high = r[0];
  if (uniq) {
    if (r[0] - r[4] == 4) straight = 1;
    else if (r[0] == 12 && r[1] == 3 && r[4] == 0) { straight = 1; high = 3; }
  }
  /* 依出現次數分組 */
  int cnt[13] = {0}; for (i = 0; i < 5; i++) cnt[r[i]]++;
  int ord[5], n = 0, k;
  for (k = 4; k >= 1; k--) for (j = 12; j >= 0; j--) if (cnt[j] == k) ord[n++] = j;
  int cat;
  int c4 = 0, c3 = 0, c2 = 0; for (j = 0; j < 13; j++) { if (cnt[j] == 4) c4++; if (cnt[j] == 3) c3++; if (cnt[j] == 2) c2++; }
  if (straight && flush) cat = 8;
  else if (c4) cat = 7;
  else if (c3 && c2) cat = 6;
  else if (flush) cat = 5;
  else if (straight) cat = 4;
  else if (c3) cat = 3;
  else if (c2 == 2) cat = 2;
  else if (c2 == 1) cat = 1;
  else cat = 0;
  long v = cat;
  if (cat == 8 || cat == 4) { v = v * 16 + high; for (i = 1; i < 5; i++) v *= 16; return v; }
  for (i = 0; i < 5; i++) v = v * 16 + (i < n ? ord[i] : 0);
  return v;
}
static const int C75[21][5] = {
  {0,1,2,3,4},{0,1,2,3,5},{0,1,2,3,6},{0,1,2,4,5},{0,1,2,4,6},{0,1,2,5,6},{0,1,3,4,5},{0,1,3,4,6},{0,1,3,5,6},{0,1,4,5,6},
  {0,2,3,4,5},{0,2,3,4,6},{0,2,3,5,6},{0,2,4,5,6},{0,3,4,5,6},{1,2,3,4,5},{1,2,3,4,6},{1,2,3,5,6},{1,2,4,5,6},{1,3,4,5,6},{2,3,4,5,6}};
static long best7(const int *c7) {
  long b = -1; int f[5], i, k;
  for (i = 0; i < 21; i++) { for (k = 0; k < 5; k++) f[k] = c7[C75[i][k]]; long v = rank5(f); if (v > b) b = v; }
  return b;
}

static void street(const int *h1, const int *h2, const int *board, int nb, long *w1, long *w2, long *tie, long *tot) {
  int used[52] = {0}, deck[52], nd = 0, i;
  used[h1[0]] = used[h1[1]] = used[h2[0]] = used[h2[1]] = 1;
  for (i = 0; i < nb; i++) used[board[i]] = 1;
  for (i = 0; i < 52; i++) if (!used[i]) deck[nd++] = i;
  int need = 5 - nb, idx[5] = {0}, b[5];
  *w1 = *w2 = *tie = *tot = 0;
  for (i = 0; i < nb; i++) b[i] = board[i];
  /* 依字典序列舉 C(nd, need) */
  for (i = 0; i < need; i++) idx[i] = i;
  for (;;) {
    for (i = 0; i < need; i++) b[nb + i] = deck[idx[i]];
    int a[7] = {h1[0], h1[1], b[0], b[1], b[2], b[3], b[4]};
    int c[7] = {h2[0], h2[1], b[0], b[1], b[2], b[3], b[4]};
    long v1 = best7(a), v2 = best7(c);
    (*tot)++; if (v1 > v2) (*w1)++; else if (v2 > v1) (*w2)++; else (*tie)++;
    if (need == 0) break;
    int p = need - 1;
    while (p >= 0 && idx[p] == nd - need + p) p--;
    if (p < 0) break;
    idx[p]++; for (i = p + 1; i < need; i++) idx[i] = idx[i - 1] + 1;
  }
}

int main(void) {
  /* 1) 5 張牌型組合數自我檢查（公認：同花順 40、四條 624、葫蘆 3,744、同花 5,108、順子 10,200、三條 54,912、兩對 123,552、一對 1,098,240、高牌 1,302,540） */
  long cats[9] = {0}; int c[5];
  for (c[0] = 0; c[0] < 52; c[0]++) for (c[1] = c[0] + 1; c[1] < 52; c[1]++) for (c[2] = c[1] + 1; c[2] < 52; c[2]++)
  for (c[3] = c[2] + 1; c[3] < 52; c[3]++) for (c[4] = c[3] + 1; c[4] < 52; c[4]++) {
    long v = rank5(c); for (int k = 0; k < 5; k++) v /= 16; cats[v]++;
  }
  printf("{\n \"five_card_categories\": [");
  for (int i = 0; i < 9; i++) printf("%ld%s", cats[i], i < 8 ? ", " : "");
  printf("],\n \"hands\": {");
  char id[128], t[9][8]; int first = 1;
  while (scanf("%127s %7s %7s %7s %7s %7s %7s %7s %7s %7s", id, t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8]) == 10) {
    int h1[2] = {parse(t[0]), parse(t[1])}, h2[2] = {parse(t[2]), parse(t[3])}, bd[5];
    for (int i = 0; i < 5; i++) bd[i] = parse(t[4 + i]);
    printf("%s\n  \"%s\": [", first ? "" : ",", id); first = 0;
    int ks[4] = {0, 3, 4, 5};
    for (int s = 0; s < 4; s++) {
      long w1, w2, ti, tot; street(h1, h2, bd, ks[s], &w1, &w2, &ti, &tot);
      printf("%s{\"board\": %d, \"total\": %ld, \"win\": [%ld, %ld], \"tie\": %ld}", s ? ", " : "", ks[s], tot, w1, w2, ti);
    }
    printf("]");
  }
  printf("\n }\n}\n");
  return 0;
}
