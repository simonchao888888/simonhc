// 真實案例版型。資料由 Simon 提供；沒有資料的欄位一律顯示［待補］，也不可放 3D 圖冒充完工照。
// published:true 且照片、金額、地點都齊全，才會出現在首頁。
export const REAL = [
  { id: 'live-1', type: '翻修自住', published: false, place: '', ping: '', age: '', planBefore: '', design: '', photos: [], budget: '', actual: '', why: '', permit: false },
  { id: 'rent-1', type: '整修出租', published: false, place: '', ping: '', age: '', planBefore: '', design: '', photos: [], budget: '', actual: '', why: '', permit: false },
];
export const ready = (r) => !!(r.published && r.permit && r.place && r.planBefore && r.photos.length && r.budget && r.actual && r.why);
const T = '［待補］', pic = (c, u, n) => (u ? `<figure>${c.img(u, 'wide', n)}<figcaption>${n}</figcaption></figure>` : `<figure class="tbd"><span>${T}</span><figcaption>${n}</figcaption></figure>`);
export const realCard = (c, r) => `<article class="box rc"><h3>${r.type}　${c.esc(r.place || T)}</h3><p class="note">${c.esc(r.ping || T)} 坪　屋齡 ${c.esc(r.age || T)} 年</p><div class="rc3">${pic(c, r.planBefore, '翻修前平面圖')}${pic(c, r.design, '設計圖（電腦畫面）')}${pic(c, r.photos[0], '完工照片')}</div><div class="between cost"><span>預算</span><b>${c.esc(r.budget || T)} 萬</b></div><div class="between cost"><span>實際花費</span><b>${c.esc(r.actual || T)} 萬</b></div><div class="cost"><span>差異原因</span><p>${c.esc(r.why || T)}</p></div></article>`;
export const realPage = (c) => `<div class="pt"><h2>真實案例</h2><p>${REAL.some(ready) ? '翻修前、設計、完工與實際花費放在一起看。' : '版型預覽。目前還沒有可以公開的案例，資料取得屋主同意後才會補上。'}</p></div><div class="g2">${(REAL.some(ready) ? REAL.filter(ready) : REAL).map((r) => realCard(c, r)).join('')}</div>`;
