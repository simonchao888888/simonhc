// 分享給家人：在瀏覽器裡把 3D 畫面、坪數、風格與預算區間合成一張圖。不產生網址，也不上傳。
const QR = '1fc647a7f/104931141/175054e5d/17570735d/175cff35d/1054c8941/1fd55557f/1b55a00/17c2ca57c/182bcb26e/d5ee9416/6bc8fede/bdd727bb/22f27a4b/9dab11fa/1d91a5cec/351381b9/132456aed/14fbb50b6/d0351cbc/8eb0771a/109cf32c5/17d24150a/1026d29ce/11f1c85f2/121b117/1fca79756/1050eff1e/1751935fa/1757a7b9b/1757bc068/104067edc/1fdf6a7aa'.split('/').map((h) => parseInt(h, 16).toString(2).padStart(33, '0'));
/** 固定內容的 QR code：打開網站上的諮詢表單 */
export const QRU = 'https://simonhc.com/interior/#/consult';
export function qr(x, X, Y, S, ink = '#192c3d') { const u = S / 41; x.fillStyle = '#fff'; x.fillRect(X, Y, S, S); x.fillStyle = ink; QR.forEach((r, j) => [...r].forEach((c, i) => { if (c === '1') x.fillRect(X + (i + 4) * u, Y + (j + 4) * u, u + .4, u + .4); })); }
const load = (u) => new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = u; });
export async function shareCard(d) {
  await document.fonts.load('600 40px HCSerif').catch(() => {}); const W = 1200, H = 1500, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), P = 64, SA = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', SE = 'HCSerif,"Noto Serif TC",serif', T = (t, X, Y, s, f = '#192c3d', w = 400, F = SA) => { x.fillStyle = f; x.font = `${w} ${s}px ${F}`; x.fillText(t, X, Y); };
  x.fillStyle = '#f8f6f2'; x.fillRect(0, 0, W, H); const im = await load(d.shot), k = Math.max(W / im.width, 820 / im.height); x.save(); x.beginPath(); x.rect(0, 0, W, 820); x.clip(); x.drawImage(im, (W - im.width * k) / 2, (820 - im.height * k) / 2, im.width * k, im.height * k); x.restore();
  T(d.name, P, 910, 52, '#192c3d', 600, SE); T(`${d.area}　${d.sub}　${d.style}`, P, 966, 28, '#69737b'); T(`約 ${d.rg} 萬元`, P, 1060, 60, '#192c3d', 400, 'Georgia,serif'); T(`${d.cond}．${d.level}。概念試算，非報價`, P, 1108, 26, '#69737b');
  const wrap = (t, Y) => { x.font = `400 24px ${SA}`; let l = '', y = Y; for (const ch of t) { if (x.measureText(l + ch).width > W - P * 2 - 210) { x.fillStyle = '#202a32'; x.fillText(l, P, y); l = ''; y += 36; } l += ch; } x.fillStyle = '#202a32'; x.fillText(l, P, y); return y + 44; };
  let y = wrap(`含：${d.scope.on.join('、')}`, 1170); y = wrap(`不含：${d.scope.off.join('、')}`, y); if (d.house) wrap('示範格局，非真實建案。', y); qr(x, W - P - 180, 1150, 180); T('SIMON HC 智慧空間設計', P, H - 44, 22, '#806540', 600); T('simonhc.com/interior', W - P - 230, H - 44, 22, '#69737b'); return c;
}
export const shareText = (d) => `${d.name}（${d.house ? '示範格局，' : ''}${d.area}，${d.sub}，${d.style}）\n${d.cond}．${d.level}：約 ${d.rg} 萬元，概念試算，非報價\n不含：${d.scope.off.join('、')}\nhttps://simonhc.com/interior/`;
