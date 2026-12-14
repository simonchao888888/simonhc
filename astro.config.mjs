import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import piCfg from './src/data/passive_income/config.json' with { type: 'json' };
import piEntries from './src/data/passive_income/entries.json' with { type: 'json' };
import piTasks from './docs/passive-income/MASTER_TASKS.json' with { type: 'json' };
const piQaFailed = piTasks.tasks.filter((t) => t.status === 'QA_FAILED' && t.entry).map((t) => t.entry); // V12：未過品質硬門檻的研究頁暫不索引
const piThin = [...piEntries.filter((e) => ['資料不足', '待法規確認'].includes(e.status)).map((e) => e.id), ...piQaFailed]; // 資料不足的研究頁不開放索引

// 正式網域 simonhc.com；要換網域時改這裡或設定環境變數 SITE_URL
export default defineConfig({
  site: process.env.SITE_URL || 'https://simonhc.com',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // 示範頁（模擬資料）與表單送出後的感謝頁不送搜尋引擎
  integrations: [sitemap({ filter: (p) => !/\/presale\/sample\/|\/community\/thanks\/|\/admin\/|\/passive-income\/(dashboard|privacy|newsletter|guide\/full|contact)\//.test(p) && !piThin.some((id) => p.includes('/passive-income/' + id + '/')) && (piCfg.publish || !p.includes('/passive-income/')) })],
});
