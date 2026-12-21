// 剪輯工具已改為火辣辣的獨立品牌，網址 edit.houlala.win。
// simonhc.com 上的舊網址（/houlala-preview/…、/video-editor/）只留轉址頁，自動帶到新網址。
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const NEW = 'https://edit.houlala.win';
const page = (to) => `<!doctype html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><link rel="canonical" href="${to}"><meta http-equiv="refresh" content="0; url=${to}">
<title>網感剪輯已搬到 edit.houlala.win</title>
<script>location.replace(${JSON.stringify(to)} + location.search + location.hash);</script>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0E0F12;color:#F2F3F5;font:16px/1.6 "Noto Sans TC",system-ui,sans-serif;text-align:center;padding:20px}a{color:#FFC93C}</style>
</head><body><p>網感剪輯已搬到新網址，正在帶你過去…<br><a href="${to}">${to.replace('https://', '')}</a></p></body></html>
`;
const out = process.argv[2] || 'dist';
const routes = {
  'houlala-preview': '/', 'houlala-preview/app': '/app/', 'houlala-preview/account': '/account/',
  'houlala-preview/terms': '/terms/', 'houlala-preview/privacy': '/privacy/', 'video-editor': '/app/',
};
for (const [from, to] of Object.entries(routes)) {
  const d = join(out, from); mkdirSync(d, { recursive: true }); writeFileSync(join(d, 'index.html'), page(NEW + to));
}
console.log('剪輯工具轉址頁：', Object.keys(routes).map((r) => '/' + r + '/').join('、'));
