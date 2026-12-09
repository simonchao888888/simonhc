/* ODDS INSIGHT — 三張撲克 Ante/Play 精確枚舉求解器
 * 規則依據：Maryland Three Card Poker Standard Rules v1.4（Ch.6 牌型、Ch.11 結算、Ch.12 Ante Bonus）
 * - 玩家 22,100 種三張牌 × 莊家由剩餘 49 張組成的 18,424 種三張牌，全部枚舉（共 407,170,400 種）
 * - 不跟注（不下 Play）＝輸掉 Ante；跟注時 Play = Ante
 * - 莊家未達 Q 高：Ante 1:1、Play 退回；莊家達標：比牌，勝者 Ante/Play 各 1:1，平手退回
 * - Ante Bonus（玩家有下 Play 時，不論是否勝過莊家）依付款表 A/B/C
 * - 玩家策略：每一手牌比較「跟注期望值」與「不跟注 = −1」，取較大者（精確整數比較）
 * 編譯：cc -O2 -o tcp_solver tcp_solver.c   執行：./tcp_solver > tcp-solver.json
 */
#include <stdio.h>
#include <stdint.h>

static int value3(int a, int b, int c) {
  int r[3] = {a % 13, b % 13, c % 13}, s[3] = {a / 13, b / 13, c / 13};
  /* 由大到小排序（0=2 … 12=A） */
  for (int i = 0; i < 2; i++) for (int j = 0; j < 2 - i; j++) if (r[j] < r[j + 1]) { int t = r[j]; r[j] = r[j + 1]; r[j + 1] = t; }
  int flush = s[0] == s[1] && s[1] == s[2];
  int straight = 0, top = r[0];
  if (r[0] - r[1] == 1 && r[1] - r[2] == 1) straight = 1;
  else if (r[0] == 12 && r[1] == 1 && r[2] == 0) { straight = 1; top = 1; } /* A-2-3：最小順子，以 3 為最大牌 */
  int cat, k1 = r[0], k2 = r[1], k3 = r[2];
  if (straight && flush) { cat = 5; k1 = top; k2 = k3 = 0; }
  else if (r[0] == r[2]) { cat = 4; k2 = k3 = 0; }
  else if (straight) { cat = 3; k1 = top; k2 = k3 = 0; }
  else if (flush) cat = 2;
  else if (r[0] == r[1]) { cat = 1; k1 = r[0]; k2 = r[2]; k3 = 0; }
  else if (r[1] == r[2]) { cat = 1; k1 = r[1]; k2 = r[0]; k3 = 0; }
  else cat = 0;
  return ((cat * 13 + k1) * 13 + k2) * 13 + k3;
}
#define CAT(v) ((v) / 2197)

int main(void) {
  static int hv[22100], hc[22100][3];
  int n = 0;
  for (int a = 0; a < 52; a++) for (int b = a + 1; b < 52; b++) for (int c = b + 1; c < 52; c++) { hc[n][0] = a; hc[n][1] = b; hc[n][2] = c; hv[n++] = value3(a, b, c); }
  const int QUAL = ((0 * 13 + 10) * 13 + 0) * 13 + 0; /* Q 高（Q-x-x）以上 */
  const char *TN[3] = {"A", "B", "C"};
  const int BON[3][6] = {{0, 0, 0, 1, 4, 5}, {0, 0, 0, 1, 3, 5}, {0, 0, 0, 1, 3, 4}}; /* 依牌型 0..5 */
  /* 每手玩家牌：對莊家的 未達標 / 勝 / 負 / 平 次數 */
  static int64_t nq[22100], w[22100], l[22100], t[22100];
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < n; j++) {
      if (hc[j][0] == hc[i][0] || hc[j][0] == hc[i][1] || hc[j][0] == hc[i][2] || hc[j][1] == hc[i][0] || hc[j][1] == hc[i][1] || hc[j][1] == hc[i][2] || hc[j][2] == hc[i][0] || hc[j][2] == hc[i][1] || hc[j][2] == hc[i][2]) continue;
      if (hv[j] < QUAL) nq[i]++; else if (hv[i] > hv[j]) w[i]++; else if (hv[i] < hv[j]) l[i]++; else t[i]++;
    }
  }
  printf("{\n");
  for (int p = 0; p < 3; p++) {
    /* 淨損益分布（以初始 Ante 1 單位計）：索引 net+3，範圍 -2..+7 */
    int64_t dist[12] = {0}; int64_t evNum = 0, plays = 0; int minPlayV = 1 << 30;
    for (int i = 0; i < n; i++) {
      int b = BON[p][CAT(hv[i])];
      /* 跟注期望值 × 18424 */
      int64_t e = nq[i] * (1 + b) + w[i] * (2 + b) + l[i] * (-2 + b) + t[i] * b;
      if (e > -18424) { /* 跟注 */
        plays++; evNum += e; if (hv[i] < minPlayV) minPlayV = hv[i];
        dist[1 + b + 3] += nq[i]; dist[2 + b + 3] += w[i]; dist[-2 + b + 3] += l[i]; dist[b + 3] += t[i];
      } else { evNum += -18424; dist[-1 + 3] += 18424; }
    }
    int r1 = minPlayV / 169 % 13, r2 = minPlayV / 13 % 13, r3 = minPlayV % 13;
    printf("  \"%s\": {\"ev_num\": %lld, \"den\": %lld, \"plays\": %lld, \"min_play_hand\": [%d, %d, %d, %d], \"dist\": {", TN[p], (long long)evNum, (long long)22100 * 18424, (long long)plays, CAT(minPlayV), r1, r2, r3);
    int first = 1;
    for (int k = 0; k < 12; k++) if (dist[k]) { printf("%s\"%d\": %lld", first ? "" : ", ", k - 3, (long long)dist[k]); first = 0; }
    printf("}}%s\n", p < 2 ? "," : "");
  }
  printf("}\n");
  return 0;
}
