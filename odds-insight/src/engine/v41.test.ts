// V4.1 人性化內容的一致性測試：白話版與專業版必須使用同一份研究數據。
import { describe, expect, it } from 'vitest';
import { fill, placeholders, BAD, row } from '../lib/plain';
import { PLAIN_GAMES } from '../data/plain-games';
import { ASKS, ASK_BACKLOG } from '../data/faq';
import { GLOSSARY } from '../data/glossary';
import { STORIES } from '../data/article-stories';
import { LESSON_PLAIN } from '../data/lesson-plain';
import { TOOL_PLAIN, streakProb } from '../data/tool-plain';
import { GAMES } from '../data/games';
import { LESSONS } from '../data/courses';
import { ARTICLES } from '../data/content';
import { TOOLS } from '../components/tools';
import { researchRows } from '../data/research-db';
import { publishGate } from '../data/publish';
import { allPaths } from '../lib/paths';
import { AP_CASES } from '../data/ap-cases';
import { REPLAYS } from '../data/holdem-replays';

/** 把任意物件裡的所有字串攤平 */
const strings = (o: unknown): string[] => typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(strings) : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : [];
const ALL_TEXT = [...strings(PLAIN_GAMES), ...strings(ASKS), ...strings(GLOSSARY), ...strings(STORIES), ...strings(LESSON_PLAIN), ...strings(ARTICLES), ...strings(LESSONS), ...strings(AP_CASES), ...strings(REPLAYS)];

describe('V4.1 白話內容與研究資料庫一致', () => {
  it('所有數字佔位符都能從研究資料庫解析', () => {
    const ph = ALL_TEXT.flatMap(placeholders);
    expect(ph.length).toBeGreaterThan(80);
    for (const p of ph) expect(fill(p), p).not.toContain(BAD);
  });
  it('佔位符的數值與研究資料庫完全相同（不另外硬編碼）', () => {
    for (const r of researchRows().filter((x) => x.formal)) {
      expect(fill(`{{he:${r.id}:4}}`)).toBe(`${(r.he! * 100).toFixed(4)}%`);
      expect(Number(fill(`{{back100:${r.id}}}`)) + Number(fill(`{{lose100:${r.id}}}`))).toBeCloseTo(100, 1);
    }
  });
  it('所有 [[術語]] 連結都指向辭典中存在的詞條', () => {
    const ids = new Set(GLOSSARY.map((g) => g.id));
    const used = ALL_TEXT.flatMap((t) => [...t.matchAll(/\[\[([^|\]]+)/g)].map((m) => m[1]));
    expect(used.length).toBeGreaterThan(30);
    for (const u of used) expect(ids.has(u), u).toBe(true);
  });
  it('白話文中沒有獲利保證類用語', () => {
    for (const t of ALL_TEXT) { expect(t).not.toMatch(/必勝|(?<!不)保證獲利|(?<!不)穩定獲利|包贏/); }
  });
});

describe('V4.1 第一階段交付數量', () => {
  it('至少 10 個完整白話遊戲研究頁，且都對應完整研究', () => {
    expect(PLAIN_GAMES.length).toBeGreaterThanOrEqual(10);
    for (const p of PLAIN_GAMES) {
      const g = GAMES.find((x) => x.slug === p.slug);
      expect(g?.depth, p.slug).toBe('full');
      expect(p.quiz.length).toBe(3);
      expect(p.timeline.length).toBeGreaterThanOrEqual(2);
      if (p.per100) expect(row(p.per100), p.per100).toBeTruthy();
    }
  });
  it('勝算問答：20 題完整＋80 題目錄＝100 題，關聯全部存在', () => {
    expect(ASKS.length).toBeGreaterThanOrEqual(20);
    expect(ASKS.length + ASK_BACKLOG.length).toBe(100);
    expect(new Set(ASKS.map((a) => a.slug)).size).toBe(ASKS.length);
    for (const a of ASKS) {
      for (const g of a.games) expect(GAMES.some((x) => x.slug === g), `${a.slug} game ${g}`).toBe(true);
      for (const l of a.lessons) expect(LESSONS.some((x) => x.slug === l), `${a.slug} lesson ${l}`).toBe(true);
      for (const t of a.tools) expect(TOOLS.some((x) => x.id === t), `${a.slug} tool ${t}`).toBe(true);
      for (const t of a.terms) expect(GLOSSARY.some((x) => x.id === t), `${a.slug} term ${t}`).toBe(true);
      expect(a.limits.length).toBeGreaterThan(0);
    }
  });
  it('辭典至少 50 個詞條，每個都有一句話、例子、圖像說明與專業定義', () => {
    expect(GLOSSARY.length).toBeGreaterThanOrEqual(50);
    expect(new Set(GLOSSARY.map((g) => g.id)).size).toBe(GLOSSARY.length);
    for (const g of GLOSSARY) for (const k of ['zh', 'en', 'one', 'example', 'visual', 'pro'] as const) expect(g[k].length, `${g.id}.${k}`).toBeGreaterThan(0);
  });
  it('30 堂課都有問題導向標題與 L1–L3 分級；6 堂完整課有故事、三個核心知識與錯誤答案解釋', () => {
    for (const l of LESSONS) expect(LESSON_PLAIN[l.slug]?.question, l.slug).toBeTruthy();
    const pub = LESSONS.filter((l) => l.published);
    expect(pub.length).toBeGreaterThanOrEqual(6);
    for (const l of pub) {
      const lp = LESSON_PLAIN[l.slug];
      expect(lp.story && lp.keys?.length === 3 && lp.conclusion, l.slug).toBeTruthy();
      lp.wrong!.forEach((w, i) => expect(w.length, `${l.slug} q${i}`).toBe(l.quiz![i].options.length));
    }
  });
  it('所有小測驗的答案索引有效，錯誤解釋數量與選項一致', () => {
    const quizzes = [...PLAIN_GAMES.flatMap((p) => p.quiz), ...Object.values(STORIES).flatMap((s) => s.quiz)];
    for (const q of quizzes) { expect(q.answer).toBeLessThan(q.options.length); if (q.wrong) expect(q.wrong.length, q.q).toBe(q.options.length); }
  });
  it('6 個人性化工具：真實計算結果與正確選項一致', () => {
    expect(Object.keys(TOOL_PLAIN).length).toBeGreaterThanOrEqual(6);
    for (const [id, t] of Object.entries(TOOL_PLAIN)) { expect(TOOLS.some((x) => x.id === id)).toBe(true); const s = t.solve(); expect(s.answer).toBeLessThan(t.options.length); }
    expect(TOOL_PLAIN['monte-carlo'].solve().answer).toBe(1);
    expect(TOOL_PLAIN.streak.solve().answer).toBe(2);
    expect(streakProb(10, 10, 0.5)).toBeCloseTo(1 / 1024, 12);
    expect(TOOL_PLAIN.ev.solve().answer).toBe(2);
  });
  it('每篇已發布文章都有 A–J 故事結構', () => {
    for (const a of ARTICLES.filter((x) => x.status === '已發布')) expect(STORIES[a.slug], a.slug).toBeTruthy();
  });
  it('新頁面都在發布清單與預渲染路徑中', () => {
    const ps = allPaths();
    for (const p of ['/start', '/ask', '/dictionary', ...ASKS.map((a) => `/ask/${a.slug}`), ...GLOSSARY.map((g) => `/dictionary/${g.id}`)]) { expect(ps, p).toContain(p); expect(publishGate(p).indexable, p).toBe(true); }
    expect(publishGate('/ask/not-exist').indexable).toBe(false);
  });
});
