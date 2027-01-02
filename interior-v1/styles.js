// 四種風格的色票、地板材質與家具參數。改顏色只要改這裡。
export const STYLES = {
  modern: {
    name: '現代風', en: 'MODERN',
    desc: '俐落線條、低彩度灰白黑，金屬細腳家具與大面積留白，空間感最開闊。',
    materials: [
      ['地板', '淺橡木色超耐磨木地板'], ['牆面', '霧面暖白乳膠漆'], ['衛浴廚房', '60×60 灰色岩板磚'],
      ['家具', '灰色布沙發、黑色金屬細腳'], ['點綴', '琥珀橘抱枕、綠色植栽'],
    ],
    wall: '#ECEBE7', wall2D: '#2E3236', band: { h: 0.08, c: '#3A3F44' },
    floors: {
      main: { kind: 'plank', base: '#CDBFAA', var: 10, line: '#B6A68E', T: 2.4 },
      bath: { kind: 'tile', base: '#C4C7C9', grout: '#AEB2B5', size: 0.6, T: 2.4 },
      kitchen: { kind: 'tile', base: '#D7D8D7', grout: '#BFC1C1', size: 0.6, T: 2.4 },
      deck: { kind: 'deck', base: '#8E8A84', line: '#77736D', T: 2.4 },
    },
    fabric: '#8E949A', fabric2: '#4A535C', wood: '#C7B396', woodDark: '#6B5B4B', frame: '#2B2E31',
    metal: '#A9AEB2', accent: '#D58A3A', rug: '#D9D6D0', rug2: '#BDB8AF', bedding: '#F3F3F1', duvet: '#B4BCC3',
    plant: '#5D8A5E', pot: '#E6E4E0', counter: '#F2F1EE', cabinet: '#3E444A', fridge: '#C3C8CC',
    legs: 'metal', low: false, fireplace: false, chandelier: false, bookshelf: false, rugBed: false,
  },
  japanese: {
    name: '日式風', en: 'JAPANESE',
    desc: '原木、榻榻米與亞麻色系，低矮家具貼近地面，搭配障子門與自然光的安定感。',
    materials: [
      ['地板', '白橡實木地板；臥室、書房和室榻榻米'], ['牆面', '米色珪藻土'], ['衛浴', '灰石紋防滑磚、檜木浴缸'],
      ['家具', '原木低矮家具、亞麻布沙發、和紙燈'], ['點綴', '抹茶綠、朱紅小物'],
    ],
    wall: '#F2ECE0', wall2D: '#4A3F33', band: { h: 0.08, c: '#B48A5A' },
    floors: {
      main: { kind: 'plank', base: '#D9C4A0', var: 8, line: '#C2AB84', T: 2.4 },
      tatami: { kind: 'tatami', base: '#C9C383', edge: '#3F4A3A', T: 1.8 },
      bath: { kind: 'tile', base: '#B8B2A6', grout: '#A39C8F', size: 0.3, T: 1.8 },
      kitchen: { kind: 'plank', base: '#D2BC97', var: 8, line: '#BCA47C', T: 2.4 },
      deck: { kind: 'deck', base: '#9C7B57', line: '#80633F', T: 2.4 },
    },
    fabric: '#CDBFA3', fabric2: '#7E8C6A', wood: '#B48A5A', woodDark: '#7A5A3A', frame: '#5C4632',
    metal: '#8A7D6B', accent: '#9A3B2E', rug: '#E3D8C2', rug2: '#CDBF9F', bedding: '#F4EFE6', duvet: '#C9B996',
    plant: '#6B8A4E', pot: '#5A5148', counter: '#E9E1D2', cabinet: '#B48A5A', fridge: '#EDEAE3',
    legs: 'wood', low: true, fireplace: false, chandelier: false, bookshelf: false, rugBed: false, shoji: true,
  },
  european: {
    name: '歐式風', en: 'EUROPEAN',
    desc: '古典線板與腰牆、胡桃木拼花地板、絲絨布料與金色點綴，左右對稱的優雅格局。',
    materials: [
      ['地板', '胡桃木拼花木地板'], ['牆面', '奶油白＋古典腰牆線板'], ['衛浴廚房', '白色大理石'],
      ['家具', '酒紅絲絨沙發、深胡桃木雕腳'], ['點綴', '金色水晶吊燈、壁爐'],
    ],
    wall: '#F0E4D2', wall2D: '#3B2E25', band: { h: 0.9, c: '#E2D2B8' },
    floors: {
      main: { kind: 'basket', base: '#8C5E3C', line: '#6E4529', T: 1.6 },
      bath: { kind: 'marble', base: '#EDEAE4', vein: '#B9B0A2', grout: '#D9D3C9', size: 0.6, T: 2.4 },
      kitchen: { kind: 'marble', base: '#EDEAE4', vein: '#B9B0A2', grout: '#D9D3C9', size: 0.6, T: 2.4 },
      deck: { kind: 'tile', base: '#CDBFA9', grout: '#B5A790', size: 0.4, T: 1.6 },
    },
    fabric: '#7B2E3B', fabric2: '#2F4466', wood: '#5E3A22', woodDark: '#3E2414', frame: '#3E2414',
    metal: '#C9A24B', accent: '#C9A24B', rug: '#8E3B45', rug2: '#D9C08A', bedding: '#F6F1E7', duvet: '#D8C9A8',
    plant: '#4F7A4A', pot: '#E9E2D3', counter: '#EDEAE4', cabinet: '#F1EADB', fridge: '#EDEAE4',
    legs: 'turned', low: false, fireplace: true, chandelier: true, bookshelf: false, rugBed: true,
  },
  country: {
    name: '鄉村風', en: 'COUNTRY',
    desc: '仿舊實木、溫暖磚紅與鼠尾草綠、格紋布藝，壁爐與書櫃營造自然手作的溫度。',
    materials: [
      ['地板', '仿舊刷紋實木地板'], ['牆面', '米白＋木作護牆板'], ['衛浴廚房', '手工陶磚'],
      ['家具', '鼠尾草綠布沙發、粗實木家具'], ['點綴', '格紋地毯、磚紅與藍色小物'],
    ],
    wall: '#F5EDDF', wall2D: '#5A4030', band: { h: 1.0, c: '#E6D9C2' },
    floors: {
      main: { kind: 'plank', base: '#A8754A', var: 20, line: '#86552F', knots: true, T: 2.4 },
      bath: { kind: 'terracotta', base: '#C0714A', grout: '#E3D3BF', size: 0.3, T: 1.8 },
      kitchen: { kind: 'terracotta', base: '#C27B52', grout: '#E3D3BF', size: 0.3, T: 1.8 },
      deck: { kind: 'terracotta', base: '#B5694A', grout: '#D8C6AE', size: 0.3, T: 1.8 },
    },
    fabric: '#B9C4A3', fabric2: '#5D7A99', wood: '#9A6A42', woodDark: '#6A4428', frame: '#6A4428',
    metal: '#4A4440', accent: '#B5553C', rug: '#C9A77A', rug2: '#8C3F2E', bedding: '#FBF6EC', duvet: '#D9B8A0',
    plant: '#5E8A48', pot: '#B5603E', counter: '#E8DCC5', cabinet: '#C9D3BE', fridge: '#EFE9DD',
    legs: 'chunky', low: false, fireplace: true, chandelier: false, bookshelf: true, rugBed: true,
  },
};

export const TYPES = {
  livdin: '客餐廳', living: '客廳', dining: '餐廳', kitchen: '廚房', master: '主臥室', bedroom: '臥室',
  study: '書房', bath: '衛浴', entry: '玄關', corridor: '走道', storage: '儲藏室', balcony: '陽台', none: '不配置',
};

// 地板材質貼圖（Canvas 產生，2D 與 3D 共用）
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt))));
  return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
const TEX = new Map();
export function floorTexture(spec) {
  const key = JSON.stringify(spec);
  if (TEX.has(key)) return TEX.get(key);
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), R = rng(key.length * 7919 + spec.base.charCodeAt(2)), px = N / spec.T;
  x.fillStyle = spec.base; x.fillRect(0, 0, N, N);
  const jit = (amt) => shade(spec.base, (R() - 0.5) * amt);
  if (spec.kind === 'plank' || spec.kind === 'deck') {
    const pw = (spec.kind === 'deck' ? 0.14 : 0.2) * px, rows = Math.round(N / pw), h = N / rows;
    for (let r = 0; r < rows; r++) {
      let pos = -R() * N * 0.6; const len = N * (spec.kind === 'deck' ? 1 : 0.5);
      while (pos < N) {
        x.fillStyle = jit((spec.var || 10) / 100);
        for (const o of [0, N]) x.fillRect(pos - o, r * h, len, h); // 讓水平方向可無縫重複
        x.strokeStyle = shade(spec.base, -0.06); x.lineWidth = 1; x.globalAlpha = 0.35;
        for (let k = 0; k < 4; k++) { const yy = r * h + h * (0.2 + 0.6 * R()); x.beginPath(); x.moveTo(pos, yy); x.bezierCurveTo(pos + len * 0.3, yy + 2, pos + len * 0.6, yy - 2, pos + len, yy); x.stroke(); }
        if (spec.knots && R() < 0.35) { x.fillStyle = shade(spec.base, -0.3); x.beginPath(); x.ellipse(pos + len * R(), r * h + h / 2, 5, 2.5, 0, 0, 7); x.fill(); }
        x.globalAlpha = 1; x.strokeStyle = spec.line; x.lineWidth = 2;
        x.beginPath(); x.moveTo(pos, r * h); x.lineTo(pos, r * h + h); x.stroke();
        pos += len;
      }
      x.strokeStyle = spec.line; x.lineWidth = 2; x.beginPath(); x.moveTo(0, r * h); x.lineTo(N, r * h); x.stroke();
    }
  } else if (spec.kind === 'basket') {
    const b = N / 8, pw = b / 3;
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
      const hor = (i + j) % 2 === 0;
      for (let k = 0; k < 3; k++) {
        x.fillStyle = jit(0.18);
        if (hor) x.fillRect(i * b, j * b + k * pw, b, pw); else x.fillRect(i * b + k * pw, j * b, pw, b);
        x.strokeStyle = spec.line; x.lineWidth = 1.5;
        if (hor) x.strokeRect(i * b, j * b + k * pw, b, pw); else x.strokeRect(i * b + k * pw, j * b, pw, b);
      }
    }
  } else if (spec.kind === 'tatami') {
    const half = N / 2, eb = 0.05 * px;
    for (const [rx, ry, w, h] of [[0, 0, N, half], [0, half, half, half], [half, half, half, half]]) {
      x.fillStyle = jit(0.08); x.fillRect(rx, ry, w, h);
      x.strokeStyle = shade(spec.base, -0.1); x.lineWidth = 1; x.globalAlpha = 0.5;
      const vertical = h > w;
      for (let k = 2; k < (vertical ? w : h); k += 4) { x.beginPath(); if (vertical) { x.moveTo(rx + k, ry); x.lineTo(rx + k, ry + h); } else { x.moveTo(rx, ry + k); x.lineTo(rx + w, ry + k); } x.stroke(); }
      x.globalAlpha = 1; x.fillStyle = spec.edge;
      if (vertical) { x.fillRect(rx, ry, eb, h); x.fillRect(rx + w - eb, ry, eb, h); } else { x.fillRect(rx, ry, w, eb); x.fillRect(rx, ry + h - eb, w, eb); }
    }
  } else {
    const t = spec.size * px, n = Math.round(N / t), s = N / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      x.fillStyle = spec.kind === 'terracotta' ? jit(0.22) : jit(0.05); x.fillRect(i * s, j * s, s, s);
      if (spec.kind === 'marble') {
        x.strokeStyle = spec.vein; x.globalAlpha = 0.45; x.lineWidth = 1 + R() * 1.5;
        x.save(); x.beginPath(); x.rect(i * s, j * s, s, s); x.clip();
        for (let v = 0; v < 2; v++) { x.beginPath(); x.moveTo(i * s, j * s + R() * s); x.bezierCurveTo(i * s + s * 0.3, j * s + R() * s, i * s + s * 0.7, j * s + R() * s, i * s + s, j * s + R() * s); x.stroke(); }
        x.restore(); x.globalAlpha = 1;
      }
    }
    x.strokeStyle = spec.grout; x.lineWidth = spec.kind === 'terracotta' ? 4 : 2;
    for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, N); x.stroke(); x.beginPath(); x.moveTo(0, i * s); x.lineTo(N, i * s); x.stroke(); }
  }
  const out = { canvas: c, T: spec.T };
  TEX.set(key, out);
  return out;
}

export function floorKey(type, P) {
  if (type === 'bath') return 'bath';
  if (type === 'kitchen' || type === 'entry') return 'kitchen';
  if (type === 'balcony') return 'deck';
  if (P.floors.tatami && (type === 'bedroom' || type === 'study')) return 'tatami';
  return 'main';
}
