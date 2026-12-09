import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// 金融知識文章：30 秒摘要（frontmatter summary）＋ 3 分鐘圖文（正文「進階學習」之前）＋ 進階學習（## 進階學習 之後）
export const CATEGORIES = {
  mortgage: '房屋融資',
  credit: '個人信用及銀行授信',
  asset: '資產融資',
  business: '企業融資',
  basics: '金融基礎知識',
  tech: '科技業金融知識',
  risk: '金融風險教育',
} as const;

const source = z.object({ name: z.string(), url: z.string().url() });
const chart = z.object({
  title: z.string(),
  type: z.enum(['bar', 'line']),
  unit: z.string(),
  labels: z.array(z.string()),
  series: z.array(z.object({ name: z.string(), values: z.array(z.number()) })),
  note: z.string(),
});

const articles = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/articles' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(120),
    category: z.enum(Object.keys(CATEGORIES) as [keyof typeof CATEGORIES, ...(keyof typeof CATEGORIES)[]]),
    summary: z.array(z.string()).min(3).max(5),          // 30 秒摘要：3–5 點
    tags: z.array(z.string()).default([]),
    terms: z.array(z.string()).default([]),              // 對應名詞字典的詞條
    tools: z.array(z.string()).default([]),              // 相關試算工具 slug
    chart: chart.optional(),
    sources: z.array(source).min(1),                     // 官方來源（必填）
    verifiedAt: z.coerce.date(),                         // 查證日期
    pubDate: z.coerce.date(),
    updated: z.coerce.date().optional(),
    order: z.number().default(99),
    level: z.enum(['入門', '進階']).default('入門'),
    reviewed: z.boolean().default(false),                // 真人審閱後才改 true；AI 不得自行改
    theme: z.enum(['realestate', 'bonds', 'stocks', 'banking', 'insurance', 'tech', 'business', 'policy']).optional(), // 視覺主題（八大主題）
    cover: z.string().optional(),                        // 封面圖 asset_id（未填由配對引擎挑選）
    flow: z.object({ title: z.string(), steps: z.array(z.object({ t: z.string(), d: z.string() })).min(3).max(8) }).optional(), // 制度流程圖
    diagrams: z.array(z.enum(['amortization', 'grace', 'bond-price-yield', 'bond-cashflow', 'pledge', 'credit-process', 'policy-loan', 'balance-sheet', 'transmission', 'business-financing'])).default([]),
  }),
});

export const collections = { articles };
