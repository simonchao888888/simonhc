// B2 A01／A13：三種寬度無溢出、無死連結、控制項有名稱、手機觸控 44px、鍵盤焦點、文字對比、減少動畫
const { chromium } = require('playwright'); const BASE = process.env.BASE || 'http://localhost:8791';
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const links = new Set();
  for (const w of [390, 768, 1440]) for (const pg of ['/', '/app/', '/account/', '/terms/', '/privacy/']) {
    const p = await b.newPage({ viewport: { width: w, height: w === 390 ? 844 : 900 }, reducedMotion: 'reduce' }); await p.goto(BASE + pg); await p.waitForTimeout(500);
    const r = await p.evaluate(({ w, pg }) => {
      const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0'; };
      const ctl = [...document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea')].filter(vis);
      const noname = ctl.filter((e) => !(e.textContent?.trim() || e.getAttribute('aria-label') || e.title || e.placeholder || e.labels?.length || e.closest('label'))).map((e) => e.outerHTML.slice(0, 90));
      const small = pg === '/app/' && w === 390 ? ctl.filter((e) => e.tagName === 'BUTTON' && (e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5)).map((e) => (e.id || e.className) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)) : [];
      const P = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? [...m, 1] : m; }, L = (c) => { const f = c.slice(0, 3).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
      const low = []; for (const e of document.querySelectorAll('p,span,b,small,button,a,li,h1,h2,h3,label')) { if (!vis(e) || e.disabled || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue; let x = e, bg = null; while (x) { const s = getComputedStyle(x); if (s.backgroundImage !== 'none') { bg = null; break; } const c = P(s.backgroundColor); if (c[3] > .95) { bg = c; break; } x = x.parentElement; } if (!bg) continue; const a = L(P(getComputedStyle(e).color)), z = L(bg), c = (Math.max(a, z) + .05) / (Math.min(a, z) + .05); if (c < 4.5) low.push(e.textContent.trim().slice(0, 14) + ' ' + c.toFixed(1)); }
      return { ov: document.documentElement.scrollWidth > innerWidth + 1, noname, small, low: [...new Set(low)], links: [...document.querySelectorAll('a[href]')].map((a) => a.href) };
    }, { w, pg });
    r.links.filter((l) => l.startsWith(BASE)).forEach((l) => links.add(l.split('#')[0])); ok(!r.ov && !r.noname.length && !r.low.length && !r.small.length, `${w}px ${pg} ${JSON.stringify({ ov: r.ov, noname: r.noname, low: r.low.slice(0, 8), small: r.small.slice(0, 40) })}`);
    if (pg === '/app/') { await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); const o = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return s.outlineStyle + ' ' + s.outlineWidth; }); ok(/solid 3px/.test(o), `${w}px 鍵盤焦點框 ${o}`); }
    await p.close();
  }
  for (const l of links) { const r = await fetch(l); if (r.status !== 200) ok(false, `死連結 ${l} ${r.status}`); } ok(true, `檢查 ${links.size} 個站內連結`); await b.close();
})();
