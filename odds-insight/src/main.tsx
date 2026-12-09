import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

const el = document.getElementById('root')!;
const app = <StrictMode><App /></StrictMode>;
// 正式網站每頁都有預渲染 HTML（data-ssr）→ hydrate；單檔預覽沒有 → 直接渲染
if (el.hasAttribute('data-ssr')) hydrateRoot(el, app);
else createRoot(el).render(app);
