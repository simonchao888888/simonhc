/* 原創向量示意插畫（程式繪製，非照片、非 AI 生成）。
   每個模組一個獨立主題；若取得真實授權攝影，可在 ART_PHOTO[key] 填入 data/檔案路徑替換。 */
(function () {
  const N = '#142C3D', W = '#F7F6F2', G = '#B29A70', S = '#333C43', B = '#507F91', L = '#E7E3D9', M = '#C9D3D6';
  const r = (x, y, w, h, f, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${extra}/>`;
  const ln = (x1, y1, x2, y2, s, w = 1) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}"/>`;
  const svg = (vb, body, label) => `<svg viewBox="${vb}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

  // 台灣老公寓立面：鐵窗、磁磚、水塔、冷氣
  function apt(x, y, w, floors, opt = {}) {
    const fh = 58, h = floors * fh; let s = '';
    const wall = opt.new ? W : opt.wall || '#D9D2C3';
    s += r(x, y - h, w, h, wall);
    if (!opt.new) for (let i = 0; i < h; i += 6) s += ln(x, y - h + i, x + w, y - h + i, 'rgba(51,60,67,.07)');
    for (let f = 0; f < floors; f++) {
      const fy = y - (f + 1) * fh;
      s += ln(x, fy, x + w, fy, opt.new ? M : 'rgba(51,60,67,.25)');
      const n = Math.max(2, Math.round(w / 70));
      for (let k = 0; k < n; k++) {
        const ww = w / n - 18, wx = x + 9 + k * (w / n), wy = fy + 12;
        if (opt.new) { s += r(wx, wy, ww, 32, B, 'opacity=".55"'); s += ln(wx, wy + 32, wx + ww, wy + 32, G, 2); }
        else {
          s += r(wx - 3, wy - 3, ww + 6, 38, '#8E9599');
          s += r(wx, wy, ww, 32, '#5F6B71');
          for (let g = wx + 5; g < wx + ww; g += 7) s += ln(g, wy, g, wy + 32, '#B9BEC0', 1.2);
          if ((f + k) % 3 === 0) s += r(wx + ww - 16, wy + 34, 18, 12, '#C8CCCC');
        }
      }
    }
    if (!opt.new) { s += r(x + w * .62, y - h - 22, 26, 22, '#9AA3A7'); s += r(x + w * .15, y - h - 18, w * .3, 18, '#8F979A'); }
    else s += r(x, y - h - 4, w, 4, G);
    return s;
  }

  const A = {};
  A.hero = () => svg('0 0 1200 900', [
    r(0, 0, 1200, 900, N),
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B3A50"/><stop offset="1" stop-color="${N}"/></linearGradient></defs>`, r(0, 0, 1200, 760, 'url(#sky)'),
    `<circle cx="960" cy="210" r="96" fill="#D2BE93" opacity=".9"/><circle cx="960" cy="210" r="150" fill="none" stroke="${G}" stroke-opacity=".25"/>`,
    [[0, 380, 120], [110, 300, 90], [190, 420, 140], [320, 340, 100], [800, 360, 120], [910, 300, 80], [980, 400, 150], [1120, 330, 90]].map(([x, h, w]) => r(x, 760 - h, w, h, '#1E4058')).join(''),
    [...Array(40)].map((_, i) => r((i * 97) % 1180 + 8, 760 - ((i * 53) % 300 + 90), 6, 8, G, 'opacity=".35"')).join(''),
    r(0, 760, 1200, 140, '#0E2130'),
    apt(40, 760, 210, 5), apt(262, 760, 170, 4, { wall: '#CFC6B5' }),
    // 翻新後的一棟：增設電梯塔
    apt(470, 760, 250, 5, { new: true }), r(720, 760 - 318, 56, 318, '#E4E8E8'), r(732, 760 - 300, 32, 280, B, 'opacity=".45"'), r(720, 760 - 322, 56, 4, G),
    apt(820, 760, 180, 4, { wall: '#D4CBB9' }), apt(1012, 760, 170, 5, { wall: '#C9C0AE' }),
    ln(0, 760, 1200, 760, G, 2),
    `<text x="470" y="800" fill="${G}" font-size="15" font-family="sans-serif" letter-spacing="1">翻新後示意：外牆、管線、增設電梯</text>`
  ].join(''), '台灣老公寓街景與一棟完成整建、增設電梯的示意插畫');

  A.facade = () => svg('0 0 400 300', r(0, 0, 400, 300, L) + apt(40, 290, 150, 4) + apt(210, 290, 150, 4, { new: true }) + `<path d="M193 150 l14 0 m-6 -6 l6 6 -6 6" stroke="${N}" stroke-width="2.5" fill="none"/>`, '老公寓修繕前後立面對照示意');
  A.civic = () => svg('0 0 400 300', r(0, 0, 400, 300, '#DDE5E7') + r(60, 110, 280, 180, W) + r(60, 96, 280, 14, N) + [0,1,2,3,4,5].map(i => r(78 + i * 44, 130, 24, 140, B, 'opacity=".5"')).join('') + `<path d="M50 96 L200 40 L350 96Z" fill="${N}"/>` + r(170, 230, 60, 60, G), '公部門主導都市更新示意');
  A.block = () => svg('0 0 400 300', r(0, 0, 400, 300, W) + apt(30, 290, 110, 4) + apt(145, 290, 110, 4, { wall: '#CFC6B5' }) + apt(260, 290, 110, 4) + `<rect x="24" y="40" width="352" height="256" fill="none" stroke="${G}" stroke-width="3" stroke-dasharray="10 7"/>`, '多棟老公寓整合為一個更新單元示意');
  A.crane = () => svg('0 0 400 300', r(0, 0, 400, 300, '#E9E4D8') + r(150, 120, 120, 170, M) + [0,1,2,3,4].map(i => ln(150, 140 + i * 30, 270, 140 + i * 30, W, 2)).join('') + ln(90, 290, 90, 40, N, 6) + ln(60, 50, 330, 50, N, 5) + ln(300, 50, 300, 110, S, 1.5) + r(288, 110, 24, 16, G) + `<path d="M90 40 L60 50 M90 40 L120 50" stroke="${N}" stroke-width="3"/>`, '危老重建工地塔吊示意');
  A.housing = () => svg('0 0 400 300', r(0, 0, 400, 300, '#DCE4E2') + r(70, 50, 120, 240, W) + r(210, 90, 120, 200, W) + [...Array(8)].map((_, i) => r(84, 64 + i * 27, 92, 14, B, 'opacity=".55"')).join('') + [...Array(7)].map((_, i) => r(224, 104 + i * 26, 92, 14, B, 'opacity=".55"')).join('') + r(70, 280, 260, 10, G), '社會住宅大樓示意');
  A.interior = () => svg('0 0 400 300', r(0, 0, 400, 300, W) + `<path d="M0 220 L400 220 L400 300 L0 300Z" fill="#D8CDB8"/>` + r(40, 60, 120, 110, '#DDE7EA') + ln(100, 60, 100, 170, W, 4) + ln(40, 115, 160, 115, W, 4) + r(210, 150, 150, 70, N) + r(220, 130, 130, 24, B) + r(290, 60, 6, 90, G) + `<circle cx="293" cy="58" r="14" fill="${G}" opacity=".5"/>`, '翻新後室內空間示意');
  A.document = () => svg('0 0 400 300', r(0, 0, 400, 300, '#E3E8E9') + r(120, 40, 170, 220, W, `stroke="${M}"`) + [0,1,2,3,4,5].map(i => r(140, 80 + i * 24, i % 2 ? 90 : 130, 8, M)).join('') + `<circle cx="270" cy="230" r="36" fill="none" stroke="${G}" stroke-width="5"/>` + `<path d="M252 230 l12 12 22 -24" stroke="${G}" stroke-width="5" fill="none"/>`, '補助文件與核章示意');
  A.radar = () => svg('0 0 400 300', r(0, 0, 400, 300, N) + [40, 80, 120].map(rr => `<circle cx="200" cy="150" r="${rr}" fill="none" stroke="${B}" stroke-width="1.2"/>`).join('') + ln(200, 150, 300, 80, G, 2.5) + `<path d="M200 150 L300 80 A120 120 0 0 1 320 150Z" fill="${G}" opacity=".22"/>` + [[150, 110], [250, 190], [290, 120], [120, 200]].map(([x, y], i) => r(x - 6, y - 6, 12, 12, i === 2 ? G : W)).join(''), '潛力基地雷達掃描示意');
  A.handshake = () => svg('0 0 400 300', r(0, 0, 400, 300, '#EEE9DE') + r(40, 170, 140, 120, '#D9D2C3') + r(220, 70, 140, 220, W, `stroke="${M}"`) + [...Array(6)].map((_, i) => r(236, 88 + i * 32, 108, 14, B, 'opacity=".45"')).join('') + `<path d="M180 230 C200 200 210 200 220 190" stroke="${G}" stroke-width="5" fill="none"/>`, '地主與建商合建示意');
  A.chart = () => svg('0 0 400 300', r(0, 0, 400, 300, W) + [70, 110, 95, 150, 185].map((h, i) => r(70 + i * 56, 260 - h, 36, h, i === 4 ? G : B, i === 4 ? '' : 'opacity=".6"')).join('') + ln(50, 260, 360, 260, S, 1.5), '資產效益比較長條圖示意');
  A.book = () => svg('0 0 400 300', r(0, 0, 400, 300, '#DCE4E7') + `<path d="M200 80 C160 64 110 64 70 74 L70 240 C110 230 160 230 200 246Z" fill="${W}"/><path d="M200 80 C240 64 290 64 330 74 L330 240 C290 230 240 230 200 246Z" fill="${W}"/>` + ln(200, 80, 200, 246, G, 3) + [0,1,2,3].map(i => ln(92, 110 + i * 28, 180, 106 + i * 28, M, 4) + ln(220, 106 + i * 28, 308, 110 + i * 28, M, 4)).join(''), '都更知識學院書本示意');
  A.compass = () => svg('0 0 400 300', r(0, 0, 400, 300, N) + `<circle cx="200" cy="150" r="90" fill="none" stroke="${W}" stroke-width="2"/><path d="M200 70 L218 150 L200 230 L182 150Z" fill="${G}"/>` + `<circle cx="200" cy="150" r="7" fill="${W}"/>`, '專業顧問方向羅盤示意');
  A.map = () => svg('0 0 400 300', r(0, 0, 400, 300, L), '地圖');

  window.ART = A;
  window.ART_PHOTO = {}; // 真實授權攝影替換位置：ART_PHOTO.facade = 'img/facade.webp'
  window.art = (k) => window.ART_PHOTO[k] ? `<img src="${window.ART_PHOTO[k]}" alt="" loading="lazy">` : (A[k] ? A[k]() : '');
})();
