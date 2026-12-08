import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto('file:///home/claude/simonhc/riskmap/site/og/og.html'); await p.waitForTimeout(500);
await p.screenshot({ path: '/home/claude/simonhc/public/risk-map/og.jpg', type: 'jpeg', quality: 86 });
await b.close();
