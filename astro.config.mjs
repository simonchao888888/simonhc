import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import piCfg from './src/data/passive_income/config.json' with { type: 'json' };
import piEntries from './src/data/passive_income/entries.json' with { type: 'json' };
import { readdirSync, existsSync } from 'node:fs';
import piTasks from './docs/passive-income/MASTER_TASKS.json' with { type: 'json' };
const piQaFailed = piTasks.tasks.filter((t) => t.status === 'QA_FAILED' && t.entry).map((t) => t.entry); // V12：未過品質硬門檻的研究頁暫不索引
const piThin = [...piEntries.filter((e) => ['資料不足', '待法規確認'].includes(e.status)).map((e) => e.id), ...piQaFailed]; // 資料不足的研究頁不開放索引

// 台灣老屋再生研究所（public/old-house/ 預先產生的靜態頁，後台不列入）
const ohDir = new URL('./public/old-house/', import.meta.url);
const ohPages = existsSync(ohDir) ? ['', ...readdirSync(ohDir, { withFileTypes: true }).filter((d) => d.isDirectory() && !['css', 'js', 'img', 'admin'].includes(d.name) && !d.name.startsWith('site-')).map((d) => d.name + '/')].map((p) => `${process.env.SITE_URL || 'https://simonhc.com'}/old-house/${p}`) : [];

// 正式網域 simonhc.com；要換網域時改這裡或設定環境變數 SITE_URL
export default defineConfig({
  site: process.env.SITE_URL || 'https://simonhc.com',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // 示範頁（模擬資料）與表單送出後的感謝頁不送搜尋引擎
  integrations: [sitemap({ customPages: [...ohPages, `${process.env.SITE_URL || 'https://simonhc.com'}/interior/`], filter: (p) => !/\/presale\/sample\/|\/community\/thanks\/|\/admin\/|\/passive-income\/(dashboard|studio|my|saved|global\/parts|privacy|newsletter|guide\/full|contact)\//.test(p) && !piThin.some((id) => p.includes('/passive-income/' + id + '/')) && (piCfg.publish || !p.includes('/passive-income/')) })],
});
